import React, { useCallback, useState } from 'react';
import { Alert, Button, MenuItem, Pagination, Stack, TextField } from '@mui/material';
import { request } from './api';
import { DataTable, date, ErrorNotice, Loading, PageTitle, Panel, useRead } from '../care/ui';
const labels = { pending: 'Chưa xác định kết quả', success: 'Thành công', rejected: 'Bị từ chối', failed: 'Thất bại' };
export default function ActivityLog() {
  const [page, setPage] = useState(1), [outcome, setOutcome] = useState('');
  const load = useCallback(signal => request(`/operations/activity-logs?page=${page}&limit=20${outcome ? `&outcome=${outcome}` : ''}`, { signal }), [page, outcome]), r = useRead(load);
  return <Stack spacing={3}><PageTitle title="Nhật ký thao tác" description="Ghi người thực hiện, thời điểm, chức năng và kết quả thao tác quan trọng." /><Alert severity="info">Bản ghi chưa xác định kết quả cần được đối chiếu với dữ liệu nghiệp vụ, ví dụ khi máy chủ dừng trong lúc xử lý. Nhật ký không chứa mật khẩu, mã xác minh hay nội dung bệnh án.</Alert><Panel><Stack direction="row" gap={2} mb={2}><TextField select label="Kết quả" value={outcome} sx={{ minWidth: 240 }} onChange={e => { setOutcome(e.target.value); setPage(1); }}><MenuItem value="">Tất cả</MenuItem>{Object.entries(labels).map(([k, v]) => <MenuItem key={k} value={k}>{v}</MenuItem>)}</TextField><Button onClick={r.reload}>Tải lại</Button></Stack>{r.loading ? <Loading /> : r.error ? <ErrorNotice error={r.error} onRetry={r.reload} /> : <><DataTable rows={r.data?.data || []} columns={[
    { key: 'createdAt', label: 'Thời điểm', render: row => date(row.createdAt) }, { key: 'actorId', label: 'Người thực hiện', render: row => row.actorId?.fullName || 'Chưa đăng nhập' }, { key: 'actorRole', label: 'Vai trò' }, { key: 'method', label: 'Thao tác' }, { key: 'path', label: 'Chức năng' }, { key: 'outcome', label: 'Kết quả', render: row => labels[row.outcome] }, { key: 'requestId', label: 'Mã đối chiếu' }
  ]} /><Pagination count={Math.max(1, r.data?.pagination.totalPages || 1)} page={page} onChange={(_, p) => setPage(p)} sx={{ mt: 2 }} /></>}</Panel></Stack>;
}
