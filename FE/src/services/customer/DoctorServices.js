import { get } from '../AxiosInstance';
export const getDoctorsMedicalExaminations = (fullName = '', page = 1, departmentId = null, degree = null) => get('/portal/doctors', { fullName, page, ...(departmentId ? { departmentId } : {}), ...(degree ? { degree } : {}) });
