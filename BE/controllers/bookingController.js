const Booking = require('../models/Booking');
const Patient = require('../models/Patient');
const DoctorSchedule = require('../models/DoctorSchedule');

// Hàm phụ: Tính số thứ tự tiếp nhận tự động theo ngày + buổi khám + chuyên khoa
const getNextQueueNumber = async (date, scheduleSession, departmentName) => {
    const day = C.todayVN(new Date(date));
    const startOfDay = new Date(`${day}T00:00:00+07:00`);
    const endOfDay = new Date(startOfDay.getTime() + 86400000);

    const count = await Booking.countDocuments({
        date: { $gte: startOfDay, $lt: endOfDay },
        scheduleSession,
        departmentName,
        bookingState: { $ne: 'CANCELLED' }
    });

    return count + 1;
};

// 1. POST /api/booking — Đặt lịch khám (hỗ trợ đặt 1 hoặc nhiều chuyên khoa cùng lúc như ConfirmBookingInformation.jsx)
const C = require('../utils/care');
const createBooking = C.action(async (req, res) => {
    const bookings = await require('../utils/createBookings')(req.body || {});
    res.status(201).json({ success: true, message: 'Đặt lịch khám thành công.', data: bookings.length === 1 ? bookings[0] : bookings });
});

// 2. GET /api/booking/by-profile — Xem danh sách phiếu khám theo hồ sơ (khớp MedicalBillsPage.jsx)
const getBookingsByProfile = async (req, res) => {
    try {
        const { patientProfileId, page = 0, limit = 5 } = req.query;

        let filter = { bookingState: { $ne: 'CANCELLED' } };
        if (patientProfileId) {
            filter.patientProfileId = String(patientProfileId);
        }

        const pageNum = Math.max(0, parseInt(page, 10));
        const limitNum = Math.max(1, parseInt(limit, 10));

        const [bookings, total] = await Promise.all([
            Booking.find(filter)
                .sort({ date: -1, createdAt: -1 })
                .skip(pageNum * limitNum)
                .limit(limitNum),
            Booking.countDocuments(filter)
        ]);

        const formattedBookings = bookings.map((b) => ({
            ...b.toObject(),
            bookingId: b._id
        }));

        const totalPages = Math.max(1, Math.ceil(total / limitNum));

        // Trả về đúng cấu trúc data.items[0].bookings mà MedicalBillsPage.jsx đang đọc
        return res.status(200).json({
            success: true,
            data: {
                items: [
                    {
                        patientProfileId: patientProfileId || null,
                        bookings: formattedBookings
                    }
                ],
                totalPages,
                totalItems: total
            }
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Lỗi lấy danh sách phiếu khám bệnh',
            error: error.message
        });
    }
};

// 3. GET /api/booking/:id — Xem chi tiết 1 phiếu khám (khớp BookingItemPage.jsx & BookingItem.jsx)
const getBookingById = async (req, res) => {
    try {
        const booking = await Booking.findById(req.params.id);

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: 'Không tìm thấy phiếu khám bệnh'
            });
        }

        return res.status(200).json({
            success: true,
            data: {
                ...booking.toObject(),
                bookingId: booking._id
            }
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: 'Mã phiếu khám không hợp lệ',
            error: error.message
        });
    }
};

// 4. PUT /api/booking/:id/reschedule — Đổi lịch khám (đổi ngày, buổi, khung giờ hoặc bác sĩ)
const rescheduleBooking = async (req, res) => {
    try {
        const {
            date,
            scheduleSession,
            timeSlot,
            doctorScheduleId,
            doctorId,
            doctorName,
            roomName,
            roomArea,
            departmentName,
            note
        } = req.body;

        const booking = await Booking.findById(req.params.id);
        if (!booking) {
            return res.status(404).json({
                success: false,
                message: 'Không tìm thấy phiếu khám để đổi lịch'
            });
        }

        if (booking.visitId) return res.status(409).json({ success: false, message: 'Phiếu đã được tiếp nhận. Vui lòng mở hồ sơ khám để xử lý lượt khám.' });

        if (booking.status === true || booking.bookingState === 'COMPLETED') {
            return res.status(400).json({
                success: false,
                message: 'Phiếu khám này đã hoàn tất khám, không thể đổi lịch'
            });
        }

        if (booking.bookingState === 'CANCELLED') {
            return res.status(400).json({
                success: false,
                message: 'Phiếu khám đã bị hủy, không thể đổi lịch'
            });
        }

        const newDate = date ? new Date(date) : booking.date;
        const newSession =
            scheduleSession === 'Chiều' || scheduleSession === 'AFTERNOON'
                ? 'AFTERNOON'
                : scheduleSession === 'Tối' || scheduleSession === 'EVENING'
                ? 'EVENING'
                : scheduleSession === 'Sáng' || scheduleSession === 'MORNING'
                ? 'MORNING'
                : booking.scheduleSession;
        const newDept = departmentName || booking.departmentName;

        // Cấp lại số thứ tự mới nếu đổi ngày hoặc đổi buổi khám
        const isDateOrSessionChanged =
            C.todayVN(newDate) !== C.todayVN(booking.date) ||
            newSession !== booking.scheduleSession;

        if (isDateOrSessionChanged) {
            booking.queueNumber = await getNextQueueNumber(newDate, newSession, newDept);
        }

        booking.date = newDate;
        booking.scheduleSession = newSession;
        booking.departmentName = newDept;
        if (timeSlot !== undefined) booking.timeSlot = timeSlot;
        if (doctorScheduleId !== undefined) booking.doctorScheduleId = doctorScheduleId;
        if (doctorId !== undefined) booking.doctorId = doctorId;
        if (doctorName) booking.doctorName = doctorName;
        if (roomName) booking.roomName = roomName;
        if (roomArea) booking.roomArea = roomArea;
        if (note !== undefined) booking.note = note;
        booking.bookingState = 'RESCHEDULED';

        await booking.save();

        return res.status(200).json({
            success: true,
            message: 'Đổi lịch khám thành công!',
            data: {
                ...booking.toObject(),
                bookingId: booking._id
            }
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: 'Đổi lịch khám thất bại',
            error: error.message
        });
    }
};

// 5. PUT /api/booking/:id/cancel — Hủy lịch khám (bổ sung phòng khi bệnh nhân hủy)
const cancelBooking = async (req, res) => {
    try {
        const booking = await Booking.findById(req.params.id);
        if (!booking) {
            return res.status(404).json({
                success: false,
                message: 'Không tìm thấy phiếu khám'
            });
        }

        if (booking.visitId) return res.status(409).json({ success: false, message: 'Phiếu đã được tiếp nhận. Vui lòng mở hồ sơ khám để xử lý lượt khám.' });

        if (booking.status === true) {
            return res.status(400).json({
                success: false,
                message: 'Phiếu khám đã khám xong, không thể hủy'
            });
        }

        booking.bookingState = 'CANCELLED';
        await booking.save();

        return res.status(200).json({
            success: true,
            message: 'Đã hủy lịch khám thành công',
            data: booking
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: 'Hủy lịch khám thất bại',
            error: error.message
        });
    }
};

// 6. GET /api/booking — Lấy toàn bộ danh sách lịch hẹn (dành cho Bác sĩ / Lễ tân / Admin)
const getAllBookings = async (req, res) => {
    try {
        const { date, doctorId, departmentName, status } = req.query;
        let filter = { bookingState: { $ne: 'CANCELLED' } };

        if (doctorId) filter.doctorId = doctorId;
        if (departmentName) filter.departmentName = { $regex: departmentName.trim(), $options: 'i' };
        if (status === 'true' || status === 'false') filter.status = status === 'true';

        if (date) {
            const day = C.dateOnly(date, 'Ngày hẹn');
            const start = new Date(`${day}T00:00:00+07:00`);
            filter.date = { $gte: start, $lt: new Date(start.getTime() + 86400000) };
        }

        if (['Doctor','HeadDoctor'].includes(req.user?.role)) { const doctor = await require('../models/Doctor').findOne({userId:req.user._id}).select('_id').lean(); filter = {$and:[filter,{doctorId:{$in:doctor?[doctor._id]:[]}}]}; }
        const list = await Booking.find(filter).sort({ date: 1, queueNumber: 1 });
        return res.status(200).json({
            success: true,
            data: list
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};
// Hàm phụ: Hoàn lại 1 slot khám trong DoctorSchedule khi lịch hẹn bị hủy
const releaseScheduleSlot = async (booking) => {
    if (!booking.doctorScheduleId || !booking.timeSlot) return;
    await DoctorSchedule.findByIdAndUpdate(
        booking.doctorScheduleId,
        { $inc: { 'timeSlots.$[slot].bookedCount': -1 } },
        { arrayFilters: [{ 'slot.time': booking.timeSlot, 'slot.bookedCount': { $gt: 0 } }] }
    ).catch(() => {});
};

// 7. PUT /api/booking/:id/request-cancel — Bệnh nhân gửi yêu cầu hủy lịch hẹn
const requestCancelBooking = async (req, res) => {
    try {
        const { cancelReason } = req.body;
        const booking = await Booking.findById(req.params.id);

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: 'Không tìm thấy phiếu khám bệnh'
            });
        }

        if (booking.visitId) return res.status(409).json({ success: false, message: 'Phiếu đã được tiếp nhận. Vui lòng mở hồ sơ khám để xử lý lượt khám.' });

        if (booking.status === true || booking.bookingState === 'COMPLETED') {
            return res.status(400).json({
                success: false,
                message: 'Phiếu khám đã hoàn tất khám, không thể yêu cầu hủy'
            });
        }

        if (booking.bookingState === 'CANCELLED') {
            return res.status(400).json({
                success: false,
                message: 'Phiếu khám này đã được hủy trước đó'
            });
        }

        booking.bookingState = 'CANCEL_REQUESTED';
        booking.cancelReason = (cancelReason || 'Bệnh nhân yêu cầu hủy lịch').trim();
        await booking.save();

        return res.status(200).json({
            success: true,
            message: 'Đã gửi yêu cầu hủy lịch hẹn, vui lòng chờ bệnh viện xác nhận',
            data: {
                ...booking.toObject(),
                bookingId: booking._id
            }
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: 'Gửi yêu cầu hủy lịch thất bại',
            error: error.message
        });
    }
};

// 8. PUT /api/booking/:id/confirm — Xác nhận lịch hẹn (Dành cho Điều dưỡng / Lễ tân / Bác sĩ)
const confirmBooking = async (req, res) => {
    try {
        const { confirmedBy, roomName, roomArea, note } = req.body;
        const booking = await Booking.findById(req.params.id);

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: 'Không tìm thấy phiếu khám bệnh'
            });
        }

        if (booking.visitId) return res.status(409).json({ success: false, message: 'Phiếu đã được tiếp nhận. Vui lòng mở hồ sơ khám để xử lý lượt khám.' });

        if (booking.bookingState === 'CANCELLED') {
            return res.status(400).json({
                success: false,
                message: 'Phiếu khám đã bị hủy, không thể xác nhận'
            });
        }

        booking.bookingState = 'CONFIRMED';
        booking.confirmedBy = confirmedBy || 'Nhân viên tiếp nhận';
        booking.confirmedAt = new Date();
        if (roomName) booking.roomName = roomName;
        if (roomArea) booking.roomArea = roomArea;
        if (note !== undefined) booking.note = note;

        await booking.save();

        return res.status(200).json({
            success: true,
            message: `Đã xác nhận lịch hẹn [${booking.bookingCode}] của bệnh nhân ${booking.patientName}`,
            data: {
                ...booking.toObject(),
                bookingId: booking._id
            }
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: 'Xác nhận lịch hẹn thất bại',
            error: error.message
        });
    }
};

// 9. PUT /api/booking/:id/approve-cancel — Duyệt / Xác nhận hủy lịch hẹn
const approveCancelBooking = async (req, res) => {
    try {
        const booking = await Booking.findById(req.params.id);

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: 'Không tìm thấy phiếu khám bệnh'
            });
        }

        if (booking.visitId) return res.status(409).json({ success: false, message: 'Phiếu đã được tiếp nhận. Vui lòng mở hồ sơ khám để xử lý lượt khám.' });

        if (booking.status === true || booking.bookingState === 'COMPLETED') {
            return res.status(400).json({
                success: false,
                message: 'Phiếu khám đã khám xong, không thể hủy'
            });
        }

        if (booking.bookingState !== 'CANCELLED') {
            booking.bookingState = 'CANCELLED';
            booking.cancelledAt = new Date();
            await booking.save();
            await releaseScheduleSlot(booking);
        }

        return res.status(200).json({
            success: true,
            message: `Đã xác nhận hủy lịch hẹn [${booking.bookingCode}]`,
            data: {
                ...booking.toObject(),
                bookingId: booking._id
            }
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: 'Xác nhận hủy lịch thất bại',
            error: error.message
        });
    }
};

// 10. PUT /api/booking/:id/reject-cancel — Từ chối yêu cầu hủy (giữ lại lịch hẹn)
const rejectCancelBooking = async (req, res) => {
    try {
        const booking = await Booking.findById(req.params.id);

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: 'Không tìm thấy phiếu khám bệnh'
            });
        }

        if (booking.visitId) return res.status(409).json({ success: false, message: 'Phiếu đã được tiếp nhận. Vui lòng mở hồ sơ khám để xử lý lượt khám.' });

        booking.bookingState = booking.confirmedAt ? 'CONFIRMED' : 'BOOKED';
        booking.cancelReason = '';
        await booking.save();

        return res.status(200).json({
            success: true,
            message: 'Đã từ chối yêu cầu hủy, lịch hẹn vẫn được giữ nguyên',
            data: {
                ...booking.toObject(),
                bookingId: booking._id
            }
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: 'Thao tác thất bại',
            error: error.message
        });
    }
};

// 11. GET /api/booking/cancel-requests — Lấy danh sách các lịch hẹn đang chờ duyệt hủy
const getCancelRequests = async (req, res) => {
    try {
        const list = await Booking.find({ bookingState: 'CANCEL_REQUESTED' }).sort({
            updatedAt: -1
        });

        return res.status(200).json({
            success: true,
            data: list.map((b) => ({
                ...b.toObject(),
                bookingId: b._id
            }))
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Lỗi lấy danh sách yêu cầu hủy lịch',
            error: error.message
        });
    }
};
module.exports = {
    createBooking,
    getBookingsByProfile,
    getBookingById,
    rescheduleBooking,
    cancelBooking,
    getAllBookings,
    requestCancelBooking,
    confirmBooking,
    approveCancelBooking,
    rejectCancelBooking,
    getCancelRequests
};