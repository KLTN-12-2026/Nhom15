import { get } from '../AxiosInstance';
import { mapScheduleResponse } from '../scheduleAdapter';

export const getTodaySchedule = async () => mapScheduleResponse(await get('/doctor/doctor-schedules'));
export const getTimeTable = async () => {
  const response = mapScheduleResponse(await get('/doctor/doctor-schedules/time-table'));
  if (!response.success) return response;
  const rows = response.data.data.map(row => ({ ...row, scheduleSession: ['EVENING', 'Tối'].includes(row.shift) ? 'Evening' : ['NIGHT', 'Khuya'].includes(row.shift) ? 'night' : row.scheduleSession }));
  return { ...response, data: { ...response.data, data: { schedule: rows, examinationSchedule: rows.filter(row => row.scheduleType !== 'INPATIENT_EXAMINATION'), inpatientExaminationSchedule: rows.filter(row => row.scheduleType === 'INPATIENT_EXAMINATION') } } };
};
const stateOf = value => ({ WAITING: 'waiting', PROCESSING: 'in_progress' })[value] || value;
export const searchMedicalRecord = async (doctorScheduleId, state, page, patientName = '') => {
  if (!doctorScheduleId) return { success: true, data: { data: { items: [], page: 0, totalPages: 0 } } };
  const response = await get('/care/visits', { doctorScheduleId, status: stateOf(state), page: Number(page) + 1, limit: 20, ...(patientName.trim() ? { patientName: patientName.trim() } : {}) });
  if (!response.success) return response;
  const rows = response.data.data.map(row => ({
    medicalExaminationId: row._id, patientCode: row.patientId?.patientCode || '', patientName: row.patientId?.fullName || 'Chưa có thông tin',
    patientDateOfBirth: row.patientId?.dateOfBirth, patientGender: row.patientId?.gender === 'Nam' ? 'MALE' : row.patientId?.gender === 'Nữ' ? 'FEMALE' : 'OTHER',
    patientAddress: row.patientId?.address || '', state: row.status === 'waiting' ? 'WAITING' : 'PROCESSING', queueNumber: row.queueNumber
  }));
  return { ...response, data: { ...response.data, data: { items: rows, page: Number(page), totalPages: response.data.pagination.totalPages } } };
};
export const getCounterMedicalRecord = async doctorScheduleId => {
  if (!doctorScheduleId) return { success: true, data: { data: { waiting: 0, processing: 0 } } };
  const results = await Promise.all(['waiting', 'in_progress'].map(status => get('/care/visits', { doctorScheduleId, status, page: 1, limit: 1 })));
  const failed = results.find(result => !result.success);
  return failed || { success: true, data: { data: { waiting: results[0].data.pagination.total, processing: results[1].data.pagination.total } } };
};
