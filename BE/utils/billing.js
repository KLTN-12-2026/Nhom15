const crypto = require('crypto');
const C = require('./care');
const { Invoice, MAX_MONEY } = require('../models/BillingModels');
const Booking = require('../models/Booking');
const LabOrder = require('../models/LabOrder');
const { Prescription, ImagingOrder } = require('../models/CareModels');

const amount = (value, label) => C.integer(value, label, 0, MAX_MONEY);
const requestId = value => {
  const text = C.text(value, 'Mã lần thao tác', 100, true);
  if (!/^[a-zA-Z0-9_-]{16,100}$/.test(text)) C.fail('Không nhận diện được lần thao tác. Vui lòng mở lại màn hình.');
  return text;
};
const code = prefix => `${prefix}${C.todayVN().replace(/-/g, '')}${crypto.randomBytes(7).toString('hex').toUpperCase()}`;
// Người lập và thu tiền lấy từ tài khoản đã xác thực, không nhận từ request body.
const actor = req => {
  const value = req.user?._id || req.user?.id;
  return value && C.validId(String(value)) ? String(value) : undefined;
};
const noInvoice = async (visitId, session) => {
  if (await Invoice.exists({ visitId, active: true }).session(session)) C.fail('Chỉ định đã thuộc hóa đơn đang hiệu lực. Hủy hóa đơn chưa thu trước khi hủy chỉ định.', 409);
};
function line(type, sourceId, suffix, fields) {
  const price = fields.price, quantity = fields.quantity ?? 1;
  if (!Number.isSafeInteger(price) || price < 0 || price > MAX_MONEY || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100000 || !Number.isSafeInteger(price * quantity) || price * quantity > MAX_MONEY)
    C.fail('Giá hoặc số lượng trong hồ sơ chưa hợp lệ. Vui lòng kiểm tra lại danh mục và chỉ định.', 409);
  return { key: `${type}:${sourceId}${suffix ? `:${suffix}` : ''}`, type, sourceId, code: fields.code || '', name: fields.name, unit: fields.unit || 'lần', quantity, unitPrice: price, amount: price * quantity };
}
async function sources(visit, session) {
  const run = query => session ? query.session(session) : query;
  // Giao dịch thực hiện tuần tự, cùng snapshot.
  const booking = visit.bookingId ? await run(Booking.findById(visit.bookingId)).lean() : null;
  if (visit.bookingId && (!booking || String(booking.visitId) !== String(visit._id) || booking.patientProfileId !== String(visit.patientId))) C.fail('Liên kết phiếu đặt khám đã thay đổi.', 409);
  const labs = await run(LabOrder.find({ visitId: visit._id, status: { $ne: 'cancelled' } }).sort({ _id: 1 })).lean();
  const images = await run(ImagingOrder.find({ visitId: visit._id, status: { $ne: 'cancelled' } }).sort({ _id: 1 })).lean();
  const prescription = await run(Prescription.findById(visit._id)).lean();
  for (const record of [...labs, ...images, prescription]) C.sameAssignment(record, visit);
  return { booking, labs, images, prescription };
}
async function estimate(visit, body, session, allowMissingFee = false) {
  const data = await sources(visit, session);
  const fixedFee = data.booking ? amount(data.booking.price, 'Phí khám trong phiếu đặt khám') : null;
  if (fixedFee !== null && body.consultationFee !== undefined && body.consultationFee !== fixedFee) C.fail('Phí khám cần khớp với phí đã lưu trong phiếu đặt khám.');
  const fee = fixedFee ?? (body.consultationFee === undefined && allowMissingFee ? null : amount(body.consultationFee, 'Phí khám'));
  const discount = amount(body.discount ?? 0, 'Số tiền giảm');
  const discountReason = C.text(body.discountReason, 'Lý do giảm phí', 1000, discount > 0);
  const items = [];
  if (fee !== null) items.push(line('consultation', visit._id, '', { code: 'KHAM', name: 'Phí khám bệnh', unit: 'lượt', price: fee }));
  for (const order of data.labs) items.push(line('lab', order._id, '', { code: order.testSnapshot.testCode, name: order.testSnapshot.testName, price: order.testSnapshot.price }));
  for (const order of data.images) items.push(line('imaging', order._id, '', { code: order.service.code, name: order.service.name, price: order.service.price }));
  if (data.prescription && ['issued', 'dispensed'].includes(data.prescription.status)) {
    for (const row of data.prescription.lines) items.push(line('medicine', data.prescription._id, String(row.medicineId), { code: row.medicine.code, name: `${row.medicine.name}${row.medicine.strength ? ` · ${row.medicine.strength}` : ''}`, unit: row.medicine.unit, price: row.medicine.price, quantity: row.quantity }));
  }
  if (items.length > 500 || new Set(items.map(item => item.key)).size !== items.length) C.fail('Danh sách khoản thu chưa hợp lệ hoặc vượt quá 500 dòng.', 409);
  const subtotal = items.reduce((sum, item) => sum + item.amount, 0); amount(subtotal, 'Tổng chi phí');
  if (discount > subtotal) C.fail('Số tiền giảm không được vượt quá tổng chi phí.');
  const warnings = [];
  if (fee === null) warnings.push('Lượt khám này chưa có phí khám từ phiếu đặt. Vui lòng nhập phí khám, kể cả khi bằng 0.');
  if (data.prescription?.status === 'draft') warnings.push('Đơn thuốc còn là bản nháp, chưa được tính vào viện phí.');
  if (visit.status !== 'completed') warnings.push('Hoàn tất lượt khám trước khi lập hóa đơn tổng.');
  const sourceHash = crypto.createHash('sha256').update(JSON.stringify({ visitId: String(visit._id), patientId: String(visit.patientId), doctorId: String(visit.doctorId || ''), items, fee, discount, discountReason })).digest('hex');
  return { items, consultationFee: fee, feeFromBooking: fixedFee !== null, subtotal, discount, discountReason, total: subtotal - discount, currency: 'VND', sourceHash, canCreate: visit.status === 'completed' && fee !== null && data.prescription?.status !== 'draft', warnings };
}
module.exports = { amount, requestId, code, actor, noInvoice, estimate, MAX_MONEY };
