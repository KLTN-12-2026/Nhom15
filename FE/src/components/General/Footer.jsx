import styled from "@emotion/styled";
import { Grid, Stack, Typography } from "@mui/material";
import React from "react";

const StyledFooter = styled(Grid)(({ theme }) => ({
  backgroundColor: "#f8fafd",
}));

function Footer(props) {
  return (
    <StyledFooter container alignItems={"center"}>
      <Grid item xs={12} md={2} justifyContent={"center"} display={"flex"}>
        <Stack
          direction="column"
          spacing={0.5}
          width={{
            xs: "50%",
            sm: "30%",
            md: "70%",
          }}
        >
          <img
            src="https://res.cloudinary.com/dp44jz9xp/image/upload/v1795605003/minilogo-removebg.png"
            alt="img"
            width="100%"
          />
        </Stack>
      </Grid>
      <Grid
        xs={12}
        item
        container
        md={4}
        justifyContent={{
          xs: "center",
          md: "flex-start",
        }}
      >
        <Stack
          direction="column"
          spacing={0.5}
          alignItems={{
            xs: "center",
            md: "flex-start",
          }}
          display={"flex"}
        >
          <Typography
            variant="body1"
            color={"template.normal1"}
            sx={{
              fontWeight: "bold",
              fontSize: "1rem",
              textTransform: "uppercase",
            }}
          >
            Hospital Medical Smart
          </Typography>
          <Typography variant="body2">
            Địa chỉ: 03 Quang Trung, Hải Châu, Đà Nẵng, Việt Nam 
          </Typography>
          <Typography variant="body2">
            Website: https://Hospital-medical-smart.web.app
          </Typography>
          <Typography variant="body2">
            Email: admin@Hospital-medical-smart.onmicrosoft.com
          </Typography>
          <Typography variant="body2">Điện thoại: 115</Typography>
        </Stack>
      </Grid>

      <Grid
        item
        container
        md={2}
        display={{
          xs: "none",
          md: "flex",
        }}
        justifyContent={"center"}
      >
        <Stack direction="column" spacing={0.5}>
          <Typography variant="body2">Về chúng tôi</Typography>
          <Typography variant="body2">Giới thiệu</Typography>
          <Typography variant="body2">Tuyển dụng</Typography>
          <Typography variant="body2">Điều khoản sử dụng</Typography>
          <Typography variant="body2">Chính sách bảo mật</Typography>
        </Stack>
      </Grid>

      <Grid
        item
        container
        md={4}
        xs={12}
        marginTop={{
          xs: "1rem",
          md: "0",
        }}
        justifyContent={"center"}
      >
        <Stack
          width={{
            xs: "100%",
            md: "90%",
          }}
        >
          <iframe
            src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3654.112969852067!2d108.22030047491675!3d16.074649184605605!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x314218307d81c91d%3A0xbc7c14cab8a09c8!2zVHLGsOG7nW5nIMSQ4bqhaSBo4buNYyBEdXkgVMOibg!5e1!3m2!1svi!2s!4v1795181146386!5m2!1svi!2s" loading="lazy" referrerpolicy="strict-origin-when-cross-origin"
            width="100%"
            style={{
              border: "none",
            }}
            height="100%"
            title="Map"
          ></iframe>
        </Stack>
      </Grid>

      <Grid
        item
        xs={12}
        marginTop={{
          xs: "1rem",
          md: "0",
        }}
      >
        <Typography
          variant="body2"
          sx={{
            textAlign: "center",
            backgroundColor: "template.normal1",
            fontWeight: "bold",
            width: "100%",
            padding: "1rem 0",
            color: "#fff",
          }}
        >
          © 2026 Hospital Medical Smart.
        </Typography>
      </Grid>
    </StyledFooter>
  );
}

export default Footer;
