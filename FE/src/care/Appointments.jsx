import React, { useCallback, useState } from 'react';
import { Button, Stack, TextField, Typography } from '@mui/material';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { request } from '../workflow/api';
import { idOf, todayVN } from './api';
import { FormDialog, DataTable, ErrorNotice, Loading, PageTitle, Panel, useNotify, useRead, useWrite } from './ui';
const labels = { BOOKED: 'Mới đặt', CONFIRMED: 'Đã xác nhận', RESCHEDULED: 'Đã đổi lịch', CANCEL_REQUESTED: 'Chờ duyệt hủy', COMPLETED: 'Đã khám', CANCELLED: 'Đã hủy' };
export default function Appointments() {
  const [params]=useSearchParams();
  const [rejecting,setRejecting]=useState(null),[reason,setReason]=useState('');
  const [day, setDay] = useState(params.get('date') || todayVN()), [search, setSearch] = useState('');
  const load = useCallback(signal => request(`/booking?date=${encodeURIComponent(day)}`, { signal }), [day]), resource = useRead(load);
  const write = useWrite(), notify = useNotify(), navigate = useNavigate();
  const receive = async row => {
    const result = await write.run(() => request('/nurse/bookings/accept', { method: 'POST', body: { bookingCode: row.bookingCode } }));
    const visitId = result?.data?.visit?._id;
    if (visitId) { notify('Đã mở hồ sơ của lượt khám.'); navigate(`/care/visits/${visitId}?tab=vitals`); }
  };
  const decide = async (row, action, reason) => {
    const result = await write.run(() => request(`/booking/${row._id}/${action}`, { method: 'PUT', body: reason ? {reason} : {} }));
    if (result) { notify('Đã cập nhật phiếu đặt khám.'); resource.reload(); }
  };
  const needle = search.trim().toLocaleLowerCase('vi-VN');
  const rows = (resource.data?.data || []).filter(row => `${row.bookingCode} ${row.patientName} ${row.patientCode} ${row.doctorName}`.toLocaleLowerCase('vi-VN').includes(needle));
  return <Stack spacing={3}><PageTitle title="Phiếu đặt khám và tiếp nhận" description="Mở đúng lượt khám từ phiếu đã đặt; theo dõi trạng thái khi bác sĩ hoàn tất." action={<Button component={Link} to="/care/reception" variant="outlined">Tiếp nhận trực tiếp</Button>} />
    <Panel><Stack direction={{ xs: 'column', sm: 'row' }} gap={2} mb={3}><TextField label="Ngày hẹn" type="date" value={day} onChange={event => { if (event.target.value) setDay(event.target.value); }} InputLabelProps={{ shrink: true }} sx={{ minWidth: 180, flexShrink: 0 }} /><TextField label="Tìm mã phiếu hoặc tên người đi khám" value={search} onChange={event => setSearch(event.target.value)} fullWidth /><Button onClick={resource.reload} sx={{ flexShrink: 0 }}>Tải lại phiếu</Button></Stack>
      <ErrorNotice error={write.failure?.message} />
      {resource.loading ? <Loading /> : resource.error ? <ErrorNotice error={resource.error} onRetry={resource.reload} /> : <DataTable rows={rows} columns={[
        { key: 'bookingCode', label: 'Mã phiếu' }, { key: 'patientName', label: 'Người đi khám', render: row => <><Typography fontWeight={650}>{row.patientName}</Typography><Typography variant="body2">{row.patientCode}</Typography></> },
        { key: 'doctorName', label: 'Bác sĩ' }, { key: 'roomName', label: 'Phòng khám' }, { key: 'queueNumber', label: 'STT' },
        { key: 'bookingState', label: 'Trạng thái', render: row => labels[row.bookingState] || row.bookingState },
        { key: 'actions', label: 'Thao tác', render: row => <Stack>
          {row.visitId ? <Button component={Link} to={`/care/visits/${idOf(row.visitId)}`}>Mở hồ sơ khám</Button> : ['BOOKED', 'RESCHEDULED', 'CONFIRMED'].includes(row.bookingState) && <Button onClick={() => receive(row)} disabled={write.busy || day !== todayVN()}>Tiếp nhận</Button>}
          {!row.visitId && row.bookingState === 'BOOKED' && <Button onClick={() => decide(row, 'confirm')} disabled={write.busy}>Xác nhận lịch</Button>}
          {!row.visitId && row.bookingState === 'CANCEL_REQUESTED' && <><Button color="error" onClick={() => decide(row, 'approve-cancel')} disabled={write.busy}>Duyệt hủy</Button><Button onClick={() => {setRejecting(row);setReason('');}} disabled={write.busy}>Giữ lịch</Button></>}
        </Stack> }
      ]} />}
    </Panel>{rejecting && <FormDialog title="Lý do giữ lịch hẹn" onClose={()=>setRejecting(null)} onSubmit={async e=>{e.preventDefault();const result=await write.run(()=>request(`/booking/${rejecting._id}/reject-cancel`,{method:'PUT',body:{reason}}));if(result){setRejecting(null);resource.reload();}}} busy={write.busy} error={write.failure}><TextField label="Lý do từ chối hủy" multiline minRows={2} required value={reason} onChange={e=>setReason(e.target.value)} inputProps={{maxLength:1000}} /></FormDialog>}
  </Stack>;
}