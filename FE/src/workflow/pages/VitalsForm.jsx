import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, Grid, InputAdornment, Stack, TextField, Typography } from '@mui/material';
import { VITAL_FIELDS } from '../api';

export default function VitalsForm({ visit, busy, onSave, onDirtyChange }) {
  const [values, setValues] = useState(() => Object.fromEntries(VITAL_FIELDS.map(field => [field.key, visit.vitals?.[field.key] ?? ''])));
  const editable = ['waiting', 'in_progress'].includes(visit.status);
  useEffect(() => { onDirtyChange?.(VITAL_FIELDS.some(field => String(values[field.key]) !== String(visit.vitals?.[field.key] ?? ''))); }, [values, visit.vitals, onDirtyChange]);
  return <Box component="form" onSubmit={event => { event.preventDefault(); onSave(values); }}>
    <Typography variant="h6" mb={1}>Dấu hiệu sinh tồn</Typography>
    <Typography color="text.secondary" variant="body2" mb={3}>Chỉ nhập chỉ số đã đo. Ô để trống không làm mất giá trị đã lưu; chỉ số chưa đo được giữ trống.</Typography>
    {!editable && <Alert severity="info" sx={{ mb: 3 }}>Lượt khám đã hoàn thành hoặc hủy. Các chỉ số được giữ để tra cứu và không được sửa.</Alert>}
    <Grid container spacing={2.5}>{VITAL_FIELDS.map(field => <Grid item xs={12} sm={6} lg={3} key={field.key}>
      <TextField label={field.label} value={values[field.key]} type="number" fullWidth disabled={busy || !editable}
        onChange={event => setValues(previous => ({ ...previous, [field.key]: event.target.value }))}
        inputProps={{ min: field.min, max: field.max, step: 'any' }} InputProps={{ endAdornment: <InputAdornment position="end">{field.unit}</InputAdornment> }} />
    </Grid>)}</Grid>
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} mt={3} alignItems={{ sm: 'center' }}>
      {editable && <Button type="submit" variant="contained" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu chỉ số vào lượt khám'}</Button>}
      <Typography variant="body2" color="text.secondary">Giới hạn nhập liệu dùng để kiểm tra dữ liệu, không phải khoảng bình thường lâm sàng.</Typography>
    </Stack>
  </Box>;
}