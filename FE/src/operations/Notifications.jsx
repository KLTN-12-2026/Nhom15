import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Pagination, Paper, Stack, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { request } from './api';
import { date, ErrorNotice, Loading, PageTitle, useRead, useWrite } from '../care/ui';
export default function Notifications() {
  const [page, setPage] = useState(1), load = useCallback(signal => request(`/notifications?page=${page}&limit=20`, { signal }), [page]), r = useRead(load), { reload } = r, write = useWrite();
  useEffect(() => { const timer = setInterval(reload, 60000); return () => clearInterval(timer); }, [reload]);
  const read = async row => { if (await write.run(() => request(`/notifications/${row._id}/read`, { method: 'PATCH', body: {} }))) r.reload(); };
  return <Stack spacing={2}><PageTitle title="Thông báo của tôi" description="Xác nhận, thay đổi, hủy và nhắc lịch khám trong hệ thống." action={<Button onClick={r.reload}>Tải lại</Button>} /><ErrorNotice error={write.failure?.message} />{r.loading ? <Loading /> : r.error ? <ErrorNotice error={r.error} onRetry={r.reload} /> : <>
    <Typography>{r.data?.unread || 0} thông báo chưa đọc</Typography>{!r.data?.data?.length && <Alert severity="info">Chưa có thông báo. Thông báo được tạo cho lịch khám gắn với tài khoản của bạn.</Alert>}
    {(r.data?.data || []).map(row => <Paper variant="outlined" key={row._id} sx={{ p: 2.5, borderColor: row.readAt ? 'divider' : 'primary.main' }}><Stack spacing={1}><Typography fontWeight={700}>{row.title}</Typography><Typography>{row.message}</Typography><Typography variant="caption">{date(row.createdAt)} · {row.readAt ? 'Đã đọc' : 'Chưa đọc'}</Typography><Stack direction="row" gap={1}>{!row.readAt && <Button disabled={write.busy} onClick={() => read(row)}>Đánh dấu đã đọc</Button>}<Button component={Link} to="/user/medical-bills">Xem phiếu khám</Button></Stack></Stack></Paper>)}
    <Pagination count={Math.max(1, r.data?.pagination.totalPages || 1)} page={page} onChange={(_, p) => setPage(p)} />
  </>}</Stack>;
}
