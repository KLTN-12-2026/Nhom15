import React, { useMemo, useState } from 'react';
import { Button, Chip, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { useHospital } from '../HospitalContext';
import { ApiErrors, BusyBar, PageHeading, Panel } from '../ui';
import MasterDialog from './MasterDialog';

export default function Doctors() {
  const { doctors } = useHospital();
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState(null);
  const rows = useMemo(() => doctors.filter(row => `${row.doctorCode} ${row.fullName} ${row.specialty}`.toLocaleLowerCase('vi').includes(search.toLocaleLowerCase('vi'))), [doctors, search]);
  return <>
    <PageHeading title="Danh mục bác sĩ" description="Dữ liệu bác sĩ được sử dụng khi tiếp nhận và lọc lượt khám." action={<Button variant="contained" onClick={() => setDialog({})}>Thêm bác sĩ</Button>} />
    <BusyBar /><ApiErrors names={['doctors']} />
    <Panel>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} mb={2} alignItems={{ sm: 'center' }} justifyContent="space-between">
        <Typography variant="h6">{doctors.length} bác sĩ trong hệ thống</Typography>
        <TextField size="small" label="Tìm mã, tên, chuyên khoa" value={search} onChange={event => setSearch(event.target.value)} sx={{ minWidth: 260 }} />
      </Stack>
      <TableContainer><Table size="small"><TableHead><TableRow><TableCell>Mã</TableCell><TableCell>Bác sĩ</TableCell><TableCell>Chuyên khoa</TableCell><TableCell>Số điện thoại</TableCell><TableCell>Trạng thái</TableCell><TableCell /></TableRow></TableHead>
        <TableBody>{rows.map(row => <TableRow key={row._id}><TableCell>{row.doctorCode}</TableCell><TableCell>{row.fullName}</TableCell><TableCell>{row.specialty || '—'}</TableCell><TableCell>{row.phone || '—'}</TableCell><TableCell><Chip size="small" color={row.isActive === false ? 'default' : 'success'} label={row.isActive === false ? 'Ngừng hoạt động' : 'Đang hoạt động'} /></TableCell><TableCell><Button size="small" onClick={() => setDialog(row)}>Cập nhật</Button></TableCell></TableRow>)}
          {!rows.length && <TableRow><TableCell colSpan={6} align="center" sx={{ py: 5 }}>Chưa có bác sĩ phù hợp.</TableCell></TableRow>}
        </TableBody>
      </Table></TableContainer>
    </Panel>
    {dialog && <MasterDialog type="doctors" initial={dialog} onClose={() => setDialog(null)} />}
  </>;
}
