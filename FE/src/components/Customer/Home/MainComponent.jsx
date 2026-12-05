import React from "react";
import {
  Box,
  Button,
  Typography,
  Container,
  Stack,
} from "@mui/material";

import { Link } from "react-router-dom";

import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import HealthAndSafetyOutlinedIcon from "@mui/icons-material/HealthAndSafetyOutlined";
import PsychologyOutlinedIcon from "@mui/icons-material/PsychologyOutlined";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";

function MainComponent() {
  return (
    <Box
      component="section"
      sx={{
        position: "relative",
        display: "block",
        width: "100%",
        height: "auto",
        maxHeight: "none",
        flexShrink: 0,
        boxSizing: "border-box",
        isolation: "isolate",

        background: `
          linear-gradient(
            0deg,
            #f5fafd 0%,
            transparent 20%
          ),
          linear-gradient(
            120deg,
            #e8f4ff 0%,
            #edf9fc 50%,
            #d9f8ed 100%
          )
        `,

        py: { xs: 6, sm: 8, md: 10 },

        "@keyframes heroFadeUp": {
          from: {
            opacity: 0,
            transform: "translateY(20px)",
          },
          to: {
            opacity: 1,
            transform: "translateY(0)",
          },
        },

        "@keyframes heroFloating": {
          "0%, 100%": {
            transform: "translateY(0)",
          },
          "50%": {
            transform: "translateY(-8px)",
          },
        },

        "@media (prefers-reduced-motion: reduce)": {
          "& *": {
            animation: "none !important",
            transition: "none !important",
          },
        },
      }}
    >
      {/* Lớp trang trí nền */}
      <Box
        aria-hidden="true"
        sx={{
          position: "absolute",
          inset: 0,
          overflow: "hidden",
          pointerEvents: "none",
          zIndex: -1,
        }}
      >
        <Box
          sx={{
            position: "absolute",
            width: 500,
            height: 500,
            borderRadius: "50%",
            backgroundColor: "rgba(23,158,207,0.06)",
            top: -280,
            right: -100,
          }}
        />

        <Box
          sx={{
            position: "absolute",
            width: 400,
            height: 400,
            borderRadius: "50%",
            backgroundColor: "rgba(22,184,166,0.07)",
            bottom: -280,
            left: -150,
          }}
        />
      </Box>

      <Container maxWidth="lg">
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              md: "minmax(0, 1fr) minmax(0, 1fr)",
            },
            alignItems: "center",
            gap: { xs: 5, md: 7 },
          }}
        >
          {/* ============================== */}
          {/* NỘI DUNG BÊN TRÁI */}
          {/* ============================== */}

          <Box
            sx={{
              minWidth: 0,
              textAlign: { xs: "center", md: "left" },
              animation: "heroFadeUp 0.8s ease-out",
            }}
          >
            {/* Nhãn giới thiệu */}
            <Box
              sx={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 1,
                px: 2,
                py: 1.2,
                mb: 3,
                borderRadius: "30px",
                backgroundColor: "rgba(23,158,207,0.09)",
                border: "1px solid rgba(23,158,207,0.15)",
              }}
            >
              <FavoriteBorderIcon
                sx={{
                  color: "#179ecf",
                  fontSize: 20,
                }}
              />

              <Typography
                sx={{
                  color: "#1285b0",
                  fontSize: 12,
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
                fontSize: {
                  xs: 34,
                  sm: 44,
                  md: 48,
                  lg: 52,
                },
                fontWeight: 800,
                color: "#123c5a",
                lineHeight: 1.25,
                letterSpacing: "-1.5px",
                mb: 3,
              }}
            >
              Sức khỏe của bạn,

              <Box
                component="span"
                sx={{
                  display: "block",
                  background:
                    "linear-gradient(90deg, #167ce9, #16b8a6)",
                  backgroundClip: "text",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                }}
              >
                Ưu tiên của chúng tôi.
              </Box>
            </Typography>

            {/* Nội dung giới thiệu */}
            <Typography
              sx={{
                color: "#526b7d",
                fontSize: { xs: 16, md: 18 },
                lineHeight: 1.9,
                maxWidth: 550,
                mx: { xs: "auto", md: 0 },
                mb: 4,
              }}
            >
              Hospital Medical Smart mang đến trải nghiệm
              chăm sóc sức khỏe hiện đại, kết nối bệnh nhân
              với bác sĩ, hỗ trợ đặt lịch khám trực tuyến
              và ứng dụng trí tuệ nhân tạo trong y tế.
            </Typography>

            {/* Các nút chức năng */}
            <Box
              sx={{
                display: "flex",
                flexDirection: { xs: "column", sm: "row" },
                flexWrap: "wrap",
                gap: 2,
                justifyContent: {
                  xs: "center",
                  md: "flex-start",
                },
              }}
            >
              <Button
                component={Link}
                to="/choose-patient-profiles"
                variant="contained"
                startIcon={<CalendarMonthOutlinedIcon />}
                endIcon={<ArrowForwardIcon />}
                sx={{
                  background:
                    "linear-gradient(135deg, #179ecf, #0974f1)",
                  color: "#ffffff",
                  px: 3,
                  py: 1.8,
                  borderRadius: "10px",
                  fontSize: 15,
                  fontWeight: 700,
                  textTransform: "none",
                  boxShadow:
                    "0 8px 24px rgba(23,158,207,0.25)",
                  transition: "all 0.3s ease",

                  "&:hover": {
                    background:
                      "linear-gradient(135deg, #1285b0, #0862ce)",
                    transform: "translateY(-3px)",
                  },
                }}
              >
                Đặt lịch khám ngay
              </Button>

              <Button
                component={Link}
                to="/introduce"
                variant="outlined"
                sx={{
                  color: "#1285b0",
                  borderColor: "#179ecf",
                  px: 3,
                  py: 1.8,
                  borderRadius: "10px",
                  fontSize: 15,
                  fontWeight: 700,
                  textTransform: "none",
                  backgroundColor: "rgba(255,255,255,0.5)",
                  transition: "all 0.3s ease",

                  "&:hover": {
                    borderColor: "#179ecf",
                    backgroundColor: "#ffffff",
                    transform: "translateY(-3px)",
                  },
                }}
              >
                Tìm hiểu về chúng tôi
              </Button>
            </Box>

            {/* Giá trị thương hiệu */}
            <Box
              sx={{
                display: "flex",
                flexWrap: "wrap",
                gap: 2.5,
                mt: 4,
                justifyContent: {
                  xs: "center",
                  md: "flex-start",
                },
              }}
            >
              {["Tận tâm", "An toàn", "Hiện đại"].map(
                (item) => (
                  <Stack
                    key={item}
                    direction="row"
                    alignItems="center"
                    spacing={0.7}
                  >
                    <CheckCircleOutlineIcon
                      sx={{
                        color: "#16a89b",
                        fontSize: 20,
                      }}
                    />

                    <Typography
                      sx={{
                        color: "#526b7d",
                        fontSize: 14,
                        fontWeight: 500,
                      }}
                    >
                      {item}
                    </Typography>
                  </Stack>
                )
              )}
            </Box>
          </Box>

          {/* ============================== */}
          {/* HÌNH ẢNH BÊN PHẢI */}
          {/* ============================== */}

          <Box
            sx={{
              position: "relative",
              width: "100%",
              maxWidth: 520,
              mx: "auto",
              animation: "heroFadeUp 1s ease-out",
            }}
          >
            {/* Hình ảnh bác sĩ */}
            <Box
              sx={{
                width: "100%",
                aspectRatio: {
                  xs: "1 / 1",
                  md: "1.13 / 1",
                },
                borderRadius: "30px",
                overflow: "hidden",
                border: "7px solid rgba(255,255,255,0.9)",
                boxShadow:
                  "0 20px 60px rgba(18,60,90,0.15)",
                backgroundColor: "#dceef4",
                boxSizing: "border-box",
              }}
            >
              <Box
                component="img"
                src="https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=1000&q=85"
                alt="Hình ảnh minh họa bác sĩ"
                sx={{
                  display: "block",
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  objectPosition: "center",
                }}
              />
            </Box>

            {/* Hai thẻ nổi trên hình ảnh */}
            {[
              {
                icon: HealthAndSafetyOutlinedIcon,
                title: "Chăm sóc sức khỏe",
                description: "Tận tâm vì bệnh nhân",
                color: "#16a89b",
                background: "#e4f7f2",
                position: {
                  top: 25,
                  left: { xs: 8, md: -25 },
                },
                delay: "0s",
              },
              {
                icon: PsychologyOutlinedIcon,
                title: "AI hỗ trợ chẩn đoán",
                description: "Công nghệ y tế thông minh",
                color: "#179ecf",
                background: "#e8f4ff",
                position: {
                  bottom: 25,
                  right: { xs: 8, md: -20 },
                },
                delay: "1s",
              },
            ].map((item) => {
              const Icon = item.icon;

              return (
                <Box
                  key={item.title}
                  sx={{
                    position: "absolute",
                    ...item.position,
                    display: "flex",
                    alignItems: "center",
                    gap: 1.5,
                    px: { xs: 1.5, md: 2 },
                    py: 1.5,
                    backgroundColor: "#ffffff",
                    borderRadius: "14px",
                    boxShadow:
                      "0 8px 30px rgba(18,60,90,0.12)",
                    animation:
                      "heroFloating 4s ease-in-out infinite",
                    animationDelay: item.delay,
                  }}
                >
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: 45,
                      height: 45,
                      flexShrink: 0,
                      backgroundColor: item.background,
                      borderRadius: "12px",
                    }}
                  >
                    <Icon
                      sx={{
                        color: item.color,
                        fontSize: 27,
                      }}
                    />
                  </Box>

                  <Box>
                    <Typography
                      sx={{
                        color: "#123c5a",
                        fontWeight: 700,
                        fontSize: 14,
                      }}
                    >
                      {item.title}
                    </Typography>

                    <Typography
                      sx={{
                        color: "#718096",
                        fontSize: 12,
                      }}
                    >
                      {item.description}
                    </Typography>
                  </Box>
                </Box>
              );
            })}
          </Box>
        </Box>

        {/* Lưu ý về AI */}
        <Typography
          sx={{
            color: "#64748b",
            fontSize: 12,
            textAlign: "center",
            mt: 5,
            lineHeight: 1.7,
          }}
        >
          Thông tin do AI cung cấp chỉ mang tính tham khảo,
          không thay thế chẩn đoán của bác sĩ.
        </Typography>
      </Container>
    </Box>
  );
}

export default MainComponent;