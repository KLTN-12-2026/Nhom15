import { useAuth } from '../auth/AuthProvider';
import { canReceivePatients } from './access';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Pagination, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { get, send, query, buildVitals, idOf } from './api';
import { AllergySummary, DataTable, ErrorNotice, Flag, FormDialog, Loading, PageTitle, Panel, Person, ResultValue, Status, Text, date, labelOf, useNotify, useRead, useWrite } from './ui';
import { HistoryEditor } from './Patients';
import { PrescriptionEditor } from './Prescriptions';
import { FollowUpEditor } from './FollowUps';
import { CreateImagingOrder, ImagingOrderDialog } from './Imaging';
import ClinicalRecordPanel from '../clinical/ClinicalRecordPanel';
import VitalsForm from '../workflow/pages/VitalsForm';
import CreateLabOrder from '../labs/CreateOrderDialog';
import LabOrderDialog from '../labs/OrderDialog';

export function Visits() {
  const { role } = useAuth();
  const [params] = useSearchParams();
  const scheduleId = params.get('doctorScheduleId') || '';
  const [page, setPage] = useState(1), [status, setStatus] = useState(params.get('status') || 'waiting'), [search, setSearch] = useState('');
  const load = useCallback(signal => get(`/visits?${query({ page, limit: 20, status, doctorScheduleId: scheduleId })}`, signal), [page, status, scheduleId]), resource = useRead(load);
  const rows = (resource.data?.data || []).filter(v => `${labelOf(v.patientId)} ${v.patientId?.patientCode || ''} ${labelOf(v.doctorId)}`.toLocaleLowerCase('vi-VN').includes(search.trim().toLocaleLowerCase('vi-VN')));
  return <Stack spacing={3}><PageTitle title="Danh sách lượt khám" description="Mở hồ sơ để ghi chỉ số, khám bệnh, chỉ định và lập kế hoạch điều trị." action={canReceivePatients(role) && <Button component={Link} to="/care/reception" variant="contained">Tiếp nhận lượt mới</Button>} />
    <Panel><Stack direction={{ xs: 'column', sm: 'row' }} gap={2} mb={3}><TextField select label="Trạng thái khám" value={status} onChange={event => { setStatus(event.target.value); setPage(1); }} sx={{ minWidth: 190 }}><MenuItem value="">Tất cả</MenuItem><MenuItem value="waiting">Chờ khám</MenuItem><MenuItem value="in_progress">Đang khám</MenuItem><MenuItem value="completed">Hoàn thành</MenuItem><MenuItem value="cancelled">Đã hủy</MenuItem></TextField><TextField label="Tìm bệnh nhân hoặc bác sĩ trong trang này" value={search} onChange={event => setSearch(event.target.value)} fullWidth /><Button onClick={resource.reload}>Tải lại</Button></Stack>
      {resource.loading ? <Loading /> : resource.error ? <ErrorNotice error={resource.error} onRetry={resource.reload} /> : <><DataTable rows={rows} empty="Chưa có lượt khám phù hợp với bộ lọc." columns={[
        { key: 'patientId', label: 'Bệnh nhân', render: row => <Person value={row.patientId} /> }, { key: 'doctorId', label: 'Bác sĩ', render: row => <Person value={row.doctorId} /> }, { key: 'createdAt', label: 'Tiếp nhận', render: row => date(row.createdAt || row.examinedAt) }, { key: 'status', label: 'Trạng thái', render: row => <Status value={row.status} /> }, { key: 'actions', label: 'Thao tác', render: row => <Button component={Link} to={`/care/visits/${row._id}`}>Mở hồ sơ khám</Button> }
      ]} /><Pagination sx={{ mt: 3 }} count={Math.max(1, resource.data?.pagination.totalPages || 1)} page={page} onChange={(_, value) => setPage(value)} /></>}
    </Panel>
  </Stack>;
}
function SymptomsEditor({ visit, onClose, onSaved }) {
  const [symptoms, setSymptoms] = useState(visit.symptoms || ''), write = useWrite(), notify = useNotify();
  const submit = async event => {
    event.preventDefault(); const payload = await write.run(() => send(`/visits/${visit._id}/symptoms`, 'PATCH', { symptoms, expectedSymptoms: visit.symptoms || '' }));
    if (payload) { notify('Đã cập nhật triệu chứng.'); onSaved(); onClose(); }
  };
  return <FormDialog title="Cập nhật triệu chứng" onClose={onClose} onSubmit={submit} busy={write.busy} error={write.failure}><Text label="Triệu chứng đã ghi nhận" value={symptoms} onChange={setSymptoms} rows={4} maxLength={5000} disabled={write.busy} /></FormDialog>;
}
function Workspace({ visitId }) {
  const { role } = useAuth();
  const clinicalRole = ['Doctor','HeadDoctor','Admin'].includes(role);
  const allowedTabs = clinicalRole ? ['clinical','vitals','labs','imaging','prescription','results'] : role === 'Pharmacist' ? ['prescription'] : role === 'LaboratoryTechnician' ? ['labs','imaging'] : ['Nurse','HeadNurse'].includes(role) ? ['vitals','labs','imaging'] : ['vitals'];
  const [context, setContext] = useState(null), [loading, setLoading] = useState(true), [error, setError] = useState(''), [revision, setRevision] = useState(0);
  const [params] = useSearchParams();
  const firstTab = params.get('tab');
  const [tab, setTab] = useState(allowedTabs.includes(firstTab) ? firstTab : allowedTabs[0]), [dialog, setDialog] = useState(null), [confirm, setConfirm] = useState(null);
  const [clinicalMeta, setClinicalMeta] = useState({ busy: false, dirty: false }), [rxDirty, setRxDirty] = useState(false), [vitalsDirty, setVitalsDirty] = useState(false);
  const write = useWrite(), notify = useNotify(), navigate = useNavigate();
  const load = useCallback(async signal => {
    setLoading(true); setError('');
    try { const payload = await get(`/visits/${visitId}/context`, signal); if (!signal?.aborted) { setContext(payload.data); setRevision(value => value + 1); setClinicalMeta({ busy: false, dirty: false }); setRxDirty(false); setVitalsDirty(false); } }
    catch (failure) { if (!signal?.aborted) setError(failure.message); }
    finally { if (!signal?.aborted) setLoading(false); }
  }, [visitId]);
  useEffect(() => { const controller = new AbortController(); load(controller.signal); return () => controller.abort(); }, [load]);
  const reload = useCallback(() => load(), [load]);
  const receiveClinical = useCallback(value => setClinicalMeta(value), []), receiveRxDirty = useCallback(value => setRxDirty(value), []), receiveVitalsDirty = useCallback(value => setVitalsDirty(value), []);
  const receiveVisit = useCallback(value => setContext(old => old ? { ...old, visit: value } : old), []);
  const dirty = tab === 'clinical' ? clinicalMeta.dirty : tab === 'prescription' ? rxDirty : tab === 'vitals' ? vitalsDirty : false;
  const busy = write.busy || clinicalMeta.busy || loading;
  useEffect(() => { if (!dirty) return undefined; const leave = event => { event.preventDefault(); event.returnValue = ''; }; window.addEventListener('beforeunload', leave); return () => window.removeEventListener('beforeunload', leave); }, [dirty]);
  const changeTab = value => { if (busy) return; if (dirty) setConfirm({ type: 'tab', value }); else setTab(value); };
  const statusAction = async action => {
    const payload = await write.run(() => send(`/visits/${visitId}/${action}`, 'POST', {}));
    if (payload) { notify(action === 'start' ? 'Đã bắt đầu khám.' : 'Đã hoàn tất lượt khám.'); setConfirm(null); reload(); }
  };
  const saveVitals = async values => {
    const payload = await write.run(() => send(`/visits/${visitId}/vitals`, 'PATCH', { values: buildVitals(values, context.visit.vitals || {}), expectedVersion: context.visit.__v || 0 }));
    if (payload) { notify('Đã lưu dấu hiệu sinh tồn.'); setVitalsDirty(false); reload(); }
  };
  const confirmed = () => {
    const next = confirm; setConfirm(null);
    if (next.type === 'complete') { statusAction('complete'); return; }
    if (next.type === 'tab') { setClinicalMeta({ busy: false, dirty: false }); setRxDirty(false); setVitalsDirty(false); setTab(next.value); }
    if (next.type === 'reload') reload();
    if (next.type === 'back') navigate('/care');
  };
  if (!context && loading) return <Loading label="Đang mở hồ sơ khám" />;
  if (!context) return <ErrorNotice error={error} onRetry={reload} />;
  const { visit, booking, patientHistory, clinical, labs, imaging, prescription, followUps } = context, editable = ['waiting', 'in_progress'].includes(visit.status);
  const visibleTab = allowedTabs.includes(tab) ? tab : allowedTabs[0];
  const canComplete = clinicalRole && visit.status === 'in_progress' && clinical?.diagnosis && prescription?.status !== 'draft' && !dirty && !busy;
  return <Stack spacing={3}>
    <PageTitle title="Hồ sơ khám và điều trị" description={`${labelOf(visit.patientId)} · ${visit.patientId?.patientCode || 'Chưa có mã bệnh nhân'}`} action={<Button disabled={busy} onClick={() => dirty ? setConfirm({ type: 'back' }) : navigate('/care')}>Về danh sách lượt khám</Button>} />
    <ErrorNotice error={error} onRetry={() => dirty ? setConfirm({ type: 'reload' }) : reload()} /><ErrorNotice error={write.failure?.message} />
    <Panel><Stack direction={{ xs: 'column', sm: 'row' }} gap={3} justifyContent="space-between"><Stack spacing={1}><Person value={visit.patientId} /><Typography variant="body2">Bác sĩ: {labelOf(visit.doctorId)}</Typography>{booking && <Typography variant="body2">Phiếu đặt khám: {booking.bookingCode} · STT: {booking.queueNumber} · {booking.roomName}</Typography>}<Button component={Link} to={`/care/billing/visits/${visitId}`}>Xem chi phí và hóa đơn</Button><Typography variant="body2">Tiếp nhận: {date(visit.createdAt || visit.examinedAt)}</Typography><Box><Status value={visit.status} /></Box></Stack>
      <Stack spacing={1} alignItems={{ sm: 'flex-end' }}><Button component={Link} to={`/care/patients/${idOf(visit.patientId)}`} disabled={busy || dirty}>Hồ sơ và lịch sử bệnh nhân</Button><Button onClick={() => setDialog({ type: 'history' })} disabled={busy || dirty || !visit.patientId || !clinicalRole}>Cập nhật tiền sử</Button><Button onClick={() => dirty ? setConfirm({ type: 'reload' }) : reload()} disabled={busy}>Tải lại hồ sơ</Button></Stack>
    </Stack><Box mt={2}><AllergySummary history={patientHistory} /></Box></Panel>
    <Panel><Tabs value={visibleTab} onChange={(_, value) => changeTab(value)} variant="scrollable" scrollButtons="auto" aria-label="Các phần của lượt khám" sx={{ mb: 3 }}>
      {[['clinical', 'Khám và chẩn đoán'], ['vitals', 'Triệu chứng và chỉ số'], ['labs', 'Xét nghiệm'], ['imaging', 'Hình ảnh'], ['prescription', clinicalRole ? 'Kê đơn và điều trị' : 'Xem đơn thuốc'], ['results', 'Kết quả và tái khám']].filter(([value]) => allowedTabs.includes(value)).map(([value, label]) => <Tab key={value} value={value} label={label} disabled={busy} />)}
    </Tabs>
      {visibleTab === 'clinical' && <ClinicalRecordPanel key={`${visitId}:${visit.status}:${revision}`} visit={visit} disabled={write.busy || loading || Boolean(error)} onStateChange={receiveClinical} onSaved={reload} onVisitLoaded={receiveVisit} />}
      {visibleTab === 'vitals' && <Stack spacing={3}><Typography sx={{ whiteSpace: 'pre-wrap' }}><strong>Lý do khám:</strong> {visit.reason}</Typography><Typography sx={{ whiteSpace: 'pre-wrap' }}><strong>Triệu chứng:</strong> {visit.symptoms || 'Chưa ghi nhận'}</Typography>{editable && (clinicalRole || ['Nurse','HeadNurse'].includes(role)) && <Button variant="outlined" onClick={() => setDialog({ type: 'symptoms' })} disabled={busy || dirty}>Cập nhật triệu chứng</Button>}<VitalsForm key={`${visitId}:${visit.updatedAt}:${revision}`} visit={visit} busy={busy || Boolean(error) || (!clinicalRole && !['Nurse','HeadNurse'].includes(role))} onSave={saveVitals} onDirtyChange={receiveVitalsDirty} /></Stack>}
      {visibleTab === 'labs' && <Stack spacing={2}><Button variant="contained" onClick={() => setDialog({ type: 'new-lab' })} disabled={busy || !editable || !visit.doctorId || !clinicalRole} sx={{ alignSelf: 'flex-start' }}>Chỉ định xét nghiệm</Button><DataTable rows={labs} empty="Chưa có chỉ định xét nghiệm cho lượt khám này." columns={[
        { key: 'name', label: 'Xét nghiệm', render: row => row.testSnapshot.testName }, { key: 'status', label: 'Trạng thái', render: row => <Status value={row.status} /> }, { key: 'result', label: 'Kết quả', render: row => row.result ? <ResultValue result={row.result} snapshot={row.testSnapshot} /> : 'Chưa có' }, { key: 'flag', label: 'Đánh giá', render: row => <Flag order={row} /> }, { key: 'actions', label: 'Thao tác', render: row => <Button onClick={() => setDialog({ type: 'lab-result', id: row._id })}>{row.status === 'pending' ? 'Nhập kết quả' : 'Xem kết quả'}</Button> }
      ]} /></Stack>}
      {visibleTab === 'imaging' && <Stack spacing={2}><Button variant="contained" onClick={() => setDialog({ type: 'new-imaging' })} disabled={busy || !editable || !visit.doctorId || !clinicalRole} sx={{ alignSelf: 'flex-start' }}>Chỉ định hình ảnh</Button><DataTable rows={imaging} empty="Chưa có chỉ định chẩn đoán hình ảnh." columns={[
        { key: 'name', label: 'Dịch vụ', render: row => row.service.name }, { key: 'status', label: 'Trạng thái', render: row => <Status value={row.status} /> }, { key: 'result', label: 'Kết luận', render: row => row.result?.conclusion || 'Chưa có' }, { key: 'actions', label: 'Thao tác', render: row => <Button onClick={() => setDialog({ type: 'imaging-result', id: row._id })}>{row.status === 'pending' ? 'Nhập kết quả' : 'Xem kết quả'}</Button> }
      ]} /></Stack>}
      {visibleTab === 'prescription' && <PrescriptionEditor key={`${visitId}:${prescription?.version ?? 'new'}:${revision}`} visit={visit} record={prescription} patientHistory={patientHistory} onSaved={reload} onDirtyChange={receiveRxDirty} disabled={write.busy || loading || Boolean(error) || !clinicalRole} />}
      {visibleTab === 'results' && <Stack spacing={3}>
        {labs.some(order => order.isAbnormal === true) && <Alert severity="warning">Có kết quả xét nghiệm bất thường cần được bác sĩ lưu ý.</Alert>}
        <Typography variant="h6">Kết quả xét nghiệm</Typography><DataTable rows={labs} columns={[{ key: 'name', label: 'Xét nghiệm', render: row => row.testSnapshot.testName }, { key: 'status', label: 'Trạng thái', render: row => <Status value={row.status} /> }, { key: 'value', label: 'Kết quả', render: row => row.result ? <ResultValue result={row.result} snapshot={row.testSnapshot} /> : 'Chưa có' }, { key: 'flag', label: 'Đánh giá', render: row => <Flag order={row} /> }]} />
        <Typography variant="h6">Kết quả hình ảnh</Typography><DataTable rows={imaging} columns={[{ key: 'name', label: 'Dịch vụ', render: row => row.service.name }, { key: 'status', label: 'Trạng thái', render: row => <Status value={row.status} /> }, { key: 'value', label: 'Kết luận', render: row => row.result?.conclusion || 'Chưa có' }]} />
        <Stack direction="row" alignItems="center" justifyContent="space-between"><Typography variant="h6">Lịch tái khám</Typography><Button variant="outlined" onClick={() => setDialog({ type: 'follow-up' })} disabled={busy || !['in_progress', 'completed'].includes(visit.status)}>Hẹn tái khám</Button></Stack><DataTable rows={followUps} columns={[{ key: 'startAt', label: 'Ngày giờ', render: row => date(row.startAt) }, { key: 'reason', label: 'Nội dung' }, { key: 'status', label: 'Trạng thái', render: row => <Status value={row.status} /> }, { key: 'next', label: 'Liên kết', render: row => row.newVisitId ? <Button component={Link} to={`/care/visits/${idOf(row.newVisitId)}`}>Mở lượt tái khám</Button> : 'Chưa tiếp nhận' }]} /><Button component={Link} to="/care/follow-ups" sx={{ alignSelf: 'flex-start' }}>Quản lý lịch tái khám</Button>
      </Stack>}
    </Panel>
    <Panel><Stack direction={{ xs: 'column', sm: 'row' }} gap={2} alignItems={{ sm: 'center' }}>
      {clinicalRole && visit.status === 'waiting' && <Button variant="contained" onClick={() => statusAction('start')} disabled={busy || !visit.doctorId}>Bắt đầu khám</Button>}
      {clinicalRole && visit.status === 'in_progress' && <Button variant="contained" color="success" onClick={() => setConfirm({ type: 'complete' })} disabled={!canComplete}>Hoàn tất lượt khám</Button>}
      {dirty && <Typography color="warning.main">Có nội dung chưa lưu.</Typography>}
      {clinicalRole && visit.status === 'in_progress' && (!clinical?.diagnosis || prescription?.status === 'draft') && <Typography color="text.secondary" variant="body2">Lưu chẩn đoán và phát hành hoặc hủy đơn nháp trước khi hoàn tất.</Typography>}
      {['completed', 'cancelled'].includes(visit.status) && <Typography color="text.secondary">Lượt khám đã kết thúc. Hồ sơ được giữ để tra cứu.</Typography>}
    </Stack></Panel>
    {dialog?.type === 'history' && <HistoryEditor patient={visit.patientId} record={patientHistory} onClose={() => setDialog(null)} onSaved={reload} />}
    {dialog?.type === 'symptoms' && <SymptomsEditor visit={visit} onClose={() => setDialog(null)} onSaved={reload} />}
    {dialog?.type === 'follow-up' && <FollowUpEditor visit={visit} onClose={() => setDialog(null)} onSaved={reload} />}
    {dialog?.type === 'new-lab' && <CreateLabOrder fixedVisit={visit} catalogPath="/care/lab-tests" onClose={() => setDialog(null)} onCreated={() => { setDialog(null); reload(); }} />}
    {dialog?.type === 'lab-result' && <LabOrderDialog id={dialog.id} onClose={() => setDialog(null)} onSaved={reload} />}
    {dialog?.type === 'new-imaging' && <CreateImagingOrder visit={visit} onClose={() => setDialog(null)} onSaved={reload} />}
    {dialog?.type === 'imaging-result' && <ImagingOrderDialog id={dialog.id} onClose={() => setDialog(null)} onSaved={reload} />}
    <Dialog open={Boolean(confirm)} onClose={() => { if (!write.busy) setConfirm(null); }} fullWidth maxWidth="xs" aria-label="Xác nhận thao tác lượt khám"><DialogTitle>{confirm?.type === 'complete' ? 'Hoàn tất lượt khám?' : 'Có nội dung chưa lưu'}</DialogTitle><DialogContent>{confirm?.type === 'complete' ? 'Ghi chú khám và đơn thuốc sẽ chuyển sang chế độ xem lại. Các chỉ định đã tạo vẫn có thể nhận kết quả đến sau.' : 'Tiếp tục sẽ bỏ nội dung chưa lưu trong phần đang mở. Bạn có thể quay lại để lưu hoặc sao chép trước.'}</DialogContent><DialogActions><Button onClick={() => setConfirm(null)} disabled={write.busy}>Quay lại</Button><Button variant="contained" onClick={confirmed} disabled={write.busy}>Xác nhận</Button></DialogActions></Dialog>
  </Stack>;
}
export default function VisitRoute() { const { visitId } = useParams(); return <Workspace key={visitId} visitId={visitId} />; }
