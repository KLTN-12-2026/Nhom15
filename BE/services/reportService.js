const C = require('../utils/care');
const Booking = require('../models/Booking');
const { Invoice, Payment } = require('../models/BillingModels');
const { Medicine, MedicineBatch, StockMovement } = require('../models/CareModels');
const names = { cash: 'Tiền mặt', bank_transfer: 'Chuyển khoản', no_charge: 'Không thu tiền' };
function range(query) {
  C.keys(query, ['from', 'to', 'group', 'type', 'format']);
  const to = C.dateOnly(query.to || C.todayVN()), from = C.dateOnly(query.from || `${to.slice(0, 7)}-01`);
  const start = new Date(`${from}T00:00:00+07:00`), end = new Date(new Date(`${to}T00:00:00+07:00`).getTime() + 86400000);
  if (end <= start || end - start > 366 * 86400000) C.fail('Chọn khoảng báo cáo từ 1 đến 366 ngày.');
  return { from, to, start, end, group: C.choice(query.group || 'day', ['day', 'month'], 'Nhóm thời gian') };
}
const bounded = async query => { const rows = await query.limit(50001).lean(); if (rows.length > 50000) C.fail('Báo cáo vượt 50.000 bản ghi. Hãy chọn khoảng ngày ngắn hơn.', 422); return rows; };
exports.range = range;
exports.build = async query => {
  const r = range(query), when = { $gte: r.start, $lt: r.end };
  // Cùng một ảnh chụp dữ liệu cho số liệu trên màn hình và các bảng xuất.
  return C.tx([Invoice, Payment], async session => {
    const counts = { patients: await C.Patient.countDocuments({ deleted: { $ne: true } }).session(session), doctors: await C.Doctor.countDocuments({ isActive: true }).session(session) };
    const bookings = await bounded(Booking.find({ date: when }).session(session).select('date bookingState'));
    const visits = await bounded(C.Visit.find({ examinedAt: when }).session(session).select('patientId doctorId examinedAt status'));
    const payments = await bounded(Payment.find({ recordedAt: when }).session(session).select('code invoiceId amount method recordedAt'));
    const invoiceIds = payments.map(p => p.invoiceId);
    const invoices = await bounded(Invoice.find({ _id: { $in: invoiceIds } }).session(session).select('code status'));
    const invoiceMap = new Map(invoices.map(i => [String(i._id), i]));
    const movements = await bounded(StockMovement.find({ type: 'dispense', createdAt: when }).session(session).select('medicineId quantityChange prescriptionId'));
    const medicines = await bounded(Medicine.find({ _id: { $in: [...new Set(movements.map(m => String(m.medicineId)))] } }).session(session).select('code name unit'));
    const doctors = await bounded(C.Doctor.find({ _id: { $in: [...new Set(visits.map(v => String(v.doctorId)).filter(C.validId))] } }).session(session).select('specialty'));
    const doctorMap = new Map(doctors.map(d => [String(d._id), d.specialty || 'Chưa xác định']));
    const activity = new Map();
    for (let d = new Date(r.start); d < r.end; d = new Date(d.getTime() + 86400000)) { const key = C.todayVN(d).slice(0, r.group === 'month' ? 7 : 10); if (!activity.has(key)) activity.set(key, { period: key, appointments: 0, cancelled: 0, visits: 0, completed: 0, revenue: 0 }); }
    const bucket = date => activity.get(C.todayVN(new Date(date)).slice(0, r.group === 'month' ? 7 : 10));
    bookings.forEach(b => { bucket(b.date).appointments++; if (b.bookingState === 'CANCELLED') bucket(b.date).cancelled++; });
    visits.forEach(v => { bucket(v.examinedAt).visits++; if (v.status === 'completed') bucket(v.examinedAt).completed++; });
    // Doanh thu chỉ lấy giao dịch đã ghi nhận, theo ngày thu, không cộng lại hóa đơn hay tiền dự kiến.
    const revenue = payments.map(p => {
      const invoice = invoiceMap.get(String(p.invoiceId));
      if (!invoice || invoice.status !== 'paid') C.fail('Có giao dịch thu không khớp hóa đơn đã thanh toán. Cần kiểm tra dữ liệu.', 409);
      bucket(p.recordedAt).revenue += p.amount;
      return { receipt: p.code, invoice: invoice.code, date: new Date(p.recordedAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }), method: names[p.method], amount: p.amount };
    });
    const specialties = new Map();
    visits.filter(v => v.status !== 'cancelled').forEach(v => { const name = doctorMap.get(String(v.doctorId)) || 'Chưa xác định'; if (!specialties.has(name)) specialties.set(name, { specialty: name, patients: new Set(), visits: 0 }); const group = specialties.get(name); group.patients.add(String(v.patientId)); group.visits++; });
    const usage = medicines.map(m => { const rows = movements.filter(r => String(r.medicineId) === String(m._id)); return { code: m.code, name: m.name, unit: m.unit, quantity: rows.reduce((sum, r) => sum - r.quantityChange, 0), prescriptions: new Set(rows.map(r => String(r.prescriptionId))).size }; }).sort((a, b) => b.quantity - a.quantity);
    const totalRevenue = revenue.reduce((sum, row) => sum + row.amount, 0); if (!Number.isSafeInteger(totalRevenue)) C.fail('Tổng tiền vượt giới hạn báo cáo an toàn.', 422);
    return { range: { from: r.from, to: r.to, group: r.group, timeZone: 'Asia/Ho_Chi_Minh' }, generatedAt: new Date(),
      totals: { ...counts, visits: visits.length, completed: visits.filter(v => v.status === 'completed').length, appointments: bookings.length, payments: payments.length, revenue: totalRevenue },
      activity: [...activity.values()], specialties: [...specialties.values()].map(x => ({ ...x, patients: x.patients.size })), revenue, medicineUsage: usage };
  });
};
exports.stockAlerts = async () => {
  const cfg = await require('./operations').settings(), today = C.todayVN(), near = C.todayVN(new Date(Date.now() + cfg.nearExpiryDays * 86400000));
  const medicines = await bounded(Medicine.find({ isActive: true }).select('code name unit'));
  const batches = await bounded(MedicineBatch.find({ isActive: true, quantity: { $gt: 0 } }).select('medicineId batchCode expiryDate quantity'));
  return { settings: cfg, asOf: today,
    lowStock: medicines.map(m => ({ ...m, available: batches.filter(b => String(b.medicineId) === String(m._id) && b.expiryDate >= today).reduce((sum, b) => sum + b.quantity, 0) })).filter(m => m.available <= cfg.lowStock),
    expiring: batches.filter(b => b.expiryDate >= today && b.expiryDate <= near).map(b => ({ ...b, medicine: medicines.find(m => String(m._id) === String(b.medicineId)) })),
    expired: batches.filter(b => b.expiryDate < today).map(b => ({ ...b, medicine: medicines.find(m => String(m._id) === String(b.medicineId)) })) };
};
