import { Box, Grid, Stack, Typography, useMediaQuery } from "@mui/material";
import React from "react";

function Support(props) {
  const isLgUp = useMediaQuery((theme) => theme.breakpoints.up("lg"));
  return (
    <Box
      sx={{
        paddingX: isLgUp ? "160px" : "15px",
        py: isLgUp ? "100px" : "80px",
        backgroundColor: "#fff",
        width: "100%",
      }}
    >
      <Grid container spacing={2}>
        <Grid item xs={12} md={3} sx={{ paddingX: "15px" }}>
          <Box
            className="col-md-4"
            sx={{
              padding: "30px",
              width: "100%",
              height: "100%", // Chiều cao của Box là 100%
              transition: "transform 0.3s ease-out", // Thêm transition để tạo hiệu ứng mượt mà
              ":hover": {
                boxShadow:
                  "rgba(17, 17, 26, 0.1) 0px 4px 16px, rgba(17, 17, 26, 0.05) 0px 8px 32px",
                transform: "scale(1.001) translateY(-4px)", // Di chuyển lên trên 10px
              },
            }}
          >
            <Stack
              direction="column"
              spacing={2}
              sx={{
                alignItems: "center",
              }}
            >
              <img
                height="80px"
                width="80px"
                src="https://res.cloudinary.com/dsmvlvfy5/image/upload/v1702200839/customer-service_1_ithrzl.png"
                alt="icon-hospital"
              />
              <Typography
                variant="body1"
                sx={{
                  fontSize: "18px",
                  fontWeight: "700",
                }}
              >
                Dịch vụ đặt khám
              </Typography>
              <Typography
                variant="body2"
                sx={{
                  fontSize: "16px",
                  fontWeight: "500",
                  marginTop: "8px",
                  textAlign: "justify",
                  ":hover": {
                    color: "#179ecf",
                    cursor: "pointer",
                  },
                }}
              >
                1900 1008
              </Typography>
            </Stack>
          </Box>
        </Grid>
        <Grid item xs={12} md={3} sx={{ paddingX: "15px" }}>
          <Box
            className="col-md-4"
            sx={{
              padding: "30px",
              width: "100%",
              height: "100%", // Chiều cao của Box là 100%
              transition: "transform 0.3s ease-out", // Thêm transition để tạo hiệu ứng mượt mà

              ":hover": {
                boxShadow:
                  "rgba(17, 17, 26, 0.1) 0px 4px 16px, rgba(17, 17, 26, 0.05) 0px 8px 32px",
                transform: "scale(1.001) translateY(-4px)", // Di chuyển lên trên 10px
              },
            }}
          >
            <Stack
              direction="column"
              spacing={2}
              sx={{
                alignItems: "center",
              }}
            >
              <Box
                component="a"
                href="https://www.facebook.com/profile.php?id=61596961150977"
                target="_blank"
                rel="noopener noreferrer"
                sx={{ display: "inline-flex" }}
              >
                <img
                  height="80px"
                  width="80px"
                  src="https://res.cloudinary.com/dsmvlvfy5/image/upload/v1702201304/md_5aff6081b74c8-removebg-preview_yeisxb.png"
                  alt="Hỗ trợ qua Facebook"
                />
              </Box>
              <Typography
                variant="body1"
                sx={{
                  fontSize: "18px",
                  fontWeight: "700",
                }}
              >
                Hỗ trợ qua Facebook
              </Typography>
              <Typography
                component="a"
                href="https://www.facebook.com/profile.php?id=61596961150977"
                target="_blank"
                rel="noopener noreferrer"
                variant="body2"
                sx={{
                  fontSize: "16px",
                  fontWeight: "500",
                  marginTop: "8px",
                  textAlign: "justify",
                  textDecoration: "none",
                  color: "inherit",
                  ":hover": {
                    color: "#179ecf",
                    cursor: "pointer",
                  },
                }}
              >
                Bấm tại đây
              </Typography>
            </Stack>
          </Box>
        </Grid>
        <Grid item xs={12} md={3} sx={{ paddingX: "15px" }}>
          <Box
            className="col-md-4"
            sx={{
              padding: "30px",
              width: "100%",
              height: "100%", // Chiều cao của Box là 100%
              transition: "transform 0.3s ease-out", // Thêm transition để tạo hiệu ứng mượt mà
              ":hover": {
                boxShadow:
                  "rgba(17, 17, 26, 0.1) 0px 4px 16px, rgba(17, 17, 26, 0.05) 0px 8px 32px",
                transform: "scale(1.001) translateY(-4px)", // Di chuyển lên trên 10px
              },
            }}
          >
            <Stack
              direction="column"
              spacing={2}
              sx={{
                alignItems: "center",
              }}
            >
              <Box
                component="a"
                href="https://zalo.me/0852003307"
                target="_blank"
                rel="noopener noreferrer"
                sx={{ display: "inline-flex" }}
              >
                <img
                  height="80px"
                  width="95px"
                  src="https://res.cloudinary.com/dsmvlvfy5/image/upload/v1702201167/logo-zalo-02-removebg-preview_wvnztk.png"
                  alt="Hỗ trợ qua Zalo"
                />
              </Box>
              <Typography
                variant="body1"
                sx={{
                  fontSize: "18px",
                  fontWeight: "700",
                }}
              >
                Hỗ trợ qua Zalo
              </Typography>
              <Typography
                component="a"
                href="https://zalo.me/0852003307"
                target="_blank"
                rel="noopener noreferrer"
                variant="body2"
                sx={{
                  fontSize: "16px",
                  fontWeight: "500",
                  marginTop: "8px",
                  textAlign: "justify",
                  textDecoration: "none",
                  color: "inherit",
                  ":hover": {
                    color: "#179ecf",
                    cursor: "pointer",
                  },
                }}
              >
                Bấm vào đây
              </Typography>
            </Stack>
          </Box>
        </Grid>
        <Grid item xs={12} md={3} sx={{ paddingX: "15px" }}>
          <Box
            className="col-md-4"
            sx={{
              padding: "30px",
              width: "100%",
              height: "100%", // Chiều cao của Box là 100%
              transition: "transform 0.3s ease-out", // Thêm transition để tạo hiệu ứng mượt mà

              ":hover": {
                boxShadow:
                  "rgba(17, 17, 26, 0.1) 0px 4px 16px, rgba(17, 17, 26, 0.05) 0px 8px 32px",
                transform: "scale(1.001) translateY(-4px)", // Di chuyển lên trên 10px
              },
            }}
          >
            <Stack
              direction="column"
              spacing={2}
              sx={{
                alignItems: "center",
              }}
            >
              <img
                height="80px"
                width="80px"
                src="https://res.cloudinary.com/dp44jz9xp/image/upload/v1796370006/QRzalo.jpg"
                alt="icon-hospital"
              />
              <Typography
                variant="body1"
                sx={{
                  fontSize: "18px",
                  fontWeight: "700",
                }}
              >
                Chat qua Zalo
              </Typography>
              <Typography
                variant="body2"
                sx={{
                  fontSize: "16px",
                  fontWeight: "500",
                  marginTop: "8px",
                  textAlign: "justify",
                  ":hover": {
                    color: "#179ecf",
                    cursor: "pointer",
                  },
                }}
              >
                Quét mã trên
              </Typography>
            </Stack>
          </Box>
        </Grid>
      </Grid>
    </Box>
  );
}

export default Support;
