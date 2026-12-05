// Cả phần đặt lịch và phần khám dùng chung một backend.
const configured = process.env.REACT_APP_API_BASE_URL || process.env.REACT_APP_BASE_URL || 'http://localhost:5000/api';
export const API_BASE_URL = configured.replace(/\/+$/, '');
