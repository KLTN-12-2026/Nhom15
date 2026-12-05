const mongoose = require('mongoose');
const Visit = require('../models/Visit');
const Doctor = require('../models/Doctor');
const Patient = require('../models/Patient');

class CareError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const fail = (message, status = 400) => { throw new CareError(status, message); };
const validId = value => typeof value === 'string' && mongoose.isObjectIdOrHexString(value);
const id = (value, label = 'Mã thông tin') => validId(value) ? value.toLowerCase() : fail(`${label} không hợp lệ.`);
const keys = (body, allowed) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) fail('Thông tin gửi lên chưa hợp lệ.');
  if (Object.keys(body).some(key => !allowed.includes(key))) fail('Thông tin gửi lên có trường không được hỗ trợ.');
};
const text = (value, label, max = 2000, required = false) => {
  if (value === undefined && !required) return '';
  if (typeof value !== 'string') fail(`${label} phải là nội dung văn bản.`);
  const result = value.trim();
  if (required && !result) fail(`Vui lòng nhập ${label.toLowerCase()}.`);
  if (result.length > max) fail(`${label} tối đa ${max.toLocaleString('vi-VN')} ký tự.`);
  return result;
};
const integer = (value, label, min = 0, max = 1000000000) => {
  if (!Number.isSafeInteger(value) || value < min || value > max) fail(`${label} phải là số nguyên từ ${min} đến ${max}.`);
  return value;
};
const choice = (value, allowed, label) => allowed.includes(value) ? value : fail(`${label} chưa hợp lệ.`);
const bool = (value, label) => typeof value === 'boolean' ? value : fail(`${label} chưa hợp lệ.`);
const version = (value, allowNew = false) => {
  if (allowNew && value === null) return null;
  if (!Number.isSafeInteger(value) || value < 0) fail('Không xác định được phiên bản dữ liệu. Vui lòng xem bản mới.');
  return value;
};
const matchVersion = (record, expected) => {
  if ((record ? record.version : null) !== expected) fail('Thông tin vừa được cập nhật. Vui lòng xem bản mới trước khi tiếp tục.', 409);
};
const samePatient = (record, visit) => {
  const patient = visit.patientId?._id || visit.patientId;
  if (record && String(record.patientId?._id || record.patientId) !== String(patient)) fail('Liên kết bệnh nhân của lượt khám đã thay đổi. Vui lòng kiểm tra lại hồ sơ.', 409);
};
const sameAssignment = (record, visit) => {
  samePatient(record, visit);
  if (record && String(record.doctorId?._id || record.doctorId) !== String(visit.doctorId?._id || visit.doctorId)) fail('Bác sĩ phụ trách của hồ sơ đã thay đổi. Vui lòng kiểm tra lại lượt khám.', 409);
};
const dateOnly = (value, label = 'Ngày') => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) fail(`${label} cần có dạng năm-tháng-ngày.`);
  const d = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== value) fail(`${label} không tồn tại.`);
  return value;
};
const todayVN = (now = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  return ['year', 'month', 'day'].map(type => parts.find(p => p.type === type).value).join('-');
};
const instant = (value, label) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value) || !Number.isFinite(Date.parse(value))) fail(`${label} chưa hợp lệ.`);
  return new Date(value);
};
const strings = (value, label, maxItems = 50) => {
  if (!Array.isArray(value) || value.length > maxItems) fail(`${label} phải là danh sách tối đa ${maxItems} mục.`);
  return [...new Set(value.map(item => text(item, label, 200, true)))];
};
const page = (query, filters = []) => {
  const allowed = ['page', 'limit', ...filters];
  if (Object.keys(query).some(key => !allowed.includes(key))) fail('Bộ lọc chưa được hỗ trợ.');
  for (const v of Object.values(query)) if (typeof v !== 'string') fail('Giá trị bộ lọc chưa hợp lệ.');
  const p = Number(query.page || 1), limit = Number(query.limit || 20);
  if (!Number.isSafeInteger(p) || p < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) fail('Thông tin phân trang chưa hợp lệ.');
  return { page: p, limit };
};
const list = async (Model, filter, paging, populate, sort = { createdAt: -1, _id: -1 }) => {
  let query = Model.find(filter).sort(sort).skip((paging.page - 1) * paging.limit).limit(paging.limit);
  if (populate) query = populate(query);
  const [data, total] = await Promise.all([query.lean(), Model.countDocuments(filter)]);
  return { data, pagination: { ...paging, total, totalPages: Math.ceil(total / paging.limit) } };
};
const tx = async (models, work) => {
  await Promise.all(models.map(model => model.init()));
  return mongoose.connection.transaction(work, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' }, maxCommitTimeMS: 10000 });
};
const lockVisit = async (visitId, session, statuses = ['in_progress'], requireDoctor = true) => {
  const visit = await Visit.findOneAndUpdate({ _id: visitId, status: { $in: statuses } }, { $inc: { __v: 1 } }, { session, returnDocument: 'after' }).lean();
  if (!visit) {
    const exists = await Visit.exists({ _id: visitId }).session(session);
    fail(exists ? 'Trạng thái lượt khám không cho phép thao tác này. Vui lòng xem lại lượt khám.' : 'Không tìm thấy lượt khám.', exists ? 409 : 404);
  }
  await require('./clinicalAccess').assertVisit(require('./clinicalAccess').context.getStore(), visit, session);
  const doctor = requireDoctor && visit.doctorId ? await Doctor.findById(visit.doctorId).session(session).lean() : null;
  if (requireDoctor && (!doctor || !doctor.isActive)) fail('Lượt khám cần có bác sĩ phụ trách đang hoạt động.', 409);
  if (!await Patient.exists({ _id: visit.patientId }).session(session)) fail('Không tìm thấy hồ sơ bệnh nhân của lượt khám.', 409);
  return visit;
};
const people = query => query.populate('patientId', 'patientCode fullName gender dateOfBirth address phone').populate('doctorId', 'doctorCode fullName specialty isActive');
const recordChange = (previous, reason) => ({ at: new Date(), reason, previous });
const response = (res, data, message, status = 200) => res.status(status).json({ data, ...(message ? { message } : {}) });
const handleError = (error, res) => {
  if (error instanceof CareError) return res.status(error.status).json({ message: error.message });
  if (error.code === 11000) return res.status(409).json({ message: 'Mã hoặc thông tin này đã tồn tại. Vui lòng xem lại dữ liệu.' });
  if (['ValidationError', 'CastError', 'StrictModeError'].includes(error.name)) return res.status(400).json({ message: 'Dữ liệu chưa hợp lệ. Vui lòng kiểm tra lại nội dung.' });
  if (error.code === 20) return res.status(503).json({ message: 'Cơ sở dữ liệu chưa hỗ trợ giao dịch cần thiết. Vui lòng liên hệ quản trị viên.' });
  console.error('Care API:', error.name || 'Error');
  return res.status(500).json({ message: 'Chưa thực hiện được thao tác. Vui lòng thử lại sau.' });
};
const action = work => async (req, res) => { try { return await work(req, res); } catch (error) { return handleError(error, res); } };
module.exports = { mongoose, Visit, Doctor, Patient, CareError, fail, validId, id, keys, text, integer, choice, bool, version, matchVersion, samePatient, sameAssignment, dateOnly, todayVN, instant, strings, page, list, tx, lockVisit, people, recordChange, response, handleError, action };
