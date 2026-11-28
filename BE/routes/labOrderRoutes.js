const router = require('express').Router();
const controller = require('../controllers/labOrderController');
router.post('/', controller.createLabOrder);
router.get('/', controller.getLabOrders);
router.get('/:id', controller.getLabOrder);
router.patch('/:id/result', controller.updateLabResult);
router.patch('/:id/cancel', controller.cancelLabOrder);
module.exports = router;