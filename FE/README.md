# FE kết nối BE quản lý bệnh viện


## Chạy trên máy
Terminal 1 chạy BE đang làm của nhóm:

cd D:\KLTN\Nhom15\BE 

npx nodemon server.js

Terminal 2 chạy FE. Ví dụ nếu giải nén thư mục `FE` vào `D:\FE-ketnoi-BE`:

cd cd D:\KLTN\Nhom15\FE

npm install -- lần đầu chạy trên máy mới dùng 

npm start -- lệnh chạy fe


`npm run dev` cũng chạy được. `npm run build` tạo bản build; `npm test -- --watchAll=false --runInBand` chạy kiểm thử.

## Địa chỉ BE

Mặc định FE gọi `http://localhost:5000/api`. Biến cấu hình là **`REACT_APP_API_BASE_URL`**, có `/api` ở cuối và không có dấu `/` cuối cùng.

Nếu BE dùng cổng khác, tạo `FE/.env.local` dựa trên `.env.example`, ví dụ:

```dotenv
REACT_APP_API_BASE_URL=http://localhost:5001/api
```

Khởi động lại FE sau khi đổi biến môi trường. BE phải cho phép CORS từ địa chỉ FE. Cấu hình `app.use(cors())` đã dùng khi làm BE cho phép chạy thử ở máy cá nhân.

## Thử quy trình bằng màn hình

1. **Danh mục bác sĩ**: kiểm tra bác sĩ đã tạo trong BE. Nếu chưa có, thêm bác sĩ với mã chưa được dùng. Bác sĩ ngừng hoạt động vẫn được hiển thị trong lịch sử nhưng không xuất hiện ở ô chọn tạo lượt khám.
2. **Lễ tân**: tìm bệnh nhân bằng mã, tên hoặc số điện thoại. Nếu chưa có hồ sơ, chọn **Thêm bệnh nhân**. Nếu đã có, chọn hồ sơ đó; **Sửa hồ sơ** cập nhật qua PUT, không tạo hồ sơ mới.
3. Chọn bác sĩ, nhập lý do khám, nhập triệu chứng nếu có, chọn **Tạo lượt khám**. FE gửi `_id` của bệnh nhân và bác sĩ, không gửi mã BN/BS thay cho ID.
4. Sau khi tạo thành công, chọn **Mở phần dấu hiệu sinh tồn**. Điều dưỡng nhập các chỉ số đã đo rồi lưu. FE dùng đúng lượt khám vừa tạo.
5. Sang **Bác sĩ**, mở lượt khám đó, xem thông tin và chỉ số, chọn **Bắt đầu khám**. Trạng thái chuyển từ `waiting` sang `in_progress`.
6. Khi thử xong, chọn **Hoàn tất lượt khám** và xác nhận. Trạng thái chuyển thành `completed`; phần chỉ số chỉ còn xem. Lượt bị hủy cũng không sửa chỉ số được.
7. Tải lại trang hoặc đóng rồi mở FE: dữ liệu đã lưu vẫn được đọc từ BE/MongoDB, không phải dữ liệu mẫu trong trình duyệt.

Phần bác sĩ trong bản này cập nhật **trạng thái** lượt khám. Chưa có biểu mẫu lưu chẩn đoán, chỉ định, kết quả xét nghiệm, đơn thuốc hoặc thanh toán vì các API đó chưa được nối trong phạm vi lần sửa này.

## API FE đang dùng

| Method | Đường dẫn | Màn hình |
|---|---|---|
| GET | `/api/patients` | Danh sách và tìm bệnh nhân |
| POST | `/api/patients` | Tạo hồ sơ bệnh nhân |
| PUT | `/api/patients/:id` | Sửa thông tin hồ sơ |
| GET | `/api/doctors` | Danh mục và chọn bác sĩ |
| POST | `/api/doctors` | Thêm bác sĩ |
| PATCH | `/api/doctors/:id` | Sửa thông tin, trạng thái bác sĩ |
| GET | `/api/visits?page=1&limit=20` | Danh sách lượt khám, nếu BE đã có |
| POST | `/api/visits` | Tạo lượt khám |
| GET | `/api/visits/:id` | Chi tiết lượt khám |
| PATCH | `/api/visits/:id/vitals` | Lưu dấu hiệu sinh tồn |
| PATCH | `/api/visits/:id/status` | Bắt đầu, hoàn tất hoặc hủy lượt khám |

### Định dạng dữ liệu

- Phản hồi thành công dùng `{ "message": "...", "data": ... }`; `message` có thể không có. Danh sách có `data` là mảng. Phân trang đặt ở `pagination` cùng cấp `data`, dùng `totalPages`.
- Lượt khám gửi `patientId`, `doctorId`, `reason`, `symptoms`. Các ID là MongoDB ObjectId 24 ký tự.
- GET chi tiết có thể populate `patientId`, `doctorId` thành object. FE hỗ trợ cả ID dạng chuỗi và object có `_id`.
- `vitals` dùng các khóa `systolic`, `diastolic`, `temperature`, `heartRate`, `respiratoryRate`, `spo2`, `height`, `weight`; giá trị gửi lên là số.
- Ô trống không thành `0`. PATCH chỉ gửi những chỉ số thay đổi; không xóa các chỉ số khác. Giới hạn nhập liệu khớp `visitValidation.js` đã cung cấp, không phải khoảng tham chiếu để chẩn đoán.
- Trạng thái: `waiting → in_progress → completed`; từ `waiting` hoặc `in_progress` có thể chuyển `cancelled`. Không chuyển ngược lượt đã kết thúc.

## Vị trí sửa tiếp

| File/thư mục | Vai trò |
|---|---|
| `src/App.js` | Điểm vào của bản kết nối mới |
| `src/workflow/HospitalApp.jsx` | Menu, bố cục và đường dẫn các màn hình |
| `src/workflow/api.js` | Địa chỉ BE, request, cấu trúc dữ liệu và kiểm tra chỉ số |
| `src/workflow/HospitalContext.jsx` | Tải danh sách, lọc, tải lại, thông báo lỗi/thành công |
| `src/workflow/pages/Reception.jsx` | Tiếp nhận và tạo lượt khám |
| `src/workflow/pages/MasterDialog.jsx` | Thêm/sửa bệnh nhân và bác sĩ |
| `src/workflow/pages/VisitTable.jsx` | Danh sách, phân trang, lọc và mở theo ID |
| `src/workflow/pages/Visit.jsx` | Chi tiết, lưu chỉ số và chuyển trạng thái |
| `src/workflow/pages/VitalsForm.jsx` | Biểu mẫu chỉ số |

