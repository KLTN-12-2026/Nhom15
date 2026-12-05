const mongoose = require('mongoose');
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const validId = value => typeof value === 'string' && mongoose.isObjectIdOrHexString(value);
const finite = value => typeof value === 'number' && Number.isFinite(value);
const validVersion = value => Number.isSafeInteger(value) && value >= 0;

function onlyKeys(body, allowed) {
  if (!object(body)) return 'Dữ liệu phải là một JSON object.';
  return Object.keys(body).some(key => !allowed.includes(key)) ? 'Có trường không được hỗ trợ.' : null;
}

function normalizeLabTest(body, previous = null) {
  const fields = ['testCode', 'testName', 'resultType', 'unit', 'referenceMin', 'referenceMax', 'referenceNote', 'price', 'isActive'];
  const error = onlyKeys(body, previous ? [...fields, 'expectedVersion'] : fields);
  if (error) return { error };
  if (previous && (!validVersion(body.expectedVersion) || !Object.keys(body).some(key => fields.includes(key))))
    return { error: 'Cần expectedVersion hợp lệ và ít nhất một trường cần cập nhật.' };
  const source = { resultType: 'numeric', unit: '', referenceNote: '', price: 0, isActive: true, ...previous, ...body };
  if (typeof source.testCode !== 'string' || !/^[A-Za-z0-9_-]{1,30}$/.test(source.testCode.trim()))
    return { error: 'testCode gồm 1–30 ký tự chữ, số, gạch ngang hoặc gạch dưới.' };
  if (typeof source.testName !== 'string' || !source.testName.trim() || source.testName.trim().length > 150)
    return { error: 'testName bắt buộc, tối đa 150 ký tự.' };
  if (!['numeric', 'text'].includes(source.resultType)) return { error: 'resultType phải là numeric hoặc text.' };
  if (typeof source.unit !== 'string' || source.unit.trim().length > 50 || (source.resultType === 'numeric' && !source.unit.trim()))
    return { error: 'unit tối đa 50 ký tự và bắt buộc với xét nghiệm dạng số.' };
  if (typeof source.referenceNote !== 'string' || source.referenceNote.length > 1000)
    return { error: 'referenceNote phải là chuỗi, tối đa 1000 ký tự.' };
  if (!Number.isSafeInteger(source.price) || source.price < 0)
    return { error: 'price phải là số nguyên VND không âm và không vượt giới hạn số nguyên an toàn.' };
  if (typeof source.isActive !== 'boolean') return { error: 'isActive phải là true hoặc false.' };
  const data = {
    testCode: source.testCode.trim().toUpperCase(), testName: source.testName.trim(), resultType: source.resultType,
    unit: source.unit.trim(), referenceNote: source.referenceNote.trim(), price: source.price, isActive: source.isActive
  };
  if (source.resultType === 'numeric') {
    // Khi đổi từ chữ sang số, phải gửi khoảng tham chiếu mới.
    const min = own(body, 'referenceMin') ? body.referenceMin : previous?.resultType === 'numeric' ? previous.referenceMin : undefined;
    const max = own(body, 'referenceMax') ? body.referenceMax : previous?.resultType === 'numeric' ? previous.referenceMax : undefined;
    if (!finite(min) || !finite(max) || min > max)
      return { error: 'Xét nghiệm numeric cần referenceMin/referenceMax là số hữu hạn, min không lớn hơn max.' };
    data.referenceMin = min; data.referenceMax = max;
  } else if (own(body, 'referenceMin') || own(body, 'referenceMax')) {
    return { error: 'Xét nghiệm text không nhận referenceMin/referenceMax.' };
  }
  return { data };
}

function parseList(query, extra = []) {
  const error = onlyKeys(query, ['page', 'limit', ...extra]);
  if (error) return { error };
  const positive = (value, fallback) => value === undefined ? fallback : typeof value === 'string' && /^[1-9]\d*$/.test(value) ? Number(value) : NaN;
  const page = positive(query.page, 1), limit = positive(query.limit, 20);
  if (!Number.isSafeInteger(page) || !Number.isSafeInteger(limit) || limit > 100 || !Number.isSafeInteger((page - 1) * limit))
    return { error: 'page là số nguyên dương; limit trong khoảng 1–100.' };
  return { page, limit };
}

function validateResult(body, order) {
  const error = onlyKeys(body, ['expectedVersion', 'recordedByDoctorId', 'value', 'textValue', 'flag', 'note', 'correctionReason']);
  if (error) return { error };
  if (!validVersion(body.expectedVersion)) return { error: 'expectedVersion phải là số nguyên không âm.' };
  if (!validId(body.recordedByDoctorId)) return { error: 'recordedByDoctorId không hợp lệ.' };
  if (body.note !== undefined && (typeof body.note !== 'string' || body.note.length > 2000))
    return { error: 'note phải là chuỗi, tối đa 2000 ký tự.' };
  if (body.correctionReason !== undefined && (typeof body.correctionReason !== 'string' || body.correctionReason.length > 1000))
    return { error: 'correctionReason phải là chuỗi, tối đa 1000 ký tự.' };
  if (order.status === 'completed' && !body.correctionReason?.trim())
    return { error: 'Sửa kết quả đã nhập phải có correctionReason.' };
  const result = { note: (body.note || '').trim(), recordedByDoctorId: body.recordedByDoctorId, recordedAt: new Date() };
  const snapshot = order.testSnapshot;
  if (!snapshot || !['numeric', 'text'].includes(snapshot.resultType))
    return { error: 'Chỉ định không có thông tin kiểu kết quả hợp lệ.' };
  if (snapshot.resultType === 'numeric') {
    if (!finite(snapshot.referenceMin) || !finite(snapshot.referenceMax) || snapshot.referenceMin > snapshot.referenceMax || !snapshot.unit)
      return { error: 'Chỉ định thiếu đơn vị hoặc khoảng tham chiếu hợp lệ; chưa thể đánh giá kết quả.' };
    if (!finite(body.value) || own(body, 'textValue') || own(body, 'flag'))
      return { error: 'Kết quả numeric nhận value là số hữu hạn; flag được BE tự tính.' };
    result.value = body.value;
    result.flag = body.value < snapshot.referenceMin ? 'low' : body.value > snapshot.referenceMax ? 'high' : 'normal';
    result.assessmentSource = 'reference_range';
  } else {
    if (own(body, 'value') || typeof body.textValue !== 'string' || !body.textValue.trim() || body.textValue.trim().length > 2000)
      return { error: 'Kết quả text cần textValue là chuỗi, tối đa 2000 ký tự.' };
    if (!['normal', 'abnormal', 'undetermined'].includes(body.flag))
      return { error: 'Kết quả text cần bác sĩ chọn flag: normal, abnormal hoặc undetermined.' };
    result.textValue = body.textValue.trim(); result.flag = body.flag; result.assessmentSource = 'doctor';
  }
  const isAbnormal = result.flag === 'undetermined' ? null : ['low', 'high', 'abnormal'].includes(result.flag);
  return { result, isAbnormal, correctionReason: (body.correctionReason || '').trim() };
}

function snapshotOf(test) {
  const keys = ['testCode', 'testName', 'resultType', 'unit', 'referenceNote', 'price'];
  if (test.resultType === 'numeric') keys.push('referenceMin', 'referenceMax');
  return Object.fromEntries(keys.map(key => [key, test[key]]));
}

function alertsFor(order) {
  if (order.status !== 'completed' || order.isAbnormal !== true) return [];
  const test = order.testSnapshot, result = order.result;
  return [{
    orderId: String(order._id), visitId: String(order.visitId?._id || order.visitId),
    testCode: test.testCode, testName: test.testName, flag: result.flag,
    message: result.flag === 'low' ? `${test.testName}: thấp hơn khoảng tham chiếu đã cấu hình.`
      : result.flag === 'high' ? `${test.testName}: cao hơn khoảng tham chiếu đã cấu hình.`
        : `${test.testName}: bác sĩ đánh dấu kết quả bất thường.`
  }];
}

function handleError(error, res) {
  if (error.code === 11000) return res.status(409).json({ message: 'Mã xét nghiệm đã tồn tại.' });
  if (['ValidationError', 'CastError', 'StrictModeError'].includes(error.name))
    return res.status(400).json({ message: 'Dữ liệu xét nghiệm không hợp lệ.' });
  console.error('Lab API:', error.name);
  return res.status(500).json({ message: 'Không xử lý được dữ liệu xét nghiệm. Vui lòng thử lại sau.' });
}

module.exports = { onlyKeys, validId, validVersion, normalizeLabTest, parseList, validateResult, snapshotOf, alertsFor, handleError };
