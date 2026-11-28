import { ApiError, request, listPatients, listDoctors, idOf, validId, createPatient, createDoctor, createVisit, buildVitals } from '../workflow/api';
export { listPatients, listDoctors, idOf, validId, createPatient, createDoctor, createVisit, buildVitals };
export const query = values => new URLSearchParams(Object.entries(values).filter(([, value]) => value !== '' && value !== null && value !== undefined)).toString();
export async function call(path, options = {}) {
  try {
    const payload = await request(`/care${path}`, options);
    if (options.method && options.method !== 'GET' && !validId(idOf(payload.data))) throw new ApiError('Máy chủ chưa trả đủ thông tin đã lưu.');
    return payload;
  }
  catch (error) {
    if (error.missingRoute) throw new ApiError('Chức năng chưa được nối với BE. Vui lòng kiểm tra bản cập nhật máy chủ.', error.status);
    if (options.method && options.method !== 'GET' && error.status === 0) throw new ApiError('Chưa nhận được xác nhận lưu. Hãy xem lại dữ liệu trên máy chủ trước khi gửi lại.');
    throw error;
  }
}
export const get = (path, signal) => call(path, { signal });
export const send = (path, method, body) => call(path, { method, body });
export async function all(path, signal) {
  const rows = []; let last = 1;
  for (let page = 1; page <= last; page += 1) {
    const data = await get(`${path}${path.includes('?') ? '&' : '?'}page=${page}&limit=100`, signal);
    if (!Array.isArray(data.data)) throw new ApiError('Chưa tải được danh sách hợp lệ.');
    last = data.pagination?.totalPages ?? 1;
    if (!Number.isSafeInteger(last) || last < 0 || last > 100) throw new ApiError('Danh sách quá lớn để chọn cùng lúc. Vui lòng liên hệ người quản trị.');
    rows.push(...data.data);
  }
  return rows;
}
export function number(value, label, min = 0, max = 1000000000) {
  if (String(value ?? '').trim() === '' || !Number.isSafeInteger(Number(value)) || Number(value) < min || Number(value) > max) throw new ApiError(`${label} cần là số nguyên từ ${min} đến ${max}.`);
  return Number(value);
}
export const linesOf = value => String(value || '').split('\n').map(item => item.trim()).filter(Boolean);
export const localDateTime = value => {
  if (!value) return '';
  const date = new Date(value), pad = number => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};
export const todayVN = (now = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  return ['year', 'month', 'day'].map(type => parts.find(p => p.type === type).value).join('-');
};