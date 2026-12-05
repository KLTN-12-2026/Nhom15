import {
  Box,
  Typography,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  TextField,
  InputAdornment,
  Button,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import SearchIcon from "@mui/icons-material/Search";
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";

const faqData = [
  {
    question: "Hospital Medical Smart là gì?",
    answer:
      "Hospital Medical Smart là hệ thống chăm sóc sức khỏe trực tuyến, hỗ trợ người dùng đăng ký khám bệnh, đặt lịch khám với bác sĩ, quản lý hồ sơ bệnh nhân và sử dụng các tiện ích y tế thông minh.",
  },
  {
    question: "Làm thế nào để đăng ký tài khoản?",
    answer:
      "Bạn nhấn vào nút Đăng ký trên thanh menu của website, sau đó điền đầy đủ thông tin theo yêu cầu và thực hiện các bước hướng dẫn để tạo tài khoản.",
  },
  {
    question: "Làm thế nào để đặt lịch khám trực tuyến?",
    answer:
      "Bạn truy cập chức năng đặt lịch khám, lựa chọn hồ sơ bệnh nhân, bác sĩ, ngày giờ khám phù hợp, xác nhận thông tin và thực hiện thanh toán theo hướng dẫn.",
  },
  {
    question: "Tôi có thể đặt lịch khám cho người thân không?",
    answer:
      "Bạn có thể tạo hồ sơ bệnh nhân cho người thân và lựa chọn hồ sơ tương ứng khi thực hiện đăng ký khám bệnh trên hệ thống.",
  },
  {
    question: "Làm thế nào để tạo hồ sơ bệnh nhân?",
    answer:
      "Bạn truy cập chức năng tạo hồ sơ bệnh nhân, nhập đầy đủ thông tin cá nhân và lưu hồ sơ để sử dụng khi đăng ký khám bệnh.",
  },
  {
    question: "Tôi có thể lựa chọn bác sĩ khám bệnh không?",
    answer:
      "Bạn có thể xem thông tin bác sĩ, chuyên khoa và lịch làm việc để lựa chọn bác sĩ phù hợp với nhu cầu khám bệnh của mình.",
  },
  {
    question: "Tôi có thể thanh toán viện phí bằng cách nào?",
    answer:
      "Bạn có thể lựa chọn các phương thức thanh toán được hiển thị trên hệ thống tại bước thanh toán viện phí.",
  },
  {
    question: "Làm thế nào để xem lại lịch sử khám bệnh?",
    answer:
      "Bạn đăng nhập vào tài khoản cá nhân và truy cập chức năng quản lý hồ sơ hoặc lịch sử khám bệnh để xem các thông tin đã được lưu trữ.",
  },
  {
    question: "Tôi có thể thay đổi hoặc hủy lịch khám không?",
    answer:
      "Bạn vui lòng liên hệ bộ phận hỗ trợ của bệnh viện để được kiểm tra tình trạng lịch hẹn và hướng dẫn thay đổi hoặc hủy lịch khám theo quy định.",
  },
  {
    question: "AI hỗ trợ chẩn đoán bệnh hoạt động như thế nào?",
    answer:
      "Khi tính năng được triển khai, AI sẽ hỗ trợ phân tích các triệu chứng do người dùng cung cấp, đưa ra thông tin tham khảo về những bệnh lý có khả năng liên quan và gợi ý chuyên khoa phù hợp.",
  },
  {
    question: "Kết quả chẩn đoán của AI có thay thế bác sĩ không?",
    answer:
      "Không. Kết quả phân tích của AI chỉ mang tính chất tham khảo. Người dùng cần được bác sĩ thăm khám trực tiếp để có kết luận chính xác và phương án điều trị phù hợp.",
  },
  {
    question: "Tôi cần làm gì để bảo vệ thông tin cá nhân?",
    answer:
      "Bạn nên sử dụng mật khẩu mạnh, không chia sẻ thông tin đăng nhập hoặc mã xác thực cho người khác và đăng xuất khi sử dụng thiết bị công cộng.",
  },
];

function FAQPage() {
  const navigate = useNavigate();

  const [expanded, setExpanded] = useState(false);
  const [search, setSearch] = useState("");

  const handleChange = (panel) => (event, isExpanded) => {
    setExpanded(isExpanded ? panel : false);
  };

  const filteredFAQ = faqData.filter(
    (item) =>
      item.question
        .toLowerCase()
        .includes(search.trim().toLowerCase()) ||
      item.answer
        .toLowerCase()
        .includes(search.trim().toLowerCase())
  );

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
          GIẢI ĐÁP THẮC MẮC
        </Typography>

        <Typography
          sx={{
            color: "#fff",
            marginTop: "15px",
          }}
        >
          Các câu hỏi thường gặp tại Hospital Medical Smart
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
          Câu hỏi thường gặp
        </Typography>

        <Typography
          sx={{
            textAlign: "center",
            color: "#666",
            lineHeight: 1.8,
            marginBottom: "30px",
          }}
        >
          Tìm kiếm câu trả lời cho những thắc mắc của bạn
          khi sử dụng hệ thống Hospital Medical Smart.
        </Typography>

        {/* Thanh tìm kiếm */}
        <TextField
          fullWidth
          placeholder="Nhập nội dung bạn muốn tìm kiếm..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          variant="outlined"
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon sx={{ color: "#179ecf" }} />
              </InputAdornment>
            ),
          }}
          sx={{
            marginBottom: "30px",
            "& .MuiOutlinedInput-root": {
              borderRadius: "8px",
            },
          }}
        />

        {/* Danh sách câu hỏi */}
        {filteredFAQ.length > 0 ? (
          filteredFAQ.map((item) => (
            <Accordion
              key={item.question}
              expanded={expanded === item.question}
              onChange={handleChange(item.question)}
              disableGutters
              elevation={0}
              sx={{
                marginBottom: "15px",
                border: "1px solid #dce8ef",
                borderRadius: "5px !important",
                overflow: "hidden",
                "&:before": {
                  display: "none",
                },
              }}
            >
              <AccordionSummary
                expandIcon={
                  <ExpandMoreIcon
                    sx={{ color: "#0b5394" }}
                  />
                }
                sx={{
                  backgroundColor:
                    expanded === item.question
                      ? "#e8f5fc"
                      : "#f8fbfd",
                  padding: "5px 20px",
                }}
              >
                <Typography
                  sx={{
                    color: "#0b5394",
                    fontSize: "16px",
                    fontWeight: 600,
                  }}
                >
                  {item.question}
                </Typography>
              </AccordionSummary>

              <AccordionDetails
                sx={{
                  padding: "20px",
                  borderTop: "1px solid #dce8ef",
                }}
              >
                <Typography
                  sx={{
                    color: "#444",
                    lineHeight: 1.8,
                    textAlign: "justify",
                  }}
                >
                  {item.answer}
                </Typography>
              </AccordionDetails>
            </Accordion>
          ))
        ) : (
          <Typography
            sx={{
              textAlign: "center",
              color: "#777",
              padding: "30px",
            }}
          >
            Không tìm thấy câu hỏi phù hợp.
          </Typography>
        )}

        {/* Liên hệ hỗ trợ */}
        <Box
          sx={{
            backgroundColor: "#eef8ff",
            borderRadius: "8px",
            padding: "30px",
            marginTop: "40px",
            textAlign: "center",
          }}
        >
          <Typography
            variant="h5"
            sx={{
              color: "#0b5394",
              fontWeight: 600,
              marginBottom: "15px",
            }}
          >
            Bạn vẫn còn thắc mắc?
          </Typography>

          <Typography
            sx={{
              color: "#555",
              marginBottom: "20px",
              lineHeight: 1.8,
            }}
          >
            Hãy liên hệ với Hospital Medical Smart để được
            tư vấn và hỗ trợ thêm trong quá trình sử dụng
            dịch vụ.
          </Typography>

          <Button
            variant="contained"
            onClick={() => navigate("/support")}
            sx={{
              backgroundColor: "#179ecf",
              padding: "12px 30px",
              fontWeight: 600,
              "&:hover": {
                backgroundColor: "#1285b0",
              },
            }}
          >
            Liên hệ hỗ trợ
          </Button>
        </Box>
      </Box>
    </Box>
  );
}

export default FAQPage;