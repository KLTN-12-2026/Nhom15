const express = require('express');

const {
    createVisit,
    getVisits,
    getVisit,
    updateVitals,
    updateVisitStatus
} = require('../controllers/visitController');

const router = express.Router();
router.use('/:id',require('../middleware/clinicalReadScope').visit);

const { allow } = require('../middleware/session');
router.post('/', allow('Nurse', 'HeadNurse', 'SupportAgent'), createVisit);
router.get('/', getVisits);
router.get('/:id', getVisit);
router.patch('/:id/vitals', allow('Doctor', 'HeadDoctor', 'Nurse', 'HeadNurse'), updateVitals);
router.patch('/:id/status', allow('Doctor', 'HeadDoctor'), updateVisitStatus);

module.exports = router;