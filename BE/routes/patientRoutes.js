const express = require('express');
const router = express.Router();

const {
    createPatient,
    getPatients,
    getPatientById,
    updatePatient,
    deletePatient,
    togglePatientStatus,
    findPatientsByPhoneOrCode
} = require('../controllers/patientController');

// Thêm bệnh nhân
const { allow } = require('../middleware/session');
router.use((req, res, next) => req.method === 'GET' ? next() : allow('Doctor', 'HeadDoctor', 'Nurse', 'HeadNurse', 'SupportAgent')(req, res, next));

router.post('/', createPatient);

// Lấy danh sách bệnh nhân
router.get('/', getPatients);

// Tra cứu nhanh theo SĐT hoặc mã bệnh nhân
router.get('/search/lookup', findPatientsByPhoneOrCode);

// Lấy thông tin bệnh nhân theo ID
router.get('/:id', getPatientById);

// Cập nhật bệnh nhân
router.put('/:id', updatePatient);

// Ngưng hoạt động / Khôi phục hồ sơ bệnh nhân
router.put('/:id/toggle-status', togglePatientStatus);

// Xóa bệnh nhân
router.delete('/:id', deletePatient);

module.exports = router;