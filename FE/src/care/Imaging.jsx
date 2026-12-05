import { useAuth } from '../auth/AuthProvider';
import React, { useCallback, useEffect, useState } from 'react';
import { Accordion, AccordionDetails, AccordionSummary, Alert, Autocomplete, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, Pagination, Stack, TextField, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { Link } from 'react-router-dom';
import { get, send, all, query, number, linesOf } from './api';
import { DataTable, ErrorNotice, FormDialog, Loading, PageTitle, Panel, Person, Status, Text, date, money, useNotify, useRead, useWrite } from './ui';

function ServiceEditor({ record, onClose, onSaved }) {
  const [form, setForm] = useState({ code: record?.code || '', name: record?.name || '', modality: record?.modality || '', bodyPart: record?.bodyPart || '', price: record?.price ?? '0', notes: record?.notes || '', isActive: record?.isActive ?? true });
  const write = useWrite(), notify = useNotify(), set = key => value => setForm(old => ({ ...old, [key]: value }));
  const submit = async event => {
    event.preventDefault();
    const payload = await write.run(() => send(record ? `/imaging-services/${record._id}` : '/imaging-services', record ? 'PATCH' : 'POST', { ...form, price: number(form.price, 'Giá dịch vụ'), ...(record ? { expectedVersion: record.version } : {}) }));
    if (payload) { notify('Đã lưu dịch vụ chẩn đoán hình ảnh.'); onSaved(); onClose(); }
  };
  return <FormDialog title={record ? 'Cập nhật dịch vụ hình ảnh' : 'Thêm dịch vụ hình ảnh'} onClose={onClose} onSubmit={submit} busy={write.busy} error={write.failure}>
    <Text label="Mã dịch vụ" value={form.code} onChange={set('code')} required maxLength={30} disabled={write.busy} /><Text label="Tên dịch vụ" value={form.name} onChange={set('name')} required maxLength={150} disabled={write.busy} />
    <Text label="Kỹ thuật chẩn đoán hình ảnh" value={form.modality} onChange={set('modality')} required maxLength={100} helperText="Ví dụ: siêu âm, X-quang, CT hoặc MRI." disabled={write.busy} /><Text label="Vùng khảo sát" value={form.bodyPart} onChange={set('bodyPart')} maxLength={100} disabled={write.busy} />
    <TextField label="Giá dịch vụ (VNĐ)" type="number" value={form.price} onChange={event => set('price')(event.target.value)} inputProps={{ min: 0, step: 1 }} required disabled={write.busy} />
    <Text label="Ghi chú dịch vụ" value={form.notes} onChange={set('notes')} rows={2} disabled={write.busy} /><FormControlLabel control={<Checkbox checked={form.isActive} onChange={event => set('isActive')(event.target.checked)} disabled={write.busy} />} label="Dịch vụ đang sử dụng" />
  </FormDialog>;
}
export function ImagingServices() {
  const [page, setPage] = useState(1), [editing, setEditing] = useState(null);
  const load = useCallback(signal => get(`/imaging-services?page=${page}&limit=20`, signal), [page]), resource = useRead(load);
  return <Stack spacing={3}><PageTitle title="Danh mục chẩn đoán hình ảnh" description="Quản lý dịch vụ, kỹ thuật, vùng khảo sát và giá theo lần chỉ định." action={<Button variant="contained" onClick={() => setEditing({})}>Thêm dịch vụ</Button>} />
    <Panel><Button onClick={resource.reload} sx={{ mb: 2 }}>Tải lại danh mục</Button>
      {resource.loading ? <Loading /> : resource.error ? <ErrorNotice error={resource.error} onRetry={resource.reload} /> : <><DataTable rows={resource.data?.data || []} columns={[
        { key: 'code', label: 'Mã' }, { key: 'name', label: 'Dịch vụ', width: 220 }, { key: 'modality', label: 'Kỹ thuật' }, { key: 'bodyPart', label: 'Vùng khảo sát' }, { key: 'price', label: 'Giá', render: row => money(row.price) }, { key: 'isActive', label: 'Sử dụng', render: row => row.isActive ? 'Đang sử dụng' : 'Đã ngừng' }, { key: 'actions', label: 'Thao tác', render: row => <Button onClick={() => setEditing(row)}>Cập nhật</Button> }
      ]} /><Pagination sx={{ mt: 3 }} count={Math.max(1, resource.data?.pagination.totalPages || 1)} page={page} onChange={(_, value) => setPage(value)} /></>}
    </Panel>{editing && <ServiceEditor record={editing._id ? editing : null} onClose={() => setEditing(null)} onSaved={resource.reload} />}
  </Stack>;
}
export function CreateImagingOrder({ visit, onClose, onSaved }) {
  const load = useCallback(signal => all('/imaging-services?isActive=true', signal), []), services = useRead(load);
  const [service, setService] = useState(null), [note, setNote] = useState(''), write = useWrite(), notify = useNotify();
  const submit = async event => {
    event.preventDefault();
    const payload = await write.run(() => send('/imaging-orders', 'POST', { visitId: visit._id, serviceId: service?._id, note }));
    if (payload) { notify('Đã tạo chỉ định chẩn đoán hình ảnh.'); onSaved(payload.data); onClose(); }
  };
  return <FormDialog title="Chỉ định chẩn đoán hình ảnh" onClose={onClose} onSubmit={submit} busy={write.busy} error={write.failure} disabled={!service || services.loading}>
    <Person value={visit.patientId} /><ErrorNotice error={services.error} onRetry={services.reload} />
    <Autocomplete options={services.data || []} value={service} getOptionLabel={item => `${item.name} · ${item.modality}`} isOptionEqualToValue={(a, b) => a._id === b._id} onChange={(_, value) => setService(value)} disabled={write.busy} renderInput={props => <TextField {...props} label="Chọn dịch vụ hình ảnh" required />} />
    {service && <Typography>Giá tại lúc chỉ định: {money(service.price)}</Typography>}
    {services.data?.length === 0 && <Alert severity="info" action={<Button component={Link} to="/care/imaging-services">Mở danh mục</Button>}>Thêm dịch vụ vào danh mục trước khi chỉ định.</Alert>}
    <Text label="Ghi chú chỉ định" value={note} onChange={setNote} rows={2} disabled={write.busy} />
  </FormDialog>;
}
function Report({ result }) {
  return <Stack spacing={1}><Typography sx={{ whiteSpace: 'pre-wrap' }}><strong>Mô tả khảo sát:</strong> {result.findings}</Typography><Typography sx={{ whiteSpace: 'pre-wrap' }}><strong>Kết luận:</strong> {result.conclusion}</Typography><Typography variant="body2" color="text.secondary">Ghi nhận lúc {date(result.recordedAt)}</Typography>{result.links?.map((url, index) => <Button key={index} href={url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" sx={{ alignSelf: 'flex-start' }}>Mở tệp kết quả {index + 1}</Button>)}</Stack>;
}
export function ImagingOrderDialog({ id, onClose, onSaved }) {
  const {role}=useAuth();const canEnter=['Admin','Doctor','HeadDoctor','LaboratoryTechnician'].includes(role),canCancel=['Admin','Doctor','HeadDoctor'].includes(role);
  const load = useCallback(signal => get(`/imaging-orders/${id}`, signal), [id]), resource = useRead(load);
  const [order, setOrder] = useState(null), [editing, setEditing] = useState(false), [cancelling, setCancelling] = useState(false), [reason, setReason] = useState('');
  const [form, setForm] = useState({ findings: '', conclusion: '', links: '', correctionReason: '' }), write = useWrite(), notify = useNotify();
  useEffect(() => { if (resource.data) { const value = resource.data.data; setOrder(value); setEditing(value.status === 'pending'); setForm({ findings: value.result?.findings || '', conclusion: value.result?.conclusion || '', links: (value.result?.links || []).join('\n'), correctionReason: '' }); } }, [resource.data]);
  const set = key => value => setForm(old => ({ ...old, [key]: value })), writable = canEnter && order && order.status !== 'cancelled' && order.visitId?.status !== 'cancelled';
  const update = payload => { setOrder(old => ({ ...payload.data, patientId: old.patientId, doctorId: old.doctorId, visitId: old.visitId })); setForm({ findings: payload.data.result?.findings || '', conclusion: payload.data.result?.conclusion || '', links: (payload.data.result?.links || []).join('\n'), correctionReason: '' }); setEditing(false); setCancelling(false); onSaved(); };
  const save = async event => {
    event.preventDefault(); if (!writable) return;
    const payload = await write.run(() => send(`/imaging-orders/${id}/result`, 'PATCH', { ...form, links: linesOf(form.links), expectedVersion: order.version }));
    if (payload) { update(payload); notify('Đã lưu kết quả chẩn đoán hình ảnh.'); }
  };
  const cancel = async () => {
    const payload = await write.run(() => send(`/imaging-orders/${id}/cancel`, 'POST', { expectedVersion: order.version, reason }));
    if (payload) { update(payload); notify('Đã hủy chỉ định hình ảnh.'); }
  };
  return <Dialog open onClose={() => { if (!write.busy) onClose(); }} fullWidth maxWidth="md" aria-label="Kết quả chẩn đoán hình ảnh"><Box component="form" onSubmit={save}>
    <DialogTitle>Kết quả chẩn đoán hình ảnh</DialogTitle><DialogContent dividers>
      {resource.loading ? <Loading /> : resource.error ? <ErrorNotice error={resource.error} onRetry={resource.reload} /> : order && <Stack spacing={2.5}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={2}><Box><Typography variant="h6">{order.service.name}</Typography><Typography color="text.secondary">{order.service.modality} · {order.service.bodyPart || 'Chưa ghi vùng khảo sát'}</Typography></Box><Status value={order.status} /></Stack>
        <Stack direction={{ xs: 'column', sm: 'row' }} gap={4}><Person value={order.patientId} /><Box><Typography variant="caption">Bác sĩ phụ trách</Typography><Person value={order.doctorId} /></Box></Stack>
        {order.note && <Typography sx={{ whiteSpace: 'pre-wrap' }}>Ghi chú chỉ định: {order.note}</Typography>}
        <ErrorNotice error={write.failure?.message} />{write.failure?.status === 409 && <Alert severity="warning">Dữ liệu hoặc trạng thái vừa thay đổi. Nội dung đang nhập vẫn được giữ; sao chép nếu cần rồi mở lại chỉ định để xem bản mới.</Alert>}
        {order.result && <Report result={order.result} />}
        {!writable && <Alert severity="info">Kết quả được giữ để xem lại. Tài khoản cần quyền nhập kết quả và chỉ định chưa hủy để chỉnh sửa.</Alert>}
        {editing && writable && !cancelling && <>
          <Text label="Mô tả kết quả khảo sát" value={form.findings} onChange={set('findings')} rows={4} maxLength={10000} required disabled={write.busy} />
          <Text label="Kết luận chẩn đoán hình ảnh" value={form.conclusion} onChange={set('conclusion')} rows={3} maxLength={5000} required disabled={write.busy} />
          <Text label="Đường dẫn tệp kết quả nếu có" value={form.links} onChange={set('links')} rows={2} maxLength={10000} helperText="Mỗi dòng một đường dẫn HTTP hoặc HTTPS của tệp đã được lưu." disabled={write.busy} />
          {order.result && <Text label="Lý do chỉnh sửa kết quả" value={form.correctionReason} onChange={set('correctionReason')} rows={2} maxLength={1000} required disabled={write.busy} />}
        </>}
        {order.history?.length > 0 && <Accordion variant="outlined"><AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography>Lịch sử kết quả ({order.history.length})</Typography></AccordionSummary><AccordionDetails><Stack spacing={3}>{[...order.history].reverse().map((entry, i) => <Panel key={i}><Typography variant="body2" mb={1}>{date(entry.at)} · {entry.reason}</Typography><Report result={entry.previous.result} /></Panel>)}</Stack></AccordionDetails></Accordion>}
        {cancelling && <Stack spacing={2}><Text label="Lý do hủy chỉ định hình ảnh" value={reason} onChange={setReason} rows={2} maxLength={1000} disabled={write.busy} /><Button color="error" variant="contained" onClick={cancel} disabled={write.busy || !reason.trim()}>Xác nhận hủy chỉ định</Button></Stack>}
      </Stack>}
    </DialogContent><DialogActions sx={{ p: 2 }}><Button onClick={onClose} disabled={write.busy}>Đóng</Button>
      {order && !resource.error && !resource.loading && <>
        {order.status === 'pending' && canCancel && !cancelling && <Button color="error" onClick={() => setCancelling(true)} disabled={write.busy}>Hủy chỉ định</Button>}
        {order.status === 'completed' && !editing && writable && <Button onClick={() => setEditing(true)} disabled={write.busy}>Chỉnh sửa kết quả</Button>}
        {editing && writable && !cancelling && <Button type="submit" variant="contained" disabled={write.busy}>{write.busy ? 'Đang lưu…' : 'Lưu kết quả hình ảnh'}</Button>}
      </>}
    </DialogActions>
  </Box></Dialog>;
}
export default function Imaging() {
  const [page, setPage] = useState(1), [status, setStatus] = useState(''), [selected, setSelected] = useState('');
  const load = useCallback(signal => get(`/imaging-orders?${query({ page, limit: 20, status })}`, signal), [page, status]), resource = useRead(load);
  return <Stack spacing={3}><PageTitle title="Chỉ định chẩn đoán hình ảnh" description="Theo dõi phiếu chỉ định, nhập kết quả khảo sát và lưu kết luận." action={<Button component={Link} to="/care" variant="outlined">Chỉ định từ hồ sơ khám</Button>} />
    <Panel><Stack direction="row" gap={2} mb={3}><TextField select label="Trạng thái chỉ định" value={status} onChange={event => { setStatus(event.target.value); setPage(1); }} sx={{ minWidth: 210 }}><MenuItem value="">Tất cả</MenuItem><MenuItem value="pending">Chờ kết quả</MenuItem><MenuItem value="completed">Đã có kết quả</MenuItem><MenuItem value="cancelled">Đã hủy</MenuItem></TextField><Button onClick={resource.reload}>Tải lại chỉ định</Button></Stack>
      {resource.loading ? <Loading /> : resource.error ? <ErrorNotice error={resource.error} onRetry={resource.reload} /> : <><DataTable rows={resource.data?.data || []} columns={[
        { key: 'patient', label: 'Bệnh nhân', render: row => <Person value={row.patientId} /> }, { key: 'service', label: 'Dịch vụ', render: row => row.service.name }, { key: 'doctor', label: 'Bác sĩ', render: row => <Person value={row.doctorId} /> },
        { key: 'createdAt', label: 'Chỉ định lúc', render: row => date(row.createdAt) }, { key: 'status', label: 'Trạng thái', render: row => <Status value={row.status} /> }, { key: 'actions', label: 'Thao tác', render: row => <Button onClick={() => setSelected(row._id)}>{row.status === 'pending' ? 'Nhập kết quả' : 'Xem kết quả'}</Button> }
      ]} /><Pagination sx={{ mt: 3 }} count={Math.max(1, resource.data?.pagination.totalPages || 1)} page={page} onChange={(_, value) => setPage(value)} /></>}
    </Panel>{selected && <ImagingOrderDialog id={selected} onClose={() => setSelected('')} onSaved={resource.reload} />}
  </Stack>;
}