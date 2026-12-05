const crypto = require('node:crypto');
const { ActivityLog } = require('../models/Operations');
module.exports = async (req, res, next) => {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !/\/export|\/receipt/.test(req.path)) return next();
  try {
    // Không lưu body, mật khẩu, OTP, token hay nội dung hồ sơ trong nhật ký.
    const row = await ActivityLog.create({ requestId: crypto.randomUUID(), method: req.method, path: req.path.slice(0, 300) });
    const json = res.json.bind(res); let completed = false;
    res.json = payload => {
      if (completed) return res; completed = true;
      const status = res.statusCode;
      ActivityLog.findByIdAndUpdate(row._id, { $set: { actorId: req.user?._id, actorRole: req.user?.role, httpStatus: status,
        outcome: status < 400 ? 'success' : status < 500 ? 'rejected' : 'failed', finishedAt: new Date() } }).then(() => json(payload)).catch(() => {
        // Bản pending đã bền vững trước thao tác; giữ để quản trị viên kiểm tra nếu ghi kết quả bị gián đoạn.
        console.error('Nhật ký chưa ghi xong:', row.requestId); json(payload);
      });
      return res;
    };
    res.on('finish', () => { if (!completed) ActivityLog.findByIdAndUpdate(row._id, { $set: { actorId: req.user?._id, actorRole: req.user?.role, httpStatus: res.statusCode, outcome: res.statusCode < 400 ? 'success' : 'failed', finishedAt: new Date() } }).catch(() => console.error('Nhật ký chưa ghi xong:', row.requestId)); });
    next();
  } catch (_) { res.status(503).json({ message: 'Chưa ghi được nhật ký thao tác. Vui lòng thử lại sau.' }); }
};
