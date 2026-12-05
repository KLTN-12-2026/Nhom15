import React from 'react';
import { Box, Button, Container, Grid, Paper, Stack, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { useAuth } from './AuthProvider';
const entries = [
  { to: '/registration-inbox', title: 'Yêu cầu khám từ trang chủ', description: 'Đối chiếu hồ sơ, chọn lịch còn chỗ và xác nhận phiếu khám.', roles: ['Admin', 'SupportAgent', 'Nurse', 'HeadNurse'] },
  { to: '/staff-accounts', title: 'Tạo và cập nhật tài khoản', description: 'Cấp tài khoản nhân viên, cập nhật thông tin hoặc xóa tài khoản chưa sử dụng.', roles: ['Admin'] },
  { to: '/my-appointments', title: 'Đặt và quản lý lịch khám', description: 'Chọn cơ sở, chuyên khoa, bác sĩ; đổi lịch và gửi yêu cầu hủy.', roles: ['User'] },
  { to: '/facilities', title: 'Cơ sở khám', description: 'Quản lý cơ sở dùng cho ca làm việc và đặt khám.', roles: ['Admin'] },
  { to: '/nurse-assignments', title: 'Phân công điều dưỡng', description: 'Giao lượt khám cho điều dưỡng ghi chỉ số.', roles: ['Admin'] },
  { to: '/my-health', title: 'Tiền sử bệnh và liên kết hồ sơ', description: 'Xem tiền sử, dị ứng, bệnh nền và xác minh hồ sơ đã có.', roles: ['User'] },
  { to: '/reports', title: 'Dashboard và báo cáo', description: 'Hoạt động, doanh thu, thuốc đã cấp và xuất Excel/PDF.', roles: ['Admin'] },
  { to: '/activity', title: 'Nhật ký thao tác', description: 'Theo dõi thao tác quan trọng và kết quả xử lý.', roles: ['Admin'] },
  { to: '/stock-alerts', title: 'Cảnh báo kho thuốc', description: 'Thuốc tồn thấp, lô gần hết hạn và đã hết hạn.', roles: ['Admin', 'Pharmacist'] },
  { to: '/my-invoices', title: 'Hóa đơn và thanh toán của tôi', description: 'Các khoản phí đã lưu và tải hóa đơn/phiếu thu PDF.', roles: ['User'] },
  { to: '/care/billing', title: 'Viện phí và hóa đơn', description: 'Tính chi phí, lập hóa đơn và ghi nhận thanh toán.', roles: ['Admin', 'Cashier', 'Doctor', 'HeadDoctor', 'Nurse', 'HeadNurse', 'Pharmacist', 'LaboratoryTechnician', 'SupportAgent'] },
  { to: '/care/reception', title: 'Tiếp nhận bệnh nhân', description: 'Hồ sơ, phiếu đặt khám và tiếp nhận vào lượt khám.', roles: ['Nurse', 'HeadNurse', 'SupportAgent', 'Admin'] },
  { to: '/care', title: 'Khám và điều trị', description: 'Triệu chứng, dấu hiệu sinh tồn, chẩn đoán và chỉ định.', roles: ['Doctor', 'HeadDoctor', 'Nurse', 'HeadNurse', 'Admin'] },
  { to: '/doctor/doctor-schedules', title: 'Lịch làm việc của tôi', description: 'Xem ca làm việc của hồ sơ bác sĩ đã liên kết.', roles: ['Doctor', 'HeadDoctor'] },
  { to: '/care/schedules', title: 'Quản lý lịch bác sĩ', description: 'Xem và thiết lập ca khám.', roles: ['Doctor', 'HeadDoctor', 'Admin'] },
  { to: '/care/lab-orders', title: 'Xét nghiệm và hình ảnh', description: 'Theo dõi chỉ định, nhập kết quả và xem cảnh báo.', roles: ['LaboratoryTechnician', 'Doctor', 'HeadDoctor', 'Admin'] },
  { to: '/care/medicines', title: 'Thuốc và kho thuốc', description: 'Danh mục, lô thuốc, tồn kho và cấp thuốc theo đơn.', roles: ['Pharmacist', 'Admin'] },
  { to: '/admin/account-management', title: 'Quản lý tài khoản', description: 'Phân quyền, khóa tài khoản và liên kết hồ sơ bác sĩ.', roles: ['Admin'] },
  { to: '/user', title: 'Hồ sơ và lịch khám của tôi', description: 'Quản lý hồ sơ cá nhân, đặt khám và xem lịch sử.', roles: ['User'] }
];
export default function Workspace() {
  const { fullName, role, requestLogout } = useAuth();
  const cards = entries.filter(item => item.roles.includes(role));
  return <Box sx={{ minHeight: '100vh', bgcolor: '#f4f7fb', py: 5 }}><Container maxWidth="lg"><Stack spacing={3}>
    <Stack direction="row" justifyContent="space-between" gap={2} flexWrap="wrap"><Box><Typography variant="h4" fontWeight={750}>Khu làm việc</Typography><Typography mt={1}>Xin chào {fullName}</Typography></Box><Stack direction="row"><Button component={Link} to="/notifications">Thông báo</Button><Button component={Link} to="/account/security">Đổi mật Khẩu</Button><Button component={Link} to="/">Trang chủ</Button><Button onClick={requestLogout}>Đăng xuất</Button></Stack></Stack>
    <Grid container spacing={3}>{cards.map(item => <Grid item xs={12} sm={6} md={4} key={item.to}><Paper variant="outlined" sx={{ p: 3, height: '100%', borderRadius: 3 }}><Stack spacing={2}><Typography variant="h6" fontWeight={700}>{item.title}</Typography><Typography color="text.secondary">{item.description}</Typography><Button component={Link} to={item.to} variant="outlined">Mở chức năng</Button></Stack></Paper></Grid>)}</Grid>
  </Stack></Container></Box>;
}
