# Hospital Medical Smart FE

Đọc ../README_HOAN_THIEN_CHUC_NANG.md và ../DOI_CHIEU_BANG_CHUC_NANG.md.

```powershell
npm install
npm start
```

FE hỗ trợ npm run dev. Mặc định FE chạy cổng 3000, gọi API http://localhost:5000/api. Có thể đặt REACT_APP_API_BASE_URL trong FE/.env riêng khi cần.

Trang chủ được giữ. Đăng nhập rồi vào /workspace để mở các chức năng theo vai trò. Đăng ký tài khoản: /account/register. Khôi phục: /account/recover. Không đưa JWT_SECRET, MONGO_URI, mật khẩu SMTP hoặc Gemini key vào FE.

```powershell
npm test -- --watchAll=false --runInBand
npm run build
```
