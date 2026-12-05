const mongoose = require('mongoose');

const historySchema = new mongoose.Schema({
  version: { type: Number, required: true, min: 0 },
  clinicalNotes: { type: String, required: true, maxlength: 10000 },
  preliminaryDiagnosis: { type: String, default: '', maxlength: 2000 },
  diagnosis: { type: String, default: '', maxlength: 2000 },
  recordedAt: { type: Date, required: true },
  changedAt: { type: Date, required: true },
  changedByDoctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
  correctionReason: { type: String, required: true, maxlength: 1000 }
}, { _id: false });

const schema = new mongoose.Schema({
  // _id được đặt bằng ID lượt khám: mỗi lượt chỉ có một bản ghi lâm sàng.
  visitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Visit', required: true, unique: true, immutable: true },
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, immutable: true },
  doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true, immutable: true },
  clinicalNotes: { type: String, required: true, trim: true, maxlength: 10000 },
  preliminaryDiagnosis: { type: String, default: '', maxlength: 2000 },
  diagnosis: { type: String, default: '', trim: true, maxlength: 2000 },
  recordedAt: { type: Date, required: true },
  version: { type: Number, default: 0, min: 0 },
  history: { type: [historySchema], default: [] }
}, { timestamps: true, bufferCommands: false });

module.exports = mongoose.model('ClinicalRecord', schema);
