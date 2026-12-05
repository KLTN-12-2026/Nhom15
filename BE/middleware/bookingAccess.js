const auth = require('../controllers/authController');
const C = require('../utils/care');
const Booking = require('../models/Booking');
const { allow } = require('./session');
exports.access = async (req, res, next) => {
 try {
  const header = req.headers.authorization;
  const user = await auth.resolveSession(req);
  if (header && header !== 'Bearer null' && !user) C.fail('Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.', 401);
  req.user = user;
  const creating = req.method === 'POST' && req.path === '/';
  if (creating) {
    const body = req.body || {};
    const profileId = body.patientProfileId || body.profile?.patientProfileId || body.profile?._id;
    if (user?.role === 'User') {
      if (profileId && profileId !== 'GUEST_PROFILE' && !await C.Patient.exists({ _id: C.id(profileId), userId: user._id, deleted: { $ne: true } })) C.fail('Không tìm thấy hồ sơ thuộc tài khoản của bạn.', 404);
      body.userId = String(user._id);
    } else if (user) { return allow('Doctor','HeadDoctor','Nurse','HeadNurse','SupportAgent')(req,res,next); } else if (!user) {
      if (profileId && profileId !== 'GUEST_PROFILE') C.fail('Vui lòng đăng nhập để sử dụng hồ sơ đã lưu.', 401);
      delete body.userId;
    }
    return next();
  }
  if (!user) C.fail('Vui lòng đăng nhập để xem hoặc thay đổi phiếu khám.', 401);
  if (user.role !== 'User') return allow('Doctor', 'HeadDoctor', 'Nurse', 'HeadNurse', 'SupportAgent')(req, res, next);
  if (req.path === '/by-profile') {
    const profileId = C.id(req.query.patientProfileId, 'Mã hồ sơ');
    if (!await C.Patient.exists({ _id: profileId, userId: user._id })) C.fail('Không tìm thấy hồ sơ thuộc tài khoản của bạn.', 404);
    return next();
  }
  const match = req.path.match(/^\/([a-f0-9]{24})(?:\/(reschedule|request-cancel))?$/i);
  if (!match || (req.method !== 'GET' && !match[2] && req.method !== 'PUT')) C.fail('Bạn không có quyền thực hiện thao tác này.', 403);
  const booking = await Booking.findById(match[1]).lean();
  if (!booking || !booking.userId || String(booking.userId) !== String(user._id)) C.fail('Không tìm thấy phiếu khám thuộc tài khoản của bạn.', 404);
  next();
 } catch (error) {
   if (error.status) return res.status(error.status).json({ message: error.message });
   next(error);
 }
};
