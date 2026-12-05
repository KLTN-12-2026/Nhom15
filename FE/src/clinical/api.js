import { ApiError, idOf, request, validId } from '../workflow/api';

export const LIMITS = { clinicalNotes: 10000, diagnosis: 2000, correctionReason: 1000 };
const fail = () => { throw new ApiError('Thông tin khám máy chủ trả về chưa đầy đủ. Vui lòng tải lại để kiểm tra.'); };
function checkRecord(record, visitId) {
  if (!record || record._id !== visitId || idOf(record.visitId) !== visitId
    || !validId(idOf(record.patientId)) || !validId(idOf(record.doctorId))
    || !Number.isSafeInteger(record.version) || record.version < 0
    || typeof record.clinicalNotes !== 'string' || !record.clinicalNotes.trim()
    || typeof record.diagnosis !== 'string' || (!record.diagnosis.trim() && !record.preliminaryDiagnosis?.trim())
    || !Array.isArray(record.history) || !Number.isFinite(Date.parse(record.recordedAt))) fail();
  return record;
}
export async function getClinicalRecord(rawVisitId, signal) {
  const visitId = typeof rawVisitId === 'string' ? rawVisitId.toLowerCase() : rawVisitId;
  if (!validId(visitId)) throw new ApiError('Mã lượt khám không hợp lệ.');
  const payload = await request(`/visits/${visitId}/clinical-record`, { signal });
  if (!payload.visit || payload.visit._id !== visitId
    || !['waiting', 'in_progress', 'completed', 'cancelled'].includes(payload.visit.status)) fail();
  if (payload.data !== null) checkRecord(payload.data, visitId);
  return payload;
}
export function buildClinicalRecord(previous, form) {
  const body = { expectedVersion: previous ? previous.version : null, preliminaryDiagnosis: (form.preliminaryDiagnosis || '').trim() };
  if (body.preliminaryDiagnosis.length > 2000) throw new ApiError('Chẩn đoán sơ bộ tối đa 2.000 ký tự.');
  for (const [key, label] of [['clinicalNotes', 'Ghi chú khám lâm sàng'], ['diagnosis', 'Kết luận chẩn đoán']]) {
    if (typeof form[key] !== 'string' || (!form[key].trim() && key !== 'diagnosis')) throw new ApiError(`Vui lòng nhập ${label.toLowerCase()}.`);
    if (form[key].trim().length > LIMITS[key]) throw new ApiError(`${label} tối đa ${LIMITS[key].toLocaleString('vi-VN')} ký tự.`);
    body[key] = form[key].trim();
  }
  if (!body.diagnosis && !body.preliminaryDiagnosis) throw new ApiError('Nhập chẩn đoán sơ bộ hoặc kết luận chẩn đoán.');
  if (previous) {
    if (!Number.isSafeInteger(previous.version) || previous.version < 0) fail();
    if (body.clinicalNotes === previous.clinicalNotes && body.diagnosis === previous.diagnosis && body.preliminaryDiagnosis === (previous.preliminaryDiagnosis || ''))
      throw new ApiError('Nội dung khám chưa có thay đổi để lưu.');
    if (typeof form.correctionReason !== 'string' || !form.correctionReason.trim())
      throw new ApiError('Vui lòng nhập lý do chỉnh sửa thông tin khám.');
    if (form.correctionReason.trim().length > LIMITS.correctionReason)
      throw new ApiError('Lý do chỉnh sửa tối đa 1.000 ký tự.');
    body.correctionReason = form.correctionReason.trim();
  }
  return body;
}
export async function saveClinicalRecord(rawVisitId, previous, form) {
  const visitId = typeof rawVisitId === 'string' ? rawVisitId.toLowerCase() : rawVisitId;
  if (!validId(visitId)) throw new ApiError('Mã lượt khám không hợp lệ.');
  const body = buildClinicalRecord(previous, form);
  let payload;
  try { payload = await request(`/visits/${visitId}/clinical-record`, { method: 'PUT', body }); }
  catch (error) {
    if (error.status === 0) throw new ApiError('Chưa nhận được xác nhận lưu. Vui lòng xem lại dữ liệu trên máy chủ trước khi gửi lại.');
    throw error;
  }
  const saved = checkRecord(payload.data, visitId);
  if (saved.version !== (previous ? previous.version + 1 : 0)
    || saved.clinicalNotes !== body.clinicalNotes || saved.diagnosis !== body.diagnosis) fail();
  return payload;
}