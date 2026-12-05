import { get } from '../AxiosInstance';
import { mapScheduleResponse, todayVN } from '../scheduleAdapter';
export const getDoctorSchedules = async departmentId => {
  const response = mapScheduleResponse(await get('/doctor-schedules', { workDate: todayVN(), status: 'ACTIVE' }));
  if (!response.success || !departmentId) return response;
  return { ...response, data: { ...response.data, data: response.data.data.filter(row => row.departmentName === departmentId || row.departmentId === departmentId) } };
};
