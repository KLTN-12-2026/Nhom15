// import styled from "@emotion/styled";
// import { Box, CardMedia, Paper, Stack } from "@mui/material";
// import React, { useEffect } from "react";
// import InputPhoneNumber from "../../components/Auth/InputPhoneNumber";
// import Page from "../../components/General/Page";
// import InputPassword from "../../components/Auth/InputPassword";
// import InputOTP from "../../components/Auth/InputOTP";
// import Register from "../../components/Auth/Register";
// import { useNavigate } from "react-router-dom";
// import { useAuth } from "../../auth/AuthProvider";

// const urlImage =
//   "https://res.cloudinary.com/dsmvlvfy5/image/upload/v1701430503/THEDUCK__1_-removebg-preview_iag4sd.png";

// const urlBackground =
//   "https://id-v121.medpro.com.vn/static/media/cover-14.cdc08a1d.jpg";

// const RootPageLogin = styled(Page)(({ theme }) => ({
//   display: "flex",
//   height: "100vh",
//   width: "100%",
//   alignItems: "center",
//   justifyContent: "center",
// }));

// const Left = styled(Box)(({ theme }) => ({
//   flex: 6,
//   height: "100%",
//   flexDirection: "column",
//   justifyContent: "flex-start",
//   alignItems: "center",
//   backgroundImage: `url(${urlBackground})`,
//   backgroundSize: "cover",
//   backgroundRepeat: "no-repeat",
//   backgroundPosition: "center",
//   [theme.breakpoints.down("sm")]: {
//     display: "none",
//   },

//   [theme.breakpoints.down("md")]: {
//     display: "none",
//   },
// }));

// const Right = styled(Paper)(({ theme }) => ({
//   flex: 4,
//   height: "100%",
//   width: "100%",
//   display: "flex",
//   flexDirection: "column",
//   justifyContent: "center",
//   alignItems: "center",
//   paddingLeft: theme.spacing(2),
//   paddingRight: theme.spacing(2),
//   backgroundColor: "#fbfafc",
//   overflow: "auto",
// }));

// function LoginPage(props) {
//   const [emailOrPhoneNumber, setEmailOrPhoneNumber] = React.useState("");
//   const [loginType, setLoginType] = React.useState("password");
//   const [step, setStep] = React.useState(1);
//   const { token, fullName } = useAuth();
//   const navigate = useNavigate();

//   useEffect(() => {
//     if (token && fullName) {
//       setTimeout(() => {
//         window.location.href = "/";
//       }, 200);
//     }
//   }, [token, navigate, fullName]);
//   return (
//     <RootPageLogin title="Đăng nhập">
//       <Left>
//         <Box
//           sx={{
//             bgcolor: "white",
//             width: "50px",
//             height: "100%",
//             display: "flex",
//             justifyContent: "flex-start",
//             marginLeft: "auto",
//             clipPath: "polygon(100% 0, 100% 0%, 100% 100%, 0% 100%)",
//             border: "none",
//             backgroundColor: "#fbfafc",
//           }}
//         />
//       </Left>
//       <Right>
//         <Stack
//           direction={"column"}
//           spacing={2}
//           sx={{
//             paddingX: "auto",
//             width: "100%",
//             height: "100%",
//             alignItems: "center",
//             paddingTop: "80px",
//           }}
//         >
//           <CardMedia
//             component={"img"}
//             image={urlImage}
//             sx={{
//               width: "220px",
//               height: "220px",
//               objectFit: "cover",
//               objectPosition: "center",
//               marginTop: "20px",
//             }}
//           />
//           {step === 1 && (
//             <InputPhoneNumber
//               phone={emailOrPhoneNumber}
//               setPhone={setEmailOrPhoneNumber}
//               setStep={() => setStep(2)}
//               setLoginType={setLoginType}
//             />
//           )}

//           {step === 2 && loginType === "password" && (
//             <InputPassword
//               phone={emailOrPhoneNumber}
//               setLoginType={() => setLoginType("otp")}
//             />
//           )}

//           {step === 2 && loginType === "otp" && (
//             <InputOTP phone={emailOrPhoneNumber} />
//           )}

//           {step === 2 && loginType === "register" && (
//             <Register phone={emailOrPhoneNumber} />
//           )}
//         </Stack>
//       </Right>
//     </RootPageLogin>
//   );
// }

// export default LoginPage;


import styled from "@emotion/styled";
import {
  Box,
  Button,
  CardMedia,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import React from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/AuthProvider";
import InputOTP from "../../components/Auth/InputOTP";
import InputPassword from "../../components/Auth/InputPassword";
import InputPhoneNumber from "../../components/Auth/InputPhoneNumber";
import Register from "../../components/Auth/Register";
import Page from "../../components/General/Page";

const urlImage =
  "https://res.cloudinary.com/dsmvlvfy5/image/upload/v1701430503/THEDUCK__1_-removebg-preview_iag4sd.png";

const urlBackground =
  "https://id-v121.medpro.com.vn/static/media/cover-14.cdc08a1d.jpg";

const TEST_ACCOUNTS = [
  {
    label: "User",
    email: "user@test.com",
    token: "mock-token-user",
    fullName: "Bệnh Nhân Test",
    role: "User",
    nurseType: null,
    redirectTo: "/user",
  },
  {
    label: "Doctor",
    email: "doctor@test.com",
    token: "mock-token-doctor",
    fullName: "BS. Nguyễn Văn Test",
    role: "Doctor",
    nurseType: null,
    redirectTo: "/doctor/doctor-bookings",
  },
  {
    label: "HeadDoctor",
    email: "headdoctor@test.com",
    token: "mock-token-head-doctor",
    fullName: "Trưởng Khoa BS Test",
    role: "HeadDoctor",
    nurseType: null,
    redirectTo: "/doctor/doctor-schedules/schedule-management",
  },
  {
    label: "LabTech",
    email: "lab@test.com",
    token: "mock-token-lab",
    fullName: "KTV Xét Nghiệm Test",
    role: "LaboratoryTechnician",
    nurseType: null,
    redirectTo: "/doctor/doctor-bookings",
  },
  {
    label: "Nurse",
    email: "nurse@test.com",
    token: "mock-token-nurse",
    fullName: "ĐD. Trần Thị Test",
    role: "Nurse",
    nurseType: "Nurse",
    redirectTo: "/nurse-room",
  },
  {
    label: "HeadNurse",
    email: "headnurse@test.com",
    token: "mock-token-head-nurse",
    fullName: "Điều Dưỡng Trưởng Test",
    role: "HeadNurse",
    nurseType: "HeadNurse",
    redirectTo: "/nurse-schedule/head-nurse/schedule-management",
  },
  {
    label: "Cashier",
    email: "cashier@test.com",
    token: "mock-token-cashier",
    fullName: "Thu Ngân Test",
    role: "Cashier",
    nurseType: null,
    redirectTo: "/cashier",
  },
  {
    label: "SupportAgent",
    email: "support@test.com",
    token: "mock-token-support",
    fullName: "Hỗ Trợ Viên Test",
    role: "SupportAgent",
    nurseType: null,
    redirectTo: "/support-agent",
  },
  {
    label: "Admin",
    email: "admin@test.com",
    token: "mock-token-admin",
    fullName: "Quản Trị Viên Test",
    role: "Admin",
    nurseType: null,
    redirectTo: "/admin",
  },
];

const RootPageLogin = styled(Page)(({ theme }) => ({
  display: "flex",
  height: "100vh",
  width: "100%",
  alignItems: "center",
  justifyContent: "center",
}));

const Left = styled(Box)(({ theme }) => ({
  flex: 6,
  height: "100%",
  flexDirection: "column",
  justifyContent: "flex-start",
  alignItems: "center",
  backgroundImage: `url(${urlBackground})`,
  backgroundSize: "cover",
  backgroundRepeat: "no-repeat",
  backgroundPosition: "center",
  [theme.breakpoints.down("sm")]: {
    display: "none",
  },

  [theme.breakpoints.down("md")]: {
    display: "none",
  },
}));

const Right = styled(Paper)(({ theme }) => ({
  flex: 4,
  height: "100%",
  width: "100%",
  display: "flex",
  flexDirection: "column",
  justifyContent: "center",
  alignItems: "center",
  paddingLeft: theme.spacing(2),
  paddingRight: theme.spacing(2),
  backgroundColor: "#fbfafc",
  overflow: "auto",
}));

function LoginPage(props) {
  const [emailOrPhoneNumber, setEmailOrPhoneNumber] = React.useState("");
  const [loginType, setLoginType] = React.useState("password");
  const [step, setStep] = React.useState(1);
  const { setToken, setFullName, setRole, setNurseType, setAvatar } = useAuth();
  const navigate = useNavigate();

  const loginWithTestAccount = React.useCallback(
    (account) => {
      localStorage.setItem("token", account.token);
      localStorage.setItem("fullName", account.fullName);
      localStorage.setItem("role", account.role);
      if (account.nurseType) {
        localStorage.setItem("nurseType", account.nurseType);
      } else {
        localStorage.removeItem("nurseType");
      }

      setToken(account.token);
      setFullName(account.fullName);
      setRole(account.role);
      setNurseType(account.nurseType || null);
      setAvatar(null);

      navigate(account.redirectTo || "/");
    },
    [navigate, setAvatar, setFullName, setNurseType, setRole, setToken]
  );

  const handlePhoneChange = (value) => {
    setEmailOrPhoneNumber(value);
    const matched = TEST_ACCOUNTS.find(
      (acc) => acc.email.toLowerCase() === (value || "").trim().toLowerCase()
    );
    if (matched) {
      loginWithTestAccount(matched);
    }
  };

  return (
    <RootPageLogin title="Đăng nhập">
      <Left>
        <Box
          sx={{
            bgcolor: "white",
            width: "50px",
            height: "100%",
            display: "flex",
            justifyContent: "flex-start",
            marginLeft: "auto",
            clipPath: "polygon(100% 0, 100% 0%, 100% 100%, 0% 100%)",
            border: "none",
            backgroundColor: "#fbfafc",
          }}
        />
      </Left>
      <Right>
        <Stack
          direction={"column"}
          spacing={2}
          sx={{
            paddingX: "auto",
            width: "100%",
            height: "100%",
            alignItems: "center",
            paddingTop: "40px",
            paddingBottom: "32px",
          }}
        >
          <CardMedia
            component={"img"}
            image={urlImage}
            sx={{
              width: "180px",
              height: "180px",
              objectFit: "cover",
              objectPosition: "center",
              marginTop: "10px",
            }}
          />
          {step === 1 && (
            <InputPhoneNumber
              phone={emailOrPhoneNumber}
              setPhone={handlePhoneChange}
              setStep={() => setStep(2)}
              setLoginType={setLoginType}
            />
          )}

          {step === 2 && loginType === "password" && (
            <InputPassword
              phone={emailOrPhoneNumber}
              setLoginType={() => setLoginType("otp")}
            />
          )}

          {step === 2 && loginType === "otp" && (
            <InputOTP phone={emailOrPhoneNumber} />
          )}

          {step === 2 && loginType === "register" && (
            <Register phone={emailOrPhoneNumber} />
          )}

          <Box
            sx={{
              width: "100%",
              maxWidth: "420px",
              pt: 2,
              borderTop: "1px dashed #d0d7de",
            }}
          >
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ display: "block", mb: 1, fontWeight: 600 }}
            >
              Đăng nhập nhanh tài khoản test (không cần backend):
            </Typography>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {TEST_ACCOUNTS.map((account) => (
                <Button
                  key={account.email}
                  size="small"
                  variant="outlined"
                  onClick={() => loginWithTestAccount(account)}
                >
                  {account.label}
                </Button>
              ))}
            </Stack>
          </Box>
        </Stack>
      </Right>
    </RootPageLogin>
  );
}

export default LoginPage;