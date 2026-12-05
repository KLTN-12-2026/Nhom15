const C=require('../utils/care'),Facility=require('../models/Facility'),Schedule=require('../models/DoctorSchedule'),Booking=require('../models/Booking');
const main=()=>({_id:'MAIN',name:process.env.HOSPITAL_NAME||'Hospital Medical Smart',address:process.env.HOSPITAL_ADDRESS||'',isActive:true,version:null});
exports.rows=async()=>{const rows=await Facility.find({}).sort({_id:1}).lean();return rows.some(r=>r._id==='MAIN')?rows:[main(),...rows];};
exports.list=C.action(async(req,res)=>res.json({data:(await exports.rows()).filter(r=>req.user?.role==='Admin'||r.isActive)}));
exports.save=C.action(async(req,res)=>{
 C.keys(req.body,['_id','name','address','isActive','expectedVersion']);const code=C.text(req.body._id,'Mã cơ sở',30,true).toUpperCase();if(!/^[A-Z0-9_-]{1,30}$/.test(code))C.fail('Mã cơ sở chỉ gồm chữ, số, gạch ngang hoặc gạch dưới.');
 const data={name:C.text(req.body.name,'Tên cơ sở',150,true),address:C.text(req.body.address,'Địa chỉ cơ sở',500),isActive:C.bool(req.body.isActive,'Trạng thái')},expected=C.version(req.body.expectedVersion,true);
 if(!data.isActive && await Schedule.exists({...(code==='MAIN'?{$or:[{facilityCode:'MAIN'},{facilityCode:{$exists:false}}]}:{facilityCode:code}),status:'ACTIVE',workDate:{$gte:C.todayVN()}}))C.fail('Cơ sở còn ca làm việc đang mở. Xử lý các ca trước khi ngừng cơ sở.',409);
 const saved=expected===null?await Facility.create({_id:code,...data}):await Facility.findOneAndUpdate({_id:code,version:expected},{$set:data,$inc:{version:1}},{returnDocument:'after',runValidators:true}).lean();if(!saved)C.fail('Cơ sở vừa thay đổi. Hãy tải lại.',409);res.json({data:saved,message:'Đã lưu cơ sở khám.'});
});
exports.available=C.action(async(req,res)=>{
 const paging=C.page(req.query,['date','facilityCode','department','doctorId']),date=C.dateOnly(req.query.date||C.todayVN());if(date<C.todayVN())C.fail('Chọn ngày khám từ hôm nay.');
 const filter={workDate:date,status:'ACTIVE'};if(req.query.facilityCode){const code=C.text(req.query.facilityCode,'Cơ sở',30);if(code==='MAIN')filter.$or=[{facilityCode:'MAIN'},{facilityCode:{$exists:false}}];else filter.facilityCode=code;}
 if(req.query.department)filter.departmentName=C.text(req.query.department,'Chuyên khoa',150);if(req.query.doctorId)filter.doctorId=C.id(req.query.doctorId);
 const all=await exports.rows(),active=all.filter(f=>f.isActive),validDoctors=await C.Doctor.find({isActive:true}).select('_id').lean();filter.doctorId=filter.doctorId?{$in:validDoctors.filter(d=>String(d._id)===filter.doctorId).map(d=>d._id)}:{$in:validDoctors.map(d=>d._id)};
 const result=await C.list(Schedule,filter,paging,q=>q.populate('doctorId','fullName specialty'),{workDate:1,_id:1});
 const data=[];for(const row of result.data){const facility=active.find(f=>f._id===(row.facilityCode||'MAIN'));if(!facility)continue;const occupied=await Booking.countDocuments({doctorScheduleId:row._id,bookingState:{$ne:'CANCELLED'}});const remaining=Math.max(0,row.maxPatientsPerShift-occupied);data.push({...row,facility,remaining,timeSlots:row.timeSlots.filter(s=>s.isAvailable&&s.bookedCount<s.maxPatients&&remaining>0)});}
 res.json({...result,data});
});
exports.myAppointments=C.action(async(req,res)=>{const paging=C.page(req.query,['patientProfileId']);const filter={userId:req.user._id};if(req.query.patientProfileId)filter.patientProfileId=C.id(req.query.patientProfileId);res.json(await C.list(Booking,filter,paging));});
