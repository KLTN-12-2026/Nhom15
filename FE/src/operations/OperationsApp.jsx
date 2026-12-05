import React from 'react';
import { Box, Button, Container, CssBaseline, Stack, Typography } from '@mui/material';
import { Link, Route, Routes } from 'react-router-dom';
import RequireSession from '../auth/RequireSession';
import { useAuth } from '../auth/AuthProvider';
import Reports from './Reports';
import RegistrationInbox from './RegistrationInbox';
import Signup from './Signup';
import StaffAccounts from './StaffAccounts';
import MyAppointments from './MyAppointments';
import Facilities from './Facilities';
import NurseAssignments from './NurseAssignments';
import ActivityLog from './ActivityLog';
import StockAlerts from './StockAlerts';
import AccountSecurity, { RecoverPassword } from './AccountSecurity';
import Notifications from './Notifications';
import MyInvoices from './MyInvoices';
import MyHealth from './MyHealth';
const secure = (node, roles) => <RequireSession roles={roles}>{node}</RequireSession>;
export default function OperationsApp() {
  const { token, fullName, role, requestLogout } = useAuth();
  return <Box sx={{ minHeight: '100vh', background: '#f4f7fb', color: '#17344a' }}><CssBaseline /><Box component="header" sx={{ background: 'white', borderBottom: '1px solid #dce8ef', py: 2 }}><Container maxWidth="xl"><Stack direction="row" justifyContent="space-between" gap={2} flexWrap="wrap"><Typography fontWeight={800} color="primary">Hospital Medical Smart</Typography><Stack direction="row" flexWrap="wrap" alignItems="center"><Typography>{fullName}</Typography><Button component={Link} to="/">Trang chủ</Button>{token ? <><Button component={Link} to="/workspace">Khu làm việc</Button><Button onClick={requestLogout}>Đăng xuất</Button></> : <Button component={Link} to="/auth/login">Đăng nhập</Button>}</Stack></Stack></Container></Box>
    <Container maxWidth="xl" sx={{ py: 3 }}>{token && <Stack component="nav" direction="row" flexWrap="wrap" gap={1} mb={3}>
      <Button component={Link} to="/notifications">Thông báo</Button><Button component={Link} to="/account/security">Mật khẩu và email</Button>{role === 'User' && <Button component={Link} to="/my-invoices">Hóa đơn của tôi</Button>}{role === 'Admin' && <><Button component={Link} to="/reports">Dashboard / Báo cáo</Button><Button component={Link} to="/activity">Nhật ký</Button></>}{['Admin', 'Pharmacist'].includes(role) && <Button component={Link} to="/stock-alerts">Cảnh báo kho</Button>}
    </Stack>}<Box component="main"><Routes>
      <Route path="/account/register" element={<Signup />} /><Route path="/staff-accounts" element={secure(<StaffAccounts />, ['Admin'])} /><Route path="/account/recover" element={<RecoverPassword />} /><Route path="/account/security" element={secure(<AccountSecurity />)} /><Route path="/notifications" element={secure(<Notifications />)} /><Route path="/my-invoices" element={secure(<MyInvoices />, ['User'])} />
      <Route path="/my-health" element={secure(<MyHealth />, ['User'])} /><Route path="/nurse-assignments" element={secure(<NurseAssignments />, ['Admin'])} /><Route path="/my-appointments" element={secure(<MyAppointments />, ['User'])} /><Route path="/facilities" element={secure(<Facilities />, ['Admin'])} /><Route path="/registration-inbox" element={secure(<RegistrationInbox />, ['Admin','SupportAgent','Nurse','HeadNurse'])} /><Route path="/reports" element={secure(<Reports />, ['Admin'])} /><Route path="/activity" element={secure(<ActivityLog />, ['Admin'])} /><Route path="/stock-alerts" element={secure(<StockAlerts />, ['Admin', 'Pharmacist'])} />
    </Routes></Box></Container>
  </Box>;
}
