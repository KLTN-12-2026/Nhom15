const express = require('express');

const {
    createDoctor,
    getDoctors,
    getDoctor,
    updateDoctor
} = require('../controllers/doctorController');

const router = express.Router();

const { allow } = require('../middleware/session');
router.use((req, res, next) => req.method === 'GET' ? next() : allow('HeadDoctor')(req, res, next));

router.post('/', createDoctor);
router.get('/', getDoctors);
router.get('/:id', getDoctor);
router.patch('/:id', updateDoctor);

module.exports = router;