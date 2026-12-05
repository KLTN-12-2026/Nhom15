import { ApiError, getVisit, idOf, request, validId } from '../workflow/api';

const number = (raw, label) => {
  if (raw === null || raw === undefined || String(raw).trim() === '' || !Number.isFinite(Number(raw)))
    throw new ApiError(`${label} phải là một số hợp lệ.`);
  return Number(raw);
};
const text = (raw, label, max, required = false) => {
  const value = String(raw ?? '').trim();
  if ((required && !value) || value.length > max) throw new ApiError(`${label}${required ? ' bắt buộc,' : ''} tối đa ${max} ký tự.`);
  return value;
};
function entity(payload, type) {
  const value = payload.data;
  if (!value || !validId(value._id) || !Number.isSafeInteger(value.version) || value.version < 0
    || (type === 'test' && (!value.testCode || !value.testName || !['numeric', 'text'].includes(value.resultType)))
    || (type === 'order' && (!value.testSnapshot || !['numeric', 'text'].includes(value.testSnapshot.resultType) || !['pending', 'in_progress', 'completed', 'cancelled'].includes(value.status))))
    throw new ApiError('Máy chủ trả dữ liệu xét nghiệm chưa đầy đủ. Hãy tải lại để kiểm tra.');
  if (type === 'order' && value.status === 'completed') {
    const result = value.result;
    const allowed = value.testSnapshot.resultType === 'numeric' ? ['low', 'normal', 'high'] : ['normal', 'abnormal', 'undetermined'];
    if (!result || !allowed.includes(result.flag)
      || (value.testSnapshot.resultType === 'numeric' && (typeof result.value !== 'number' || !Number.isFinite(result.value)))
      || (value.testSnapshot.resultType === 'text' && typeof result.textValue !== 'string')
      || value.isAbnormal !== (result.flag === 'undetermined' ? null : ['low', 'high', 'abnormal'].includes(result.flag)))
      throw new ApiError('Kết quả máy chủ trả về thiếu giá trị hoặc đánh giá nhất quán. Hãy đọc lại chỉ định.');
  }
  return payload;
}
function collection(payload, type) {
  if (!Array.isArray(payload.data)) throw new ApiError('Danh sách xét nghiệm phải là một mảng.');
  payload.data.forEach(row => entity({ data: row }, type));
  const pages = payload.pagination?.totalPages;
  if (!Number.isInteger(pages) || pages < 0 || !Number.isSafeInteger(payload.pagination?.total))
    throw new ApiError('Thông tin phân trang xét nghiệm không hợp lệ.');
  return payload;
}
async function call(path, options = {}) {
  try { return await request(path, options); }
  catch (error) {
    if (options.method && options.method !== 'GET' && error.status === 0)
      throw new ApiError('Chưa nhận được xác nhận lưu từ máy chủ. Hãy tải lại dữ liệu để kiểm tra trước khi gửi lại.');
    throw error;
  }
}
function params(query) {
  const result = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => { if (value !== '' && value !== undefined && value !== null) result.set(key, String(value)); });
  return result.toString();
}

export const listLabTests = async (query = {}, signal) => collection(await call(`/lab-tests?${params({ page: 1, limit: 20, ...query })}`, { signal }), 'test');
export const listLabOrders = async (query = {}, signal) => collection(await call(`/lab-orders?${params({ page: 1, limit: 20, ...query })}`, { signal }), 'order');
export const getLabTest = async (id, signal) => entity(await call(`/lab-tests/${id}`, { signal }), 'test');
export const getLabOrder = async (id, signal) => entity(await call(`/lab-orders/${id}`, { signal }), 'order');

export function buildLabTest(form, previous) {
  const body = {
    testCode: text(form.testCode, 'Mã xét nghiệm', 30, true).toUpperCase(),
    testName: text(form.testName, 'Tên xét nghiệm', 150, true), resultType: form.resultType,
    unit: text(form.unit, 'Đơn vị', 50, form.resultType === 'numeric'),
    referenceNote: text(form.referenceNote, 'Ghi chú tham chiếu', 1000),
    price: number(form.price, 'Giá xét nghiệm'), isActive: Boolean(form.isActive),
  };
  if (!/^[A-Z0-9_-]{1,30}$/.test(body.testCode)) throw new ApiError('Mã xét nghiệm chỉ gồm chữ, số, gạch ngang và gạch dưới.');
  if (!['numeric', 'text'].includes(body.resultType)) throw new ApiError('Chọn kiểu kết quả.');
  if (!Number.isSafeInteger(body.price) || body.price < 0) throw new ApiError('Giá xét nghiệm là số nguyên VND không âm.');
  if (body.resultType === 'numeric') {
    body.referenceMin = number(form.referenceMin, 'Cận dưới');
    body.referenceMax = number(form.referenceMax, 'Cận trên');
    if (body.referenceMin > body.referenceMax) throw new ApiError('Cận dưới không được lớn hơn cận trên.');
  }
  if (previous) body.expectedVersion = previous.version;
  return body;
}
export async function saveLabTest(form, previous) {
  const payload = entity(await call(previous ? `/lab-tests/${previous._id}` : '/lab-tests', {
    method: previous ? 'PATCH' : 'POST', body: buildLabTest(form, previous),
  }), 'test');
  if (payload.data.version !== (previous ? previous.version + 1 : 0)) throw new ApiError('Máy chủ chưa trả phiên bản danh mục mong đợi. Hãy đọc lại dữ liệu.');
  return payload;
}

export async function activeLabTests(signal) {
  const rows = [];
  let totalPages = 1;
  for (let page = 1; page <= totalPages; page += 1) {
    const payload = await listLabTests({ page, limit: 100, isActive: true }, signal);
    if (payload.pagination.totalPages > 100) throw new ApiError('Danh mục quá lớn để tải trong một lần. Cần thu hẹp danh sách trên máy chủ.');
    totalPages = payload.pagination.totalPages;
    rows.push(...payload.data.filter(row => row.isActive));
  }
  return rows;
}
export async function availableVisits(signal) {
  const groups = await Promise.all(['waiting', 'in_progress'].map(async status => {
    const rows = [];
    let totalPages = 1;
    for (let page = 1; page <= totalPages; page += 1) {
      const payload = await call(`/visits?${params({ status, page, limit: 100 })}`, { signal });
      if (!Array.isArray(payload.data)) throw new ApiError('Danh sách lượt khám không hợp lệ.');
      totalPages = Math.max(1, payload.pagination?.totalPages || 1);
      if (!Number.isInteger(totalPages) || totalPages > 100) throw new ApiError('Danh sách lượt khám quá lớn để tải trong một lần.');
      rows.push(...payload.data);
    }
    return rows;
  }));
  return [...new Map(groups.flat().filter(visit => ['waiting', 'in_progress'].includes(visit.status)
    && validId(idOf(visit.doctorId)) && visit.doctorId?.isActive !== false).map(visit => [visit._id, visit])).values()];
}
export async function createLabOrder(visit, test, note) {
  if (!validId(idOf(visit)) || !validId(idOf(test))) throw new ApiError('Chọn lượt khám và xét nghiệm.');
  return entity(await call('/lab-orders', { method: 'POST', body: {
    visitId: idOf(visit), labTestId: idOf(test), note: text(note, 'Ghi chú chỉ định', 2000),
  } }), 'order');
}
export function buildResult(order, form) {
  if (!['pending', 'in_progress', 'completed'].includes(order.status)) throw new ApiError('Chỉ định đã hủy nên không thể lưu kết quả.');
  if (!validId(idOf(order.doctorId))) throw new ApiError('Chỉ định chưa có bác sĩ phụ trách hợp lệ.');
  const body = { expectedVersion: order.version, recordedByDoctorId: idOf(order.doctorId), note: text(form.note, 'Ghi chú kết quả', 2000) };
  if (order.testSnapshot.resultType === 'numeric') body.value = number(form.value, 'Giá trị kết quả');
  else {
    body.textValue = text(form.textValue, 'Nội dung kết quả', 2000, true);
    if (!['normal', 'abnormal', 'undetermined'].includes(form.flag)) throw new ApiError('Bác sĩ cần chọn đánh giá kết quả.');
    body.flag = form.flag;
  }
  if (order.status === 'completed') body.correctionReason = text(form.correctionReason, 'Lý do sửa', 1000, true);
  return body;
}
export async function saveResult(order, form) {
  const payload = entity(await call(`/lab-orders/${order._id}/result`, { method: 'PATCH', body: buildResult(order, form) }), 'order');
  if (payload.data.version !== order.version + 1 || payload.data.status !== 'completed' || !payload.data.result)
    throw new ApiError('Chưa nhận được kết quả đã lưu đầy đủ. Hãy đọc lại chỉ định.');
  return payload;
}
export async function cancelOrder(order, reason) {
  const payload = entity(await call(`/lab-orders/${order._id}/cancel`, { method: 'PATCH', body: {
    expectedVersion: order.version, reason: text(reason, 'Lý do hủy', 1000, true),
  } }), 'order');
  if (payload.data.status !== 'cancelled' || payload.data.version !== order.version + 1)
    throw new ApiError('Chưa nhận được xác nhận hủy. Hãy đọc lại chỉ định.');
  return payload;
}
export { getVisit, idOf, validId };