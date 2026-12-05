import { useAuth } from '../auth/AuthProvider';
import { request } from '../workflow/api';
import React, { useCallback, useEffect, useState } from 'react';
import { Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, Grid, MenuItem, Stack, TextField, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { cancelOrder, getLabOrder, getVisit, idOf, saveResult } from './api';
import { ErrorNotice, Flag, Loading, OrderStatus, Person, ResultValue, date, money, personName, rangeText, shortId, useNotify, useRead, useWrite } from './ui';

const formOf = order => ({ value: order.result?.value ?? '', textValue: order.result?.textValue || '', flag: order.result?.flag || '', note: order.result?.note || '', correctionReason: '' });
const withPeople = (next, previous) => ({ ...next, patientId: previous.patientId, doctorId: previous.doctorId });

export default function OrderDialog({ id, onClose, onSaved }) {
  const {role}=useAuth(); const canEnter=['Admin','Doctor','HeadDoctor','LaboratoryTechnician'].includes(role), canCancel=['Admin','Doctor','HeadDoctor'].includes(role);
  const load = useCallback(signal => getLabOrder(id, signal), [id]);
  const resource = useRead(load);
  const [order, setOrder] = useState(null), [form, setForm] = useState({}), [editing, setEditing] = useState(false);
  const [cancelling, setCancelling] = useState(false), [reason, setReason] = useState('');
  const write = useWrite(), notify = useNotify();
  useEffect(() => {
    if (resource.data) {
      const next = resource.data.data;
      setOrder(next); setForm(formOf(next)); setEditing(['pending','in_progress'].includes(next.status) && canEnter); setCancelling(false); setReason('');
    }
  }, [resource.data, canEnter]);
  const visitId = idOf(order?.visitId);
  const loadVisit = useCallback(signal => visitId ? getVisit(visitId, signal) : Promise.resolve({ data: null }), [visitId]);
  const visit = useRead(loadVisit);
  const writable = canEnter && Boolean(visit.data?.data && visit.data.data.status !== 'cancelled' && order?.status !== 'cancelled');
  const change = key => event => setForm(previous => ({ ...previous, [key]: event.target.value }));
  const close = () => { if (!write.lock.current) onClose(); };
  const reload = () => { write.clear(); resource.reload(); visit.reload(); };
  const save = async event => {
    event.preventDefault();
    if (!writable) return;
    const payload = await write.run(() => saveResult(order, form));
    if (payload) {
      const next = withPeople(payload.data, order);
      setOrder(next); setForm(formOf(next)); setEditing(false);
      notify('Đã lưu kết quả xét nghiệm.'); onSaved();
    }
  };
  const cancel = async () => {
    const payload = await write.run(() => cancelOrder(order, reason));
    if (payload) { setOrder(withPeople(payload.data, order)); setEditing(false); setCancelling(false); notify('Đã hủy chỉ định xét nghiệm.'); onSaved(); }
  };
  return <Dialog open onClose={close} fullWidth maxWidth="md" aria-labelledby="lab-order-dialog-title">
    <Box component="form" onSubmit={save}>
      <DialogTitle id="lab-order-dialog-title">{order?.status === 'pending' ? 'Nhập kết quả xét nghiệm' : 'Chi tiết kết quả xét nghiệm'}</DialogTitle>
      <DialogContent dividers>
        {resource.loading ? <Loading label="Đang tải chỉ định" /> : resource.error ? <ErrorNotice error={resource.error} onRetry={resource.reload} /> : order && <Stack spacing={2.5}>
          <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={1}><Box><Typography variant="h6">{order.testSnapshot.testName}</Typography><Typography variant="body2" color="text.secondary">{order.testSnapshot.testCode} · Chỉ định {shortId(order._id)}</Typography></Box><Box><OrderStatus value={order.status} /></Box></Stack>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}><Typography variant="body2" color="text.secondary" mb={0.5}>Bệnh nhân</Typography><Person value={order.patientId} /></Grid>
            <Grid item xs={12} sm={6}><Typography variant="body2" color="text.secondary" mb={0.5}>Bác sĩ phụ trách</Typography><Person value={order.doctorId} /></Grid>
          </Grid>
          <Box sx={{ bgcolor: '#f0f6fa', borderRadius: 2, p: 2 }}><Typography fontWeight={650}>Tham chiếu: {rangeText(order.testSnapshot)}</Typography>
            {order.testSnapshot.resultType === 'numeric' && order.testSnapshot.referenceNote && <Typography variant="body2" mt={0.5}>{order.testSnapshot.referenceNote}</Typography>}
            <Typography variant="body2" color="text.secondary" mt={0.5}>Giá theo lúc chỉ định: {money(order.testSnapshot.price)} · Chỉ định lúc {date(order.createdAt)}</Typography>
          </Box>
          {order.note && <Typography sx={{ whiteSpace: 'pre-wrap' }}><strong>Ghi chú chỉ định:</strong> {order.note}</Typography>}
          <ErrorNotice error={write.failure?.message} />
          {write.failure?.status === 409 && <Alert severity="warning" action={<Button color="inherit" onClick={reload} disabled={write.busy}>Tải bản mới</Button>}>Dữ liệu đã thay đổi hoặc trạng thái không cho phép. Tải bản mới sẽ đặt lại nội dung đang nhập.</Alert>}
          {order.isAbnormal === true && order.result && <Alert severity="error"><Typography fontWeight={700}>Kết quả cần được bác sĩ lưu ý</Typography><Box mt={1}><Flag order={order} /></Box></Alert>}
          {order.result && <Box>
            <Typography variant="body2" color="text.secondary" mb={0.7}>Kết quả đã lưu</Typography><ResultValue result={order.result} snapshot={order.testSnapshot} />
            <Box mt={1}><Flag order={order} /></Box>
            <Typography variant="body2" color="text.secondary" mt={1}>Ghi nhận: {date(order.result.recordedAt)}</Typography>
            {order.result.note && <Typography sx={{ whiteSpace: 'pre-wrap', mt: 1 }}>{order.result.note}</Typography>}
          </Box>}
          {order.status === 'cancelled' ? <Alert severity="info">Đã hủy chỉ định: {order.cancelReason || '—'}</Alert> : <>
            {visit.error && <ErrorNotice error={`Chưa xác minh được lượt khám: ${visit.error}`} onRetry={visit.reload} />}
            {visit.data?.data?.status === 'cancelled' && <Alert severity="warning">Lượt khám đã hủy. Chỉ định được giữ để xem lại; không nhập hoặc sửa kết quả.</Alert>}
            {visit.data?.data?.status === 'completed' && <Alert severity="info">Bạn vẫn có thể ghi nhận kết quả của chỉ định đã tạo trước khi lượt khám hoàn thành.</Alert>}
            {editing && <>
              <Divider /><Typography variant="h6">{order.status === 'completed' ? 'Chỉnh sửa kết quả' : 'Ghi nhận kết quả'}</Typography>
              {order.testSnapshot.resultType === 'numeric' ? <TextField autoFocus label={`Giá trị kết quả (${order.testSnapshot.unit})`} type="number" required fullWidth value={form.value} onChange={change('value')} inputProps={{ step: 'any' }} disabled={write.busy || !writable} helperText="Giá trị sẽ được đối chiếu với khoảng tham chiếu của chỉ định." /> : <>
                <TextField autoFocus label="Nội dung kết quả" multiline minRows={3} required fullWidth value={form.textValue} onChange={change('textValue')} disabled={write.busy || !writable} inputProps={{ maxLength: 2000 }} />
                <TextField select label="Đánh giá của bác sĩ" required fullWidth value={form.flag} onChange={change('flag')} disabled={write.busy || !writable}><MenuItem value="normal">Bình thường theo đánh giá</MenuItem><MenuItem value="abnormal">Bất thường</MenuItem><MenuItem value="undetermined">Chưa xác định</MenuItem></TextField>
              </>}
              <TextField label="Ghi chú kết quả" multiline minRows={2} fullWidth value={form.note} onChange={change('note')} disabled={write.busy || !writable} inputProps={{ maxLength: 2000 }} />
              {order.status === 'completed' && <TextField label="Lý do sửa kết quả" required multiline minRows={2} fullWidth value={form.correctionReason} onChange={change('correctionReason')} disabled={write.busy || !writable} inputProps={{ maxLength: 1000 }} helperText="Kết quả cũ và lý do sửa được giữ trong lịch sử." />}
            </>}
          </>}
          {order.history?.length > 0 && <Accordion variant="outlined" disableGutters sx={{ '&:before': { display: 'none' } }}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography fontWeight={650}>Lịch sử chỉnh sửa ({order.history.length})</Typography></AccordionSummary>
            <AccordionDetails><Stack spacing={2}>{[...order.history].reverse().map((entry, index) => <Box key={`${entry.replacedVersion}:${index}`} sx={{ bgcolor: '#f6f8fb', p: 2, borderRadius: 2 }}>
              <Typography variant="body2" color="text.secondary">Bản kết quả {entry.replacedVersion} · Thay đổi lúc {date(entry.changedAt)}</Typography>
              <Box mt={1}><ResultValue result={entry.replacedResult} snapshot={order.testSnapshot} /></Box><Box mt={1}><Flag result={entry.replacedResult} /></Box>
              <Typography mt={1} sx={{ whiteSpace: 'pre-wrap' }}><strong>Lý do sửa:</strong> {entry.reason}</Typography>
              {entry.replacedResult.note && <Typography variant="body2" mt={0.7} sx={{ whiteSpace: 'pre-wrap' }}>Ghi chú cũ: {entry.replacedResult.note}</Typography>}
              <Typography variant="body2" color="text.secondary" mt={0.7}>Bác sĩ cập nhật: {idOf(entry.changedByDoctorId) === idOf(order.doctorId) ? personName(order.doctorId) : personName(entry.changedByDoctorId)}</Typography>
            </Box>)}</Stack></AccordionDetails>
          </Accordion>}
          {cancelling && <Box sx={{ border: '1px solid #efbcbc', borderRadius: 2, p: 2 }}>
            <Typography fontWeight={700} color="error" mb={1.5}>Hủy chỉ định đang chờ kết quả?</Typography><TextField label="Lý do hủy chỉ định" fullWidth multiline minRows={2} value={reason} onChange={event => setReason(event.target.value)} disabled={write.busy} inputProps={{ maxLength: 1000 }} />
            <Stack direction="row" gap={1} mt={2}><Button onClick={() => setCancelling(false)} disabled={write.busy}>Giữ chỉ định</Button><Button variant="contained" color="error" onClick={cancel} disabled={write.busy || !reason.trim()}>Xác nhận hủy</Button></Stack>
          </Box>}
        </Stack>}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2, flexWrap: 'wrap', gap: 1 }}>
        <Button onClick={close} disabled={write.busy}>Đóng</Button>
        {order && !resource.loading && !resource.error && <>
          {order.status==='pending' && <Button variant="outlined" disabled={write.busy} onClick={async()=>{const result=await write.run(()=>request(`/lab-orders/${order._id}/start`,{method:'POST',body:{expectedVersion:order.version}}));if(result){resource.reload();onSaved();}}}>Ghi nhận đang thực hiện</Button>}
          {['pending','in_progress'].includes(order.status) && canCancel && !cancelling && <Button color="error" onClick={() => setCancelling(true)} disabled={write.busy}>Hủy chỉ định</Button>}
          {order.status === 'completed' && canEnter && !editing && <Button variant="outlined" disabled={write.busy || !writable} onClick={() => { setForm(formOf(order)); write.clear(); setEditing(true); }}>Chỉnh sửa kết quả</Button>}
          {editing && order.status !== 'cancelled' && !cancelling && <Button type="submit" variant="contained" disabled={write.busy || !writable}>{write.busy ? 'Đang lưu…' : order.status === 'completed' ? 'Lưu chỉnh sửa' : 'Lưu kết quả'}</Button>}
        </>}
      </DialogActions>
    </Box>
  </Dialog>;
}