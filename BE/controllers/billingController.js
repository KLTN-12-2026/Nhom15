const C = require('../utils/care');
const B = require('../utils/billing');
const { Invoice, Payment } = require('../models/BillingModels');
const LabOrder = require('../models/LabOrder');
const { Prescription, ImagingOrder } = require('../models/CareModels');

const quoteFields = ['consultationFee', 'discount', 'discountReason'];
async function visitOf(id) {
  const visit = await C.Visit.findById(id).lean();
  if (!visit) C.fail('Không tìm thấy lượt khám.', 404);
  if (visit.status === 'cancelled') C.fail('Lượt khám đã hủy, không lập viện phí.', 409);
  return visit;
}
exports.visits = C.action(async (req, res) => {
  const paging = C.page(req.query), result = await C.list(C.Visit, { status: 'completed' }, paging, C.people);
  const invoices = await Invoice.find({ visitId: { $in: result.data.map(visit => visit._id) }, active: true }).select('visitId code total status').lean();
  result.data = result.data.map(visit => ({ ...visit, invoice: invoices.find(invoice => String(invoice.visitId) === String(visit._id)) || null }));
  res.json(result);
});
exports.list = C.action(async (req, res) => {
  const paging = C.page(req.query, ['status']), filter = {};
  if (req.query.status) filter.status = C.choice(req.query.status, ['unpaid', 'paid', 'cancelled'], 'Trạng thái hóa đơn');
  res.json(await C.list(Invoice, filter, paging));
});
exports.context = C.action(async (req, res) => {
  C.page(req.query);
  const visitId = C.id(req.params.visitId, 'Mã lượt khám'), visit = await visitOf(visitId);
  const people = await C.people(C.Visit.findById(visitId)).lean();
  const invoices = await Invoice.find({ visitId }).sort({ createdAt: -1, _id: -1 }).lean();
  const payments = await Payment.find({ visitId }).lean();
  const quote = await B.estimate(visit, {}, null, true);
  C.response(res, { visit: people, quote, invoices: invoices.map(invoice => ({ ...invoice, payment: payments.find(payment => String(payment.invoiceId) === String(invoice._id)) || null })) });
});
exports.quote = C.action(async (req, res) => {
  C.keys(req.body, quoteFields);
  const visit = await visitOf(C.id(req.params.visitId, 'Mã lượt khám'));
  C.response(res, await B.estimate(visit, req.body));
});
exports.get = C.action(async (req, res) => {
  const invoice = await Invoice.findById(C.id(req.params.id, 'Mã hóa đơn')).lean();
  if (!invoice) C.fail('Không tìm thấy hóa đơn.', 404);
  C.response(res, { ...invoice, payment: await Payment.findOne({ invoiceId: invoice._id }).lean() });
});
exports.create = C.action(async (req, res) => {
  C.keys(req.body, [...quoteFields, 'requestId', 'expectedSourceHash']);
  const visitId = C.id(req.params.visitId, 'Mã lượt khám'), requestId = B.requestId(req.body.requestId);
  const expectedHash = C.text(req.body.expectedSourceHash, 'Bản tính chi phí', 64, true);
  if (!/^[a-f0-9]{64}$/.test(expectedHash)) C.fail('Vui lòng tính lại chi phí trước khi lập hóa đơn.');
  const result = await C.tx([Invoice, LabOrder, ImagingOrder, Prescription], async session => {
    const visit = await C.lockVisit(visitId, session, ['completed'], false);
    const previous = await Invoice.findOne({ requestId }).session(session).lean();
    if (previous) {
      if (String(previous.visitId) !== visitId || previous.sourceHash !== expectedHash) C.fail('Lần lập hóa đơn đã được dùng cho thông tin khác.', 409);
      return { invoice: previous, repeated: true };
    }
    if (await Invoice.exists({ visitId, active: true }).session(session)) C.fail('Lượt khám đã có hóa đơn đang hiệu lực. Vui lòng mở hóa đơn hiện có.', 409);
    const quote = await B.estimate(visit, req.body, session);
    if (!quote.canCreate || quote.sourceHash !== expectedHash) C.fail('Chi phí hoặc trạng thái đã thay đổi. Vui lòng tính lại trước khi lập hóa đơn.', 409);
    const patient = await C.Patient.findById(visit.patientId).session(session).lean();
    const doctor = visit.doctorId ? await C.Doctor.findById(visit.doctorId).session(session).lean() : null;
    const [invoice] = await Invoice.create([{
      code: B.code('HD'), visitId, patientId: visit.patientId, doctorId: visit.doctorId || undefined,
      patient: { patientCode: patient.patientCode, fullName: patient.fullName, phone: patient.phone || '', address: patient.address || '' },
      doctor: doctor ? { doctorCode: doctor.doctorCode, fullName: doctor.fullName, specialty: doctor.specialty } : {},
      items: quote.items, consultationFee: quote.consultationFee, subtotal: quote.subtotal, discount: quote.discount,
      discountReason: quote.discountReason, total: quote.total, sourceHash: quote.sourceHash, requestId,
      createdByUserId: B.actor(req)
    }], { session });
    return { invoice: invoice.toObject(), repeated: false };
  });
  C.response(res, result.invoice, result.repeated ? 'Đã tìm lại hóa đơn của lần lập trước.' : 'Đã lập hóa đơn viện phí.', result.repeated ? 200 : 201);
});
exports.cancel = C.action(async (req, res) => {
  C.keys(req.body, ['expectedVersion', 'reason']);
  const invoiceId = C.id(req.params.id, 'Mã hóa đơn'), expected = C.version(req.body.expectedVersion), reason = C.text(req.body.reason, 'Lý do hủy hóa đơn', 1000, true);
  const reference = await Invoice.findById(invoiceId).lean(); if (!reference) C.fail('Không tìm thấy hóa đơn.', 404);
  const data = await C.tx([Invoice, Payment], async session => {
    await C.lockVisit(reference.visitId, session, ['completed'], false);
    const invoice = await Invoice.findById(invoiceId).session(session).lean();
    if (invoice.version !== expected || invoice.status !== 'unpaid' || !invoice.active || await Payment.exists({ invoiceId }).session(session)) C.fail('Chỉ hủy hóa đơn chưa thu và chưa được thay đổi. Vui lòng xem bản mới.', 409);
    return Invoice.findOneAndUpdate({ _id: invoiceId, version: expected, status: 'unpaid', active: true }, { $set: { status: 'cancelled', active: false, cancelReason: reason, cancelledAt: new Date(), cancelledByUserId: B.actor(req) }, $inc: { version: 1 } }, { session, returnDocument: 'after', runValidators: true }).lean();
  });
  C.response(res, data, 'Đã hủy hóa đơn chưa thu. Bản hủy được giữ để tra cứu.');
});
exports.pay = C.action(async (req, res) => {
  C.keys(req.body, ['expectedVersion', 'requestId', 'amount', 'method', 'reference', 'note']);
  const invoiceId = C.id(req.params.id, 'Mã hóa đơn'), expected = C.version(req.body.expectedVersion), requestId = B.requestId(req.body.requestId);
  const amount = B.amount(req.body.amount, 'Số tiền thu'), method = C.choice(req.body.method, ['cash', 'bank_transfer', 'no_charge'], 'Phương thức thu');
  const reference = C.text(req.body.reference, 'Mã giao dịch chuyển khoản', 150, method === 'bank_transfer'), note = C.text(req.body.note, 'Ghi chú thu tiền', 1000);
  const referenceInvoice = await Invoice.findById(invoiceId).lean(); if (!referenceInvoice) C.fail('Không tìm thấy hóa đơn.', 404);
  const result = await C.tx([Invoice, Payment], async session => {
    const visit = await C.lockVisit(referenceInvoice.visitId, session, ['completed'], false);
    const previous = await Payment.findOne({ requestId }).session(session).lean();
    if (previous) {
      if (String(previous.invoiceId) !== invoiceId || previous.amount !== amount || previous.method !== method || previous.reference !== reference || previous.note !== note) C.fail('Lần thu tiền đã được dùng cho thông tin khác.', 409);
      return { invoice: await Invoice.findById(invoiceId).session(session).lean(), payment: previous, repeated: true };
    }
    const invoice = await Invoice.findById(invoiceId).session(session).lean();
    if (invoice.version !== expected || invoice.status !== 'unpaid' || !invoice.active || await Payment.exists({ invoiceId }).session(session)) C.fail('Hóa đơn đã thu, đã hủy hoặc vừa thay đổi. Vui lòng xem bản mới.', 409);
    if (amount !== invoice.total) C.fail('Số tiền thu phải đúng tổng tiền của hóa đơn.');
    if ((amount === 0) !== (method === 'no_charge')) C.fail('Hóa đơn 0 đồng cần chọn xác nhận không thu tiền; hóa đơn có tiền cần chọn tiền mặt hoặc chuyển khoản.');
    const quote = await B.estimate(visit, { consultationFee: invoice.consultationFee, discount: invoice.discount, discountReason: invoice.discountReason }, session);
    if (quote.sourceHash !== invoice.sourceHash) C.fail('Các khoản thu đã thay đổi. Hủy hóa đơn chưa thu và lập lại trước khi xác nhận thanh toán.', 409);
    const recordedAt = new Date();
    const [payment] = await Payment.create([{ code: B.code('PT'), invoiceId, visitId: invoice.visitId, patientId: invoice.patientId, amount, method, reference, note, requestId, recordedAt, recordedByUserId: B.actor(req) }], { session });
    const saved = await Invoice.findOneAndUpdate({ _id: invoiceId, version: expected, status: 'unpaid', active: true }, { $set: { status: 'paid', paymentId: payment._id, paidAt: recordedAt }, $inc: { version: 1 } }, { session, returnDocument: 'after', runValidators: true }).lean();
    if (!saved) C.fail('Hóa đơn vừa thay đổi. Vui lòng xem bản mới.', 409);
    return { invoice: saved, payment: payment.toObject(), repeated: false };
  });
  C.response(res, { ...result.invoice, payment: result.payment }, result.repeated ? 'Đã tìm lại lần thu tiền đã ghi nhận.' : 'Đã ghi nhận thanh toán.', result.repeated ? 200 : 201);
});
