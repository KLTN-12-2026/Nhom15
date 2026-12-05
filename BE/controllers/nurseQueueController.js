const DoctorSchedule = require('../models/DoctorSchedule');
const Booking = require('../models/Booking');

// Hàm phụ: Tổng hợp dữ liệu hàng chờ của 1 ca khám để trả về đúng format cho QueueNumberPage.jsx
const buildQueuePayload = async (doctorScheduleId) => {
    const schedule = await DoctorSchedule.findById(doctorScheduleId).populate('doctorId');
    if (!schedule) return null;

    // Lấy toàn bộ phiếu khám thuộc ca làm việc này (chưa hủy), sắp xếp theo số thứ tự tăng dần
    const bookings = await Booking.find({
        doctorScheduleId: schedule._id,
        bookingState: { $ne: 'CANCELLED' }
    }).sort({ queueNumber: 1 });

    // Tính số thứ tự lớn nhất đã phát
    const highestBookedNumber =
        bookings.length > 0
            ? Math.max(...bookings.map((b) => b.queueNumber || 0))
            : 0;
    const maxQueueNumber = Math.max(schedule.maxQueueNumber || 0, highestBookedNumber);

    // Nếu ca chưa gọi ai nhưng đã có bệnh nhân đặt trước, khởi tạo số hiện tại là số nhỏ nhất chưa khám
    let currentQueueNumber = schedule.currentQueueNumber || 0;
    if (currentQueueNumber === 0 && bookings.length > 0) {
        const firstWaiting = bookings.find((b) => !b.status);
        currentQueueNumber = firstWaiting ? firstWaiting.queueNumber : bookings[0].queueNumber;
        schedule.currentQueueNumber = currentQueueNumber;
        schedule.maxQueueNumber = maxQueueNumber;
        await schedule.save();
    }

    // Danh sách tối đa 5 bệnh nhân kế tiếp trong hàng chờ (chưa khám và có STT >= STT hiện tại)
    const waitingBookings = bookings.filter(
        (b) => !b.status && b.queueNumber >= currentQueueNumber
    );

    const queueBookingItems = waitingBookings.slice(0, 5).map((b) => ({
        bookingId: b._id,
        bookingCode: b.bookingCode,
        queueNumber: b.queueNumber,
        fullName: b.patientName,
        status: b.status
    }));

    const leftQueueNumber = waitingBookings.filter(
        (b) => b.queueNumber > currentQueueNumber
    ).length;

    return {
        doctorScheduleId: schedule._id,
        departmentName:
            schedule.departmentName || schedule.doctorId?.department || 'Khoa Khám Bệnh',
        roomName: schedule.roomName || '01',
        currentQueueNumber,
        maxQueueNumber,
        leftQueueNumber,
        queueBookingItems
    };
};

// 1. GET /api/nurse/queue-number-schedules/:doctorScheduleId — Lấy thông tin hàng chờ & STT hiện tại
const getQueueNumber = async (req, res) => {
    try {
        const { doctorScheduleId } = req.params;
        const payload = await buildQueuePayload(doctorScheduleId);

        if (!payload) {
            return res.status(404).json({
                success: false,
                message: 'Không tìm thấy lịch làm việc phòng khám'
            });
        }

        return res.status(200).json({
            success: true,
            data: payload
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: 'Lỗi lấy thông tin hàng chờ',
            error: error.message
        });
    }
};

// 2. POST /api/nurse/queue-number-schedules/:doctorScheduleId — Bấm "Tiếp theo" để gọi số kế tiếp
const increaseQueueNumber = async (req, res) => {
    try {
        const { doctorScheduleId } = req.params;
        const schedule = await DoctorSchedule.findById(doctorScheduleId);

        if (!schedule) {
            return res.status(404).json({
                success: false,
                message: 'Không tìm thấy lịch làm việc phòng khám'
            });
        }

        const bookings = await Booking.find({
            doctorScheduleId: schedule._id,
            bookingState: { $ne: 'CANCELLED' }
        }).sort({ queueNumber: 1 });

        const highestBookedNumber =
            bookings.length > 0
                ? Math.max(...bookings.map((b) => b.queueNumber || 0))
                : 0;
        const maxQueueNumber = Math.max(schedule.maxQueueNumber || 0, highestBookedNumber);
        const currentNum = schedule.currentQueueNumber || 0;

        // Đánh dấu phiếu khám của số hiện tại là đã hoàn tất tiếp nhận/khám
        if (currentNum > 0) {
            await Booking.updateOne(
                {
                    doctorScheduleId: schedule._id,
                    queueNumber: currentNum,
                    bookingState: { $ne: 'CANCELLED' }
                },
                {
                    status: true,
                    bookingState: 'COMPLETED'
                }
            );
        }

        // Tìm số thứ tự kế tiếp trong hàng chờ (nếu không có booking cụ thể thì tăng +1 tới maxQueueNumber)
        const nextWaiting = bookings.find(
            (b) => !b.status && b.queueNumber > currentNum
        );

        let nextQueueNumber = currentNum;
        if (nextWaiting) {
            nextQueueNumber = nextWaiting.queueNumber;
        } else if (currentNum < maxQueueNumber) {
            nextQueueNumber = currentNum + 1;
        }

        schedule.currentQueueNumber = nextQueueNumber;
        schedule.maxQueueNumber = maxQueueNumber;
        await schedule.save();

        const payload = await buildQueuePayload(doctorScheduleId);

        return res.status(200).json({
            success: true,
            message: 'Đã chuyển sang số thứ tự tiếp theo',
            data: payload
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: 'Không thể chuyển số thứ tự tiếp theo',
            error: error.message
        });
    }
};

// 3. POST /api/nurse/queue-number-schedules/:doctorScheduleId/issue-walkin — Cấp STT trực tiếp tại quầy tiếp nhận
const issueWalkInQueueNumber = async (req, res) => {
    try {
        const { doctorScheduleId } = req.params;
        const { patientName, phoneNumber, patientDateOfBirth, patientCode } = req.body;

        const schedule = await DoctorSchedule.findById(doctorScheduleId).populate('doctorId');
        if (!schedule) {
            return res.status(404).json({
                success: false,
                message: 'Không tìm thấy ca khám để cấp số'
            });
        }

        const lastBooking = await Booking.findOne({
            doctorScheduleId: schedule._id,
            bookingState: { $ne: 'CANCELLED' }
        }).sort({ queueNumber: -1 });

        const nextNumber = Math.max(
            schedule.maxQueueNumber || 0,
            lastBooking ? lastBooking.queueNumber : 0
        ) + 1;

        const session =
            schedule.shift === 'Chiều' || schedule.shift === 'AFTERNOON'
                ? 'AFTERNOON'
                : schedule.shift === 'Tối' || schedule.shift === 'EVENING'
                ? 'EVENING'
                : 'MORNING';

        const walkInBooking = await Booking.create({
            patientProfileId: patientCode || `WALKIN_${Date.now()}`,
            doctorScheduleId: schedule._id,
            doctorId: schedule.doctorId?._id || schedule.doctorId,
            patientName: (patientName || 'Bệnh nhân khám trực tiếp').trim(),
            phoneNumber: phoneNumber || '',
            patientDateOfBirth: patientDateOfBirth || null,
            patientCode: patientCode || 'Khám trực tiếp',
            departmentName: schedule.departmentName || 'Khám tổng quát',
            doctorName: schedule.doctorId?.fullName || 'Bác sĩ trực phòng',
            roomName: schedule.roomName || '01',
            date: new Date(schedule.workDate),
            scheduleSession: session,
            queueNumber: nextNumber,
            status: false,
            bookingState: 'CONFIRMED'
        });

        schedule.maxQueueNumber = nextNumber;
        if (!schedule.currentQueueNumber) {
            schedule.currentQueueNumber = nextNumber;
        }
        await schedule.save();

        return res.status(201).json({
            success: true,
            message: `Đã cấp số thứ tự ${nextNumber < 10 ? '0' + nextNumber : nextNumber}`,
            data: walkInBooking
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: 'Cấp số thứ tự thất bại',
            error: error.message
        });
    }
};

module.exports = {
    getQueueNumber,
    increaseQueueNumber,
    issueWalkInQueueNumber
};