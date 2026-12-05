const C = require('../utils/care');
const DoctorSchedule = require('../models/DoctorSchedule');
const ClinicalRecord = require('../models/ClinicalRecord');
const LabOrder = require('../models/LabOrder');
const { Prescription, ImagingOrder, FollowUp } = require('../models/CareModels');
const auth = require('./authController');

const escaped = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const profileDTO = patient => ({
  ...patient, patientProfileId: patient._id,
  phoneNumber: patient.phone || '', identityNumber: patient.cccd || '',
  gender: patient.gender === 'Nam' ? 'MALE' : patient.gender === 'Nữ' ? 'FEMALE' : 'OTHER',
  district: { districtName: patient.address || '' }, province: { provinceName: '' }
});
const profileFields = body => {
  const gender = { MALE: 'Nam', FEMALE: 'Nữ', OTHER: 'Khác', Nam: 'Nam', 'Nữ': 'Nữ', 'Khác': 'Khác' }[body.gender];
  if (!gender) C.fail('Vui lòng chọn giới tính.');
  const fields = { fullName: C.text(body.fullName, 'Họ và tên', 150, true), gender,
    phone: C.text(body.phoneNumber ?? body.phone, 'Số điện thoại', 30), cccd: C.text(body.identityNumber ?? body.cccd, 'Số giấy tờ', 30),
    address: C.text(body.address, 'Địa chỉ', 1000), bhytCode: C.text(body.bhytCode, 'Mã bảo hiểm', 30) };
  if (body.dateOfBirth) {
    const day = C.dateOnly(String(body.dateOfBirth).slice(0, 10), 'Ngày sinh');
    if (day > C.todayVN()) C.fail('Ngày sinh không được ở tương lai.');
    fields.dateOfBirth = new Date(`${day}T00:00:00+07:00`);
  } else fields.dateOfBirth = null;
  return fields;
};
exports.session = async (req, res, next) => {
  try {
    const user = await auth.resolveSession(req);
    if (!user) return res.status(401).json({ success: false, message: 'Vui lòng đăng nhập để sử dụng hồ sơ của bạn.' });
    req.portalUser = user; next();
  } catch (_) { res.status(401).json({ success: false, message: 'Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.' }); }
};
exports.profiles = C.action(async (req, res) => res.json({ success: true, data: (await C.Patient.find({ userId: req.portalUser._id, deleted: { $ne: true } }).sort({ createdAt: -1 }).lean()).map(profileDTO) }));
exports.createProfile = C.action(async (req, res) => {
  const fields = profileFields(req.body || {});
  const patient = await C.Patient.create({ ...fields, userId: req.portalUser._id });
  res.status(201).json({ success: true, data: profileDTO(patient.toObject()), message: 'Đã lưu hồ sơ bệnh nhân.' });
});
exports.updateProfile = C.action(async (req, res) => {
  const fields = profileFields(req.body || {}), patientId = C.id(req.params.id, 'Mã hồ sơ');
  const patient = await C.Patient.findOneAndUpdate({ _id: patientId, userId: req.portalUser._id, deleted: { $ne: true } }, { $set: fields }, { returnDocument: 'after', runValidators: true }).lean();
  if (!patient) C.fail('Không tìm thấy hồ sơ thuộc tài khoản của bạn.', 404);
  res.json({ success: true, data: profileDTO(patient), message: 'Đã cập nhật hồ sơ bệnh nhân.' });
});
exports.deleteProfile = C.action(async (req, res) => {
  const patientId = C.id(req.params.id, 'Mã hồ sơ');
  const patient = await C.Patient.findOneAndUpdate({ _id: patientId, userId: req.portalUser._id }, { $set: { deleted: true } }, { returnDocument: 'after' }).lean();
  if (!patient) C.fail('Không tìm thấy hồ sơ thuộc tài khoản của bạn.', 404);
  res.json({ success: true, data: profileDTO(patient), message: 'Đã ngừng sử dụng hồ sơ. Lịch sử khám được giữ lại.' });
});
exports.searchProfile = C.action(async (req, res) => {
  const code = C.text(req.query.patientCode, 'Mã bệnh nhân', 30, true);
  const patient = await C.Patient.findOne({ patientCode: code, userId: req.portalUser._id, deleted: { $ne: true } }).lean();
  if (!patient) C.fail('Không tìm thấy hồ sơ thuộc tài khoản của bạn.', 404);
  res.json({ success: true, data: profileDTO(patient) });
});
exports.departments = C.action(async (req, res) => {
  const rows = await C.Doctor.find({ isActive: true }).select('specialty').lean();
  const names = [...new Set(rows.map(row => row.specialty).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
  res.json({ success: true, data: names.map(name => ({ departmentId: name, departmentName: name, serviceName: name, serviceId: name })) });
});
const scheduleDTO = schedule => ({
  ...schedule, doctorScheduleId: schedule._id, date: schedule.workDate,
  available: schedule.status === 'ACTIVE',
  scheduleSession: ['AFTERNOON', 'Chiều'].includes(schedule.shift) ? 'AFTERNOON' : ['EVENING', 'Tối'].includes(schedule.shift) ? 'EVENING' : 'MORNING',
  price: schedule.price ?? 150000, timeSlots: schedule.timeSlots.filter(slot => slot.isAvailable).map((slot, index) => ({ timeSlotId: `${schedule._id}_${index}`, time: slot.time, currentSlot: slot.bookedCount, maxSlot: slot.maxPatients }))
});
exports.doctors = C.action(async (req, res) => {
  const page = Math.max(1, Number(req.query.page || 1)), limit = 5;
  if (!Number.isSafeInteger(page) || page > 100000) C.fail('Thông tin phân trang chưa hợp lệ.');
  const filter = { isActive: true };
  if (req.query.fullName) filter.fullName = { $regex: escaped(C.text(req.query.fullName, 'Tên bác sĩ', 150)), $options: 'i' };
  if (req.query.departmentId && req.query.departmentId !== 'ALL') filter.specialty = C.text(req.query.departmentId, 'Chuyên khoa', 150);
  // Bản dữ liệu hiện tại chưa có học vị; không suy đoán học vị của bác sĩ.
  const rows = req.query.degree ? [] : await C.Doctor.find(filter).select('doctorCode fullName specialty isActive').sort({ fullName: 1 }).lean();
  const selected = rows.slice((page - 1) * limit, page * limit);
  const schedules = await DoctorSchedule.find({ doctorId: { $in: selected.map(row => row._id) }, status: 'ACTIVE', workDate: { $gte: C.todayVN() } }).sort({ workDate: 1, shift: 1 }).lean();
  res.json({ success: true, data: { items: selected.map(row => ({
    doctorId: row._id, doctorName: row.fullName, doctorCode: row.doctorCode, degree: '', gender: 'OTHER',
    department: { departmentId: row.specialty, departmentName: row.specialty },
    doctorSchedules: schedules.filter(schedule => String(schedule.doctorId) === String(row._id)).map(scheduleDTO)
  })), page, totalPages: Math.max(1, Math.ceil(rows.length / limit)), total: rows.length } });
});
exports.history = C.action(async (req, res) => {
  const patientId = C.id(req.query.patientProfileId, 'Mã hồ sơ'), page = Number(req.query.page || 0), limit = 5;
  if (!Number.isSafeInteger(page) || page < 0) C.fail('Thông tin phân trang chưa hợp lệ.');
  if (!await C.Patient.exists({ _id: patientId, userId: req.portalUser._id })) C.fail('Không tìm thấy hồ sơ thuộc tài khoản của bạn.', 404);
  const filter = { patientId, status: 'completed' };
  const [visits, total] = await Promise.all([C.people(C.Visit.find(filter).sort({ createdAt: -1 }).skip(page * limit).limit(limit)).lean(), C.Visit.countDocuments(filter)]);
  const clinical = await ClinicalRecord.find({ visitId: { $in: visits.map(v => v._id) }, patientId }).lean();
  res.json({ success: true, data: { items: visits.map(visit => ({ medicalRecordId: visit._id, medicalExaminationId: visit._id, date: visit.examinedAt, doctorName: visit.doctorId?.fullName, departmentName: visit.doctorId?.specialty, diagnosis: clinical.find(record => String(record.visitId) === String(visit._id))?.diagnosis || '' })), page, totalPages: Math.ceil(total / limit), total } });
});
exports.historyDetail = C.action(async (req, res) => {
  const visitId = C.id(req.params.id), visit = await C.people(C.Visit.findById(visitId)).lean();
  if (!visit || !visit.patientId || !await C.Patient.exists({ _id: visit.patientId._id, userId: req.portalUser._id })) C.fail('Không tìm thấy hồ sơ thuộc tài khoản của bạn.', 404);
  const [clinical, prescription, labs, imaging, followUps] = await Promise.all([
    ClinicalRecord.findById(visitId).select('visitId patientId doctorId diagnosis recordedAt').lean(), Prescription.findOne({ _id: visitId, status: { $in: ['issued', 'dispensed', 'cancelled'] } }).select('-history').lean(), LabOrder.find({ visitId }).lean(), ImagingOrder.find({ visitId }).lean(), FollowUp.find({ visitId }).lean()
  ]);
  C.sameAssignment(clinical, visit); C.sameAssignment(prescription, visit);
  res.json({ success: true, data: { visit, clinical, prescription, labs, imaging, followUps } });
});
