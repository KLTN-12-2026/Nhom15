const mongoose = require('mongoose');

const doctorSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', unique: true, sparse: true },
    doctorCode: {
        type: String,
        required: [true, 'Vui lòng nhập mã bác sĩ.'],
        unique: true,
        trim: true,
        uppercase: true,
        maxlength: 30
    },
    fullName: {
        type: String,
        required: [true, 'Vui lòng nhập họ tên bác sĩ.'],
        trim: true,
        maxlength: 150
    },
    specialty: {
        type: String,
        required: [true, 'Vui lòng nhập chuyên khoa.'],
        trim: true,
        maxlength: 150
    },
    phone: {
        type: String,
        trim: true,
        maxlength: 30
    },
    email: {
        type: String,
        trim: true,
        lowercase: true,
        maxlength: 254,
        validate: {
            validator: value =>
                !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
            message: 'Email không hợp lệ.'
        }
    },
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true, optimisticConcurrency: true
});

module.exports = mongoose.model('Doctor', doctorSchema);