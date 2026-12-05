const router = require('express').Router();
const { allow } = require('../middleware/session');
const controller = require('../controllers/doctorViewScheduleController');
router.use(allow('Doctor', 'HeadDoctor'));
router.get('/time-table', controller.timeTable);
router.get('/', controller.today);
module.exports = router;
