const express = require("express");
const router = express.Router();
const {
  register,
  loginWithPassword,
  verifyLoginOtp,
  resendLoginOtp,
  changeFirstPassword,
  checkInfo,
  checkToken,
  getAllAccounts,
  toggleLockAccount,
  adminChangePassword,
  updateUserRole,
  doctorProfiles,
  accountDetail,
} = require("../controllers/authController");

// Xác thực & Đăng ký
router.post("/register", register);
router.post("/login-password", loginWithPassword);
router.post("/login-verify-otp", verifyLoginOtp);
router.post("/login-resend-otp", resendLoginOtp);
router.post("/change-first-password", changeFirstPassword);
router.get("/check-info", checkInfo);
router.get("/check-token", checkToken);

const { session, allow } = require("../middleware/session");
router.use("/accounts", session, allow("Admin"));
router.get("/doctor-profiles", session, allow("Admin"), doctorProfiles);
// Quản lý tài khoản (Admin)
router.get("/accounts", getAllAccounts);
router.get("/accounts/:userId", accountDetail);
router.put("/accounts/:userId/toggle-lock", toggleLockAccount);
router.put("/accounts/:userId/change-password", adminChangePassword);
router.put("/accounts/:userId/role", updateUserRole);

module.exports = router;