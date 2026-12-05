const express = require('express');
const router = express.Router();

const {
    createBooking,
    getBookingsByProfile,
    getBookingById,
    getAllBookings,
    getCancelRequests
} = require('../controllers/bookingController');

const { rescheduleBooking, cancelBooking, requestCancelBooking, confirmBooking, approveCancelBooking, rejectCancelBooking } = require('../controllers/bookingChangeController');
router.use(require('../middleware/bookingAccess').access);
// Đặt lịch khám
router.post('/', createBooking);

// Xem danh sách phiếu khám theo hồ sơ
router.get('/by-profile', getBookingsByProfile);

// Lấy danh sách yêu cầu hủy đang chờ duyệt
router.get('/cancel-requests', getCancelRequests);

// Lấy tất cả lịch khám (có thể lọc ?bookingState=BOOKED hoặc CONFIRMED)
router.get('/', getAllBookings);

// Xem chi tiết 1 phiếu khám
router.get('/:id', getBookingById);

// Đổi lịch khám
router.put('/:id/reschedule', rescheduleBooking);
router.put('/:id', rescheduleBooking);

// Bệnh nhân gửi yêu cầu hủy lịch hẹn
router.put('/:id/request-cancel', requestCancelBooking);

// Nhân viên / Bác sĩ xác nhận lịch hẹn
router.put('/:id/confirm', confirmBooking);

// Duyệt xác nhận hủy lịch hẹn & từ chối yêu cầu hủy
router.put('/:id/approve-cancel', approveCancelBooking);
router.put('/:id/reject-cancel', rejectCancelBooking);

// Hủy trực tiếp
router.put('/:id/cancel', cancelBooking);

module.exports = router;