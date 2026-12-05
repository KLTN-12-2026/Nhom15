import React, { useCallback, useState } from 'react';
import { Alert, Button, Dialog, DialogContent, DialogTitle, Pagination, Stack, Typography } from '@mui/material';
import { DataTable, date, ErrorNotice, Loading, money, PageTitle, Panel, useRead, useWrite } from '../care/ui';
import { download, request } from './api';
const states = { unpaid: 'Chưa thanh toán', paid: 'Đã thanh toán', cancelled: 'Đã hủy' };
function Detail({ invoice, close }) {
  const load = useCallback(signal => request(`/me/invoices/${invoice._id}`, { signal }), [invoice._id]), r = useRead(load), write = useWrite(), data = r.data?.data;
  return <Dialog open fullWidth maxWidth="md" onClose={close}><DialogTitle>Chi tiết {invoice.code}</DialogTitle><DialogContent><Stack spacing={2}>{r.loading ? <Loading /> : r.error ? <ErrorNotice error={r.error} onRetry={r.reload} /> : data && <>
    <Typography>{data.patient.fullName} · {data.patient.patientCode}</Typography><Alert severity={data.status === 'paid' ? 'success' : 'info'}>{states[data.status]} · Tổng {money(data.total)}</Alert>
    <DataTable rows={data.items.map(i => ({ ...i, _id: i.key }))} columns={[{ key: 'name', label: 'Khoản thu' }, { key: 'quantity', label: 'Số lượng' }, { key: 'unit', label: 'Đơn vị' }, { key: 'unitPrice', label: 'Đơn giá', render: r => money(r.unitPrice) }, { key: 'amount', label: 'Thành tiền', render: r => money(r.amount) }]} />
    <Typography>Tổng khoản thu: {money(data.subtotal)} · Giảm phí: {money(data.discount)} · Cần thanh toán: {money(data.total)}</Typography>{data.payment && <Typography>Phiếu thu {data.payment.code} · Đã thu {money(data.payment.amount)} lúc {date(data.payment.recordedAt)} · {({ cash: 'Tiền mặt', bank_transfer: 'Chuyển khoản', no_charge: 'Không thu tiền' })[data.payment.method]}</Typography>}
    <ErrorNotice error={write.failure?.message} /><Button variant="outlined" disabled={write.busy} onClick={() => write.run(() => download(`/me/invoices/${data._id}/receipt`, `${data.code}.pdf`))}>{data.status === 'paid' ? 'Tải phiếu thu PDF' : 'Tải hóa đơn PDF'}</Button>
  </>}<Button onClick={close}>Đóng</Button></Stack></DialogContent></Dialog>;
}
export default function MyInvoices() {
  const [page, setPage] = useState(1), [selected, setSelected] = useState(null), load = useCallback(signal => request(`/me/invoices?page=${page}&limit=20`, { signal }), [page]), r = useRead(load);
  return <Stack spacing={3}><PageTitle title="Hóa đơn và thanh toán của tôi" description="Tra cứu khoản phí và phiếu thu của các hồ sơ thuộc tài khoản này." /><Panel>{r.loading ? <Loading /> : r.error ? <ErrorNotice error={r.error} onRetry={r.reload} /> : <><DataTable rows={r.data?.data || []} columns={[{ key: 'code', label: 'Hóa đơn' }, { key: 'patient', label: 'Bệnh nhân', render: row => row.patient.fullName }, { key: 'total', label: 'Tổng tiền', render: row => money(row.total) }, { key: 'status', label: 'Trạng thái', render: row => states[row.status] }, { key: 'detail', label: 'Thao tác', render: row => <Button onClick={() => setSelected(row)}>Xem chi tiết</Button> }]} /><Pagination count={Math.max(1, r.data?.pagination.totalPages || 1)} page={page} onChange={(_, p) => setPage(p)} /></>}</Panel>{selected && <Detail invoice={selected} close={() => setSelected(null)} />}</Stack>;
}
