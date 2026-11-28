const express = require("express");
const router = express.Router();
const {
  checkAccountExist,
  register,
  loginWithPassword,
  loginWithOTP,
  sendOTP,
  checkToken,
  checkInfo,
} = require("../controllers/authController");

router.post("/check-account-exist", checkAccountExist);
router.post("/register", register);
router.post("/login-password", loginWithPassword);
router.post("/login-otp", loginWithOTP);
router.post("/send-otp", sendOTP);
router.get("/check-token", checkToken);
router.get("/check-info", checkInfo);

module.exports = router;