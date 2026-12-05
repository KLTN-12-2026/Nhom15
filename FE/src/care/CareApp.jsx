import React from 'react';
import Billing, { VisitBilling, InvoicePage } from '../billing/Billing';
import { useAuth } from '../auth/AuthProvider';
import RequireSession from '../auth/RequireSession';
import { PHARMACY_ROLES, RECEPTION_ROLES } from './access';
import { Box, Button, Container, CssBaseline, Stack, ThemeProvider, Typography, createTheme } from '@mui/material';
import { Link, NavLink, Route, Routes } from 'react-router-dom';
import { NotificationProvider } from './ui';
import { Visits } from './Visits';
import Visit from './Visits';
import Patients from './Patients';
import Medicines from './Medicines';
import Stock from './Stock';
import Prescriptions from './Prescriptions';
import FollowUps from './FollowUps';
import Imaging, { ImagingServices } from './Imaging';
import Reception from './Reception';
import LabCatalog from '../labs/Catalog';
import LabOrders from '../labs/Orders';
import Schedules from './Schedules';
import Appointments from './Appointments';

const theme = createTheme({
  palette: { primary: { main: '#087fae', dark: '#07587b' }, background: { default: '#f4f7fb' }, text: { primary: '#17344a', secondary: '#617585' } },
  typography: { fontFamily: '"Roboto", "Arial", sans-serif', h4: { fontSize: '1.7rem' }, body1: { fontSize: '1rem' }, body2: { fontSize: '0.9rem' } }, shape: { borderRadius: 10 },
  components: { MuiButton: { styleOverrides: { root: { textTransform: 'none', fontWeight: 650, boxShadow: 'none' } } }, MuiInputBase: { styleOverrides: { input: { boxSizing: 'content-box !important' } } }, MuiTableCell: { styleOverrides: { head: { bgcolor: '#eff6fa', color: '#31566e', fontWeight: 700 }, root: { padding: '14px 16px', overflowWrap: 'anywhere' } } } }
});
const menu = [['/care/billing', 'Viện phí và hóa đơn'], ['/care', 'Khám và điều trị'], ['/care/reception', 'Tiếp nhận'], ['/care/appointments', 'Phiếu đặt khám'], ['/care/schedules', 'Lịch bác sĩ'], ['/care/patients', 'Hồ sơ bệnh nhân'], ['/care/lab-tests', 'Danh mục xét nghiệm'], ['/care/lab-orders', 'Phiếu xét nghiệm'], ['/care/imaging', 'Phiếu hình ảnh'], ['/care/imaging-services', 'Dịch vụ hình ảnh'], ['/care/medicines', 'Danh mục thuốc'], ['/care/stock', 'Kho thuốc'], ['/care/prescriptions', 'Cấp thuốc theo đơn'], ['/care/follow-ups', 'Lịch tái khám']];
export default function CareApp() {
  const { fullName, role, requestLogout } = useAuth();
  const visiblePaths = {
    Doctor: ['/care', '/care/schedules', '/care/patients', '/care/lab-orders', '/care/imaging', '/care/follow-ups'],
    HeadDoctor: ['/care', '/care/schedules', '/care/patients', '/care/lab-orders', '/care/imaging', '/care/follow-ups'],
    Nurse: ['/care', '/care/reception', '/care/appointments', '/care/patients', '/care/schedules'],
    HeadNurse: ['/care', '/care/reception', '/care/appointments', '/care/patients', '/care/schedules'],
    LaboratoryTechnician: ['/care/lab-tests', '/care/lab-orders', '/care/imaging', '/care/imaging-services'],
    Pharmacist: ['/care/medicines', '/care/stock', '/care/prescriptions'],
    SupportAgent: ['/care/reception', '/care/appointments', '/care/patients', '/care/schedules'],
    Cashier: ['/care/billing']
  };
  for (const paths of Object.values(visiblePaths)) if (!paths.includes('/care/billing')) paths.push('/care/billing');
  const visibleMenu = role === 'Admin' ? menu : menu.filter(([path]) => (visiblePaths[role] || []).includes(path));
  const deniedTo = ['Doctor', 'HeadDoctor'].includes(role) ? '/care' : '/workspace';
  const restricted = (roles, page) => <RequireSession roles={roles} deniedTo={deniedTo}>{page}</RequireSession>;
  return <ThemeProvider theme={theme}><CssBaseline /><NotificationProvider><Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
    <Box component="header" sx={{ bgcolor: '#fff', borderBottom: '1px solid #dce8ef' }}><Container maxWidth="xl"><Stack direction="row" justifyContent="space-between" alignItems="center" gap={2} py={2.5}><Box><Typography color="primary.dark" fontWeight={800}>Hospital Medical Smart</Typography><Typography variant="body2" color="text.secondary">Quản lý khám và điều trị</Typography></Box><Stack direction="row" alignItems="center" flexWrap="wrap"><Typography variant="body2">{fullName}</Typography><Button component={Link} to="/notifications">Thông báo</Button><Button component={Link} to="/workspace">Khu làm việc</Button><Button component={Link} to="/">Trang chủ</Button><Button onClick={requestLogout}>Đăng xuất</Button></Stack></Stack></Container></Box>
    <Container maxWidth="xl" sx={{ py: 3 }}><Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '210px minmax(0, 1fr)' }, gap: 3, alignItems: 'start' }}>
      <Box component="nav" aria-label="Điều hướng khám và điều trị" sx={{ p: 1, bgcolor: '#fff', border: '1px solid #dce8ef', borderRadius: 3, display: 'flex', flexDirection: { xs: 'row', lg: 'column' }, flexWrap: 'wrap', gap: 0.5 }}>{visibleMenu.map(([path, label]) => <Box key={path} component={NavLink} to={path} end={path === '/care'} sx={{ color: 'text.secondary', px: 1.5, py: 1.2, borderRadius: 2, textDecoration: 'none', fontSize: '0.95rem', '&.active': { bgcolor: '#e3f3fa', color: 'primary.dark', fontWeight: 700 } }}>{label}</Box>)}</Box>
      <Box component="main" sx={{ minWidth: 0 }}><Routes><Route path="/care/billing" element={<Billing />} /><Route path="/care/billing/visits/:visitId" element={<VisitBilling />} /><Route path="/care/billing/invoices/:invoiceId" element={<InvoicePage />} />
        <Route path="/care/appointments" element={restricted(RECEPTION_ROLES, <Appointments />)} /><Route path="/care/schedules" element={<Schedules />} /><Route path="/care" element={<Visits />} /><Route path="/care/reception" element={restricted(RECEPTION_ROLES, <Reception />)} /><Route path="/care/visits/:visitId" element={<Visit />} />
        <Route path="/care/patients" element={<Patients />} /><Route path="/care/patients/:patientId" element={<Patients />} />
        <Route path="/care/lab-tests" element={<LabCatalog />} /><Route path="/care/lab-orders" element={<LabOrders orderListPath="/care/lab-orders" visitPath="/care/visits" catalogPath="/care/lab-tests" />} /><Route path="/care/imaging" element={<Imaging />} /><Route path="/care/imaging-services" element={<ImagingServices />} />
        <Route path="/care/medicines" element={restricted(PHARMACY_ROLES, <Medicines />)} /><Route path="/care/stock" element={restricted(PHARMACY_ROLES, <Stock />)} /><Route path="/care/prescriptions" element={restricted(PHARMACY_ROLES, <Prescriptions />)} /><Route path="/care/follow-ups" element={<FollowUps />} />
        <Route path="*" element={<Typography>Không tìm thấy trang. <Link to="/care">Về danh sách khám</Link></Typography>} />
      </Routes></Box>
    </Box></Container>
  </Box></NotificationProvider></ThemeProvider>;
}
