const express = require('express');
const router = express.Router();

const {
    createDoctorSchedule,
    getDoctorSchedules,
    getDoctorScheduleById,
    updateDoctorSchedule,
    deleteDoctorSchedule
} = require('../controllers/doctorScheduleController');

// Tạo lịch làm việc mới
const { allow } = require('../middleware/session');
router.use((req, res, next) => req.method === 'GET' ? next() : allow('Doctor', 'HeadDoctor')(req, res, next));

router.post('/', createDoctorSchedule);

// Lấy danh sách lịch làm việc (có lọc theo doctorId, workDate, startDate, endDate...)
router.get('/', getDoctorSchedules);

// Xem chi tiết 1 lịch làm việc
router.get('/:id', getDoctorScheduleById);

// Cập nhật lịch làm việc
router.put('/:id', updateDoctorSchedule);

// Xóa lịch làm việc
router.delete('/:id', deleteDoctorSchedule);

module.exports = router;