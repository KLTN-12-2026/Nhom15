const { AsyncLocalStorage } = require('node:async_hooks');
const context = new AsyncLocalStorage();
exports.context = context;
const restrictedDoctor = user => ['Doctor', 'HeadDoctor'].includes(user?.role);
const restrictedNurse = user => ['Nurse', 'HeadNurse'].includes(user?.role);
exports.visitFilter = async (user, filter = {}, session) => {
  let scope;
  if (restrictedDoctor(user)) {
    let q = require('../models/Doctor').findOne({ userId: user._id }).select('_id'); if (session) q = q.session(session);
    const doctor = await q.lean(); scope = { doctorId: { $in: doctor ? [doctor._id] : [] } };
  } else if (restrictedNurse(user)) scope = { nurseUserId: user._id };
  return scope ? { $and: [filter, scope] } : filter;
};
exports.orderFilter = async (user, filter = {}) => {
  if (!restrictedDoctor(user) && !restrictedNurse(user)) return filter;
  const scope = await exports.visitFilter(user); const visits = await require('../models/Visit').find(scope).select('_id').limit(50001).lean();
  if (visits.length > 50000) require('./care').fail('Có quá nhiều lượt khám trong phạm vi truy cập. Liên hệ quản trị viên.', 422);
  return { $and: [filter, { visitId: { $in: visits.map(v => v._id) } }] };
};
exports.assertVisit = async (user, visitOrId, session) => {
  if (!restrictedDoctor(user) && !restrictedNurse(user)) return;
  const id = typeof visitOrId === 'object' ? visitOrId._id : visitOrId;
  const filter = await exports.visitFilter(user, { _id: id }, session);
  let q = require('../models/Visit').exists(filter); if (session) q = q.session(session);
  if (!await q) require('./care').fail('Lượt khám chưa được phân công cho tài khoản của bạn.', 403);
};
exports.assertPatient = async (user, patientId) => {
  if (user?.role === 'Admin') return;
  if (!restrictedDoctor(user)) require('./care').fail('Chỉ bác sĩ phụ trách được tra cứu phần chuyên môn của hồ sơ.', 403);
  const filter = await exports.visitFilter(user, { patientId });
  if (!await require('../models/Visit').exists(filter)) require('./care').fail('Hồ sơ chưa nằm trong các lượt khám được phân công cho bạn.', 403);
};
