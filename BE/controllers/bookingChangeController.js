const C = require('../utils/care');
const Booking = require('../models/Booking');
const Schedule = require('../models/DoctorSchedule');
const { Notification } = require('../models/Operations');
const op = require('../services/operations');
const shifts = value => ['AFTERNOON', 'Chiều'].includes(value) ? 'AFTERNOON' : ['EVENING', 'Tối'].includes(value) ? 'EVENING' : 'MORNING';
async function change(req, action) {
  const id = C.id(req.params.id, 'Mã phiếu khám');
  return C.tx([Booking, Schedule, Notification], async session => {
    const booking = await Booking.findById(id).session(session).lean(); if (!booking) C.fail('Không tìm thấy phiếu khám.', 404);
    if (booking.visitId || booking.status || booking.bookingState === 'COMPLETED') C.fail('Phiếu đã được tiếp nhận hoặc hoàn tất. Vui lòng xử lý tại lượt khám.', 409);
    if (booking.bookingState === 'CANCELLED') { if (['cancel', 'approve'].includes(action)) return booking; C.fail('Phiếu khám đã bị hủy.', 409); }
    const updates = {};
    if (action === 'reschedule') {
      const body = req.body || {};
      C.keys(body, ['date', 'timeSlot', 'doctorScheduleId', 'doctorId', 'doctorName', 'departmentName', 'roomName', 'roomArea', 'scheduleSession', 'note']);
      if (booking.bookingState === 'CANCEL_REQUESTED') C.fail('Đang chờ xử lý yêu cầu hủy. Chưa thể đổi lịch.', 409);
      const targetId = C.id(body.doctorScheduleId, 'Ca khám mới'), timeSlot = C.text(body.timeSlot, 'Khung giờ', 100, true);
      const schedules = new Map();
      for (const key of [...new Set([String(booking.doctorScheduleId || ''), targetId].filter(Boolean))].sort()) {
        const row = await Schedule.findOneAndUpdate({ _id: key }, { $inc: { __v: 1 } }, { session, returnDocument: 'after' }).lean();
        if (!row) C.fail('Ca khám không còn tồn tại.', 409); schedules.set(key, row);
      }
      const target = schedules.get(targetId), old = schedules.get(String(booking.doctorScheduleId));
      if (target.status !== 'ACTIVE' || target.workDate < C.todayVN()) C.fail('Ca khám mới đã hủy hoặc thuộc ngày đã qua.', 409);
      if (body.date && C.todayVN(new Date(body.date)) !== target.workDate) C.fail('Ngày khám không khớp ca làm việc.');
      if (old && String(old._id) === targetId && booking.timeSlot === timeSlot) C.fail('Bạn chưa chọn ca hoặc khung giờ khác.');
      const facility=(await require('./facilityController').rows()).find(f=>f._id===(target.facilityCode||'MAIN')&&f.isActive); if(!facility)C.fail('Cơ sở khám mới đã ngừng nhận lịch.',409);
      const doctor = await C.Doctor.findOne({ _id: target.doctorId, isActive: true }).session(session).lean(); if (!doctor) C.fail('Bác sĩ của ca mới đã ngừng hoạt động.', 409);
      const occupied = await Booking.countDocuments({ doctorScheduleId: target._id, bookingState: { $ne: 'CANCELLED' }, _id: { $ne: booking._id } }).session(session);
      const slot = target.timeSlots.find(s => s.time === timeSlot);
      if (occupied >= target.maxPatientsPerShift || !slot || !slot.isAvailable || slot.bookedCount >= slot.maxPatients) C.fail('Ca hoặc khung giờ mới đã hết chỗ.', 409);
      const oldSlot = old?.timeSlots.find(s => s.time === booking.timeSlot); if (oldSlot) oldSlot.bookedCount = Math.max(0, oldSlot.bookedCount - 1);
      slot.bookedCount++;
      const last = await Booking.findOne({ doctorScheduleId: target._id }).sort({ queueNumber: -1 }).session(session).lean();
      const queueNumber = Math.max(target.maxQueueNumber || 0, last?.queueNumber || 0) + 1;
      target.maxQueueNumber = queueNumber;
      for (const schedule of schedules.values()) await Schedule.findByIdAndUpdate(schedule._id, { $set: { timeSlots: schedule.timeSlots, maxQueueNumber: schedule.maxQueueNumber } }, { session, runValidators: true });
      Object.assign(updates, { doctorScheduleId: target._id, doctorId: doctor._id, doctorName: doctor.fullName, departmentName: target.departmentName || doctor.specialty,
        facilityCode: facility._id, facilityName: facility.name, roomName: target.roomName, date: new Date(`${target.workDate}T00:00:00+07:00`), scheduleSession: shifts(target.shift), timeSlot, queueNumber,
        bookingState: 'RESCHEDULED', ...(body.note === undefined ? {} : { note: C.text(body.note, 'Ghi chú', 2000) }) });
    } else if (action === 'confirm') {
      if (!['BOOKED', 'RESCHEDULED'].includes(booking.bookingState)) C.fail('Chỉ xác nhận phiếu mới đặt hoặc vừa đổi lịch.', 409);
      Object.assign(updates, { bookingState: 'CONFIRMED', confirmedBy: req.user.fullName, confirmedAt: new Date() });
    } else if (action === 'request') {
      if (booking.bookingState === 'CANCEL_REQUESTED') return booking;
      Object.assign(updates, { bookingState: 'CANCEL_REQUESTED', cancelReason: C.text(req.body?.cancelReason, 'Lý do hủy lịch', 1000, true) });
    } else if (action === 'reject') {
      if (booking.bookingState !== 'CANCEL_REQUESTED') C.fail('Phiếu này không có yêu cầu hủy đang chờ.', 409);
      Object.assign(updates, { bookingState: booking.confirmedAt ? 'CONFIRMED' : 'BOOKED', cancelReason: '', cancelResponseReason: C.text(req.body?.reason, 'Lý do từ chối hủy', 1000, true) });
    } else {
      if (action === 'approve' && booking.bookingState !== 'CANCEL_REQUESTED') C.fail('Phiếu này không có yêu cầu hủy đang chờ.', 409);
      if (booking.doctorScheduleId) {
        const schedule = await Schedule.findOneAndUpdate({ _id: booking.doctorScheduleId }, { $inc: { __v: 1 } }, { session, returnDocument: 'after' }).lean();
        if (schedule) { const slot = schedule.timeSlots.find(s => s.time === booking.timeSlot); if (slot) slot.bookedCount = Math.max(0, slot.bookedCount - 1);
          await Schedule.findByIdAndUpdate(schedule._id, { $set: { timeSlots: schedule.timeSlots } }, { session, runValidators: true }); }
      }
      Object.assign(updates, { bookingState: 'CANCELLED', cancelledAt: new Date() });
    }
    const saved = await Booking.findOneAndUpdate({ _id: id, __v: booking.__v }, { $set: updates, $inc: { __v: 1 } }, { session, returnDocument: 'after', runValidators: true }).lean();
    if (!saved) C.fail('Phiếu khám vừa thay đổi. Vui lòng tải lại.', 409);
    await op.bookingNotice(saved, session); return saved;
  });
}
for (const [name, action] of Object.entries({ rescheduleBooking: 'reschedule', cancelBooking: 'cancel', requestCancelBooking: 'request', confirmBooking: 'confirm', approveCancelBooking: 'approve', rejectCancelBooking: 'reject' })) exports[name] = C.action(async (req, res) => res.json({ success: true, data: { ...await change(req, action), bookingId: req.params.id }, message: 'Đã cập nhật phiếu khám.' }));
