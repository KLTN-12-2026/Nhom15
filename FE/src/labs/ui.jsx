import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Chip, CircularProgress, Paper, Snackbar, Stack, Typography } from '@mui/material';

const Notification = createContext(() => {});
export const useNotify = () => useContext(Notification);
export function NotificationProvider({ children }) {
  const [toast, setToast] = useState(null);
  const notify = useCallback(message => setToast(message), []);
  return <Notification.Provider value={notify}>{children}<Snackbar open={Boolean(toast)} autoHideDuration={5000} onClose={() => setToast(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}><Alert severity="success" variant="filled" onClose={() => setToast(null)}>{toast}</Alert></Snackbar></Notification.Provider>;
}
export function useRead(loader) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState({ data: null, loading: true, error: '' });
  const reload = useCallback(() => setRevision(value => value + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setState({ data: null, loading: true, error: '' });
    Promise.resolve().then(() => loader(controller.signal)).then(data => {
      if (!controller.signal.aborted) setState({ data, loading: false, error: '' });
    }).catch(error => {
      if (!controller.signal.aborted) setState({ data: null, loading: false, error: error.message || 'Chưa tải được dữ liệu.' });
    });
    return () => controller.abort();
  }, [loader, revision]);
  return { ...state, reload };
}
export function useWrite() {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(null);
  const lock = useRef(false);
  const run = async work => {
    if (lock.current) return null;
    lock.current = true; setBusy(true); setFailure(null);
    try { return await work(); }
    catch (error) { setFailure(error); return null; }
    finally { lock.current = false; setBusy(false); }
  };
  return { busy, lock, failure, run, clear: () => setFailure(null) };
}

export const Panel = ({ children, sx, ...props }) => <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderRadius: 3, ...sx }} {...props}>{children}</Paper>;
export function PageTitle({ title, description, action }) {
  return <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={2} mb={3}><Box><Typography component="h1" variant="h4" fontWeight={750}>{title}</Typography><Typography color="text.secondary" sx={{ mt: 0.8 }}>{description}</Typography></Box>{action}</Stack>;
}
export const Loading = ({ label = 'Đang tải dữ liệu' }) => <Box py={6} textAlign="center"><CircularProgress size={30} aria-label={label} /><Typography mt={1.5} color="text.secondary">{label}…</Typography></Box>;
export const ErrorNotice = ({ error, onRetry }) => error ? <Alert severity="error" sx={{ mb: 2 }} action={onRetry ? <Button color="inherit" onClick={onRetry}>Tải lại</Button> : undefined}>{error}</Alert> : null;
export function Empty({ title, detail, action }) {
  return <Box textAlign="center" py={5}><Typography variant="h6" mb={1}>{title}</Typography><Typography color="text.secondary" sx={{ maxWidth: 540, mx: 'auto', mb: action ? 2.5 : 0 }}>{detail}</Typography>{action}</Box>;
}
export const money = value => Number(value ?? 0).toLocaleString('vi-VN') + ' ₫';
export const date = value => value ? new Date(value).toLocaleString('vi-VN') : '—';
export const shortId = value => typeof value === 'string' ? value.slice(-6).toUpperCase() : '—';
export const personName = value => typeof value === 'object' && value ? value.fullName || 'Chưa có tên' : 'Chưa có thông tin';
export const codeOf = value => typeof value === 'object' && value ? value.patientCode || value.doctorCode || '' : '';
export const rangeText = test => test?.resultType === 'numeric' ? `${test.referenceMin} – ${test.referenceMax} ${test.unit}` : test?.referenceNote || 'Đánh giá bởi bác sĩ';
export function Person({ value }) {
  return <Box><Typography variant="body2" fontWeight={650}>{personName(value)}</Typography><Typography variant="caption" color="text.secondary">{codeOf(value)}</Typography></Box>;
}
const flags = {
  low: ['Thấp hơn tham chiếu', 'error'], high: ['Cao hơn tham chiếu', 'error'],
  normal: ['Trong tham chiếu / đã đánh giá', 'success'], abnormal: ['Bất thường', 'error'],
  undetermined: ['Chưa xác định', 'default'],
};
export function Flag({ order, result = order?.result }) {
  if (!result) return <Chip label="Chưa có kết quả" size="small" variant="outlined" />;
  const item = flags[result.flag] || ['Chưa đánh giá', 'default'];
  const label = result.flag === 'normal' ? result.assessmentSource === 'reference_range' ? 'Trong khoảng tham chiếu' : 'Bác sĩ đánh giá bình thường' : item[0];
  return <Chip label={label} color={item[1]} size="small" variant={item[1] === 'error' ? 'filled' : 'outlined'} sx={{ height: 'auto', minHeight: 28, '& .MuiChip-label': { py: 0.5, whiteSpace: 'normal' } }} />;
}
export function OrderStatus({ value }) {
  const item = { pending: ['Chờ kết quả', 'warning'], in_progress: ['Đang thực hiện','info'], completed: ['Đã có kết quả', 'success'], cancelled: ['Đã hủy', 'default'] }[value] || [value, 'default'];
  return <Chip label={item[0]} color={item[1]} size="small" variant="outlined" />;
}
export function ResultValue({ result, snapshot }) {
  return <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }} fontWeight={600}>{result ? snapshot?.resultType === 'numeric' ? `${result.value ?? '—'} ${snapshot?.unit || ''}` : result.textValue || '—' : '—'}</Typography>;
}