const C = require('../utils/care');
const { Notification, Settings } = require('../models/Operations');
exports.settings = async session => {
  let q = Settings.findById('hospital'); if (session) q = q.session(session);
  return await q.lean() || { _id: 'hospital', lowStock: 10, nearExpiryDays: 30, reminderHours: 24, version: null };
};
exports.bookingNotice = async (booking, session, type) => {
  if (!booking?.userId) return;
  const state = type || booking.bookingState;
  const names = { BOOKED: 'Đã nhận yêu cầu đặt khám', CONFIRMED: 'Lịch khám đã được xác nhận', RESCHEDULED: 'Lịch khám đã thay đổi', CANCEL_REQUESTED: 'Đã nhận yêu cầu hủy lịch', CANCELLED: 'Lịch khám đã hủy', COMPLETED: 'Lượt khám đã hoàn thành', REMINDER: 'Nhắc lịch khám' };
  if (!names[state]) return;
  const day = C.todayVN(new Date(booking.date));
  const eventKey = state === 'REMINDER' ? `${booking._id}:reminder:${day}:${booking.timeSlot}` : `${booking._id}:${booking.__v || 0}:${state}`;
  const filter = { eventKey };
  let query = Notification.exists(filter); if (session) query = query.session(session);
  if (await query) return;
  const data = { userId: booking.userId, bookingId: booking._id, eventKey, type: state, title: names[state],
    message: `${booking.bookingCode || ''} · Ngày ${day}, ${booking.timeSlot || booking.scheduleSession}. Bác sĩ ${booking.doctorName || 'phụ trách'} · ${booking.facilityName || 'Hospital Medical Smart'} · ${booking.departmentName || ''} · ${booking.roomArea || ''}, ${booking.roomName || 'phòng khám'}. ${names[state]}.${booking.cancelResponseReason ? ` Lý do giữ lịch: ${booking.cancelResponseReason}` : ''}` };
  try { if (session) await Notification.create([data], { session }); else await Notification.create(data); }
  catch (error) { if (error.code !== 11000 || session) throw error; }
};
exports.reminders = async (now = new Date()) => {
  const Booking = require('../models/Booking');
  const cfg = await exports.settings(), until = new Date(now.getTime() + cfg.reminderHours * 3600000);
  // Quét theo con trỏ để không bỏ sót lịch khi số lượng vượt một trang.
  let after;
  for (;;) {
    const rows = await Booking.find({ bookingState: { $in: ['CONFIRMED', 'RESCHEDULED'] }, status: false,
      date: { $gte: new Date(`${C.todayVN(now)}T00:00:00+07:00`), $lt: new Date(until.getTime() + 86400000) }, ...(after ? { _id: { $gt: after } } : {}) }).sort({ _id: 1 }).limit(200).lean();
    for (const row of rows) {
      const hour = /^(\d{2}:\d{2})/.exec(row.timeSlot || '')?.[1] || ({ MORNING: '07:30', AFTERNOON: '13:30', EVENING: '17:30' }[row.scheduleSession]);
      if (!hour || row.visitId) continue;
      const starts = new Date(`${C.todayVN(new Date(row.date))}T${hour}:00+07:00`);
      if (starts > now && starts <= until) {
        // Đọc lại trong giao dịch để tuần tự hóa với hủy/đổi lịch.
        await C.tx([Notification, Booking], async session => {
          const current = await Booking.findOneAndUpdate({ _id: row._id, __v: row.__v, bookingState: row.bookingState }, { $inc: { reminderCheck: 1 } }, { session, returnDocument: 'after' }).lean();
          if (current && !current.visitId) await exports.bookingNotice(current, session, 'REMINDER');
        });
      }
    }
    if (rows.length < 200) break; after = rows[rows.length - 1]._id;
  }
};
let running = false;
exports.start = () => {
  const tick = async () => { if (running) return; running = true; try { await exports.reminders(); } catch (e) { console.error('Nhắc lịch:', e.name); } finally { running = false; } };
  const timer = setInterval(tick, 60000); timer.unref(); void tick(); return () => clearInterval(timer);
};
