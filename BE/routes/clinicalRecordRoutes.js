const router = require('express').Router({ mergeParams: true });
const controller = require('../controllers/clinicalRecordController');

const { allow } = require('../middleware/session');
router.use(allow('Doctor', 'HeadDoctor'));

router.get('/', controller.getClinicalRecord);
router.put('/', controller.saveClinicalRecord);

module.exports = router;
