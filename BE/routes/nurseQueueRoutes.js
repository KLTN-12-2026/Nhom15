const express = require('express');
const router = express.Router();

const {
    getQueueNumber,
    increaseQueueNumber,
    issueWalkInQueueNumber
} = require('../controllers/nurseQueueController');

const {
    searchPatientProfiles,
    createPatientProfile,
    updatePatientProfile,
    checkBooking,
    checkPatientCodeByIdentity,
    createBookingAndMedicalRecord,
    acceptBookingAndCreateVisit
} = require('../controllers/nurseReceptionController');

// --- 1. QUẢN LÝ HÀNG CHỜ & SỐ THỨ TỰ (GIỮ NGUYÊN) ---
const { allow } = require('../middleware/session');
router.use((req, res, next) => req.method === 'GET' ? next() : allow('Nurse', 'HeadNurse', 'SupportAgent')(req, res, next));

router.get('/queue-number-schedules/:doctorScheduleId', getQueueNumber);
router.post('/queue-number-schedules/:doctorScheduleId', increaseQueueNumber);
router.post('/queue-number-schedules/:doctorScheduleId/issue-walkin', issueWalkInQueueNumber);

// --- 2. QUẢN LÝ HỒ SƠ BỆNH NHÂN TẠI QUẦY (PatientProfileServices.js) ---
router.get('/patient-profiles', searchPatientProfiles);
router.post('/patient-profiles', createPatientProfile);
router.put('/patient-profiles', updatePatientProfile);

// --- 3. TIẾP NHẬN & TẠO LƯỢT KHÁM (BookingServices.js & ReceivingPatientsItem.jsx) ---
router.get('/bookings/check-booking', checkBooking);
router.get('/bookings/check-patient-code', checkPatientCodeByIdentity);
router.post('/bookings', createBookingAndMedicalRecord);
router.post('/bookings/accept', acceptBookingAndCreateVisit);
router.put('/bookings/accept', acceptBookingAndCreateVisit);

module.exports = router;