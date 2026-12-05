const C=require('../utils/care');
const A=require('../utils/aiDiagnosis');
const Suggestion=require('../models/AiSuggestion');
const jobs=require('../services/aiJobs');
const action=work=>async(req,res)=>{try{return await work(req,res);}catch(error){if(error instanceof A.AiError)return res.status(error.status).json({message:error.message,code:error.code});return C.handleError(error,res);}};
async function visitAccess(req,visitId,session) {
 const withSession=query=>session?query.session(session):query;
 const visit=await withSession(C.Visit.findById(visitId)).lean();
 if(!visit)A.fail(404,'AI_VISIT_NOT_FOUND','Không tìm thấy lượt khám.');
 const doctor=visit.doctorId?await withSession(C.Doctor.findById(visit.doctorId)).lean():null;
 if(req.user.role!=='Admin' && (!doctor?.userId || String(doctor.userId)!==String(req.user._id)))A.fail(403,'AI_VISIT_FORBIDDEN','Chỉ bác sĩ được liên kết với lượt khám này hoặc quản trị viên được xem phần AI.');
 const patient=await withSession(C.Patient.findById(visit.patientId)).lean();
 if(!patient)A.fail(409,'AI_PATIENT_MISSING','Không tìm thấy hồ sơ bệnh nhân của lượt khám.');
 const {PatientHistory, ImagingOrder} = require('../models/CareModels');
 const history = await withSession(PatientHistory.findOne({patientId:patient._id})).lean();
 const record = await withSession(require('../models/ClinicalRecord').findById(visit._id)).lean();
 if (record) C.sameAssignment(record,visit);
 const labs = await withSession(require('../models/LabOrder').find({visitId:visit._id,status:'completed'})).limit(30).lean();
 const imaging = await withSession(ImagingOrder.find({visitId:visit._id,status:'completed'})).limit(30).lean();
 const extras = {history: history ? [history.medicalHistory, `Dị ứng (${history.allergiesStatus}): ${(history.allergies||[]).join(', ')}`, `Bệnh nền (${history.chronicStatus}): ${(history.chronicConditions||[]).join(', ')}`, history.familyHistory].join('\n') : '', examination: record?.clinicalNotes || '', results: [...labs.map(l=>`${l.testSnapshot?.testName || 'Xét nghiệm'}: ${l.result?.value ?? l.result?.textValue ?? 'chưa có'} ${l.testSnapshot?.unit || ''}; đánh giá ${l.result?.flag || ''}; khoảng tham chiếu ${l.testSnapshot?.referenceMin ?? '?'}–${l.testSnapshot?.referenceMax ?? '?'}; ${l.result?.note || ''}`),...imaging.map(i=>`${i.service?.name}: ${i.result?.findings || ''}; ${i.result?.conclusion || ''}`)]};
 return {visit,doctor,patient,...A.snapshot(visit,patient,extras)};
}
async function expire(visitId) {
 await Suggestion.findOneAndUpdate({visitId,active:true,status:'pending',deadlineAt:{$lte:new Date()}},{$set:{status:'failed',active:false,errorCode:'AI_JOB_EXPIRED',errorMessage:'Yêu cầu AI đã quá thời gian xử lý, có thể do BE được khởi động lại. Bạn có thể tạo yêu cầu mới.',finishedAt:new Date()}},{runValidators:true});
}
function dto(record,current) {
 C.samePatient(record,current.visit);
 return {...record,stale:record.sourceHash!==current.sourceHash || String(record.patientId)!==String(current.visit.patientId) || String(record.doctorId)!==String(current.visit.doctorId)};
}
function stateOf(current,settings) {
 const reasons=[];
 if(!settings.enabled)reasons.push('Chức năng AI demo chưa bật. Cấu hình AI_DEMO_ENABLED=true trong BE/.env.');
 if(!settings.key)reasons.push('BE chưa có GEMINI_API_KEY. Quản trị viên cần cấu hình API key trong BE/.env.');
 if(!settings.validModel)reasons.push('Tên GEMINI_MODEL chưa hợp lệ.');
 if(current.visit.status!=='in_progress')reasons.push('Bắt đầu khám trước khi tạo gợi ý AI mới. Lượt đã kết thúc chỉ xem lại lịch sử.');
 if(!current.doctor?.isActive)reasons.push('Lượt khám cần bác sĩ phụ trách đang hoạt động.');
 if(!current.hasSymptoms)reasons.push('Lưu triệu chứng cho lượt khám trước khi tạo gợi ý AI.');
 return {ready:settings.ready,model:settings.model,scope:'educational_demo',canGenerate:reasons.length===0,reasons};
}
exports.context=action(async(req,res)=>{
 const paging=C.page(req.query),visitId=C.id(req.params.visitId,'Mã lượt khám');
 const current=await visitAccess(req,visitId);await expire(visitId);
 const result=await C.list(Suggestion,{visitId},paging);
 res.json({data:{input:current.input,sourceHash:current.sourceHash,configuration:stateOf(current,A.config()),suggestions:result.data.map(row=>dto(row,current)),pagination:result.pagination}});
});
exports.get=action(async(req,res)=>{
 const visitId=C.id(req.params.visitId,'Mã lượt khám'),suggestionId=C.id(req.params.id,'Mã gợi ý AI');
 const current=await visitAccess(req,visitId);await expire(visitId);
 const record=await Suggestion.findOne({_id:suggestionId,visitId}).lean();
 if(!record)A.fail(404,'AI_RESULT_NOT_FOUND','Không tìm thấy gợi ý AI thuộc lượt khám này.');
 res.json({data:dto(record,current)});
});
exports.create=action(async(req,res)=>{
 C.keys(req.body,['requestId','expectedSourceHash','syntheticAcknowledged']);
 if(req.body.syntheticAcknowledged!==true)A.fail(400,'AI_DEMO_ACK_REQUIRED','Chỉ dùng ca giả lập cho chức năng AI demo. Xác nhận dữ liệu trước khi gửi.');
 const visitId=C.id(req.params.visitId,'Mã lượt khám');
 const requestId=C.text(req.body.requestId,'Mã lần yêu cầu AI',100,true);
 if(!/^[a-zA-Z0-9_-]{16,100}$/.test(requestId))A.fail(400,'AI_REQUEST_ID_INVALID','Không nhận diện được lần yêu cầu. Hãy mở lại phần AI.');
 const expectedHash=C.text(req.body.expectedSourceHash,'Dữ liệu đã xem trước',64,true);
 if(!/^[a-f0-9]{64}$/.test(expectedHash))A.fail(400,'AI_INPUT_HASH_REQUIRED','Hãy tải lại dữ liệu trước khi gửi AI.');
 const initial=await visitAccess(req,visitId);
 const previous=await Suggestion.findOne({requestId}).lean();
 if(previous){
   if(String(previous.visitId)!==visitId || String(previous.requestedByUserId)!==String(req.user._id) || previous.sourceHash!==expectedHash)A.fail(409,'AI_REQUEST_REUSED','Mã lần yêu cầu đã được dùng cho thông tin khác.');
   await expire(visitId);
   return res.json({data:dto(await Suggestion.findById(previous._id).lean(),initial),message:'Đã tìm lại yêu cầu AI trước đó.'});
 }
 const settings=A.config(),state=stateOf(initial,settings);
 if(!settings.ready)A.fail(503,'AI_NOT_CONFIGURED',state.reasons.filter(text=>/BE\/\.env|GEMINI_MODEL/.test(text)).join(' ')||'Chức năng AI chưa được cấu hình.');
 if(!state.canGenerate)A.fail(409,'AI_VISIT_NOT_READY',state.reasons.join(' '));
 if(await Suggestion.countDocuments({requestedByUserId:req.user._id,createdAt:{$gte:new Date(Date.now()-60000)}})>=5)A.fail(429,'AI_RATE_LIMIT','Bạn đã tạo nhiều yêu cầu AI trong một phút. Hãy chờ rồi thử lại.');
 const release=jobs.reserve();let scheduled=false;
 try {
   const record=await C.tx([Suggestion],async session=>{
     await C.lockVisit(visitId,session,['in_progress']);
     const current=await visitAccess(req,visitId,session);
     if(current.sourceHash!==expectedHash)A.fail(409,'AI_INPUT_CHANGED','Triệu chứng hoặc chỉ số đã thay đổi. Hãy xem lại dữ liệu trước khi gửi AI.');
     const duplicate=await Suggestion.findOne({requestId}).session(session).lean();
     if(duplicate)A.fail(409,'AI_REQUEST_EXISTS','Yêu cầu này vừa được tạo. Hãy tải lại lịch sử AI.');
     const active=await Suggestion.findOne({visitId,active:true}).session(session).lean();
     if(active && active.deadlineAt>new Date())A.fail(409,'AI_REQUEST_PENDING','Lượt khám đang có yêu cầu AI xử lý. Hãy chờ kết quả trước khi gửi thêm.');
     if(active)await Suggestion.findOneAndUpdate({_id:active._id,status:'pending'},{$set:{active:false,status:'failed',errorCode:'AI_JOB_EXPIRED',errorMessage:'Yêu cầu AI đã quá thời gian xử lý.',finishedAt:new Date()}},{session,runValidators:true});
     const [created]=await Suggestion.create([{visitId,patientId:current.visit.patientId,doctorId:current.visit.doctorId,requestedByUserId:req.user._id,
       provider:'gemini',model:settings.model,promptVersion:A.PROMPT_VERSION,scope:'educational_demo',syntheticAcknowledged:true,
       requestId,sourceHash:current.sourceHash,inputSnapshot:current.input,deadlineAt:new Date(Date.now()+90000)}],{session});
     return created.toObject();
   });
   jobs.enqueue(record._id,settings,release);scheduled=true;
   res.status(201).json({data:dto(record,initial),message:'Đã tạo yêu cầu phân tích ca mô phỏng. Kết quả sẽ được lưu vào lịch sử AI.'});
 } finally {if(!scheduled)release();}
});

exports.review=action(async(req,res)=>{
 C.keys(req.body,['expectedVersion','decision','notes']);
 const visitId=C.id(req.params.visitId),id=C.id(req.params.id),expected=C.version(req.body.expectedVersion);
 const decision=C.choice(req.body.decision,['accepted','edited','dismissed'],'Kết quả xem xét');
 const notes=C.text(req.body.notes,'Nội dung bác sĩ xem xét',5000,decision==='edited');
 const data=await C.tx([Suggestion],async session=>{
   await C.lockVisit(visitId,session,['in_progress']);
   const current=await visitAccess(req,visitId,session);
   const row=await Suggestion.findOne({_id:id,visitId,status:'completed'}).session(session).lean();
   if(!row)A.fail(404,'AI_RESULT_NOT_FOUND','Không tìm thấy kết quả AI đã hoàn tất.');
   C.sameAssignment(row,current.visit);
   if(row.sourceHash!==current.sourceHash && decision!=='dismissed')A.fail(409,'AI_INPUT_CHANGED','Đầu vào đã thay đổi. Tạo kết quả mới trước khi chấp nhận hoặc chỉnh sửa.');
   if((row.reviewVersion||0)!==expected)C.fail('Kết quả xem xét vừa thay đổi. Hãy tải lại.',409);
   const saved=await Suggestion.findOneAndUpdate({_id:id,...(expected===0?{$or:[{reviewVersion:0},{reviewVersion:{$exists:false}}]}:{reviewVersion:expected})},{$set:{review:{decision,notes,reviewedBy:req.user._id,reviewedAt:new Date()}},$inc:{reviewVersion:1},$push:{reviewHistory:{previous:row.review||null,at:new Date(),by:req.user._id}}},{session,returnDocument:'after',runValidators:true}).lean();
   if(!saved)C.fail('Kết quả xem xét vừa thay đổi. Hãy tải lại.',409);return dto(saved,current);
 });
 res.json({data,message:'Đã lưu kết quả xem xét ca mô phỏng. Kết luận khám được lưu riêng.'});
});
