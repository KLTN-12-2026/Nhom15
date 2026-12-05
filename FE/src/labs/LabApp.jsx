import React from 'react';
import { Box, Button, Container, CssBaseline, Stack, ThemeProvider, Typography, createTheme } from '@mui/material';
import BiotechOutlinedIcon from '@mui/icons-material/BiotechOutlined';
import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Catalog from './Catalog';
import Orders from './Orders';
import { NotificationProvider } from './ui';

const theme = createTheme({
  palette: { primary: { main: '#087fae', dark: '#07587b' }, background: { default: '#f4f7fb' }, text: { primary: '#17344a', secondary: '#617585' } },
  typography: { fontFamily: '"Roboto", "Arial", sans-serif', h4: { fontSize: '1.75rem' }, body1: { fontSize: '1rem' }, body2: { fontSize: '0.9rem' } },
  shape: { borderRadius: 10 },
  components: {
    MuiButton: { styleOverrides: { root: { textTransform: 'none', fontWeight: 650, boxShadow: 'none' } } },
    MuiInputBase: { styleOverrides: { input: { boxSizing: 'content-box !important' } } },
    MuiTableCell: { styleOverrides: { head: { backgroundColor: '#eff6fa', color: '#31566e', fontWeight: 700 }, root: { padding: '15px 16px', overflowWrap: 'anywhere' } } },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 16 } } },
  },
});

export default function LabApp() {
  const { pathname } = useLocation();
  const catalog = pathname === '/labs/tests';
  return <ThemeProvider theme={theme}><CssBaseline /><NotificationProvider>
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <Box component="header" sx={{ bgcolor: '#fff', borderBottom: '1px solid #dce8ef', position: 'sticky', top: 0, zIndex: 1100 }}>
        <Container maxWidth="xl"><Stack direction="row" alignItems="center" justifyContent="space-between" gap={2} py={2}>
          <Stack direction="row" alignItems="center" gap={1.5}>
            <Box sx={{ bgcolor: '#e6f5fa', borderRadius: 2, p: 1, display: 'flex', color: 'primary.main' }}><BiotechOutlinedIcon /></Box>
            <Box><Typography fontWeight={800} color="primary.dark" sx={{ fontSize: { xs: '0.9rem', sm: '1.05rem' } }}>Hospital Medical Smart</Typography><Typography variant="body2" color="text.secondary">Xét nghiệm</Typography></Box>
          </Stack>
          <Stack direction="row" gap={1} flexWrap="wrap" justifyContent="flex-end">
            <Button component={Link} to="/care">Khám và điều trị</Button>
            <Button component={Link} to="/clinical">Khám lâm sàng</Button>
            <Button component={Link} to="/" startIcon={<HomeOutlinedIcon />} sx={{ whiteSpace: 'nowrap' }}>Trang chủ</Button>
          </Stack>
        </Stack>
          <Stack component="nav" aria-label="Điều hướng xét nghiệm" direction="row" gap={1}>
            {[[false, '/labs/orders', 'Chỉ định & kết quả'], [true, '/labs/tests', 'Danh mục xét nghiệm']].map(([isCatalog, to, label]) => <Button component={Link} to={to} key={to} aria-current={catalog === isCatalog ? 'page' : undefined} sx={{ px: { xs: 1.5, sm: 2.5 }, py: 1.4, borderRadius: '8px 8px 0 0', borderBottom: '3px solid', borderColor: catalog === isCatalog ? 'primary.main' : 'transparent', bgcolor: catalog === isCatalog ? '#eff8fc' : 'transparent', color: catalog === isCatalog ? 'primary.dark' : 'text.secondary' }}>{label}</Button>)}
          </Stack>
        </Container>
      </Box>
      <Container component="main" maxWidth="xl" sx={{ py: { xs: 3, md: 4 } }}>
        <Routes>
          <Route path="/labs" element={<Navigate to="/labs/orders" replace />} />
          <Route path="/labs/orders" element={<Orders />} />
          <Route path="/labs/visits/:visitId" element={<Orders />} />
          <Route path="/labs/tests" element={<Catalog />} />
          <Route path="*" element={<Box py={5}><Typography variant="h5" mb={2}>Không tìm thấy trang xét nghiệm</Typography><Button component={Link} to="/labs/orders">Về danh sách chỉ định</Button></Box>} />
        </Routes>
      </Container>
    </Box>
  </NotificationProvider></ThemeProvider>;
}