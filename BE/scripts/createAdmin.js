require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
async function main() {
  const phone = process.argv[2];
  if (!/^0\d{9}$/.test(phone || '')) throw new Error('Cách dùng: npm run create-admin -- SO_DIEN_THOAI_10_CHU_SO');
  await connectDB();
  if (await User.exists({ role: 'Admin' })) throw new Error('Đã có quản trị viên. Hãy đăng nhập tài khoản đó để phân quyền.');
  const user = await User.findOne({ phoneNumber: phone });
  if (!user) throw new Error('Hãy đăng ký tài khoản này trên giao diện trước.');
  if (user.isLocked) throw new Error('Tài khoản đang bị khóa.');
  user.role = 'Admin'; user.nurseType = null;
  await user.save();
  console.log('Đã cấp quyền quản trị viên cho tài khoản được chọn.');
}
main().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => mongoose.disconnect());
