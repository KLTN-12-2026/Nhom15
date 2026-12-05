const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, "Vui lòng nhập họ và tên"],
      trim: true,
    },
    phoneNumber: {
      type: String,
      required: [true, "Vui lòng nhập số điện thoại"],
      unique: true,
      sparse: true,
      trim: true,
    },
    email: {
      type: String,
      unique: true,
      sparse: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      default: null,
    },
    isFirstLogin: {
      type: Boolean,
      default: true, // Mặc định true để bắt buộc đổi mật khẩu ở lần đăng nhập đầu tiên
    },
    isLocked: {
      type: Boolean,
      default: false, // false: Hoạt động | true: Đã bị khóa
    },
    role: {
      type: String,
      enum: [
        "User",
        "Doctor",
        "HeadDoctor",
        "Nurse",
        "HeadNurse",
        "LaboratoryTechnician",
        "Cashier",
        "Pharmacist",
        "SupportAgent",
        "Admin",
      ],
      default: "User",
    },
    nurseType: {
      type: String,
      enum: ["CLINICAL_NURSE", "INPATIENT_NURSE", "Nurse", "HeadNurse", null],
      default: null,
    },
    tokenVersion: { type: Number, default: 0, min: 0 },
    emailVerifiedAt: Date,
    lastLoginAt: Date,
    avatar: {
      type: String,
      default: null,
    },
    initialBooking: {
      service: String,
      appointmentDate: String,
      symptoms: String,
    },
  },
  { timestamps: true, optimisticConcurrency: true }
);

module.exports = mongoose.model("User", userSchema);
