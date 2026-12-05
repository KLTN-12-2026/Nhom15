import { get, post } from "../AxiosInstance";
import { mapScheduleResponse, todayVN } from "../scheduleAdapter";

export const getNurseSchedules = (month, year) => {
  return get("/nurse/schedules", {
    month,
    year,
  });
};

export const getTodayExaminationDoctorSchedule = async () => {
  const result = mapScheduleResponse(await get('/doctor-schedules', { workDate: todayVN(), status: 'ACTIVE' }));
  if (!result.success) return result;
  return { ...result, data: { ...result.data, data: result.data.data.map(row => ({
    doctorSchedule: row, doctor: { fullName: row.doctorName, degree: '' },
    room: { roomId: row._id, roomName: row.roomName }, department: { departmentName: row.departmentName }
  })) } };
};

export const deteleListNurseSchedule = (scheduleIds) => {
  return post("/head-nurse/schedules/delete-all", {
    scheduleIds: scheduleIds,
  });
};
