import {
  Box,
  Typography,
  Stepper,
  Step,
  StepLabel,
  StepContent,
  Button,
  Paper,
} from "@mui/material";
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";

const steps = [
  {
    label: "Đăng ký hoặc đăng nhập tài khoản",
    description:
      "Truy cập website Hospital Medical Smart và đăng ký tài khoản. Nếu đã có tài khoản, bạn chỉ cần đăng nhập để sử dụng các dịch vụ.",
  },
  {
    label: "Tạo hoặc chọn hồ sơ bệnh nhân",
    description:
      "Nhập đầy đủ thông tin cá nhân của người cần khám bệnh. Nếu đã có hồ sơ bệnh nhân, bạn có thể lựa chọn hồ sơ có sẵn.",
  },
  {
    label: "Lựa chọn bác sĩ",
    description:
      "Tìm kiếm và lựa chọn bác sĩ có chuyên khoa phù hợp với tình trạng sức khỏe và nhu cầu khám bệnh của bạn.",
  },
  {
    label: "Lựa chọn ngày và giờ khám",
    description:
      "Kiểm tra lịch làm việc của bác sĩ và lựa chọn ngày, khung giờ khám phù hợp với thời gian của bạn.",
  },
  {
    label: "Xác nhận thông tin đặt lịch",
    description:
      "Kiểm tra lại thông tin bệnh nhân, bác sĩ, ngày giờ khám và các thông tin liên quan trước khi xác nhận đặt lịch.",
  },
  {
    label: "Thanh toán viện phí",
    description:
      "Thực hiện thanh toán viện phí theo phương thức được hỗ trợ trên hệ thống và kiểm tra kết quả thanh toán.",
  },
  {
    label: "Đến bệnh viện khám bệnh",
    description:
      "Đến bệnh viện theo đúng ngày giờ đã đăng ký. Mang theo giấy tờ cá nhân và các hồ sơ y tế cần thiết để được hỗ trợ khám bệnh.",
  },
];

function ProcessPage() {
  const [activeStep, setActiveStep] = useState(0);
  const navigate = useNavigate();

  const handleNext = () => {
    setActiveStep((prev) => prev + 1);
  };

  const handleBack = () => {
    setActiveStep((prev) => prev - 1);
  };

  const handleReset = () => {
    setActiveStep(0);
  };

  return (
    <Box>
      {/* Banner */}
      <Box
        sx={{
          backgroundImage:
            "url(https://res.cloudinary.com/dsmvlvfy5/image/upload/v1703400921/blur-04.4f6865d2_tvrj9b.jpg)",
          backgroundRepeat: "no-repeat",
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundAttachment: "fixed",
          paddingTop: "60px",
          paddingBottom: "100px",
          textAlign: "center",
        }}
      >
        <Typography
          variant="h1"
          sx={{
            color: "#fff",
            fontSize: "2.6rem",
            fontWeight: 550,
          }}
        >
          QUY TRÌNH KHÁM BỆNH
        </Typography>

        <Typography
          sx={{
            color: "#fff",
            marginTop: "15px",
          }}
        >
          Hướng dẫn đăng ký và đặt lịch khám trực tuyến
        </Typography>
      </Box>

      {/* Nội dung */}
      <Box
        sx={{
          position: "relative",
          backgroundColor: "#fff",
          margin: "-50px auto 120px",
          borderRadius: "5px",
          maxWidth: "1140px",
          width: "95%",
          border: "1px solid #ebebeb",
          padding: { xs: "20px", md: "40px" },
        }}
      >
        <Typography
          variant="h4"
          sx={{
            color: "#0b5394",
            fontWeight: 600,
            marginBottom: "20px",
            textAlign: "center",
          }}
        >
          Quy trình đặt lịch khám trực tuyến
        </Typography>

        <Typography
          sx={{
            textAlign: "justify",
            lineHeight: 1.8,
            marginBottom: "30px",
          }}
        >
          Hospital Medical Smart cung cấp dịch vụ đăng ký
          và đặt lịch khám bệnh trực tuyến, giúp bệnh nhân
          tiết kiệm thời gian và chủ động trong việc chăm
          sóc sức khỏe. Để đặt lịch khám, bạn có thể thực
          hiện theo các bước dưới đây.
        </Typography>

        {/* Danh sách các bước */}
        <Stepper
          activeStep={activeStep}
          orientation="vertical"
          sx={{
            "& .MuiStepIcon-root.Mui-active": {
              color: "#179ecf",
            },
            "& .MuiStepIcon-root.Mui-completed": {
              color: "#179ecf",
            },
          }}
        >
          {steps.map((step, index) => (
            <Step key={step.label}>
              <StepLabel
                onClick={() => setActiveStep(index)}
                sx={{
                  cursor: "pointer",
                  "& .MuiStepLabel-label": {
                    fontSize: "17px",
                    fontWeight: 600,
                    color: "#0b5394",
                  },
                }}
              >
                {step.label}
              </StepLabel>

              <StepContent>
                <Typography
                  sx={{
                    lineHeight: 1.8,
                    textAlign: "justify",
                    marginBottom: "15px",
                  }}
                >
                  {step.description}
                </Typography>

                <Box sx={{ marginBottom: 2 }}>
                  <Button
                    variant="contained"
                    onClick={handleNext}
                    sx={{
                      backgroundColor: "#179ecf",
                      marginRight: 1,
                      "&:hover": {
                        backgroundColor: "#1285b0",
                      },
                    }}
                  >
                    {index === steps.length - 1
                      ? "Hoàn thành"
                      : "Tiếp theo"}
                  </Button>

                  <Button
                    disabled={index === 0}
                    onClick={handleBack}
                  >
                    Quay lại
                  </Button>
                </Box>
              </StepContent>
            </Step>
          ))}
        </Stepper>

        {/* Hoàn thành hướng dẫn */}
        {activeStep === steps.length && (
          <Paper
            square
            elevation={0}
            sx={{
              padding: 3,
              backgroundColor: "#f0f9ff",
              marginTop: 3,
            }}
          >
            <Typography
              sx={{
                color: "#0b5394",
                fontWeight: 600,
                marginBottom: 2,
              }}
            >
              Bạn đã xem hoàn tất quy trình đặt lịch khám!
            </Typography>

            <Button onClick={handleReset}>
              Xem lại quy trình
            </Button>
          </Paper>
        )}

        {/* Giới thiệu AI */}
        <Box
          sx={{
            backgroundColor: "#eef8ff",
            borderLeft: "4px solid #179ecf",
            padding: "20px",
            marginTop: "40px",
            borderRadius: "5px",
          }}
        >
          <Typography
            variant="h6"
            sx={{
              color: "#0b5394",
              fontWeight: 600,
              marginBottom: "10px",
            }}
          >
            AI hỗ trợ chẩn đoán bệnh
          </Typography>

          <Typography
            sx={{
              lineHeight: 1.8,
              textAlign: "justify",
            }}
          >
            Khi tính năng AI được triển khai, người dùng
            có thể nhập các triệu chứng đang gặp phải để
            được hỗ trợ phân tích tình trạng sức khỏe,
            tham khảo các bệnh lý có khả năng liên quan
            và lựa chọn chuyên khoa phù hợp.
            Kết quả AI chỉ mang tính tham khảo,
            không thay thế chẩn đoán của bác sĩ.
          </Typography>
        </Box>

        {/* Nút điều hướng */}
        <Box
          sx={{
            display: "flex",
            justifyContent: "center",
            flexWrap: "wrap",
            gap: 2,
            marginTop: "40px",
          }}
        >
          <Button
            variant="contained"
            onClick={() =>
              navigate("/choose-patient-profiles")
            }
            sx={{
              backgroundColor: "#179ecf",
              padding: "12px 30px",
              fontWeight: 600,
              "&:hover": {
                backgroundColor: "#1285b0",
              },
            }}
          >
            Đặt lịch khám ngay
          </Button>

          <Button
            variant="outlined"
            onClick={() => navigate("/support")}
            sx={{
              padding: "12px 30px",
              fontWeight: 600,
            }}
          >
            Liên hệ hỗ trợ
          </Button>
        </Box>
      </Box>
    </Box>
  );
}

export default ProcessPage;