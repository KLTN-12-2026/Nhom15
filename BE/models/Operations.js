const mongoose = require('mongoose');
const { Schema } = mongoose;
const ref = name => ({ type: Schema.Types.ObjectId, ref: name });
const audit = new Schema({
  requestId: { type: String, required: true, unique: true }, actorId: ref('User'), actorRole: String,
  method: { type: String, required: true }, path: { type: String, required: true, maxlength: 300 },
  outcome: { type: String, enum: ['pending', 'success', 'rejected', 'failed'], default: 'pending' },
  httpStatus: Number, finishedAt: Date
}, { timestamps: true, collection: 'activitylogs', bufferCommands: false });
audit.index({ createdAt: -1, _id: -1 });
exports.ActivityLog = mongoose.model('ActivityLog', audit);
const notice = new Schema({
  userId: { ...ref('User'), required: true }, bookingId: ref('Booking'),
  eventKey: { type: String, required: true, unique: true }, type: { type: String, required: true },
  title: { type: String, required: true }, message: { type: String, required: true }, readAt: Date,
  channel: { type: String, enum: ['in_app'], default: 'in_app' }
}, { timestamps: true, collection: 'notifications', bufferCommands: false });
notice.index({ userId: 1, createdAt: -1 });
exports.Notification = mongoose.model('Notification', notice);
const challenge = new Schema({
  userId: ref('User'), purpose: { type: String, enum: ['reset', 'email', 'link', 'signup'], required: true },
  identifierHash: { type: String, required: true }, clientHash: { type: String, required: true },
  registration: { type: Schema.Types.Mixed },
  patientId: ref('Patient'),
  codeHash: { type: String, required: true }, email: String,
  expiresAt: { type: Date, required: true }, consumedAt: Date, delivered: { type: Boolean, default: false },
  attempts: { type: Number, default: 0 }
}, { timestamps: true, collection: 'verificationchallenges', bufferCommands: false });
challenge.index({ expiresAt: 1 }, { expireAfterSeconds: 86400 });
challenge.index({ identifierHash: 1, createdAt: -1 });
challenge.index({ clientHash: 1, createdAt: -1 });
exports.Challenge = mongoose.model('VerificationChallenge', challenge);
const settings = new Schema({
  _id: { type: String, default: 'hospital' }, lowStock: { type: Number, min: 0, max: 1000000, default: 10, validate: Number.isSafeInteger },
  nearExpiryDays: { type: Number, min: 1, max: 365, default: 30, validate: Number.isSafeInteger },
  reminderHours: { type: Number, min: 1, max: 168, default: 24, validate: Number.isSafeInteger },
  version: { type: Number, default: 0 }, updatedBy: ref('User')
}, { timestamps: true, collection: 'operationssettings', bufferCommands: false });
exports.Settings = mongoose.model('OperationsSettings', settings);
