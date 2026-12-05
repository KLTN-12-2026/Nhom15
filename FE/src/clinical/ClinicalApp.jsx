import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Container, CssBaseline, Dialog, DialogActions, DialogContent, DialogTitle, Grid, MenuItem, Pagination, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, ThemeProvider, Typography, createTheme } from '@mui/material';
import { Link, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { getVisit, listVisits, STATUS, updateStatus, validId, VITAL_FIELDS } from '../workflow/api';
import ClinicalRecordPanel from './ClinicalRecordPanel';

const theme = createTheme({
  palette: { primary: { main: '#087fae', dark: '#07587b' }, background: { default: '#f4f7fb' }, text: { primary: '#17344a', secondary: '#617585' } },
  typography: { fontFamily: '"Roboto", "Arial", sans-serif', h4: { fontSize: '1.7rem' } },
  shape: { borderRadius: 10 },
  components: {
    MuiButton: { styleOverrides: { root: { textTransform: 'none', fontWeight: 650 } } },
    MuiInputBase: { styleOverrides: { input: { boxSizing: 'content-box !important' } } },
    MuiTableCell: { styleOverrides: { head: { backgroundColor: '#eff6fa', color: '#31566e', fontWeight: 700 }, root: { padding: '15px 16px' } } }
  }
});
const Panel = ({ children, ...props }) => <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderRadius: 3 }} {...props}>{children}</Paper>;
const date = value => value ? new Date(value).toLocaleString('vi-VN') : '—';
const nameOf = value => value?.fullName || 'Chưa có thông tin';
const initialMeta = { loading: true, busy: false, dirty: false, hasRecord: false };

function VisitList() {
  const navigate = useNavigate();
  const [status, setStatus] = useState('in_progress'), [page, setPage] = useState(1), [revision, setRevision] = useState(0);
  const [resource, setResource] = useState({ loading: true, error: '', data: [], pages: 1 });
  const [search, setSearch] = useState(''), [visitId, setVisitId] = useState(''), [idError, setIdError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setResource({ loading: true, error: '', data: [], pages: 1 });
    listVisits({ status, page }, controller.signal).then(payload => {
      if (!controller.signal.aborted) setResource({ loading: false, error: '', data: payload.data, pages: Math.max(1, payload.pagination?.totalPages || 1) });
    }).catch(error => { if (!controller.signal.aborted) setResource({ loading: false, error: error.message, data: [], pages: 1 }); });
    return () => controller.abort();
  }, [status, page, revision]);
  const rows = resource.data.filter(visit => `${nameOf(visit.patientId)} ${visit.patientId?.patientCode || ''} ${visit._id}`.toLocaleLowerCase('vi-VN').includes(search.trim().toLocaleLowerCase('vi-VN')));
  const open = event => {
    event.preventDefault();
    if (!validId(visitId.trim())) { setIdError('Vui lòng nhập mã lượt khám gồm 24 ký tự.'); return; }
    navigate(`/clinical/visits/${visitId.trim().toLowerCase()}`);
  };
  return <Stack spacing={3}>
    <Box><Typography variant="h4" component="h1" fontWeight={750}>Khám lâm sàng và chẩn đoán</Typography><Typography color="text.secondary" mt={1}>Chọn lượt khám để ghi chú, lưu kết luận và xem lại lịch sử chỉnh sửa.</Typography></Box>
    <Panel><Stack component="form" onSubmit={open} direction={{ xs: 'column', sm: 'row' }} gap={2}>
      <TextField label="Mở lượt khám theo mã" value={visitId} onChange={event => { setVisitId(event.target.value); setIdError(''); }} error={Boolean(idError)} helperText={idError || 'Dùng mã lượt khám nếu không thấy lượt cần tìm trong danh sách.'} fullWidth />
      <Button type="submit" variant="outlined" sx={{ whiteSpace: 'nowrap', alignSelf: { sm: 'flex-start' }, minHeight: 56 }}>Mở lượt khám</Button>
    </Stack></Panel>
    <Panel><Stack spacing={2.5}>
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={2}>
        <TextField select label="Trạng thái lượt khám" value={status} onChange={event => { setStatus(event.target.value); setPage(1); }} sx={{ minWidth: 210 }}>
          {Object.entries(STATUS).map(([value, item]) => <MenuItem key={value} value={value}>{item.label}</MenuItem>)}
        </TextField>
        <TextField label="Tìm tên, mã bệnh nhân hoặc mã lượt trong trang này" value={search} onChange={event => setSearch(event.target.value)} fullWidth />
        <Button onClick={() => setRevision(value => value + 1)} disabled={resource.loading} sx={{ whiteSpace: 'nowrap' }}>Tải lại danh sách</Button>
      </Stack>
      {resource.loading ? <Box textAlign="center" py={4}><CircularProgress aria-label="Đang tải danh sách lượt khám" /></Box> : resource.error ? <Alert severity="error">{resource.error}</Alert> : rows.length === 0 ? <Box textAlign="center" py={4}><Typography variant="h6">Chưa có lượt khám phù hợp</Typography><Typography color="text.secondary" mt={1}>Đổi trạng thái để tìm lượt khám hoặc mở bằng mã ở phía trên.</Typography></Box> : <>
        <TableContainer><Table aria-label="Lượt khám lâm sàng"><TableHead><TableRow><TableCell>Bệnh nhân</TableCell><TableCell>Bác sĩ phụ trách</TableCell><TableCell>Tiếp nhận</TableCell><TableCell>Trạng thái</TableCell><TableCell>Thao tác</TableCell></TableRow></TableHead>
          <TableBody>{rows.map(visit => <TableRow key={visit._id}>
            <TableCell><Typography fontWeight={650}>{nameOf(visit.patientId)}</Typography><Typography variant="caption" color="text.secondary">{visit.patientId?.patientCode || '—'}</Typography></TableCell>
            <TableCell>{nameOf(visit.doctorId)}</TableCell><TableCell sx={{ whiteSpace: 'nowrap' }}>{date(visit.createdAt || visit.examinedAt)}</TableCell><TableCell>{STATUS[visit.status]?.label || '—'}</TableCell>
            <TableCell><Button component={Link} to={`/clinical/visits/${visit._id}`} sx={{ whiteSpace: 'nowrap' }}>Mở hồ sơ khám</Button></TableCell>
          </TableRow>)}</TableBody>
        </Table></TableContainer><Pagination count={resource.pages} page={page} onChange={(_, value) => setPage(value)} />
      </>}
    </Stack></Panel>
  </Stack>;
}

function ClinicalVisit() {
  const { visitId: rawVisitId } = useParams();
  const visitId = rawVisitId.toLowerCase();
  const [visit, setVisit] = useState(null), [error, setError] = useState(''), [loading, setLoading] = useState(true), [busy, setBusy] = useState(false);
  const [meta, setMeta] = useState(initialMeta), [confirmComplete, setConfirmComplete] = useState(false);
  const statusLock = useRef(false);
  const receiveMeta = useCallback(value => setMeta(value), []);
  const receiveVisit = useCallback(value => setVisit(value), []);
  const refresh = useCallback(async signal => {
    try { const payload = await getVisit(visitId, signal); if (!signal?.aborted) { setVisit(payload.data); setError(''); } }
    catch (failure) { if (!signal?.aborted) setError(failure.message); }
    finally { if (!signal?.aborted) setLoading(false); }
  }, [visitId]);
  useEffect(() => {
    const controller = new AbortController(); setVisit(null); setLoading(true); setMeta(initialMeta);
    refresh(controller.signal); return () => controller.abort();
  }, [refresh]);
  const changeStatus = async status => {
    if (statusLock.current || busy || meta.busy || meta.dirty || meta.loading || (status === 'completed' && !meta.hasRecord)) return;
    statusLock.current = true;
    setBusy(true); setError('');
    try {
      const payload = await updateStatus(visit, status);
      setMeta(initialMeta); setVisit(previous => ({ ...previous, ...payload.data, patientId: previous.patientId, doctorId: previous.doctorId }));
      setConfirmComplete(false);
    } catch (failure) { setError(failure.message); }
    finally { statusLock.current = false; setBusy(false); }
  };
  const doctorActive = visit?.doctorId && visit.doctorId.isActive !== false;
  return <Stack spacing={3}>
    <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={2}><Box><Typography component="h1" variant="h4" fontWeight={750}>Hồ sơ khám lâm sàng</Typography><Typography color="text.secondary" sx={{ mt: 1, overflowWrap: 'anywhere' }}>Lượt khám: {visitId}</Typography></Box><Button component={Link} to="/clinical" disabled={busy || meta.busy}>Về danh sách</Button></Stack>
    {loading && <Box textAlign="center" py={5}><CircularProgress aria-label="Đang tải lượt khám" /></Box>}
    {error && <Alert severity="error" action={<Button color="inherit" onClick={() => refresh()} disabled={busy || meta.busy}>Kiểm tra lại lượt khám</Button>}>{error}</Alert>}
    {visit && visit._id === visitId && !loading && <>
      <Panel><Grid container spacing={2.5}>
        <Grid item xs={12} sm={6}><Typography variant="body2" color="text.secondary">Bệnh nhân</Typography><Typography fontWeight={650} mt={0.5}>{nameOf(visit.patientId)}</Typography><Typography variant="body2" color="text.secondary">{visit.patientId?.patientCode || '—'}</Typography></Grid>
        <Grid item xs={12} sm={6}><Typography variant="body2" color="text.secondary">Bác sĩ phụ trách</Typography><Typography fontWeight={650} mt={0.5}>{nameOf(visit.doctorId)}</Typography><Typography variant="body2" color="text.secondary">{visit.doctorId?.specialty || '—'}</Typography></Grid>
        <Grid item xs={12} sm={6}><Typography variant="body2" color="text.secondary">Trạng thái</Typography><Typography mt={0.5}>{STATUS[visit.status]?.label || '—'}</Typography></Grid>
        <Grid item xs={12} sm={6}><Typography variant="body2" color="text.secondary">Tiếp nhận</Typography><Typography mt={0.5}>{date(visit.createdAt || visit.examinedAt)}</Typography></Grid>
        <Grid item xs={12}><Typography variant="body2" color="text.secondary">Lý do khám</Typography><Typography sx={{ mt: 0.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{visit.reason || '—'}</Typography></Grid>
        <Grid item xs={12}><Typography variant="body2" color="text.secondary">Triệu chứng khi tiếp nhận</Typography><Typography sx={{ mt: 0.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{visit.symptoms || 'Chưa ghi nhận'}</Typography></Grid>
      </Grid></Panel>
      <Panel><Typography variant="h6" component="h2" mb={2}>Dấu hiệu sinh tồn đã ghi nhận</Typography>
        <Grid container spacing={2}>{VITAL_FIELDS.map(field => <Grid item xs={6} sm={3} key={field.key}><Typography variant="body2" color="text.secondary">{field.label}</Typography><Typography fontWeight={650} mt={0.5}>{visit.vitals?.[field.key] === undefined || visit.vitals?.[field.key] === null ? 'Chưa đo' : `${visit.vitals[field.key]} ${field.unit}`}</Typography></Grid>)}</Grid>
      </Panel>
      <Panel><ClinicalRecordPanel key={`${visitId}:${visit.status}`} visit={visit} disabled={busy || Boolean(error)} onStateChange={receiveMeta} onVisitLoaded={receiveVisit} /></Panel>
      <Panel><Typography component="h2" variant="h6" mb={2}>Thao tác lượt khám</Typography><Stack direction={{ xs: 'column', sm: 'row' }} gap={2}>
        {visit.status === 'waiting' && <Button variant="contained" onClick={() => changeStatus('in_progress')} disabled={busy || meta.busy || meta.loading || Boolean(error) || !doctorActive}>Bắt đầu khám</Button>}
        {visit.status === 'in_progress' && <Button variant="contained" color="success" onClick={() => setConfirmComplete(true)} disabled={busy || meta.busy || meta.loading || meta.dirty || !meta.hasRecord || Boolean(error)}>Hoàn tất lượt khám</Button>}
        <Button component={Link} to={`/labs/visits/${visitId}`} variant="outlined" disabled={busy || meta.busy}>Xét nghiệm của lượt khám</Button>
      </Stack>{visit.status === 'in_progress' && (!meta.hasRecord || meta.dirty) && <Typography variant="body2" color="text.secondary" mt={2}>Lưu ghi chú và chẩn đoán trước khi hoàn tất lượt khám.</Typography>}</Panel>
    </>}
    <Dialog open={confirmComplete} onClose={() => { if (!busy) setConfirmComplete(false); }} fullWidth maxWidth="xs" aria-labelledby="clinical-complete-title">
      <DialogTitle id="clinical-complete-title">Hoàn tất lượt khám?</DialogTitle><DialogContent>Ghi chú khám và chẩn đoán sẽ chuyển sang chế độ xem lại sau khi hoàn tất.</DialogContent><DialogActions><Button onClick={() => setConfirmComplete(false)} disabled={busy}>Quay lại</Button><Button variant="contained" onClick={() => changeStatus('completed')} disabled={busy || meta.busy || meta.dirty || !meta.hasRecord}>{busy ? 'Đang cập nhật…' : 'Xác nhận hoàn tất'}</Button></DialogActions>
    </Dialog>
  </Stack>;
}

export default function ClinicalApp() {
  return <ThemeProvider theme={theme}><CssBaseline /><Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
    <Box component="header" sx={{ bgcolor: '#fff', borderBottom: '1px solid #dce8ef' }}><Container maxWidth="xl"><Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} justifyContent="space-between" gap={1.5} py={2.5}>
      <Box component={Link} to="/clinical" sx={{ color: 'primary.dark', textDecoration: 'none' }}><Typography fontWeight={800}>Hospital Medical Smart</Typography><Typography variant="body2" color="text.secondary">Khám lâm sàng và chẩn đoán</Typography></Box>
      <Stack direction="row" gap={1}><Button component={Link} to="/care">Khám và điều trị</Button><Button component={Link} to="/labs">Xét nghiệm</Button><Button component={Link} to="/">Trang chủ</Button></Stack>
    </Stack></Container></Box>
    <Container component="main" maxWidth="xl" sx={{ py: { xs: 3, md: 4 } }}><Routes>
      <Route path="/clinical" element={<VisitList />} /><Route path="/clinical/visits/:visitId" element={<ClinicalVisit />} />
      <Route path="*" element={<Alert severity="info">Không tìm thấy trang khám lâm sàng. <Link to="/clinical">Về danh sách</Link></Alert>} />
    </Routes></Container>
  </Box></ThemeProvider>;
}