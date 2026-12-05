import React, { useCallback, useEffect, useState } from 'react';
import { Accordion, AccordionDetails, AccordionSummary, Alert, Autocomplete, Box, Button, Checkbox, FormControlLabel, Pagination, Stack, TextField, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { Link } from 'react-router-dom';
import { all, get, send, query, idOf, number } from './api';
import { AllergySummary, DataTable, ErrorNotice, FormDialog, Loading, PageTitle, Panel, PrescriptionDetails, Status, Text, date, labelOf, useNotify, useRead, useWrite } from './ui';

export function PrescriptionEditor({ visit, record, patientHistory, onSaved, onDirtyChange, disabled = false }) {
  const [editing, setEditing] = useState(!record || record.status === 'draft'), [form, setForm] = useState({ lines: (record?.lines || []).map(line => ({ ...line, medicineId: idOf(line.medicineId) })), treatmentPlan: record?.treatmentPlan || '', correctionReason: '' }), [cancelReason, setCancelReason] = useState(null);
  const loadMedicines = useCallback(signal => all('/medicines?isActive=true', signal), []), medicines = useRead(loadMedicines);
  const write = useWrite(), notify = useNotify(), writable = !disabled && visit.status === 'in_progress' && record?.status !== 'dispensed';
  const dirty = editing && (form.treatmentPlan !== (record?.treatmentPlan || '') || JSON.stringify(form.lines.map(({ medicineId, quantity, dosage, instructions }) => ({ medicineId, quantity: String(quantity), dosage, instructions: instructions || '' }))) !== JSON.stringify((record?.lines || []).map(line => ({ medicineId: idOf(line.medicineId), quantity: String(line.quantity), dosage: line.dosage, instructions: line.instructions || '' }))) || Boolean(form.correctionReason));
  useEffect(() => { onDirtyChange?.(dirty); return () => onDirtyChange?.(false); }, [dirty, onDirtyChange]);
  const updateLine = (index, patch) => setForm(previous => ({ ...previous, lines: previous.lines.map((line, i) => i === index ? { ...line, ...patch } : line) }));
  const save = async event => {
    event.preventDefault();
    const payload = await write.run(() => send(`/visits/${visit._id}/prescription`, 'PUT', { expectedVersion: record ? record.version : null, treatmentPlan: form.treatmentPlan, correctionReason: form.correctionReason, lines: form.lines.map(line => ({ medicineId: line.medicineId, quantity: number(line.quantity, 'Số lượng thuốc', 1, 100000), dosage: line.dosage, instructions: line.instructions || '' })) }));
    if (payload) { notify('Đã lưu bản nháp đơn thuốc và kế hoạch điều trị.'); setEditing(false); onSaved(); }
  };
  const action = async (name, body) => {
    const payload = await write.run(() => send(`/visits/${visit._id}/prescription/${name}`, 'POST', { expectedVersion: record.version, ...body }));
    if (payload) { notify(name === 'issue' ? 'Đã phát hành đơn thuốc.' : 'Đã hủy đơn thuốc.'); setCancelReason(null); onSaved(); }
  };
  return <Stack spacing={2.5}>
    <AllergySummary history={patientHistory} /><ErrorNotice error={write.failure?.message} />
    {write.failure?.status === 409 && <Alert severity="warning">Đơn thuốc hoặc lượt khám đã thay đổi. Bản nháp vẫn được giữ; hãy sao chép nếu cần rồi tải lại hồ sơ.</Alert>}
    {(!editing || !writable) && <PrescriptionDetails prescription={record} />}
    {editing && writable && <Box component="form" onSubmit={save}><Stack spacing={2.5}>
      <ErrorNotice error={medicines.error} onRetry={medicines.reload} />
      <Text label="Kế hoạch điều trị" value={form.treatmentPlan} onChange={value => setForm(old => ({ ...old, treatmentPlan: value }))} required rows={3} maxLength={5000} disabled={write.busy} />
      <FormControlLabel control={<Checkbox checked={form.lines.length === 0} onChange={event => setForm(old => ({ ...old, lines: event.target.checked ? [] : [{ medicineId: '', quantity: '', dosage: '', instructions: '' }] }))} disabled={write.busy} />} label="Kế hoạch điều trị không kê thuốc" />
      {form.lines.map((line, index) => {
        const current = medicines.data?.find(m => m._id === line.medicineId), fallback = line.medicine ? { ...line.medicine, _id: line.medicineId, isActive: false } : null;
        const options = fallback && !current ? [fallback, ...(medicines.data || [])] : medicines.data || [];
        return <Panel key={index}><Stack spacing={2}>
          <Stack direction="row" alignItems="center" justifyContent="space-between"><Typography fontWeight={650}>Thuốc {index + 1}</Typography><Button color="error" onClick={() => setForm(old => ({ ...old, lines: old.lines.filter((_, i) => i !== index) }))} disabled={write.busy}>Bỏ dòng</Button></Stack>
          <Autocomplete options={options} value={current || fallback} loading={medicines.loading} disabled={write.busy} getOptionLabel={m => `${m.name} · ${m.strength || m.code}${m.isActive === false ? ' · Đã ngừng' : ''}`} getOptionDisabled={m => m.isActive === false || form.lines.some((other, i) => i !== index && other.medicineId === m._id)} isOptionEqualToValue={(a, b) => a._id === b._id} onChange={(_, value) => updateLine(index, { medicineId: value?._id || '', medicine: value || undefined, quantity: '', dosage: '', instructions: '' })} renderInput={props => <TextField {...props} label="Chọn thuốc" required helperText={current ? `Tồn còn hạn: ${current.stock.available} ${current.unit}` : 'Chọn thuốc đang sử dụng trong danh mục.'} />} />
          <TextField label={`Số lượng kê${current ? ` (${current.unit})` : ''}`} type="number" value={line.quantity} onChange={event => updateLine(index, { quantity: event.target.value })} inputProps={{ min: 1, step: 1 }} required disabled={write.busy} />
          <Text label="Liều dùng do bác sĩ chỉ định" value={line.dosage} onChange={value => updateLine(index, { dosage: value })} required maxLength={300} disabled={write.busy} />
          <Text label="Hướng dẫn sử dụng" value={line.instructions} onChange={value => updateLine(index, { instructions: value })} rows={2} maxLength={1000} disabled={write.busy} />
        </Stack></Panel>;
      })}
      <Button variant="outlined" onClick={() => setForm(old => ({ ...old, lines: [...old.lines, { medicineId: '', quantity: '', dosage: '', instructions: '' }] }))} disabled={write.busy || form.lines.length >= 30}>Thêm dòng thuốc</Button>
      {record && <Text label="Lý do chỉnh sửa đơn" value={form.correctionReason} onChange={value => setForm(old => ({ ...old, correctionReason: value }))} rows={2} maxLength={1000} required disabled={write.busy} />}
      <Button variant="contained" type="submit" disabled={write.busy || medicines.loading}>{write.busy ? 'Đang lưu…' : 'Lưu bản nháp đơn và điều trị'}</Button>
    </Stack></Box>}
    {record && writable && <Stack direction={{ xs: 'column', sm: 'row' }} gap={2}>
      {!editing && <Button variant="outlined" onClick={() => setEditing(true)} disabled={write.busy}>{record.status === 'cancelled' ? 'Lập lại đơn đã hủy' : 'Chỉnh sửa đơn chưa cấp'}</Button>}
      {record.status === 'draft' && <Button variant="contained" color="success" onClick={() => action('issue', {})} disabled={write.busy || dirty}>Phát hành đơn thuốc</Button>}
      {['draft', 'issued'].includes(record.status) && <Button color="error" onClick={() => setCancelReason('')} disabled={write.busy || dirty}>Hủy đơn thuốc</Button>}
    </Stack>}
    {record?.history?.length > 0 && <Accordion variant="outlined"><AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography>Lịch sử thay đổi đơn ({record.history.length})</Typography></AccordionSummary><AccordionDetails><Stack spacing={2}>{[...record.history].reverse().map((entry, i) => <Panel key={i}><Typography variant="body2" color="text.secondary" mb={1}>{date(entry.at)} · {entry.reason}</Typography><PrescriptionDetails prescription={{ ...entry.previous, allocations: [] }} /></Panel>)}</Stack></AccordionDetails></Accordion>}
    {cancelReason !== null && <FormDialog title="Hủy đơn thuốc chưa cấp" onClose={() => setCancelReason(null)} onSubmit={event => { event.preventDefault(); action('cancel', { reason: cancelReason }); }} busy={write.busy} error={write.failure} submitLabel="Xác nhận hủy đơn"><Text label="Lý do hủy đơn" value={cancelReason} onChange={setCancelReason} rows={2} maxLength={1000} required disabled={write.busy} /></FormDialog>}
  </Stack>;
}
function Dispense({ item, onClose, onSaved }) {
  const write = useWrite(), notify = useNotify();
  const submit = async event => {
    event.preventDefault();
    const payload = await write.run(() => send(`/visits/${idOf(item.visitId)}/prescription/dispense`, 'POST', { expectedVersion: item.version }));
    if (payload) { notify('Đã cấp thuốc và cập nhật tồn kho.'); onSaved(); onClose(); }
  };
  return <FormDialog title="Xác nhận cấp thuốc" onClose={onClose} onSubmit={submit} busy={write.busy} error={write.failure} maxWidth="md" submitLabel="Xác nhận cấp và trừ kho">
    <Typography fontWeight={650}>{labelOf(item.patientId)} · Bác sĩ {labelOf(item.doctorId)}</Typography><PrescriptionDetails prescription={item} />
    <Alert severity="info">Hệ thống ưu tiên lô còn hạn có ngày hết hạn gần nhất. Chỉ ghi nhận đã cấp khi đủ số lượng của tất cả thuốc trong đơn.</Alert>
  </FormDialog>;
}
export default function Prescriptions() {
  const [page, setPage] = useState(1), [status, setStatus] = useState('issued'), [selected, setSelected] = useState(null), [filters, setFilters] = useState({patientId:'',prescriptionId:'',from:'',to:''}), [applied,setApplied] = useState({});
  const load = useCallback(signal => get(`/prescriptions?${query({ page, limit: 20, status, ...applied })}`, signal), [page, status, applied]), resource = useRead(load);
  return <Stack spacing={3}><PageTitle title="Đơn thuốc và cấp phát" description="Theo dõi đơn bác sĩ đã phát hành và ghi nhận cấp thuốc theo lô còn hạn." />
    <Panel><Stack direction="row" gap={2} mb={3}><Autocomplete options={['', 'draft', 'issued', 'dispensed', 'cancelled']} value={status} getOptionLabel={value => ({ '': 'Tất cả', draft: 'Bản nháp', issued: 'Đã phát hành', dispensed: 'Đã cấp thuốc', cancelled: 'Đã hủy' })[value]} onChange={(_, value) => { setStatus(value || ''); setPage(1); }} renderInput={props => <TextField {...props} label="Trạng thái đơn thuốc" />} sx={{ minWidth: 240 }} /><Button onClick={resource.reload}>Tải lại đơn</Button></Stack>
      <Stack component="form" direction={{xs:'column',md:'row'}} flexWrap="wrap" gap={2} mb={3} onSubmit={e=>{e.preventDefault();setApplied({...filters});setPage(1);}}>{[['patientId','Mã ID bệnh nhân'],['prescriptionId','Mã ID đơn thuốc'],['from','Cấp từ ngày'],['to','Cấp đến ngày']].map(([key,label])=><TextField key={key} label={label} type={['from','to'].includes(key)?'date':'text'} value={filters[key]} onChange={e=>setFilters(old=>({...old,[key]:e.target.value}))} InputLabelProps={{shrink:true}} />)}<Button type="submit" variant="outlined">Tra cứu lịch sử cấp thuốc</Button></Stack>
      {resource.loading ? <Loading /> : resource.error ? <ErrorNotice error={resource.error} onRetry={resource.reload} /> : <><DataTable rows={resource.data?.data || []} columns={[
        { key: 'patient', label: 'Bệnh nhân', render: row => labelOf(row.patientId) }, { key: 'doctor', label: 'Bác sĩ', render: row => labelOf(row.doctorId) }, { key: 'createdAt', label: 'Lập lúc', render: row => date(row.createdAt) },
        { key: '_id', label: 'Mã đơn thuốc' }, { key: 'dispensedAt', label: 'Cấp thuốc lúc', render: row => date(row.dispensedAt) },
        { key: 'lines', label: 'Thuốc', render: row => row.lines.length ? `${row.lines.length} loại thuốc` : 'Điều trị không kê thuốc' }, { key: 'status', label: 'Trạng thái', render: row => <Status value={row.status} /> },
        { key: 'actions', label: 'Thao tác', render: row => <Stack>{row.status === 'issued' && row.lines.length > 0 && <Button variant="contained" onClick={() => setSelected(row)}>Cấp thuốc</Button>}<Button component={Link} to={`/care/visits/${idOf(row.visitId)}`}>Xem hồ sơ và đơn</Button></Stack> }
      ]} /><Pagination sx={{ mt: 3 }} count={Math.max(1, resource.data?.pagination.totalPages || 1)} page={page} onChange={(_, value) => setPage(value)} /></>}
    </Panel>{selected && <Dispense item={selected} onClose={() => setSelected(null)} onSaved={resource.reload} />}
  </Stack>;
}