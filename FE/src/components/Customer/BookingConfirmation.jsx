import React, { useRef, useState } from 'react';
import { Alert, Box, Button, Stack, Typography } from '@mui/material';
import { Link, useLocation } from 'react-router-dom';
import { createBooking } from '../../services/customer/BookingServices';

export default function BookingConfirmation() {
  const state = useLocation().state || {}, { profile, schedules = [] } = state;
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [bookings, setBookings] = useState(null);
  const locked = useRef(false), requestId = useRef(null);
  if (!requestId.current) requestId.current = window.crypto?.randomUUID?.() || `booking_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const submit = async () => {
    if (locked.current || bookings) return; locked.current = true; setBusy(true); setError('');
    try {
      const result = await createBooking({ patientProfileId: profile.patientProfileId || profile._id, profile, requestId: requestId.current,
        schedules: schedules.map(item => ({ doctorScheduleId: item.schedule.doctorScheduleId || item.schedule._id, doctorId: item.doctor.doctorId,
          date: item.schedule.date, scheduleSession: item.schedule.scheduleSession, departmentName: item.doctor.department?.departmentName,
          doctorName: item.doctor.doctorName, roomName: item.schedule.roomName, timeSlot: typeof item.timeSlot === 'string' ? item.timeSlot : item.timeSlot?.time || '', price: item.schedule.price })) });
      if (!result.success) { setError(result.error || 'Chưa nhận được xác nhận đặt khám. Hãy xem lại danh sách phiếu trước khi gửi tiếp.'); return; }
      setBookings(Array.isArray(result.data.data) ? result.data.data : [result.data.data]);
    } finally { locked.current = false; setBusy(false); }
  };
  if (!profile || !schedules.length) return <Alert severity="info" action={<Button component={Link} to="/choose-patient-profiles">Chọn hồ sơ</Button>}>Chọn hồ sơ, bác sĩ và ngày khám trước khi xác nhận.</Alert>;
  return <Box sx={{ maxWidth: 1000, mx: 'auto', p: { xs: 2, sm: 4 }, my: 3, bgcolor: '#fff', borderRadius: 2 }}><Stack spacing={3}>
    <Typography variant="h4">{bookings ? 'Đặt khám thành công' : 'Xác nhận đặt khám'}</Typography>
    <Typography>Người đi khám: <strong>{profile.fullName}</strong> · {profile.patientCode || ''}</Typography>
    {error && <Alert severity="error">{error}</Alert>}
    {bookings ? bookings.map(booking => <Alert severity="success" key={booking._id}><strong>Mã phiếu: {booking.bookingCode}</strong><br />{booking.departmentName} · {booking.doctorName} · {booking.roomName}<br />Số thứ tự: {booking.queueNumber}</Alert>) : schedules.map((item, index) => <Box key={index} sx={{ border: '1px solid #dce8ef', borderRadius: 2, p: 2 }}><Typography fontWeight={650}>{item.doctor.department?.departmentName} · {item.doctor.doctorName}</Typography><Typography>Ngày {item.schedule.date} · {item.schedule.roomName} · {typeof item.timeSlot === 'string' ? item.timeSlot : item.timeSlot?.time || ''}</Typography></Box>)}
    {bookings ? <Button component={Link} to="/user/medical-bills" variant="contained">Xem các phiếu đặt khám</Button> : <Stack direction="row" gap={2}><Button component={Link} to="/choose-doctor" state={{ profile, schedules }} disabled={busy}>Chọn thêm chuyên khoa</Button><Button variant="contained" onClick={submit} disabled={busy}>{busy ? 'Đang xác nhận…' : 'Xác nhận đặt khám'}</Button></Stack>}
  </Stack></Box>;
}