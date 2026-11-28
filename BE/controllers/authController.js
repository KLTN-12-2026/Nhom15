const crypto = require("crypto");
const User = require("../models/User");

const JWT_SECRET = process.env.JWT_SECRET || "theduck_hospital_secret_2026";

const hashPassword = (password) => {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
};

const verifyPassword = (password, storedPassword) => {
  if (!storedPassword || !storedPassword.includes(":")) return false;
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

const verifyToken = (token) => {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [header, body, signature] = parts;
  const expectedSig = crypto
    .createHmac("sha256", JWT_SECRET)
    .update(`${header}.${body}`)
    .digest("base64url");
  if (signature !== expectedSig) return null;
  const decoded = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  if (decoded.exp && decoded.exp < Math.floor(Date.now() / 1000)) return null;
  return decoded;
};

const extractToken = (req) => {
  const authHeader = req.headers.authorization || "";
  return authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
};

// 1. POST /api/auth/check-account-exist
exports.checkAccountExist = async (req, res) => {
  try {
    const { emailOrPhoneNumber, phoneNumber, email } = req.body;
    const identifier = (emailOrPhoneNumber || phoneNumber || email || "").trim();

    if (!identifier) {
      return res
        .status(400)
        .json({ success: false, message: "Vui lòng nhập SĐT hoặc Email" });
    }

    const user = await User.findOne({
      $or: [{ phoneNumber: identifier }, { email: identifier.toLowerCase() }],
    });

    return res.status(200).json({
      success: true,
      data: Boolean(user),
    });
  } catch (error) {
    return res
      .status(500)
      .json({ success: false, message: "Lỗi máy chủ", error: error.message });
  }
};

// 2. POST /api/auth/register
exports.register = async (req, res) => {
  try {
    const { fullName, phoneNumber, email, password, role, nurseType } = req.body;

    if (!fullName || (!phoneNumber && !email)) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập họ tên và số điện thoại hoặc email",
      });
    }

    const conditions = [];
    if (phoneNumber) conditions.push({ phoneNumber: phoneNumber.trim() });
    if (email) conditions.push({ email: email.trim().toLowerCase() });

    let user = await User.findOne({ $or: conditions });

    if (user && user.password) {
      return res.status(400).json({
        success: false,
        message: "Số điện thoại hoặc Email đã được đăng ký",
      });
    }

    const hashedPassword = password ? hashPassword(password) : null;

    if (user) {
      user.fullName = fullName.trim();
      if (hashedPassword) user.password = hashedPassword;
      await user.save();
    } else {
      user = await User.create({
        fullName: fullName.trim(),
        phoneNumber: phoneNumber ? phoneNumber.trim() : undefined,
        email: email ? email.trim().toLowerCase() : undefined,
        password: hashedPassword,
        role: role || "User",
        nurseType: nurseType || null,
      });
    }

    const token = signToken({ id: user._id, role: user.role });

    return res.status(201).json({
      success: true,
      message: "Đăng ký thành công",
      data: token,
      user: {
        id: user._id,
        fullName: user.fullName,
        phoneNumber: user.phoneNumber,
        email: user.email,
        role: user.role,
        nurseType: user.nurseType,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Đăng ký thất bại",
      error: error.message,
    });
  }
};

// 3. POST /api/auth/login-password
exports.loginWithPassword = async (req, res) => {
  try {
    const { emailOrPhoneNumber, phoneNumber, email, password } = req.body;
    const identifier = (emailOrPhoneNumber || phoneNumber || email || "").trim();

    if (!identifier || !password) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập tài khoản và mật khẩu",
      });
    }

    const user = await User.findOne({
      $or: [{ phoneNumber: identifier }, { email: identifier.toLowerCase() }],
    });

    if (!user || !verifyPassword(password, user.password)) {
      return res.status(401).json({
        success: false,
        message: "Tài khoản hoặc mật khẩu không chính xác",
      });
    }

    const token = signToken({ id: user._id, role: user.role });

    return res.status(200).json({
      success: true,
      message: "Đăng nhập thành công",
      data: token,
      user: {
        id: user._id,
        fullName: user.fullName,
        phoneNumber: user.phoneNumber,
        email: user.email,
        role: user.role,
        nurseType: user.nurseType,
        avatar: user.avatar,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Đăng nhập thất bại",
      error: error.message,
    });
  }
};

// 4. POST /api/auth/send-otp
exports.sendOTP = async (req, res) => {
  try {
    const { emailOrPhoneNumber, phoneNumber, email } = req.body;
    const identifier = (emailOrPhoneNumber || phoneNumber || email || "").trim();

    if (!identifier) {
      return res
        .status(400)
        .json({ success: false, message: "Vui lòng nhập SĐT hoặc Email" });
    }

    // Mã OTP mặc định 123456 để test môi trường đồ án
    return res.status(200).json({
      success: true,
      message: "Đã gửi mã OTP (Mã test: 123456)",
      data: "123456",
    });
  } catch (error) {
    return res
      .status(500)
      .json({ success: false, message: "Gửi OTP thất bại", error: error.message });
  }
};

// 5. POST /api/auth/login-otp
exports.loginWithOTP = async (req, res) => {
  try {
    const { emailOrPhoneNumber, phoneNumber, email, otp } = req.body;
    const identifier = (emailOrPhoneNumber || phoneNumber || email || "").trim();

    if (!identifier || !otp) {
      return res
        .status(400)
        .json({ success: false, message: "Vui lòng nhập tài khoản và mã OTP" });
    }

    const user = await User.findOne({
      $or: [{ phoneNumber: identifier }, { email: identifier.toLowerCase() }],
    });

    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "Tài khoản chưa được đăng ký" });
    }

    const token = signToken({ id: user._id, role: user.role });

    return res.status(200).json({
      success: true,
      message: "Đăng nhập OTP thành công",
      data: token,
    });
  } catch (error) {
    return res
      .status(500)
      .json({ success: false, message: "Đăng nhập OTP thất bại", error: error.message });
  }
};

// 6. GET /api/auth/check-token
exports.checkToken = async (req, res) => {
  const token = extractToken(req);
  const decoded = token ? verifyToken(token) : null;

  if (!decoded) {
    return res
      .status(401)
      .json({ success: false, message: "Token không hợp lệ" });
  }

  return res.status(200).json({
    success: true,
    data: decoded,
  });
};

// 7. GET /api/auth/check-info
exports.checkInfo = async (req, res) => {
  try {
    const token = extractToken(req);
    const decoded = token ? verifyToken(token) : null;

    if (!decoded) {
      return res
        .status(401)
        .json({ success: false, message: "Chưa đăng nhập" });
    }

    const user = await User.findById(decoded.id).select("-password");
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy người dùng" });
    }

    return res.status(200).json({
      success: true,
      data: {
        fullName: user.fullName,
        role: user.role,
        nurseType: user.nurseType,
        avatar: user.avatar,
        phoneNumber: user.phoneNumber,
        email: user.email,
      },
    });
  } catch (error) {
    return res
      .status(500)
      .json({ success: false, message: "Lỗi máy chủ", error: error.message });
  }
};