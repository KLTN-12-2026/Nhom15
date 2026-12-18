import styled from "@emotion/styled";
import {
  Box,
  Button,
  CardMedia,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
  InputAdornment,
  IconButton,
  CircularProgress,
  Divider,
} from "@mui/material";

import PhoneOutlinedIcon from "@mui/icons-material/PhoneOutlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import HealthAndSafetyOutlinedIcon from "@mui/icons-material/HealthAndSafetyOutlined";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import PsychologyOutlinedIcon from "@mui/icons-material/PsychologyOutlined";
import VerifiedUserOutlinedIcon from "@mui/icons-material/VerifiedUserOutlined";

import { useSnackbar } from "notistack";
import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/AuthProvider";
import Page from "../../components/General/Page";
import { post, postNonAuth, updateToken } from "../../services/AxiosInstance";
import { loginWithPassword } from "../../services/customer/AuthServices";

/* ===================================== */
/* LOGO VÀ HÌNH ẢNH */
/* ===================================== */

const urlImage =
  "https://res.cloudinary.com/dp44jz9xp/image/upload/v1795604660/biglogo-removebg.png";

const urlBackground =
  "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=1600&q=90";

/* ===================================== */
/* BỐ CỤC TỔNG THỂ */
/* ===================================== */

const RootPageLogin = styled(Page)(() => ({
  display: "flex",
  width: "100%",
  height: "100vh",
  maxHeight: "100vh",
  margin: 0,
  padding: 0,
  overflow: "hidden",
  boxSizing: "border-box",
  backgroundColor: "#ffffff",
}));

/* Cột bên trái */

const Left = styled(Box)(() => ({
  flex: "0 0 60%",
  height: "100%",
  minWidth: 0,
  position: "relative",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  boxSizing: "border-box",
  overflow: "hidden",

  background:
    "linear-gradient(135deg, #e8f4ff 0%, #edf9fc 50%, #d9f8ed 100%)",

  padding: "clamp(65px, 11vh, 110px) 5% 25px",
}));

/* Cột bên phải */

const Right = styled(Box)(() => ({
  flex: "0 0 40%",
  height: "100%",
  minWidth: 0,
  position: "relative",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  boxSizing: "border-box",
  backgroundColor: "#ffffff",
  padding: "20px 35px",
  overflowY: "auto",
}));

/* ===================================== */
/* STYLE DÙNG CHUNG */
/* ===================================== */

const inputStyle = {
  "& .MuiOutlinedInput-root": {
    height: "48px",
    borderRadius: "10px",
    backgroundColor: "#f8fafc",
    fontSize: "14px",

    "& fieldset": {
      borderColor: "#dce5ed",
    },

    "&:hover fieldset": {
      borderColor: "#179ecf",
    },

    "&.Mui-focused fieldset": {
      borderColor: "#179ecf",
      borderWidth: "1.5px",
    },
  },

  "& .MuiInputLabel-root.Mui-focused": {
    color: "#179ecf",
  },
};

const primaryButtonStyle = {
  height: "46px",
  borderRadius: "10px",
  background:
    "linear-gradient(135deg, #179ecf, #0974f1)",
  color: "#ffffff",
  fontSize: "15px",
  fontWeight: 700,
  textTransform: "none",
  boxShadow: "0 6px 18px rgba(23,158,207,0.22)",
  transition: "all 0.25s ease",

  "&:hover": {
    background:
      "linear-gradient(135deg, #1285b0, #0862ce)",
    boxShadow: "0 8px 22px rgba(23,158,207,0.3)",
  },
};

const features = [
  {
    icon: CalendarMonthOutlinedIcon,
    title: "Đặt lịch khám",
    description: "Nhanh chóng, tiện lợi",
  },
  {
    icon: HealthAndSafetyOutlinedIcon,
    title: "Hồ sơ sức khỏe",
    description: "Quản lý dễ dàng",
  },
  {
    icon: PsychologyOutlinedIcon,
    title: "Hỗ trợ AI",
    description: "Công nghệ thông minh",
  },
];

/* ===================================== */
/* COMPONENT LOGIN */
/* ===================================== */

function LoginPage() {
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  /* Bước xác thực OTP */
  const [otpStep, setOtpStep] = useState(false);
  const [challengeId, setChallengeId] = useState("");
  const [maskedPhone, setMaskedPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [timeLeft, setTimeLeft] = useState(0);
  const [resendCooldown, setResendCooldown] = useState(0);

  /* Đổi mật khẩu lần đầu */

  const [openChangePass, setOpenChangePass] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [pendingUser, setPendingUser] = useState(null);

  const { setToken, setFullName, setRole, setNurseType } =
    useAuth();

  const { enqueueSnackbar } = useSnackbar();

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!otpStep || timeLeft <= 0) return undefined;
    const timer = setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearTimeout(timer);
  }, [otpStep, timeLeft]);

  useEffect(() => {
    if (!otpStep || resendCooldown <= 0) return undefined;
    const timer = setTimeout(() => setResendCooldown((t) => t - 1), 1000);
    return () => clearTimeout(timer);
  }, [otpStep, resendCooldown]);

  // HOÀN TẤT ĐĂNG NHẬP

  const completeLogin = (tokenValue, userObj) => {
    localStorage.setItem("token", tokenValue);

    updateToken(tokenValue);

    localStorage.setItem("fullName", userObj.fullName);
    localStorage.setItem("role", userObj.role);

    if (userObj.nurseType) {
      localStorage.setItem("nurseType", userObj.nurseType);
    } else {
      localStorage.removeItem("nurseType");
    }

    setToken(tokenValue);
    setFullName(userObj.fullName);
    setRole(userObj.role);
    setNurseType(userObj.nurseType || null);

    const target = location.state?.from;

    const defaultPath =
      userObj.role === "User" ? "/user" : "/";

    navigate(
      typeof target === "string" &&
        target.startsWith("/") &&
        !target.startsWith("//") &&
        !target.startsWith("/auth/") &&
        target !== "/workspace"
        ? target
        : defaultPath,
      { replace: true }
    );
  };

  /* ===================================== */
  /* XỬ LÝ ĐĂNG NHẬP (BƯỚC 1: SĐT + MK) */
  /* ===================================== */

  const handleLogin = async (e) => {
    e.preventDefault();

    if (loading) return;

    if (!phoneNumber.trim() || !password.trim()) {
      enqueueSnackbar(
        "Vui lòng nhập đầy đủ số điện thoại và mật khẩu!",
        { variant: "error" }
      );

      return;
    }

    setLoading(true);

    try {
      const res = await loginWithPassword({
        phoneNumber: phoneNumber.trim(),
        password: password.trim(),
      });

      if (!res || !res.success) {
        enqueueSnackbar(
          res?.error ||
            "Số điện thoại hoặc mật khẩu không đúng!",
          { variant: "error" }
        );

        return;
      }

      // Chuyển sang bước nhập OTP nếu BE yêu cầu
      if (res.data?.requiresOtp && res.data?.challengeId) {
        setChallengeId(res.data.challengeId);
        setMaskedPhone(res.data.maskedPhone || phoneNumber.trim());
        setTimeLeft(res.data.expiresIn || 300);
        setResendCooldown(60);
        setOtp("");
        setOtpStep(true);

        enqueueSnackbar(
          res.data.message || "Đã gửi mã OTP đến số điện thoại của bạn.",
          { variant: "info", autoHideDuration: 6000 }
        );
        return;
      }

      const tokenValue = res.data.data;
      const userObj = res.data.user;
      const isFirstLogin = res.data.isFirstLogin;

      localStorage.setItem("token", tokenValue);

      updateToken(tokenValue);

      if (isFirstLogin) {
        setPendingUser({
          token: tokenValue,
          user: userObj,
        });

        setOpenChangePass(true);

        enqueueSnackbar(
          "Đây là lần đăng nhập đầu tiên, vui lòng đổi mật khẩu mới!",
          { variant: "info" }
        );

        return;
      }

      enqueueSnackbar("Đăng nhập thành công!", {
        variant: "success",
      });

      completeLogin(tokenValue, userObj);
    } catch (error) {
      enqueueSnackbar(
        "Không thể kết nối đến máy chủ. Vui lòng thử lại!",
        { variant: "error" }
      );
    } finally {
      setLoading(false);
    }
  };

  /* ===================================== */
  /* XÁC THỰC OTP (BƯỚC 2) */
  /* ===================================== */

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (loading) return;

    if (timeLeft <= 0) {
      enqueueSnackbar("Mã OTP đã hết hạn. Vui lòng gửi lại mã mới!", {
        variant: "error",
      });
      return;
    }

    const code = otp.trim();
    if (!/^\d{6}$/.test(code)) {
      enqueueSnackbar("Vui lòng nhập đúng mã OTP gồm 6 chữ số!", {
        variant: "error",
      });
      return;
    }

    setLoading(true);
    try {
      const res = await postNonAuth("/auth/login-verify-otp", {
        challengeId,
        otp: code,
      });

      if (!res || !res.success) {
        enqueueSnackbar(
          res?.error || "Mã OTP không chính xác hoặc đã hết hạn!",
          { variant: "error" }
        );
        return;
      }

      const tokenValue = res.data.data;
      const userObj = res.data.user;
      const isFirstLogin = res.data.isFirstLogin;

      localStorage.setItem("token", tokenValue);
      updateToken(tokenValue);

      if (isFirstLogin) {
        setPendingUser({
          token: tokenValue,
          user: userObj,
        });
        setOpenChangePass(true);
        enqueueSnackbar(
          "Đây là lần đăng nhập đầu tiên, vui lòng đổi mật khẩu mới!",
          { variant: "info" }
        );
        return;
      }

      enqueueSnackbar("Đăng nhập thành công!", {
        variant: "success",
      });

      completeLogin(tokenValue, userObj);
    } catch (error) {
      enqueueSnackbar(
        "Không thể kết nối đến máy chủ. Vui lòng thử lại!",
        { variant: "error" }
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (loading || resendCooldown > 0 || !challengeId) return;

    setLoading(true);
    try {
      const res = await postNonAuth("/auth/login-resend-otp", {
        challengeId,
      });

      if (!res || !res.success) {
        enqueueSnackbar(
          res?.error || "Không gửi lại được mã OTP. Vui lòng thử lại!",
          { variant: "error" }
        );
        return;
      }

      setOtp("");
      setTimeLeft(res.data?.expiresIn || 300);
      setResendCooldown(60);
      enqueueSnackbar(
        res.data?.message || "Đã gửi lại mã OTP.",
        { variant: "info", autoHideDuration: 6000 }
      );
    } catch (error) {
      enqueueSnackbar("Không thể kết nối đến máy chủ!", { variant: "error" });
    } finally {
      setLoading(false);
    }
  };

  /* ===================================== */
  /* ĐỔI MẬT KHẨU LẦN ĐẦU */
  /* ===================================== */

  const handleConfirmChangePassword = async () => {
    if (loading || !pendingUser) return;

    if (newPassword.trim().length < 6) {
      enqueueSnackbar(
        "Mật khẩu mới phải từ 6 ký tự trở lên!",
        { variant: "error" }
      );

      return;
    }

    if (newPassword !== confirmNewPassword) {
      enqueueSnackbar(
        "Mật khẩu xác nhận không khớp!",
        { variant: "error" }
      );

      return;
    }

    setLoading(true);

    try {
      const res = await post(
        "/auth/change-first-password",
        {
          newPassword: newPassword.trim(),
        },
        {
          Authorization: `Bearer ${pendingUser.token}`,
        }
      );

      if (!res || !res.success) {
        enqueueSnackbar(
          res?.error
            ? `Lỗi (${res.statusCode || "BE"}): ${res.error}`
            : "Không thể đổi mật khẩu!",
          { variant: "error" }
        );

        return;
      }

      setOpenChangePass(false);

      enqueueSnackbar("Đổi mật khẩu thành công!", {
        variant: "success",
      });

      completeLogin(
        pendingUser.token,
        pendingUser.user
      );
    } catch (error) {
      enqueueSnackbar(
        "Không thể kết nối đến máy chủ!",
        { variant: "error" }
      );
    } finally {
      setLoading(false);
    }
  };

  /* ===================================== */
  /* GIAO DIỆN */
  /* ===================================== */

  const mm = String(Math.floor(Math.max(timeLeft, 0) / 60)).padStart(2, "0");
  const ss = String(Math.max(timeLeft, 0) % 60).padStart(2, "0");

  return (
    <RootPageLogin title="Đăng nhập">

      {/* ================================= */}
      {/* CỘT BÊN TRÁI */}
      {/* ================================= */}

      <Left>

        {/* Hình tròn trang trí phía trên */}

        <Box
          sx={{
            position: "absolute",
            width: 450,
            height: 450,
            borderRadius: "50%",
            backgroundColor: "rgba(23,158,207,0.07)",
            top: -250,
            right: -100,
            pointerEvents: "none",
          }}
        />

        {/* Hình tròn trang trí phía dưới */}

        <Box
          sx={{
            position: "absolute",
            width: 400,
            height: 400,
            borderRadius: "50%",
            backgroundColor: "rgba(22,184,166,0.08)",
            bottom: -220,
            left: -100,
            pointerEvents: "none",
          }}
        />

        {/* Nội dung chính bên trái */}

        <Box
          sx={{
            position: "relative",
            zIndex: 1,
            width: "100%",
            maxWidth: "760px",
          }}
        >

          {/* Nhãn giới thiệu */}

          <Box
            sx={{
              display: "inline-flex",
              alignItems: "center",
              gap: 1,
              px: 2,
              py: 0.8,
              mb: 1.5,
              borderRadius: "30px",
              backgroundColor: "rgba(23,158,207,0.09)",
              border: "1px solid rgba(23,158,207,0.15)",
            }}
          >
            <HealthAndSafetyOutlinedIcon
              sx={{
                color: "#179ecf",
                fontSize: 20,
              }}
            />

            <Typography
              sx={{
                color: "#1285b0",
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: "1px",
              }}
            >
              CHĂM SÓC SỨC KHỎE THÔNG MINH
            </Typography>
          </Box>

          {/* Tiêu đề chính */}

          <Typography
            component="h1"
            sx={{
              fontSize: "clamp(24px, 4.5vh, 42px)",
              fontWeight: 800,
              color: "#123c5a",
              lineHeight: 1.25,
              letterSpacing: "-0.8px",
              mb: 1.5,
            }}
          >
            Chăm sóc sức khỏe thông minh.

            <Box
              component="span"
              sx={{
                display: "block",
                background:
                  "linear-gradient(90deg, #167ce9, #16b8a6)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              An tâm trên mỗi hành trình.
            </Box>
          </Typography>

          {/* Mô tả */}

          <Typography
            sx={{
              color: "#526b7d",
              fontSize: "clamp(12px, 1.8vh, 16px)",
              lineHeight: 1.7,
              maxWidth: 650,
              mb: 2,
            }}
          >
            Hospital Medical Smart kết nối bệnh nhân với
            bác sĩ, hỗ trợ đặt lịch khám trực tuyến,
            quản lý hồ sơ sức khỏe và ứng dụng trí tuệ
            nhân tạo trong y tế.
          </Typography>

          {/* Hình ảnh minh họa */}

          <Box
            sx={{
              position: "relative",
              width: "100%",
              mb: 2,
            }}
          >
            <Box
              component="img"
              src={urlBackground}
              alt="Dịch vụ chăm sóc sức khỏe HMS"
              sx={{
                display: "block",
                width: "100%",
                height: "29vh",
                maxHeight: "320px",
                objectFit: "cover",
                objectPosition: "center",
                borderRadius: "20px",
                border: "5px solid #ffffff",
                boxSizing: "border-box",
                boxShadow:
                  "0 12px 35px rgba(18,60,90,0.12)",
              }}
            />
          </Box>

          {/* Ba thẻ tiện ích */}

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns:
                "repeat(3, minmax(0, 1fr))",
              gap: 1.5,
            }}
          >
            {features.map((item) => {
              const Icon = item.icon;

              return (
                <Box
                  key={item.title}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1.2,
                    minWidth: 0,
                    backgroundColor:
                      "rgba(255,255,255,0.85)",
                    border: "1px solid #dcebf2",
                    borderRadius: "12px",
                    px: 1.5,
                    py: 1.5,
                    transition: "all 0.25s ease",

                    "&:hover": {
                      backgroundColor: "#ffffff",
                      borderColor: "#179ecf",
                      boxShadow:
                        "0 5px 20px rgba(23,158,207,0.1)",
                    },
                  }}
                >
                  <Icon
                    sx={{
                      color: "#179ecf",
                      fontSize: 27,
                      flexShrink: 0,
                    }}
                  />

                  <Box>
                    <Typography
                      sx={{
                        color: "#123c5a",
                        fontSize: 13,
                        fontWeight: 700,
                      }}
                    >
                      {item.title}
                    </Typography>

                    <Typography
                      sx={{
                        color: "#64748b",
                        fontSize: 11,
                        lineHeight: 1.5,
                      }}
                    >
                      {item.description}
                    </Typography>
                  </Box>
                </Box>
              );
            })}
          </Box>

          {/* Lưu ý AI */}

          <Typography
            sx={{
              color: "#64748b",
              fontSize: 11,
              lineHeight: 1.5,
              mt: 1.5,
            }}
          >
            AI chỉ hỗ trợ tham khảo, không thay thế
            chẩn đoán của bác sĩ.
          </Typography>

        </Box>
      </Left>

      {/* ================================= */}
      {/* CỘT BÊN PHẢI */}
      {/* ================================= */}

      <Right>

        <Box
          sx={{
            width: "100%",
            maxWidth: "390px",
            flexShrink: 0,
          }}
        >

          {/* Quay về trang chủ */}

          <Button
            startIcon={
              <ArrowBackIcon sx={{ fontSize: 18 }} />
            }
            onClick={() => navigate("/")}
            sx={{
              color: "#64748b",
              fontSize: 13,
              textTransform: "none",
              fontWeight: 500,
              px: 0,
              mb: 1,

              "&:hover": {
                color: "#179ecf",
                backgroundColor: "transparent",
              },
            }}
          >
            Quay về trang chủ
          </Button>

          {/* Logo và tiêu đề */}

          <Stack
            alignItems="center"
            spacing={0.8}
            sx={{ mb: 2.5 }}
          >
            <CardMedia
              component="img"
              image={urlImage}
              alt="Hospital Medical Smart"
              sx={{
                width: "210px",
                height: "clamp(55px, 10vh, 90px)",
                objectFit: "contain",
              }}
            />

            <Typography
              component="h2"
              sx={{
                color: "#123c5a",
                fontSize: 29,
                fontWeight: 800,
                letterSpacing: "-0.6px",
                textAlign: "center",
              }}
            >
              {otpStep ? "Xác thực OTP" : "Chào mừng trở lại!"}
            </Typography>

            <Typography
              sx={{
                color: "#64748b",
                fontSize: 13,
                lineHeight: 1.6,
                textAlign: "center",
              }}
            >
              {otpStep
                ? `Nhập mã 6 số đã gửi đến số ${maskedPhone}.`
                : "Đăng nhập để tiếp tục sử dụng dịch vụ của HMS."}
            </Typography>
          </Stack>

          {otpStep ? (
            /* ================================= */
            /* FORM NHẬP OTP */
            /* ================================= */
            <Stack
              component="form"
              onSubmit={handleVerifyOtp}
              spacing={1.8}
            >
              <Box>
                <Typography
                  component="label"
                  htmlFor="login-otp"
                  sx={{
                    display: "block",
                    color: "#123c5a",
                    fontSize: 13,
                    fontWeight: 600,
                    mb: 0.7,
                  }}
                >
                  Mã xác thực OTP (6 số)
                </Typography>

                <TextField
                  id="login-otp"
                  fullWidth
                  autoFocus
                  autoComplete="one-time-code"
                  placeholder="------"
                  value={otp}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
                    setOtp(digits);
                  }}
                  inputProps={{
                    maxLength: 6,
                    inputMode: "numeric",
                    style: {
                      textAlign: "center",
                      letterSpacing: "10px",
                      fontSize: "20px",
                      fontWeight: 700,
                    },
                  }}
                  sx={inputStyle}
                />
              </Box>

              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
              >
                <Typography
                  sx={{
                    color: timeLeft > 0 ? "#dc2626" : "#991b1b",
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  {timeLeft > 0
                    ? `Hết hạn sau ${mm}:${ss}`
                    : "Mã OTP đã hết hạn"}
                </Typography>

                <Button
                  type="button"
                  disabled={loading || resendCooldown > 0}
                  onClick={handleResendOtp}
                  sx={{
                    color: resendCooldown > 0 ? "#94a3b8" : "#0974f1",
                    fontSize: 12,
                    fontWeight: 600,
                    textTransform: "none",
                    px: 0,
                  }}
                >
                  {resendCooldown > 0
                    ? `Gửi lại (${resendCooldown}s)`
                    : "Gửi lại mã OTP"}
                </Button>
              </Stack>

              <Button
                type="submit"
                fullWidth
                variant="contained"
                disabled={loading || timeLeft <= 0}
                endIcon={loading ? null : <ArrowForwardIcon />}
                sx={primaryButtonStyle}
              >
                {loading ? (
                  <Stack direction="row" alignItems="center" spacing={1}>
                    <CircularProgress size={18} color="inherit" />
                    <span>Đang xác thực...</span>
                  </Stack>
                ) : (
                  "Xác nhận & Đăng nhập"
                )}
              </Button>

              <Button
                type="button"
                fullWidth
                variant="text"
                onClick={() => {
                  setOtpStep(false);
                  setOtp("");
                  setChallengeId("");
                }}
                sx={{
                  color: "#64748b",
                  fontSize: 13,
                  fontWeight: 600,
                  textTransform: "none",
                }}
              >
                ← Quay lại nhập mật khẩu
              </Button>
            </Stack>
          ) : (
            /* ================================= */
            /* FORM ĐĂNG NHẬP */
            /* ================================= */
            <Stack
              component="form"
              onSubmit={handleLogin}
              spacing={1.5}
            >

              {/* Số điện thoại */}

              <Box>
                <Typography
                  component="label"
                  htmlFor="login-phone"
                  sx={{
                    display: "block",
                    color: "#123c5a",
                    fontSize: 13,
                    fontWeight: 600,
                    mb: 0.7,
                  }}
                >
                  Số điện thoại
                </Typography>

                <TextField
                  id="login-phone"
                  fullWidth
                  type="tel"
                  autoComplete="tel"
                  placeholder="Nhập số điện thoại"
                  value={phoneNumber}
                  onChange={(e) =>
                    setPhoneNumber(e.target.value)
                  }
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <PhoneOutlinedIcon
                          sx={{
                            color: "#179ecf",
                            fontSize: 21,
                          }}
                        />
                      </InputAdornment>
                    ),
                  }}
                  sx={inputStyle}
                />
              </Box>

              {/* Mật khẩu */}

              <Box>
                <Typography
                  component="label"
                  htmlFor="login-password"
                  sx={{
                    display: "block",
                    color: "#123c5a",
                    fontSize: 13,
                    fontWeight: 600,
                    mb: 0.7,
                  }}
                >
                  Mật khẩu
                </Typography>

                <TextField
                  id="login-password"
                  fullWidth
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Nhập mật khẩu"
                  value={password}
                  onChange={(e) =>
                    setPassword(e.target.value)
                  }
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <LockOutlinedIcon
                          sx={{
                            color: "#179ecf",
                            fontSize: 21,
                          }}
                        />
                      </InputAdornment>
                    ),

                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton
                          type="button"
                          edge="end"
                          size="small"
                          aria-label={
                            showPassword
                              ? "Ẩn mật khẩu"
                              : "Hiện mật khẩu"
                          }
                          onClick={() =>
                            setShowPassword((prev) => !prev)
                          }
                          sx={{ color: "#64748b" }}
                        >
                          {showPassword ? (
                            <VisibilityOffOutlinedIcon
                              fontSize="small"
                            />
                          ) : (
                            <VisibilityOutlinedIcon
                              fontSize="small"
                            />
                          )}
                        </IconButton>
                      </InputAdornment>
                    ),
                  }}
                  sx={inputStyle}
                />

                {/* Quên mật khẩu */}

                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "flex-end",
                    mt: 0.5,
                  }}
                >
                  <Button
                    type="button"
                    onClick={() =>
                      navigate("/account/recover")
                    }
                    sx={{
                      color: "#0974f1",
                      fontSize: 12,
                      fontWeight: 600,
                      textTransform: "none",
                      minHeight: 28,
                      px: 0,
                      py: 0.5,
                    }}
                  >
                    Quên mật khẩu?
                  </Button>
                </Box>
              </Box>

              {/* Nút đăng nhập */}

              <Button
                type="submit"
                fullWidth
                variant="contained"
                disabled={loading}
                endIcon={
                  loading ? null : <ArrowForwardIcon />
                }
                sx={primaryButtonStyle}
              >
                {loading ? (
                  <Stack
                    direction="row"
                    alignItems="center"
                    spacing={1}
                  >
                    <CircularProgress
                      size={18}
                      color="inherit"
                    />

                    <span>Đang đăng nhập...</span>
                  </Stack>
                ) : (
                  "Đăng nhập"
                )}
              </Button>

              {/* Đường phân cách */}

              <Divider
                sx={{
                  color: "#94a3b8",
                  fontSize: 11,
                  py: 0.5,
                }}
              >
                HOẶC
              </Divider>

              {/* Đăng ký tài khoản */}

              <Typography
                sx={{
                  color: "#64748b",
                  fontSize: 13,
                  textAlign: "center",
                }}
              >
                Bạn chưa có tài khoản?
              </Typography>

              <Button
                type="button"
                fullWidth
                variant="outlined"
                onClick={() => navigate("/auth/register")}
                sx={{
                  height: "44px",
                  borderRadius: "10px",
                  borderColor: "#179ecf",
                  color: "#1285b0",
                  fontSize: 14,
                  fontWeight: 700,
                  textTransform: "none",

                  "&:hover": {
                    borderColor: "#1285b0",
                    backgroundColor: "#edf9fc",
                  },
                }}
              >
                Đăng ký tài khoản
              </Button>

            </Stack>
          )}

          {/* Thông tin bảo mật */}

          <Stack
            direction="row"
            alignItems="center"
            justifyContent="center"
            spacing={0.7}
            sx={{ mt: 2 }}
          >
            <VerifiedUserOutlinedIcon
              sx={{
                color: "#16a89b",
                fontSize: 16,
              }}
            />

            <Typography
              sx={{
                color: "#64748b",
                fontSize: 11,
              }}
            >
              Vui lòng bảo mật thông tin đăng nhập
            </Typography>
          </Stack>

          {/* Copyright */}

          <Typography
            sx={{
              color: "#94a3b8",
              fontSize: 11,
              textAlign: "center",
              mt: 1.5,
            }}
          >
            © {new Date().getFullYear()} Hospital Medical Smart.
            All rights reserved.
          </Typography>

        </Box>
      </Right>

      {/* ================================= */}
      {/* POPUP ĐỔI MẬT KHẨU LẦN ĐẦU */}
      {/* ================================= */}

      <Dialog
        open={openChangePass}
        maxWidth="xs"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: "20px",
            p: 1,
          },
        }}
      >
        <DialogTitle>
          <Stack
            alignItems="center"
            spacing={1.5}
          >
            <Box
              sx={{
                width: 60,
                height: 60,
                borderRadius: "16px",
                backgroundColor: "#e8f4ff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <LockOutlinedIcon
                sx={{
                  color: "#179ecf",
                  fontSize: 30,
                }}
              />
            </Box>

            <Typography
              sx={{
                color: "#123c5a",
                fontSize: 22,
                fontWeight: 800,
              }}
            >
              Đổi mật khẩu lần đầu
            </Typography>
          </Stack>
        </DialogTitle>

        <DialogContent>
          <Typography
            sx={{
              color: "#64748b",
              fontSize: 14,
              lineHeight: 1.7,
              textAlign: "center",
              mb: 3,
            }}
          >
            Tài khoản của bạn đang sử dụng mật khẩu
            mặc định. Vui lòng thiết lập mật khẩu mới
            để bảo mật thông tin.
          </Typography>

          <Stack spacing={2}>
            <TextField
              fullWidth
              type="password"
              label="Mật khẩu mới"
              placeholder="Tối thiểu 6 ký tự"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) =>
                setNewPassword(e.target.value)
              }
              sx={inputStyle}
            />

            <TextField
              fullWidth
              type="password"
              label="Xác nhận mật khẩu mới"
              autoComplete="new-password"
              value={confirmNewPassword}
              onChange={(e) =>
                setConfirmNewPassword(e.target.value)
              }
              sx={inputStyle}
            />
          </Stack>
        </DialogContent>

        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button
            fullWidth
            variant="contained"
            disabled={loading}
            onClick={handleConfirmChangePassword}
            sx={primaryButtonStyle}
          >
            {loading
              ? "Đang xử lý..."
              : "Xác nhận & Vào hệ thống"}
          </Button>
        </DialogActions>
      </Dialog>

    </RootPageLogin>
  );
}

export default LoginPage;