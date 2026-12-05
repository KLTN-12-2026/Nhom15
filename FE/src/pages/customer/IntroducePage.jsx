
import { Box, Typography } from "@mui/material";
import React from "react";

function IntroducePage(props) {
  return (
    <Box>
      <Box
        sx={{
          "@media (min-width:992px)": {
            ".d-lg-block": {
              display: "block !important",
            },
          },
        }}
      >
        <Box
          sx={{
            display: "flex",
            backgroundImage:
              "url(https://res.cloudinary.com/dsmvlvfy5/image/upload/v1703400921/blur-04.4f6865d2_tvrj9b.jpg)",
            backgroundRepeat: "no-repeat",
            backgroundSize: "cover",
            backgroundPositionX: "50% !important",
            backgroundPositionY: "center !important",
            backgroundAttachment: "fixed",
            height: "unset",
            alignItems: "center",
            paddingTop: "60px !important",
            paddingBottom: "80px !important",
          }}
        >
          <div
            style={{
              width: "100%",
              padding: "15px auto",
            }}
          >
            <div className="col">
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
                VỀ CHÚNG TÔI
              </Typography>
            </div>
          </div>
        </Box>
      </Box>

      <Box
        sx={{
          position: "relative",
          backgroundColor: "#fff",
          margin: "-50px auto 120px",
          borderRadius: "5px",
          minHeight: "300px",
          maxWidth: "1140px",
          border: "1px solid #ebebeb",
          padding: "30px",
        }}
      >
        <Box
          sx={{
            width: "100%",
            paddingX: "15px",
            marginX: "auto",
          }}
        >
          <Box sx={{ marginBottom: "15px" }}>
            <Typography
              variant="body1"
              sx={{
                fontSize: "1rem",
                marginBottom: "1rem",
                fontWeight: 400,
                lineHeight: 1.5,
                textAlign: "justify",
              }}
            >
              Chào mừng bạn đến với{" "}
              <span style={{ fontWeight: 500 }}>
                Hospital Medical Smart
              </span>
              , hệ thống chăm sóc sức khỏe trực tuyến hiện đại,
              nơi chúng tôi hướng đến việc cung cấp các dịch vụ
              y tế tiện lợi, nhanh chóng và hiệu quả cho cộng đồng.
              Với mong muốn ứng dụng công nghệ vào lĩnh vực y tế,
              chúng tôi xây dựng nền tảng giúp kết nối bệnh nhân
              với đội ngũ y bác sĩ, mang đến giải pháp chăm sóc
              sức khỏe thông minh cho bạn và gia đình.
            </Typography>

            <Typography
              variant="body1"
              sx={{
                fontSize: "1rem",
                marginBottom: "1rem",
                fontWeight: 400,
                lineHeight: 1.5,
                textAlign: "justify",
              }}
            >
              Hospital Medical Smart – Đăng ký và đặt lịch khám
              trực tuyến là nền tảng hỗ trợ người dùng chủ động
              quản lý sức khỏe cá nhân một cách dễ dàng và thuận
              tiện. Hệ thống được xây dựng với giao diện thân thiện,
              dễ sử dụng, kết hợp các công nghệ số hiện đại nhằm
              tối ưu hóa quy trình đăng ký khám bệnh, quản lý hồ sơ
              bệnh nhân và theo dõi lịch sử khám chữa bệnh.
              Đặc biệt, hệ thống còn tích hợp trí tuệ nhân tạo (AI)
              nhằm hỗ trợ phân tích triệu chứng và cung cấp những
              thông tin sức khỏe hữu ích cho người dùng.
            </Typography>

            <br />

            <Typography
              variant="body1"
              sx={{
                fontSize: "1rem",
                marginBottom: "1rem",
                fontWeight: 400,
                lineHeight: 1.5,
                textAlign: "justify",
              }}
            >
              Đến với Hospital Medical Smart, bạn sẽ được trải
              nghiệm nhiều tính năng nổi bật như:
            </Typography>

            <ul
              style={{
                listStyle: "disc",
                paddingLeft: "30px",
                marginBottom: "1rem",
              }}
            >
              <li>
                <Typography
                  variant="body1"
                  sx={{
                    fontSize: "1rem",
                    marginBottom: "8px",
                    fontWeight: 400,
                    lineHeight: 1.5,
                    textAlign: "justify",
                  }}
                >
                  <span style={{ fontWeight: 500 }}>
                    Đăng ký khám bệnh trực tuyến:
                  </span>{" "}
                  Người dùng có thể đăng ký khám bệnh trực tiếp
                  trên website mà không cần đến bệnh viện để
                  xếp hàng chờ đợi. Hệ thống hỗ trợ lựa chọn
                  chuyên khoa, bác sĩ và khung giờ khám phù hợp
                  với nhu cầu cá nhân.
                </Typography>
              </li>

              <li>
                <Typography
                  variant="body1"
                  sx={{
                    fontSize: "1rem",
                    marginBottom: "8px",
                    fontWeight: 400,
                    lineHeight: 1.5,
                    textAlign: "justify",
                  }}
                >
                  <span style={{ fontWeight: 500 }}>
                    Đặt lịch khám theo bác sĩ:
                  </span>{" "}
                  Cung cấp thông tin về đội ngũ bác sĩ, chuyên
                  khoa và lịch làm việc, giúp bệnh nhân dễ dàng
                  tìm kiếm và lựa chọn bác sĩ phù hợp với tình
                  trạng sức khỏe cũng như thời gian của mình.
                </Typography>
              </li>

              <li>
                <Typography
                  variant="body1"
                  sx={{
                    fontSize: "1rem",
                    marginBottom: "8px",
                    fontWeight: 400,
                    lineHeight: 1.5,
                    textAlign: "justify",
                  }}
                >
                  <span style={{ fontWeight: 500 }}>
                    Thanh toán viện phí trực tuyến:
                  </span>{" "}
                  Hỗ trợ nhiều phương thức thanh toán như thẻ
                  quốc tế, thẻ ATM nội địa, Internet Banking,
                  VNPay và các hình thức thanh toán điện tử khác.
                  Điều này giúp quá trình thanh toán trở nên
                  nhanh chóng, an toàn và thuận tiện hơn.
                </Typography>
              </li>

              <li>
                <Typography
                  variant="body1"
                  sx={{
                    fontSize: "1rem",
                    marginBottom: "8px",
                    fontWeight: 400,
                    lineHeight: 1.5,
                    textAlign: "justify",
                  }}
                >
                  <span style={{ fontWeight: 500 }}>
                    Tạo hồ sơ bệnh nhân:
                  </span>{" "}
                  Cho phép người dùng tạo hồ sơ sức khỏe cá nhân,
                  lưu trữ các thông tin cần thiết như thông tin
                  cá nhân, tiền sử bệnh lý và những dữ liệu liên
                  quan đến tình trạng sức khỏe. Qua đó giúp bác sĩ
                  có thêm thông tin để đưa ra phương án thăm khám
                  và điều trị phù hợp.
                </Typography>
              </li>

              <li>
                <Typography
                  variant="body1"
                  sx={{
                    fontSize: "1rem",
                    marginBottom: "8px",
                    fontWeight: 400,
                    lineHeight: 1.5,
                    textAlign: "justify",
                  }}
                >
                  <span style={{ fontWeight: 500 }}>
                    Quản lý hồ sơ bệnh nhân:
                  </span>{" "}
                  Hỗ trợ người dùng cập nhật, tra cứu và theo dõi
                  thông tin y tế cá nhân một cách thuận tiện.
                  Các dữ liệu được quản lý tập trung giúp bệnh
                  nhân dễ dàng kiểm soát thông tin sức khỏe
                  và lịch sử khám chữa bệnh.
                </Typography>
              </li>

              <li>
                <Typography
                  variant="body1"
                  sx={{
                    fontSize: "1rem",
                    marginBottom: "8px",
                    fontWeight: 400,
                    lineHeight: 1.5,
                    textAlign: "justify",
                  }}
                >
                  <span style={{ fontWeight: 500 }}>
                    Quản lý phiếu khám bệnh:
                  </span>{" "}
                  Người dùng có thể theo dõi các phiếu đăng ký
                  khám, trạng thái lịch hẹn, thông tin bác sĩ
                  và thời gian khám. Tính năng này giúp bệnh nhân
                  chủ động quản lý lịch trình, hạn chế bỏ lỡ
                  các cuộc hẹn và tiết kiệm thời gian chờ đợi.
                </Typography>
              </li>

              <li>
                <Typography
                  variant="body1"
                  sx={{
                    fontSize: "1rem",
                    marginBottom: "8px",
                    fontWeight: 400,
                    lineHeight: 1.5,
                    textAlign: "justify",
                  }}
                >
                  <span style={{ fontWeight: 500 }}>
                    AI hỗ trợ phân tích triệu chứng và chẩn đoán sơ bộ:
                  </span>{" "}
                  Tích hợp công nghệ trí tuệ nhân tạo (AI) giúp
                  người dùng nhập các triệu chứng đang gặp phải
                  để hệ thống phân tích và đưa ra những nhận định
                  sơ bộ về tình trạng sức khỏe. AI có thể gợi ý
                  các bệnh lý có khả năng liên quan, cung cấp
                  thông tin tham khảo và đề xuất chuyên khoa
                  phù hợp để người dùng cân nhắc đăng ký khám.
                  Tính năng này giúp người dùng tiếp cận thông
                  tin y tế nhanh chóng và chủ động hơn trong
                  việc chăm sóc sức khỏe. Kết quả AI chỉ mang
                  tính chất tham khảo, không thay thế cho việc
                  chẩn đoán và tư vấn trực tiếp từ bác sĩ.
                </Typography>
              </li>

              <li>
                <Typography
                  variant="body1"
                  sx={{
                    fontSize: "1rem",
                    marginBottom: "8px",
                    fontWeight: 400,
                    lineHeight: 1.5,
                    textAlign: "justify",
                  }}
                >
                  <span style={{ fontWeight: 500 }}>
                    Tra cứu thông tin y tế:
                  </span>{" "}
                  Cung cấp các thông tin hữu ích về bệnh lý,
                  triệu chứng, phương pháp phòng ngừa và chăm
                  sóc sức khỏe, giúp người dùng nâng cao kiến
                  thức và chủ động bảo vệ sức khỏe bản thân.
                </Typography>
              </li>
            </ul>

            <br />

            <Typography
              variant="body1"
              sx={{
                fontSize: "1rem",
                marginBottom: "1rem",
                fontWeight: 400,
                lineHeight: 1.5,
                textAlign: "justify",
              }}
            >
              Với định hướng phát triển một nền tảng y tế số
              toàn diện, Hospital Medical Smart không ngừng
              ứng dụng các công nghệ hiện đại, đặc biệt là
              trí tuệ nhân tạo, nhằm cải thiện trải nghiệm
              chăm sóc sức khỏe. Chúng tôi mong muốn mang đến
              một môi trường y tế thông minh, nơi bệnh nhân
              có thể dễ dàng tiếp cận dịch vụ khám chữa bệnh,
              tiết kiệm thời gian và chủ động hơn trong việc
              quản lý sức khỏe cá nhân.
            </Typography>

            <br />

            <Typography
              variant="body1"
              sx={{
                fontSize: "1rem",
                marginBottom: "1rem",
                fontWeight: 400,
                lineHeight: 1.5,
                textAlign: "justify",
              }}
            >
              Hãy trải nghiệm Hospital Medical Smart – Đăng ký
              và đặt lịch khám trực tuyến để tận hưởng những
              tiện ích y tế hiện đại, nhanh chóng và thuận tiện.
              Chúng tôi luôn nỗ lực cải tiến hệ thống nhằm
              mang đến trải nghiệm tốt nhất cho người dùng.
            </Typography>

            <br />

            <Typography
              variant="body1"
              sx={{
                fontSize: "1rem",
                marginBottom: "1rem",
                fontWeight: 400,
                lineHeight: 1.5,
                textAlign: "justify",
              }}
            >
              Cảm ơn bạn đã tin tưởng và đồng hành cùng
              Hospital Medical Smart.
              <br />
              <span style={{ fontWeight: 500 }}>
                Hospital Medical Smart – Kết nối công nghệ,
                nâng tầm chăm sóc sức khỏe.
              </span>
              <br />
              Trân trọng!
            </Typography>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}

export default IntroducePage;
