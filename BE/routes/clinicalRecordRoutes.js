const router = require('express').Router({ mergeParams: true });
const controller = require('../controllers/clinicalRecordController');

router.get('/', controller.getClinicalRecord);
router.put('/', controller.saveClinicalRecord);

module.exports = router;