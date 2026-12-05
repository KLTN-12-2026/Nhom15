import { useSearchParams } from 'react-router-dom';
import React, { useCallback, useState } from 'react';
import { Alert, Box, Button, Grid, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { DataTable, ErrorNotice, Loading, money, PageTitle, Panel, useRead, useWrite } from '../care/ui';
import { todayVN, query } from '../care/api';
import { download, request } from './api';
const definitions = {
  activity: { label: 'Hoạt động khám bệnh', columns: [['period', 'Thời gian'], ['appointments', 'Lịch khám'], ['cancelled', 'Lịch hủy'], ['visits', 'Lượt khám'], ['completed', 'Hoàn thành'], ['revenue', 'Đã thu (VNĐ)']] },
  specialties: { label: 'Bệnh nhân theo chuyên khoa', columns: [['specialty', 'Chuyên khoa'], ['patients', 'Bệnh nhân riêng biệt'], ['visits', 'Lượt khám']] },
  revenue: { label: 'Doanh thu', columns: [['receipt', 'Phiếu thu'], ['invoice', 'Hóa đơn'], ['date', 'Thời điểm thu'], ['method', 'Hình thức'], ['amount', 'Đã thu (VNĐ)']] },
  medicineUsage: { label: 'Sử dụng thuốc', columns: [['code', 'Mã thuốc'], ['name', 'Tên thuốc'], ['unit', 'Đơn vị'], ['quantity', 'Đã cấp'], ['prescriptions', 'Số đơn']] }
};
function ActivityChart({ rows, field, title }) {
  const width = Math.max(600, rows.length * 40), height = 210, max = Math.max(1, ...rows.map(r => r[field]));
  return <Box component="figure" sx={{ m: 0, overflowX: 'auto' }}><Typography component="figcaption" fontWeight={700} mb={1}>{title}</Typography><svg width={width} height={height + 45} role="img" aria-label={`${title}. Số liệu chi tiết trong bảng báo cáo.`}>
    {rows.map((r, i) => { const x = 10 + i * (width / rows.length), w = width / rows.length - 8, h = r[field] / max * (height - 30); return <g key={r.period}><title>{r.period}: {r[field]}</title><rect x={x} y={height - h} width={w} height={h} rx="3" fill="#0585ab" /><text x={x + w / 2} y={height - h - 7} textAnchor="middle" fontSize="10">{r[field].toLocaleString('vi-VN')}</text><text transform={`translate(${x + w / 2},${height + 14}) rotate(-25)`} textAnchor="end" fontSize="10">{r.period}</text></g>; })}
  </svg></Box>;
}
export default function Reports() {
  const [params]=useSearchParams();
  const [filters, setFilters] = useState(() => ({ from: `${todayVN().slice(0, 7)}-01`, to: todayVN(), group: 'day' })), [applied, setApplied] = useState(filters), [type, setType] = useState(definitions[params.get('type')] ? params.get('type') : 'activity');
  const load = useCallback(signal => request(`/reports/dashboard?${query(applied)}`, { signal }), [applied]), resource = useRead(load), write = useWrite();
  const data = resource.data?.data;
  const exportFile = format => write.run(() => download(`/reports/export?${query({ ...applied, type, format, expectedHash: data.sourceHash })}`, `bao-cao-${type}-${applied.from}-${applied.to}.${format}`));
  return <Stack spacing={3}><PageTitle title="Dashboard và báo cáo" description="Tổng hợp từ dữ liệu đã lưu; ngày thống kê theo múi giờ Việt Nam." />
    <Panel><Stack component="form" onSubmit={e => { e.preventDefault(); setApplied({ ...filters }); }} direction={{ xs: 'column', md: 'row' }} gap={2}>
      {['from', 'to'].map(key => <TextField key={key} label={key === 'from' ? 'Từ ngày' : 'Đến ngày'} type="date" required value={filters[key]} onChange={e => setFilters(old => ({ ...old, [key]: e.target.value }))} InputLabelProps={{ shrink: true }} />)}
      <TextField label="Nhóm theo" select value={filters.group} onChange={e => setFilters(old => ({ ...old, group: e.target.value }))} sx={{ minWidth: 150 }}><MenuItem value="day">Ngày</MenuItem><MenuItem value="month">Tháng</MenuItem></TextField><Button type="submit" variant="contained" disabled={resource.loading}>Xem báo cáo</Button>
    </Stack></Panel>
    {resource.loading ? <Loading /> : resource.error ? <ErrorNotice error={resource.error} onRetry={resource.reload} /> : data && <>
      <Grid container spacing={2}>{[['patients', 'Hồ sơ bệnh nhân hiện có'], ['doctors', 'Bác sĩ đang hoạt động'], ['visits', 'Lượt khám trong kỳ'], ['appointments', 'Lịch khám trong kỳ'], ['payments', 'Phiếu thu trong kỳ'], ['revenue', 'Doanh thu đã thu']].map(([key, label]) => <Grid item xs={12} sm={6} md={4} key={key}><Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}><Typography color="text.secondary">{label}</Typography><Typography variant="h5" fontWeight={750}>{key === 'revenue' ? money(data.totals[key]) : data.totals[key]}</Typography></Paper></Grid>)}</Grid>
      <Alert severity="info">Doanh thu tính theo giao dịch đã thu trong kỳ. Tổng hồ sơ và bác sĩ là số hiện tại. Lịch khám gồm cả lịch hủy; số bệnh nhân theo chuyên khoa loại lượt khám hủy và chỉ đếm mỗi người một lần trong chuyên khoa.</Alert>
      <Panel><ActivityChart rows={data.activity} field={type === 'revenue' ? 'revenue' : 'visits'} title={type === 'revenue' ? 'Doanh thu theo thời gian' : 'Lượt khám theo thời gian'} /></Panel>
      <Panel><Stack direction={{ xs: 'column', md: 'row' }} gap={2} mb={3} justifyContent="space-between"><TextField select label="Loại báo cáo" value={type} onChange={e => setType(e.target.value)} sx={{ minWidth: 260 }}>{Object.entries(definitions).map(([key, d]) => <MenuItem key={key} value={key}>{d.label}</MenuItem>)}</TextField><Stack direction="row" gap={1}><Button variant="outlined" disabled={write.busy} onClick={() => exportFile('xlsx')}>Xuất Excel</Button><Button variant="outlined" disabled={write.busy} onClick={() => exportFile('pdf')}>Xuất PDF</Button></Stack></Stack>
        <ErrorNotice error={write.failure?.message} /><DataTable rows={data[type].map((r, i) => ({ ...r, _id: String(i) }))} columns={definitions[type].columns.map(([key, label]) => ({ key, label }))} />
        <Typography variant="caption" color="text.secondary">Cập nhật: {new Date(data.generatedAt).toLocaleString('vi-VN')} · Từ {data.range.from} đến {data.range.to}</Typography>
      </Panel>
    </>}
  </Stack>;
}
