const crypto = require('node:crypto');
const C = require('../utils/care');
const User = require('../models/User');
const { Challenge } = require('../models/Operations');
const auth = require('./authController');
const delivery = require('../services/verificationDelivery');
const hash = value => crypto.createHmac('sha256', process.env.JWT_SECRET).update(String(value)).digest('hex');
const password = body => {
  const value = C.text(body.newPassword, 'Mật khẩu mới', 128, true);
  if (value.length < 8 || !/[A-Za-z]/.test(value) || !/\d/.test(value)) C.fail('Mật khẩu mới cần ít nhất 8 ký tự, gồm chữ và số.');
  if (value !== body.confirmPassword) C.fail('Xác nhận mật khẩu mới chưa khớp.'); return value;
};
async function limit(req, identifier) {
  const identifierHash = hash(identifier), clientHash = hash(req.ip || 'unknown'), since = new Date(Date.now() - 3600000);
  if (await Challenge.countDocuments({ identifierHash, createdAt: { $gte: since } }) >= 5 || await Challenge.countDocuments({ clientHash, createdAt: { $gte: since } }) >= 30) C.fail('Bạn đã yêu cầu nhiều mã xác minh. Vui lòng thử lại sau một giờ.', 429);
  return { identifierHash, clientHash };
}
async function issue(req, purpose, identifier, user, destination) {
  const keys = await limit(req, identifier), code = String(crypto.randomInt(10000000, 100000000));
  const row = await Challenge.create({ ...keys, purpose, userId: user?._id, codeHash: hash(code), email: purpose === 'email' ? destination?.email : undefined, patientId: purpose === 'link' ? destination?.patientId : undefined, registration: purpose === 'signup' ? destination?.registration : undefined, expiresAt: new Date(Date.now() + 600000) });
  if (user && destination) {
    try { await delivery.send({ ...destination, code, purpose }); await Challenge.findByIdAndUpdate(row._id, { $set: { delivered: true } }); }
    catch (_) { console.error('Chưa gửi được mã xác minh.'); if (['email','signup'].includes(purpose)) C.fail('Kênh gửi email đang lỗi. Vui lòng thử lại sau.', 503); }
  }
  return row._id;
}
exports.change = C.action(async (req, res) => {
  C.keys(req.body, ['currentPassword', 'newPassword', 'confirmPassword']); const next = password(req.body);
  const user = await User.findById(req.user._id);
  if (!auth.verifyPassword(req.body.currentPassword, user.password)) C.fail('Mật khẩu hiện tại chưa đúng.');
  if (auth.verifyPassword(next, user.password)) C.fail('Mật khẩu mới cần khác mật khẩu hiện tại.');
  user.password = auth.hashPassword(next); user.tokenVersion = (user.tokenVersion || 0) + 1; user.isFirstLogin = false; await user.save();
  res.json({ data: {}, message: 'Đã đổi mật khẩu. Vui lòng đăng nhập lại trên các thiết bị.' });
});
exports.logout = C.action(async (req, res) => {
  await User.findByIdAndUpdate(req.user._id, { $inc: { tokenVersion: 1 } }); res.json({ data: {}, message: 'Đã kết thúc các phiên đăng nhập hiện tại.' });
});
exports.requestReset = C.action(async (req, res) => {
  C.keys(req.body, ['identifier']); const identifier = C.text(req.body.identifier, 'Email hoặc số điện thoại', 200, true).toLowerCase();
  if (!/^0\d{9}$/.test(identifier) && !/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,63}$/i.test(identifier)) C.fail('Nhập email hoặc số điện thoại 10 chữ số hợp lệ.');
  const cfg = delivery.available(); if (!cfg.email && !cfg.sms) C.fail('Chức năng khôi phục chưa được cấu hình kênh gửi mã. Vui lòng liên hệ quản trị viên.', 503);
  const user = await User.findOne({ $or: [{ phoneNumber: identifier }, { email: identifier }], isLocked: false }).lean();
  const destination = user?.emailVerifiedAt && cfg.email ? { email: user.email } : user && cfg.sms ? { phone: user.phoneNumber } : null;
  const challengeId = await issue(req, 'reset', identifier, user, destination);
  res.json({ data: { challengeId }, message: 'Nếu tài khoản có kênh xác minh hợp lệ, mã đã được yêu cầu gửi. Kiểm tra email đã xác minh hoặc số điện thoại đã đăng ký; mã có hiệu lực 10 phút.' });
});
async function consume(req, purpose, work) {
  const id = C.id(req.body.challengeId, 'Mã yêu cầu xác minh');
  if (typeof req.body.code !== 'string' || !/^\d{8}$/.test(req.body.code)) C.fail('Mã xác minh gồm 8 chữ số.');
  let failure;
  const result = await C.tx([Challenge, User], async session => {
    // Cập nhật bộ đếm trước khi kiểm tra; mã sai không hoàn tác số lần thử.
    const row = await Challenge.findOneAndUpdate({ _id: id, purpose, consumedAt: { $exists: false }, expiresAt: { $gt: new Date() }, attempts: { $lt: 5 } }, { $inc: { attempts: 1 } }, { session, returnDocument: 'after' }).lean();
    if (!row || !row.delivered || row.codeHash !== hash(req.body.code) || !row.userId || (['email','link'].includes(purpose) && String(row.userId) !== String(req.user._id))) { failure = true; return null; }
    const user = await User.findOne({ _id: row.userId, isLocked: false }).session(session);
    if (!user) { failure = true; return null; }
    const data = await work(user, row, session); await user.save({ session });
    await Challenge.findByIdAndUpdate(row._id, { $set: { consumedAt: new Date() } }, { session }); return data;
  });
  if (failure) C.fail('Mã xác minh sai, hết hạn, đã dùng hoặc quá số lần thử. Vui lòng yêu cầu mã mới.'); return result;
}
exports.reset = C.action(async (req, res) => {
  C.keys(req.body, ['challengeId', 'code', 'newPassword', 'confirmPassword']); const next = password(req.body);
  await consume(req, 'reset', user => { user.password = auth.hashPassword(next); user.isFirstLogin = false; user.tokenVersion = (user.tokenVersion || 0) + 1; });
  res.json({ data: {}, message: 'Đã đặt lại mật khẩu. Vui lòng đăng nhập bằng mật khẩu mới.' });
});
exports.emailRequest = C.action(async (req, res) => {
  C.keys(req.body, ['email', 'currentPassword']); const email = C.text(req.body.email, 'Email', 200, true).toLowerCase();
  if (!/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,63}$/i.test(email)) C.fail('Địa chỉ email chưa hợp lệ.');
  if (!delivery.available().email) C.fail('Quản trị viên chưa cấu hình kênh gửi email xác minh.', 503);
  const user = await User.findById(req.user._id).lean();
  if (!auth.verifyPassword(req.body.currentPassword, user.password)) C.fail('Mật khẩu hiện tại chưa đúng.');
  if (await User.exists({ email, _id: { $ne: user._id } })) C.fail('Email này đã được sử dụng.', 409);
  res.json({ data: { challengeId: await issue(req, 'email', email, user, { email }) }, message: 'Đã yêu cầu gửi mã xác minh email. Kiểm tra hộp thư của bạn.' });
});
exports.emailConfirm = C.action(async (req, res) => {
  C.keys(req.body, ['challengeId', 'code']); await consume(req, 'email', (user, row) => { user.email = row.email; user.emailVerifiedAt = new Date(); });
  res.json({ data: {}, message: 'Đã xác minh email. Bạn có thể dùng email này để khôi phục mật khẩu.' });
});
exports.profile = C.action(async (req, res) => res.json({ data: { email: req.user.email || '', emailVerified: Boolean(req.user.emailVerifiedAt), delivery: delivery.available() } }));

exports.linkRequest = C.action(async (req,res) => {
 C.keys(req.body,['patientCode']); const code=C.text(req.body.patientCode,'Mã bệnh nhân',30,true);
 if(!delivery.available().sms) C.fail('Chưa cấu hình gửi mã SMS để xác minh hồ sơ có sẵn. Vui lòng liên hệ lễ tân.',503);
 const patient=await C.Patient.findOne({patientCode:code,deleted:{$ne:true}}).lean();
 const eligible=patient && (!patient.userId || String(patient.userId)===String(req.user._id)) && /^0\d{9}$/.test(patient.phone||'');
 const challengeId=await issue(req,'link',`link:${code}`,req.user,eligible?{phone:patient.phone,patientId:patient._id}:null);
 res.json({data:{challengeId},message:'Nếu hồ sơ hợp lệ và chưa thuộc tài khoản khác, mã được gửi đến số điện thoại lưu trên hồ sơ. Mã có hiệu lực 10 phút.'});
});
exports.linkConfirm = C.action(async (req,res) => {
 C.keys(req.body,['challengeId','code']);
 await C.Patient.init(); await require('../models/Booking').init();
 const data=await consume(req,'link',async(user,row,session)=>{
  if(!row.patientId) C.fail('Yêu cầu liên kết không hợp lệ.');
  const patient=await C.Patient.findOneAndUpdate({_id:row.patientId,userId:{$in:[null,user._id]},deleted:{$ne:true}},{$set:{userId:user._id}},{session,returnDocument:'after'}).lean();
  if(!patient) C.fail('Hồ sơ đã được liên kết tài khoản khác. Vui lòng liên hệ lễ tân.',409);
  const Booking=require('../models/Booking');
  const bookings=await Booking.find({patientProfileId:String(patient._id),userId:null}).session(session).select('_id').lean();
  for(const booking of bookings) await Booking.findByIdAndUpdate(booking._id,{$set:{userId:user._id}},{session});
  return {patientId:patient._id};
 });
 res.json({data,message:'Đã xác minh và liên kết hồ sơ. Lịch sử cũ được giữ nguyên.'});
});
exports.ownHistory = C.action(async(req,res)=>{
 const patient=await C.Patient.findOne({_id:C.id(req.params.id),userId:req.user._id}).select('patientCode fullName').lean();
 if(!patient) C.fail('Không tìm thấy hồ sơ thuộc tài khoản của bạn.',404);
 const history=await require('../models/CareModels').PatientHistory.findOne({patientId:patient._id}).select('-history -notes').lean();
 res.json({data:{patient,history}});
});

exports.signupRequest = C.action(async(req,res)=>{
 C.keys(req.body,['fullName','phoneNumber','email','newPassword','confirmPassword']);
 const fullName=C.text(req.body.fullName,'Họ tên',150,true),phoneNumber=C.text(req.body.phoneNumber,'Số điện thoại',10,true),email=C.text(req.body.email,'Email',200).toLowerCase(),next=password(req.body);
 if(!/^0\d{9}$/.test(phoneNumber)) C.fail('Số điện thoại gồm 10 chữ số, bắt đầu bằng 0.');
 if(email&&!/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,63}$/i.test(email))C.fail('Email chưa hợp lệ.');
 if(await User.exists({$or:[{phoneNumber},...(email?[{email}]:[])]})) C.fail('Số điện thoại hoặc email đã có tài khoản. Vui lòng đăng nhập hoặc khôi phục mật khẩu.',409);
 const cfg=delivery.available(),channel=email&&cfg.email?'email':cfg.sms?'sms':null;
 if(!channel)C.fail('Máy chủ chưa cấu hình kênh xác minh tài khoản. Liên hệ quản trị viên để bật email hoặc SMS.',503);
 const registration={fullName,phoneNumber,...(email?{email}:{}),password:auth.hashPassword(next),emailVerified:channel==='email'};
 const challengeId=await issue(req,'signup',phoneNumber,{_id:undefined}, {registration,...(channel==='email'?{email}:{phone:phoneNumber})});
 res.json({data:{challengeId,channel},message:`Đã yêu cầu gửi mã xác minh qua ${channel==='email'?'email':'SMS'}. Tài khoản chỉ được tạo sau khi xác minh thành công.`});
});
exports.signupConfirm = C.action(async(req,res)=>{
 C.keys(req.body,['challengeId','code']);const id=C.id(req.body.challengeId);
 if(typeof req.body.code!=='string'||!/^\d{8}$/.test(req.body.code))C.fail('Mã xác minh gồm 8 chữ số.');
 let failed=false;
 const user=await C.tx([Challenge,User],async session=>{
  const row=await Challenge.findOneAndUpdate({_id:id,purpose:'signup',consumedAt:{$exists:false},expiresAt:{$gt:new Date()},attempts:{$lt:5}},{$inc:{attempts:1}},{session,returnDocument:'after'}).lean();
  if(!row||!row.delivered||row.codeHash!==hash(req.body.code)||!row.registration){failed=true;return null;}
  const data=row.registration;const [created]=await User.create([{fullName:data.fullName,phoneNumber:data.phoneNumber,...(data.email?{email:data.email}:{}),password:data.password,isFirstLogin:false,role:'User',isLocked:false,...(data.emailVerified?{emailVerifiedAt:new Date()}:{})}],{session});
  await Challenge.findByIdAndUpdate(id,{$set:{consumedAt:new Date()},$unset:{registration:1}},{session});return created.toObject();
 });
 if(failed)C.fail('Mã xác minh sai, hết hạn, đã dùng hoặc quá số lần thử. Vui lòng yêu cầu mã mới.');
 req.user=user;res.status(201).json({data:{token:auth.signToken({id:user._id,role:user.role,ver:user.tokenVersion||0}),user:{id:user._id,fullName:user.fullName,role:user.role}},message:'Đã xác minh và tạo tài khoản bệnh nhân. Hồ sơ cũ được liên kết qua bước xác minh hồ sơ, không tự tạo bản trùng.'});
});
