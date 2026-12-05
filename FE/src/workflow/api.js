import { API_BASE_URL } from '../services/apiConfig';
// API cua BE Nhom15. Khong su dung endpoint hoac mock-token cua FE cu.
export const API_BASE = API_BASE_URL;
export const idOf = value => typeof value === 'object' && value !== null ? value._id : value;
export const validId = value => typeof value === 'string' && /^[a-f\d]{24}$/i.test(value);

export const VITAL_FIELDS = [
  { key: 'systolic', label: 'Huyết áp tâm thu', unit: 'mmHg', min: 1, max: 350 },
  { key: 'diastolic', label: 'Huyết áp tâm trương', unit: 'mmHg', min: 1, max: 250 },
  { key: 'temperature', label: 'Nhiệt độ', unit: '°C', min: 0, max: 50 },
  { key: 'heartRate', label: 'Nhịp tim', unit: 'lần/phút', min: 1, max: 400 },
  { key: 'respiratoryRate', label: 'Nhịp thở', unit: 'lần/phút', min: 1, max: 150 },
  { key: 'spo2', label: 'SpO₂', unit: '%', min: 0, max: 100 },
  { key: 'height', label: 'Chiều cao', unit: 'cm', min: 1, max: 300 },
  { key: 'weight', label: 'Cân nặng', unit: 'kg', min: 0.1, max: 1000 },
];
export const STATUS = {
  waiting: { label: 'Chờ khám', color: 'warning' },
  in_progress: { label: 'Đang khám', color: 'info' },
  completed: { label: 'Hoàn thành', color: 'success' },
  cancelled: { label: 'Đã hủy', color: 'default' },
};
export const TRANSITIONS = { waiting: ['in_progress', 'cancelled'], in_progress: ['completed', 'cancelled'], completed: [], cancelled: [] };

export class ApiError extends Error {
  constructor(message, status = 0, missingRoute = false) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.missingRoute = missingRoute;
  }
}

export async function request(path, { method = 'GET', body, signal } = {}) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) controller.abort();
  signal?.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(abort, 15000);
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      method, signal: controller.signal,
      headers: { Accept: 'application/json', ...(localStorage.getItem('token') ? { Authorization: `Bearer ${localStorage.getItem('token')}` } : {}), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const text = await response.text();
    let payload = null;
    try { payload = JSON.parse(text); } catch (_) { /* Express tra HTML khi khong co route. */ }
    if (!response.ok) {
      const missing = response.status === 404 && /Cannot (GET|POST|PATCH|PUT)\s/i.test(text);
      throw new ApiError(payload?.message || (missing
        ? `BE chưa có route ${method} ${path.split('?')[0]}.`
        : `API trả lỗi HTTP ${response.status}.`), response.status, missing);
    }
    if (!payload || typeof payload !== 'object' || !Object.prototype.hasOwnProperty.call(payload, 'data')) {
      throw new ApiError('Phản hồi API không có trường data như cấu trúc đã thống nhất.', response.status);
    }
    return payload;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (signal?.aborted) throw error;
    throw new ApiError(error.name === 'AbortError'
      ? 'API phản hồi quá lâu. Kiểm tra BE rồi thử lại.'
      : 'Không kết nối được BE. Kiểm tra địa chỉ API, server và cấu hình CORS.');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}

function collection(payload) {
  if (!Array.isArray(payload.data)) throw new ApiError('API danh sách phải trả data là một mảng.');
  return payload;
}
export async function listAll(resource, signal) {
  const rows = [];
  let totalPages = 1;
  for (let page = 1; page <= totalPages; page += 1) {
    const payload = collection(await request(`/${resource}?page=${page}&limit=100`, { signal }));
    rows.push(...payload.data);
    const pages = Number(payload.pagination?.totalPages || 1);
    if (!Number.isInteger(pages) || pages < 0 || pages > 100) throw new ApiError('Thông tin phân trang API không hợp lệ.');
    totalPages = Math.max(1, pages);
  }
  return [...new Map(rows.map(row => [idOf(row), row])).values()];
}
export const listPatients = signal => listAll('patients', signal);
export const listDoctors = signal => listAll('doctors', signal);
export async function listVisits(query = {}, signal) {
  const params = new URLSearchParams({ page: String(query.page || 1), limit: '20' });
  ['status', 'doctorId', 'patientId'].forEach(key => { if (query[key]) params.set(key, query[key]); });
  return collection(await request(`/visits?${params}`, { signal }));
}
export const getVisit = (id, signal) => {
  if (!validId(id)) return Promise.reject(new ApiError('ID lượt khám cần có 24 ký tự dạng MongoDB ObjectId.'));
  return request(`/visits/${id}`, { signal });
};
export const createPatient = body => request('/patients', { method: 'POST', body });
export const updatePatient = (id, body) => request(`/patients/${id}`, { method: 'PUT', body });
export const createDoctor = body => request('/doctors', { method: 'POST', body });
export const updateDoctor = (id, body) => request(`/doctors/${id}`, { method: 'PATCH', body });
export function createVisit({ patientId, doctorId, reason, symptoms }) {
  if (!validId(patientId) || !validId(doctorId)) return Promise.reject(new ApiError('Chọn bệnh nhân và bác sĩ có trong dữ liệu BE.'));
  if (!reason?.trim() || reason.trim().length > 1000) return Promise.reject(new ApiError('Lý do khám là bắt buộc, tối đa 1000 ký tự.'));
  if ((symptoms || '').length > 5000) return Promise.reject(new ApiError('Triệu chứng tối đa 5000 ký tự.'));
  return request('/visits', { method: 'POST', body: { patientId, doctorId, reason: reason.trim(), symptoms: (symptoms || '').trim() } });
}

// Chi gui chi so da nhap/thay doi. Khong doi o trong thanh 0, khong ghi de chi so khac.
export function buildVitals(values, previous = {}) {
  const body = {};
  for (const field of VITAL_FIELDS) {
    const raw = values[field.key];
    if (raw === undefined || raw === null || String(raw).trim() === '') continue;
    const value = Number(raw);
    if (!Number.isFinite(value) || value < field.min || value > field.max) {
      throw new ApiError(`${field.label} phải là số từ ${field.min} đến ${field.max} ${field.unit}.`);
    }
    if (value !== previous[field.key]) body[field.key] = value;
  }
  if (!Object.keys(body).length) throw new ApiError('Chưa có chỉ số mới hoặc thay đổi để lưu.');
  return body;
}
export const updateVitals = (id, vitals) => request(`/visits/${id}/vitals`, { method: 'PATCH', body: vitals });
export function updateStatus(visit, status) {
  if (!(TRANSITIONS[visit.status] || []).includes(status)) return Promise.reject(new ApiError('Không được chuyển trạng thái lượt khám theo bước này.'));
  return request(`/visits/${idOf(visit)}/status`, { method: 'PATCH', body: { status } });
}

const RECENT_KEY = `hospital.recentVisitIds.v1:${API_BASE}`;
export function recentVisitIds(storage = window.localStorage) {
  try {
    const value = JSON.parse(storage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(value) ? value.filter(validId).slice(0, 100) : [];
  } catch (_) { return []; }
}
export function rememberVisit(id, storage = window.localStorage) {
  if (!validId(id)) return;
  try { storage.setItem(RECENT_KEY, JSON.stringify([id, ...recentVisitIds(storage).filter(old => old !== id)].slice(0, 100))); } catch (_) { /* Khong can localStorage de luu du lieu len BE. */ }
}
export async function loadRecentVisits(query, signal) {
  const results = await Promise.allSettled(recentVisitIds().map(id => getVisit(id, signal)));
  if (signal?.aborted) return { data: [], pagination: { totalPages: 1 } };
  const failed = results.filter(result => result.status === 'rejected' && result.reason.status !== 404);
  if (failed.length) throw failed[0].reason;
  const data = results.filter(result => result.status === 'fulfilled').map(result => result.value.data)
    .filter(visit => (!query.status || visit.status === query.status) && (!query.doctorId || idOf(visit.doctorId) === query.doctorId));
  return { data, pagination: { totalPages: 1 }, recentOnly: true };
}
