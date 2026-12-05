const C = require('../utils/care');
const DoctorSchedule = require('../models/DoctorSchedule');
async function ownSchedules(req, res, today) {
  const doctor = await C.Doctor.findOne({ userId: req.user._id, isActive: true }).lean();
  if (!doctor) C.fail('Tài khoản chưa liên kết hồ sơ bác sĩ đang hoạt động. Vui lòng nhờ quản trị viên liên kết trong quản lý tài khoản.', 409);
  const rows = await DoctorSchedule.find({ doctorId: doctor._id, status: 'ACTIVE', ...(today ? { workDate: C.todayVN() } : {}) }).populate('doctorId', 'fullName specialty doctorCode').sort({ workDate: 1, shift: 1 }).lean();
  res.json({ success: true, data: rows });
}
exports.today = C.action((req, res) => ownSchedules(req, res, true));
exports.timeTable = C.action((req, res) => ownSchedules(req, res, false));
