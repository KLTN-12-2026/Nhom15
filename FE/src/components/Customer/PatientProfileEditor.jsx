import React, { useState } from 'react';
import { Alert, Box, Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { Link, useNavigate } from 'react-router-dom';
import { enqueueSnackbar } from 'notistack';
import { createPatientProfile, updatePatientProfile } from '../../services/customer/PatientProfileServices';

export default function PatientProfileEditor({ profile }) {
  const [form, setForm] = useState({ fullName: profile?.fullName || '', gender: profile?.gender || 'MALE', dateOfBirth: profile?.dateOfBirth ? String(profile.dateOfBirth).slice(0, 10) : '', phoneNumber: profile?.phoneNumber || '', identityNumber: profile?.identityNumber || '', address: profile?.address || '', bhytCode: profile?.bhytCode || '' });
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), navigate = useNavigate();
  const set = key => event => setForm(old => ({ ...old, [key]: event.target.value }));
  const submit = async event => {
    event.preventDefault(); if (busy) return; setBusy(true); setError('');
    try {
      const result = profile ? await updatePatientProfile(profile.patientProfileId || profile._id, form) : await createPatientProfile(form);
      if (!result.success) { setError(result.error || 'Chưa lưu được hồ sơ bệnh nhân.'); return; }
      enqueueSnackbar('Đã lưu hồ sơ bệnh nhân.', { variant: 'success' });
      navigate('/choose-patient-profiles');
    } finally { setBusy(false); }
  };
  if (!localStorage.getItem('token')) return <Alert severity="info" action={<Button component={Link} to="/auth/login">Đăng nhập</Button>}>Đăng nhập để tạo và quản lý hồ sơ của bạn.</Alert>;
  return <Box component="form" onSubmit={submit} sx={{ width: '100%', maxWidth: 760, bgcolor: '#fff', p: { xs: 2, sm: 4 }, borderRadius: 2 }}><Stack spacing={2.5}>
    <Typography variant="h6">Thông tin người đi khám</Typography>
    {error && <Alert severity="error">{error}</Alert>}
    <TextField label="Họ và tên" value={form.fullName} onChange={set('fullName')} required inputProps={{ maxLength: 150 }} disabled={busy} />
    <TextField select label="Giới tính" value={form.gender} onChange={set('gender')} disabled={busy}><MenuItem value="MALE">Nam</MenuItem><MenuItem value="FEMALE">Nữ</MenuItem><MenuItem value="OTHER">Khác</MenuItem></TextField>
    <TextField type="date" label="Ngày sinh" value={form.dateOfBirth} onChange={set('dateOfBirth')} InputLabelProps={{ shrink: true }} disabled={busy} />
    <TextField label="Số điện thoại" value={form.phoneNumber} onChange={set('phoneNumber')} inputProps={{ maxLength: 30 }} disabled={busy} />
    <TextField label="CCCD/CMND nếu có" value={form.identityNumber} onChange={set('identityNumber')} inputProps={{ maxLength: 30 }} disabled={busy} />
    <TextField label="Mã BHYT nếu có" value={form.bhytCode} onChange={set('bhytCode')} inputProps={{ maxLength: 30 }} disabled={busy} />
    <TextField label="Địa chỉ liên hệ" value={form.address} onChange={set('address')} multiline minRows={2} inputProps={{ maxLength: 1000 }} disabled={busy} />
    <Button variant="contained" type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu hồ sơ bệnh nhân'}</Button>
  </Stack></Box>;
}