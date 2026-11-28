import React, { useCallback, useState } from 'react';
import { Box, Button, Checkbox, FormControlLabel, Pagination, Stack, TextField, Typography } from '@mui/material';
import { get, send, query, number } from './api';
import { DataTable, ErrorNotice, FormDialog, Loading, PageTitle, Panel, Text, money, useNotify, useRead, useWrite } from './ui';

function MedicineEditor({ record, onClose, onSaved }) {
  const [form, setForm] = useState({ code: record?.code || '', name: record?.name || '', genericName: record?.genericName || '', strength: record?.strength || '', dosageForm: record?.dosageForm || '', unit: record?.unit || '', price: record?.price ?? '0', notes: record?.notes || '', isActive: record?.isActive ?? true, correctionReason: '' });
  const write = useWrite(), notify = useNotify();
  const set = key => value => setForm(previous => ({ ...previous, [key]: value }));
  const submit = async event => {
    event.preventDefault();
    const payload = await write.run(async () => {
      const { correctionReason, ...data } = form;
      return send(record ? `/medicines/${record._id}` : '/medicines', record ? 'PATCH' : 'POST', { ...data, price: number(data.price, 'Giá mỗi đơn vị'), ...(record ? { expectedVersion: record.version, correctionReason } : {}) });
    });
    if (payload) { notify(record ? 'Đã cập nhật thông tin thuốc.' : 'Đã thêm thuốc.'); onSaved(); onClose(); }
  };
  return <FormDialog title={record ? 'Cập nhật thuốc' : 'Thêm thuốc'} onClose={onClose} onSubmit={submit} busy={write.busy} error={write.failure}>
    <Text label="Mã thuốc" value={form.code} onChange={set('code')} required maxLength={30} disabled={write.busy} />
    <Text label="Tên thuốc" value={form.name} onChange={set('name')} required maxLength={150} disabled={write.busy} />
    <Text label="Hoạt chất" value={form.genericName} onChange={set('genericName')} maxLength={150} disabled={write.busy} />
    <Stack direction={{ xs: 'column', sm: 'row' }} gap={2}><Text label="Hàm lượng" value={form.strength} onChange={set('strength')} maxLength={100} disabled={write.busy} /><Text label="Dạng bào chế" value={form.dosageForm} onChange={set('dosageForm')} maxLength={100} disabled={write.busy} /></Stack>
    <Text label="Đơn vị cấp phát" value={form.unit} onChange={set('unit')} required maxLength={30} helperText="Đơn vị nhỏ nhất dùng khi kê và cấp thuốc, ví dụ viên, chai hoặc ống." disabled={write.busy} />
    <TextField label="Giá mỗi đơn vị (VNĐ)" type="number" value={form.price} onChange={event => set('price')(event.target.value)} required inputProps={{ min: 0, step: 1 }} disabled={write.busy} />
    <Text label="Thông tin và ghi chú thuốc" value={form.notes} onChange={set('notes')} rows={3} disabled={write.busy} />
    <FormControlLabel control={<Checkbox checked={form.isActive} onChange={event => set('isActive')(event.target.checked)} disabled={write.busy} />} label="Đang sử dụng trong danh mục" />
    {record && <Text label="Lý do cập nhật" value={form.correctionReason} onChange={set('correctionReason')} required rows={2} maxLength={1000} disabled={write.busy} />}
  </FormDialog>;
}
export default function Medicines() {
  const [page, setPage] = useState(1), [input, setInput] = useState(''), [search, setSearch] = useState(''), [editing, setEditing] = useState(null);
  const load = useCallback(signal => get(`/medicines?${query({ page, limit: 20, q: search })}`, signal), [page, search]), resource = useRead(load);
  return <Stack spacing={3}>
    <PageTitle title="Danh mục thuốc" description="Quản lý tên thuốc, hoạt chất, hàm lượng, đơn vị cấp phát và giá." action={<Button variant="contained" onClick={() => setEditing({})}>Thêm thuốc</Button>} />
    <Panel><Stack component="form" onSubmit={event => { event.preventDefault(); setPage(1); setSearch(input.trim()); }} direction="row" gap={2} mb={3}><TextField label="Tìm mã, tên thuốc hoặc hoạt chất" value={input} onChange={event => setInput(event.target.value)} fullWidth /><Button type="submit">Tìm kiếm</Button><Button onClick={resource.reload}>Tải lại</Button></Stack>
      {resource.loading ? <Loading /> : resource.error ? <ErrorNotice error={resource.error} onRetry={resource.reload} /> : <>
        <DataTable rows={resource.data?.data || []} columns={[
          { key: 'name', label: 'Thuốc', width: 230, render: item => <><Typography fontWeight={650}>{item.name}</Typography><Typography variant="body2" color="text.secondary">{item.code} · {item.genericName || 'Chưa ghi hoạt chất'}</Typography></> },
          { key: 'strength', label: 'Hàm lượng / dạng', render: item => `${item.strength || '—'} · ${item.dosageForm || '—'}` }, { key: 'unit', label: 'Đơn vị' },
          { key: 'price', label: 'Giá mỗi đơn vị', render: item => money(item.price) }, { key: 'stock', label: 'Tồn còn hạn', render: item => item.stock.available },
          { key: 'isActive', label: 'Sử dụng', render: item => item.isActive ? 'Đang sử dụng' : 'Đã ngừng' }, { key: 'actions', label: 'Thao tác', render: item => <Button onClick={() => setEditing(item)}>Cập nhật</Button> }
        ]} />
        <Box mt={3}><Pagination count={Math.max(1, resource.data?.pagination.totalPages || 1)} page={page} onChange={(_, value) => setPage(value)} /></Box>
      </>}
    </Panel>
    {editing && <MedicineEditor record={editing._id ? editing : null} onClose={() => setEditing(null)} onSaved={resource.reload} />}
  </Stack>;
}