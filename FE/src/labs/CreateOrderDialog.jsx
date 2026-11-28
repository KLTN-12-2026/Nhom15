import React, { useCallback, useState } from 'react';
import { Accordion, AccordionDetails, AccordionSummary, Alert, Autocomplete, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Grid, Stack, TextField, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { Link } from 'react-router-dom';
import { activeLabTests, availableVisits, createLabOrder, getVisit, idOf, validId } from './api';
import { ErrorNotice, Person, codeOf, money, personName, rangeText, shortId, useNotify, useRead, useWrite } from './ui';

export default function CreateOrderDialog({ fixedVisit, onClose, onCreated, catalogPath = '/labs/tests' }) {
  const loadTests = useCallback(signal => activeLabTests(signal), []);
  const loadVisits = useCallback(signal => fixedVisit ? Promise.resolve([fixedVisit]) : availableVisits(signal), [fixedVisit]);
  const tests = useRead(loadTests), visits = useRead(loadVisits);
  const [selectedVisit, setSelectedVisit] = useState(fixedVisit || null), [testId, setTestId] = useState(''), [note, setNote] = useState(''), [manualId, setManualId] = useState('');
  const write = useWrite(), lookup = useWrite(), notify = useNotify();
  const selectedTest = tests.data?.find(test => test._id === testId) || null;
  const options = selectedVisit && !(visits.data || []).some(row => row._id === selectedVisit._id) ? [selectedVisit, ...(visits.data || [])] : visits.data || [];
  const close = () => { if (!write.lock.current && !lookup.lock.current) onClose(); };
  const eligible = visit => visit && ['waiting', 'in_progress'].includes(visit.status) && validId(idOf(visit.doctorId)) && visit.doctorId?.isActive !== false;
  const submit = async event => {
    event.preventDefault();
    if (!eligible(selectedVisit) || !selectedTest) return;
    const payload = await write.run(() => createLabOrder(selectedVisit, selectedTest, note));
    if (payload) { notify('Đã tạo chỉ định xét nghiệm.'); onCreated(payload.data); }
  };
  const openManual = async () => {
    const payload = await lookup.run(async () => {
      const result = await getVisit(manualId.trim());
      if (!eligible(result.data)) throw new Error('Chọn lượt khám đang chờ/đang khám và có bác sĩ đang hoạt động.');
      return result;
    });
    if (payload) setSelectedVisit(payload.data);
  };
  return <Dialog open onClose={close} fullWidth maxWidth="sm" aria-labelledby="create-lab-order-title">
    <Box component="form" onSubmit={submit}>
      <DialogTitle id="create-lab-order-title">Tạo chỉ định xét nghiệm</DialogTitle>
      <DialogContent dividers><Stack spacing={2.5}>
        <ErrorNotice error={write.failure?.message} />
        {fixedVisit ? <Box><Typography variant="body2" color="text.secondary" mb={1}>Lượt khám đã chọn</Typography><Person value={fixedVisit.patientId} /><Typography variant="body2" mt={1}>Bác sĩ: {personName(fixedVisit.doctorId)}</Typography></Box> : <>
          <ErrorNotice error={visits.error} onRetry={visits.reload} />
          <Autocomplete options={options} value={selectedVisit} loading={visits.loading} disabled={write.busy || lookup.busy} isOptionEqualToValue={(left, right) => left._id === right._id} getOptionLabel={visit => `${personName(visit.patientId)} · ${codeOf(visit.patientId) || shortId(visit._id)} · ${personName(visit.doctorId)} · ${shortId(visit._id)}`}
            onChange={(_, value) => setSelectedVisit(value)} noOptionsText="Chưa có lượt khám phù hợp" renderInput={props => <TextField {...props} label="Chọn lượt khám" required helperText="Tìm bệnh nhân hoặc bác sĩ của lượt đang chờ/đang khám." />} />
          <Accordion variant="outlined" disableGutters sx={{ '&:before': { display: 'none' } }}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography variant="body2">Không thấy lượt khám cần chọn?</Typography></AccordionSummary>
            <AccordionDetails><Stack spacing={1.5}><Typography variant="body2" color="text.secondary">Bạn có thể mở lượt khám đã biết bằng mã.</Typography><ErrorNotice error={lookup.failure?.message} /><TextField label="Mã lượt khám" value={manualId} onChange={event => setManualId(event.target.value)} disabled={write.busy || lookup.busy} inputProps={{ maxLength: 24 }} /><Button onClick={openManual} disabled={!manualId.trim() || write.busy || lookup.busy}>{lookup.busy ? 'Đang mở…' : 'Mở lượt khám'}</Button></Stack></AccordionDetails>
          </Accordion>
        </>}
        {selectedVisit && <Grid container spacing={1}><Grid item xs={12}><Typography variant="body2" color="text.secondary">Lượt {shortId(selectedVisit._id)} · {selectedVisit.status === 'in_progress' ? 'Đang khám' : 'Chờ khám'}</Typography></Grid></Grid>}
        <ErrorNotice error={tests.error} onRetry={tests.reload} />
        <Autocomplete options={tests.data || []} value={selectedTest} loading={tests.loading} disabled={write.busy || lookup.busy} isOptionEqualToValue={(left, right) => left._id === right._id} getOptionLabel={test => `${test.testName} · ${test.testCode}`}
          onChange={(_, value) => setTestId(value?._id || '')} noOptionsText="Chưa có xét nghiệm đang sử dụng" renderInput={props => <TextField {...props} label="Chọn xét nghiệm" required />} />
        {!tests.loading && tests.data?.length === 0 && <Alert severity="info" action={<Button component={Link} to={catalogPath}>Mở danh mục</Button>}>Thêm xét nghiệm vào danh mục trước khi tạo chỉ định.</Alert>}
        {selectedTest && <Box sx={{ p: 2, bgcolor: '#eff7fb', borderRadius: 2 }}><Typography fontWeight={650}>{rangeText(selectedTest)}</Typography><Typography variant="body2" mt={0.7}>Giá: {money(selectedTest.price)}</Typography>{selectedTest.resultType === 'numeric' && selectedTest.referenceNote && <Typography variant="body2" color="text.secondary" mt={0.7}>{selectedTest.referenceNote}</Typography>}</Box>}
        <TextField label="Ghi chú chỉ định" multiline minRows={2} value={note} onChange={event => setNote(event.target.value)} disabled={write.busy || lookup.busy} inputProps={{ maxLength: 2000 }} />
      </Stack></DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}><Button onClick={close} disabled={write.busy || lookup.busy}>Quay lại</Button><Button variant="contained" type="submit" disabled={write.busy || lookup.busy || !selectedTest || !eligible(selectedVisit)}>{write.busy ? 'Đang tạo…' : 'Tạo chỉ định'}</Button></DialogActions>
    </Box>
  </Dialog>;
}