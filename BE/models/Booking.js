const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
    {
        bookingCode: {
            type: String,
            unique: true,
            uppercase: true,
            trim: true
        },
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            default: null
        },
        patientProfileId: {
            type: String,
            required: [true, 'Thiếu thông tin hồ sơ bệnh nhân']
        },
        doctorScheduleId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'DoctorSchedule',
            default: null
        },
        doctorId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Doctor',
            default: null
        },
        reminderCheck: { type: Number, default: 0 },
        visitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Visit' },
        receptionRequestId: { type: String, maxlength: 100 },
        bookingRequestId: { type: String, maxlength: 120 },
        patientName: {
            type: String,
            required: true,
            trim: true
        },
        patientDateOfBirth: {
            type: Date,
            default: null
        },
        patientCode: {
            type: String,
            default: 'Chưa cập nhật'
        },
        phoneNumber: {
            type: String,
            default: ''
        },
        departmentName: {
            type: String,
            default: 'Khám tổng quát'
        },
        facilityCode: { type: String, default: 'MAIN', maxlength: 30 },
        facilityName: { type: String, default: 'Hospital Medical Smart', maxlength: 150 },
        doctorName: {
            type: String,
            default: 'Bác sĩ trực chuyên khoa'
        },
        roomArea: {
            type: String,
            default: 'Khu A - Tầng 1'
        },
        roomName: {
            type: String,
            default: 'Phòng khám 01'
        },
        date: {
            type: Date,
            required: [true, 'Vui lòng chọn ngày khám']
        },
        scheduleSession: {
            type: String,
            enum: ['MORNING', 'AFTERNOON', 'EVENING'],
            default: 'MORNING'
        },
        timeSlot: {
            type: String,
            default: ''
        },
        queueNumber: {
            type: Number,
            default: 1
        },
        price: {
            type: Number,
            default: 150000
        },
        // false: Chưa khám | true: Đã khám
        status: {
            type: Boolean,
            default: false
        },
        bookingState: {
            type: String,
            enum: [
                'BOOKED',           // Mới đặt (chờ xác nhận)
                'CONFIRMED',        // Đã xác nhận lịch hẹn
                'RESCHEDULED',      // Đã đổi lịch
                'CANCEL_REQUESTED', // Bệnh nhân đã gửi yêu cầu hủy
                'COMPLETED',        // Đã khám xong
                'CANCELLED'         // Đã hủy
            ],
            default: 'BOOKED'
        },
        cancelResponseReason: { type: String, maxlength: 1000, default: '' },
        cancelReason: {
            type: String,
            trim: true,
            default: ''
        },
        confirmedBy: {
            type: String,
            default: ''
        },
        confirmedAt: {
            type: Date,
            default: null
        },
        cancelledAt: {
            type: Date,
            default: null
        },
        note: {
            type: String,
            default: ''
        }
    },
    {
        timestamps: true,
        optimisticConcurrency: true
    }
);

bookingSchema.index({ visitId: 1 }, { unique: true, sparse: true });
bookingSchema.index({ receptionRequestId: 1 }, { unique: true, sparse: true });
bookingSchema.index({ bookingRequestId: 1 }, { unique: true, sparse: true });

bookingSchema.pre('validate', function () {
    if (!this.bookingCode) {
        this.bookingCode = `PK${Date.now().toString().slice(-6)}${Math.floor(10 + Math.random() * 90)}`;
    }
});

module.exports = mongoose.model('Booking', bookingSchema);
