process.env.JWT_SECRET='QA_ONLY_AUTH_INTEGRATION_SECRET_2026_NO_REAL_DATABASE';
process.env.AI_DEMO_ENABLED='true';process.env.GEMINI_API_KEY='QA_FAKE_KEY_NEVER_SENT_TO_GOOGLE';process.env.GEMINI_MODEL='gemini-3.8-flash';
const assert=require('node:assert/strict'),mongoose=require('../node_modules/mongoose');
mongoose.connect=async()=>{throw new Error('Real DB access forbidden');};
const app=require('../app'),A=require('../utils/aiDiagnosis'),jobs=require('../services/aiJobs');
const {stores}=require('./memory-store.cjs').install(Object.values(mongoose.models));
const {User,Patient,Doctor,Visit,AiSuggestion,ClinicalRecord,CarePrescription:Prescription}=mongoose.models;
const originalFetch=global.fetch;let mode='success',calls=0,requests=[],releaseProvider;
const output={caseSummary:'Phân tích dữ liệu giả lập dùng trong kiểm tra phần mềm.',insufficientInformation:true,differentials:[{condition:'Khả năng mô phỏng A',supportingEvidence:['Triệu chứng được cung cấp trong ca giả lập.'],missingEvidence:['Cần bổ sung thông tin theo bài tập.'],considerations:'Kết quả giả lập để kiểm tra phần mềm.'}],additionalQuestions:['Thời gian xuất hiện triệu chứng trong bài tập?'],warningSignsToCheck:[],limitations:['Ca mô phỏng; không sử dụng trong khám chữa bệnh thực tế.']};
global.fetch=async(url,options)=>{
 if(!String(url).startsWith('https://generativelanguage.googleapis.com/')) { if(!/^http:\/\/127\.0\.0\.1:/.test(String(url)))throw new Error('External network forbidden in AI tests');return originalFetch(url,options); }
 calls++;requests.push({url:String(url),options});
 if(mode==='hold')await new Promise(resolve=>{releaseProvider=resolve;});
 if(['quota','key','notfound'].includes(mode))return new Response('{}',{status:{quota:429,key:403,notfound:404}[mode]});
 if(mode==='timeout')throw Object.assign(new Error('QA timeout'),{name:'AbortError'});
 if(mode==='blocked')return Response.json({promptFeedback:{blockReason:'SAFETY'}});
 const text=mode==='broken'?'not json':JSON.stringify(mode==='invalid'?{...output,confidence:99}:output);
 return Response.json({modelVersion:'gemini-3.8-flash-test',candidates:[{finishReason:mode==='partial'?'MAX_TOKENS':'STOP',content:{parts:[{thought:true,text:'INTERNAL_NOT_FOR_DISPLAY'},{text}]}}]});
};
let server,base,checks=0,admin;
async function call(method,path,body,status=200,token=admin){
 const response=await fetch(`${base}/api${path}`,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await response.json();assert.equal(response.status,status,`${method} ${path}: ${JSON.stringify(data)}`);checks++;return data;
}
async function account(phone,role){const x=await require('./accountFixture.cjs')({fullName:`QA ${role}`,phoneNumber:phone,password:'QAAIOnly123'});await call('POST','/auth/change-first-password',{newPassword:'QAAIChanged123'},200,x.data);await User.updateOne({_id:x.user.id},{$set:{role}});return x;}
async function main(){
 server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));base=`http://127.0.0.1:${server.address().port}`;
 admin=(await account('0999920001','Admin')).data;
 const owner=await account('0999920002','Doctor'),other=await account('0999920003','Doctor'),cashier=await account('0999920004','Cashier'),customer=await account('0999920005','User');
 const doctor=await Doctor.create({userId:owner.user.id,doctorCode:'AI_QA',fullName:'Bác sĩ bí mật QA',specialty:'Khoa QA'});
 const patient=await Patient.create({fullName:'Tên bí mật QA',phone:'0999920010',cccd:'000000000001',email:'private-ai@example.invalid',gender:'Nam',dateOfBirth:'2000-01-01'});
 const makeVisit=(symptoms='Triệu chứng giả lập')=>Visit.create({patientId:patient._id,doctorId:doctor._id,status:'in_progress',reason:'Ca mô phỏng',symptoms,vitals:{temperature:37.5,spo2:99}});
 const visit=await makeVisit('Ho trong bài tập. Tên bí mật QA 0999920010 000000000001 private-ai@example.invalid');
 const root=`/ai/visits/${visit._id}/suggestions`;
 await call('GET',root,undefined,401,null);for(const token of [customer.data,cashier.data,other.data])await call('GET',root,undefined,403,token);
 const ctx=(await call('GET',root,undefined,200,owner.data)).data;
 assert.equal(ctx.configuration.ready,true);assert.equal(ctx.configuration.canGenerate,true);assert.equal(ctx.input.vitals.temperature,37.5);assert.equal(ctx.input.fullName,undefined);assert.equal(ctx.configuration.key,undefined);
 for(const secret of [patient.fullName,patient.phone,patient.cccd,patient.email])assert.ok(!JSON.stringify(ctx.input).includes(secret));
 const post=(key='normal',hash=ctx.sourceHash)=>({requestId:`ai_qa_${key}_000000000000000`,expectedSourceHash:hash,syntheticAcknowledged:true});
 await call('POST',root,{...post(),syntheticAcknowledged:false},400,owner.data);await call('POST',root,{...post(),symptoms:'client injection'},400,owner.data);
 delete process.env.GEMINI_API_KEY;await call('POST',root,post(),503,owner.data);assert.equal(calls,0);assert.equal(stores.get(AiSuggestion).length,0);process.env.GEMINI_API_KEY='QA_FAKE_KEY_NEVER_SENT_TO_GOOGLE';
 process.env.AI_DEMO_ENABLED='false';await call('POST',root,post(),503,owner.data);process.env.AI_DEMO_ENABLED='true';
 await call('POST',root,post('stale','a'.repeat(64)),409,owner.data);assert.equal(calls,0);
 mode='hold';const row=(await call('POST',root,post(),201,owner.data)).data;assert.equal(row.status,'pending');
 assert.equal((await call('POST',root,post(),200,owner.data)).data._id,row._id);assert.equal(calls,1);
 await call('POST',root,post('different'),409,owner.data);assert.equal(stores.get(AiSuggestion).length,1);await call('GET',`${root}/${row._id}`,undefined,403,other.data);
 releaseProvider();await jobs.idle();
 const complete=(await call('GET',`${root}/${row._id}`,undefined,200,owner.data)).data;assert.equal(complete.status,'completed');assert.equal(complete.stale,false);assert.deepEqual(complete.output,output);assert.equal(complete.requestedByUserId,owner.user.id);
 const sent=requests[0];assert.ok(sent.url.endsWith('/gemini-3.8-flash:generateContent'));assert.equal(sent.options.headers['x-goog-api-key'],process.env.GEMINI_API_KEY);
 assert.equal(JSON.parse(sent.options.body).generationConfig.responseFormat.text.mimeType,'APPLICATION_JSON');
 for(const secret of [patient.fullName,patient.phone,patient.cccd,patient.email,String(visit._id),String(patient._id),String(doctor._id),process.env.GEMINI_API_KEY])assert.ok(!sent.options.body.includes(secret),secret);
 assert.equal(stores.get(ClinicalRecord).length,0);assert.equal(stores.get(Prescription).length,0);assert.equal((await Visit.findById(visit._id).lean()).status,'in_progress');
 await Visit.updateOne({_id:visit._id},{$set:{symptoms:'Triệu chứng giả lập vừa thay đổi'}});assert.equal((await call('GET',`${root}/${row._id}`,undefined,200,owner.data)).data.stale,true);
 for(const [fault,code] of [['quota','AI_QUOTA_EXCEEDED'],['key','AI_KEY_REJECTED'],['notfound','AI_MODEL_UNAVAILABLE'],['timeout','AI_TIMEOUT'],['blocked','AI_BLOCKED'],['broken','AI_INVALID_RESPONSE'],['invalid','AI_INVALID_RESPONSE'],['partial','AI_INCOMPLETE_RESPONSE']]){
   const v=await makeVisit(),path=`/ai/visits/${v._id}/suggestions`,context=(await call('GET',path)).data;
   mode=fault;for(const value of stores.get(AiSuggestion))value.createdAt=new Date(Date.now()-120000);
   const created=(await call('POST',path,post(fault,context.sourceHash),201)).data;await jobs.idle();
   const failed=(await call('GET',`${path}/${created._id}`)).data;assert.equal(failed.status,'failed');assert.equal(failed.errorCode,code);assert.equal(failed.output,undefined);assert.equal(failed.active,false);assert.ok(!JSON.stringify(failed).includes('QA_FAKE_KEY'));
 }
 mode='success';const empty=await makeVisit(''),er=`/ai/visits/${empty._id}/suggestions`,ec=(await call('GET',er)).data;assert.equal(ec.configuration.canGenerate,false);const before=calls;await call('POST',er,post('empty',ec.sourceHash),409);assert.equal(calls,before);
 await Visit.updateOne({_id:visit._id},{$set:{status:'completed'}});const ended=(await call('GET',root)).data;assert.equal(ended.configuration.canGenerate,false);await call('POST',root,post('ended',ended.sourceHash),409);
 const changedPatient=await Patient.create({fullName:'Ca giả lập khác QA',gender:'Khác'});await Visit.updateOne({_id:visit._id},{$set:{patientId:changedPatient._id}});await call('GET',`${root}/${row._id}`,undefined,409);await Visit.updateOne({_id:visit._id},{$set:{patientId:patient._id}});
 const orphan=await makeVisit(),or=`/ai/visits/${orphan._id}/suggestions`,oc=(await call('GET',or)).data;
 const pending=await AiSuggestion.create({visitId:orphan._id,patientId:patient._id,doctorId:doctor._id,requestedByUserId:owner.user.id,model:'gemini-3.8-flash',promptVersion:A.PROMPT_VERSION,syntheticAcknowledged:true,requestId:'orphan_qa_0000000000000000',sourceHash:oc.sourceHash,inputSnapshot:oc.input,deadlineAt:new Date(Date.now()-1000)});
 const expired=(await call('GET',`${or}/${pending._id}`)).data;assert.equal(expired.status,'failed');assert.equal(expired.errorCode,'AI_JOB_EXPIRED');assert.equal(expired.active,false);
 assert.throws(()=>A.validateOutput({...output,confidence:99}),e=>e.code==='AI_INVALID_RESPONSE');
 const release1=jobs.reserve(),release2=jobs.reserve();assert.throws(()=>jobs.reserve(),e=>e.code==='AI_BUSY');release1();release2();
 console.log(JSON.stringify({outcome:'PASS',checks,providerCalls:calls,actualGoogleCalls:0,actualDatabaseConnections:0,claims:['doctor ownership and admin access','missing configuration','explicit synthetic case acknowledgment','no PII/IDs/key in provider body','async pending and persisted output','idempotency and active job limit','strict JSON validation','provider errors','stale-input detection','no clinical auto-write','restart expiry']}));
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{releaseProvider?.();await jobs.idle();global.fetch=originalFetch;server?.closeAllConnections();server?.close();});
