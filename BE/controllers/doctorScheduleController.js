const C = require('../utils/care');
const Schedule = require('../models/DoctorSchedule');
const Booking = require('../models/Booking');
const slotsByShift = { MORNING: ['07:30 - 08:30', '08:30 - 09:30', '09:30 - 10:30', '10:30 - 11:30'], AFTERNOON: ['13:30 - 14:30', '14:30 - 15:30', '15:30 - 16:30', '16:30 - 17:00'], EVENING: ['17:30 - 18:30', '18:30 - 19:30', '19:30 - 20:30'] };
const shiftOf = value => C.choice(({ 'Sáng': 'MORNING', 'Chiều': 'AFTERNOON', 'Tối': 'EVENING' })[value] || value, Object.keys(slotsByShift), 'Buổi khám');
function fields(body) {
  const doctorId = C.id(body.doctorId, 'Bác sĩ'), workDate = C.dateOnly(body.workDate), shift = shiftOf(body.shift);
  if (workDate < C.todayVN()) C.fail('Không thiết lập ca mới vào ngày đã qua.');
  const maxPatientsPerShift = C.integer(body.maxPatientsPerShift ?? 15, 'Số lượt tối đa', 1, 1000);
  const raw = body.timeSlots || slotsByShift[shift].map(time => ({ time, maxPatients: Math.ceil(maxPatientsPerShift / slotsByShift[shift].length), isAvailable: true }));
  if (!Array.isArray(raw) || !raw.length || raw.length > 24) C.fail('Ca khám cần từ 1 đến 24 khung giờ.');
  const timeSlots = raw.map(slot => { C.keys(slot, ['_id', 'time', 'maxPatients', 'isAvailable', 'bookedCount']); const time = C.text(slot.time, 'Khung giờ', 30, true); if (!/^([01]\d|2[0-3]):[0-5]\d\s*-\s*([01]\d|2[0-3]):[0-5]\d$/.test(time) || time.slice(0, 5) >= time.slice(-5)) C.fail('Khung giờ cần có giờ bắt đầu trước giờ kết thúc (HH:mm - HH:mm).'); return { time, maxPatients: C.integer(slot.maxPatients, 'Sức chứa khung giờ', 1, 1000), isAvailable: slot.isAvailable === undefined ? true : C.bool(slot.isAvailable, 'Trạng thái khung giờ'), bookedCount: 0 }; });
  const sorted = [...timeSlots].sort((a, b) => a.time.localeCompare(b.time));
  for (let i = 1; i < sorted.length; i++) if (sorted[i].time.slice(0, 5) < sorted[i - 1].time.slice(-5)) C.fail('Các khung giờ trong ca không được trùng nhau.');
  return { facilityCode: C.text(body.facilityCode || 'MAIN', 'Cơ sở', 30, true), doctorId, workDate, shift, maxPatientsPerShift, timeSlots, roomName: C.text(body.roomName, 'Phòng khám', 100, true), departmentName: C.text(body.departmentName, 'Chuyên khoa', 150, true), note: C.text(body.note, 'Ghi chú', 2000) };
}
async function own(req, doctorId) {
  if (req.user.role === 'Admin') return;
  if (!await C.Doctor.exists({ _id: doctorId, userId: req.user._id })) C.fail('Bạn chỉ được thiết lập lịch cho hồ sơ bác sĩ đã liên kết với tài khoản của mình.', 403);
}
const allowed = ['facilityCode', 'doctorId', 'workDate', 'shift', 'maxPatientsPerShift', 'timeSlots', 'roomName', 'departmentName', 'note'];
exports.createDoctorSchedule = C.action(async (req, res) => {
  C.keys(req.body, allowed); const data = fields(req.body); await own(req, data.doctorId);
  if (!(await require('./facilityController').rows()).some(f=>f._id===data.facilityCode&&f.isActive)) C.fail('Cơ sở khám chưa hoạt động.',409);
  if (!await C.Doctor.exists({ _id: data.doctorId, isActive: true })) C.fail('Bác sĩ không tồn tại hoặc đã ngừng hoạt động.', 409);
  const saved = await Schedule.create(data); res.status(201).json({ success: true, data: saved, message: 'Đã thiết lập ca làm việc.' });
});
exports.getDoctorSchedules = C.action(async (req, res) => {
  C.keys(req.query, ['facilityCode', 'doctorId', 'workDate', 'startDate', 'endDate', 'departmentName', 'status']); const filter = {};
  if (req.query.doctorId) filter.doctorId = C.id(req.query.doctorId);
  if (req.query.workDate) filter.workDate = C.dateOnly(req.query.workDate);
  else if (req.query.startDate || req.query.endDate) filter.workDate = { ...(req.query.startDate ? { $gte: C.dateOnly(req.query.startDate) } : {}), ...(req.query.endDate ? { $lte: C.dateOnly(req.query.endDate) } : {}) };
  if (req.query.departmentName) filter.departmentName = C.text(req.query.departmentName, 'Chuyên khoa', 150);
  if (req.query.status) filter.status = C.choice(req.query.status, ['ACTIVE', 'CANCELLED'], 'Trạng thái ca');
  const data = await Schedule.find(filter).populate('doctorId').sort({ workDate: 1, shift: 1 }).limit(1001).lean();
  if (data.length > 1000) C.fail('Có quá nhiều ca làm việc. Hãy lọc theo ngày hoặc bác sĩ.', 422);
  res.json({ success: true, data });
});
exports.getDoctorScheduleById = C.action(async (req, res) => { const data = await Schedule.findById(C.id(req.params.id)).populate('doctorId').lean(); if (!data) C.fail('Không tìm thấy ca làm việc.', 404); res.json({ success: true, data }); });
exports.updateDoctorSchedule = C.action(async (req, res) => {
  C.keys(req.body, [...allowed, 'status', 'expectedVersion']);
  const id = C.id(req.params.id); const expected = C.version(req.body.expectedVersion);
  const data = await C.tx([Schedule, Booking], async session => {
    const old = await Schedule.findById(id).session(session).lean(); if (!old) C.fail('Không tìm thấy ca làm việc.', 404);
    await own(req, old.doctorId); if (req.body.doctorId && String(req.body.doctorId) !== String(old.doctorId)) await own(req, req.body.doctorId);
    if ((old.__v || 0) !== expected) C.fail('Ca làm việc vừa thay đổi. Vui lòng tải lại.', 409);
    const occupied = await Booking.countDocuments({ doctorScheduleId: id, bookingState: { $ne: 'CANCELLED' } }).session(session);
    if (occupied) C.fail('Ca đã có lịch hẹn. Cần đổi/hủy các lịch hẹn trước khi sửa hoặc hủy ca.', 409);
    const status = C.choice(req.body.status || old.status, ['ACTIVE', 'CANCELLED'], 'Trạng thái ca');
    const changed = status === 'CANCELLED' ? { status } : { ...fields({ ...old, ...req.body, doctorId: String(req.body.doctorId || old.doctorId) }), status };
    if (changed.status === 'ACTIVE' && !(await require('./facilityController').rows()).some(f=>f._id===changed.facilityCode&&f.isActive)) C.fail('Cơ sở khám chưa hoạt động.',409);
    const saved = await Schedule.findOneAndUpdate({ _id: id, __v: expected }, { $set: changed, $inc: { __v: 1 } }, { session, returnDocument: 'after', runValidators: true }).lean();
    if (!saved) C.fail('Ca làm việc vừa thay đổi. Vui lòng tải lại.', 409); return saved;
  });
  res.json({ success: true, data, message: 'Đã cập nhật ca làm việc.' });
});
exports.deleteDoctorSchedule = C.action(async (req, res) => { C.fail('Ca khám được giữ để tra cứu. Dùng thao tác Hủy ca trong quản lý lịch.', 409); });
