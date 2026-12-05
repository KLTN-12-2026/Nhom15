const B = require('../utils/billing');
const { Invoice } = require('../models/BillingModels');
const C = require('../utils/care');
const { ImagingService, ImagingOrder } = require('../models/CareModels');
const serviceFields = ['code', 'name', 'modality', 'bodyPart', 'price', 'notes', 'isActive'];
const prepare = body => {
  const data = {
    code: C.text(body.code, 'Mã dịch vụ', 30, true).toUpperCase(), name: C.text(body.name, 'Tên dịch vụ', 150, true),
    modality: C.text(body.modality, 'Kỹ thuật chẩn đoán hình ảnh', 100, true), bodyPart: C.text(body.bodyPart, 'Vùng khảo sát', 100),
    price: C.integer(body.price, 'Giá dịch vụ'), notes: C.text(body.notes, 'Ghi chú'), isActive: C.bool(body.isActive, 'Trạng thái dịch vụ')
  };
  if (!/^[A-Z0-9_-]{1,30}$/.test(data.code)) C.fail('Mã dịch vụ chỉ gồm chữ, số, gạch ngang hoặc gạch dưới.');
  return data;
};
exports.services = C.action(async (req, res) => {
  const paging = C.page(req.query, ['isActive']), filter = {};
  if (req.query.isActive !== undefined) filter.isActive = C.choice(req.query.isActive, ['true', 'false'], 'Trạng thái dịch vụ') === 'true';
  res.json(await C.list(ImagingService, filter, paging));
});
exports.createService = C.action(async (req, res) => {
  C.keys(req.body, serviceFields); C.response(res, await ImagingService.create(prepare(req.body)), 'Đã thêm dịch vụ chẩn đoán hình ảnh.', 201);
});
exports.updateService = C.action(async (req, res) => {
  C.keys(req.body, [...serviceFields, 'expectedVersion']);
  const serviceId = C.id(req.params.id), expected = C.version(req.body.expectedVersion), fields = prepare(req.body);
  const data = await ImagingService.findOneAndUpdate({ _id: serviceId, version: expected }, { $set: fields, $inc: { version: 1 } }, { returnDocument: 'after', runValidators: true }).lean();
  if (!data) C.fail('Danh mục dịch vụ vừa thay đổi hoặc không tồn tại. Vui lòng xem bản mới.', 409);
  C.response(res, data, 'Đã cập nhật dịch vụ.');
});
exports.orders = C.action(async (req, res) => {
  const paging = C.page(req.query, ['visitId', 'patientId', 'status']), filter = {};
  for (const key of ['visitId', 'patientId']) if (req.query[key]) filter[key] = C.id(req.query[key]);
  if (req.query.status) filter.status = C.choice(req.query.status, ['pending', 'completed', 'cancelled'], 'Trạng thái chỉ định');
  res.json(await C.list(ImagingOrder, await require('../utils/clinicalAccess').orderFilter(req.user, filter), paging, C.people));
});
exports.getOrder = C.action(async (req, res) => {
  const data = await C.people(ImagingOrder.findById(C.id(req.params.id))).populate('visitId', 'status').lean();
  if (!data) C.fail('Không tìm thấy chỉ định chẩn đoán hình ảnh.', 404); C.response(res, data);
});
exports.createOrder = C.action(async (req, res) => {
  C.keys(req.body, ['visitId', 'serviceId', 'note']);
  const visitId = C.id(req.body.visitId), serviceId = C.id(req.body.serviceId), note = C.text(req.body.note, 'Ghi chú chỉ định');
  const data = await C.tx([ImagingOrder, ImagingService], async session => {
    const visit = await C.lockVisit(visitId, session, ['waiting', 'in_progress']);
    const service = await ImagingService.findOneAndUpdate({ _id: serviceId, isActive: true }, { $inc: { __v: 1 } }, { session, returnDocument: 'after' }).lean();
    if (!service) C.fail('Dịch vụ không tồn tại hoặc đã ngừng sử dụng.', 409);
    const snapshot = Object.fromEntries(['code', 'name', 'modality', 'bodyPart', 'price'].map(k => [k, service[k]]));
    return (await ImagingOrder.create([{ visitId, patientId: visit.patientId, doctorId: visit.doctorId, serviceId, service: snapshot, note }], { session }))[0].toObject();
  });
  C.response(res, data, 'Đã tạo chỉ định chẩn đoán hình ảnh.', 201);
});
exports.result = C.action(async (req, res) => {
  C.keys(req.body, ['expectedVersion', 'findings', 'conclusion', 'links', 'correctionReason']);
  const orderId = C.id(req.params.id), expected = C.version(req.body.expectedVersion);
  const fields = { findings: C.text(req.body.findings, 'Mô tả kết quả khảo sát', 10000, true), conclusion: C.text(req.body.conclusion, 'Kết luận chẩn đoán hình ảnh', 5000, true), links: [] };
  if (!Array.isArray(req.body.links) || req.body.links.length > 10) C.fail('Tối đa 10 đường dẫn tệp kết quả.');
  fields.links = req.body.links.map(link => {
    const value = C.text(link, 'Đường dẫn tệp kết quả', 1000, true); let parsed;
    try { parsed = new URL(value); } catch (_) { C.fail('Đường dẫn tệp kết quả chưa hợp lệ.'); }
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) C.fail('Chỉ dùng đường dẫn tệp HTTP hoặc HTTPS không kèm mật khẩu.');
    return value;
  });
  const reason = C.text(req.body.correctionReason, 'Lý do chỉnh sửa kết quả', 1000);
  const reference = await ImagingOrder.findById(orderId).lean(); if (!reference) C.fail('Không tìm thấy chỉ định.', 404);
  const data = await C.tx([ImagingOrder], async session => {
    const visit = await C.lockVisit(reference.visitId, session, ['waiting', 'in_progress', 'completed']);
    const previous = await ImagingOrder.findById(orderId).session(session).lean(); C.matchVersion(previous, expected);
    if (previous.status === 'cancelled') C.fail('Chỉ định đã hủy, không nhập kết quả.', 409);
    if (String(previous.doctorId) !== String(visit.doctorId) || String(previous.patientId) !== String(visit.patientId)) C.fail('Liên kết hồ sơ đã thay đổi. Vui lòng kiểm tra lại lượt khám.', 409);
    if (previous.result && !reason) C.fail('Vui lòng nhập lý do chỉnh sửa kết quả.');
    const update = { $set: { result: { ...fields, recordedAt: new Date() }, status: 'completed' }, $inc: { version: 1 } };
    if (previous.result) update.$push = { history: C.recordChange({ result: previous.result }, reason) };
    const saved = await ImagingOrder.findOneAndUpdate({ _id: orderId, version: expected, status: previous.status }, update, { session, returnDocument: 'after', runValidators: true }).lean();
    if (!saved) C.fail('Chỉ định vừa được cập nhật. Vui lòng xem bản mới.', 409); return saved;
  });
  C.response(res, data, 'Đã lưu kết quả chẩn đoán hình ảnh.');
});
exports.cancel = C.action(async (req, res) => {
  C.keys(req.body, ['expectedVersion', 'reason']); const expected = C.version(req.body.expectedVersion), orderId = C.id(req.params.id);
  const reason = C.text(req.body.reason, 'Lý do hủy chỉ định', 1000, true);
  const reference = await ImagingOrder.findById(orderId).lean();
  if (!reference) C.fail('Không tìm thấy chỉ định chẩn đoán hình ảnh.', 404);
  const data = await C.tx([ImagingOrder, Invoice], async session => {
    const visit = await C.lockVisit(reference.visitId, session, ['waiting', 'in_progress', 'completed'], false);
    await B.noInvoice(visit._id, session);
    const previous = await ImagingOrder.findById(orderId).session(session).lean();
    if (!previous || previous.version !== expected || previous.status !== 'pending') C.fail('Chỉ định đã có kết quả, đã hủy hoặc vừa được cập nhật. Vui lòng xem bản mới.', 409);
    C.sameAssignment(previous, visit);
    return ImagingOrder.findOneAndUpdate({ _id: orderId, version: expected, status: 'pending' }, {
      $set: { status: 'cancelled', cancelReason: reason }, $inc: { version: 1 }
    }, { session, returnDocument: 'after', runValidators: true }).lean();
  });
  C.response(res, data, 'Đã hủy chỉ định chẩn đoán hình ảnh.');
});
