import { get, put } from "../AxiosInstance";

export const getPaginationAccounts = (params) => {
  return get("/auth/accounts", params);
};

export const toggleLockAccount = (userId, isLocked) => {
  return put(`/auth/accounts/${userId}/toggle-lock`, { isLocked });
};

export const adminChangePassword = (userId, data) => {
  return put(`/auth/accounts/${userId}/change-password`, data);
};

export const updateUserRole = (userId, data) => {
  return put(`/auth/accounts/${userId}/role`, data);
};

// Giữ lại 3 hàm cũ để AccountDetailPage và AccountDetail không báo lỗi biên dịch
export const getAccountById = (userId) => {
  return get(`/auth/accounts/${userId}`);
};

export const deleteAccount = (userId) => {
  return put(`/auth/accounts/${userId}/toggle-lock`, { isLocked: true });
};

export const restoreAccount = (userId) => {
  return put(`/auth/accounts/${userId}/toggle-lock`, { isLocked: false });
};
export const getDoctorProfiles = () => get("/auth/doctor-profiles");
