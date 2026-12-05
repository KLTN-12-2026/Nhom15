const crypto=require('node:crypto'),C=require('../utils/care'),User=require('../models/User'),Doctor=require('../models/Doctor'),auth=require('./authController');
const profile=body=>{const data={fullName:C.text(body.fullName,'Họ tên',150,true),phoneNumber:C.text(body.phoneNumber,'Số điện thoại',10,true)};if(!/^0\d{9}$/.test(data.phoneNumber))C.fail('Số điện thoại gồm 10 chữ số bắt đầu bằng 0.');return data;};
exports.create=C.action(async(req,res)=>{
 C.keys(req.body,['fullName','phoneNumber','password','role','specialty']);const fields=profile(req.body),role=C.choice(req.body.role,['Doctor','HeadDoctor','Nurse','HeadNurse','Pharmacist','SupportAgent','Cashier','LaboratoryTechnician','Admin'],'Vai trò'),password=C.text(req.body.password,'Mật khẩu ban đầu',128,true);if(password.length<8||!/[A-Za-z]/.test(password)||!/\d/.test(password))C.fail('Mật khẩu ban đầu ít nhất 8 ký tự gồm chữ và số.');
 const specialty=['Doctor','HeadDoctor'].includes(role)?C.text(req.body.specialty,'Chuyên khoa',150,true):null;
 const data=await C.tx([User,Doctor],async session=>{
  const [user]=await User.create([{...fields,role,password:auth.hashPassword(password),isFirstLogin:true,isLocked:false}],{session});
  if(specialty)await Doctor.create([{userId:user._id,doctorCode:`BS_${crypto.randomBytes(8).toString('hex').toUpperCase()}`,fullName:fields.fullName,phone:fields.phoneNumber,specialty,isActive:true}],{session});
  return {_id:user._id,...fields,role,isFirstLogin:true};
 });res.status(201).json({data,message:'Đã tạo tài khoản nhân viên. Người dùng cần đổi mật khẩu khi đăng nhập lần đầu.'});
});
exports.update=C.action(async(req,res)=>{
 C.keys(req.body,['fullName','phoneNumber','expectedVersion']);const id=C.id(req.params.id),fields=profile(req.body),expected=C.version(req.body.expectedVersion);
 const data=await C.tx([User,Doctor],async session=>{
  const user=await User.findOneAndUpdate({_id:id,__v:expected},{$set:fields,$inc:{__v:1}},{session,returnDocument:'after',runValidators:true}).select('-password').lean();if(!user)C.fail('Tài khoản vừa thay đổi hoặc không tồn tại. Hãy tải lại.',409);
  const doctor=await Doctor.findOne({userId:id}).session(session).lean();if(doctor)await Doctor.findByIdAndUpdate(doctor._id,{$set:{fullName:fields.fullName,phone:fields.phoneNumber},$inc:{__v:1}},{session,runValidators:true});return user;
 });res.json({data,message:'Đã cập nhật thông tin tài khoản và hồ sơ bác sĩ liên kết.'});
});
exports.remove=C.action(async(req,res)=>{
 C.keys(req.body,['expectedVersion']);const id=C.id(req.params.id),expected=C.version(req.body.expectedVersion);if(String(req.user._id)===id)C.fail('Không thể tự xóa tài khoản đang sử dụng.',409);
 const data=await C.tx([User,Doctor,C.Patient,require('../models/Booking')],async session=>{
  const user=await User.findOne({_id:id,__v:expected}).session(session).lean();if(!user)C.fail('Tài khoản vừa thay đổi. Hãy tải lại.',409);
  if(!user.isFirstLogin||user.lastLoginAt||await Doctor.exists({userId:id}).session(session)||await C.Patient.exists({userId:id}).session(session)||await require('../models/Booking').exists({userId:id}).session(session))C.fail('Tài khoản đã có hoạt động hoặc hồ sơ liên quan. Dùng Khóa tài khoản để giữ dữ liệu.',409);
  const removed=await User.deleteOne({_id:id,__v:expected},{session});if(!removed.deletedCount)C.fail('Tài khoản vừa thay đổi. Hãy tải lại.',409);return {_id:id};
 });res.json({data,message:'Đã xóa tài khoản mới chưa sử dụng và chưa có dữ liệu nghiệp vụ.'});
});
