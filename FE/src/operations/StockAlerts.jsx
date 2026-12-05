import React, { useCallback, useState } from 'react';
import { Alert, Button, Stack, TextField, Typography } from '@mui/material';
import { useAuth } from '../auth/AuthProvider';
import { request } from './api';
import { DataTable, ErrorNotice, Loading, PageTitle, Panel, useRead, useWrite } from '../care/ui';
function Settings({ data, reload }) {
  const [form, setForm] = useState(data), write = useWrite();
  return <Panel><Typography variant="h6" mb={2}>Ngưỡng cảnh báo và nhắc lịch</Typography><Stack component="form" spacing={2} onSubmit={async e => { e.preventDefault(); if (await write.run(() => request('/operations/settings', { method: 'PUT', body: { lowStock: Number(form.lowStock), nearExpiryDays: Number(form.nearExpiryDays), reminderHours: Number(form.reminderHours), expectedVersion: data.version } }))) reload(); }}>
    {[['lowStock', 'Cảnh báo khi tồn khả dụng nhỏ hơn hoặc bằng', 0, 1000000], ['nearExpiryDays', 'Cảnh báo trước hạn sử dụng (ngày)', 1, 365], ['reminderHours', 'Nhắc trước giờ khám (giờ)', 1, 168]].map(([key, label, min, max]) => <TextField key={key} label={label} type="number" required value={form[key]} onChange={e => setForm(old => ({ ...old, [key]: e.target.value }))} inputProps={{ min, max, step: 1 }} />)}
    <ErrorNotice error={write.failure?.message} /><Button type="submit" variant="contained" disabled={write.busy}>Lưu thiết lập</Button>
  </Stack></Panel>;
}
export default function StockAlerts() {
  const { role } = useAuth(), load = useCallback(signal => request('/operations/stock-alerts', { signal }), []), r = useRead(load), data = r.data?.data;
  return <Stack spacing={3}><PageTitle title="Cảnh báo kho thuốc" description="Tồn khả dụng loại thuốc đã hết hạn hoặc lô ngừng sử dụng." action={<Button onClick={r.reload}>Tải lại</Button>} />{r.loading ? <Loading /> : r.error ? <ErrorNotice error={r.error} onRetry={r.reload} /> : data && <>
    <Alert severity={data.lowStock.length || data.expiring.length || data.expired.length ? 'warning' : 'success'}>{data.lowStock.length} thuốc tồn thấp · {data.expiring.length} lô sắp hết hạn · {data.expired.length} lô đã hết hạn. Ngưỡng tồn {data.settings.lowStock}, cảnh báo hạn trước {data.settings.nearExpiryDays} ngày.</Alert>
    <Panel><Typography variant="h6" mb={2}>Thuốc sắp hết</Typography><DataTable rows={data.lowStock} columns={[{ key: 'code', label: 'Mã' }, { key: 'name', label: 'Thuốc' }, { key: 'available', label: 'Còn khả dụng' }, { key: 'unit', label: 'Đơn vị' }]} /></Panel>
    {[['expiring', 'Lô sắp hết hạn'], ['expired', 'Lô đã hết hạn']].map(([key, title]) => <Panel key={key}><Typography variant="h6" mb={2}>{title}</Typography><DataTable rows={data[key]} columns={[{ key: 'medicine', label: 'Thuốc', render: row => row.medicine?.name || 'Không còn trong danh mục hoạt động' }, { key: 'batchCode', label: 'Lô' }, { key: 'expiryDate', label: 'Hạn dùng' }, { key: 'quantity', label: 'Tồn thực tế' }]} /></Panel>)}
    {role === 'Admin' && <Settings key={data.settings.version ?? 'new'} data={data.settings} reload={r.reload} />}
  </>}</Stack>;
}
