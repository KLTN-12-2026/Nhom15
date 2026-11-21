const express = require('express');

const {
    createVisit,
    getVisits,
    getVisit,
    updateVitals,
    updateVisitStatus
} = require('../controllers/visitController');

const router = express.Router();

router.post('/', createVisit);
router.get('/', getVisits);
router.get('/:id', getVisit);
router.patch('/:id/vitals', updateVitals);
router.patch('/:id/status', updateVisitStatus);

module.exports = router;