// Giữ quyền mở trang và nút điều hướng thống nhất với nghiệp vụ ở BE.
export const RECEPTION_ROLES = ['Nurse', 'HeadNurse', 'SupportAgent', 'Admin'];
export const PHARMACY_ROLES = ['Pharmacist', 'Admin'];
export const canReceivePatients = role => RECEPTION_ROLES.includes(role);
