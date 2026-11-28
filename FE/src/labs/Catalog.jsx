import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Grid, MenuItem, Pagination, Stack, Switch, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { getLabTest, listLabTests, saveLabTest } from './api';
import { Empty, ErrorNotice, Loading, PageTitle, Panel, money, rangeText, useNotify, useRead, useWrite } from './ui';

const initial = { testCode: '', testName: '', resultType: 'numeric', unit: '', referenceMin: '', referenceMax: '', referenceNote: '', price: '0', isActive: true };

function TestDialog({ id, onClose, onSaved }) {
  const load = useCallback(signal => id ? getLabTest(id, signal) : Promise.resolve({ data: null }), [id]);
  const resource = useRead(load);
  const record = resource.data?.data;
  const [form, setForm] = useState(initial);
  const write = useWrite(), notify = useNotify();
  useEffect(() => {
    if (resource.data) setForm(record ? { ...initial, ...record, referenceMin: record.referenceMin ?? '', referenceMax: record.referenceMax ?? '', price: String(record.price) } : { ...initial });
  }, [resource.data, record]);
  const change = key => event => setForm(previous => ({ ...previous, [key]: event.target.value }));
  const close = () => { if (!write.lock.current) onClose(); };
  const submit = async event => {
    event.preventDefault();
    const payload = await write.run(() => saveLabTest(form, record));
    if (payload) { notify(id ? 'Đã lưu thay đổi danh mục.' : 'Đã thêm xét nghiệm.'); onSaved(); onClose(); }
  };
  return <Dialog open onClose={close} fullWidth maxWidth="md" aria-labelledby="lab-test-dialog-title">
    <Box component="form" onSubmit={submit}>
      <DialogTitle id="lab-test-dialog-title">{id ? 'Chỉnh sửa xét nghiệm' : 'Thêm xét nghiệm'}</DialogTitle>
      <DialogContent dividers>
        {resource.loading ? <Loading /> : resource.error ? <ErrorNotice error={resource.error} onRetry={resource.reload} /> : <>
          <ErrorNotice error={write.failure?.message} />
          {write.failure?.status === 409 && id && <Button onClick={() => { write.clear(); resource.reload(); }} sx={{ mb: 2 }}>Tải bản mới và đặt lại nội dung đang nhập</Button>}
          <Grid container spacing={2.5} sx={{ pt: 1 }}>
            <Grid item xs={12} sm={4}><TextField label="Mã xét nghiệm" fullWidth required value={form.testCode} onChange={change('testCode')} disabled={write.busy} inputProps={{ maxLength: 30 }} helperText="Chữ, số, gạch ngang hoặc gạch dưới" /></Grid>
            <Grid item xs={12} sm={8}><TextField label="Tên xét nghiệm" fullWidth required value={form.testName} onChange={change('testName')} disabled={write.busy} inputProps={{ maxLength: 150 }} /></Grid>
            <Grid item xs={12} sm={6}><TextField select label="Kiểu kết quả" fullWidth value={form.resultType} onChange={change('resultType')} disabled={write.busy}><MenuItem value="numeric">Dạng số</MenuItem><MenuItem value="text">Dạng chữ</MenuItem></TextField></Grid>
            <Grid item xs={12} sm={6}><TextField label="Đơn vị" fullWidth required={form.resultType === 'numeric'} value={form.unit} onChange={change('unit')} disabled={write.busy} inputProps={{ maxLength: 50 }} /></Grid>
            {form.resultType === 'numeric' && <>
              <Grid item xs={12} sm={6}><TextField label="Cận dưới tham chiếu" type="number" fullWidth required value={form.referenceMin} onChange={change('referenceMin')} disabled={write.busy} inputProps={{ step: 'any' }} /></Grid>
              <Grid item xs={12} sm={6}><TextField label="Cận trên tham chiếu" type="number" fullWidth required value={form.referenceMax} onChange={change('referenceMax')} disabled={write.busy} inputProps={{ step: 'any' }} /></Grid>
            </>}
            <Grid item xs={12}><TextField label="Ghi chú tham chiếu" fullWidth multiline minRows={2} value={form.referenceNote} onChange={change('referenceNote')} disabled={write.busy} inputProps={{ maxLength: 1000 }} helperText="Ghi rõ phương pháp và nhóm đối tượng áp dụng khi cần." /></Grid>
            <Grid item xs={12} sm={6}><TextField label="Giá xét nghiệm (VND)" type="number" fullWidth required value={form.price} onChange={change('price')} disabled={write.busy} inputProps={{ min: 0, step: 1 }} /></Grid>
            <Grid item xs={12} sm={6}><FormControlLabel label="Đang sử dụng" control={<Switch checked={form.isActive} disabled={write.busy} onChange={event => setForm(previous => ({ ...previous, isActive: event.target.checked }))} />} /></Grid>
          </Grid>
          <Alert severity="info" sx={{ mt: 3 }}>Thay đổi danh mục áp dụng cho các chỉ định tạo sau này. Thông tin của chỉ định đã có được giữ theo lúc chỉ định.</Alert>
        </>}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}><Button onClick={close} disabled={write.busy}>Quay lại</Button><Button type="submit" variant="contained" disabled={write.busy || resource.loading || Boolean(resource.error)}>{write.busy ? 'Đang lưu…' : 'Lưu xét nghiệm'}</Button></DialogActions>
    </Box>
  </Dialog>;
}

export default function Catalog() {
  const [page, setPage] = useState(1), [active, setActive] = useState(''), [search, setSearch] = useState('');
  const [editor, setEditor] = useState(null);
  const load = useCallback(signal => listLabTests({ page, isActive: active }, signal), [page, active]);
  const resource = useRead(load);
  const rows = resource.data?.data || [];
  const visible = rows.filter(row => `${row.testCode} ${row.testName}`.toLocaleLowerCase('vi-VN').includes(search.trim().toLocaleLowerCase('vi-VN')));
  return <>
    <PageTitle title="Danh mục xét nghiệm" description="Quản lý xét nghiệm, khoảng tham chiếu và giá áp dụng cho chỉ định mới." action={<Button variant="contained" startIcon={<AddIcon />} onClick={() => setEditor({ id: null })}>Thêm xét nghiệm</Button>} />
    <Panel>
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={2} mb={3}>
        <TextField label="Tìm tên hoặc mã trong trang này" value={search} onChange={event => setSearch(event.target.value)} fullWidth size="small" />
        <TextField select label="Sử dụng" value={active} onChange={event => { setActive(event.target.value); setPage(1); }} size="small" sx={{ minWidth: 180 }}><MenuItem value="">Tất cả</MenuItem><MenuItem value="true">Đang dùng</MenuItem><MenuItem value="false">Ngừng dùng</MenuItem></TextField>
        <Button variant="outlined" onClick={resource.reload} disabled={resource.loading} sx={{ flexShrink: 0 }}>Tải lại</Button>
      </Stack>
      <ErrorNotice error={resource.error} onRetry={resource.reload} />
      {resource.loading ? <Loading /> : resource.data && <>
        {rows.length === 0 ? <Empty title="Chưa có xét nghiệm trong danh mục này" detail="Thêm xét nghiệm và cấu hình kiểu kết quả trước khi tạo chỉ định." action={<Button onClick={() => setEditor({ id: null })}>Thêm xét nghiệm</Button>} /> : visible.length === 0 ? <Empty title="Không có kết quả trong trang đang xem" detail="Thử tên khác hoặc chuyển trang danh mục." /> : <TableContainer><Table aria-label="Danh mục xét nghiệm" sx={{ minWidth: 800 }}>
          <TableHead><TableRow><TableCell>Xét nghiệm</TableCell><TableCell>Kiểu kết quả</TableCell><TableCell>Tham chiếu</TableCell><TableCell>Giá</TableCell><TableCell>Sử dụng</TableCell><TableCell align="right">Thao tác</TableCell></TableRow></TableHead>
          <TableBody>{visible.map(test => <TableRow key={test._id} hover>
            <TableCell><Typography fontWeight={650}>{test.testName}</Typography><Typography variant="body2" color="text.secondary">{test.testCode}</Typography></TableCell>
            <TableCell>{test.resultType === 'numeric' ? 'Dạng số' : 'Dạng chữ'}</TableCell>
            <TableCell sx={{ maxWidth: 280 }}>{rangeText(test)}</TableCell><TableCell sx={{ whiteSpace: 'nowrap' }}>{money(test.price)}</TableCell>
            <TableCell><Chip label={test.isActive ? 'Đang dùng' : 'Ngừng dùng'} color={test.isActive ? 'success' : 'default'} size="small" variant="outlined" /></TableCell>
            <TableCell align="right"><Button onClick={() => setEditor({ id: test._id })} aria-label={`Chỉnh sửa ${test.testName}`}>Chỉnh sửa</Button></TableCell>
          </TableRow>)}</TableBody>
        </Table></TableContainer>}
        <Stack direction={{ xs: 'column', sm: 'row' }} alignItems="center" justifyContent="space-between" gap={2} mt={3}><Typography variant="body2" color="text.secondary">{resource.data.pagination.total} xét nghiệm · Trang {page}</Typography><Pagination count={Math.max(1, resource.data.pagination.totalPages)} page={page} onChange={(_, value) => setPage(value)} color="primary" /></Stack>
      </>}
    </Panel>
    {editor && <TestDialog id={editor.id} onClose={() => setEditor(null)} onSaved={resource.reload} />}
  </>;
}