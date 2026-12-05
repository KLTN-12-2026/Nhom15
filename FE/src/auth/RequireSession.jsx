import React from 'react';
import { Alert, Box, Button, CircularProgress, Stack, Typography } from '@mui/material';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthProvider';
export const STAFF_ROLES = ['Doctor', 'HeadDoctor', 'Nurse', 'HeadNurse', 'LaboratoryTechnician', 'Pharmacist', 'Cashier', 'SupportAgent', 'Admin'];
export default function RequireSession({ roles, deniedTo, children }) {
  const auth = useAuth();
  const location = useLocation();
  if (!auth.token) return <Navigate to="/auth/login" replace state={{ from: location.pathname + location.search }} />;
  if (auth.sessionLoading) return <Box sx={{ p: 5, textAlign: 'center' }}><CircularProgress aria-label="Đang kiểm tra đăng nhập" /></Box>;
  if (auth.sessionError) return <Stack spacing={2} sx={{ p: 4 }}><Alert severity="error">{auth.sessionError}</Alert><Button onClick={auth.refreshSession}>Thử kết nối lại</Button><Button component={Link} to="/">Trang chủ</Button></Stack>;
  if (auth.firstLogin) return <Navigate to="/auth/login" replace />;
  if (roles && !roles.includes(auth.role)) {
    if (deniedTo) return <Navigate to={deniedTo} replace />;
    return <Stack spacing={2} sx={{ p: 5 }}><Typography variant="h5">Bạn không có quyền truy cập trang này</Typography><Button component={Link} to="/workspace">Về khu làm việc</Button><Button component={Link} to="/">Trang chủ</Button></Stack>;
  }
  return children;
}
