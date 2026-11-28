const express = require('express');
const { createAppointmentRegistration } = require('../controllers/appointmentRegistrationController');

const router = express.Router();
router.post('/', createAppointmentRegistration);
module.exports = router;