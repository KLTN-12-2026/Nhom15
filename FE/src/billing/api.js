import { ApiError, request } from '../workflow/api';
export const MAX_MONEY = 1000000000000;
export function integerMoney(value, label) {
  if (String(value ?? '').trim() === '' || !/^\d+$/.test(String(value)) || !Number.isSafeInteger(Number(value)) || Number(value) > MAX_MONEY) throw new ApiError(`${label} cần là số tiền nguyên từ 0 đến 1.000.000.000.000 đồng.`);
  return Number(value);
}
export const newRequestId = prefix => `${prefix}_${Array.from(window.crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('')}`;
export const read = (path, signal) => request(`/billing${path}`, { signal });
export const send = async (path, body) => {
  try { return await request(`/billing${path}`, { method: 'POST', body }); }
  catch (error) {
    if (!error.status) throw new ApiError('Chưa nhận được xác nhận từ máy chủ. Hãy tải lại hồ sơ để kiểm tra hóa đơn và lần thu tiền trước khi gửi lại.');
    throw error;
  }
};
