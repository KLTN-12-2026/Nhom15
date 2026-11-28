import React from 'react';
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
export { Panel, PageTitle, ErrorNotice, Loading, Empty, useRead, useWrite, useNotify, NotificationProvider, money, date, Person, Flag, ResultValue } from '../labs/ui';

export const labelOf = value => value?.fullName || value?.name || 'Chưa có thông tin';
export const codeOf = value => value?.patientCode || value?.doctorCode || value?.code || '—';
export const statusText = { waiting: 'Chờ khám', in_progress: 'Đang khám', completed: 'Hoàn thành', pending: 'Chờ kết quả', cancelled: 'Đã hủy', draft: 'Bản nháp', issued: 'Đã phát hành', dispensed: 'Đã cấp thuốc', scheduled: 'Chờ tái khám', arrived: 'Đã tiếp nhận' };
export const Status = ({ value }) => <Chip size="small" label={statusText[value] || value} color={['completed', 'dispensed'].includes(value) ? 'success' : ['issued', 'in_progress', 'arrived'].includes(value) ? 'info' : ['pending', 'waiting', 'scheduled', 'draft'].includes(value) ? 'warning' : 'default'} />;
export function FormDialog({ title, children, busy, error, onClose, onSubmit, submitLabel = 'Lưu', maxWidth = 'sm', disabled = false, actions }) {
  return <Dialog open onClose={() => { if (!busy) onClose(); }} fullWidth maxWidth={maxWidth} aria-label={title}>
    <Box component="form" onSubmit={onSubmit}>
      <DialogTitle>{title}</DialogTitle><DialogContent dividers><Stack spacing={2.5}>
        {error && <Alert severity="error">{error.message || error}</Alert>}
        {error?.status === 409 && <Alert severity="warning">Dữ liệu hoặc trạng thái đã thay đổi. Nội dung đang nhập vẫn được giữ; hãy sao chép nếu cần rồi đóng và mở lại bản mới.</Alert>}
        {children}
      </Stack></DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}><Button onClick={onClose} disabled={busy}>Đóng</Button>{actions}<Button type="submit" variant="contained" disabled={busy || disabled}>{busy ? 'Đang lưu…' : submitLabel}</Button></DialogActions>
    </Box>
  </Dialog>;
}
export function Text({ label, value, onChange, maxLength = 2000, rows, ...props }) {
  return <TextField label={label} value={value ?? ''} onChange={event => onChange(event.target.value)} fullWidth {...(rows ? { multiline: true, minRows: rows } : {})} inputProps={{ maxLength }} {...props} />;
}
export function DataTable({ columns, rows, empty = 'Chưa có dữ liệu' }) {
  return rows.length ? <TableContainer><Table size="small"><TableHead><TableRow>{columns.map(column => <TableCell key={column.key} sx={{ whiteSpace: 'nowrap' }}>{column.label}</TableCell>)}</TableRow></TableHead><TableBody>
    {rows.map((row, index) => <TableRow key={row._id || index}>{columns.map(column => <TableCell key={column.key} sx={{ verticalAlign: 'top', minWidth: column.width, whiteSpace: column.nowrap ? 'nowrap' : 'normal' }}>{column.render ? column.render(row) : row[column.key] ?? '—'}</TableCell>)}</TableRow>)}
  </TableBody></Table></TableContainer> : <Typography color="text.secondary" py={3}>{empty}</Typography>;
}
export function AllergySummary({ history }) {
  if (!history || history.allergiesStatus === 'unknown') return <Alert severity="info">Chưa xác định thông tin dị ứng của bệnh nhân.</Alert>;
  if (history.allergiesStatus === 'known' && (!Array.isArray(history.allergies) || history.allergies.length === 0)) return <Alert severity="warning">Thông tin dị ứng chưa đầy đủ. Vui lòng kiểm tra lại hồ sơ.</Alert>;
  return history.allergiesStatus === 'none' ? <Alert severity="success">Đã ghi nhận: không có dị ứng được biết đến.</Alert> : <Alert severity="warning"><strong>Dị ứng đã ghi nhận:</strong> {history.allergies.join('; ')}</Alert>;
}
export function PrescriptionDetails({ prescription }) {
  if (!prescription) return <Typography color="text.secondary">Chưa có đơn thuốc hoặc kế hoạch điều trị.</Typography>;
  return <Stack spacing={2}>
    <Box><Status value={prescription.status} /></Box>
    <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}><strong>Kế hoạch điều trị:</strong> {prescription.treatmentPlan}</Typography>
    <DataTable rows={prescription.lines || []} empty="Kế hoạch điều trị không kê thuốc." columns={[
      { key: 'medicine', label: 'Thuốc', render: line => <><Typography fontWeight={650}>{line.medicine.name}</Typography><Typography variant="body2" color="text.secondary">{line.medicine.strength} · {line.medicine.unit}</Typography></> },
      { key: 'quantity', label: 'Số lượng' }, { key: 'dosage', label: 'Liều dùng', width: 170 }, { key: 'instructions', label: 'Hướng dẫn', width: 180 }
    ]} />
    {prescription.cancelReason && <Alert severity="info">Lý do hủy: {prescription.cancelReason}</Alert>}
    {prescription.allocations?.length > 0 && <><Typography fontWeight={650}>Các lô đã cấp</Typography><DataTable rows={prescription.allocations} columns={[{ key: 'batchCode', label: 'Số lô' }, { key: 'expiryDate', label: 'Hạn dùng' }, { key: 'quantity', label: 'Số lượng' }]} /></>}
  </Stack>;
}