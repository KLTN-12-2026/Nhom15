const C = require('../utils/care');
const { FollowUp } = require('../models/CareModels');
const prepare = body => {
  const doctorId = C.id(body.doctorId, 'Mã bác sĩ tái khám'), startAt = C.instant(body.startAt, 'Thời gian tái khám');
  C.dateOnly(body.startAt.slice(0, 10), 'Ngày tái khám');
  const duration = C.integer(body.durationMinutes, 'Thời lượng hẹn (phút)', 5, 240), reason = C.text(body.reason, 'Nội dung tái khám', 2000, true);
  if (startAt <= new Date() || startAt.getTime() > Date.now() + 730 * 86400000) C.fail('Chọn thời gian tái khám trong tương lai, tối đa hai năm tới.');
  return { doctorId, startAt, endAt: new Date(startAt.getTime() + duration * 60000), reason };
};
const reserve = async (fields, session, except) => {
  const doctor = await C.Doctor.findOneAndUpdate({ _id: fields.doctorId, isActive: true }, { $inc: { __v: 1 } }, { session, returnDocument: 'after' }).lean();
  if (!doctor) C.fail('Bác sĩ tái khám không tồn tại hoặc đã ngừng hoạt động.', 409);
  const overlap = await FollowUp.exists({ doctorId: fields.doctorId, status: { $in: ['scheduled', 'arrived'] }, startAt: { $lt: fields.endAt }, endAt: { $gt: fields.startAt }, ...(except ? { _id: { $ne: except } } : {}) }).session(session);
  if (overlap) C.fail('Bác sĩ đã có lịch tái khám trùng khoảng thời gian này. Vui lòng chọn giờ khác.', 409);
};
const populate = q => C.people(q).populate('newVisitId', 'status createdAt');
exports.list = C.action(async (req, res) => {
  const paging = C.page(req.query, ['patientId', 'doctorId', 'status', 'date']), filter = {};
  for (const field of ['patientId', 'doctorId']) if (req.query[field]) filter[field] = C.id(req.query[field]);
  if (req.query.status) filter.status = C.choice(req.query.status, ['scheduled', 'arrived', 'cancelled'], 'Trạng thái lịch');
  if (req.query.date) {
    const day = C.dateOnly(req.query.date), start = new Date(`${day}T00:00:00+07:00`);
    filter.startAt = { $gte: start, $lt: new Date(start.getTime() + 86400000) };
  }
  res.json(await C.list(FollowUp, await require('../utils/clinicalAccess').orderFilter(req.user, filter), paging, populate));
});
exports.create = C.action(async (req, res) => {
  C.keys(req.body, ['visitId', 'doctorId', 'startAt', 'durationMinutes', 'reason']);
  const visitId = C.id(req.body.visitId, 'Mã lượt khám'), fields = prepare(req.body);
  const data = await C.tx([FollowUp], async session => {
    const visit = await C.lockVisit(visitId, session, ['in_progress', 'completed'], false);
    await reserve(fields, session);
    return (await FollowUp.create([{ visitId, patientId: visit.patientId, ...fields }], { session }))[0].toObject();
  });
  C.response(res, data, 'Đã lưu lịch tái khám.', 201);
});
exports.update = C.action(async (req, res) => {
  C.keys(req.body, ['doctorId', 'startAt', 'durationMinutes', 'reason', 'expectedVersion', 'correctionReason']);
  const followUpId = C.id(req.params.id), fields = prepare(req.body), expected = C.version(req.body.expectedVersion);
  const correction = C.text(req.body.correctionReason, 'Lý do đổi lịch', 1000, true);
  const reference = await FollowUp.findById(followUpId).lean(); if (!reference) C.fail('Không tìm thấy lịch tái khám.', 404);
  const data = await C.tx([FollowUp], async session => {
    const visit = await C.lockVisit(reference.visitId, session, ['in_progress', 'completed'], false);
    const previous = await FollowUp.findById(followUpId).session(session).lean(); C.matchVersion(previous, expected);
    C.samePatient(previous, visit);
    if (previous.status !== 'scheduled') C.fail('Chỉ đổi lịch tái khám đang chờ đến.', 409);
    await reserve(fields, session, followUpId);
    const saved = await FollowUp.findOneAndUpdate({ _id: followUpId, version: expected, status: 'scheduled' }, {
      $set: fields, $inc: { version: 1 }, $push: { history: C.recordChange({ doctorId: previous.doctorId, startAt: previous.startAt, endAt: previous.endAt, reason: previous.reason }, correction) }
    }, { session, returnDocument: 'after', runValidators: true }).lean();
    if (!saved) C.fail('Lịch tái khám vừa được cập nhật. Vui lòng xem bản mới.', 409); return saved;
  });
  C.response(res, data, 'Đã đổi lịch tái khám.');
});
exports.cancel = C.action(async (req, res) => {
  C.keys(req.body, ['expectedVersion', 'reason']); const followUpId = C.id(req.params.id), expected = C.version(req.body.expectedVersion);
  const reason = C.text(req.body.reason, 'Lý do hủy lịch', 1000, true);
  const data = await FollowUp.findOneAndUpdate({ _id: followUpId, version: expected, status: 'scheduled' }, { $set: { status: 'cancelled', cancelReason: reason }, $inc: { version: 1 } }, { returnDocument: 'after', runValidators: true }).lean();
  if (!data) C.fail('Lịch không còn chờ đến hoặc vừa được cập nhật. Vui lòng xem bản mới.', 409);
  C.response(res, data, 'Đã hủy lịch tái khám.');
});
exports.checkIn = C.action(async (req, res) => {
  C.keys(req.body, ['expectedVersion']); const followUpId = C.id(req.params.id), expected = C.version(req.body.expectedVersion);
  const reference = await FollowUp.findById(followUpId).lean(); if (!reference) C.fail('Không tìm thấy lịch tái khám.', 404);
  const data = await C.tx([FollowUp], async session => {
    const origin = await C.lockVisit(reference.visitId, session, ['in_progress', 'completed'], false);
    const previous = await FollowUp.findById(followUpId).session(session).lean(); C.matchVersion(previous, expected);
    C.samePatient(previous, origin);
    if (previous.status !== 'scheduled' || previous.newVisitId) C.fail('Lịch này đã được tiếp nhận hoặc đã hủy.', 409);
    if (C.todayVN(previous.startAt) > C.todayVN()) C.fail('Chỉ tiếp nhận khi đến ngày hẹn tái khám.', 409);
    const doctor = await C.Doctor.findOneAndUpdate({ _id: previous.doctorId, isActive: true }, { $inc: { __v: 1 } }, { session, returnDocument: 'after' }).lean();
    if (!doctor) C.fail('Bác sĩ phụ trách lịch tái khám không còn hoạt động.', 409);
    const [visit] = await C.Visit.create([{ patientId: previous.patientId, doctorId: previous.doctorId, reason: `Tái khám: ${previous.reason}`.slice(0, 1000), symptoms: '', status: 'waiting' }], { session });
    const saved = await FollowUp.findOneAndUpdate({ _id: followUpId, version: expected, status: 'scheduled' }, { $set: { status: 'arrived', newVisitId: visit._id }, $inc: { version: 1 } }, { session, returnDocument: 'after', runValidators: true }).lean();
    if (!saved) C.fail('Lịch vừa được tiếp nhận ở máy khác. Vui lòng xem bản mới.', 409);
    return { ...saved, newVisitId: visit._id };
  });
  C.response(res, data, 'Đã tiếp nhận tái khám và tạo lượt khám mới.');
});
