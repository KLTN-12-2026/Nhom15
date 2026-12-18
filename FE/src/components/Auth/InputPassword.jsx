import { useTheme } from "@emotion/react";
import styled from "@emotion/styled";
import Visibility from "@mui/icons-material/Visibility";
import VisibilityOff from "@mui/icons-material/VisibilityOff";
import {
  Box,
  Button,
  FormControl,
  FormHelperText,
  Grid,
  IconButton,
  InputAdornment,
  OutlinedInput,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useSnackbar } from "notistack";
import PropTypes from "prop-types";
import React, { useEffect } from "react";
import { useAuth } from "../../auth/AuthProvider";
import { sendOTP } from "../../services/customer/AuthServices";
import { postNonAuth } from "../../services/AxiosInstance";

const CustomTextFieldPhone = styled(TextField)(({ theme }) => ({
  width: "390px", // Default width for larger screens

  [theme.breakpoints.down("sm")]: {
    width: "350px", // Adjusted width for smaller screens (e.g., width < 600px)
  },
  height: "50px",
  backgroundColor: "#f2f2f2",
}));

const CustomTextFieldPassword = styled(OutlinedInput)(({ theme }) => ({
  width: "390px", // Default width for larger screens

  [theme.breakpoints.down("sm")]: {
    width: "350px", // Adjusted width for smaller screens (e.g., width < 600px)
  },

  height: "50px",

  "& .MuiOutlinedInput-root": {
    "&.Mui-focused fieldset": {
      borderColor: theme.palette.template.normal1,
      boxShadow: "0px 0px 5px 0px rgba(0, 148, 212, 0.488)",
    },
  },
}));

const CustomButton = styled(Button)(({ theme }) => ({
  background: theme.palette.oldPrimary.main,
  color: "white",
  width: "390px", // Default width for larger screens

  [theme.breakpoints.down("sm")]: {
    width: "350px", // Adjusted width for smaller screens (e.g., width < 600px)
  },
  height: "45px",
  "&:hover": {
    background: theme.palette.oldPrimary.main, // Đổi màu nền khi hover
    boxShadow: "0px 0px 5px 0px rgba(171, 169, 169, 0.75)", // Đổ bóng
    transform: "scale(1.01)", // Scale lên 110%
  },
}));

const CustomOTPBox = styled(Box)(({ theme }) => ({
  width: "390px",
  [theme.breakpoints.down("sm")]: {
    width: "350px",
  },
}));

const CustomOTPItem = styled(TextField)(() => ({
  "& div": {
    display: "block",
    width: "50px",
    height: "50px",
    textAlign: "center",
  },
  "& input": {
    display: "flex",
    width: "100%",
    height: "100%",
    textAlign: "center",
    fontSize: "1rem",
  },
}));

InputPassword.propTypes = {
  phone: PropTypes.string,
  password: PropTypes.string,
  setPassword: PropTypes.func,
  setLoginType: PropTypes.func,
};

function InputPassword(props) {
  const { phone, setLoginType } = props;
  const { setToken } = useAuth();
  const [isLoading, setIsLoading] = React.useState(false);
  const { enqueueSnackbar } = useSnackbar();
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [errorText, setErrorText] = React.useState("");

  // State cho bước xác thực OTP sau khi nhập đúng mật khẩu
  const [otpStep, setOtpStep] = React.useState(false);
  const [challengeId, setChallengeId] = React.useState("");
  const [maskedPhone, setMaskedPhone] = React.useState("");
  const [otp, setOtp] = React.useState(["", "", "", "", "", ""]);
  const [timeLeft, setTimeLeft] = React.useState(0);
  const [resendCooldown, setResendCooldown] = React.useState(0);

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

  const handleClickShowPassword = () => setShowPassword((show) => !show);

  const handleMouseDownPassword = (event) => {
    event.preventDefault();
  };

  const handleChangePassword = (event) => {
    setPassword(event.target.value);
    if (event.target.value.trim() === "") {
      setErrorText("Vui lòng nhập mật khẩu!");
    } else {
      setErrorText("");
    }
  };

  const handleLogin = async () => {
    setIsLoading(true);
    if (password.trim() === "") {
      setErrorText("Vui lòng nhập mật khẩu!");
      setPassword("");
      setIsLoading(false);
      return;
    }

    setErrorText("");
    const response = await postNonAuth("/auth/login-password", {
      emailOrPhoneNumber: phone,
      phoneNumber: phone,
      password,
    });

    setIsLoading(false);
    if (!response || !response.success) {
      enqueueSnackbar(
        response?.error ||
          (response?.statusCode === 401
            ? "Số điện thoại hoặc mật khẩu không chính xác"
            : "Đã có lỗi xảy ra vui lòng thử lại sau"),
        { variant: "error" }
      );
      return;
    }

    const payload = response.data;
    if (payload?.requiresOtp && payload?.challengeId) {
      setChallengeId(payload.challengeId);
      setMaskedPhone(payload.maskedPhone || phone);
      setTimeLeft(payload.expiresIn || 300);
      setResendCooldown(60);
      setOtp(["", "", "", "", "", ""]);
      setOtpStep(true);
      enqueueSnackbar(
        payload.message || "Đã gửi mã OTP đến số điện thoại của bạn.",
        { variant: "info", autoHideDuration: 6000 }
      );
      return;
    }

    setToken(payload.data);
    enqueueSnackbar("Đăng nhập thành công", { variant: "success" });
    window.location.href = "/";
  };

  const handleVerifyOtp = async () => {
    if (timeLeft <= 0) {
      setErrorText("Mã OTP đã hết hạn. Vui lòng gửi lại mã mới!");
      return;
    }

    const code = otp.join("");
    if (otp.some((v) => !v) || !/^\d{6}$/.test(code)) {
      setErrorText("Vui lòng nhập đầy đủ mã OTP gồm 6 chữ số!");
      return;
    }

    setErrorText("");
    setIsLoading(true);
    const response = await postNonAuth("/auth/login-verify-otp", {
      challengeId,
      otp: code,
    });
    setIsLoading(false);

    if (!response || !response.success) {
      const msg =
        response?.error ||
        (response?.statusCode === 401
          ? "Mã OTP không chính xác hoặc đã hết hạn"
          : "Xác thực OTP thất bại");
      setErrorText(msg);
      enqueueSnackbar(msg, { variant: "error" });
      return;
    }

    setToken(response.data.data);
    enqueueSnackbar("Đăng nhập thành công", { variant: "success" });
    window.location.href = "/";
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || !challengeId) return;
    setIsLoading(true);
    const response = await postNonAuth("/auth/login-resend-otp", {
      challengeId,
    });
    setIsLoading(false);

    if (!response || !response.success) {
      enqueueSnackbar(
        response?.error || "Không gửi lại được mã OTP. Vui lòng thử lại sau.",
        { variant: "error" }
      );
      return;
    }

    setOtp(["", "", "", "", "", ""]);
    setTimeLeft(response.data?.expiresIn || 300);
    setResendCooldown(60);
    setErrorText("");
    enqueueSnackbar(
      response.data?.message || "Đã gửi lại mã OTP.",
      { variant: "info", autoHideDuration: 6000 }
    );
  };

  const handleOtpChange = (index, e) => {
    const value = e.target.value;
    if (value === "") {
      const newOtp = [...otp];
      newOtp[index] = "";
      setOtp(newOtp);
      return;
    }
    const digit = value[value.length - 1];
    if (!/^\d$/.test(digit)) return;

    const newOtp = [...otp];
    newOtp[index] = digit;
    setOtp(newOtp);
    setErrorText("");

    if (index < otp.length - 1) {
      const next = document.getElementsByName(`login-otp-${index + 1}`)[0];
      if (next) next.focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === "Backspace") {
      const newOtp = [...otp];
      newOtp[index] = "";
      setOtp(newOtp);
      if (index > 0 && !otp[index]) {
        const prev = document.getElementsByName(`login-otp-${index - 1}`)[0];
        if (prev) prev.focus();
      }
    } else if (e.key === "Enter") {
      handleVerifyOtp();
    }
  };

  const handleSendOTP = async () => {
    const response = await sendOTP({
      emailOrPhoneNumber: phone,
    });

    if (!response.success) {
      enqueueSnackbar("Đã có lỗi xảy ra vui lòng thử lại sau", {
        variant: "error",
      });
      return;
    }
    setLoginType();
  };

  const theme = useTheme();

  if (otpStep) {
    const mm = String(Math.floor(Math.max(timeLeft, 0) / 60)).padStart(2, "0");
    const ss = String(Math.max(timeLeft, 0) % 60).padStart(2, "0");

    return (
      <Stack
        direction={"column"}
        spacing={2}
        sx={{
          width: "100%",
          height: "100%",
          alignItems: "center",
        }}
      >
        <Typography
          variant={"body1"}
          style={{ fontWeight: "600", fontSize: "14px", textAlign: "center" }}
          sx={{
            width: "390px",
            [theme.breakpoints.down("sm")]: {
              width: "350px",
            },
          }}
        >
          Vui lòng nhập mã OTP 6 số đã gửi đến số {maskedPhone}
        </Typography>

        <CustomTextFieldPhone
          variant="outlined"
          size="large"
          disabled
          value={phone}
          InputProps={{
            startAdornment: (
              <img
                src="https://flagcdn.com/w20/vn.png"
                alt="Vietnam Flag"
                style={{
                  width: "30px",
                  height: "20px",
                  margin: "0px 8px",
                }}
              />
            ),
            style: {
              padding: ".5rem .7rem",
            },
          }}
        />

        <CustomOTPBox
          style={{
            display: "flex",
            justifyContent: "space-between",
            marginTop: "12px",
          }}
        >
          {otp.map((value, index) => (
            <CustomOTPItem
              autoFocus={index === 0}
              key={index}
              variant="outlined"
              size="large"
              type="text"
              value={value}
              onChange={(e) => handleOtpChange(index, e)}
              onKeyDown={(e) => handleOtpKeyDown(index, e)}
              inputProps={{ maxLength: 1, inputMode: "numeric" }}
              autoComplete="off"
              name={`login-otp-${index}`}
            />
          ))}
        </CustomOTPBox>

        <Box>
          <CustomButton
            id="btn-verify-login-otp"
            variant="contained"
            onClick={handleVerifyOtp}
            disabled={isLoading || timeLeft <= 0}
          >
            Xác nhận & Đăng nhập
          </CustomButton>
          {errorText !== "" ? (
            <FormHelperText
              error
              style={{
                textAlign: "right",
                width: "100%",
                marginTop: "4px",
                paddingLeft: "8px",
              }}
            >
              {errorText}
            </FormHelperText>
          ) : null}
        </Box>

        <Stack
          direction="row"
          justifyContent="space-between"
          sx={{
            width: "390px",
            [theme.breakpoints.down("sm")]: {
              width: "350px",
            },
          }}
        >
          <Typography
            variant="body2"
            sx={{ cursor: "pointer", fontWeight: 600 }}
            onClick={() => {
              setOtpStep(false);
              setErrorText("");
              setOtp(["", "", "", "", "", ""]);
            }}
          >
            Quay lại
          </Typography>
          <Typography
            variant="body2"
            sx={{
              cursor: resendCooldown > 0 ? "default" : "pointer",
              fontWeight: 600,
              color: resendCooldown > 0 ? "#9e9e9e" : theme.palette.oldPrimary.main,
            }}
            onClick={handleResendOtp}
          >
            {resendCooldown > 0 ? `Gửi lại (${resendCooldown}s)` : "Gửi lại mã OTP"}
          </Typography>
        </Stack>

        <Typography style={{ color: "red", fontSize: "14px" }}>
          {timeLeft > 0
            ? `Mã sẽ hết hạn sau ${mm}:${ss}`
            : "Mã OTP đã hết hạn. Vui lòng gửi lại mã mới!"}
        </Typography>
      </Stack>
    );
  }

  return (
    <Stack
      direction={"column"}
      spacing={2}
      sx={{
        width: "100%",
        height: "100%",
        alignItems: "center",
      }}
    >
      <Typography
        variant={"body1"}
        style={{ fontWeight: "600", fontSize: "14px" }}
      >
        Vui lòng đăng nhập để tiếp tục
      </Typography>

      <CustomTextFieldPhone
        id="txt-phone-number"
        variant="outlined"
        size="large"
        disabled
        value={props.phone}
        InputProps={{
          startAdornment: (
            <img
              src="https://flagcdn.com/w20/vn.png"
              alt="Vietnam Flag"
              style={{
                width: "30px",
                height: "20px",
                margin: "0px 8px",
              }}
            />
          ),
          style: {
            padding: ".5rem .7rem",
          },
        }}
      />

      <Box
        sx={{
          padding: "0",
        }}
      >
        <FormControl
          sx={{
            width: "390px", // Default width for larger screens

            [theme.breakpoints.down("sm")]: {
              width: "350px", // Adjusted width for smaller screens (e.g., width < 600px)
            },
          }}
          variant="outlined"
        >
          <CustomTextFieldPassword
            autoFocus
            size="large"
            placeholder="Nhập mật khẩu"
            id="outlined-adornment-password"
            type={showPassword ? "text" : "password"}
            style={{ padding: ".5rem .7rem" }}
            onChange={handleChangePassword}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleLogin();
            }}
            endAdornment={
              <InputAdornment position="end">
                <IconButton
                  aria-label="toggle password visibility"
                  onClick={handleClickShowPassword}
                  onMouseDown={handleMouseDownPassword}
                  edge="end"
                  sx={{
                    marginRight: "0",
                  }}
                >
                  {showPassword ? <VisibilityOff /> : <Visibility />}
                </IconButton>
              </InputAdornment>
            }
          />
        </FormControl>

        <Grid container sx={{ padding: "0", marginTop: "4px" }}>
          <Grid item xs={6} sx={{ padding: "0" }}>
            <Typography
              variant={"body1"}
              type="button"
              style={{
                fontWeight: "600",
                fontSize: "14px",
                textAlign: "left",
                paddingLeft: "8px",
                cursor: "pointer",
              }}
              onClick={handleSendOTP}
            >
              Đăng nhập bằng OTP
            </Typography>
          </Grid>
          <Grid item xs={6} sx={{ paddingRight: "10px" }}>
            <Typography
              variant={"body1"}
              style={{
                fontWeight: "600",
                fontSize: "14px",
                textAlign: "right",
                paddingLeft: "8px",
                cursor: "pointer",
              }}
            >
              <a href="/account/recover" style={{ color: "inherit", textDecoration: "none" }}>Quên mật khẩu?</a>
            </Typography>
          </Grid>
        </Grid>
      </Box>
      <Box>
        <CustomButton
          id="btn-login"
          variant="contained"
          onClick={handleLogin}
          disabled={isLoading}
        >
          Đăng nhập
        </CustomButton>
        {errorText !== "" ? (
          <FormHelperText
            error
            style={{
              textAlign: "right",
              width: "100%",
              marginTop: "4px",
              paddingLeft: "8px",
            }}
          >
            {errorText}
          </FormHelperText>
        ) : null}
      </Box>
    </Stack>
  );
}

export default InputPassword;