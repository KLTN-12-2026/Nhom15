const C = require('./care');
const Booking = require('../models/Booking');
const DoctorSchedule = require('../models/DoctorSchedule');
const scheduleSession = shift => ['AFTERNOON', 'Chiều'].includes(shift) ? 'AFTERNOON' : ['EVENING', 'Tối'].includes(shift) ? 'EVENING' : 'MORNING';

async function existingVisit(booking, session) {
  const visit = booking.visitId
    ? await C.Visit.findById(booking.visitId).session(session).lean()
    : await C.Visit.findOne({ bookingId: booking._id }).session(session).lean();
  if (booking.visitId && !visit) C.fail('Phiếu đã liên kết với lượt khám không còn tồn tại. Vui lòng kiểm tra lại hồ sơ.', 409);
  return visit;
}
async function checkedSchedule(scheduleId, session) {
  const schedule = await DoctorSchedule.findOneAndUpdate(
    { _id: C.id(String(scheduleId), 'Mã ca khám'), status: 'ACTIVE' }, { $inc: { __v: 1 } },
    { session, returnDocument: 'after' }
  ).lean();
  if (!schedule) C.fail('Ca khám không tồn tại hoặc đã hủy.', 409);
  if (schedule.workDate !== C.todayVN()) C.fail('Chỉ tiếp nhận khi đến đúng ngày của ca khám.', 409);
  const doctor = await C.Doctor.findById(schedule.doctorId).session(session).lean();
  if (!doctor || !doctor.isActive) C.fail('Bác sĩ của ca khám không còn hoạt động.', 409);
  return { schedule, doctor };
}
async function createVisit(booking, patient, doctorId, session, reason, symptoms = '') {
  const [visit] = await C.Visit.create([{
    patientId: patient._id, doctorId,
    ...(['Nurse','HeadNurse'].includes(require('./clinicalAccess').context.getStore()?.role) ? {nurseUserId:require('./clinicalAccess').context.getStore()._id} : {}), bookingId: booking._id,
    ...(booking.doctorScheduleId ? { doctorScheduleId: booking.doctorScheduleId } : {}),
    queueNumber: booking.queueNumber,
    reason: (reason || booking.departmentName || 'Khám theo lịch hẹn').trim().slice(0, 1000), symptoms, status: 'waiting'
  }], { session });
  const saved = await Booking.findOneAndUpdate({ _id: booking._id }, {
    $set: { visitId: visit._id, patientProfileId: String(patient._id), patientCode: patient.patientCode, doctorId,
      bookingState: 'CONFIRMED', confirmedBy: 'Nhân viên tiếp nhận', confirmedAt: new Date() }, $inc: { __v: 1 }
  }, { session, returnDocument: 'after', runValidators: true }).lean();
  return { booking: { ...saved, bookingId: saved._id }, visit: visit.toObject(), patient };
}
async function accept(code, identityNumber, roomId) {
  const bookingCode = C.text(code, 'Mã đặt khám', 100, true).toUpperCase();
  const identity = C.text(identityNumber, 'Số giấy tờ', 30);
  return C.tx([Booking, C.Visit, C.Patient, DoctorSchedule, require('../models/Operations').Notification], async session => {
    const booking = await Booking.findOneAndUpdate({ bookingCode }, { $inc: { __v: 1 } }, { session, returnDocument: 'after' }).lean();
    if (!booking) C.fail('Không tìm thấy phiếu đặt khám.', 404);
    const previous = await existingVisit(booking, session);
    if (previous) return { booking: { ...booking, bookingId: booking._id }, visit: previous };
    if (!['BOOKED', 'CONFIRMED', 'RESCHEDULED'].includes(booking.bookingState) || booking.status) C.fail('Phiếu đã hủy, đang chờ duyệt hủy hoặc đã hoàn tất; không thể tiếp nhận.', 409);
    if (C.todayVN(booking.date) !== C.todayVN()) C.fail('Chỉ tiếp nhận khi đến đúng ngày đặt khám.', 409);
    let doctorId = booking.doctorId;
    if (booking.doctorScheduleId) {
      const { schedule } = await checkedSchedule(booking.doctorScheduleId, session);
      if (roomId && String(roomId) !== String(schedule._id) && String(roomId) !== schedule.roomName) C.fail('Phiếu đặt khám không thuộc ca khám đang chọn.', 410);
      doctorId = schedule.doctorId;
    } else {
      const doctor = doctorId ? await C.Doctor.findById(doctorId).session(session).lean() : null;
      if (!doctor || !doctor.isActive) C.fail('Phiếu chưa có bác sĩ phụ trách hợp lệ. Vui lòng chọn lịch khám trước.', 409);
    }
    let patient = C.validId(booking.patientProfileId) ? await C.Patient.findOne({ _id: booking.patientProfileId, deleted: { $ne: true } }).session(session).lean() : null;
    if (!patient && identity) patient = await C.Patient.findOne({ cccd: identity, deleted: { $ne: true } }).session(session).lean();
    if (!patient && booking.patientCode && booking.patientCode !== 'Chưa cập nhật') patient = await C.Patient.findOne({ patientCode: booking.patientCode, deleted: { $ne: true } }).session(session).lean();
    if (!patient) patient = (await C.Patient.create([{
      fullName: booking.patientName, dateOfBirth: booking.patientDateOfBirth, phone: booking.phoneNumber || '', cccd: identity,
      ...(booking.userId ? { userId: booking.userId } : {})
    }], { session }))[0].toObject();
    else if (identity && !patient.cccd) patient = await C.Patient.findByIdAndUpdate(patient._id, { $set: { cccd: identity } }, { session, returnDocument: 'after' }).lean();
    return createVisit(booking, patient, doctorId, session);
  });
}
async function walkIn(body) {
  const patientId = C.id(body.patientProfileId, 'Mã hồ sơ bệnh nhân');
  const scheduleId = C.id(body.doctorScheduleId, 'Mã ca khám');
  const reason = C.text(body.reason, 'Lý do khám', 1000);
  const symptoms = C.text(body.symptoms, 'Triệu chứng', 5000);
  const requestId = body.requestId === undefined ? null : C.text(body.requestId, 'Mã lần tiếp nhận', 100, true);
  if (requestId && !/^[a-zA-Z0-9_-]{16,100}$/.test(requestId)) C.fail('Mã lần tiếp nhận chưa hợp lệ.');
  return C.tx([Booking, C.Visit, C.Patient, DoctorSchedule, require('../models/Operations').Notification], async session => {
    if (requestId) {
      const previousBooking = await Booking.findOne({ receptionRequestId: requestId }).session(session).lean();
      if (previousBooking) {
        if (previousBooking.patientProfileId !== patientId || String(previousBooking.doctorScheduleId) !== scheduleId) C.fail('Lần tiếp nhận đã được dùng cho một hồ sơ khác.', 409);
        const visit = await existingVisit(previousBooking, session);
        if (!visit) C.fail('Lần tiếp nhận chưa có hồ sơ khám hợp lệ.', 409);
        return { booking: { ...previousBooking, bookingId: previousBooking._id }, visit, repeated: true };
      }
    }
    const patient = await C.Patient.findOneAndUpdate({ _id: patientId, deleted: { $ne: true } }, { $inc: { __v: 1 } }, { session, returnDocument: 'after' }).lean();
    if (!patient) C.fail('Không tìm thấy hồ sơ bệnh nhân.', 404);
    const { schedule, doctor } = await checkedSchedule(scheduleId, session);
    if (await Booking.countDocuments({ doctorScheduleId: schedule._id, bookingState: { $ne: 'CANCELLED' } }).session(session) >= schedule.maxPatientsPerShift) C.fail('Ca khám đã đủ số lượng tiếp nhận.', 409);
    const last = await Booking.findOne({ doctorScheduleId: schedule._id }).sort({ queueNumber: -1 }).session(session).lean();
    const queueNumber = Math.max(schedule.maxQueueNumber || 0, last?.queueNumber || 0) + 1;
    const [booking] = await Booking.create([{
      patientProfileId: patientId, ...(patient.userId ? { userId: patient.userId } : {}), doctorScheduleId: schedule._id, doctorId: doctor._id,
      patientName: patient.fullName, patientDateOfBirth: patient.dateOfBirth, patientCode: patient.patientCode, phoneNumber: patient.phone || '',
      departmentName: schedule.departmentName || doctor.specialty, doctorName: doctor.fullName, roomName: schedule.roomName,
      date: new Date(`${schedule.workDate}T00:00:00+07:00`), scheduleSession: scheduleSession(schedule.shift), queueNumber,
      bookingState: 'CONFIRMED', ...(requestId ? { receptionRequestId: requestId } : {})
    }], { session });
    await require('../services/operations').bookingNotice(booking.toObject(), session);
    await DoctorSchedule.findByIdAndUpdate(schedule._id, { $set: { maxQueueNumber: queueNumber, currentQueueNumber: schedule.currentQueueNumber || queueNumber } }, { session });
    return createVisit(booking.toObject(), patient, doctor._id, session, reason, symptoms);
  });
}
async function completeLinkedBooking(visit, session) {
  if (!visit.bookingId) return;
  const saved = await Booking.findOneAndUpdate({ _id: visit.bookingId, visitId: visit._id, patientProfileId: String(visit.patientId) }, {
    $set: { status: true, bookingState: 'COMPLETED' }, $inc: { __v: 1 }
  }, { session, returnDocument: 'after' }).lean();
  if (saved) await require('../services/operations').bookingNotice(saved,session);
  if (!saved) C.fail('Liên kết phiếu đặt khám đã thay đổi. Vui lòng kiểm tra lại hồ sơ.', 409);
}
module.exports = { accept, walkIn, completeLinkedBooking, Booking, DoctorSchedule };
