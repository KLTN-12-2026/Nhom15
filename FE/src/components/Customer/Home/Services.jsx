import React from "react";
import {
  Box,
  Container,
  Typography,
  Button,
} from "@mui/material";

import { Link } from "react-router-dom";

import LocalHospitalOutlinedIcon from "@mui/icons-material/LocalHospitalOutlined";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import SupportAgentOutlinedIcon from "@mui/icons-material/SupportAgentOutlined";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import PhoneOutlinedIcon from "@mui/icons-material/PhoneOutlined";

const services = [
  {
    icon: LocalHospitalOutlinedIcon,
    title: "Dịch vụ khẩn cấp",
    description:
      "Hỗ trợ tiếp cận dịch vụ y tế khi bạn cần được chăm sóc trong các trường hợp khẩn cấp.",
    action: "Cấp cứu: 115",
    color: "#e45b65",
    background: "#fff0f1",
    href: "tel:115",
  },
  {
    icon: CalendarMonthOutlinedIcon,
    title: "Đặt khám trực tuyến",
    description:
      "Chủ động lựa chọn bác sĩ, chuyên khoa và thời gian khám phù hợp. Tiết kiệm thời gian và công sức.",
    action: "Đặt khám ngay",
    color: "#179ecf",
    background: "#e8f5ff",
    path: "/choose-patient-profiles",
  },
  {
    icon: SupportAgentOutlinedIcon,
    title: "Hỗ trợ khách hàng",
    description:
      "Tư vấn, giải đáp thắc mắc và hỗ trợ bệnh nhân trong quá trình sử dụng các dịch vụ của Hospital Medical Smart.",
    action: "Liên hệ hỗ trợ",
    color: "#16a89b",
    background: "#e4f7f2",
    path: "/support",
  },
];

function Services() {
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
        backgroundColor: "#f5fafd",
        py: { xs: 6, md: 8 },

        "@media (prefers-reduced-motion: reduce)": {
          "& *": {
            transition: "none !important",
          },
        },
      }}
    >
      <Container maxWidth="lg">

        {/* Tiêu đề khu vực dịch vụ */}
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
            DỊCH VỤ Y TẾ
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
            Đồng hành cùng sức khỏe của bạn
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
            Trải nghiệm dịch vụ chăm sóc sức khỏe tiện lợi,
            hiện đại cùng Hospital Medical Smart.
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

        {/* Danh sách dịch vụ */}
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
          {services.map((service) => {
            const Icon = service.icon;

            return (
              <Box
                key={service.title}
                sx={{
                  position: "relative",
                  overflow: "hidden",
                  display: "flex",
                  flexDirection: "column",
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
                    borderColor: service.color,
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
                    backgroundColor: service.color,
                  }}
                />

                {/* Icon dịch vụ */}
                <Box
                  sx={{
                    width: 65,
                    height: 65,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: "17px",
                    backgroundColor: service.background,
                    mb: 3,
                  }}
                >
                  <Icon
                    sx={{
                      color: service.color,
                      fontSize: 34,
                    }}
                  />
                </Box>

                {/* Tên dịch vụ */}
                <Typography
                  component="h3"
                  sx={{
                    color: "#123c5a",
                    fontSize: 21,
                    fontWeight: 700,
                    mb: 1.5,
                  }}
                >
                  {service.title}
                </Typography>

                {/* Mô tả dịch vụ */}
                <Typography
                  sx={{
                    color: "#64748b",
                    fontSize: 15,
                    lineHeight: 1.9,
                    mb: 3,
                    flexGrow: 1,
                  }}
                >
                  {service.description}
                </Typography>

                {/* Nút chức năng */}
                <Box
                  sx={{
                    borderTop: "1px solid #e8eef3",
                    pt: 2,
                    mt: "auto",
                  }}
                >
                  <Button
                    component={service.href ? "a" : Link}
                    {...(
                      service.href
                        ? { href: service.href }
                        : { to: service.path }
                    )}
                    endIcon={
                      service.href ? (
                        <PhoneOutlinedIcon />
                      ) : (
                        <ArrowForwardIcon />
                      )
                    }
                    sx={{
                      width: "100%",
                      justifyContent: "space-between",
                      color: service.color,
                      fontSize: 15,
                      fontWeight: 700,
                      textTransform: "none",
                      px: 0,

                      "&:hover": {
                        backgroundColor: "transparent",
                        opacity: 0.8,
                      },
                    }}
                  >
                    {service.action}
                  </Button>
                </Box>
              </Box>
            );
          })}
        </Box>
      </Container>
    </Box>
  );
}

export default Services;