import React, { useMemo, useState } from 'react';
import { Alert, Autocomplete, Box, Button, Grid, Stack, TextField, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { createVisit, idOf, rememberVisit } from '../api';
import { useHospital, useOperation } from '../HospitalContext';
import { ApiErrors, BusyBar, PageHeading, Panel } from '../ui';
import MasterDialog from './MasterDialog';
import VisitTable from './VisitTable';

export default function Reception() {
  const { patients, doctors, errors, loading, reload } = useHospital();
  const [patient, setPatient] = useState(null);
  const [doctor, setDoctor] = useState(null);
  const [reason, setReason] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [dialog, setDialog] = useState(null);
  const [created, setCreated] = useState(null);
  const { run, busy } = useOperation();
  const activeDoctors = useMemo(() => doctors.filter(row => row.isActive !== false), [doctors]);
  const currentPatient = patients.find(row => row._id === patient?._id) || null;
  const currentDoctor = activeDoctors.find(row => row._id === doctor?._id) || null;
  const submit = async event => {
    event.preventDefault();
    const result = await run(() => createVisit({ patientId: idOf(currentPatient), doctorId: idOf(currentDoctor), reason, symptoms }), 'Đã tạo lượt khám trên BE.');
    if (result) {
      rememberVisit(idOf(result.data));
      setCreated(result.data);
      setReason(''); setSymptoms(''); reload();
    }
  };
  return <>
    <PageHeading title="Tiếp nhận bệnh nhân" description="Tìm hồ sơ có sẵn, chọn bác sĩ và tạo lượt khám." action={<Button variant="outlined" onClick={() => setDialog({ type: 'new' })}>Thêm bệnh nhân</Button>} />
    <BusyBar /><ApiErrors names={['patients', 'doctors']} />
    {created && <Alert severity="success" sx={{ mb: 3 }} onClose={() => setCreated(null)}>
      Lượt khám <strong>{idOf(created)}</strong> đã được lưu, trạng thái chờ khám.
      <Button component={Link} size="small" to={`/nurse/visits/${idOf(created)}`} sx={{ ml: 1 }}>Mở phần dấu hiệu sinh tồn</Button>
    </Alert>}
    <Panel sx={{ mb: 4 }}>
      <Typography variant="h6" mb={2}>Thông tin tiếp nhận</Typography>
      <Box component="form" onSubmit={submit}>
        <Grid container spacing={2.5}>
          <Grid item xs={12} md={6}>
            <Autocomplete options={patients} value={currentPatient} disabled={busy || loading || Boolean(errors.patients)}
              isOptionEqualToValue={(a, b) => a._id === b._id}
              getOptionLabel={row => `${row.patientCode || ''} · ${row.fullName || ''}${row.phone ? ` · ${row.phone}` : ''}`}
              onChange={(_, value) => setPatient(value)} noOptionsText="Chưa có hồ sơ phù hợp. Thêm bệnh nhân trước khi tạo lượt khám."
              renderInput={params => <TextField {...params} label="Tìm theo mã, tên hoặc số điện thoại" required />} />
            {currentPatient && <Stack direction="row" alignItems="center" justifyContent="space-between" mt={1}>
              <Typography variant="body2" color="text.secondary">{currentPatient.gender || 'Chưa ghi giới tính'} · {currentPatient.phone || 'Chưa có số điện thoại'}</Typography>
              <Button size="small" disabled={busy} onClick={() => setDialog({ type: 'edit', patient: currentPatient })}>Sửa hồ sơ</Button>
            </Stack>}
          </Grid>
          <Grid item xs={12} md={6}>
            <Autocomplete options={activeDoctors} value={currentDoctor} disabled={busy || loading || Boolean(errors.doctors)}
              isOptionEqualToValue={(a, b) => a._id === b._id}
              getOptionLabel={row => `${row.doctorCode || ''} · ${row.fullName || ''} · ${row.specialty || ''}`}
              onChange={(_, value) => setDoctor(value)} noOptionsText="Chưa có bác sĩ đang hoạt động. Kiểm tra danh mục bác sĩ."
              renderInput={params => <TextField {...params} label="Bác sĩ phụ trách" required />} />
          </Grid>
          <Grid item xs={12}><TextField label="Lý do khám" fullWidth required multiline minRows={2} value={reason} onChange={event => setReason(event.target.value)} disabled={busy} inputProps={{ maxLength: 1000 }} /></Grid>
          <Grid item xs={12}><TextField label="Triệu chứng do người đến khám cung cấp" fullWidth multiline minRows={2} value={symptoms} onChange={event => setSymptoms(event.target.value)} disabled={busy} inputProps={{ maxLength: 5000 }} /></Grid>
          <Grid item xs={12}><Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }}>
            <Button type="submit" variant="contained" size="large" disabled={busy || loading || !currentPatient || !currentDoctor || !reason.trim()}>{busy ? 'Đang tạo lượt khám…' : 'Tạo lượt khám'}</Button>
            <Typography variant="body2" color="text.secondary">Không yêu cầu người khám trực tiếp có tài khoản đăng nhập.</Typography>
          </Stack></Grid>
        </Grid>
      </Box>
    </Panel>
    <VisitTable area="nurse" title="Lượt khám đã tiếp nhận" />
    {dialog && <MasterDialog type="patients" initial={dialog.patient} onClose={() => setDialog(null)} onSaved={setPatient} />}
  </>;
}
