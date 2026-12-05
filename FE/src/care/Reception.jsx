import React, { useCallback, useRef, useState } from 'react';
import { Alert, Autocomplete, Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { Link, useNavigate } from 'react-router-dom';
import { createPatient, createDoctor, listPatients, todayVN } from './api';
import { request } from '../workflow/api';
import { ErrorNotice, FormDialog, PageTitle, Panel, Text, useNotify, useRead, useWrite } from './ui';

function NewPerson({ type, onClose, onSaved }) {
  const [form, setForm] = useState({ code: '', fullName: '', phone: '', gender: '', specialty: '' });
  const write = useWrite(), notify = useNotify(), set = key => value => setForm(old => ({ ...old, [key]: value }));
  const submit = async event => {
    event.preventDefault();
    const payload = await write.run(() => type === 'patient' ? createPatient({ patientCode: form.code.trim().toUpperCase(), fullName: form.fullName.trim(), phone: form.phone.trim(), gender: form.gender }) : createDoctor({ doctorCode: form.code.trim().toUpperCase(), fullName: form.fullName.trim(), phone: form.phone.trim(), specialty: form.specialty.trim() }));
    if (payload) { notify(type === 'patient' ? 'Đã tạo hồ sơ bệnh nhân.' : 'Đã thêm bác sĩ.'); onSaved(payload.data); onClose(); }
  };
  return <FormDialog title={type === 'patient' ? 'Thêm bệnh nhân' : 'Thêm bác sĩ'} onClose={onClose} onSubmit={submit} busy={write.busy} error={write.failure}>
    <Text label={type === 'patient' ? 'Mã bệnh nhân' : 'Mã bác sĩ'} value={form.code} onChange={set('code')} required maxLength={30} disabled={write.busy} />
    <Text label="Họ và tên" value={form.fullName} onChange={set('fullName')} required maxLength={150} disabled={write.busy} />
    {type === 'patient' ? <TextField select label="Giới tính" value={form.gender} onChange={event => set('gender')(event.target.value)} required disabled={write.busy}>{['Nam', 'Nữ', 'Khác'].map(value => <MenuItem key={value} value={value}>{value}</MenuItem>)}</TextField> : <Text label="Chuyên khoa" value={form.specialty} onChange={set('specialty')} required maxLength={100} disabled={write.busy} />}
    <Text label="Số điện thoại" value={form.phone} onChange={set('phone')} maxLength={20} disabled={write.busy} />
  </FormDialog>;
}
export default function Reception() {
  const loadPatients = useCallback(signal => listPatients(signal), []), patients = useRead(loadPatients);
  const loadSchedules = useCallback(signal => request(`/doctor-schedules?workDate=${todayVN()}&status=ACTIVE`, { signal }), []), schedules = useRead(loadSchedules);
  const requestId = useRef(null);
  if (!requestId.current) requestId.current = window.crypto?.randomUUID?.() || `receive_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const [patient, setPatient] = useState(null), [schedule, setSchedule] = useState(null), [reason, setReason] = useState(''), [symptoms, setSymptoms] = useState(''), [creating, setCreating] = useState('');
  const write = useWrite(), notify = useNotify(), navigate = useNavigate();
  const submit = async event => {
    event.preventDefault();
    const payload = await write.run(() => request('/nurse/bookings', { method: 'POST', body: { patientProfileId: patient?._id, doctorScheduleId: schedule?._id, reason, symptoms, requestId: requestId.current } }));
    if (payload) { notify('Đã tạo lượt khám.'); navigate(`/care/visits/${payload.data.visit._id}`); }
  };
  return <Stack spacing={3}><PageTitle title="Tiếp nhận và tạo lượt khám" description="Chọn bệnh nhân và ca khám hôm nay để cấp số thứ tự, tạo phiếu và mở hồ sơ khám." />
    <Panel><Stack component="form" onSubmit={submit} spacing={3}>
      <ErrorNotice error={patients.error} onRetry={patients.reload} /><ErrorNotice error={schedules.error} onRetry={schedules.reload} /><ErrorNotice error={write.failure?.message} />
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={2}><Autocomplete options={patient && !(patients.data || []).filter(item => !item.deleted).some(p => p._id === patient._id) ? [patient, ...(patients.data || []).filter(item => !item.deleted)] : (patients.data || []).filter(item => !item.deleted)} value={patient} getOptionLabel={item => `${item.fullName} · ${item.patientCode} · ${item.phone || ''}`} isOptionEqualToValue={(a, b) => a._id === b._id} onChange={(_, value) => setPatient(value)} disabled={write.busy} renderInput={props => <TextField {...props} label="Bệnh nhân đến khám" required />} sx={{ flex: 1 }} /><Button onClick={() => setCreating('patient')} disabled={write.busy}>Thêm bệnh nhân</Button></Stack>
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={2}><Autocomplete options={(schedules.data?.data || []).filter(item => item.doctorId?.isActive)} value={schedule} getOptionLabel={item => `${item.doctorId.fullName} · ${item.departmentName || item.doctorId.specialty} · ${item.roomName} · ${{ MORNING: 'Sáng', AFTERNOON: 'Chiều', EVENING: 'Tối' }[item.shift] || item.shift}`} isOptionEqualToValue={(a, b) => a._id === b._id} onChange={(_, value) => setSchedule(value)} disabled={write.busy} renderInput={props => <TextField {...props} label="Ca khám và bác sĩ phụ trách" required />} sx={{ flex: 1 }} /><Button component={Link} to="/care/schedules" disabled={write.busy}>Thiết lập ca khám</Button><Button onClick={() => setCreating('doctor')} disabled={write.busy}>Thêm bác sĩ</Button></Stack>
      {!schedules.loading && !schedules.error && !schedules.data?.data?.length && <Alert severity="info">Chưa có ca khám hoạt động hôm nay. Thêm bác sĩ và thiết lập ca khám trước khi tiếp nhận.</Alert>}
      <Text label="Lý do khám" value={reason} onChange={setReason} required rows={2} maxLength={1000} disabled={write.busy} /><Text label="Triệu chứng do bệnh nhân cung cấp" value={symptoms} onChange={setSymptoms} rows={3} maxLength={5000} disabled={write.busy} />
      <Typography color="text.secondary" variant="body2">Hồ sơ bệnh nhân được giữ để dùng cho những lần khám sau.</Typography><Button variant="contained" type="submit" disabled={write.busy || !patient || !schedule}>{write.busy ? 'Đang tiếp nhận…' : 'Tạo lượt khám'}</Button>
    </Stack></Panel>
    {creating && <NewPerson type={creating} onClose={() => setCreating('')} onSaved={value => { if (creating === 'patient') { patients.reload(); setPatient(value); } else { schedules.reload(); } }} />}
  </Stack>;
}