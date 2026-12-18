const express = require('express');
const cors = require('cors');
const app = express();
const { session, staff } = require('./middleware/session');
app.use(cors());
app.use(express.json({ limit: '256kb' }));
app.use('/api', require('./middleware/activityLog'));
app.use('/api', require('./routes/operationsRoutes'));
app.get('/', (req, res) => res.json({ message: 'Hospital Management API is running!' }));
app.use('/api', require('./routes/portalRoutes'));
//chat bot cho bệnh nhân
app.use('/api/symptom-chat', require('./routes/symptomChatRoutes'));
// ai cho bác sĩ
app.use('/api/ai', session, require('./routes/aiSuggestionRoutes'));

app.use('/api/billing', session, staff, require('./routes/billingRoutes'));
app.use('/api/care', session, staff, require('./routes/careRoutes'));
app.use('/api/lab-tests', session, staff, require('./routes/labTestRoutes'));
app.use('/api/lab-orders', session, staff, require('./routes/labOrderRoutes'));
app.use('/api/visits/:visitId/clinical-record', session, staff, require('./routes/clinicalRecordRoutes'));
app.use('/api/appointment-registrations', require('./routes/appointmentRegistrationRoutes'));
app.use('/api/patients', session, staff, require('./routes/patientRoutes'));
app.use('/api/visits', session, staff, require('./routes/visitRoutes'));
app.use('/api/doctors', session, staff, require('./routes/doctorRoutes'));
app.use('/api/doctor-schedules', session, staff, require('./routes/doctorScheduleRoutes'));
app.use('/api/doctor/doctor-schedules', session, require('./routes/doctorViewScheduleRoutes'));
app.use('/api', require('./routes/locationRoutes'));
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/booking', require('./routes/bookingRoutes'));
app.use('/api/nurse', session, staff, require('./routes/nurseQueueRoutes'));
app.use('/api', (req, res) => res.status(404).json({ success: false, message: 'Không tìm thấy chức năng được yêu cầu.' }));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof SyntaxError && error.status === 400) return res.status(400).json({ message: 'Dữ liệu JSON chưa hợp lệ.' });
  console.error('API:', error.message);
  res.status(500).json({ message: 'Lỗi máy chủ. Vui lòng thử lại.' });
});
module.exports = app;
