import { useAuth } from '../auth/AuthProvider';
import { canReceivePatients } from './access';
import React, { useCallback, useState } from 'react';
import { Accordion, AccordionDetails, AccordionSummary, Alert, Autocomplete, Box, Button, Divider, MenuItem, Pagination, Stack, TextField, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { get, send, listPatients, linesOf, idOf } from './api';
import { VITAL_FIELDS } from '../workflow/api';
import { AllergySummary, ErrorNotice, Flag, FormDialog, labelOf, Loading, PageTitle, Panel, PrescriptionDetails, ResultValue, Status, Text, useNotify, useRead, useWrite, date } from './ui';

const states = [['unknown', 'Chưa xác định'], ['none', 'Đã xác nhận không có'], ['known', 'Có ghi nhận']];
export function HistoryEditor({ patient, record, onClose, onSaved }) {
  const [form, setForm] = useState({ medicalHistory: record?.medicalHistory || '', allergiesStatus: record?.allergiesStatus || 'unknown', allergies: (record?.allergies || []).join('\n'), chronicStatus: record?.chronicStatus || 'unknown', chronicConditions: (record?.chronicConditions || []).join('\n'), familyHistory: record?.familyHistory || '', notes: record?.notes || '', correctionReason: '' });
  const write = useWrite(), notify = useNotify();
  const set = key => value => setForm(previous => ({ ...previous, [key]: value }));
  const submit = async event => {
    event.preventDefault();
    const payload = await write.run(() => send(`/patients/${patient._id}/history`, 'PUT', { ...form, allergies: form.allergiesStatus === 'known' ? linesOf(form.allergies) : [], chronicConditions: form.chronicStatus === 'known' ? linesOf(form.chronicConditions) : [], expectedVersion: record ? record.version : null }));
    if (payload) { notify('Đã lưu tiền sử, dị ứng và bệnh nền.'); onSaved(payload.data); onClose(); }
  };
  return <FormDialog title="Tiền sử bệnh, dị ứng và bệnh nền" onClose={onClose} onSubmit={submit} busy={write.busy} error={write.failure} maxWidth="md">
    <Typography fontWeight={650}>{patient.fullName} · {patient.patientCode}</Typography>
    <Text label="Tiền sử bệnh và điều trị trước đây" value={form.medicalHistory} onChange={set('medicalHistory')} rows={3} maxLength={5000} disabled={write.busy} />
    <TextField select label="Thông tin dị ứng" value={form.allergiesStatus} onChange={event => set('allergiesStatus')(event.target.value)} disabled={write.busy}>{states.map(([key, label]) => <MenuItem key={key} value={key}>{label}</MenuItem>)}</TextField>
    {form.allergiesStatus === 'known' && <Text label="Các dị ứng đã ghi nhận" value={form.allergies} onChange={set('allergies')} rows={2} required maxLength={10000} helperText="Mỗi dòng một mục, tối đa 50 mục." disabled={write.busy} />}
    <TextField select label="Thông tin bệnh nền" value={form.chronicStatus} onChange={event => set('chronicStatus')(event.target.value)} disabled={write.busy}>{states.map(([key, label]) => <MenuItem key={key} value={key}>{label}</MenuItem>)}</TextField>
    {form.chronicStatus === 'known' && <Text label="Các bệnh nền đã ghi nhận" value={form.chronicConditions} onChange={set('chronicConditions')} rows={2} required maxLength={10000} helperText="Mỗi dòng một mục, tối đa 50 mục." disabled={write.busy} />}
    <Text label="Tiền sử gia đình" value={form.familyHistory} onChange={set('familyHistory')} rows={2} disabled={write.busy} />
    <Text label="Ghi chú hồ sơ" value={form.notes} onChange={set('notes')} rows={2} disabled={write.busy} />
    {record && <Text label="Lý do cập nhật hồ sơ" value={form.correctionReason} onChange={set('correctionReason')} rows={2} maxLength={1000} required disabled={write.busy} />}
  </FormDialog>;
}
export function HistorySummary({ record }) {
  return <Stack spacing={2}>
    <AllergySummary history={record} />
    <Typography sx={{ whiteSpace: 'pre-wrap' }}><strong>Tiền sử bệnh:</strong> {record?.medicalHistory || 'Chưa ghi nhận'}</Typography>
    <Typography><strong>Bệnh nền:</strong> {!record || record.chronicStatus === 'unknown' ? 'Chưa xác định' : record.chronicStatus === 'none' ? 'Đã xác nhận không có' : record.chronicConditions.join('; ')}</Typography>
    {record?.familyHistory && <Typography sx={{ whiteSpace: 'pre-wrap' }}><strong>Tiền sử gia đình:</strong> {record.familyHistory}</Typography>}
    {record?.notes && <Typography sx={{ whiteSpace: 'pre-wrap' }}><strong>Ghi chú:</strong> {record.notes}</Typography>}
    {record?.history?.length > 0 && <Accordion variant="outlined"><AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography>Lịch sử cập nhật hồ sơ ({record.history.length})</Typography></AccordionSummary><AccordionDetails><Stack spacing={2}>{[...record.history].reverse().map((entry, i) => <Box key={i} sx={{ p: 2, bgcolor: '#f5f8fb', borderRadius: 2 }}>
      <Typography variant="body2" color="text.secondary">{date(entry.at)}</Typography><Typography><strong>Lý do:</strong> {entry.reason}</Typography>
      <Typography sx={{ whiteSpace: 'pre-wrap' }}>Tiền sử trước khi sửa: {entry.previous.medicalHistory || 'Chưa ghi nhận'}</Typography>
      <Typography>Dị ứng trước khi sửa: {entry.previous.allergiesStatus === 'known' ? entry.previous.allergies.join('; ') : states.find(([key]) => key === entry.previous.allergiesStatus)?.[1]}</Typography>
      <Typography>Bệnh nền trước khi sửa: {entry.previous.chronicStatus === 'known' ? entry.previous.chronicConditions.join('; ') : states.find(([key]) => key === entry.previous.chronicStatus)?.[1]}</Typography>
    </Box>)}</Stack></AccordionDetails></Accordion>}
  </Stack>;
}
export function Timeline({ patientId }) {
  const [page, setPage] = useState(1);
  const load = useCallback(signal => get(`/patients/${patientId}/timeline?page=${page}&limit=10`, signal), [patientId, page]);
  const resource = useRead(load);
  return <Panel><Stack direction="row" alignItems="center" justifyContent="space-between" mb={2}><Typography variant="h6">Lịch sử khám và điều trị</Typography><Button onClick={resource.reload} disabled={resource.loading}>Tải lại lịch sử</Button></Stack>
    {resource.loading ? <Loading /> : resource.error ? <ErrorNotice error={resource.error} onRetry={resource.reload} /> : <Stack spacing={2}>
      {resource.data?.data.length === 0 && <Typography color="text.secondary">Bệnh nhân chưa có lượt khám.</Typography>}
      {resource.data?.data.map(visit => <Accordion key={visit._id} variant="outlined"><AccordionSummary expandIcon={<ExpandMoreIcon />}><Stack direction={{ xs: 'column', sm: 'row' }} gap={2} alignItems={{ sm: 'center' }}><Typography fontWeight={650}>{date(visit.createdAt || visit.examinedAt)}</Typography><Status value={visit.status} /><Typography variant="body2">{labelOf(visit.doctorId)}</Typography></Stack></AccordionSummary><AccordionDetails><Stack spacing={2}>
        <Button component={Link} to={`/care/visits/${visit._id}`} variant="outlined" sx={{ alignSelf: 'flex-start' }}>Mở hồ sơ lượt khám</Button>
        <Typography sx={{ whiteSpace: 'pre-wrap' }}><strong>Lý do khám:</strong> {visit.reason}</Typography>
        <Typography sx={{ whiteSpace: 'pre-wrap' }}><strong>Triệu chứng:</strong> {visit.symptoms || 'Chưa ghi nhận'}</Typography>
        <Typography><strong>Dấu hiệu sinh tồn đã ghi:</strong> {VITAL_FIELDS.filter(field => visit.vitals?.[field.key] !== undefined && visit.vitals?.[field.key] !== null).map(field => `${field.label}: ${visit.vitals[field.key]} ${field.unit}`).join('; ') || 'Chưa đo'}</Typography>
        {visit.clinical && <><Typography sx={{ whiteSpace: 'pre-wrap' }}><strong>Ghi chú lâm sàng:</strong> {visit.clinical.clinicalNotes}</Typography><Typography sx={{ whiteSpace: 'pre-wrap' }}><strong>Chẩn đoán:</strong> {visit.clinical.diagnosis}</Typography></>}
        <Divider /><Typography fontWeight={650}>Điều trị</Typography><PrescriptionDetails prescription={visit.prescription} />
        <Divider /><Typography fontWeight={650}>Xét nghiệm</Typography>
        {visit.labs.length ? visit.labs.map(order => <Box key={order._id}><Stack direction="row" gap={1} alignItems="center"><Typography>{order.testSnapshot.testName}</Typography><Status value={order.status} /></Stack>{order.result && <><ResultValue result={order.result} snapshot={order.testSnapshot} /><Flag order={order} /></>}</Box>) : <Typography color="text.secondary">Chưa có chỉ định xét nghiệm.</Typography>}
        <Typography fontWeight={650}>Chẩn đoán hình ảnh</Typography>
        {visit.imaging.length ? visit.imaging.map(order => <Box key={order._id}><Stack direction="row" gap={1}><Typography>{order.service.name}</Typography><Status value={order.status} /></Stack>{order.result && <Typography sx={{ whiteSpace: 'pre-wrap' }}>{order.result.conclusion}</Typography>}</Box>) : <Typography color="text.secondary">Chưa có chỉ định hình ảnh.</Typography>}
        <Typography fontWeight={650}>Lịch tái khám liên quan</Typography>
        {visit.followUps.length ? visit.followUps.map(item => <Stack key={item._id} direction="row" gap={1} flexWrap="wrap" alignItems="center"><Typography>{date(item.startAt)}</Typography><Status value={item.status} />{item.newVisitId && <Button component={Link} to={`/care/visits/${idOf(item.newVisitId)}`}>Mở lượt tái khám</Button>}</Stack>) : <Typography color="text.secondary">Chưa có lịch tái khám.</Typography>}
      </Stack></AccordionDetails></Accordion>)}
      <Pagination count={Math.max(1, resource.data?.pagination.totalPages || 1)} page={page} onChange={(_, value) => setPage(value)} />
    </Stack>}
  </Panel>;
}
function PatientRecord({ patientId }) {
  const [editing, setEditing] = useState(false);
  const load = useCallback(signal => get(`/patients/${patientId}/history`, signal), [patientId]), resource = useRead(load);
  if (resource.loading) return <Loading />;
  if (resource.error) return <ErrorNotice error={resource.error} onRetry={resource.reload} />;
  const patient = resource.data.patient, record = resource.data.data;
  return <Stack spacing={3}>
    <Panel><Stack direction={{ xs: 'column', sm: 'row' }} gap={2} alignItems={{ sm: 'center' }} justifyContent="space-between" mb={2}><Box><Typography variant="h6">{patient.fullName}</Typography><Typography color="text.secondary">{patient.patientCode} · {patient.phone || 'Chưa ghi số điện thoại'}</Typography></Box><Button variant="contained" onClick={() => setEditing(true)}>Cập nhật tiền sử</Button></Stack><HistorySummary record={record} /></Panel>
    <Timeline key={patientId} patientId={patientId} />
    {editing && <HistoryEditor patient={patient} record={record} onClose={() => setEditing(false)} onSaved={resource.reload} />}
  </Stack>;
}
export default function Patients() {
  const { patientId } = useParams(), navigate = useNavigate();
  const {role}=useAuth(); const clinicalRole=['Admin','Doctor','HeadDoctor'].includes(role); const selectedPatient=patients => patients?.find(p=>p._id===patientId);
  const load = useCallback(signal => listPatients(signal), []), patients = useRead(load);
  return <Stack spacing={3}>
    <PageTitle title="Hồ sơ và quá trình điều trị" description="Tra cứu tiền sử, dị ứng, bệnh nền và các lượt khám của bệnh nhân." />
    <Panel><ErrorNotice error={patients.error} onRetry={patients.reload} /><Autocomplete options={patients.data || []} value={patients.data?.find(p => p._id === patientId) || null} loading={patients.loading} getOptionLabel={p => `${p.fullName} · ${p.patientCode} · ${p.phone || ''}`} isOptionEqualToValue={(a, b) => a._id === b._id} onChange={(_, p) => navigate(p ? `/care/patients/${p._id}` : '/care/patients')} renderInput={props => <TextField {...props} label="Chọn bệnh nhân" />} /></Panel>
    {patientId ? clinicalRole ? <PatientRecord key={patientId} patientId={patientId} /> : <Panel><Typography variant="h6">Thông tin tiếp nhận</Typography><Typography>{selectedPatient(patients.data)?.fullName} · {selectedPatient(patients.data)?.patientCode}</Typography><Typography>Số điện thoại: {selectedPatient(patients.data)?.phone || 'Chưa có'}</Typography>{canReceivePatients(role) && <Button component={Link} to="/care/reception">Mở tiếp nhận</Button>}</Panel> : <Alert severity="info">Chọn bệnh nhân để xem hồ sơ và lịch sử điều trị.</Alert>}
  </Stack>;
}
