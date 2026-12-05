export const todayVN = () => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  return ['year', 'month', 'day'].map(type => parts.find(p => p.type === type).value).join('-');
};
export function scheduleDTO(row) {
  const doctor = row.doctorId && typeof row.doctorId === 'object' ? row.doctorId : {};
  const session = ['AFTERNOON', 'Chiều'].includes(row.shift) ? 'AFTERNOON' : ['EVENING', 'Tối'].includes(row.shift) ? 'EVENING' : 'MORNING';
  return {
    ...row, doctorScheduleId: row._id, doctorId: doctor._id || row.doctorId,
    doctorName: doctor.fullName || 'Chưa có thông tin bác sĩ', doctorDegree: '', doctorGender: 'OTHER',
    departmentName: row.departmentName || doctor.specialty || '', serviceName: row.departmentName || doctor.specialty || '',
    roomName: row.roomName || '', roomId: row._id,
    date: row.workDate, scheduleSession: session, price: row.price ?? 150000,
    numberOfBookings: row.maxQueueNumber || 0,
    maxQueueNumber: row.maxQueueNumber || 0, currentQueueNumber: row.currentQueueNumber || 0
  };
}
export function mapScheduleResponse(result) {
  if (!result.success) return result;
  if (!Array.isArray(result.data?.data)) return { ...result, success: false, error: 'Danh sách ca khám chưa hợp lệ.' };
  return { ...result, data: { ...result.data, data: result.data.data.map(scheduleDTO) } };
}
