const mongoose = require('mongoose');
const { SERVICES, isCalendarDate } = require('../utils/appointmentRegistrationValidation');

const schema = new mongoose.Schema({
  fullName: { type: String, required: true, trim: true, maxlength: 150 },
  phoneNumber: { type: String, required: true, match: /^0\d{9}$/ },
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true},
  service: { type: String, required: true, enum: SERVICES },
  appointmentDate: { type: String, required: true, validate: isCalendarDate },
  symptoms: { type: String, trim: true, maxlength: 5000, default: '' },
  bookingId: {type:mongoose.Schema.Types.ObjectId,ref:'Booking'},
  processedBy: {type:mongoose.Schema.Types.ObjectId,ref:'User'},
  cancelReason: {type:String,maxlength:1000},
  status: { type: String, enum: ['pending', 'confirmed', 'cancelled'], default: 'pending' }
}, {
  timestamps: true,
  optimisticConcurrency: true,
  collection: 'appointmentregistrations',
  bufferCommands: false,
  writeConcern: { w: 'majority', wtimeout: 5000 }
});

module.exports = mongoose.model('AppointmentRegistration', schema);
