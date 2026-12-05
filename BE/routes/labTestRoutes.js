const router = require('express').Router();
const controller = require('../controllers/labTestController');
const { allow } = require('../middleware/session');
router.use((req, res, next) => req.method === 'GET' ? next() : allow(...['LaboratoryTechnician'])(req, res, next));
router.post('/', controller.createLabTest);
router.get('/', controller.getLabTests);
router.get('/:id', controller.getLabTest);
router.patch('/:id', controller.updateLabTest);
module.exports = router;
