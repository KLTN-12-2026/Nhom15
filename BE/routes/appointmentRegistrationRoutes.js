const express = require('express');
const { createAppointmentRegistration } = require('../controllers/appointmentRegistrationController');

const router = express.Router();
router.post('/', createAppointmentRegistration);
const {session,allow}=require('../middleware/session');
const controller=require('../controllers/appointmentRegistrationController');
router.get('/',session,allow('SupportAgent','Nurse','HeadNurse'),controller.list);
router.post('/:id/confirm',session,allow('SupportAgent','Nurse','HeadNurse'),controller.confirm);
router.post('/:id/cancel',session,allow('SupportAgent','Nurse','HeadNurse'),controller.cancel);
module.exports = router;
