import styled from "@emotion/styled";
import { Box } from "@mui/material";
import React from "react";
import { Outlet, useNavigate } from "react-router-dom";

const StyledLogo = styled(Box)(({ theme }) => ({
  position: "absolute",
  top: "24px",
  left: "35px",
  zIndex: 10,
  width: "190px",
  cursor: "pointer",

  transition: "transform 0.3s ease",

  "&:hover": {
    transform: "scale(1.03)",
  },

  [theme.breakpoints.down("md")]: {
    top: "20px",
    left: "20px",
    width: "150px",
  },
}));

function LogoLayout() {
  const navigate = useNavigate();

  return (
    <Box
      sx={{
        position: "relative",
        width: "100%",
        minHeight: "100vh",
      }}
    >
      <StyledLogo
        component="a"
        href="/"
        aria-label="Về trang chủ Hospital Medical Smart"
        onClick={(e) => {
          e.preventDefault();
          navigate("/");
        }}
      >
        <Box
          component="img"
          src="https://res.cloudinary.com/dp44jz9xp/image/upload/v1795604660/biglogo-removebg.png"
          alt="Hospital Medical Smart"
          sx={{
            display: "block",
            width: "100%",
            height: "auto",
            objectFit: "contain",
          }}
        />
      </StyledLogo>

      <Outlet />
    </Box>
  );
}

export default LogoLayout;