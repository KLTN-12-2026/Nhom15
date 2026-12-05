const mongoose = require('mongoose');
const { limits } = require('../utils/visitValidation');
const fields = Object.fromEntries(Object.entries(limits).map(([key, [min, max]]) =>
  [key, { type: Number, min, max }]));
const vitalsSchema = new mongoose.Schema(fields, { _id: false });
const visitSchema = new mongoose.Schema({
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
  doctorId: {type: mongoose.Schema.Types.ObjectId,ref: 'Doctor',default: null},
  nurseUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' },
  doctorScheduleId: { type: mongoose.Schema.Types.ObjectId, ref: 'DoctorSchedule' },
  queueNumber: { type: Number, min: 1 },
  reason: { type: String, required: true, trim: true, maxlength: 1000 },
  symptoms: { type: String, trim: true, maxlength: 5000, default: '' },
  examinedAt: { type: Date, default: Date.now },
  status: { type: String, enum: ['waiting', 'in_progress', 'completed', 'cancelled'], default: 'waiting' },
  vitals: { type: vitalsSchema, default: undefined }
}, { timestamps: true });
visitSchema.index({ bookingId: 1 }, { unique: true, sparse: true });
module.exports = mongoose.model('Visit', visitSchema);