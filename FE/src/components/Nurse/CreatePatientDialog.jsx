import React, { useRef, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField } from '@mui/material';
import { enqueueSnackbar } from 'notistack';
import { createPatientProfile } from '../../services/nurse/PatientProfileServices';

export default function CreatePatientDialog({ onCreated }) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [form, setForm] = useState({ fullName: '', gender: 'MALE', dateOfBirth: '', phoneNumber: '', identityNumber: '', address: '' });
  const lock = useRef(false), set = key => event => setForm(old => ({ ...old, [key]: event.target.value }));
  const submit = async event => {
    event.preventDefault(); if (lock.current) return; lock.current = true; setBusy(true); setError('');
    try {
      const result = await createPatientProfile(form);
      if (!result.success) { setError(result.error || 'Chưa tạo được hồ sơ bệnh nhân.'); return; }
      enqueueSnackbar('Đã tạo hồ sơ bệnh nhân.', { variant: 'success' }); onCreated?.(result.data.data); setOpen(false);
    } finally { lock.current = false; setBusy(false); }
  };
  return <><Button variant="contained" onClick={() => { setError(''); setOpen(true); }}>Thêm hồ sơ bệnh nhân</Button><Dialog open={open} onClose={() => { if (!busy) setOpen(false); }} fullWidth maxWidth="sm" aria-label="Thêm hồ sơ bệnh nhân"><form onSubmit={submit}>
    <DialogTitle>Thêm hồ sơ bệnh nhân</DialogTitle><DialogContent dividers><Stack spacing={2.5}>
      {error && <Alert severity="error">{error}</Alert>}
      <TextField label="Họ và tên" value={form.fullName} onChange={set('fullName')} inputProps={{ maxLength: 150 }} required disabled={busy} />
      <TextField select label="Giới tính" value={form.gender} onChange={set('gender')} disabled={busy}><MenuItem value="MALE">Nam</MenuItem><MenuItem value="FEMALE">Nữ</MenuItem><MenuItem value="OTHER">Khác</MenuItem></TextField>
      <TextField label="Ngày sinh" type="date" value={form.dateOfBirth} onChange={set('dateOfBirth')} InputLabelProps={{ shrink: true }} disabled={busy} />
      <TextField label="Số điện thoại" value={form.phoneNumber} onChange={set('phoneNumber')} inputProps={{ maxLength: 30 }} disabled={busy} />
      <TextField label="CCCD/CMND nếu có" value={form.identityNumber} onChange={set('identityNumber')} inputProps={{ maxLength: 30 }} disabled={busy} />
      <TextField label="Địa chỉ" value={form.address} onChange={set('address')} inputProps={{ maxLength: 1000 }} multiline minRows={2} disabled={busy} />
    </Stack></DialogContent><DialogActions><Button disabled={busy} onClick={() => setOpen(false)}>Đóng</Button><Button variant="contained" type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu hồ sơ'}</Button></DialogActions>
  </form></Dialog></>;
}
