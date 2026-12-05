const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  testCode: { type: String, required: true, unique: true, trim: true, uppercase: true, maxlength: 30, match: /^[A-Z0-9_-]+$/ },
  testName: { type: String, required: true, trim: true, maxlength: 150 },
  resultType: { type: String, enum: ['numeric', 'text'], default: 'numeric', required: true },
  unit: { type: String, trim: true, maxlength: 50, default: '' },
  referenceMin: { type: Number, validate: Number.isFinite },
  referenceMax: { type: Number, validate: Number.isFinite },
  referenceNote: { type: String, trim: true, maxlength: 1000, default: '' },
  price: { type: Number, required: true, min: 0, validate: Number.isSafeInteger, default: 0 },
  isActive: { type: Boolean, required: true, default: true },
  version: { type: Number, required: true, min: 0, validate: Number.isSafeInteger, default: 0 }
}, { timestamps: true, collection: 'labtests' });

schema.pre('validate', function () {
  if (this.resultType === 'numeric' && (!this.unit || !Number.isFinite(this.referenceMin) || !Number.isFinite(this.referenceMax) || this.referenceMin > this.referenceMax))
    this.invalidate('referenceMin', 'Xét nghiệm số cần đơn vị và khoảng tham chiếu hợp lệ.');
  if (this.resultType === 'text' && (this.referenceMin !== undefined || this.referenceMax !== undefined))
    this.invalidate('referenceMin', 'Xét nghiệm chữ không dùng khoảng tham chiếu số.');
});

module.exports = mongoose.model('LabTest', schema);
