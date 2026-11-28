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
    avatar: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);