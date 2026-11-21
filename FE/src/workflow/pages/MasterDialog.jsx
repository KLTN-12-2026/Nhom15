import React, { useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Grid, MenuItem, Switch, TextField } from '@mui/material';
import { request } from '../api';
import { useHospital, useOperation } from '../HospitalContext';

const PATIENT_FIELDS = [
  ['patientCode', 'Mã bệnh nhân', true], ['fullName', 'Họ và tên', true],
  ['dateOfBirth', 'Ngày sinh', false, 'date'], ['gender', 'Giới tính', false, 'gender'],
  ['phone', 'Số điện thoại', false, 'tel'], ['email', 'Email', false, 'email'], ['address', 'Địa chỉ'],
];
const DOCTOR_FIELDS = [['doctorCode', 'Mã bác sĩ', true], ['fullName', 'Họ và tên', true], ['specialty', 'Chuyên khoa', true], ['phone', 'Số điện thoại', false, 'tel']];

export default function MasterDialog({ type, initial, onClose, onSaved }) {
  const isDoctor = type === 'doctors';
  const fields = isDoctor ? DOCTOR_FIELDS : PATIENT_FIELDS;
  const [values, setValues] = useState(() => Object.fromEntries(fields.map(([key]) => [key, key === 'dateOfBirth' ? (initial?.[key] || '').slice(0, 10) : initial?.[key] || ''])));
  const [isActive, setActive] = useState(initial?.isActive !== false);
  const { reload } = useHospital();
  const { run, busy } = useOperation();
  const editing = Boolean(initial?._id);
  const name = isDoctor ? 'bác sĩ' : 'bệnh nhân';

  const save = async event => {
    event.preventDefault();
    const body = Object.fromEntries(fields.map(([key]) => [key, String(values[key] || '').trim()]));
    if (!body.dateOfBirth) delete body.dateOfBirth;
    if (!body.gender) delete body.gender;
    if (isDoctor && editing) { delete body.doctorCode; body.isActive = isActive; }
    const result = await run(() => request(`/${type}${editing ? `/${initial._id}` : ''}`, {
      method: editing ? (isDoctor ? 'PATCH' : 'PUT') : 'POST', body,
    }), `${editing ? 'Đã cập nhật' : 'Đã tạo'} ${name} trên BE.`);
    if (result) { reload(); onSaved?.(result.data); onClose(); }
  };
  return <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="sm">
    <form onSubmit={save}>
      <DialogTitle>{editing ? 'Cập nhật' : 'Thêm'} {name}</DialogTitle>
      <DialogContent>
        {!editing && <Alert severity="info" sx={{ mb: 3 }}>Mã {name} phải duy nhất. Hồ sơ được lưu vào database của BE.</Alert>}
        <Grid container spacing={2} sx={{ pt: 1 }}>
          {fields.map(([key, label, required, kind]) => <Grid item xs={12} sm={key === 'address' ? 12 : 6} key={key}>
            <TextField fullWidth size="small" label={label} value={values[key]} required={Boolean(required)}
              disabled={busy || (isDoctor && editing && key === 'doctorCode')}
              select={kind === 'gender'} type={kind === 'date' ? 'date' : kind === 'email' ? 'email' : kind === 'tel' ? 'tel' : 'text'}
              InputLabelProps={kind === 'date' ? { shrink: true } : undefined}
              inputProps={{ maxLength: key === 'address' ? 500 : 150, ...(kind === 'date' ? { max: new Date().toLocaleDateString('en-CA') } : {}) }}
              onChange={event => setValues(previous => ({ ...previous, [key]: event.target.value }))}>
              {kind === 'gender' ? ['', 'Nam', 'Nữ', 'Khác'].map(value => <MenuItem key={value} value={value}>{value || 'Chưa ghi nhận'}</MenuItem>) : null}
            </TextField>
          </Grid>)}
          {isDoctor && editing && <Grid item xs={12}><FormControlLabel control={<Switch checked={isActive} onChange={event => setActive(event.target.checked)} disabled={busy} />} label="Đang nhận lượt khám mới" /></Grid>}
        </Grid>
      </DialogContent>
      <DialogActions><Button disabled={busy} onClick={onClose}>Quay lại</Button><Button variant="contained" type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu vào hệ thống'}</Button></DialogActions>
    </form>
  </Dialog>;
}
