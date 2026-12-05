const mongoose = require('mongoose');
const ref = model => ({ type: mongoose.Schema.Types.ObjectId, ref: model, required: true });
const resultSchema = new mongoose.Schema({
  value: { type: Number, validate: Number.isFinite },
  textValue: { type: String, maxlength: 2000 },
  flag: { type: String, enum: ['low', 'normal', 'high', 'abnormal', 'undetermined'], required: true },
  assessmentSource: { type: String, enum: ['reference_range', 'doctor'], required: true },
  note: { type: String, maxlength: 2000, default: '' },
  recordedByDoctorId: ref('Doctor'),
  recordedAt: { type: Date, required: true }
}, { _id: false });
const snapshotSchema = new mongoose.Schema({
  testCode: { type: String, required: true }, testName: { type: String, required: true },
  resultType: { type: String, enum: ['numeric', 'text'], required: true },
  unit: { type: String, default: '' }, referenceMin: Number, referenceMax: Number,
  referenceNote: { type: String, default: '' }, price: { type: Number, required: true, min: 0 }
}, { _id: false });
const historySchema = new mongoose.Schema({
  replacedVersion: { type: Number, required: true },
  replacedResult: { type: resultSchema, required: true },
  replacedIsAbnormal: { type: Boolean, default: null },
  reason: { type: String, required: true, maxlength: 1000 },
  changedByDoctorId: ref('Doctor'), changedAt: { type: Date, required: true }
}, { _id: false });

const schema = new mongoose.Schema({
  visitId: { ...ref('Visit'), index: true },
  patientId: { ...ref('Patient'), index: true },
  doctorId: ref('Doctor'), labTestId: ref('LabTest'),
  testSnapshot: { type: snapshotSchema, required: true },
  note: { type: String, maxlength: 2000, default: '' },
  status: { type: String, enum: ['pending', 'in_progress', 'completed', 'cancelled'], required: true, default: 'pending' },
  version: { type: Number, required: true, min: 0, validate: Number.isSafeInteger, default: 0 },
  isAbnormal: { type: Boolean, default: null },
  result: { type: resultSchema, default: undefined },
  history: { type: [historySchema], default: [] },
  cancelReason: { type: String, maxlength: 1000 }, cancelledAt: Date
}, { timestamps: true, collection: 'laborders' });
schema.index({ visitId: 1, createdAt: -1 });
schema.index({ status: 1, isAbnormal: 1, createdAt: -1 });

module.exports = mongoose.model('LabOrder', schema);
