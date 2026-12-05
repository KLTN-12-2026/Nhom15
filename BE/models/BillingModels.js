const mongoose = require('mongoose');
const { Schema } = mongoose;
const MAX_MONEY = 1000000000000;
const money = { type: Number, required: true, min: 0, max: MAX_MONEY, validate: Number.isSafeInteger };
const ref = model => ({ type: Schema.Types.ObjectId, ref: model });
const itemSchema = new Schema({
  key: { type: String, required: true },
  type: { type: String, enum: ['consultation', 'lab', 'imaging', 'medicine'], required: true },
  sourceId: { type: Schema.Types.ObjectId, required: true },
  code: { type: String, default: '' }, name: { type: String, required: true }, unit: { type: String, required: true },
  quantity: { type: Number, required: true, min: 1, max: 100000, validate: Number.isSafeInteger },
  unitPrice: money, amount: money
}, { _id: false });
const invoiceSchema = new Schema({
  code: { type: String, required: true, unique: true, immutable: true },
  visitId: { ...ref('Visit'), required: true, immutable: true },
  patientId: { ...ref('Patient'), required: true, immutable: true }, doctorId: { ...ref('Doctor'), immutable: true },
  patient: { patientCode: String, fullName: String, phone: String, address: String },
  doctor: { doctorCode: String, fullName: String, specialty: String },
  items: { type: [itemSchema], required: true, validate: value => value.length > 0 && value.length <= 500 },
  consultationFee: money, subtotal: money, discount: money, total: money,
  discountReason: { type: String, maxlength: 1000, default: '' },
  sourceHash: { type: String, required: true, match: /^[a-f0-9]{64}$/ },
  currency: { type: String, enum: ['VND'], default: 'VND', required: true },
  status: { type: String, enum: ['unpaid', 'paid', 'cancelled'], default: 'unpaid', required: true },
  active: { type: Boolean, default: true, required: true },
  version: { type: Number, default: 0, required: true, min: 0, validate: Number.isSafeInteger },
  requestId: { type: String, required: true, unique: true, immutable: true },
  createdByUserId: ref('User'), paymentId: ref('BillingPayment'), paidAt: Date,
  cancelledAt: Date, cancelledByUserId: ref('User'), cancelReason: { type: String, maxlength: 1000 }
}, { timestamps: true, collection: 'invoices', bufferCommands: false, strict: 'throw' });
invoiceSchema.index({ visitId: 1 }, { unique: true, partialFilterExpression: { active: true } });
invoiceSchema.index({ status: 1, createdAt: -1 });
invoiceSchema.pre('validate', function () {
  const sum = this.items.reduce((total, item) => total + item.amount, 0);
  if (this.items.some(item => item.amount !== item.quantity * item.unitPrice) || sum !== this.subtotal || this.total !== this.subtotal - this.discount || this.discount > this.subtotal)
    this.invalidate('total', 'Các khoản thu và tổng tiền không khớp.');
  if ((this.status === 'cancelled') === this.active) this.invalidate('active', 'Trạng thái hiệu lực của hóa đơn không khớp.');
});
const paymentSchema = new Schema({
  code: { type: String, required: true, unique: true, immutable: true },
  invoiceId: { ...ref('BillingInvoice'), required: true, unique: true, immutable: true },
  visitId: { ...ref('Visit'), required: true, immutable: true },
  patientId: { ...ref('Patient'), required: true, immutable: true },
  amount: money, currency: { type: String, enum: ['VND'], default: 'VND', required: true },
  method: { type: String, enum: ['cash', 'bank_transfer', 'no_charge'], required: true },
  reference: { type: String, maxlength: 150, default: '' }, note: { type: String, maxlength: 1000, default: '' },
  requestId: { type: String, required: true, unique: true, immutable: true },
  recordedByUserId: ref('User'), recordedAt: { type: Date, required: true }
}, { timestamps: true, collection: 'payments', bufferCommands: false, strict: 'throw' });
exports.Invoice = mongoose.model('BillingInvoice', invoiceSchema);
exports.Payment = mongoose.model('BillingPayment', paymentSchema);
exports.MAX_MONEY = MAX_MONEY;
