const express = require('express');
const router = express.Router();

const {
    getAllNations,
    getAllProvinces,
    getAllDistricts,
    getAllWards
} = require('../controllers/locationController');

router.get('/nations', getAllNations);
router.get('/addresses/provinces', getAllProvinces);
router.get('/addresses/districts', getAllDistricts);
router.get('/addresses/wards', getAllWards);

module.exports = router;