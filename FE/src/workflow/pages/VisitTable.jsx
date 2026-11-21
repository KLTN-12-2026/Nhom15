import React, { useMemo, useState } from 'react';
import { Alert, Box, Button, MenuItem, Pagination, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { STATUS } from '../api';
import { useHospital } from '../HospitalContext';
import { ApiErrors, EntityName, formatDate, OpenVisit, Panel, StatusChip } from '../ui';

export default function VisitTable({ area, title = 'Danh sách lượt khám' }) {
  const { visits, doctors, patients, query, filter, pagination, recentOnly, loading, reload } = useHospital();
  const [search, setSearch] = useState('');
  const rows = useMemo(() => visits.filter(visit => {
    const patient = typeof visit.patientId === 'object' ? visit.patientId : patients.find(row => row._id === visit.patientId);
    return `${visit._id} ${patient?.fullName || ''} ${patient?.patientCode || ''}`.toLocaleLowerCase('vi').includes(search.toLocaleLowerCase('vi'));
  }), [visits, patients, search]);
  return <Panel>
    <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={2} mb={2}>
      <Typography variant="h6">{title}</Typography><Button onClick={reload} disabled={loading} variant="outlined" size="small">Tải lại danh sách</Button>
    </Stack>
    <ApiErrors names={['visits']} />
    {recentOnly && <Alert severity="info" sx={{ mb: 2 }}>
      BE chưa có GET danh sách lượt khám. Bảng hiện các lượt đã tạo hoặc mở trên trình duyệt này; mỗi lượt được tải lại từ BE. Dùng ô ID bên dưới để mở lượt cũ.
    </Alert>}
    <Box mb={3}><OpenVisit area={area} /></Box>
    <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} mb={2}>
      <TextField size="small" label="Trạng thái" select value={query.status} onChange={event => filter({ status: event.target.value })} sx={{ minWidth: 160 }}>
        <MenuItem value="">Tất cả trạng thái</MenuItem>{Object.entries(STATUS).map(([value, item]) => <MenuItem key={value} value={value}>{item.label}</MenuItem>)}
      </TextField>
      <TextField size="small" label="Bác sĩ" select value={doctors.some(row => row._id === query.doctorId) ? query.doctorId : ''} onChange={event => filter({ doctorId: event.target.value })} sx={{ minWidth: 220 }}>
        <MenuItem value="">Tất cả bác sĩ</MenuItem>{doctors.map(row => <MenuItem key={row._id} value={row._id}>{row.fullName}{row.isActive === false ? ' (đã ngừng hoạt động)' : ''}</MenuItem>)}
      </TextField>
      <TextField size="small" fullWidth label="Tìm tên, mã bệnh nhân hoặc ID trong trang này" value={search} onChange={event => setSearch(event.target.value)} />
    </Stack>
    <TableContainer><Table size="small" sx={{ minWidth: 760 }}>
      <TableHead><TableRow>{['Bệnh nhân', 'Bác sĩ phụ trách', 'Tiếp nhận', 'Trạng thái', 'Thao tác'].map(text => <TableCell key={text}>{text}</TableCell>)}</TableRow></TableHead>
      <TableBody>{rows.map(visit => <TableRow key={visit._id} hover>
        <TableCell><EntityName value={visit.patientId} rows={patients} codeKey="patientCode" /></TableCell>
        <TableCell><EntityName value={visit.doctorId} rows={doctors} codeKey="doctorCode" /></TableCell>
        <TableCell>{formatDate(visit.createdAt || visit.examinedAt)}</TableCell>
        <TableCell><StatusChip value={visit.status} /></TableCell>
        <TableCell><Button component={Link} to={`/${area}/visits/${visit._id}`} size="small">{area === 'nurse' ? 'Xem chỉ số' : 'Mở lượt khám'}</Button></TableCell>
      </TableRow>)}
        {!rows.length && <TableRow><TableCell colSpan={5} align="center" sx={{ py: 5 }}>{loading ? 'Đang tải dữ liệu…' : 'Chưa có lượt khám phù hợp.'}</TableCell></TableRow>}
      </TableBody>
    </Table></TableContainer>
    {!recentOnly && <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems="center" justifyContent="space-between" mt={2}>
      <Typography variant="body2" color="text.secondary">{pagination.total !== undefined ? `${pagination.total} lượt khám` : '20 lượt mỗi trang'}</Typography>
      <Pagination count={Math.max(1, Number(pagination.totalPages) || 1)} page={query.page} onChange={(_, page) => filter({ page })} disabled={loading} color="primary" />
    </Stack>}
  </Panel>;
}
