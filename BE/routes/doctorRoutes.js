const express = require('express');

const {
    createDoctor,
    getDoctors,
    getDoctor,
    updateDoctor
} = require('../controllers/doctorController');

const router = express.Router();

router.post('/', createDoctor);
router.get('/', getDoctors);
router.get('/:id', getDoctor);
router.patch('/:id', updateDoctor);

module.exports = router;