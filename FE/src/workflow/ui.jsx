import React, { useState } from 'react';
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, LinearProgress, Paper, Stack, TextField, Typography } from '@mui/material';
import { Link, useNavigate } from 'react-router-dom';
import { getVisit, idOf, rememberVisit, STATUS } from './api';
import { useHospital, useOperation } from './HospitalContext';

export const formatDate = value => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('vi-VN');
};
export function EntityName({ value, rows, codeKey }) {
  const entity = typeof value === 'object' && value !== null ? value : rows.find(row => idOf(row) === value);
  return <Box><Typography variant="body2" fontWeight={600}>{entity?.fullName || 'Chưa có thông tin'}</Typography>
    <Typography variant="caption" color="text.secondary">{entity?.[codeKey] || idOf(value) || '—'}</Typography></Box>;
}
export const StatusChip = ({ value }) => <Chip size="small" label={STATUS[value]?.label || value || 'Chưa có trạng thái'} color={STATUS[value]?.color || 'default'} />;
export const Panel = ({ children, sx = {}, ...props }) => <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderRadius: 3, ...sx }} {...props}>{children}</Paper>;
export function PageHeading({ title, description, action }) {
  return <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={2} mb={3}>
    <Box><Typography variant="h4" component="h1" fontWeight={700} mb={0.7}>{title}</Typography><Typography color="text.secondary">{description}</Typography></Box>{action}
  </Stack>;
}
export function ApiErrors({ names = ['patients', 'doctors', 'visits'] }) {
  const { errors } = useHospital();
  const labels = { patients: 'Bệnh nhân', doctors: 'Bác sĩ', visits: 'Lượt khám' };
  return <Stack spacing={1} mb={2}>{names.filter(name => errors[name]).map(name => <Alert severity="error" key={name}>{labels[name]}: {errors[name]}</Alert>)}</Stack>;
}
export function BusyBar() { const { loading } = useHospital(); return loading ? <LinearProgress sx={{ mb: 2 }} /> : null; }
export function ConfirmDialog({ open, title, children, busy, onClose, onConfirm, button = 'Xác nhận', color = 'primary' }) {
  return <Dialog open={Boolean(open)} onClose={busy ? undefined : onClose} fullWidth maxWidth="xs">
    <DialogTitle>{title}</DialogTitle><DialogContent><DialogContentText>{children}</DialogContentText></DialogContent>
    <DialogActions><Button disabled={busy} onClick={onClose}>Quay lại</Button><Button disabled={busy} variant="contained" color={color} onClick={onConfirm}>{busy ? 'Đang xử lý…' : button}</Button></DialogActions>
  </Dialog>;
}
export function OpenVisit({ area = 'nurse' }) {
  const [id, setId] = useState('');
  const { reload } = useHospital();
  const { run, busy } = useOperation();
  const navigate = useNavigate();
  const open = async event => {
    event.preventDefault();
    const trimmed = id.trim();
    const result = await run(() => getVisit(trimmed));
    if (result) { rememberVisit(trimmed); reload(); navigate(`/${area}/visits/${trimmed}`); }
  };
  return <Box component="form" onSubmit={open} sx={{ width: '100%' }}>
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
      <TextField label="Mở lượt khám theo ID" placeholder="Dán _id lượt khám đã có trong BE" size="small" value={id} onChange={event => setId(event.target.value)} fullWidth inputProps={{ maxLength: 24 }} />
      <Button type="submit" variant="outlined" disabled={busy || !id.trim()} sx={{ whiteSpace: 'nowrap' }}>{busy ? 'Đang mở…' : 'Mở lượt khám'}</Button>
    </Stack>
  </Box>;
}
export function NotAvailable() {
  return <Panel><Typography variant="h5" mb={2}>Chức năng chưa được kết nối</Typography>
    <Typography mb={2}>Bản này tập trung vào bệnh nhân, bác sĩ, lượt khám và dấu hiệu sinh tồn. Các màn hình khác sẽ được nối khi có API tương ứng.</Typography>
    <Button component={Link} to="/" variant="contained">Về trang chính</Button></Panel>;
}
