const Suggestion=require('../models/AiSuggestion');
const A=require('../utils/aiDiagnosis');
const gemini=require('./geminiService');
let reserved=0;const running=new Set();
exports.reserve=()=>{
 if(reserved>=2)A.fail(429,'AI_BUSY','Máy chủ đang xử lý các yêu cầu AI khác. Hãy thử lại sau.');
 reserved++;let released=false;return()=>{if(!released){released=true;reserved--;}};
};
exports.enqueue=(id,settings,release)=>{
 const task=(async()=>{
   try {
     const record=await Suggestion.findOne({_id:id,status:'pending',active:true}).lean();
     if(!record)return;
     const result=await gemini.generate(record.inputSnapshot,settings);
     await Suggestion.findOneAndUpdate({_id:id,status:'pending',active:true,deadlineAt:{$gt:new Date()}},{$set:{status:'completed',active:false,output:result.output,providerModelVersion:result.modelVersion,finishedAt:new Date()}},{runValidators:true});
   } catch(error) {
     const failure=error instanceof A.AiError?error:new A.AiError(500,'AI_SAVE_FAILED','Chưa lưu được kết quả AI. Hãy tải lại lịch sử để kiểm tra.');
     try {await Suggestion.findOneAndUpdate({_id:id,status:'pending',active:true},{$set:{status:'failed',active:false,errorCode:failure.code,errorMessage:failure.message,finishedAt:new Date()}},{runValidators:true});}
     catch(storageError){console.error('AI job persistence:',storageError.name);}
   } finally {release();}
 })();
 running.add(task);task.finally(()=>running.delete(task));
};
exports.idle=()=>Promise.all([...running]);
