const AppointmentRegistration = require('../models/AppointmentRegistration');
const { validateRegistration } = require('../utils/appointmentRegistrationValidation');

exports.createAppointmentRegistration = async (req, res) => {
  try {
    const result = validateRegistration(req.body);
    if (result.error) return res.status(400).json({ message: result.error });
    if (AppointmentRegistration.db.readyState !== 1)
      return res.status(503).json({ message: 'Máy chủ chưa kết nối được MongoDB. Vui lòng thử lại sau.' });
    // Chỉ phản hồi thành công sau khi MongoDB xác nhận đã ghi dữ liệu.
    const registration = await AppointmentRegistration.create(result.data);
    return res.status(201).json({
      message: 'Đã lưu yêu cầu đăng ký khám. Vui lòng chờ lễ tân xác nhận lịch hẹn.',
      data: registration
    });
  } catch (error) {
    if (error.name === 'ValidationError' || error.name === 'CastError')
      return res.status(400).json({ message: 'Thông tin đăng ký khám không hợp lệ.' });
    console.error('Appointment registration API:', error.name);
    return res.status(503).json({
      message: 'Chưa xác nhận được việc lưu đăng ký khám. Vui lòng liên hệ lễ tân nếu đã gửi trước đó.'
    });
  }
};

const C=require('../utils/care');
exports.list=C.action(async(req,res)=>{
 const paging=C.page(req.query,['status']),filter={};if(req.query.status)filter.status=C.choice(req.query.status,['pending','confirmed','cancelled'],'Trạng thái yêu cầu');res.json(await C.list(AppointmentRegistration,filter,paging,q=>q.populate('bookingId','bookingCode bookingState date timeSlot')));
});
exports.confirm=C.action(async(req,res)=>{
 C.keys(req.body,['patientId','doctorScheduleId','timeSlot','expectedVersion','identityConfirmed']);if(req.body.identityConfirmed!==true)C.fail('Vui lòng đối chiếu họ tên, số điện thoại và hồ sơ trước khi xác nhận.');
 const id=C.id(req.params.id),patientId=C.id(req.body.patientId),scheduleId=C.id(req.body.doctorScheduleId),expected=C.version(req.body.expectedVersion),timeSlot=C.text(req.body.timeSlot,'Khung giờ',100,true);
 const Booking=require('../models/Booking'),Schedule=require('../models/DoctorSchedule');
 const data=await C.tx([AppointmentRegistration,Booking,Schedule,require('../models/Operations').Notification],async session=>{
  const request=await AppointmentRegistration.findOneAndUpdate({_id:id,status:'pending',__v:expected},{$inc:{__v:1}},{session,returnDocument:'after'}).lean();if(!request)C.fail('Yêu cầu đã được xử lý hoặc vừa thay đổi. Hãy tải lại.',409);
  const schedule=await Schedule.findById(scheduleId).session(session).lean();if(!schedule)C.fail('Không tìm thấy ca khám.',404);
  const rows=await require('../utils/createBookings')({patientProfileId:patientId,doctorScheduleId:scheduleId,date:schedule.workDate,timeSlot,requestId:`inquiry_${id}`},session);
  const booking=await Booking.findByIdAndUpdate(rows[0]._id,{$set:{bookingState:'CONFIRMED',confirmedBy:req.user.fullName,confirmedAt:new Date()},$inc:{__v:1}},{session,returnDocument:'after'}).lean();await require('../services/operations').bookingNotice(booking,session);
  const saved=await AppointmentRegistration.findByIdAndUpdate(id,{$set:{status:'confirmed',bookingId:booking._id,processedBy:req.user._id}},{session,returnDocument:'after'}).lean();return {...saved,booking};
 });res.json({data,message:'Đã tạo và xác nhận phiếu đặt khám. Chỉ tiếp nhận thành lượt khám khi bệnh nhân đến.'});
});
exports.cancel=C.action(async(req,res)=>{
 C.keys(req.body,['expectedVersion','reason']);const id=C.id(req.params.id),expected=C.version(req.body.expectedVersion),reason=C.text(req.body.reason,'Lý do từ chối yêu cầu',1000,true);
 const data=await AppointmentRegistration.findOneAndUpdate({_id:id,status:'pending',__v:expected},{$set:{status:'cancelled',cancelReason:reason,processedBy:req.user._id},$inc:{__v:1}},{returnDocument:'after',runValidators:true}).lean();if(!data)C.fail('Yêu cầu đã xử lý hoặc vừa thay đổi. Hãy tải lại.',409);res.json({data,message:'Đã lưu kết quả xử lý yêu cầu.'});
});
