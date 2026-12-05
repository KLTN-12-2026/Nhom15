# Hospital Management API

BE dùng Express/Mongoose, app.js đăng ký route và server.js kết nối MongoDB rồi lắng nghe cổng HTTP. Các route đặt theo nghiệp vụ.

Đọc **../README_HOAN_THIEN_CHUC_NANG.md** để ghép đủ FE/BE, cấu hình .env theo .env.example, tạo tài khoản và thử từng luồng.

```powershell
npm install
npm run dev
```

```powershell
npm test
```

Kiểm tra tự động dùng kho dữ liệu giả lập, không kết nối Atlas hay gọi dịch vụ gửi mã/AI thật. Tài khoản hiện có dùng mật khẩu; tài khoản mới cần xác minh qua kênh đã cấu hình.

Collections được tạo khi dùng model. Không cần lệnh SQL tạo bảng hoặc syncIndexes. Giữ BE/assets/fonts để xuất PDF tiếng Việt.
