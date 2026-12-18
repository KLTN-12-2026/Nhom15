const crypto = require("crypto");
const User = require("../models/User");
const Doctor = require("../models/Doctor");
const mongoose = require("mongoose");
const verificationDelivery = require("../services/verificationDelivery");

const JWT_SECRET = process.env.JWT_SECRET;
if (typeof JWT_SECRET !== 'string' || JWT_SECRET.length < 32) throw new Error('Cần thêm JWT_SECRET ngẫu nhiên, ít nhất 32 ký tự, vào BE/.env. Xem README_DANG_NHAP_VIEN_PHI.md.');

const VALID_ROLES = [
  "User",
  "Doctor",
  "HeadDoctor",
  "Nurse",
  "HeadNurse",
  "LaboratoryTechnician",
  "Cashier",
  "Pharmacist",
  "SupportAgent",
  "Admin",
];

const hashPassword = (password) => {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
};

const verifyPassword = (password, storedPassword) => {
  if (typeof password !== "string" || typeof storedPassword !== "string" || !/^[a-f0-9]{32}:[a-f0-9]{128}$/i.test(storedPassword)) return false;
  const [salt, key] = storedPassword.split(":");
  const hashBuffer = crypto.scryptSync(password, salt, 64);
  const keyBuffer = Buffer.from(key, "hex");
  return crypto.timingSafeEqual(hashBuffer, keyBuffer);
};

const signToken = (payload) => {
  const header = Buffer.from(
    JSON.stringify({ alg: "HS256", typ: "JWT" })
  ).toString("base64url");
  const body = Buffer.from(
    JSON.stringify({
      ...payload,
      exp: Math.floor(Date.now() / 1000) + 7 * 86400,
    })
  ).toString("base64url");
  const signature = crypto
    .createHmac("sha256", JWT_SECRET)
    .update(`${header}.${body}`)
    .digest("base64url");
  return `${header}.${body}.${signature}`;
};

const verifyToken = token => {
  try {
    if (typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, body, signature] = parts;
    const metadata = JSON.parse(Buffer.from(header, 'base64url').toString());
    if (metadata.alg !== 'HS256') return null;
    const expected = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest();
    const provided = Buffer.from(signature, 'base64url');
    if (provided.length !== expected.length || !crypto.timingSafeEqual(expected, provided)) return null;
    const decoded = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (!mongoose.isObjectIdOrHexString(decoded.id) || !Number.isFinite(decoded.exp) || decoded.exp <= Math.floor(Date.now() / 1000)) return null;
    return decoded;
  } catch (_) { return null; }
};

const extractToken = (req) => {
  const authHeader = req.headers.authorization || "";
  return authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
};

const OTP_TTL_MS = 5 * 60 * 1000; // 5 phút
const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 giây
const OTP_MAX_ATTEMPTS = 5;
const loginOtpChallenges = new Map();

const hashOtp = (otp) =>
  crypto.createHash("sha256").update(`${JWT_SECRET}:${otp}`).digest();

const maskPhone = (phone) => {
  if (!phone || phone.length < 7) return phone || "";
  return `${phone.slice(0, 2)}******${phone.slice(-2)}`;
};

const cleanupExpiredOtpChallenges = () => {
  const now = Date.now();
  for (const [id, entry] of loginOtpChallenges.entries()) {
    if (entry.expiresAt <= now) loginOtpChallenges.delete(id);
  }
};

const deliverLoginOtp = async (phoneNumber, otp) => {
  if (verificationDelivery.available().sms) {
    await verificationDelivery.send({
      phone: phoneNumber,
      code: otp,
      purpose: "login",
    });
    return "sms";
  }
  console.log(`[LOGIN_OTP] SĐT ${phoneNumber} | Mã OTP: ${otp} (hiệu lực 5 phút)`);
  return "console";
};

// Đăng ký tài khoản có bước xác minh trước khi tạo User.
exports.register = (...args) => require('./accountSecurityController').signupRequest(...args);

// 2. Đăng nhập bước 1: kiểm tra SĐT + mật khẩu rồi gửi OTP (chặn nếu tài khoản bị khóa)
exports.loginWithPassword = async (req, res) => {
  try {
    cleanupExpiredOtpChallenges();
    const { emailOrPhoneNumber, phoneNumber, password } = req.body;
    const rawIdentifier = emailOrPhoneNumber || phoneNumber || "";
    const identifier = typeof rawIdentifier === "string" ? rawIdentifier.trim() : "";

    if (!identifier || typeof password !== "string" || !password || password.length > 128) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập số điện thoại và mật khẩu",
      });
    }

    const user = await User.findOne({
      $or: [{ phoneNumber: identifier }, { email: identifier.toLowerCase() }],
    });

    if (!user || !verifyPassword(password, user.password)) {
      return res.status(401).json({
        success: false,
        message: "Số điện thoại hoặc mật khẩu không chính xác",
      });
    }

    if (user.isLocked) {
      return res.status(403).json({
        success: false,
        message: "Tài khoản của bạn đã bị khóa. Vui lòng liên hệ Quản trị viên!",
      });
    }

    if (!user.phoneNumber || !/^0\d{9}$/.test(user.phoneNumber)) {
      return res.status(400).json({
        success: false,
        message: "Tài khoản chưa có số điện thoại hợp lệ để nhận mã OTP.",
      });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    const challengeId = crypto.randomBytes(24).toString("hex");
    const now = Date.now();

    loginOtpChallenges.set(challengeId, {
      userId: String(user._id),
      phoneNumber: user.phoneNumber,
      otpHash: hashOtp(otp),
      expiresAt: now + OTP_TTL_MS,
      resendAvailableAt: now + OTP_RESEND_COOLDOWN_MS,
      attempts: 0,
    });

    let deliveryChannel = "console";
    try {
      deliveryChannel = await deliverLoginOtp(user.phoneNumber, otp);
    } catch (deliveryError) {
      loginOtpChallenges.delete(challengeId);
      return res.status(503).json({
        success: false,
        message: "Không gửi được mã OTP SMS. Vui lòng thử lại sau.",
      });
    }

    return res.status(200).json({
      success: true,
      requiresOtp: true,
      message:
        deliveryChannel === "sms"
          ? `Đã gửi mã OTP đến số ${maskPhone(user.phoneNumber)}.`
          : `Đã tạo mã OTP cho số ${maskPhone(user.phoneNumber)} (xem mã tại Terminal BE).`,
      challengeId,
      maskedPhone: maskPhone(user.phoneNumber),
      expiresIn: Math.floor(OTP_TTL_MS / 1000),
      deliveryChannel,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Đăng nhập thất bại",
      error: error.message,
    });
  }
};

// 2b. Đăng nhập bước 2: xác thực mã OTP rồi mới cấp token
exports.verifyLoginOtp = async (req, res) => {
  try {
    cleanupExpiredOtpChallenges();
    const { challengeId, otp } = req.body || {};
    const code = typeof otp === "string" ? otp.trim() : "";

    if (typeof challengeId !== "string" || !challengeId || !/^\d{6}$/.test(code)) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập đúng mã OTP gồm 6 chữ số.",
      });
    }

    const challenge = loginOtpChallenges.get(challengeId);
    if (!challenge || challenge.expiresAt <= Date.now()) {
      loginOtpChallenges.delete(challengeId);
      return res.status(401).json({
        success: false,
        message: "Mã OTP đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.",
      });
    }

    if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
      loginOtpChallenges.delete(challengeId);
      return res.status(429).json({
        success: false,
        message: "Bạn đã nhập sai OTP quá nhiều lần. Vui lòng đăng nhập lại.",
      });
    }

    const expectedHash = challenge.otpHash;
    const providedHash = hashOtp(code);
    if (
      providedHash.length !== expectedHash.length ||
      !crypto.timingSafeEqual(providedHash, expectedHash)
    ) {
      challenge.attempts += 1;
      const remaining = OTP_MAX_ATTEMPTS - challenge.attempts;
      if (remaining <= 0) loginOtpChallenges.delete(challengeId);
      return res.status(401).json({
        success: false,
        message:
          remaining > 0
            ? `Mã OTP không chính xác. Còn ${remaining} lần thử.`
            : "Bạn đã nhập sai OTP quá nhiều lần. Vui lòng đăng nhập lại.",
      });
    }

    const user = await User.findById(challenge.userId);
    loginOtpChallenges.delete(challengeId);

    if (!user || user.isLocked) {
      return res.status(403).json({
        success: false,
        message: "Tài khoản không tồn tại hoặc đã bị khóa.",
      });
    }

    await User.findByIdAndUpdate(user._id, { $set: { lastLoginAt: new Date() } });
    req.user = user;
    const token = signToken({ id: user._id, role: user.role, ver: user.tokenVersion || 0 });

    return res.status(200).json({
      success: true,
      message: "Đăng nhập thành công",
      data: token,
      isFirstLogin: user.isFirstLogin,
      user: {
        id: user._id,
        fullName: user.fullName,
        phoneNumber: user.phoneNumber,
        role: user.role,
        nurseType: user.nurseType,
        isFirstLogin: user.isFirstLogin,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Xác thực OTP thất bại",
      error: error.message,
    });
  }
};

// 2c. Gửi lại mã OTP (chờ tối thiểu 60 giây giữa 2 lần)
exports.resendLoginOtp = async (req, res) => {
  try {
    cleanupExpiredOtpChallenges();
    const { challengeId } = req.body || {};
    const challenge = typeof challengeId === "string" ? loginOtpChallenges.get(challengeId) : null;

    if (!challenge || challenge.expiresAt <= Date.now()) {
      loginOtpChallenges.delete(challengeId);
      return res.status(401).json({
        success: false,
        message: "Phiên xác thực OTP đã hết hạn. Vui lòng đăng nhập lại.",
      });
    }

    const waitMs = challenge.resendAvailableAt - Date.now();
    if (waitMs > 0) {
      return res.status(429).json({
        success: false,
        message: `Vui lòng chờ ${Math.ceil(waitMs / 1000)} giây trước khi gửi lại mã OTP.`,
      });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    const now = Date.now();
    challenge.otpHash = hashOtp(otp);
    challenge.expiresAt = now + OTP_TTL_MS;
    challenge.resendAvailableAt = now + OTP_RESEND_COOLDOWN_MS;
    challenge.attempts = 0;

    const deliveryChannel = await deliverLoginOtp(challenge.phoneNumber, otp);
    return res.status(200).json({
      success: true,
      message:
        deliveryChannel === "sms"
          ? `Đã gửi lại mã OTP đến số ${maskPhone(challenge.phoneNumber)}.`
          : `Đã tạo lại mã OTP cho số ${maskPhone(challenge.phoneNumber)} (xem tại Terminal BE).`,
      expiresIn: Math.floor(OTP_TTL_MS / 1000),
      deliveryChannel,
    });
  } catch (error) {
    return res.status(503).json({
      success: false,
      message: "Không gửi lại được mã OTP. Vui lòng thử lại sau.",
    });
  }
};

// 3. Đổi mật khẩu lần đầu
exports.changeFirstPassword = async (req, res) => {
  try {
    const token = extractToken(req);
    const decoded = token ? verifyToken(token) : null;

    if (!decoded) {
      return res
        .status(401)
        .json({ success: false, message: "Phiên đăng nhập không hợp lệ" });
    }

    const { newPassword } = req.body;
    if (typeof newPassword !== "string" || newPassword.trim().length < 6 || newPassword.length > 128) {
      return res.status(400).json({
        success: false,
        message: "Mật khẩu mới phải có ít nhất 6 ký tự",
      });
    }

    const user = await User.findOne({ _id: decoded.id, isLocked: false });
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy tài khoản" });
    }

    if ((decoded.ver || 0) !== (user.tokenVersion || 0)) return res.status(401).json({message:"Phiên đăng nhập đã kết thúc. Vui lòng đăng nhập lại."});
    req.user = user;
    user.password = hashPassword(newPassword.trim());
    if (!user.isFirstLogin) return res.status(409).json({ message: "Mật khẩu lần đầu đã được đổi. Dùng chức năng Đổi mật khẩu trong tài khoản." });
    user.isFirstLogin = false;
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Đổi mật khẩu thành công!",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Lỗi đổi mật khẩu",
      error: error.message,
    });
  }
};

// 4. Kiểm tra token & thông tin user
exports.checkToken = async (req, res) => {
  try {
    const token = extractToken(req);
    const decoded = token ? verifyToken(token) : null;

    if (!decoded) {
      return res
        .status(401)
        .json({ success: false, message: "Token không hợp lệ hoặc đã hết hạn" });
    }

    const user = await User.findById(decoded.id).select("-password");
    if (user && (decoded.ver || 0) !== (user.tokenVersion || 0)) return res.status(401).json({ message: "Phiên đăng nhập đã kết thúc. Vui lòng đăng nhập lại." });
    if (!user || user.isLocked) {
      return res
        .status(403)
        .json({ success: false, message: "Tài khoản không tồn tại hoặc đã bị khóa" });
    }

    return res.status(200).json({
      success: true,
      data: {
        id: user._id,
        role: user.role,
        fullName: user.fullName,
        nurseType: user.nurseType,
        isFirstLogin: user.isFirstLogin,
        avatar: user.avatar || null,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.checkInfo = async (req, res) => {
  try {
    const token = extractToken(req);
    const decoded = token ? verifyToken(token) : null;
    if (!decoded) {
      return res.status(401).json({ success: false, message: "Chưa đăng nhập" });
    }

    const user = await User.findById(decoded.id).select("-password");
    if (!user || user.isLocked) {
      return res.status(401).json({ success: false, message: "Phiên đăng nhập không còn hợp lệ" });
    }

    return res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 5. QUẢN LÝ TÀI KHOẢN (Lấy danh sách, Khóa/Mở khóa, Đổi MK, Phân quyền)

// Lấy danh sách tài khoản (hỗ trợ tìm theo tên/SĐT và lọc theo role hoặc trạng thái khóa)
exports.getAllAccounts = async (req, res) => {
  try {
    const { search, role, isLocked } = req.query;
    const filter = {};

    if (search && search.trim()) {
      const keyword = search.trim();
      filter.$or = [
        { fullName: { $regex: keyword, $options: "i" } },
        { phoneNumber: { $regex: keyword, $options: "i" } },
      ];
    }

    if (role && role !== "ALL") {
      filter.role = role;
    }

    if (isLocked === "true" || isLocked === "false") {
      filter.isLocked = isLocked === "true";
    }

    const users = await User.find(filter).select("-password").sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      data: users,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Khóa hoặc mở khóa tài khoản
exports.toggleLockAccount = async (req, res) => {
  try {
    const { userId } = req.params;
    if (!mongoose.isObjectIdOrHexString(userId)) return res.status(400).json({ message: 'Mã tài khoản không hợp lệ.' });
    const user = await User.findById(userId);

    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy tài khoản" });
    }

    if (String(user._id) === String(req.user._id) && req.body.isLocked !== false) return res.status(409).json({ message: 'Không thể tự khóa tài khoản đang sử dụng.' });
    // Đảo trạng thái khóa (hoặc nhận giá trị isLocked cụ thể từ body nếu truyền lên)
    user.isLocked =
      typeof req.body.isLocked === "boolean" ? req.body.isLocked : !user.isLocked;
    await user.save();

    return res.status(200).json({
      success: true,
      message: user.isLocked
        ? `Đã khóa tài khoản ${user.fullName} (${user.phoneNumber})`
        : `Đã mở khóa tài khoản ${user.fullName} (${user.phoneNumber})`,
      data: {
        id: user._id,
        fullName: user.fullName,
        phoneNumber: user.phoneNumber,
        isLocked: user.isLocked,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Thay đổi / Cấp lại mật khẩu cho tài khoản
exports.adminChangePassword = async (req, res) => {
  try {
    const { userId } = req.params;
    if (!mongoose.isObjectIdOrHexString(userId)) return res.status(400).json({ message: 'Mã tài khoản không hợp lệ.' });
    const { newPassword, requireFirstLoginChange = true } = req.body;

    const passwordToSet = typeof newPassword === "string" ? newPassword.trim() : "";
    if (passwordToSet.length < 8 || passwordToSet.length > 128 || !/[A-Za-z]/.test(passwordToSet) || !/\d/.test(passwordToSet)) {
      return res.status(400).json({
        success: false,
        message: "Mật khẩu mới cần 8–128 ký tự, gồm chữ và số",
      });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy tài khoản" });
    }

    user.password = hashPassword(passwordToSet);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.isFirstLogin = Boolean(requireFirstLoginChange);
    await user.save();

    return res.status(200).json({
      success: true,
      message: `Đã cập nhật mật khẩu mới cho tài khoản ${user.phoneNumber}`,
      data: {
        id: user._id,
        phoneNumber: user.phoneNumber,
        isFirstLogin: user.isFirstLogin,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Không đưa thông tin kết nối, token, mật khẩu hoặc giá trị bị trùng ra thông báo.
function roleUpdateError(error, res) {
  if (error instanceof require('../utils/care').CareError) {
    return res.status(error.status).json({ message: error.message, code: 'ROLE_UPDATE_REJECTED' });
  }
  const reference = crypto.randomBytes(6).toString('hex').toUpperCase();
  const redact = value => String(value || '')
    .replace(/mongodb(?:\+srv)?:\/\/[^\s"']+/gi, '[MONGODB_URI]')
    .replace(/Bearer\s+[^\s"']+/gi, 'Bearer [TOKEN]')
    .replace(/(password|token|secret)(["']?\s*[:=]\s*["']?)[^\s,;}"']+/gi, '$1$2[REDACTED]')
    .slice(0, 800);
  const fields = Object.keys(error.errors || {});
  // Chỉ ghi tên trường và loại lỗi; không ghi error object/doc chứa tài khoản.
  console.error('[PHAN_QUYEN]', JSON.stringify({
    reference, name: error.name, code: error.code, codeName: error.codeName,
    fields, indexes: Object.keys(error.keyPattern || {}),
    detail: error.name === 'ValidationError' ? 'Schema validation failed' : error.code === 11000 ? 'Duplicate index key' : redact(error.message)
  }));
  let status = 500, code = 'ROLE_UPDATE_FAILED';
  let message = 'Không thể lưu quyền. Cần xem chi tiết lỗi ở terminal BE.';
  if (error.name === 'ValidationError' || error.name === 'CastError') {
    status = 400; code = 'ROLE_PROFILE_INVALID';
    const labels = { fullName: 'họ tên', phoneNumber: 'số điện thoại tài khoản', phone: 'số điện thoại bác sĩ', email: 'email', specialty: 'chuyên khoa', doctorCode: 'mã bác sĩ', userId: 'liên kết tài khoản', role: 'vai trò', nurseType: 'loại điều dưỡng' };
    const readable = fields.map(field => labels[field] || 'thông tin hồ sơ');
    message = `Dữ liệu tài khoản hoặc bác sĩ không hợp lệ${readable.length ? ': ' + [...new Set(readable)].join(', ') : ''}. Hãy kiểm tra và bổ sung hồ sơ.`;
  } else if (error.code === 11000) {
    status = 409; code = 'ROLE_PROFILE_DUPLICATE';
    const index = Object.keys(error.keyPattern || {});
    message = index.includes('userId') ? 'Tài khoản này đã được liên kết với hồ sơ bác sĩ. Hãy tải lại và chọn hồ sơ đã liên kết.'
      : index.includes('doctorCode') ? 'Mã bác sĩ bị trùng. Hãy tải lại danh sách và thử lại.'
      : index.includes('email') ? 'Email bị trùng theo chỉ mục MongoDB hiện có. Cần kiểm tra dữ liệu và chỉ mục trước khi lưu quyền.'
      : 'Thông tin bị trùng theo chỉ mục MongoDB hiện có. Cần kiểm tra dữ liệu và chỉ mục trước khi lưu quyền.';
  } else if (error.name === 'VersionError' || error.name === 'DocumentNotFoundError') {
    status = 409; code = 'ROLE_PROFILE_CHANGED';
    message = 'Tài khoản hoặc hồ sơ bác sĩ vừa thay đổi hoặc không còn tồn tại. Hãy tải lại danh sách rồi thử lại.';
  } else if (error.code === 13 || error.codeName === 'Unauthorized') {
    status = 503; code = 'ROLE_DATABASE_PERMISSION';
    message = 'Tài khoản kết nối MongoDB chưa có đủ quyền ghi dữ liệu hoặc tạo chỉ mục. Cần kiểm tra quyền truy cập database.';
  } else if ([20, 263].includes(error.code)) {
    status = 503; code = 'ROLE_TRANSACTION_UNSUPPORTED';
    message = 'Kết nối MongoDB hiện tại không hỗ trợ giao dịch cần thiết. Hãy kiểm tra cấu hình replica set hoặc cluster đang kết nối.';
  } else if ([85, 86].includes(error.code)) {
    status = 409; code = 'ROLE_INDEX_CONFLICT';
    message = 'Chỉ mục MongoDB hiện có không khớp với cấu hình hồ sơ. Cần kiểm tra chỉ mục trước khi lưu quyền.';
  } else if (error.hasErrorLabel?.('UnknownTransactionCommitResult')) {
    status = 503; code = 'ROLE_COMMIT_UNCONFIRMED';
    message = 'Chưa xác nhận được kết quả lưu quyền. Hãy tải lại tài khoản và kiểm tra vai trò, hồ sơ đã liên kết trước khi thao tác lại.';
  } else if (['MongoNetworkError', 'MongoServerSelectionError', 'MongooseServerSelectionError'].includes(error.name)) {
    status = 503; code = 'ROLE_DATABASE_UNAVAILABLE';
    message = 'Chưa kết nối được MongoDB để lưu quyền. Hãy kiểm tra kết nối của BE.';
  }
  return res.status(status).json({ message: `${message} Mã kiểm tra: ${reference}.`, code, reference });
}

// Phân quyền và liên kết hồ sơ bác sĩ trong cùng giao dịch.
exports.updateUserRole = async (req, res) => {
  try {
    // Giữ kiểm tra Admin cả khi route được ghép thiếu middleware session.
    const actor = req.user || await exports.resolveSession(req);
    if (!actor) return res.status(401).json({ message: 'Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.', code: 'ROLE_LOGIN_REQUIRED' });
    if (actor.role !== 'Admin') return res.status(403).json({ message: 'Chỉ quản trị viên được phân quyền tài khoản.', code: 'ROLE_ADMIN_REQUIRED' });
    if (actor.isFirstLogin) return res.status(403).json({ message: 'Vui lòng đổi mật khẩu lần đầu trước khi phân quyền.', code: 'CHANGE_PASSWORD_REQUIRED' });
    const { userId } = req.params;
    const { role, nurseType, doctorId, specialty } = req.body || {};
    if (!mongoose.isObjectIdOrHexString(userId) || !VALID_ROLES.includes(role)) return res.status(400).json({ message: 'Mã tài khoản hoặc vai trò không hợp lệ.' });
    if (String(userId) === String(actor._id) && role !== 'Admin') return res.status(409).json({ message: 'Không thể tự bỏ quyền quản trị viên của tài khoản đang sử dụng.' });
    if (['Nurse', 'HeadNurse'].includes(role) && nurseType && !['CLINICAL_NURSE', 'INPATIENT_NURSE'].includes(nurseType)) return res.status(400).json({ message: 'Loại điều dưỡng không hợp lệ.' });
    const C = require('../utils/care');
    const result = await C.tx([User, Doctor], async session => {
      const user = await User.findById(userId).session(session);
      if (!user) C.fail('Không tìm thấy tài khoản.', 404);
      // .save uses optimistic version match, preventing concurrent role updates from producing stale links.
      const linked = await Doctor.findOne({ userId: user._id }).session(session);
      let doctor = linked;
      if (['Doctor', 'HeadDoctor'].includes(role)) {
        if (linked && !linked.isActive) C.fail('Hồ sơ bác sĩ đang ngừng hoạt động. Hãy khôi phục trong danh mục bác sĩ trước.', 409);
        if (doctorId) {
          if (!mongoose.isObjectIdOrHexString(doctorId)) C.fail('Mã hồ sơ bác sĩ không hợp lệ.');
          if (linked && String(linked._id) !== String(doctorId)) C.fail('Tài khoản đã liên kết hồ sơ bác sĩ khác. Hãy giữ hồ sơ hiện có để bảo toàn lịch sử.', 409);
          doctor = await Doctor.findById(doctorId).session(session);
          if (!doctor) C.fail('Không tìm thấy hồ sơ bác sĩ.', 404);
          if (doctor.userId && String(doctor.userId) !== String(user._id)) C.fail('Hồ sơ bác sĩ đã thuộc tài khoản khác.', 409);
          if (!doctor.isActive) C.fail('Hồ sơ bác sĩ đang ngừng hoạt động. Hãy khôi phục trong danh mục bác sĩ trước.', 409);
          doctor.userId = user._id;
          await doctor.save({ session });
        } else if (!linked) {
          if (typeof specialty !== 'string' || !specialty.trim() || specialty.trim().length > 150) C.fail('Chọn hồ sơ bác sĩ có sẵn hoặc nhập chuyên khoa để tạo hồ sơ mới.');
          [doctor] = await Doctor.create([{ userId: user._id, doctorCode: `BS${crypto.randomBytes(8).toString('hex').toUpperCase()}`, fullName: user.fullName, phone: user.phoneNumber, email: user.email, specialty: specialty.trim(), isActive: true }], { session });
        }
      }
      user.role = role;
      user.nurseType = ['Nurse', 'HeadNurse'].includes(role) ? nurseType || 'CLINICAL_NURSE' : null;
      await user.save({ session });
      return { id: user._id, fullName: user.fullName, phoneNumber: user.phoneNumber, role: user.role, nurseType: user.nurseType, doctorId: doctor?._id || null };
    });
    res.json({ success: true, message: 'Đã cập nhật quyền và liên kết hồ sơ.', data: result });
  } catch (error) {
    return roleUpdateError(error, res);
  }
};
exports.doctorProfiles = async (req, res) => {
  try {
    const profiles = await Doctor.find().select('doctorCode fullName specialty userId isActive phone').sort({ fullName: 1 }).lean();
    res.json({ success: true, data: profiles });
  } catch (_) { res.status(500).json({ message: 'Chưa tải được danh sách bác sĩ.' }); }
};
// Dùng lại phiên đăng nhập hiện có cho hồ sơ bệnh nhân và lịch sử khám.
exports.resolveSession = async req => {
  const token = extractToken(req);
  const decoded = token ? verifyToken(token) : null;
  if (!decoded || !require('mongoose').isObjectIdOrHexString(decoded.id)) return null;
  const user = await User.findById(decoded.id).select('-password').lean();
  return user && !user.isLocked && (decoded.ver || 0) === (user.tokenVersion || 0) ? user : null;
};

exports.accountDetail = async (req, res) => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.userId)) return res.status(400).json({ message: 'Mã tài khoản không hợp lệ.' });
    const user = await User.findById(req.params.userId).select('-password').lean();
    if (!user) return res.status(404).json({ message: 'Không tìm thấy tài khoản.' });
    res.json({ success: true, data: { ...user, userId: user._id, deleted: user.isLocked } });
  } catch (_) { res.status(500).json({ message: 'Chưa tải được thông tin tài khoản.' }); }
};

exports.hashPassword = hashPassword;
exports.verifyPassword = verifyPassword;

exports.signToken = signToken;