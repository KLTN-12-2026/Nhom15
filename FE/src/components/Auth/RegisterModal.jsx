import React, { useState } from "react";
import {
  Box,
  Button,
  Dialog,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import { useSnackbar } from "notistack";
import { postNonAuth } from "../../services/AxiosInstance";

const SERVICES = [
  "Khám tổng quát",
  "Khám Nội khoa",
  "Khám Ngoại khoa",
  "Khám Nhi khoa",
  "Khám Sản - Phụ khoa",
  "Khám Tai - Mũi - Họng",
  "Khám Răng - Hàm - Mặt",
  "Khám Da liễu",
  "Xét nghiệm & Chẩn đoán hình ảnh",
];

const pillInputSx = {
  "& .MuiOutlinedInput-root": {
    backgroundColor: "#f2f3f5",
    borderRadius: "25px",
    height: "46px",
    px: 1.5,
    fontSize: "14px",
    "& fieldset": {
      border: "none",
    },
    "&:hover fieldset": {
      border: "none",
    },
    "&.Mui-focused": {
      backgroundColor: "#eef1f5",
      boxShadow: "0 0 0 2px rgba(0, 150, 75, 0.25)",
    },
  },
};

const getMinAppointmentDate = () => {
  const now = new Date();
  const min = new Date(
    now.getTime() + 7 * 60 * 60 * 1000 + 2 * 24 * 60 * 60 * 1000
  );
  return min.toISOString().slice(0, 10);
};

function RegisterModal({ open, onClose }) {
  const [fullName, setFullName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [service, setService] = useState("");
  const [appointmentDate, setAppointmentDate] = useState("");
  const [symptoms, setSymptoms] = useState("");
  const [loading, setLoading] = useState(false);

  const { enqueueSnackbar } = useSnackbar();

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!fullName.trim()) {
      enqueueSnackbar("Vui lòng nhập họ và tên bệnh nhân!", { variant: "error" });
      return;
    }
    if (!phoneNumber.trim()) {
      enqueueSnackbar("Vui lòng nhập số điện thoại!", { variant: "error" });
      return;
    }
    if (!service) {
      enqueueSnackbar("Vui lòng chọn dịch vụ khám!", { variant: "error" });
      return;
    }
    if (!appointmentDate) {
      enqueueSnackbar("Vui lòng chọn ngày đặt hẹn!", { variant: "error" });
      return;
    }

    const minDate = getMinAppointmentDate();
    if (appointmentDate < minDate) {
      enqueueSnackbar(
        `Ngày hẹn phải cách ngày hiện tại ít nhất 1 ngày (chọn từ ${minDate} trở đi)!`,
        { variant: "error" }
      );
      return;
    }

    setLoading(true);
    try {
      const res = await postNonAuth("/appointment-registrations", {
        fullName: fullName.trim(),
        phoneNumber: phoneNumber.trim(),
        service,
        appointmentDate,
        symptoms: symptoms.trim(),
      });

      if (res && res.success) {
        enqueueSnackbar(
          res.data?.message ||
            "Đã lưu yêu cầu đăng ký khám. Lễ tân sẽ liên hệ để xác nhận lịch hẹn.",
          { variant: "success", autoHideDuration: 6000 }
        );
        if (onClose) onClose();
      } else {
        enqueueSnackbar(
          res?.error || "Đăng ký thất bại, vui lòng kiểm tra lại!",
          { variant: "error" }
        );
      }
    } catch (error) {
      enqueueSnackbar("Không thể kết nối tới máy chủ!", { variant: "error" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: "16px",
          overflow: "hidden",
          maxWidth: "940px",
          boxShadow: "0 20px 50px rgba(14, 0, 0, 0.18)",
        },
      }}
    >
      <Box
        sx={{
          display: "flex",
          flexDirection: { xs: "column", md: "row" },
          minHeight: "560px",
        }}
      >
        {/* CỘT TRÁI: NỀN XANH LƯU Ý & LOGO */}
        <Box
          sx={{
            width: { xs: "100%", md: "38%" },
            backgroundColor: "#16A0D1",
            color: "#ffffff",
            p: { xs: 3, md: 4 },
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <Box>
            <Typography
              variant="h6"
              sx={{
                fontWeight: 700,
                letterSpacing: "0.5px",
                mb: 2.5,
                textTransform: "uppercase",
              }}
            >
              LƯU Ý
            </Typography>

            <Stack spacing={2.2} sx={{ fontSize: "14px", lineHeight: 1.6 }}>
              <Typography variant="body2" sx={{ lineHeight: 1.65 }}>
                Quý khách vui lòng đặt lịch hẹn khám qua website trước 24 giờ
                để nhận được sự hỗ trợ tốt nhất từ{" "}
                <strong>Hopital Medical Smart</strong>.
              </Typography>

              <Typography variant="body2" sx={{ lineHeight: 1.65 }}>
                Sau khi đặt hẹn, quý khách chờ cuộc gọi từ
                bệnh viện để xác nhận lịch khám thành công.
              </Typography>

              <Typography variant="body2" sx={{ lineHeight: 1.65 }}>
                Bệnh nhân vui lòng đến đúng giờ theo lịch đã đặt, chi phí khám
                sẽ được thông báo và thanh toán trực tiếp tại bệnh viện.
              </Typography>

              <Typography variant="body2" sx={{ lineHeight: 1.65 }}>
                Trong trường hợp khẩn cấp, quý khách liên hệ Tổng đài{" "}
                <strong>1900 1234</strong> để được hỗ trợ nhanh nhất.
              </Typography>
            </Stack>
          </Box>

          {/* Logo bệnh viện góc dưới trái */}
          <Stack
            direction="row"
            spacing={1.5}
            alignItems="center"
            sx={{ mt: 4, pt: 2 }}
          >
            <Box
              component="img"
              src="https://res.cloudinary.com/dp44jz9xp/image/upload/v1795605003/minilogo-removebg.png"
              alt="Hopital Medical Smart"
              sx={{
                width: 54,
                height: 54,
                borderRadius: "10px",
                backgroundColor: "#ffffff",
                p: 0.5,
                objectFit: "contain",
              }}
            />
            <Box>
              <Typography
                sx={{
                  fontWeight: 800,
                  fontSize: "16px",
                  lineHeight: 1.2,
                  letterSpacing: "0.5px",
                }}
              >
                Hopital Medical Smart
              </Typography>
              <Typography sx={{ fontSize: "11px", opacity: 0.9 }}>
                Y học thông minh - sức khỏe bền vững
              </Typography>
            </Box>
          </Stack>
        </Box>

        {/* CỘT PHẢI: FORM ĐĂNG KÝ KHÁM NỀN TRẮNG */}
        <Box
          component="form"
          onSubmit={handleSubmit}
          sx={{
            width: { xs: "100%", md: "62%" },
            backgroundColor: "#ffffff",
            p: { xs: 3, md: 4.5 },
            position: "relative",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
          }}
        >
          {/* Nút đóng X góc trên phải */}
          <IconButton
            onClick={onClose}
            sx={{
              position: "absolute",
              top: 16,
              right: 16,
              color: "#16A0D1",
            }}
          >
            <CloseIcon />
          </IconButton>

          <Typography
            variant="h5"
            sx={{
              fontWeight: 700,
              color: "#2b2f38",
              mb: 3,
              fontSize: "26px",
            }}
          >
            Đăng ký khám
          </Typography>

          <Stack spacing={2.2}>
            {/* 1. Thông tin bệnh nhân */}
            <Box>
              <Typography
                sx={{ fontWeight: 700, fontSize: "14px", color: "#333", mb: 1 }}
              >
                Thông tin bệnh nhân <span style={{ color: "#e53935" }}>*</span>
              </Typography>
              <Stack spacing={1.5}>
                <TextField
                  fullWidth
                  placeholder="Họ và tên"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  sx={pillInputSx}
                />
                <TextField
                  fullWidth
                  placeholder="Số điện thoại"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  sx={pillInputSx}
                />
              </Stack>
            </Box>

            {/* 2. Chọn dịch vụ */}
            <Box>
              <Typography
                sx={{ fontWeight: 700, fontSize: "14px", color: "#333", mb: 1 }}
              >
                Chọn dịch vụ <span style={{ color: "#e53935" }}>*</span>
              </Typography>
              <TextField
                select
                fullWidth
                value={service}
                onChange={(e) => setService(e.target.value)}
                sx={pillInputSx}
                SelectProps={{
                  displayEmpty: true,
                  IconComponent: (props) => (
                    <KeyboardArrowDownIcon
                      {...props}
                      sx={{ color: "#16A0D1", mr: 1 }}
                    />
                  ),
                  renderValue: (selected) => {
                    if (!selected) {
                      return (
                        <span style={{ color: "#9e9e9e" }}>Chọn dịch vụ</span>
                      );
                    }
                    return selected;
                  },
                }}
              >
                <MenuItem disabled value="">
                  <em>Chọn dịch vụ</em>
                </MenuItem>
                {SERVICES.map((item) => (
                  <MenuItem key={item} value={item}>
                    {item}
                  </MenuItem>
                ))}
              </TextField>
            </Box>

            {/* 3. Chọn ngày đặt hẹn */}
            <Box>
              <Typography
                sx={{ fontWeight: 700, fontSize: "14px", color: "#333", mb: 1 }}
              >
                Chọn ngày đặt hẹn <span style={{ color: "#e53935" }}>*</span>
              </Typography>
              <TextField
                fullWidth
                type="date"
                value={appointmentDate}
                onChange={(e) => setAppointmentDate(e.target.value)}
                inputProps={{
                  min: getMinAppointmentDate(),
                }}
                sx={{
                  ...pillInputSx,
                  "& input": {
                    color: appointmentDate ? "#2b2f38" : "#9e9e9e",
                  },
                  "& input::-webkit-calendar-picker-indicator": {
                    cursor: "pointer",
                    filter:
                      "invert(36%) sepia(93%) saturate(1352%) hue-rotate(124deg) brightness(92%) contrast(101%)",
                  },
                }}
              />
            </Box>

            {/* 4. Mô tả lý do khám / Triệu chứng */}
            <Box>
              <Typography
                sx={{ fontWeight: 700, fontSize: "14px", color: "#333", mb: 1 }}
              >
                Mô tả lý do khám/ Triệu chứng
              </Typography>
              <TextField
                fullWidth
                placeholder="Mô tả"
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
                sx={pillInputSx}
              />
            </Box>

            {/* Nút xác nhận bo tròn */}
            <Box sx={{ display: "flex", justifyContent: "center", pt: 1.5 }}>
              <Button
                type="submit"
                disabled={loading}
                variant="contained"
                sx={{
                  backgroundColor: "#16A0D1",
                  "&:hover": { backgroundColor: "#4fbde6" },
                  borderRadius: "10px",
                  width: "260px",
                  height: "46px",
                  fontSize: "15px",
                  fontWeight: 700,
                  textTransform: "none",
                  boxShadow: "none",
                }}
              >
                {loading ? "Đang xử lý..." : "Đăng ký khám"}
              </Button>
            </Box>
          </Stack>
        </Box>
      </Box>
    </Dialog>
  );
}

export default RegisterModal;