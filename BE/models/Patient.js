const mongoose = require('mongoose');

const patientSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
    },

    patientCode: {
        type: String,
        required: true,
        unique: true
    },

    fullName: {
        type: String,
        required: true,
        trim: true
    },

    dateOfBirth: {
        type: Date
    },

    gender: {
        type: String,
        enum: ['Nam', 'Nữ', 'Khác']
    },

    phone: {
        type: String
    },

    email: {
        type: String
    },

    address: {
        type: String
    },

    streetName: {
        type: String,
        trim: true,
        default: ''
    },

    nationId: {
        type: Number,
        default: 1
    },

    nationName: {
        type: String,
        default: 'Kinh'
    },

    provinceId: {
        type: Number,
        default: 48
    },

    provinceName: {
        type: String,
        default: ''
    },

    districtId: {
        type: Number,
        default: 493
    },

    districtName: {
        type: String,
        default: ''
    },

    wardId: {
        type: Number,
        default: 20263
    },

    wardName: {
        type: String,
        default: ''
    },

    cccd: {
        type: String,
        trim: true,
        default: ''
    },

    bhytCode: {
        type: String,
        trim: true,
        default: ''
    },

    deleted: {
        type: Boolean,
        default: false
    }

}, {
    timestamps: true
});

// Tự động tạo mã bệnh nhân nếu chưa nhập (tránh lỗi required: true)
patientSchema.pre('validate', function () {
    if (!this.patientCode) {
        this.patientCode = `BN${Date.now().toString().slice(-8)}${Math.floor(10 + Math.random() * 90)}`;
    }
});

module.exports = mongoose.model('Patient', patientSchema);