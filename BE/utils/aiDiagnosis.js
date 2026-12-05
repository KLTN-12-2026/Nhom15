const crypto = require('node:crypto');
const { validateVitals } = require('./visitValidation');
const VITAL_KEYS = ['systolic','diastolic','temperature','heartRate','respiratoryRate','spo2','height','weight'];
const PROMPT_VERSION = 'educational-case-v2';
class AiError extends Error { constructor(status, code, message) { super(message); this.status=status; this.code=code; } }
const fail = (status,code,message) => { throw new AiError(status,code,message); };
const hash = value => crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
const esc = value => value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function cleanText(value, person) {
 let text = typeof value==='string' ? value.trim() : '';
 for(const name of [person?.fullName,person?.phone,person?.email,person?.cccd,person?.patientCode]) {
   if(typeof name==='string' && name.trim().length>=3) text=text.replace(new RegExp(esc(name.trim()),'gi'),'[đã ẩn thông tin nhận diện]');
 }
 return text.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,'[email đã ẩn]')
  .replace(/(?:\+84|0)(?:[ .-]?\d){9}\b/g,'[số điện thoại đã ẩn]')
  .replace(/\b\d{9,12}\b/g,'[mã nhận diện đã ẩn]');
}
function snapshot(visit, patient, extras = {}) {
 const symptoms=cleanText(visit.symptoms,patient),reason=cleanText(visit.reason,patient);
 const vitals={};for(const key of VITAL_KEYS) if(typeof visit.vitals?.[key]==='number') vitals[key]=visit.vitals[key];
 if(Object.keys(vitals).length && validateVitals(vitals)) fail(409,'AI_INVALID_VITALS','Chỉ số đã lưu chưa hợp lệ. Hãy kiểm tra lại dấu hiệu sinh tồn.');
 let ageYears=null;
 if(patient.dateOfBirth) {
   const born=new Date(patient.dateOfBirth),now=new Date(visit.examinedAt || visit.createdAt || Date.now());
   if(Number.isFinite(born.getTime()) && born<=now) {
     const age=now.getUTCFullYear()-born.getUTCFullYear()-(now.getUTCMonth()<born.getUTCMonth() || (now.getUTCMonth()===born.getUTCMonth() && now.getUTCDate()<born.getUTCDate()) ? 1:0);
     if(age>=0 && age<=130)ageYears=age;
   }
 }
 const input={symptoms,reason,ageYears,gender:['Nam','Nữ','Khác'].includes(patient.gender)?patient.gender:null,vitals, history: cleanText(extras.history || '', patient).slice(0, 12000), examination: cleanText(extras.examination || '', patient).slice(0, 10000), results: (extras.results || []).map(text => cleanText(text, patient).slice(0, 1000)).slice(0, 30)};
 return {input,sourceHash:hash({visitId:String(visit._id),patientId:String(visit.patientId),doctorId:String(visit.doctorId||''),input}),hasSymptoms:Boolean(symptoms.trim())};
}
function config() {
 const key=String(process.env.GEMINI_API_KEY||'').trim();
 const model=String(process.env.GEMINI_MODEL||'gemini-3.8-flash').trim();
 const enabled=process.env.AI_DEMO_ENABLED==='true';
 const validModel=/^gemini-[a-z0-9.-]{1,80}$/.test(model);
 return {key,model,enabled,ready:enabled && Boolean(key) && validModel,validModel};
}
const listSchema=(max=8)=>({type:'array',maxItems:max,items:{type:'string',maxLength:400}});
const OUTPUT_SCHEMA={type:'object',additionalProperties:false,properties:{
 caseSummary:{type:'string',maxLength:1200},
 insufficientInformation:{type:'boolean'},
 differentials:{type:'array',maxItems:5,items:{type:'object',additionalProperties:false,properties:{condition:{type:'string',maxLength:150},supportingEvidence:listSchema(5),missingEvidence:listSchema(5),considerations:{type:'string',maxLength:600}},required:['condition','supportingEvidence','missingEvidence','considerations']}},
 additionalQuestions:listSchema(),warningSignsToCheck:listSchema(),limitations:listSchema(6)
},required:['caseSummary','insufficientInformation','differentials','additionalQuestions','warningSignsToCheck','limitations']};
function validateOutput(value) {
 const invalid=()=>fail(502,'AI_INVALID_RESPONSE','Gemini trả kết quả chưa đúng cấu trúc. Chưa lưu kết quả này; bạn có thể tạo yêu cầu mới.');
 const keys=(obj,allowed)=>obj && typeof obj==='object' && !Array.isArray(obj) && Object.keys(obj).length===allowed.length && Object.keys(obj).every(k=>allowed.includes(k));
 const text=(v,max)=>typeof v==='string' && v.trim().length>0 && v.length<=max;
 const list=(v,max)=>Array.isArray(v) && v.length<=max && v.every(item=>text(item,400));
 if(!keys(value,Object.keys(OUTPUT_SCHEMA.properties)) || !text(value.caseSummary,1200) || typeof value.insufficientInformation!=='boolean' || !Array.isArray(value.differentials) || value.differentials.length>5 || !list(value.additionalQuestions,8) || !list(value.warningSignsToCheck,8) || !list(value.limitations,6) || !value.limitations.length)invalid();
 for(const item of value.differentials) if(!keys(item,['condition','supportingEvidence','missingEvidence','considerations']) || !text(item.condition,150) || !list(item.supportingEvidence,5) || !item.supportingEvidence.length || !list(item.missingEvidence,5) || !text(item.considerations,600))invalid();
 if(!value.insufficientInformation && !value.differentials.length)invalid();
 return value;
}
module.exports={AiError,fail,hash,snapshot,config,OUTPUT_SCHEMA,validateOutput,PROMPT_VERSION,VITAL_KEYS};
