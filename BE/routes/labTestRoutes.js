const router = require('express').Router();
const controller = require('../controllers/labTestController');
router.post('/', controller.createLabTest);
router.get('/', controller.getLabTests);
router.get('/:id', controller.getLabTest);
router.patch('/:id', controller.updateLabTest);
module.exports = router;