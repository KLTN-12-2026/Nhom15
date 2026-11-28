import React, { useCallback, useState } from 'react';
import { Autocomplete, Button, MenuItem, Pagination, Stack, TextField, Typography } from '@mui/material';
import { Link, useNavigate } from 'react-router-dom';
import { get, send, query, listDoctors, idOf, localDateTime, number, todayVN } from './api';
import { DataTable, ErrorNotice, FormDialog, Loading, PageTitle, Panel, Status, Text, date, labelOf, useNotify, useRead, useWrite } from './ui';

export function FollowUpEditor({ visit, record, onClose, onSaved }) {
  const load = useCallback(signal => listDoctors(signal), []), doctors = useRead(load);
  const [form, setForm] = useState({ doctorId: idOf(record?.doctorId || visit?.doctorId) || '', startAt: localDateTime(record?.startAt), durationMinutes: record ? Math.round((new Date(record.endAt) - new Date(record.startAt)) / 60000) : 30, reason: record?.reason || '', correctionReason: '' });
  const write = useWrite(), notify = useNotify(), set = key => value => setForm(previous => ({ ...previous, [key]: value }));
  const submit = async event => {
    event.preventDefault();
    const payload = await write.run(() => {
      const start = new Date(form.startAt);
      if (!Number.isFinite(start.getTime())) throw new Error('Chọn ngày và giờ tái khám hợp lệ.');
      const body = { doctorId: form.doctorId, startAt: start.toISOString(), durationMinutes: number(form.durationMinutes, 'Thời lượng hẹn', 5, 240), reason: form.reason };
      return send(record ? `/follow-ups/${record._id}` : '/follow-ups', record ? 'PATCH' : 'POST', { ...body, ...(record ? { expectedVersion: record.version, correctionReason: form.correctionReason } : { visitId: visit._id }) });
    });
    if (payload) { notify(record ? 'Đã đổi lịch tái khám.' : 'Đã đặt lịch tái khám.'); onSaved(); onClose(); }
  };
  const options = (doctors.data || []).filter(d => d.isActive);
  return <FormDialog title={record ? 'Đổi lịch tái khám' : 'Đặt lịch tái khám'} onClose={onClose} onSubmit={submit} busy={write.busy} error={write.failure} disabled={doctors.loading}>
    <Typography fontWeight={650}>{labelOf(record?.patientId || visit?.patientId)}</Typography><ErrorNotice error={doctors.error} onRetry={doctors.reload} />
    <Autocomplete options={options} value={options.find(d => d._id === form.doctorId) || null} getOptionLabel={d => `${d.fullName} · ${d.specialty}`} isOptionEqualToValue={(a, b) => a._id === b._id} onChange={(_, value) => set('doctorId')(value?._id || '')} disabled={write.busy} renderInput={props => <TextField {...props} label="Bác sĩ tái khám" required />} />
    <TextField label="Ngày và giờ tái khám" type="datetime-local" value={form.startAt} onChange={event => set('startAt')(event.target.value)} InputLabelProps={{ shrink: true }} required disabled={write.busy} />
    <TextField label="Thời lượng hẹn (phút)" type="number" value={form.durationMinutes} onChange={event => set('durationMinutes')(event.target.value)} inputProps={{ min: 5, max: 240, step: 5 }} required disabled={write.busy} />
    <Text label="Nội dung tái khám" value={form.reason} onChange={set('reason')} rows={3} required disabled={write.busy} />
    {record && <Text label="Lý do đổi lịch" value={form.correctionReason} onChange={set('correctionReason')} rows={2} maxLength={1000} required disabled={write.busy} />}
  </FormDialog>;
}
function FollowUpAction({ item, mode, onClose, onSaved }) {
  const [reason, setReason] = useState(''), write = useWrite(), notify = useNotify(), navigate = useNavigate();
  const submit = async event => {
    event.preventDefault();
    const payload = await write.run(() => send(`/follow-ups/${item._id}/${mode === 'cancel' ? 'cancel' : 'check-in'}`, 'POST', { expectedVersion: item.version, ...(mode === 'cancel' ? { reason } : {}) }));
    if (payload) {
      notify(mode === 'cancel' ? 'Đã hủy lịch tái khám.' : 'Đã tiếp nhận và tạo lượt khám mới.'); onSaved(); onClose();
      if (mode !== 'cancel') navigate(`/care/visits/${idOf(payload.data.newVisitId)}`);
    }
  };
  return <FormDialog title={mode === 'cancel' ? 'Hủy lịch tái khám' : 'Tiếp nhận tái khám'} onClose={onClose} onSubmit={submit} busy={write.busy} error={write.failure} submitLabel={mode === 'cancel' ? 'Xác nhận hủy lịch' : 'Tiếp nhận và tạo lượt khám'}>
    <Typography>{labelOf(item.patientId)} · {date(item.startAt)}</Typography>
    {mode === 'cancel' ? <Text label="Lý do hủy lịch" value={reason} onChange={setReason} required rows={2} maxLength={1000} disabled={write.busy} /> : <Typography>Hệ thống tạo một lượt khám mới và liên kết với lịch hẹn này. Lượt khám trước được giữ nguyên để tra cứu.</Typography>}
  </FormDialog>;
}
export default function FollowUps() {
  const [page, setPage] = useState(1), [status, setStatus] = useState('scheduled'), [day, setDay] = useState(''), [dialog, setDialog] = useState(null);
  const load = useCallback(signal => get(`/follow-ups?${query({ page, limit: 20, status, date: day })}`, signal), [page, status, day]), resource = useRead(load);
  return <Stack spacing={3}><PageTitle title="Theo dõi lịch tái khám" description="Xem lịch hẹn, đổi lịch, hủy lịch và tiếp nhận người bệnh đến tái khám." action={<Button component={Link} to="/care" variant="outlined">Hẹn từ hồ sơ khám</Button>} />
    <Panel><Stack direction={{ xs: 'column', sm: 'row' }} gap={2} mb={3}>
      <TextField select label="Trạng thái lịch" value={status} onChange={event => { setStatus(event.target.value); setPage(1); }} sx={{ minWidth: 190 }}><MenuItem value="">Tất cả</MenuItem><MenuItem value="scheduled">Chờ tái khám</MenuItem><MenuItem value="arrived">Đã tiếp nhận</MenuItem><MenuItem value="cancelled">Đã hủy</MenuItem></TextField>
      <TextField label="Ngày tái khám" type="date" value={day} onChange={event => { setDay(event.target.value); setPage(1); }} InputLabelProps={{ shrink: true }} /><Button onClick={resource.reload}>Tải lại lịch</Button>
    </Stack>
      {resource.loading ? <Loading /> : resource.error ? <ErrorNotice error={resource.error} onRetry={resource.reload} /> : <>
        <DataTable rows={resource.data?.data || []} columns={[
          { key: 'patient', label: 'Bệnh nhân', render: row => <Button component={Link} to={`/care/patients/${idOf(row.patientId)}`}>{labelOf(row.patientId)}</Button> },
          { key: 'startAt', label: 'Ngày giờ', render: row => date(row.startAt), nowrap: true }, { key: 'doctor', label: 'Bác sĩ', render: row => labelOf(row.doctorId) },
          { key: 'reason', label: 'Nội dung', width: 190 }, { key: 'status', label: 'Trạng thái', render: row => <Status value={row.status} /> },
          { key: 'links', label: 'Lượt khám', render: row => <Stack><Button component={Link} to={`/care/visits/${idOf(row.visitId)}`}>Lượt trước</Button>{row.newVisitId && <Button component={Link} to={`/care/visits/${idOf(row.newVisitId)}`}>Lượt tái khám</Button>}</Stack> },
          { key: 'actions', label: 'Thao tác', render: row => row.status === 'scheduled' && <Stack><Button disabled={todayVN(new Date(row.startAt)) > todayVN()} onClick={() => setDialog({ item: row, mode: 'check-in' })}>Tiếp nhận</Button><Button onClick={() => setDialog({ item: row, mode: 'edit' })}>Đổi lịch</Button><Button color="error" onClick={() => setDialog({ item: row, mode: 'cancel' })}>Hủy lịch</Button></Stack> }
        ]} /><Pagination sx={{ mt: 3 }} count={Math.max(1, resource.data?.pagination.totalPages || 1)} page={page} onChange={(_, value) => setPage(value)} />
      </>}
    </Panel>
    {dialog?.mode === 'edit' && <FollowUpEditor record={dialog.item} onClose={() => setDialog(null)} onSaved={resource.reload} />}
    {dialog && dialog.mode !== 'edit' && <FollowUpAction {...dialog} onClose={() => setDialog(null)} onSaved={resource.reload} />}
  </Stack>;
}