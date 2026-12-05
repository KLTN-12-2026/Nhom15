const mongoose = require('mongoose');

const timeSlotSchema = new mongoose.Schema({
    time: {
        type: String, // VD: "08:00 - 08:30", "08:30 - 09:00"
        required: true
    },
    maxPatients: {
        type: Number,
        default: 3
    },
    bookedCount: {
        type: Number,
        default: 0
    },
    isAvailable: {
        type: Boolean,
        default: true
    }
}, { _id: false });

const doctorScheduleSchema = new mongoose.Schema({
    doctorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Doctor',
        required: [true, 'Vui lòng chọn bác sĩ']
    },
    workDate: {
        type: String, // Lưu chuẩn định dạng YYYY-MM-DD để dễ lọc theo ngày/tuần
        required: [true, 'Vui lòng chọn ngày làm việc']
    },
    shift: {
        type: String,
        enum: ['MORNING', 'AFTERNOON', 'EVENING', 'NIGHT', 'Sáng', 'Chiều', 'Tối', 'Khuya'],
        required: [true, 'Vui lòng chọn ca làm việc']
    },
    roomId: { type: String, trim: true, default: '' },
    scheduleType: { type: String, default: 'EXAMINATION' },
    roomName: {
        type: String,
        trim: true,
        default: ''
    },
    departmentName: {
        type: String,
        trim: true,
        default: ''
    },
    maxPatientsPerShift: {
        type: Number,
        default: 15
    },
    currentQueueNumber: {
        type: Number,
        default: 0
    },
    maxQueueNumber: {
        type: Number,
        default: 0
    },
    timeSlots: {
        type: [timeSlotSchema],
        default: []
    },
    status: {
        type: String,
        enum: ['ACTIVE', 'CANCELLED'],
        default: 'ACTIVE'
    },
    facilityCode: { type: String, default: 'MAIN', maxlength: 30 },
    note: {
        type: String,
        trim: true,
        default: ''
    }
}, {
    timestamps: true
});

// Chặn trùng lịch: 1 bác sĩ không thể có 2 ca giống nhau trong cùng 1 ngày (nếu ca đó chưa hủy)
doctorScheduleSchema.index(
    { doctorId: 1, workDate: 1, shift: 1 },
    { unique: true, partialFilterExpression: { status: 'ACTIVE' } }
);

module.exports = mongoose.model('DoctorSchedule', doctorScheduleSchema);