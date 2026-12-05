import React, { useEffect, useState } from "react";
import {
  Box,
  Container,
  Typography,
} from "@mui/material";

import WorkspacePremiumOutlinedIcon from "@mui/icons-material/WorkspacePremiumOutlined";
import MedicalServicesOutlinedIcon from "@mui/icons-material/MedicalServicesOutlined";
import LocalHospitalOutlinedIcon from "@mui/icons-material/LocalHospitalOutlined";

import { getAllHomeStatistics } from "../../../services/common/StatisticsServices";

/* Hiệu ứng chạy số */
function AnimatedNumber({ value, color }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const target = Math.max(0, Number(value) || 0);

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (target === 0 || reduceMotion) {
      setCount(target);
      return;
    }

    let animationId;
    let startTime = null;

    const duration = 1500;

    const animate = (timestamp) => {
      if (startTime === null) {
        startTime = timestamp;
      }

      const progress = Math.min(
        (timestamp - startTime) / duration,
        1
      );

      const easeOut = 1 - Math.pow(1 - progress, 3);

      setCount(Math.floor(target * easeOut));

      if (progress < 1) {
        animationId = requestAnimationFrame(animate);
      }
    };

    setCount(0);

    animationId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animationId);
    };
  }, [value]);

  return (
    <Typography
      sx={{
        color: color,
        fontSize: { xs: 44, sm: 50, md: 60 },
        fontWeight: 800,
        lineHeight: 1.2,
        letterSpacing: "-2px",
        fontVariantNumeric: "tabular-nums",
      }}
    >
      {count.toLocaleString("vi-VN")}
    </Typography>
  );
}

function TimeWorking() {
  const [statistics, setStatistics] = useState({});
  const [loading, setLoading] = useState(true);

  /* Lấy dữ liệu thống kê từ Backend */
  useEffect(() => {
    let active = true;

    const getHomeStatistics = async () => {
      try {
        const response = await getAllHomeStatistics();

        if (active && response.success) {
          setStatistics(response.data?.data || {});
        }
      } catch (error) {
        console.error(
          "Lỗi lấy dữ liệu thống kê:",
          error
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    getHomeStatistics();

    return () => {
      active = false;
    };
  }, []);

  /* Danh sách thống kê */
  const items = [
    {
      icon: WorkspacePremiumOutlinedIcon,
      value: 10,
      title: "Năm kinh nghiệm",
      description: "Tận tâm chăm sóc sức khỏe",
      color: "#179ecf",
      background: "#e8f5ff",
    },
    {
      icon: MedicalServicesOutlinedIcon,
      value: statistics?.totalDoctors,
      title: "Bác sĩ chuyên môn",
      description: "Đội ngũ y tế chuyên nghiệp",
      color: "#16a89b",
      background: "#e4f7f2",
    },
    {
      icon: LocalHospitalOutlinedIcon,
      value: statistics?.totalDepartments,
      title: "Chuyên khoa",
      description: "Chăm sóc sức khỏe toàn diện",
      color: "#0974f1",
      background: "#e8f0ff",
    },
  ];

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
            180deg,
            #f5fafd 0%,
            transparent 25%
          ),
          linear-gradient(
            120deg,
            #e8f4ff 0%,
            #edf9fc 50%,
            #d9f8ed 100%
          )
        `,

        py: { xs: 6, md: 8 },

        "@media (prefers-reduced-motion: reduce)": {
          "& *": {
            transition: "none !important",
          },
        },
      }}
    >
      {/* Hình tròn trang trí */}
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
            width: 400,
            height: 400,
            borderRadius: "50%",
            backgroundColor: "rgba(23,158,207,0.06)",
            top: -220,
            right: -100,
          }}
        />

        <Box
          sx={{
            position: "absolute",
            width: 350,
            height: 350,
            borderRadius: "50%",
            backgroundColor: "rgba(22,184,166,0.07)",
            bottom: -200,
            left: -100,
          }}
        />
      </Box>

      <Container maxWidth="lg">

        {/* Tiêu đề khu vực thống kê */}
        <Box
          sx={{
            textAlign: "center",
            mb: 5,
          }}
        >
          <Typography
            sx={{
              color: "#179ecf",
              fontSize: 13,
              fontWeight: 700,
              letterSpacing: "2px",
              mb: 1.5,
            }}
          >
            HOSPITAL MEDICAL SMART
          </Typography>

          <Typography
            component="h2"
            sx={{
              color: "#123c5a",
              fontSize: { xs: 28, sm: 32, md: 38 },
              fontWeight: 800,
              lineHeight: 1.3,
              mb: 2,
            }}
          >
            Năng lực và kinh nghiệm
          </Typography>

          <Typography
            sx={{
              color: "#64748b",
              fontSize: 16,
              lineHeight: 1.8,
              maxWidth: 650,
              mx: "auto",
            }}
          >
            Không ngừng nâng cao chất lượng dịch vụ,
            ứng dụng công nghệ hiện đại và đồng hành
            cùng sức khỏe của mỗi bệnh nhân.
          </Typography>

          <Box
            sx={{
              width: 65,
              height: 4,
              borderRadius: "10px",
              background:
                "linear-gradient(90deg, #179ecf, #16b8a6)",
              mx: "auto",
              mt: 3,
            }}
          />
        </Box>

        {/* Danh sách thống kê */}
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              md: "repeat(3, minmax(0, 1fr))",
            },
            gap: 3,
            alignItems: "stretch",
          }}
        >
          {items.map((item) => {
            const Icon = item.icon;

            const hasValue =
              item.value !== undefined &&
              item.value !== null &&
              item.value !== "" &&
              Number.isFinite(Number(item.value)) &&
              Number(item.value) >= 0;

            return (
              <Box
                key={item.title}
                sx={{
                  position: "relative",
                  overflow: "hidden",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  textAlign: "center",
                  minWidth: 0,
                  backgroundColor: "#ffffff",
                  border: "1px solid #e0ebf2",
                  borderRadius: "20px",
                  p: { xs: 3, md: 4 },
                  boxSizing: "border-box",
                  boxShadow:
                    "0 8px 30px rgba(18,60,90,0.06)",
                  transition: "all 0.3s ease",

                  "&:hover": {
                    borderColor: item.color,
                    boxShadow:
                      "0 15px 40px rgba(18,60,90,0.12)",
                  },
                }}
              >
                {/* Đường màu phía trên */}
                <Box
                  sx={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    height: 4,
                    backgroundColor: item.color,
                  }}
                />

                {/* Icon thống kê */}
                <Box
                  sx={{
                    width: 75,
                    height: 75,
                    borderRadius: "20px",
                    backgroundColor: item.background,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    mb: 3,
                  }}
                >
                  <Icon
                    sx={{
                      color: item.color,
                      fontSize: 38,
                    }}
                  />
                </Box>

                {/* Số liệu thống kê */}
                {hasValue ? (
                  <AnimatedNumber
                    value={Number(item.value)}
                    color={item.color}
                  />
                ) : (
                  <Typography
                    sx={{
                      color: item.color,
                      fontSize: { xs: 44, md: 60 },
                      fontWeight: 800,
                      lineHeight: 1.2,
                    }}
                  >
                    {loading ? "..." : "—"}
                  </Typography>
                )}

                {/* Tên thống kê */}
                <Typography
                  component="h3"
                  sx={{
                    color: "#123c5a",
                    fontSize: 21,
                    fontWeight: 700,
                    mt: 2,
                    mb: 1,
                  }}
                >
                  {item.title}
                </Typography>

                {/* Mô tả */}
                <Typography
                  sx={{
                    color: "#64748b",
                    fontSize: 14,
                    lineHeight: 1.8,
                    flexGrow: 1,
                  }}
                >
                  {item.description}
                </Typography>

                {/* Đường màu trang trí */}
                <Box
                  sx={{
                    width: 45,
                    height: 4,
                    backgroundColor: item.color,
                    borderRadius: "10px",
                    mt: 3,
                  }}
                />
              </Box>
            );
          })}
        </Box>
      </Container>
    </Box>
  );
}

export default TimeWorking;