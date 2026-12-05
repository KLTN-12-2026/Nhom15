import { useAuth } from '../auth/AuthProvider';
import React, { useCallback, useState } from 'react';
import { Alert, Autocomplete, Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { Link, useSearchParams } from 'react-router-dom';
import { listDoctors, number, todayVN } from './api';
import { request } from '../workflow/api';
import { DataTable, ErrorNotice, FormDialog, Loading, PageTitle, Panel, Text, useNotify, useRead, useWrite } from './ui';

function CreateSchedule({ onClose, onSaved }) {
  const { role } = useAuth();
  const load = useCallback(signal => ['Doctor','HeadDoctor'].includes(role) ? request('/doctor/my-profile',{signal}).then(result=>[result.data]) : listDoctors(signal), [role]), doctors = useRead(load);
  const [form, setForm] = useState({ doctorId: '', workDate: todayVN(), shift: 'MORNING', roomName: '', departmentName: '', facilityCode: 'MAIN', maxPatientsPerShift: 15, note: '' });
  const facilityLoad=useCallback(signal=>request('/facilities',{signal}),[]), facilities=useRead(facilityLoad);
  const write = useWrite(), notify = useNotify(), update = key => value => setForm(old => ({ ...old, [key]: value }));
  const submit = async event => {
    event.preventDefault();
    const result = await write.run(() => request('/doctor-schedules', { method: 'POST', body: { ...form, maxPatientsPerShift: number(form.maxPatientsPerShift, 'Số lượt tối đa', 1, 1000) } }));
    if (result) { notify('Đã lưu lịch làm việc của bác sĩ.'); onSaved(); onClose(); }
  };
  const options = (doctors.data || []).filter(doctor => doctor.isActive);
  return <FormDialog title="Thiết lập lịch làm việc bác sĩ" onClose={onClose} onSubmit={submit} busy={write.busy} error={write.failure} disabled={!form.doctorId || doctors.loading}>
    <ErrorNotice error={doctors.error} onRetry={doctors.reload} />
    <Autocomplete options={options} value={options.find(doctor => doctor._id === form.doctorId) || null} getOptionLabel={doctor => `${doctor.fullName} · ${doctor.specialty}`} isOptionEqualToValue={(a, b) => a._id === b._id} onChange={(_, doctor) => { update('doctorId')(doctor?._id || ''); update('departmentName')(doctor?.specialty || ''); }} disabled={write.busy} renderInput={props => <TextField {...props} label="Bác sĩ làm việc" required />} />
    {!doctors.loading && !options.length && <Alert severity="info" action={<Button component={Link} to="/care/reception">Thêm bác sĩ</Button>}>Thêm bác sĩ trước khi thiết lập ca làm việc.</Alert>}
    <TextField label="Ngày làm việc" type="date" value={form.workDate} onChange={event => update('workDate')(event.target.value)} InputLabelProps={{ shrink: true }} inputProps={{ min: todayVN() }} required disabled={write.busy} />
    <TextField label="Buổi khám" select value={form.shift} onChange={event => update('shift')(event.target.value)} disabled={write.busy}><MenuItem value="MORNING">Sáng</MenuItem><MenuItem value="AFTERNOON">Chiều</MenuItem><MenuItem value="EVENING">Tối</MenuItem></TextField>
    <ErrorNotice error={facilities.error} onRetry={facilities.reload} /><TextField select label="Cơ sở khám" value={form.facilityCode} onChange={e=>update('facilityCode')(e.target.value)}>{(facilities.data?.data||[]).map(f=><MenuItem key={f._id} value={f._id}>{f.name}</MenuItem>)}</TextField>
    <Text label="Phòng khám" value={form.roomName} onChange={update('roomName')} required maxLength={100} disabled={write.busy} />
    <Text label="Chuyên khoa" value={form.departmentName} onChange={update('departmentName')} required maxLength={150} disabled={write.busy} />
    <TextField label="Số lượt tối đa trong ca" type="number" value={form.maxPatientsPerShift} onChange={event => update('maxPatientsPerShift')(event.target.value)} inputProps={{ min: 1, max: 1000, step: 1 }} disabled={write.busy} required />
    <Text label="Ghi chú ca làm việc" value={form.note} onChange={update('note')} rows={2} disabled={write.busy} />
  </FormDialog>;
}
export default function Schedules() {
  const [params] = useSearchParams();
  const [editing, setEditing] = useState(null);
  const [day, setDay] = useState(todayVN()), [creating, setCreating] = useState(params.get('create') === '1');
  const load = useCallback(signal => request(`/doctor-schedules?workDate=${encodeURIComponent(day)}`, { signal }), [day]), resource = useRead(load);
  return <Stack spacing={3}><PageTitle title="Lịch làm việc bác sĩ" description="Thiết lập ca khám dùng chung cho đặt lịch, tiếp nhận và hàng chờ." action={<Button variant="contained" onClick={() => setCreating(true)}>Thêm ca làm việc</Button>} />
    <Panel><Stack direction="row" gap={2} mb={3}><TextField label="Ngày làm việc" type="date" value={day} onChange={event => { if (event.target.value) setDay(event.target.value); }} InputLabelProps={{ shrink: true }} /><Button onClick={resource.reload}>Tải lại lịch</Button></Stack>
      {resource.loading ? <Loading /> : resource.error ? <ErrorNotice error={resource.error} onRetry={resource.reload} /> : <DataTable rows={resource.data?.data || []} columns={[
        { key: 'doctorId', label: 'Bác sĩ', render: row => row.doctorId?.fullName || 'Chưa có thông tin' },
        { key: 'workDate', label: 'Ngày' }, { key: 'shift', label: 'Buổi', render: row => ({ MORNING: 'Sáng', AFTERNOON: 'Chiều', EVENING: 'Tối' })[row.shift] || row.shift },
        { key: 'facilityCode', label: 'Cơ sở' }, { key: 'departmentName', label: 'Chuyên khoa' }, { key: 'roomName', label: 'Phòng khám' }, { key: 'maxPatientsPerShift', label: 'Số lượt tối đa' },
        { key: 'status', label: 'Trạng thái', render: row => row.status === 'ACTIVE' ? 'Đang hoạt động' : 'Đã hủy' },
        { key: 'edit', label: 'Thao tác', render: row => row.status === 'ACTIVE' && <Button onClick={() => setEditing(row)}>Sửa / hủy ca</Button> },
        { key: 'queue', label: 'Hàng chờ', render: row => <Button component={Link} to={`/care?doctorScheduleId=${row._id}&status=waiting`}>Xem lượt khám</Button> }
      ]} />}
      <Typography variant="body2" color="text.secondary" mt={2}>Khung giờ được tạo theo buổi khám; người đặt lịch chọn khung giờ còn chỗ từ ca này.</Typography>
    </Panel>{editing && <EditSchedule row={editing} onClose={() => setEditing(null)} onSaved={resource.reload} />}{creating && <CreateSchedule onClose={() => setCreating(false)} onSaved={resource.reload} />}
  </Stack>;
}
function EditSchedule({ row, onClose, onSaved }) {
 const [form, setForm] = useState({roomName:row.roomName,departmentName:row.departmentName,maxPatientsPerShift:row.maxPatientsPerShift,status:row.status,note:row.note||''}); const write=useWrite();
 const submit=async e=>{e.preventDefault(); if(await write.run(()=>request(`/doctor-schedules/${row._id}`,{method:'PUT',body:{...form,maxPatientsPerShift:number(form.maxPatientsPerShift,'Số lượt tối đa',1,1000),expectedVersion:row.__v||0}}))) {onSaved();onClose();}};
 return <FormDialog title="Sửa hoặc hủy ca làm việc" onClose={onClose} onSubmit={submit} busy={write.busy} error={write.failure}><Alert severity="info">Ca đã có lịch hẹn phải được xử lý hết các lịch hẹn trước khi sửa hoặc hủy. Ca hủy được giữ để tra cứu.</Alert>{[['roomName','Phòng khám'],['departmentName','Chuyên khoa'],['note','Ghi chú']].map(([key,label])=><TextField key={key} label={label} value={form[key]} onChange={e=>setForm(old=>({...old,[key]:e.target.value}))} required={key!=='note'} />)}<TextField label="Số lượt tối đa" type="number" value={form.maxPatientsPerShift} onChange={e=>setForm(old=>({...old,maxPatientsPerShift:e.target.value}))} inputProps={{min:1,max:1000,step:1}} /><TextField select label="Trạng thái" value={form.status} onChange={e=>setForm(old=>({...old,status:e.target.value}))}><MenuItem value="ACTIVE">Đang hoạt động</MenuItem><MenuItem value="CANCELLED">Hủy ca</MenuItem></TextField></FormDialog>;
}
