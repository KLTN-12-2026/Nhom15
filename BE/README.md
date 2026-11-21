1. lệnh chạy BE server npm run dev 
2. chạy teminal mới
3. khỏi tạo các biến 
$baseUrl = "http://localhost:5000"
$patientId = "6ae9dc0959e2b1c666580839"
$doctorId = "6afae1f17a839542a1702cb6"
$visitId = "6afae2347a839542a1702cb7"

id là để thử không phải mặc định

4. kiểm tra server có đang chạy không bằng lệnh  
Invoke-RestMethod -Uri "$baseUrl/" -Method Get

5. xem danh sách bệnh nhân 
Invoke-RestMethod -Uri "$baseUrl/api/patients" -Method Get |
    ConvertTo-Json -Depth 10

6. xem danh sách bác sĩ
Invoke-RestMethod -Uri "$baseUrl/api/doctors" -Method Get |
    ConvertTo-Json -Depth 10

7. xem chi tiết lượt khám đã lưu
Invoke-RestMethod -Uri "$baseUrl/api/visits/$visitId" -Method Get |
    ConvertTo-Json -Depth 10