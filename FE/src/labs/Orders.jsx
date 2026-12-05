import { useAuth } from '../auth/AuthProvider';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Grid, Pagination, Stack, Tab, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tabs, TextField, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { Link, useParams } from 'react-router-dom';
import { getVisit, listLabOrders } from './api';
import CreateOrderDialog from './CreateOrderDialog';
import OrderDialog from './OrderDialog';
import { Empty, ErrorNotice, Flag, Loading, OrderStatus, PageTitle, Panel, Person, ResultValue, codeOf, date, personName, shortId, useRead } from './ui';

export default function Orders({ orderListPath = '/labs/orders', visitPath = '/labs/visits', catalogPath = '/labs/tests' }) {
  const { visitId } = useParams(); const {role}=useAuth();
  const [from,setFrom]=useState(''),[to,setTo]=useState('');
  const [page, setPage] = useState(1), [tab, setTab] = useState('all'), [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false), [selected, setSelected] = useState('');
  const load = useCallback(signal => listLabOrders({ page, visitId, from, to, ...(['pending','in_progress'].includes(tab) ? { status: tab } : tab === 'abnormal' ? { isAbnormal: true } : {}) }, signal), [page, visitId, tab, from, to]);
  const orders = useRead(load);
  const loadVisit = useCallback(signal => visitId ? getVisit(visitId, signal) : Promise.resolve({ data: null }), [visitId]);
  const visitResource = useRead(loadVisit), visit = visitResource.data?.data;
  useEffect(() => { setPage(1); setTab('all'); setSearch(''); setCreating(false); setSelected(''); }, [visitId]);
  const rows = orders.data?.data || [];
  const needle = search.trim().toLocaleLowerCase('vi-VN');
  const visible = rows.filter(order => `${personName(order.patientId)} ${codeOf(order.patientId)} ${order.testSnapshot.testName} ${order.testSnapshot.testCode} ${personName(order.doctorId)}`.toLocaleLowerCase('vi-VN').includes(needle));
  const canCreate = ['Admin','Doctor','HeadDoctor'].includes(role) && (!visitId || Boolean(visit && ['waiting', 'in_progress'].includes(visit.status) && visit.doctorId));
  const refresh = () => { orders.reload(); if (visitId) visitResource.reload(); };
  const saved = () => orders.reload();
  return <>
    {visitId && <Button component={Link} to={orderListPath} sx={{ mb: 2 }}>Tất cả chỉ định</Button>}
    <PageTitle title={visitId ? 'Xét nghiệm của lượt khám' : 'Chỉ định & kết quả'} description="Theo dõi chỉ định, ghi nhận kết quả và xem các kết quả cần lưu ý." action={<Button variant="contained" startIcon={<AddIcon />} onClick={() => setCreating(true)} disabled={!canCreate}>Tạo chỉ định</Button>} />
    {visitId && <Panel sx={{ mb: 3 }}>
      {visitResource.loading ? <Loading label="Đang tải lượt khám" /> : visitResource.error ? <ErrorNotice error={visitResource.error} onRetry={visitResource.reload} /> : visit && <>
        <Grid container spacing={2}><Grid item xs={12} sm={5}><Typography variant="body2" color="text.secondary" mb={0.7}>Bệnh nhân</Typography><Person value={visit.patientId} /></Grid><Grid item xs={12} sm={5}><Typography variant="body2" color="text.secondary" mb={0.7}>Bác sĩ phụ trách</Typography><Person value={visit.doctorId} /></Grid><Grid item xs={12} sm={2}><Typography variant="body2" color="text.secondary">Lượt khám</Typography><Typography fontWeight={650}>{shortId(visit._id)}</Typography></Grid></Grid>
        {!canCreate && <Alert severity="info" sx={{ mt: 2 }}>{visit.status === 'completed' ? 'Lượt khám đã hoàn thành. Bạn vẫn có thể ghi nhận kết quả cho các chỉ định đã tạo.' : visit.status === 'cancelled' ? 'Lượt khám đã hủy. Các chỉ định được giữ để tra cứu.' : 'Lượt khám cần bác sĩ phụ trách trước khi tạo chỉ định.'}</Alert>}
      </>}
    </Panel>}
    <Panel>
      <Tabs value={tab} onChange={(_, value) => { setTab(value); setPage(1); }} aria-label="Lọc chỉ định xét nghiệm" variant="scrollable" scrollButtons="auto" sx={{ borderBottom: '1px solid #e2eaf0', mb: 3 }}><Tab label="Tất cả" value="all" /><Tab label="Chờ kết quả" value="pending" /><Tab label="Đang thực hiện" value="in_progress" /><Tab label="Bất thường" value="abnormal" /></Tabs>
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={2} mb={3}><TextField label="Tìm bệnh nhân hoặc xét nghiệm trong trang này" size="small" fullWidth value={search} onChange={event => setSearch(event.target.value)} /><Button variant="outlined" onClick={refresh} disabled={orders.loading} sx={{ flexShrink: 0 }}>Tải lại</Button></Stack>
      <Stack direction={{xs:'column',sm:'row'}} gap={2} mb={3}><TextField label="Chỉ định từ ngày" type="date" value={from} onChange={e=>{setFrom(e.target.value);setPage(1);}} InputLabelProps={{shrink:true}}/><TextField label="Chỉ định đến ngày" type="date" value={to} onChange={e=>{setTo(e.target.value);setPage(1);}} InputLabelProps={{shrink:true}}/></Stack>
      <ErrorNotice error={orders.error} onRetry={orders.reload} />
      {orders.loading ? <Loading label="Đang tải chỉ định" /> : orders.data && <>
        {rows.length === 0 ? <Empty title={tab === 'abnormal' ? 'Chưa có kết quả bất thường trong danh sách này' : tab === 'pending' ? 'Không có chỉ định đang chờ kết quả' : 'Chưa có chỉ định xét nghiệm'} detail={tab === 'all' ? 'Tạo chỉ định để ghi nhận xét nghiệm cho lượt khám.' : 'Danh sách được lọc theo trạng thái hiện tại.'} action={tab === 'all' && canCreate ? <Button onClick={() => setCreating(true)}>Tạo chỉ định</Button> : null} /> : visible.length === 0 ? <Empty title="Không có kết quả trong trang đang xem" detail="Thử tên khác hoặc chuyển trang chỉ định." /> : <TableContainer><Table aria-label="Chỉ định xét nghiệm" sx={{ minWidth: 1050 }}>
          <TableHead><TableRow><TableCell>Bệnh nhân / lượt khám</TableCell><TableCell>Xét nghiệm</TableCell><TableCell>Bác sĩ</TableCell><TableCell>Kết quả</TableCell><TableCell>Trạng thái</TableCell><TableCell>Đánh giá</TableCell><TableCell align="right">Thao tác</TableCell></TableRow></TableHead>
          <TableBody>{visible.map(order => <TableRow key={order._id} hover sx={order.isAbnormal === true ? { bgcolor: '#fff8f7' } : undefined}>
            <TableCell><Person value={order.patientId} /><Button component={Link} to={`${visitPath}/${typeof order.visitId === 'object' ? order.visitId._id : order.visitId}`} size="small" sx={{ px: 0, mt: 0.5 }}>Lượt {shortId(typeof order.visitId === 'object' ? order.visitId._id : order.visitId)}</Button></TableCell>
            <TableCell sx={{ maxWidth: 250 }}><Typography fontWeight={650}>{order.testSnapshot.testName}</Typography><Typography variant="body2" color="text.secondary">{order.testSnapshot.testCode}</Typography><Typography variant="caption" color="text.secondary">{date(order.createdAt)}</Typography></TableCell>
            <TableCell><Person value={order.doctorId} /></TableCell><TableCell sx={{ maxWidth: 220 }}><ResultValue result={order.result} snapshot={order.testSnapshot} /></TableCell>
            <TableCell><OrderStatus value={order.status} /></TableCell><TableCell><Flag order={order} /></TableCell>
            <TableCell align="right"><Button onClick={() => setSelected(order._id)} sx={{ whiteSpace: 'nowrap' }}>{order.status === 'pending' && ['Admin','Doctor','HeadDoctor','LaboratoryTechnician'].includes(role) ? 'Nhập kết quả' : 'Xem chi tiết'}</Button></TableCell>
          </TableRow>)}</TableBody>
        </Table></TableContainer>}
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems="center" gap={2} mt={3}><Typography variant="body2" color="text.secondary">{orders.data.pagination.total} chỉ định · Trang {page}</Typography><Pagination color="primary" count={Math.max(1, orders.data.pagination.totalPages)} page={page} onChange={(_, value) => setPage(value)} /></Stack>
      </>}
    </Panel>
    {creating && <CreateOrderDialog catalogPath={catalogPath} fixedVisit={visitId ? visit : null} onClose={() => setCreating(false)} onCreated={order => { setCreating(false); setPage(1); saved(); setSelected(order._id); }} />}
    {selected && <OrderDialog id={selected} onClose={() => setSelected('')} onSaved={saved} />}
  </>;
}