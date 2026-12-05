const mongoose = require('mongoose');
const validId = value => typeof value === 'string' && mongoose.isObjectIdOrHexString(value);
class ClinicalError extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code; }
}
function validateClinical(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'Thông tin gửi lên chưa hợp lệ.' };
  const allowed = ['expectedVersion', 'clinicalNotes', 'diagnosis', 'preliminaryDiagnosis', 'correctionReason'];
  if (Object.keys(body).some(key => !allowed.includes(key))) return { error: 'Thông tin gửi lên có trường không được hỗ trợ.' };
  if (!Object.prototype.hasOwnProperty.call(body, 'expectedVersion') || !(body.expectedVersion === null
    || (Number.isSafeInteger(body.expectedVersion) && body.expectedVersion >= 0)))
    return { error: 'Không xác định được phiên bản dữ liệu. Vui lòng tải lại thông tin lượt khám.' };
  const data = { expectedVersion: body.expectedVersion };
  for (const [key, label, max] of [['clinicalNotes', 'Ghi chú khám lâm sàng', 10000], ['diagnosis', 'Kết luận chẩn đoán', 2000]]) {
    if (typeof body[key] !== 'string' || (!body[key].trim() && key !== 'diagnosis')) return { error: `Vui lòng nhập ${label.toLowerCase()}.` };
    if (body[key].trim().length > max) return { error: `${label} tối đa ${max.toLocaleString('vi-VN')} ký tự.` };
    data[key] = body[key].trim();
  }
  if (body.preliminaryDiagnosis !== undefined && (typeof body.preliminaryDiagnosis !== 'string' || body.preliminaryDiagnosis.trim().length > 2000)) return { error: 'Chẩn đoán sơ bộ tối đa 2.000 ký tự.' };
  data.preliminaryDiagnosis = (body.preliminaryDiagnosis || '').trim();
  if (!data.diagnosis && !data.preliminaryDiagnosis) return { error: 'Nhập chẩn đoán sơ bộ hoặc kết luận chẩn đoán.' };
  if (body.correctionReason !== undefined && (typeof body.correctionReason !== 'string' || body.correctionReason.trim().length > 1000))
    return { error: 'Lý do chỉnh sửa phải là nội dung tối đa 1.000 ký tự.' };
  data.correctionReason = (body.correctionReason || '').trim();
  return { data };
}

exports.validId = validId;
exports.validateClinical = validateClinical;
exports.ClinicalError = ClinicalError;
exports.handleError = (error, res) => {
  if (error instanceof ClinicalError) return res.status(error.status).json({ message: error.message, code: error.code });
  if (error.code === 11000) return res.status(409).json({ message: 'Thông tin khám vừa được tạo hoặc cập nhật. Vui lòng xem bản mới trước khi tiếp tục.', code: 'RECORD_CHANGED' });
  if (['ValidationError', 'CastError', 'StrictModeError'].includes(error.name))
    return res.status(400).json({ message: 'Thông tin khám chưa hợp lệ. Vui lòng kiểm tra lại nội dung đã nhập.', code: 'INVALID_DATA' });
  if (error.code === 20) return res.status(503).json({ message: 'Cấu hình cơ sở dữ liệu chưa hỗ trợ lưu thông tin khám. Vui lòng liên hệ người quản trị.', code: 'TRANSACTIONS_REQUIRED' });
  console.error('Clinical API:', error.name || 'Error');
  return res.status(500).json({ message: 'Chưa lưu hoặc tải được thông tin khám. Vui lòng thử lại sau.', code: 'SERVER_ERROR' });
};
