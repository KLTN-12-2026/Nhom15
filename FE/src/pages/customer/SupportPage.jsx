
import React, { useState } from "react";

import {
  Box,
  Grid,
  Stack,
  Typography,
  useMediaQuery,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
} from "@mui/material";

// ==================================================
// ĐƯỜNG DẪN HÌNH ẢNH VÀ LIÊN HỆ
// ==================================================

const QR_IMAGE =
  "https://res.cloudinary.com/dp44jz9xp/image/upload/v1796370006/QRzalo.jpg";

const FACEBOOK_URL =
  "https://www.facebook.com/profile.php?id=61596961150977";

const ZALO_URL = "https://zalo.me/0852003307";

// ==================================================
// DANH SÁCH CÁC KÊNH HỖ TRỢ
// ==================================================

const supportItems = [
  {
    id: 1,
    title: "Dịch vụ đặt khám",
    description: "1900 1008",
    image:
      "https://res.cloudinary.com/dsmvlvfy5/image/upload/v1702200839/customer-service_1_ithrzl.png",
    width: 80,
    height: 80,
    href: "tel:19001008",
    type: "phone",
  },
  {
    id: 2,
    title: "Hỗ trợ qua Facebook",
    description: "Bấm tại đây",
    image:
      "https://res.cloudinary.com/dsmvlvfy5/image/upload/v1702201304/md_5aff6081b74c8-removebg-preview_yeisxb.png",
    width: 80,
    height: 80,
    href: FACEBOOK_URL,
    type: "link",
  },
  {
    id: 3,
    title: "Hỗ trợ qua Zalo",
    description: "Bấm vào đây",
    image:
      "https://res.cloudinary.com/dsmvlvfy5/image/upload/v1702201167/logo-zalo-02-removebg-preview_wvnztk.png",
    width: 95,
    height: 80,
    href: ZALO_URL,
    type: "link",
  },
  {
    id: 4,
    title: "Chat qua Zalo",
    description: "Quét mã trên",
    image: QR_IMAGE,
    width: 80,
    height: 80,
    type: "qr",
  },
];

// ==================================================
// TRANG LIÊN HỆ
// ==================================================

function SupportPage() {
  const isLgUp = useMediaQuery((theme) =>
    theme.breakpoints.up("lg")
  );

  const [openQR, setOpenQR] = useState(false);

  const handleOpenQR = () => {
    setOpenQR(true);
  };

  const handleCloseQR = () => {
    setOpenQR(false);
  };

  return (
    <Box sx={{ width: "100%" }}>

      {/* ============================================
          BANNER LIÊN HỆ
      ============================================ */}

      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",

          backgroundImage:
            "url(https://res.cloudinary.com/dsmvlvfy5/image/upload/v1703400921/blur-04.4f6865d2_tvrj9b.jpg)",

          backgroundRepeat: "no-repeat",
          backgroundSize: "cover",

          backgroundPositionX: "50% !important",
          backgroundPositionY: "center !important",
          backgroundAttachment: "fixed",

          paddingTop: "60px !important",
          paddingBottom: "80px !important",

          width: "100%",
          boxSizing: "border-box",
        }}
      >
        <Typography
          variant="h1"
          className="text-center"
          sx={{
            textAlign: "center",
            zIndex: 2,
            color: "#fff",
            fontSize: "2.6rem",
            fontWeight: 550,
          }}
        >
          LIÊN HỆ
        </Typography>
      </Box>

      {/* ============================================
          DANH SÁCH CÁC KÊNH LIÊN HỆ
      ============================================ */}

      <Box
        sx={{
          paddingX: isLgUp ? "160px" : "15px",
          py: isLgUp ? "100px" : "80px",

          backgroundColor: "#fff",

          width: "100%",
          boxSizing: "border-box",
        }}
      >
        <Grid
          container
          spacing={2}
          justifyContent="center"
          alignItems="stretch"
        >
          {supportItems.map((item) => (
            <Grid
              item
              key={item.id}
              xs={12}
              md={3}
              sx={{
                paddingX: "15px",
                display: "flex",
                justifyContent: "center",
              }}
            >
              <Box
                component={
                  item.type === "qr" ? "button" : "a"
                }

                {...(item.type === "qr"
                  ? {
                      type: "button",
                      onClick: handleOpenQR,
                      "aria-haspopup": "dialog",
                    }
                  : {
                      href: item.href,
                      ...(item.type === "link"
                        ? {
                            target: "_blank",
                            rel: "noopener noreferrer",
                          }
                        : {}),
                    })}

                sx={{
                  width: "100%",
                  height: "100%",
                  minHeight: "210px",

                  padding: "30px",
                  boxSizing: "border-box",

                  display: "flex",
                  justifyContent: "center",
                  alignItems: "center",

                  backgroundColor: "#fff",
                  color: "inherit",
                  font: "inherit",

                  border: "1px solid transparent",
                  borderRadius: "12px",

                  textDecoration: "none",
                  cursor: "pointer",

                  transition:
                    "transform 0.3s ease, box-shadow 0.3s ease, border-color 0.3s ease",

                  "&:hover": {
                    boxShadow:
                      "rgba(17, 17, 26, 0.1) 0px 4px 16px, rgba(17, 17, 26, 0.05) 0px 8px 32px",

                    transform: "translateY(-4px)",

                    borderColor: "rgba(23, 158, 207, 0.15)",

                    "& .support-description": {
                      color: "#179ecf",
                    },
                  },

                  "&:focus-visible": {
                    outline: "2px solid #179ecf",
                    outlineOffset: "3px",
                  },

                  "&:active": {
                    transform: "translateY(-1px)",
                  },
                }}
              >
                <Stack
                  component="span"
                  direction="column"
                  spacing={2}
                  sx={{
                    width: "100%",
                    alignItems: "center",
                    justifyContent: "center",
                    textAlign: "center",
                  }}
                >

                  {/* Hình ảnh */}

                  <Box
                    component="span"
                    sx={{
                      width: "100px",
                      height: "80px",

                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Box
                      component="img"
                      src={item.image}
                      alt={item.title}
                      sx={{
                        width: `${item.width}px`,
                        height: `${item.height}px`,
                        objectFit: "contain",
                      }}
                    />
                  </Box>

                  {/* Tiêu đề */}

                  <Typography
                    component="span"
                    variant="body1"
                    sx={{
                      fontSize: "18px",
                      fontWeight: "700",
                      textAlign: "center",
                      color: "text.primary",
                    }}
                  >
                    {item.title}
                  </Typography>

                  {/* Nội dung liên hệ */}

                  <Typography
                    component="span"
                    variant="body2"
                    className="support-description"
                    sx={{
                      fontSize: "16px",
                      fontWeight: "500",
                      marginTop: "8px",
                      textAlign: "center",
                      color: "text.primary",

                      transition: "color 0.3s ease",
                    }}
                  >
                    {item.description}
                  </Typography>

                </Stack>
              </Box>
            </Grid>
          ))}
        </Grid>
      </Box>

      {/* ============================================
          CỬA SỔ PHÓNG TO MÃ QR ZALO
      ============================================ */}

      <Dialog
        open={openQR}
        onClose={handleCloseQR}
        maxWidth="xs"
        fullWidth
        aria-labelledby="support-page-qr-title"

        PaperProps={{
          sx: {
            borderRadius: "16px",
            padding: "15px",
          },
        }}
      >

        {/* Tiêu đề cửa sổ */}

        <DialogTitle
          id="support-page-qr-title"
          sx={{
            fontSize: "18px",
            fontWeight: "700",
            textAlign: "center",
          }}
        >
          Chat qua Zalo
        </DialogTitle>

        {/* Nội dung mã QR */}

        <DialogContent>
          <Stack
            spacing={2}
            sx={{
              alignItems: "center",
              justifyContent: "center",
              paddingY: "15px",
            }}
          >
            <Box
              component="img"
              src={QR_IMAGE}
              alt="Mã QR liên hệ qua Zalo"

              sx={{
                width: "280px",
                maxWidth: "100%",
                height: "auto",
                objectFit: "contain",
                borderRadius: "8px",
              }}
            />

            <Typography
              variant="body2"
              sx={{
                fontSize: "16px",
                fontWeight: "500",
                textAlign: "center",
              }}
            >
              Sử dụng Zalo để quét mã QR và liên hệ hỗ trợ.
            </Typography>
          </Stack>
        </DialogContent>

        {/* Các nút chức năng */}

        <DialogActions
          sx={{
            justifyContent: "center",
            gap: 1,
            paddingBottom: "15px",
            flexWrap: "wrap",
          }}
        >
          <Button
            component="a"
            href={ZALO_URL}
            target="_blank"
            rel="noopener noreferrer"
            variant="outlined"
            sx={{
              minWidth: "120px",
              borderColor: "#179ecf",
              color: "#179ecf",
              borderRadius: "8px",
              textTransform: "none",

              "&:hover": {
                borderColor: "#179ecf",
                backgroundColor: "rgba(23, 158, 207, 0.05)",
              },
            }}
          >
            Mở Zalo
          </Button>

          <Button
            variant="contained"
            onClick={handleCloseQR}
            sx={{
              minWidth: "120px",
              backgroundColor: "#179ecf",
              borderRadius: "8px",
              textTransform: "none",
              boxShadow: "none",

              "&:hover": {
                backgroundColor: "#138bb6",
                boxShadow: "none",
              },
            }}
          >
            Đóng
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default SupportPage;
