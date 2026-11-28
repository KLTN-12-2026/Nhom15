const LabOrder = require('../models/LabOrder');
const LabTest = require('../models/LabTest');
const Visit = require('../models/Visit');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const { onlyKeys, validId, validVersion, parseList, validateResult, normalizeLabTest, snapshotOf, alertsFor, handleError } = require('../utils/labValidation');

const populateOrder = query => query.populate('patientId', 'patientCode fullName dateOfBirth gender')
  .populate('doctorId', 'doctorCode fullName specialty')
  .populate('result.recordedByDoctorId', 'doctorCode fullName');

exports.createLabOrder = async (req, res) => {
  try {
    const error = onlyKeys(req.body, ['visitId', 'labTestId', 'note']);
    if (error) return res.status(400).json({ message: error });
    const body = req.body;
    if (!validId(body.visitId) || !validId(body.labTestId)) return res.status(400).json({ message: 'visitId hoặc labTestId không hợp lệ.' });
    if (body.note !== undefined && (typeof body.note !== 'string' || body.note.length > 2000))
      return res.status(400).json({ message: 'note phải là chuỗi, tối đa 2000 ký tự.' });
    const visit = await Visit.findById(body.visitId).lean();
    if (!visit) return res.status(404).json({ message: 'Không tìm thấy lượt khám.' });
    if (!['waiting', 'in_progress'].includes(visit.status)) return res.status(409).json({ message: 'Chỉ tạo chỉ định khi lượt khám đang chờ hoặc đang khám.' });
    if (!visit.doctorId) return res.status(409).json({ message: 'Lượt khám chưa có bác sĩ phụ trách.' });
    const [test, doctor, patient] = await Promise.all([
      LabTest.findById(body.labTestId).lean(), Doctor.findById(visit.doctorId).lean(), Patient.exists({ _id: visit.patientId })
    ]);
    if (!test) return res.status(404).json({ message: 'Không tìm thấy xét nghiệm.' });
    if (!test.isActive) return res.status(409).json({ message: 'Xét nghiệm đã ngừng sử dụng.' });
    const definition = normalizeLabTest(snapshotOf(test));
    if (definition.error) return res.status(409).json({ message: 'Danh mục xét nghiệm chưa có cấu hình hợp lệ. Cần sửa danh mục trước khi chỉ định.' });
    if (!doctor || !doctor.isActive) return res.status(409).json({ message: 'Bác sĩ phụ trách không tồn tại hoặc đã ngừng hoạt động.' });
    if (!patient) return res.status(409).json({ message: 'Hồ sơ bệnh nhân của lượt khám không còn tồn tại.' });
    const data = await LabOrder.create({
      visitId: visit._id, patientId: visit.patientId, doctorId: visit.doctorId, labTestId: test._id,
      testSnapshot: snapshotOf(definition.data), note: (body.note || '').trim()
    });
    return res.status(201).json({ message: 'Tạo chỉ định xét nghiệm thành công.', data, alerts: [] });
  } catch (error) { return handleError(error, res); }
};

exports.getLabOrders = async (req, res) => {
  try {
    const page = parseList(req.query, ['visitId', 'patientId', 'doctorId', 'status', 'isAbnormal']);
    if (page.error) return res.status(400).json({ message: page.error });
    const filter = {};
    for (const field of ['visitId', 'patientId', 'doctorId']) {
      if (req.query[field] !== undefined) {
        if (!validId(req.query[field])) return res.status(400).json({ message: `${field} không hợp lệ.` });
        filter[field] = req.query[field];
      }
    }
    if (req.query.status !== undefined) {
      if (!['pending', 'completed', 'cancelled'].includes(req.query.status)) return res.status(400).json({ message: 'status không hợp lệ.' });
      filter.status = req.query.status;
    }
    if (req.query.isAbnormal !== undefined) {
      if (!['true', 'false'].includes(req.query.isAbnormal)) return res.status(400).json({ message: 'isAbnormal phải là true hoặc false.' });
      filter.isAbnormal = req.query.isAbnormal === 'true';
    }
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
    const data = await LabOrder.findOneAndUpdate(
      { _id: order._id, version: req.body.expectedVersion, status: order.status }, update,
      { returnDocument: 'after', runValidators: true }
    );
    if (!data) return res.status(409).json({ message: 'Chỉ định đã thay đổi hoặc bị xóa. Hãy tải lại trước khi cập nhật.' });
    return res.json({ message: 'Lưu kết quả xét nghiệm thành công.', data, alerts: alertsFor(data) });
  } catch (error) { return handleError(error, res); }
};

exports.cancelLabOrder = async (req, res) => {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ message: 'ID chỉ định không hợp lệ.' });
    const error = onlyKeys(req.body, ['expectedVersion', 'reason']);
    if (error) return res.status(400).json({ message: error });
    if (!validVersion(req.body.expectedVersion) || typeof req.body.reason !== 'string' || !req.body.reason.trim() || req.body.reason.trim().length > 1000)
      return res.status(400).json({ message: 'Vui lòng tải lại chỉ định và nhập lý do hủy từ 1 đến 1000 ký tự.' });
    const data = await LabOrder.findOneAndUpdate(
      { _id: req.params.id, status: 'pending', version: req.body.expectedVersion },
      { $set: { status: 'cancelled', cancelReason: req.body.reason.trim(), cancelledAt: new Date() }, $inc: { version: 1 } },
      { returnDocument: 'after', runValidators: true }
    );
    if (!data) {
      const exists = await LabOrder.exists({ _id: req.params.id });
      return res.status(exists ? 409 : 404).json({ message: exists ? 'Chỉ định đã thay đổi hoặc không còn chờ kết quả.' : 'Không tìm thấy chỉ định xét nghiệm.' });
    }
    return res.json({ message: 'Hủy chỉ định xét nghiệm thành công.', data, alerts: [] });
  } catch (error) { return handleError(error, res); }
};