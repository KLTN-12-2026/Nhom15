import React from 'react';
import { Alert, Box, Button, Chip, Container, CssBaseline, Grid, Paper, Stack, Typography, createTheme, ThemeProvider } from '@mui/material';
import { Link, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { API_BASE } from './api';
import { HospitalProvider, useHospital } from './HospitalContext';
import { NotAvailable, Panel } from './ui';
import Reception from './pages/Reception';
import Queue from './pages/Queue';
import Visit from './pages/Visit';
import Doctors from './pages/Doctors';
import doctorImage from '../assets/doctor.png';
import './workflow.css';

const theme = createTheme({
  palette: { primary: { main: '#087fae', dark: '#07587b' }, secondary: { main: '#003a91' }, background: { default: '#f3f7fb' }, text: { primary: '#17344a', secondary: '#5b7181' } },
  typography: { fontFamily: '"Roboto", "Arial", sans-serif', h4: { fontSize: '1.75rem' }, body1: { fontSize: '1rem' }, body2: { fontSize: '0.9rem' } },
  shape: { borderRadius: 10 },
  components: { MuiButton: { styleOverrides: { root: { textTransform: 'none', fontWeight: 600, boxShadow: 'none' } } }, MuiTableCell: { styleOverrides: { head: { backgroundColor: '#eff6fa', fontWeight: 700, color: '#25485f' }, root: { padding: '14px 16px' } } } },
});
const menu = [
  ['/reception', 'Lễ tân', 'Tiếp nhận và tạo lượt khám'],
  ['/nurse', 'Điều dưỡng', 'Dấu hiệu sinh tồn'],
  ['/doctor', 'Bác sĩ', 'Theo dõi và trạng thái khám'],
  ['/doctors', 'Danh mục bác sĩ', 'Thêm và cập nhật bác sĩ'],
];

function HomePage() {
  return <>
    <Panel sx={{ mb: 3 }}>
      <Grid container spacing={2} alignItems="center">
        <Grid item xs={12} md={8}>
          <Typography variant="overline" color="primary">Hospital Medical Smart</Typography>
          <Typography variant="h4" component="h1" fontWeight={700} sx={{ my: 2 }}>Tiếp nhận và khám bệnh<br />trên cùng một lượt khám</Typography>
          <Typography color="text.secondary" sx={{ maxWidth: 650, mb: 3 }}>Tìm hoặc tạo hồ sơ bệnh nhân, phân bác sĩ phụ trách, ghi dấu hiệu sinh tồn và theo dõi trạng thái khám. Dữ liệu được lưu tại BE của nhóm.</Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}><Button component={Link} to="/reception" variant="contained" size="large">Tiếp nhận bệnh nhân</Button><Button component={Link} to="/doctor" variant="outlined" size="large">Xem lượt khám</Button></Stack>
        </Grid>
        <Grid item xs={12} md={4} sx={{ textAlign: 'center' }}><Box component="img" src={doctorImage} alt="Bác sĩ" sx={{ width: 210, maxWidth: '70%', height: 230, objectFit: 'contain' }} /></Grid>
      </Grid>
    </Panel>
    <Grid container spacing={2.5}>{menu.slice(0, 3).map(([path, label, detail]) => <Grid item xs={12} md={4} key={path}>
      <Panel sx={{ height: '100%' }}><Typography variant="h6" mb={1}>{label}</Typography><Typography color="text.secondary" mb={3}>{detail}</Typography><Button component={Link} to={path} variant="outlined">Mở khu vực</Button></Panel>
    </Grid>)}</Grid>
  </>;
}

function Shell() {
  const { errors, loading, reload } = useHospital();
  return <Box className="hospital-workflow">
    <Box component="header" sx={{ bgcolor: '#fff', borderBottom: '1px solid #dce8ef', position: 'sticky', top: 0, zIndex: 1100 }}>
      <Container maxWidth="xl"><Stack direction="row" alignItems="center" justifyContent="space-between" spacing={2} py={2}>
        <Box component={Link} to="/" sx={{ color: 'primary.dark' }}><Typography fontWeight={800} fontSize={{ xs: '1rem', sm: '1.2rem' }}>Hospital Medical Smart</Typography><Typography variant="caption" color="text.secondary">Cổng nghiệp vụ khám bệnh</Typography></Box>
        <Chip size="small" label="Bản phát triển" variant="outlined" color="primary" />
      </Stack></Container>
    </Box>
    <Container maxWidth="xl" sx={{ py: 3 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }} justifyContent="space-between" mb={3}>
        <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>API: {API_BASE}</Typography>
        <Button onClick={reload} size="small" disabled={loading} color={Object.keys(errors).length ? 'error' : 'primary'}>{loading ? 'Đang kết nối…' : Object.keys(errors).length ? 'Kiểm tra lại kết nối' : 'Tải lại dữ liệu'}</Button>
      </Stack>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '220px minmax(0, 1fr)' }, gap: 3, alignItems: 'start' }}>
        <Paper component="nav" variant="outlined" aria-label="Khu vực nghiệp vụ" sx={{ p: 1, borderRadius: 3, display: 'flex', flexDirection: { xs: 'row', lg: 'column' }, flexWrap: { xs: 'wrap', lg: 'nowrap' }, gap: 0.5 }}>
          {menu.map(([path, label, detail]) => <Box component={NavLink} to={path} key={path} className="workflow-nav" sx={{ p: 1.5, borderRadius: 2 }}><Typography fontWeight={600}>{label}</Typography><Typography variant="caption" sx={{ display: { xs: 'none', lg: 'block' } }}>{detail}</Typography></Box>)}
        </Paper>
        <Box component="main" sx={{ minWidth: 0 }}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/reception" element={<Reception />} />
            <Route path="/nurse" element={<Queue area="nurse" />} />
            <Route path="/doctor" element={<Queue area="doctor" />} />
            <Route path="/nurse/visits/:id" element={<Visit area="nurse" />} />
            <Route path="/doctor/visits/:id" element={<Visit area="doctor" />} />
            <Route path="/doctors" element={<Doctors />} />
            <Route path="/nurse-counter/*" element={<Navigate to="/reception" replace />} />
            <Route path="/nurse-room/*" element={<Navigate to="/nurse" replace />} />
            <Route path="/doctor/doctor-bookings" element={<Navigate to="/doctor" replace />} />
            <Route path="*" element={<NotAvailable />} />
          </Routes>
          <Alert severity="info" sx={{ mt: 4 }}>Bản kết nối hiện tại chưa tích hợp đăng nhập và phân quyền tài khoản. Các khu vực trên dùng để kiểm tra quy trình với API đã có.</Alert>
        </Box>
      </Box>
      <Box component="footer" sx={{ borderTop: '1px solid #dce8ef', mt: 5, pt: 2 }}><Typography variant="body2" color="text.secondary">Hospital Medical Smart · Quản lý bệnh viện và hỗ trợ khám chữa bệnh</Typography></Box>
    </Container>
  </Box>;
}

export default function HospitalApp() {
  return <ThemeProvider theme={theme}><CssBaseline /><HospitalProvider><Shell /></HospitalProvider></ThemeProvider>;
}