import { download } from '../operations/api';
import React, { useCallback, useRef, useState } from 'react';
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Pagination, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { DataTable, ErrorNotice, FormDialog, Loading, PageTitle, Panel, Person, date, money, useNotify, useRead, useWrite } from '../care/ui';
import { validId } from '../workflow/api';
import { integerMoney, newRequestId, read, send } from './api';
const statusLabel = { unpaid: 'Chưa thu', paid: 'Đã thu', cancelled: 'Đã hủy' };
const methods = { cash: 'Tiền mặt', bank_transfer: 'Chuyển khoản', no_charge: 'Không thu tiền' };
const typeLabel = { consultation: 'Khám bệnh', lab: 'Xét nghiệm', imaging: 'Hình ảnh', medicine: 'Thuốc' };
const InvoiceStatus = ({ value }) => <Chip size="small" label={statusLabel[value] || value} color={value === 'paid' ? 'success' : value === 'unpaid' ? 'warning' : 'default'} />;
function Items({ items }) {
  return <DataTable rows={items.map(item => ({ ...item, _id: item.key }))} empty="Chưa có khoản thu." columns={[
    { key: 'name', label: 'Khoản thu', render: item => <><Typography fontWeight={650}>{item.name}</Typography><Typography variant="caption" color="text.secondary">{item.code} · {typeLabel[item.type]}</Typography></> },
    { key: 'quantity', label: 'Số lượng' }, { key: 'unit', label: 'Đơn vị' },
    { key: 'unitPrice', label: 'Đơn giá', render: item => money(item.unitPrice), nowrap: true },
    { key: 'amount', label: 'Thành tiền', render: item => money(item.amount), nowrap: true }
  ]} />;
}
function Totals({ value }) {
  return <Stack spacing={1} alignItems="flex-end" sx={{ pt: 2 }}><Typography>Tổng chi phí: {money(value.subtotal)}</Typography><Typography>Giảm phí: {money(value.discount)}</Typography>{value.discountReason && <Typography variant="body2">Lý do giảm: {value.discountReason}</Typography>}<Typography variant="h5" fontWeight={750}>Cần thanh toán: {money(value.total)}</Typography></Stack>;
}
export default function Billing() {
  const [tab, setTab] = useState('visits'), [page, setPage] = useState(1), [status, setStatus] = useState('');
  const [visitId, setVisitId] = useState(''), [idError, setIdError] = useState('');
  const navigate = useNavigate();
  const loader = useCallback(signal => read(tab === 'visits' ? `/visits?page=${page}&limit=20` : `/invoices?page=${page}&limit=20${status ? `&status=${status}` : ''}`, signal), [tab, page, status]);
  const resource = useRead(loader);
  return <Stack spacing={3}><PageTitle title="Viện phí và hóa đơn" description="Tính các khoản thu từ lượt khám, xét nghiệm, hình ảnh và đơn thuốc đã phát hành." action={<Button onClick={resource.reload}>Tải lại</Button>} />
    <Panel><Stack component="form" direction={{ xs: 'column', sm: 'row' }} gap={2} onSubmit={event => { event.preventDefault(); if (!validId(visitId.trim())) { setIdError('Mã lượt khám cần gồm 24 ký tự.'); return; } navigate(`/care/billing/visits/${visitId.trim()}`); }}><TextField fullWidth label="Mở chi phí theo mã lượt khám" value={visitId} onChange={event => { setVisitId(event.target.value); setIdError(''); }} error={Boolean(idError)} helperText={idError} /><Button type="submit" variant="outlined" sx={{ whiteSpace: 'nowrap' }}>Mở chi phí</Button></Stack></Panel>
    <Panel><Tabs value={tab} onChange={(_, value) => { setTab(value); setPage(1); }} sx={{ mb: 3 }}><Tab value="visits" label="Lượt khám đã hoàn tất" /><Tab value="invoices" label="Danh sách hóa đơn" /></Tabs>
      {tab === 'invoices' && <TextField select label="Trạng thái hóa đơn" value={status} onChange={event => { setStatus(event.target.value); setPage(1); }} sx={{ minWidth: 220, mb: 3 }}><MenuItem value="">Tất cả</MenuItem>{Object.entries(statusLabel).map(([key, label]) => <MenuItem key={key} value={key}>{label}</MenuItem>)}</TextField>}
      <ErrorNotice error={resource.error} onRetry={resource.reload} />
      {resource.loading ? <Loading /> : resource.data && <>{tab === 'visits' ? <DataTable rows={resource.data.data} empty="Chưa có lượt khám hoàn tất. Hoàn tất khám và lưu chẩn đoán để lập viện phí." columns={[
        { key: 'patientId', label: 'Bệnh nhân', render: row => <Person value={row.patientId} /> }, { key: 'doctorId', label: 'Bác sĩ', render: row => <Person value={row.doctorId} /> }, { key: 'createdAt', label: 'Tiếp nhận', render: row => date(row.createdAt) },
        { key: 'invoice', label: 'Hóa đơn', render: row => row.invoice ? <><Typography variant="body2">{row.invoice.code}</Typography><InvoiceStatus value={row.invoice.status} /></> : 'Chưa lập' },
        { key: 'action', label: 'Thao tác', render: row => <Button component={Link} to={`/care/billing/visits/${row._id}`}>Mở chi phí</Button> }
      ]} /> : <DataTable rows={resource.data.data} columns={[
        { key: 'code', label: 'Mã hóa đơn' }, { key: 'patient', label: 'Bệnh nhân', render: row => <Person value={row.patient} /> }, { key: 'createdAt', label: 'Ngày lập', render: row => date(row.createdAt) }, { key: 'total', label: 'Tổng tiền', render: row => money(row.total) }, { key: 'status', label: 'Trạng thái', render: row => <InvoiceStatus value={row.status} /> },
        { key: 'action', label: 'Thao tác', render: row => <Button component={Link} to={`/care/billing/invoices/${row._id}`}>Mở hóa đơn</Button> }
      ]} />}<Pagination sx={{ mt: 3 }} page={page} count={Math.max(1, resource.data.pagination.totalPages)} onChange={(_, value) => setPage(value)} /></>}
    </Panel></Stack>;
}
export function VisitBilling() {
  const { visitId } = useParams();
  const loader = useCallback(signal => read(`/visits/${visitId}`, signal), [visitId]);
  const resource = useRead(loader), { role } = useAuth();
  const data = resource.data?.data, active = data?.invoices.find(invoice => invoice.active);
  return <Stack spacing={3}><PageTitle title="Chi phí lượt khám" description={`Mã lượt khám: ${visitId}`} action={<Button component={Link} to="/care/billing">Danh sách viện phí</Button>} />
    <ErrorNotice error={resource.error} onRetry={resource.reload} />{resource.loading ? <Loading /> : data && <>
      <Panel><Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={2}><Box><Person value={data.visit.patientId} /><Typography mt={1}>Bác sĩ: {data.visit.doctorId?.fullName || 'Chưa có thông tin'}</Typography></Box><Button component={Link} to={`/care/visits/${visitId}`}>Xem hồ sơ khám</Button></Stack></Panel>
      {active ? <Panel><Stack spacing={2}><Typography variant="h6">Hóa đơn {active.code}</Typography><Box><InvoiceStatus value={active.status} /></Box><Typography>Tổng tiền: {money(active.total)}</Typography><Button component={Link} to={`/care/billing/invoices/${active._id}`} variant="contained">Mở hóa đơn và thanh toán</Button></Stack></Panel> : <QuoteForm key={visitId} data={data} writable={['Cashier', 'Admin'].includes(role)} />}
      {data.invoices.length > 0 && <Panel><Typography variant="h6" mb={2}>Lịch sử hóa đơn của lượt khám</Typography><DataTable rows={data.invoices} columns={[{ key: 'code', label: 'Mã hóa đơn', render: row => <Button component={Link} to={`/care/billing/invoices/${row._id}`}>{row.code}</Button> }, { key: 'status', label: 'Trạng thái', render: row => <InvoiceStatus value={row.status} /> }, { key: 'total', label: 'Tổng tiền', render: row => money(row.total) }, { key: 'cancelReason', label: 'Lý do hủy' }]} /></Panel>}
    </>}
  </Stack>;
}
function QuoteForm({ data, writable }) {
  const { visit, quote: initial } = data;
  const [fee, setFee] = useState(initial.consultationFee === null ? '' : String(initial.consultationFee));
  const [discount, setDiscount] = useState('0'), [reason, setReason] = useState('');
  const [quote, setQuote] = useState(null), [confirm, setConfirm] = useState(false);
  const key = useRef(newRequestId('invoice')), write = useWrite(), navigate = useNavigate();
  const fields = () => ({ consultationFee: integerMoney(fee, 'Phí khám'), discount: integerMoney(discount, 'Số tiền giảm'), discountReason: reason.trim() });
  const change = setter => event => { setter(event.target.value); setQuote(null); key.current = newRequestId('invoice'); write.clear(); };
  const calculate = async event => {
    event.preventDefault();
    const result = await write.run(() => send(`/visits/${visit._id}/estimate`, fields()));
    if (result) setQuote(result.data);
  };
  const create = async () => {
    const result = await write.run(() => send(`/visits/${visit._id}/invoices`, { ...fields(), expectedSourceHash: quote.sourceHash, requestId: key.current }));
    if (result) navigate(`/care/billing/invoices/${result.data._id}`, { replace: true });
  };
  return <Panel><Stack spacing={3}>
    <Typography variant="h6">Bảng tính chi phí</Typography>
    <Box component="form" onSubmit={calculate}><Stack spacing={2}><Stack direction={{ xs: 'column', sm: 'row' }} gap={2}>
      <TextField fullWidth label="Phí khám (đồng)" value={fee} onChange={change(setFee)} disabled={initial.feeFromBooking || write.busy} inputProps={{ inputMode: 'numeric', maxLength: 13 }} helperText={initial.feeFromBooking ? 'Lấy từ phiếu đặt khám đã lưu.' : 'Nhập phí khám cho lượt cũ, kể cả khi bằng 0.'} />
      <TextField fullWidth label="Số tiền giảm (đồng)" value={discount} onChange={change(setDiscount)} disabled={write.busy} inputProps={{ inputMode: 'numeric', maxLength: 13 }} />
    </Stack><TextField label="Lý do giảm phí" value={reason} onChange={change(setReason)} disabled={write.busy} required={Number(discount) > 0} inputProps={{ maxLength: 1000 }} /><Button type="submit" variant="outlined" disabled={write.busy}>{write.busy ? 'Đang xử lý…' : 'Tính lại chi phí'}</Button></Stack></Box>
    <ErrorNotice error={write.failure?.message} />
    {(quote?.warnings || initial.warnings).map(warning => <Alert severity="info" key={warning}>{warning}</Alert>)}
    <Items items={(quote || initial).items} /><Totals value={quote || initial} />
    {!writable && <Alert severity="info">Thu ngân hoặc quản trị viên thực hiện lập hóa đơn và ghi nhận thanh toán.</Alert>}
    {writable && <Button variant="contained" disabled={!quote?.canCreate || write.busy} onClick={() => setConfirm(true)}>Lập hóa đơn</Button>}
    <Dialog open={confirm} onClose={() => { if (!write.busy) setConfirm(false); }} fullWidth maxWidth="sm"><DialogTitle>Xác nhận lập hóa đơn</DialogTitle><DialogContent><Stack spacing={2}><Typography>Tổng tiền: {money(quote?.total)}</Typography><Typography>Các khoản thu được lưu cố định trên hóa đơn. Sau khi lập, mở hóa đơn để ghi nhận thanh toán.</Typography><ErrorNotice error={write.failure?.message} /></Stack></DialogContent><DialogActions><Button disabled={write.busy} onClick={() => setConfirm(false)}>Quay lại</Button><Button disabled={write.busy} variant="contained" onClick={create}>Xác nhận lập hóa đơn</Button></DialogActions></Dialog>
  </Stack></Panel>;
}
export function InvoicePage() {
  const { invoiceId } = useParams(), { role } = useAuth();
  const [dialog, setDialog] = useState(null);
  const loader = useCallback(signal => read(`/invoices/${invoiceId}`, signal), [invoiceId]);
  const resource = useRead(loader), notify = useNotify(), exportWrite = useWrite();
  const invoice = resource.data?.data;
  const saved = () => { setDialog(null); resource.reload(); notify('Đã lưu thay đổi hóa đơn.'); };
  return <Stack spacing={3}><PageTitle title="Hóa đơn viện phí" description={invoice?.code || 'Đang mở hóa đơn'} action={<Button component={Link} to="/care/billing">Danh sách viện phí</Button>} /><ErrorNotice error={resource.error} onRetry={resource.reload} />
    {resource.loading ? <Loading /> : invoice && <Panel><Stack spacing={3}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={2}><Box><Person value={invoice.patient} /><Typography mt={1}>Bác sĩ: {invoice.doctor?.fullName || 'Chưa có thông tin'}</Typography><Typography>Ngày lập: {date(invoice.createdAt)}</Typography></Box><Box><InvoiceStatus value={invoice.status} /></Box></Stack>
      <Items items={invoice.items} /><Totals value={invoice} />
      <ErrorNotice error={exportWrite.failure?.message} /><Button variant="outlined" disabled={exportWrite.busy} onClick={() => exportWrite.run(() => download(`/billing/invoices/${invoice._id}/receipt`, `${invoice.code}.pdf`))}>{invoice.status === 'paid' ? 'Tải phiếu thu PDF' : 'Tải hóa đơn PDF'}</Button>
      {invoice.status === 'cancelled' && <Alert severity="warning">Hóa đơn đã hủy: {invoice.cancelReason} · {date(invoice.cancelledAt)}</Alert>}
      {invoice.payment && <Alert severity="success"><Typography fontWeight={700}>Đã ghi nhận {money(invoice.payment.amount)}</Typography><Typography>Phiếu thu: {invoice.payment.code}</Typography><Typography>{methods[invoice.payment.method]} · {date(invoice.payment.recordedAt)}</Typography>{invoice.payment.reference && <Typography>Mã giao dịch: {invoice.payment.reference}</Typography>}{invoice.payment.note && <Typography>Ghi chú: {invoice.payment.note}</Typography>}</Alert>}
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={2}><Button component={Link} to={`/care/billing/visits/${invoice.visitId}`}>Về chi phí lượt khám</Button>{invoice.status === 'unpaid' && ['Cashier', 'Admin'].includes(role) && <><Button variant="contained" onClick={() => setDialog('pay')}>Ghi nhận thanh toán</Button><Button color="error" onClick={() => setDialog('cancel')}>Hủy hóa đơn chưa thu</Button></>}</Stack>
    </Stack></Panel>}
    {invoice && dialog === 'pay' && <PaymentDialog invoice={invoice} onClose={() => { setDialog(null); resource.reload(); }} onSaved={saved} />}
    {invoice && dialog === 'cancel' && <CancelDialog invoice={invoice} onClose={() => { setDialog(null); resource.reload(); }} onSaved={saved} />}
  </Stack>;
}
function PaymentDialog({ invoice, onClose, onSaved }) {
  const [method, setMethod] = useState(invoice.total === 0 ? 'no_charge' : 'cash');
  const [reference, setReference] = useState(''), [note, setNote] = useState('');
  const key = useRef(newRequestId('payment')), write = useWrite();
  const change = setter => event => { setter(event.target.value); key.current = newRequestId('payment'); write.clear(); };
  const submit = async event => {
    event.preventDefault();
    const result = await write.run(() => send(`/invoices/${invoice._id}/payments`, { expectedVersion: invoice.version, requestId: key.current, amount: invoice.total, method, reference: reference.trim(), note: note.trim() }));
    if (result) onSaved();
  };
  return <FormDialog title="Ghi nhận thanh toán" busy={write.busy} error={write.failure} onClose={onClose} onSubmit={submit} submitLabel={invoice.total === 0 ? 'Xác nhận không thu tiền' : 'Xác nhận đã nhận tiền'}>
    <Typography>Hóa đơn: {invoice.code}</Typography><Typography variant="h5" fontWeight={750}>Số tiền: {money(invoice.total)}</Typography>
    <TextField select label="Phương thức thanh toán" value={method} onChange={change(setMethod)} disabled={write.busy || invoice.total === 0}>{(invoice.total === 0 ? ['no_charge'] : ['cash', 'bank_transfer']).map(value => <MenuItem key={value} value={value}>{methods[value]}</MenuItem>)}</TextField>
    {method === 'bank_transfer' && <><Alert severity="info">Chỉ xác nhận sau khi đã kiểm tra tiền vào tài khoản.</Alert><TextField label="Mã giao dịch chuyển khoản" required value={reference} onChange={change(setReference)} disabled={write.busy} inputProps={{ maxLength: 150 }} /></>}
    <TextField label="Ghi chú thu tiền" value={note} onChange={change(setNote)} disabled={write.busy} multiline minRows={2} inputProps={{ maxLength: 1000 }} />
  </FormDialog>;
}
function CancelDialog({ invoice, onClose, onSaved }) {
  const [reason, setReason] = useState(''), write = useWrite();
  const submit = async event => { event.preventDefault(); const result = await write.run(() => send(`/invoices/${invoice._id}/cancel`, { expectedVersion: invoice.version, reason: reason.trim() })); if (result) onSaved(); };
  return <FormDialog title="Hủy hóa đơn chưa thu" busy={write.busy} error={write.failure} onClose={onClose} onSubmit={submit} submitLabel="Xác nhận hủy"><Typography>Hóa đơn {invoice.code} được giữ lại trong lịch sử sau khi hủy.</Typography><TextField label="Lý do hủy hóa đơn" required value={reason} onChange={event => setReason(event.target.value)} disabled={write.busy} multiline minRows={3} inputProps={{ maxLength: 1000 }} /></FormDialog>;
}
