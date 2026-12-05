const C = require('./care');
const Booking = require('../models/Booking');
const DoctorSchedule = require('../models/DoctorSchedule');
const normalizedSession = shift => ['AFTERNOON', 'Chiều'].includes(shift) ? 'AFTERNOON' : ['EVENING', 'Tối'].includes(shift) ? 'EVENING' : 'MORNING';

module.exports = async (body, existingSession) => {
  C.keys(body, ['userId', 'patientProfileId', 'profile', 'schedules', 'doctorScheduleId', 'doctorId', 'departmentName', 'doctorName', 'roomArea', 'roomName', 'date', 'scheduleSession', 'timeSlot', 'price', 'note', 'requestId', 'patientName', 'patientDateOfBirth', 'patientCode', 'phoneNumber', 'facilityCode']);
  const profileId = body.patientProfileId || body.profile?.patientProfileId || body.profile?._id || 'GUEST_PROFILE';
  const patientId = C.validId(profileId) ? C.id(profileId) : null;
  if (!patientId && profileId !== 'GUEST_PROFILE') C.fail('Mã hồ sơ bệnh nhân chưa hợp lệ.');
  const requestId = body.requestId === undefined ? null : C.text(body.requestId, 'Mã lần đặt khám', 100, true);
  if (requestId && !/^[a-zA-Z0-9_-]{16,100}$/.test(requestId)) C.fail('Mã lần đặt khám chưa hợp lệ.');
  const requested = Array.isArray(body.schedules) && body.schedules.length ? body.schedules : [body];
  if (requested.length > 10) C.fail('Mỗi lần đặt tối đa 10 lịch khám.');
  const items = requested.map(item => {
    const date = new Date(item.date);
    if (!Number.isFinite(date.getTime())) C.fail('Vui lòng chọn ngày khám hợp lệ.');
    const day = C.todayVN(date);
    if (day < C.todayVN()) C.fail('Không đặt khám vào ngày đã qua.');
    return { scheduleId: item.doctorScheduleId ? C.id(item.doctorScheduleId, 'Mã ca khám') : null,
      doctorId: item.doctorId ? C.id(item.doctorId, 'Mã bác sĩ') : null, day, timeSlot: C.text(item.timeSlot, 'Khung giờ', 100),
      session: normalizedSession(item.scheduleSession), note: C.text(item.note ?? body.note, 'Ghi chú', 2000),
      roomArea: C.text(item.roomArea, 'Khu khám', 100), roomName: C.text(item.roomName, 'Phòng khám', 100) };
  });
  for (const item of items) {
    if (!item.scheduleId) {
      const schedule = item.doctorId && await DoctorSchedule.findOne({doctorId:item.doctorId,workDate:item.day,shift:item.session,status:'ACTIVE'}).select('_id').lean();
      if (!schedule) C.fail('Chọn ca làm việc còn khả dụng của bác sĩ trước khi đặt lịch.',409);
      item.scheduleId=String(schedule._id);
    }
  }
  const identities = items.map(item => `${item.scheduleId || item.doctorId}:${item.day}:${item.timeSlot}`);
  if (new Set(identities).size !== identities.length) C.fail('Danh sách có lịch khám bị trùng.');
  const work = async session => {
    const patient = patientId ? await C.Patient.findOne({ _id: patientId, deleted: { $ne: true } }).session(session).lean() : null;
    if (patientId && !patient) C.fail('Không tìm thấy hồ sơ bệnh nhân.', 404);
    const patientName = patient?.fullName || C.text(body.profile?.fullName || body.patientName, 'Họ tên người đi khám', 150, true);
    const phoneNumber = patient?.phone || C.text(body.profile?.phoneNumber || body.profile?.phone || body.phoneNumber, 'Số điện thoại', 30);
    const ownerId = patient?.userId || (body.userId ? C.id(body.userId, 'Mã tài khoản') : null);
    const result = [];
    // Khóa ca theo thứ tự cố định để cấp STT và cập nhật chỗ trống trong cùng giao dịch.
    const schedules = new Map();
    for (const scheduleId of [...new Set(items.map(item => item.scheduleId).filter(Boolean))].sort()) {
      const schedule = await DoctorSchedule.findOneAndUpdate({ _id: scheduleId, status: 'ACTIVE' }, { $inc: { __v: 1 } }, { session, returnDocument: 'after' }).lean();
      if (!schedule) C.fail('Ca khám đã hủy hoặc không tồn tại.', 409);
      schedules.set(scheduleId, schedule);
    }
    for (const [index, item] of items.entries()) {
      const itemRequest = requestId ? `${requestId}_${index}` : null;
      if (itemRequest) {
        const previous = await Booking.findOne({ bookingRequestId: itemRequest }).session(session).lean();
        if (previous) {
          if (previous.patientProfileId !== String(profileId) || String(previous.doctorScheduleId || '') !== String(item.scheduleId || '') || previous.timeSlot !== item.timeSlot || C.todayVN(previous.date) !== item.day) C.fail('Lần đặt khám đã được dùng cho nội dung khác.', 409);
          result.push({ ...previous, bookingId: previous._id }); continue;
        }
      }
      const schedule = item.scheduleId ? schedules.get(item.scheduleId) : null;
      if (schedule && schedule.workDate !== item.day) C.fail('Ngày đặt khám không trùng với ca làm việc đã chọn.', 409);
      const doctorId = schedule?.doctorId || item.doctorId;
      const doctor = doctorId ? await C.Doctor.findById(doctorId).session(session).lean() : null;
      if (!doctor || !doctor.isActive) C.fail('Bác sĩ đã ngừng hoạt động hoặc chưa được chọn.', 409);
      const facilityCode=schedule?.facilityCode || 'MAIN';
      const facility=(await require('../controllers/facilityController').rows()).find(f=>f._id===facilityCode&&f.isActive);
      if(!facility) C.fail('Cơ sở khám đã ngừng nhận lịch.',409);
      let queueNumber;
      if (schedule) {
        const occupied = await Booking.countDocuments({ doctorScheduleId: schedule._id, bookingState: { $ne: 'CANCELLED' } }).session(session);
        if (occupied >= schedule.maxPatientsPerShift) C.fail('Ca khám đã đủ số lượng tiếp nhận.', 409);
        const slot = schedule.timeSlots.find(slot => slot.time === item.timeSlot);
        if (schedule.timeSlots.length && (!slot || !slot.isAvailable || slot.bookedCount >= slot.maxPatients)) C.fail('Khung giờ không còn chỗ trống. Vui lòng chọn lại lịch.', 409);
        const last = await Booking.findOne({ doctorScheduleId: schedule._id }).sort({ queueNumber: -1 }).session(session).lean();
        queueNumber = Math.max(schedule.maxQueueNumber || 0, last?.queueNumber || 0) + 1;
        if (slot) slot.bookedCount += 1;
        schedule.maxQueueNumber = queueNumber;
        await DoctorSchedule.findByIdAndUpdate(schedule._id, { $set: { maxQueueNumber: queueNumber, timeSlots: schedule.timeSlots } }, { session, runValidators: true });
      } else {
        const previous = await Booking.findOne({ doctorId: doctor._id, date: new Date(`${item.day}T00:00:00+07:00`) }).sort({ queueNumber: -1 }).session(session).lean();
        queueNumber = (previous?.queueNumber || 0) + 1;
      }
      const [booking] = await Booking.create([{
        ...(ownerId ? { userId: ownerId } : {}), patientProfileId: String(profileId), patientName,
        patientDateOfBirth: patient?.dateOfBirth || body.profile?.dateOfBirth || body.patientDateOfBirth || null,
        patientCode: patient?.patientCode || body.profile?.patientCode || 'Chưa cập nhật', phoneNumber,
        doctorId: doctor._id, doctorScheduleId: schedule?._id || null, doctorName: doctor.fullName,
        facilityCode, facilityName: facility.name, departmentName: schedule?.departmentName || doctor.specialty, roomArea: item.roomArea || 'Khu khám', roomName: schedule?.roomName || item.roomName,
        date: new Date(`${item.day}T00:00:00+07:00`), scheduleSession: schedule ? normalizedSession(schedule.shift) : item.session,
        timeSlot: item.timeSlot, queueNumber, price: 150000, note: item.note, bookingState: 'BOOKED',
        ...(itemRequest ? { bookingRequestId: itemRequest } : {})
      }], { session });
      await require('../services/operations').bookingNotice(booking.toObject(), session);
      result.push({ ...booking.toObject(), bookingId: booking._id });
    }
    return result;
  };
  return existingSession ? work(existingSession) : C.tx([Booking, DoctorSchedule, require('../models/Operations').Notification], work);
};
