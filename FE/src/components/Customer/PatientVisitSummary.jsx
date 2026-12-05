import React, { useEffect, useState } from 'react';
import { Alert, Box, CircularProgress, Divider, Stack, Typography } from '@mui/material';
import { useParams } from 'react-router-dom';
import { getHistoryMedicalRecordDetails } from '../../services/customer/MedicalRecordServices';

export default function PatientVisitSummary() {
  const { medicalRecordId } = useParams();
  const [data, setData] = useState(null), [error, setError] = useState('');
  useEffect(() => { let active = true; setData(null); setError(''); getHistoryMedicalRecordDetails(medicalRecordId).then(result => { if (!active) return; if (result.success) setData(result.data.data); else setError(result.error || 'Không tìm thấy hồ sơ của bạn.'); }); return () => { active = false; }; }, [medicalRecordId]);
  if (error) return <Alert severity="error">{error}</Alert>;
  if (!data) return <Box p={5}><CircularProgress aria-label="Đang tải kết quả khám" /></Box>;
  return <Box sx={{ maxWidth: 1000, mx: 'auto', p: { xs: 2, sm: 4 }, my: 3, bgcolor: '#fff', borderRadius: 2 }}><Stack spacing={2.5}>
    <Typography variant="h4">Kết quả khám và điều trị</Typography>
    <Typography><strong>Người đi khám:</strong> {data.visit.patientId?.fullName}</Typography><Typography><strong>Bác sĩ:</strong> {data.visit.doctorId?.fullName}</Typography>
    <Typography><strong>Ngày khám:</strong> {new Date(data.visit.examinedAt).toLocaleString('vi-VN')}</Typography>
    <Typography sx={{ whiteSpace: 'pre-wrap' }}><strong>Lý do khám:</strong> {data.visit.reason}</Typography>
    <Typography sx={{ whiteSpace: 'pre-wrap' }}><strong>Triệu chứng:</strong> {data.visit.symptoms || 'Chưa ghi nhận'}</Typography>
    <Typography sx={{ whiteSpace: 'pre-wrap' }}><strong>Kết luận chẩn đoán:</strong> {data.clinical?.diagnosis || 'Chưa có kết luận'}</Typography>
    <Divider /><Typography variant="h6">Kế hoạch điều trị và thuốc</Typography>
    <Typography sx={{ whiteSpace: 'pre-wrap' }}>{data.prescription?.treatmentPlan || 'Chưa có kế hoạch điều trị được lưu.'}</Typography>
    {data.prescription?.status === 'cancelled' ? <Alert severity="info">Đơn thuốc đã được hủy.</Alert> : data.prescription?.lines?.map((line, index) => <Box key={index} sx={{ border: '1px solid #dce8ef', p: 2, borderRadius: 2 }}><Typography fontWeight={650}>{line.medicine.name} · {line.medicine.strength}</Typography><Typography>Số lượng: {line.quantity} {line.medicine.unit}</Typography><Typography>Liều dùng: {line.dosage}</Typography><Typography>{line.instructions}</Typography></Box>)}
    <Divider /><Typography variant="h6">Kết quả xét nghiệm</Typography>
    {data.labs.map(order => <Box key={order._id}><Typography fontWeight={650}>{order.testSnapshot.testName}</Typography><Typography>{order.result ? order.testSnapshot.resultType === 'numeric' ? `${order.result.value} ${order.testSnapshot.unit}` : order.result.textValue : order.status === 'cancelled' ? 'Đã hủy chỉ định' : 'Chờ kết quả'}</Typography>{order.isAbnormal === true && <Alert severity="warning">Kết quả được đánh dấu cần bác sĩ lưu ý.</Alert>}</Box>)}
    <Typography variant="h6">Kết quả chẩn đoán hình ảnh</Typography>{data.imaging.map(order => <Box key={order._id}><Typography fontWeight={650}>{order.service.name}</Typography><Typography sx={{ whiteSpace: 'pre-wrap' }}>{order.result?.conclusion || (order.status === 'cancelled' ? 'Đã hủy chỉ định' : 'Chờ kết quả')}</Typography></Box>)}
    <Typography variant="h6">Lịch tái khám</Typography>{data.followUps.filter(item => item.status !== 'cancelled').map(item => <Typography key={item._id}>{new Date(item.startAt).toLocaleString('vi-VN')} · {item.reason}</Typography>)}
  </Stack></Box>;
}