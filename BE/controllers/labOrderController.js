const LabOrder = require('../models/LabOrder');
const LabTest = require('../models/LabTest');
const Visit = require('../models/Visit');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const { onlyKeys, validId, validVersion, parseList, validateResult, normalizeLabTest, snapshotOf, alertsFor, handleError } = require('../utils/labValidation');

const populateOrder = query => query.populate('patientId', 'patientCode fullName dateOfBirth gender')
  .populate('doctorId', 'doctorCode fullName specialty')
  .populate('result.recordedByDoctorId', 'doctorCode fullName');

const C = require('../utils/care');
const B = require('../utils/billing');
const { Invoice } = require('../models/BillingModels');

exports.createLabOrder = C.action(async (req, res) => {
  const error = onlyKeys(req.body, ['visitId', 'labTestId', 'note']);
  if (error) C.fail(error);
  const visitId = C.id(req.body.visitId, 'Mã lượt khám'), labTestId = C.id(req.body.labTestId, 'Mã xét nghiệm');
  const note = C.text(req.body.note, 'Ghi chú chỉ định', 2000);
  const data = await C.tx([LabOrder, LabTest], async session => {
    const visit = await C.lockVisit(visitId, session, ['waiting', 'in_progress']);
    const test = await LabTest.findById(labTestId).session(session).lean();
    if (!test) C.fail('Không tìm thấy xét nghiệm.', 404);
    if (!test.isActive) C.fail('Xét nghiệm đã ngừng sử dụng.', 409);
    const definition = normalizeLabTest(snapshotOf(test));
    if (definition.error) C.fail('Danh mục xét nghiệm chưa có cấu hình hợp lệ. Cần sửa danh mục trước khi chỉ định.', 409);
    return (await LabOrder.create([{
      visitId: visit._id, patientId: visit.patientId, doctorId: visit.doctorId, labTestId,
      testSnapshot: snapshotOf(definition.data), note
    }], { session }))[0].toObject();
  });
  return res.status(201).json({ message: 'Tạo chỉ định xét nghiệm thành công.', data, alerts: [] });
});

exports.getLabOrders = async (req, res) => {
  try {
    const page = parseList(req.query, ['visitId', 'patientId', 'doctorId', 'status', 'isAbnormal', 'from', 'to']);
    if (page.error) return res.status(400).json({ message: page.error });
    let filter = {};
    for (const field of ['visitId', 'patientId', 'doctorId']) {
      if (req.query[field] !== undefined) {
        if (!validId(req.query[field])) return res.status(400).json({ message: `${field} không hợp lệ.` });
        filter[field] = req.query[field];
      }
    }
    if (req.query.status !== undefined) {
      if (!['pending', 'in_progress', 'completed', 'cancelled'].includes(req.query.status)) return res.status(400).json({ message: 'status không hợp lệ.' });
      filter.status = req.query.status;
    }
    if (req.query.isAbnormal !== undefined) {
      if (!['true', 'false'].includes(req.query.isAbnormal)) return res.status(400).json({ message: 'isAbnormal phải là true hoặc false.' });
      filter.isAbnormal = req.query.isAbnormal === 'true';
    }
    if(req.query.from || req.query.to){const range=require('../services/reportService').range({from:req.query.from,to:req.query.to});filter.createdAt={$gte:range.start,$lt:range.end};}
    filter = await require('../utils/clinicalAccess').orderFilter(req.user, filter);
    const [data, total] = await Promise.all([
      populateOrder(LabOrder.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page.page - 1) * page.limit).limit(page.limit)),
      LabOrder.countDocuments(filter)
    ]);
    return res.json({ data, alerts: data.flatMap(alertsFor), pagination: { page: page.page, limit: page.limit, total, totalPages: Math.ceil(total / page.limit) } });
  } catch (error) { return handleError(error, res); }
};

exports.getLabOrder = async (req, res) => {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ message: 'ID chỉ định không hợp lệ.' });
    const data = await populateOrder(LabOrder.findById(req.params.id));
    if (!data) return res.status(404).json({ message: 'Không tìm thấy chỉ định xét nghiệm.' });
    return res.json({ data, alerts: alertsFor(data) });
  } catch (error) { return handleError(error, res); }
};

exports.updateLabResult = async (req, res) => {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ message: 'ID chỉ định không hợp lệ.' });
    const order = await LabOrder.findById(req.params.id).lean();
    if (!order) return res.status(404).json({ message: 'Không tìm thấy chỉ định xét nghiệm.' });
    if (order.status === 'cancelled') return res.status(409).json({ message: 'Không nhập kết quả cho chỉ định đã hủy.' });
    if (req.body && validVersion(req.body.expectedVersion) && req.body.expectedVersion !== order.version)
      return res.status(409).json({ message: 'Kết quả đã thay đổi. Hãy tải lại trước khi cập nhật.' });
    const checked = validateResult(req.body, order);
    if (checked.error) return res.status(400).json({ message: checked.error });
    if (String(order.doctorId) !== req.body.recordedByDoctorId.toLowerCase())
      return res.status(403).json({ message: 'Bác sĩ nhập kết quả phải là bác sĩ phụ trách chỉ định.' });
    const [visit, doctor] = await Promise.all([
      Visit.findById(order.visitId).lean(), Doctor.findById(order.doctorId).lean()
    ]);
    if (!visit || visit.status === 'cancelled') return res.status(409).json({ message: 'Lượt khám không tồn tại hoặc đã hủy.' });
    if (!doctor || !doctor.isActive) return res.status(409).json({ message: 'Bác sĩ nhập kết quả không còn hoạt động.' });
    const update = { $set: { result: checked.result, isAbnormal: checked.isAbnormal, status: 'completed' }, $inc: { version: 1 } };
    if (order.result) update.$push = { history: {
      replacedVersion: order.version, replacedResult: order.result, replacedIsAbnormal: order.isAbnormal,
      reason: checked.correctionReason, changedByDoctorId: req.body.recordedByDoctorId, changedAt: checked.result.recordedAt
    } };
    const data = await C.tx([LabOrder], async session => {
      const locked = await C.lockVisit(order.visitId, session, ['waiting','in_progress','completed'], false);
      C.sameAssignment(order, locked);
    return LabOrder.findOneAndUpdate(
      { _id: order._id, version: req.body.expectedVersion, status: order.status }, update,
      { session, returnDocument: 'after', runValidators: true }
    );
    });
    if (!data) return res.status(409).json({ message: 'Chỉ định đã thay đổi hoặc bị xóa. Hãy tải lại trước khi cập nhật.' });
    return res.json({ message: 'Lưu kết quả xét nghiệm thành công.', data, alerts: alertsFor(data) });
  } catch (error) { return handleError(error, res); }
};

exports.cancelLabOrder = C.action(async (req, res) => {
  const orderId = C.id(req.params.id, 'Mã chỉ định xét nghiệm');
  C.keys(req.body, ['expectedVersion', 'reason']);
  const expected = C.version(req.body.expectedVersion), reason = C.text(req.body.reason, 'Lý do hủy chỉ định', 1000, true);
  const reference = await LabOrder.findById(orderId).lean();
  if (!reference) C.fail('Không tìm thấy chỉ định xét nghiệm.', 404);
  const data = await C.tx([LabOrder, Invoice], async session => {
    const visit = await C.lockVisit(reference.visitId, session, ['waiting', 'in_progress', 'completed'], false);
    await B.noInvoice(visit._id, session);
    const previous = await LabOrder.findById(orderId).session(session).lean();
    if (!previous || previous.version !== expected || !['pending','in_progress'].includes(previous.status)) C.fail('Chỉ định đã thay đổi hoặc không còn chờ kết quả.', 409);
    C.sameAssignment(previous, visit);
    return LabOrder.findOneAndUpdate({ _id: orderId, version: expected, status: { $in: ['pending','in_progress'] } }, {
      $set: { status: 'cancelled', cancelReason: reason, cancelledAt: new Date() }, $inc: { version: 1 }
    }, { session, returnDocument: 'after', runValidators: true }).lean();
  });
  return res.json({ message: 'Hủy chỉ định xét nghiệm thành công.', data, alerts: [] });
});

exports.startProcessing=C.action(async(req,res)=>{
 C.keys(req.body,['expectedVersion']);const id=C.id(req.params.id),expected=C.version(req.body.expectedVersion),reference=await LabOrder.findById(id).lean();if(!reference)C.fail('Không tìm thấy chỉ định.',404);
 const data=await C.tx([LabOrder],async session=>{const visit=await C.lockVisit(reference.visitId,session,['waiting','in_progress','completed'],false);C.sameAssignment(reference,visit);const row=await LabOrder.findOneAndUpdate({_id:id,status:'pending',version:expected},{$set:{status:'in_progress'},$inc:{version:1}},{session,returnDocument:'after',runValidators:true}).lean();if(!row)C.fail('Chỉ định đã thay đổi hoặc không còn chờ thực hiện. Hãy tải lại.',409);return row;});res.json({data,message:'Đã ghi nhận xét nghiệm đang thực hiện.'});
});
