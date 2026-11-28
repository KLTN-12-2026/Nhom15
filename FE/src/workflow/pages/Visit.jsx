import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Divider, Grid, Stack, Typography } from '@mui/material';
import { Link, useParams } from 'react-router-dom';
import { buildVitals, getVisit, rememberVisit, STATUS, updateStatus, updateVitals } from '../api';
import { useHospital, useOperation } from '../HospitalContext';
import { ConfirmDialog, EntityName, formatDate, PageHeading, Panel, StatusChip } from '../ui';
import VitalsForm from './VitalsForm';

export default function Visit({ area }) {
  const { id } = useParams();
  const { patients, doctors, reload } = useHospital();
  const [visit, setVisit] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [nextStatus, setNextStatus] = useState('');
  const { busy, run } = useOperation();
  const refresh = useCallback(async signal => {
    try {
      const result = await getVisit(id, signal);
      if (signal?.aborted) return;
      setVisit(result.data); setError(''); rememberVisit(id);
    } catch (failure) { if (!signal?.aborted) setError(failure.message); }
    finally { if (!signal?.aborted) setLoading(false); }
  }, [id]);
  useEffect(() => {
    const controller = new AbortController();
    setVisit(null); setError(''); setLoading(true);
    refresh(controller.signal);
    return () => controller.abort();
  }, [refresh]);

  const saveVitals = async values => {
    const result = await run(() => updateVitals(id, buildVitals(values, visit.vitals || {})), 'Đã lưu dấu hiệu sinh tồn.', () => refresh());
    if (result) { setVisit(result.data); reload(); }
  };
  const changeStatus = async () => {
    const result = await run(() => updateStatus(visit, nextStatus), 'Đã cập nhật trạng thái.', () => refresh());
    setNextStatus('');
    if (result) { setVisit(result.data); reload(); }
  };

  return <>
    <PageHeading title={area === 'nurse' ? 'Ghi nhận dấu hiệu sinh tồn' : 'Thông tin lượt khám'} description="Thông tin và thay đổi được tải, lưu trực tiếp qua API của BE." action={<Button component={Link} to={`/${area}`} variant="outlined">Về danh sách</Button>} />
    {loading && <Box textAlign="center" py={6}><CircularProgress aria-label="Đang tải lượt khám" /></Box>}
    {error && <Alert severity="error" sx={{ mb: 3 }} action={<Button color="inherit" onClick={() => refresh()} disabled={busy}>Tải lại</Button>}>{error}</Alert>}
    {visit && !loading && <Stack spacing={3}>
      <Panel>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={2} mb={2}>
          <Box><Typography variant="overline" color="text.secondary">Mã lượt khám</Typography><Typography sx={{ wordBreak: 'break-all' }} fontWeight={600}>{visit._id || id}</Typography></Box>
          <Stack direction="row" spacing={1} alignItems="center"><StatusChip value={visit.status} /><Button size="small" onClick={() => refresh()} disabled={busy}>Tải lại</Button></Stack>
        </Stack>
        <Divider sx={{ mb: 2 }} />
        <Grid container spacing={3}>
          <Grid item xs={12} sm={6}><Typography color="text.secondary" variant="body2" mb={1}>Bệnh nhân</Typography><EntityName value={visit.patientId} rows={patients} codeKey="patientCode" /></Grid>
          <Grid item xs={12} sm={6}><Typography color="text.secondary" variant="body2" mb={1}>Bác sĩ phụ trách</Typography><EntityName value={visit.doctorId} rows={doctors} codeKey="doctorCode" /></Grid>
          <Grid item xs={12} sm={6}><Typography color="text.secondary" variant="body2">Tiếp nhận</Typography><Typography>{formatDate(visit.createdAt || visit.examinedAt)}</Typography></Grid>
          <Grid item xs={12} sm={6}><Typography color="text.secondary" variant="body2">Cập nhật gần nhất</Typography><Typography>{formatDate(visit.updatedAt)}</Typography></Grid>
          <Grid item xs={12}><Typography color="text.secondary" variant="body2">Lý do khám</Typography><Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{visit.reason || '—'}</Typography></Grid>
          <Grid item xs={12}><Typography color="text.secondary" variant="body2">Triệu chứng đã ghi nhận khi tiếp nhận</Typography><Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{visit.symptoms || 'Chưa ghi nhận'}</Typography></Grid>
        </Grid>
      </Panel>
      <Panel><VitalsForm key={`${id}:${visit.updatedAt || ''}`} visit={visit} busy={busy || Boolean(error)} onSave={saveVitals} /></Panel>
      {area === 'doctor' && <Panel>
        <Typography variant="h6" mb={2}>Trạng thái khám</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          {visit.status === 'waiting' && <Button variant="contained" disabled={busy || Boolean(error)} onClick={() => setNextStatus('in_progress')}>Bắt đầu khám</Button>}
          {visit.status === 'in_progress' && <Button variant="contained" color="success" disabled={busy || Boolean(error)} onClick={() => setNextStatus('completed')}>Hoàn tất lượt khám</Button>}
          {['waiting', 'in_progress'].includes(visit.status) && <Button variant="outlined" color="error" disabled={busy || Boolean(error)} onClick={() => setNextStatus('cancelled')}>Hủy lượt khám</Button>}
          {['completed', 'cancelled'].includes(visit.status) && <Typography color="text.secondary">Lượt khám đã kết thúc và không chuyển ngược trạng thái.</Typography>}
        </Stack>
        <Stack direction={{ xs: 'column', sm: 'row' }} gap={2} sx={{ mt: 3 }}>
          <Button component={Link} to={`/care/visits/${id}`} variant="contained">Khám và điều trị đầy đủ</Button>
          <Button component={Link} to={`/clinical/visits/${id}`} variant="outlined">Khám lâm sàng và chẩn đoán</Button>
          <Button component={Link} to={`/labs/visits/${id}`} variant="outlined">Xét nghiệm của lượt khám</Button>
        </Stack>
        <Alert severity="info" sx={{ mt: 3 }}>Mở phần khám lâm sàng để lưu ghi chú và kết luận chẩn đoán; mở xét nghiệm để tạo chỉ định, nhập và xem kết quả.</Alert>
      </Panel>}
    </Stack>}
    <ConfirmDialog open={nextStatus} title={nextStatus === 'cancelled' ? 'Hủy lượt khám?' : `Chuyển sang ${STATUS[nextStatus]?.label || ''}?`} busy={busy} onClose={() => setNextStatus('')} onConfirm={changeStatus} color={nextStatus === 'cancelled' ? 'error' : 'primary'}>
      {nextStatus === 'in_progress' ? 'Bác sĩ bắt đầu xử lý lượt khám đang chờ.' : 'Thao tác cập nhật trạng thái sẽ khóa sau khi xác nhận. Kiểm tra dữ liệu cần lưu trước khi xác nhận.'}
    </ConfirmDialog>
  </>;
}