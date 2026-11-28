import React, { useCallback, useState } from 'react';
import { Autocomplete, Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { createPatient, createDoctor, createVisit, listPatients, listDoctors } from './api';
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
  const loadDoctors = useCallback(signal => listDoctors(signal), []), doctors = useRead(loadDoctors);
  const [patient, setPatient] = useState(null), [doctor, setDoctor] = useState(null), [reason, setReason] = useState(''), [symptoms, setSymptoms] = useState(''), [creating, setCreating] = useState('');
  const write = useWrite(), notify = useNotify(), navigate = useNavigate();
  const submit = async event => {
    event.preventDefault();
    const payload = await write.run(() => createVisit({ patientId: patient?._id, doctorId: doctor?._id, reason, symptoms }));
    if (payload) { notify('Đã tạo lượt khám.'); navigate(`/care/visits/${payload.data._id}`); }
  };
  return <Stack spacing={3}><PageTitle title="Tiếp nhận và tạo lượt khám" description="Chọn bệnh nhân, bác sĩ phụ trách và ghi lý do đến khám." />
    <Panel><Stack component="form" onSubmit={submit} spacing={3}>
      <ErrorNotice error={patients.error} onRetry={patients.reload} /><ErrorNotice error={doctors.error} onRetry={doctors.reload} /><ErrorNotice error={write.failure?.message} />
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={2}><Autocomplete options={patient && !(patients.data || []).some(p => p._id === patient._id) ? [patient, ...(patients.data || [])] : patients.data || []} value={patient} getOptionLabel={item => `${item.fullName} · ${item.patientCode} · ${item.phone || ''}`} isOptionEqualToValue={(a, b) => a._id === b._id} onChange={(_, value) => setPatient(value)} disabled={write.busy} renderInput={props => <TextField {...props} label="Bệnh nhân đến khám" required />} sx={{ flex: 1 }} /><Button onClick={() => setCreating('patient')} disabled={write.busy}>Thêm bệnh nhân</Button></Stack>
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={2}><Autocomplete options={(doctors.data || []).filter(item => item.isActive)} value={doctor} getOptionLabel={item => `${item.fullName} · ${item.specialty} · ${item.doctorCode}`} isOptionEqualToValue={(a, b) => a._id === b._id} onChange={(_, value) => setDoctor(value)} disabled={write.busy} renderInput={props => <TextField {...props} label="Bác sĩ phụ trách" required />} sx={{ flex: 1 }} /><Button onClick={() => setCreating('doctor')} disabled={write.busy}>Thêm bác sĩ</Button></Stack>
      <Text label="Lý do khám" value={reason} onChange={setReason} required rows={2} maxLength={1000} disabled={write.busy} /><Text label="Triệu chứng do bệnh nhân cung cấp" value={symptoms} onChange={setSymptoms} rows={3} maxLength={5000} disabled={write.busy} />
      <Typography color="text.secondary" variant="body2">Hồ sơ bệnh nhân được giữ để dùng cho những lần khám sau.</Typography><Button variant="contained" type="submit" disabled={write.busy || !patient || !doctor}>{write.busy ? 'Đang tiếp nhận…' : 'Tạo lượt khám'}</Button>
    </Stack></Panel>
    {creating && <NewPerson type={creating} onClose={() => setCreating('')} onSaved={value => { if (creating === 'patient') { patients.reload(); setPatient(value); } else { doctors.reload(); setDoctor(value); } }} />}
  </Stack>;
}