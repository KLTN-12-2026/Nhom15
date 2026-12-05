const auth = require('../controllers/authController');
const STAFF = ['Doctor', 'HeadDoctor', 'Nurse', 'HeadNurse', 'LaboratoryTechnician', 'Pharmacist', 'Cashier', 'SupportAgent', 'Admin'];
async function session(req, res, next) {
  try {
    const user = await auth.resolveSession(req);
    if (!user) return res.status(401).json({ message: 'Phiên đăng nhập đã hết hạn hoặc tài khoản bị khóa. Vui lòng đăng nhập lại.' });
    req.user = user;
    require('../utils/clinicalAccess').context.run(user, next);
  } catch (error) { next(error); }
}
const allow = (...roles) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ message: 'Vui lòng đăng nhập.' });
  if (req.user.isFirstLogin) return res.status(403).json({ message: 'Vui lòng đổi mật khẩu lần đầu trước khi sử dụng chức năng này.', code: 'CHANGE_PASSWORD_REQUIRED' });
  if (req.user.role !== 'Admin' && !roles.includes(req.user.role)) return res.status(403).json({ message: 'Tài khoản của bạn không có quyền thực hiện chức năng này.' });
  next();
};
module.exports = { session, allow, STAFF, staff: allow(...STAFF) };
