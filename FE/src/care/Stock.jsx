import React, { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Autocomplete, Button, Checkbox, FormControlLabel, MenuItem, Pagination, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { all, get, send, number, query, todayVN } from './api';
import { DataTable, ErrorNotice, FormDialog, Loading, PageTitle, Panel, Text, date, money, useNotify, useRead, useWrite } from './ui';

function Receive({ onClose, onSaved }) {
  const loadMedicines = useCallback(signal => all('/medicines?isActive=true', signal), []), medicines = useRead(loadMedicines);
  const [medicine, setMedicine] = useState(null), [batchId, setBatchId] = useState('new');
  const loadBatches = useCallback(signal => medicine ? all(`/batches?medicineId=${medicine._id}&isActive=true&expired=false`, signal) : Promise.resolve([]), [medicine]), batches = useRead(loadBatches);
  const [form, setForm] = useState({ batchCode: '', expiryDate: '', quantity: '', unitCost: '0', reason: '' });
  const write = useWrite(), notify = useNotify(), selected = batches.data?.find(b => b._id === batchId);
  const set = key => value => setForm(previous => ({ ...previous, [key]: value }));
  const submit = async event => {
    event.preventDefault();
    const payload = await write.run(async () => {
      if (!medicine) throw new Error('Chọn thuốc cần nhập kho.');
      return send('/stock/receive', 'POST', { medicineId: medicine._id, batchCode: selected?.batchCode || form.batchCode, expiryDate: selected?.expiryDate || form.expiryDate, quantity: number(form.quantity, 'Số lượng nhập', 1), unitCost: number(form.unitCost, 'Giá nhập mỗi đơn vị'), reason: form.reason, expectedVersion: selected ? selected.version : null });
    });
    if (payload) { notify('Đã nhập thuốc vào kho.'); onSaved(); onClose(); }
  };
  return <FormDialog title="Nhập thuốc vào kho" onClose={onClose} onSubmit={submit} busy={write.busy} error={write.failure} disabled={!medicine || batches.loading}>
    <ErrorNotice error={medicines.error} onRetry={medicines.reload} />
    <Autocomplete options={medicines.data || []} value={medicine} loading={medicines.loading} disabled={write.busy} getOptionLabel={item => `${item.name} · ${item.code}`} isOptionEqualToValue={(a, b) => a._id === b._id} onChange={(_, value) => { setMedicine(value); setBatchId('new'); }} renderInput={props => <TextField {...props} label="Thuốc nhập kho" required />} />
    <ErrorNotice error={batches.error} onRetry={batches.reload} />
    <TextField select label="Lô nhập" value={batchId} disabled={write.busy || batches.loading} onChange={event => { const next = batches.data?.find(b => b._id === event.target.value); setBatchId(event.target.value); if (next) setForm(old => ({ ...old, unitCost: next.unitCost })); }}><MenuItem value="new">Tạo lô mới</MenuItem>{batches.data?.map(b => <MenuItem key={b._id} value={b._id}>{b.batchCode} · Hạn {b.expiryDate} · Tồn {b.quantity}</MenuItem>)}</TextField>
    <Text label="Số lô" value={selected?.batchCode || form.batchCode} onChange={set('batchCode')} required maxLength={50} disabled={write.busy || Boolean(selected)} />
    <TextField label="Hạn sử dụng" type="date" value={selected?.expiryDate || form.expiryDate} onChange={event => set('expiryDate')(event.target.value)} InputLabelProps={{ shrink: true }} inputProps={{ min: todayVN() }} required disabled={write.busy || Boolean(selected)} />
    <TextField label={`Số lượng nhập${medicine ? ` (${medicine.unit})` : ''}`} type="number" value={form.quantity} onChange={event => set('quantity')(event.target.value)} inputProps={{ min: 1, step: 1 }} required disabled={write.busy} />
    <TextField label="Giá nhập mỗi đơn vị (VNĐ)" type="number" value={form.unitCost} onChange={event => set('unitCost')(event.target.value)} inputProps={{ min: 0, step: 1 }} required disabled={write.busy} />
    <Text label="Lý do nhập kho" value={form.reason} onChange={set('reason')} required rows={2} maxLength={1000} disabled={write.busy} />
  </FormDialog>;
}
function BatchEditor({ batch, mode, onClose, onSaved }) {
  const [form, setForm] = useState({ quantity: batch.quantity, expiryDate: batch.expiryDate, isActive: batch.isActive, reason: '' });
  const write = useWrite(), notify = useNotify(), set = key => value => setForm(previous => ({ ...previous, [key]: value }));
  const submit = async event => {
    event.preventDefault();
    const payload = await write.run(() => send(`/batches/${batch._id}${mode === 'adjust' ? '/adjust' : ''}`, mode === 'adjust' ? 'POST' : 'PATCH', { expectedVersion: batch.version, reason: form.reason, ...(mode === 'adjust' ? { quantity: number(form.quantity, 'Tồn kho sau kiểm kê') } : { expiryDate: form.expiryDate, isActive: form.isActive }) }));
    if (payload) { notify(mode === 'adjust' ? 'Đã điều chỉnh tồn kho.' : 'Đã cập nhật lô thuốc.'); onSaved(); onClose(); }
  };
  return <FormDialog title={mode === 'adjust' ? 'Điều chỉnh tồn kho' : 'Cập nhật lô và hạn dùng'} onClose={onClose} onSubmit={submit} busy={write.busy} error={write.failure}>
    <Typography fontWeight={650}>{batch.medicineId.name} · Lô {batch.batchCode}</Typography><Typography>Tồn hiện tại: {batch.quantity} {batch.medicineId.unit}</Typography>
    {mode === 'adjust' ? <TextField label="Số lượng thực tế sau kiểm kê" type="number" value={form.quantity} onChange={event => set('quantity')(event.target.value)} inputProps={{ min: 0, step: 1 }} required disabled={write.busy} /> : <>
      <TextField label="Hạn sử dụng" type="date" value={form.expiryDate} onChange={event => set('expiryDate')(event.target.value)} InputLabelProps={{ shrink: true }} required disabled={write.busy} />
      <FormControlLabel control={<Checkbox checked={form.isActive} onChange={event => set('isActive')(event.target.checked)} disabled={write.busy} />} label="Lô đang được sử dụng" />
    </>}
    <Text label="Lý do thay đổi" value={form.reason} onChange={set('reason')} required rows={2} maxLength={1000} disabled={write.busy} />
  </FormDialog>;
}
const movementNames = { receive: 'Nhập kho', adjust: 'Kiểm kê', dispense: 'Cấp thuốc', batch_update: 'Cập nhật lô' };
export default function Stock() {
  const [tab, setTab] = useState('batches'), [medicine, setMedicine] = useState(null), [expired, setExpired] = useState(''), [page, setPage] = useState(1), [dialog, setDialog] = useState(null);
  const loadMedicines = useCallback(signal => all('/medicines', signal), []), medicines = useRead(loadMedicines);
  const load = useCallback(signal => get(`${tab === 'batches' ? '/batches' : '/stock/movements'}?${query({ page, limit: 20, medicineId: medicine?._id, ...(tab === 'batches' ? { expired } : {}) })}`, signal), [tab, medicine, expired, page]), resource = useRead(load);
  return <Stack spacing={3}>
    <PageTitle title="Kho thuốc và hạn dùng" description="Theo dõi lô thuốc, số lượng, hạn sử dụng và các lần nhập, điều chỉnh, cấp thuốc." action={<Button variant="contained" onClick={() => setDialog({ mode: 'receive' })}>Nhập kho</Button>} />
    <Button component={Link} to="/stock-alerts" variant="outlined">Xem cảnh báo tồn kho và hạn dùng</Button>
    <Panel><Tabs value={tab} onChange={(_, value) => { setTab(value); setPage(1); }} sx={{ mb: 3 }}><Tab label="Lô và tồn kho" value="batches" /><Tab label="Biến động kho" value="movements" /></Tabs>
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={2} mb={3}><Autocomplete options={medicines.data || []} value={medicine} getOptionLabel={item => `${item.name} · ${item.code}`} isOptionEqualToValue={(a, b) => a._id === b._id} onChange={(_, value) => { setMedicine(value); setPage(1); }} renderInput={props => <TextField {...props} label="Lọc theo thuốc" />} sx={{ minWidth: 260, flex: 1 }} />
        {tab === 'batches' && <TextField select label="Hạn dùng" value={expired} onChange={event => { setExpired(event.target.value); setPage(1); }} sx={{ minWidth: 170 }}><MenuItem value="">Tất cả</MenuItem><MenuItem value="false">Còn hạn</MenuItem><MenuItem value="true">Đã hết hạn</MenuItem></TextField>}
        <Button onClick={resource.reload}>Tải lại kho</Button>
      </Stack><ErrorNotice error={medicines.error} onRetry={medicines.reload} />
      {resource.loading ? <Loading /> : resource.error ? <ErrorNotice error={resource.error} onRetry={resource.reload} /> : <>
        {tab === 'batches' ? <DataTable rows={resource.data?.data || []} columns={[
          { key: 'medicine', label: 'Thuốc', render: row => <><Typography fontWeight={650}>{row.medicineId?.name || 'Không còn thông tin thuốc'}</Typography><Typography variant="caption">{row.medicineId?.code}</Typography></> },
          { key: 'batchCode', label: 'Số lô' }, { key: 'expiryDate', label: 'Hạn dùng', render: row => <Typography color={row.expired ? 'error' : 'text.primary'}>{row.expiryDate}{row.expired ? ' · Hết hạn' : ''}</Typography> },
          { key: 'quantity', label: 'Tồn thực tế', render: row => `${row.quantity} ${row.medicineId?.unit || ''}` }, { key: 'unitCost', label: 'Giá nhập gần nhất', render: row => money(row.unitCost) },
          { key: 'isActive', label: 'Sử dụng', render: row => row.isActive ? 'Đang sử dụng' : 'Đã ngừng' },
          { key: 'actions', label: 'Thao tác', render: row => row.medicineId && <Stack><Button onClick={() => setDialog({ mode: 'adjust', batch: row })}>Kiểm kê</Button><Button onClick={() => setDialog({ mode: 'metadata', batch: row })}>Lô và hạn dùng</Button></Stack> }
        ]} /> : <DataTable rows={resource.data?.data || []} columns={[
          { key: 'createdAt', label: 'Thời điểm', render: row => date(row.createdAt) }, { key: 'medicineId', label: 'Thuốc', render: row => row.medicineId?.name || '—' }, { key: 'batchId', label: 'Lô', render: row => row.batchId?.batchCode || '—' },
          { key: 'type', label: 'Nghiệp vụ', render: row => movementNames[row.type] }, { key: 'quantityChange', label: 'Thay đổi', render: row => `${row.quantityChange > 0 ? '+' : ''}${row.quantityChange}` }, { key: 'afterQuantity', label: 'Tồn sau thao tác' }, { key: 'reason', label: 'Lý do', width: 200 }
        ]} />}
        <Pagination sx={{ mt: 3 }} count={Math.max(1, resource.data?.pagination.totalPages || 1)} page={page} onChange={(_, value) => setPage(value)} />
      </>}
      <Alert severity="info" sx={{ mt: 3 }}>Lô hết hạn hoặc ngừng sử dụng được giữ trong sổ kho và không dùng để cấp thuốc.</Alert>
    </Panel>
    {dialog?.mode === 'receive' && <Receive onClose={() => setDialog(null)} onSaved={() => { resource.reload(); medicines.reload(); }} />}
    {dialog?.batch && <BatchEditor {...dialog} onClose={() => setDialog(null)} onSaved={() => { resource.reload(); medicines.reload(); }} />}
  </Stack>;
}