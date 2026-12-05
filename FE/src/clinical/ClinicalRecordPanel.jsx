import AiDiagnosisPanel from '../ai/AiDiagnosisPanel';
import React, { useEffect, useRef, useState } from 'react';
import { Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Divider, Stack, TextField, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { getClinicalRecord, LIMITS, saveClinicalRecord } from './api';

const formOf = record => ({ preliminaryDiagnosis: record?.preliminaryDiagnosis || '', clinicalNotes: record?.clinicalNotes || '', diagnosis: record?.diagnosis || '', correctionReason: '' });
const date = value => new Date(value).toLocaleString('vi-VN');

export default function ClinicalRecordPanel({ visit, disabled = false, onStateChange, onSaved, onVisitLoaded }) {
  const [revision, setRevision] = useState(0), [loaded, setLoaded] = useState(false), [loading, setLoading] = useState(true);
  const [record, setRecord] = useState(null), [serverVisit, setServerVisit] = useState(null), [form, setForm] = useState(formOf(null));
  const [error, setError] = useState(null), [busy, setBusy] = useState(false), [success, setSuccess] = useState(''), [confirmReload, setConfirmReload] = useState(false);
  const lock = useRef(false);
  const initial = formOf(record);
  const dirty = loaded && (form.preliminaryDiagnosis !== initial.preliminaryDiagnosis || form.clinicalNotes !== initial.clinicalNotes || form.diagnosis !== initial.diagnosis || Boolean(form.correctionReason));
  const editable = loaded && !loading && !disabled && visit.status === 'in_progress' && serverVisit?.status === 'in_progress'
    && Boolean(serverVisit.doctorId) && serverVisit.doctorId?.isActive !== false;

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(null); setSuccess('');
    getClinicalRecord(visit._id, controller.signal).then(payload => {
      if (controller.signal.aborted) return;
      setRecord(payload.data); setServerVisit(payload.visit); setForm(formOf(payload.data)); setLoaded(true);
      onVisitLoaded?.(payload.visit);
    }).catch(failure => { if (!controller.signal.aborted) { setError(failure); setLoaded(false); } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [visit._id, revision, onVisitLoaded]);
  useEffect(() => { onStateChange?.({ dirty, busy, loading, hasRecord: Boolean(record) && loaded }); }, [dirty, busy, loading, record, loaded, onStateChange]);
  useEffect(() => {
    if (!dirty) return undefined;
    const beforeUnload = event => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [dirty]);
  const reload = () => {
    if (lock.current) return;
    if (dirty) setConfirmReload(true);
    else setRevision(value => value + 1);
  };
  const change = key => event => { setForm(previous => ({ ...previous, [key]: event.target.value })); setSuccess(''); };
  const save = async event => {
    event.preventDefault();
    if (lock.current || !editable) return;
    lock.current = true; setBusy(true); setError(null); setSuccess('');
    try {
      const payload = await saveClinicalRecord(visit._id, record, form);
      setRecord(payload.data); setForm(formOf(payload.data));
      setSuccess('Đã lưu ghi chú khám và kết luận chẩn đoán.'); onSaved?.(payload.data);
    } catch (failure) { setError(failure); }
    finally { lock.current = false; setBusy(false); }
  };
  return <Box component="section" aria-labelledby="clinical-record-title">
    <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={1} mb={2}>
      <Box><Typography component="h2" variant="h6" id="clinical-record-title">Khám lâm sàng và chẩn đoán</Typography><Typography variant="body2" color="text.secondary">Ghi nhận nội dung bác sĩ khám và kết luận cho lượt khám này.</Typography></Box>
      <Button onClick={reload} disabled={busy || loading || disabled}>Xem bản mới</Button>
    </Stack>
    <AiDiagnosisPanel visit={visit} disabled={disabled || busy || loading} />
    {loading && <Stack direction="row" gap={1.5} alignItems="center" py={3}><CircularProgress size={24} aria-label="Đang tải thông tin khám" /><Typography>Đang tải thông tin khám…</Typography></Stack>}
    {error && <Alert severity="error" sx={{ mb: 2 }} action={!loaded ? <Button color="inherit" onClick={reload} disabled={busy || loading}>Thử lại</Button> : undefined}>{error.message}</Alert>}
    {error?.status === 409 && <Alert severity="warning" sx={{ mb: 2 }}>Thông tin hoặc trạng thái lượt khám đã thay đổi. Nội dung đang nhập vẫn được giữ. Chọn “Xem bản mới” để kiểm tra trước khi tiếp tục.</Alert>}
    {success && <Alert severity="success" role="status" sx={{ mb: 2 }}>{success}</Alert>}
    {loaded && !loading && <>
      {visit.status === 'waiting' && <Alert severity="info" sx={{ mb: 2 }}>Chọn “Bắt đầu khám” trước khi nhập ghi chú và chẩn đoán.</Alert>}
      {['completed', 'cancelled'].includes(visit.status) && <Alert severity="info" sx={{ mb: 2 }}>Lượt khám đã kết thúc. Thông tin khám được giữ để xem lại.</Alert>}
      {visit.status === 'in_progress' && !editable && !disabled && <Alert severity="warning" sx={{ mb: 2 }}>Chưa thể sửa thông tin. Vui lòng kiểm tra trạng thái lượt khám và bác sĩ phụ trách, sau đó chọn “Xem bản mới”.</Alert>}
      {!record && !editable && <Typography color="text.secondary">Lượt khám này chưa có ghi chú khám và kết luận chẩn đoán.</Typography>}
      {(record || editable) && <Box component="form" onSubmit={save}>
        <Stack spacing={2.5}>
          <TextField label="Ghi chú khám lâm sàng" required multiline minRows={4} fullWidth value={form.clinicalNotes} onChange={change('clinicalNotes')} disabled={busy || !editable} inputProps={{ maxLength: LIMITS.clinicalNotes }} helperText="Tình trạng người bệnh, kết quả thăm khám và nhận xét của bác sĩ. Tối đa 10.000 ký tự." />
          <TextField label="Chẩn đoán sơ bộ" multiline minRows={2} fullWidth value={form.preliminaryDiagnosis} onChange={change('preliminaryDiagnosis')} disabled={busy || !editable} inputProps={{ maxLength: 2000 }} helperText="Có thể lưu sơ bộ trước khi có kết quả xét nghiệm. Kết luận chẩn đoán cần có trước khi hoàn thành lượt khám." />
          <TextField label="Kết luận chẩn đoán" multiline minRows={3} fullWidth value={form.diagnosis} onChange={change('diagnosis')} disabled={busy || !editable} inputProps={{ maxLength: LIMITS.diagnosis }} helperText="Kết luận do bác sĩ nhập cho lượt khám. Tối đa 2.000 ký tự." />
          {record && editable && <TextField label="Lý do chỉnh sửa" required multiline minRows={2} fullWidth value={form.correctionReason} onChange={change('correctionReason')} disabled={busy} inputProps={{ maxLength: LIMITS.correctionReason }} helperText="Nhập khi thay đổi nội dung đã lưu. Bản cũ được giữ trong lịch sử." />}
          <Stack direction={{ xs: 'column', sm: 'row' }} gap={2} alignItems={{ sm: 'center' }} justifyContent="space-between">
            <Typography variant="body2" color="text.secondary">{record ? `Đã ghi nhận lúc ${date(record.recordedAt)}` : 'Chưa lưu thông tin khám'}{dirty ? ' · Có nội dung chưa lưu' : ''}</Typography>
            {editable && <Button variant="contained" type="submit" disabled={busy || !dirty}>{busy ? 'Đang lưu…' : 'Lưu ghi chú và chẩn đoán'}</Button>}
          </Stack>
        </Stack>
      </Box>}
      {record?.history?.length > 0 && <><Divider sx={{ my: 3 }} /><Accordion variant="outlined" disableGutters sx={{ '&:before': { display: 'none' } }}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography fontWeight={650}>Lịch sử chỉnh sửa ({record.history.length})</Typography></AccordionSummary>
        <AccordionDetails><Stack spacing={2}>{[...record.history].reverse().map(entry => <Box key={entry.version} sx={{ p: 2, bgcolor: '#f5f8fb', borderRadius: 2 }}>
          <Typography variant="body2" color="text.secondary" mb={1}>Thay đổi lúc {date(entry.changedAt)} · Bác sĩ: {serverVisit.doctorId?.fullName || 'Chưa có thông tin'}</Typography>
          <Typography fontWeight={650}>Ghi chú trước khi sửa</Typography><Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', mb: 1.5 }}>{entry.clinicalNotes}</Typography>
          <Typography>Chẩn đoán sơ bộ trước khi sửa: {entry.preliminaryDiagnosis || '—'}</Typography><Typography fontWeight={650}>Chẩn đoán trước khi sửa</Typography><Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', mb: 1.5 }}>{entry.diagnosis}</Typography>
          <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}><strong>Lý do chỉnh sửa:</strong> {entry.correctionReason}</Typography>
        </Box>)}</Stack></AccordionDetails>
      </Accordion></>}
    </>}
    <Dialog open={confirmReload} onClose={() => setConfirmReload(false)} fullWidth maxWidth="xs" aria-labelledby="clinical-reload-title">
      <DialogTitle id="clinical-reload-title">Xem dữ liệu mới nhất?</DialogTitle><DialogContent>Nội dung chưa lưu sẽ được thay bằng bản đang lưu trên máy chủ. Bạn có thể chọn quay lại để sao chép nội dung trước.</DialogContent>
      <DialogActions><Button onClick={() => setConfirmReload(false)}>Quay lại</Button><Button onClick={() => { setConfirmReload(false); setRevision(value => value + 1); }} variant="contained">Xem bản mới và đặt lại nội dung</Button></DialogActions>
    </Dialog>
  </Box>;
}