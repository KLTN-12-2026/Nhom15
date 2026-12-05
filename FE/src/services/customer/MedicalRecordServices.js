import { get } from "../AxiosInstance";

export const getHistoryMedicalRecord = (patientProfileId, page) => {
  return get("/medical-records/by-profile", {
    patientProfileId,
    page: Math.max(0, Number(page || 1) - 1),
    limit: 5,
  });
};

export const getHistoryMedicalRecordDetails = (medicalRecordId) => {
  return get(`/medical-records/${medicalRecordId}`);
};
