process.env.JWT_SECRET = 'QA_ONLY_AUTH_INTEGRATION_SECRET_2026_NO_REAL_DATABASE';
// Actual Express/Mongoose, isolated in-memory driver; no .env or real database connection.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mongoose = require('../node_modules/mongoose');
mongoose.connect = async () => { throw new Error('Real DB access forbidden'); };
const app = require('../app');
const { install } = require('./memory-store.cjs');
const { stores } = install(Object.values(mongoose.models));
const { User, Doctor, DoctorSchedule } = mongoose.models;
const C = require('../utils/care');
let server, base, checks = 0;
async function call(method, url, body, expected = 200, token) {
 const response = await fetch(`${base}/api${url}`, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
 const result = await response.json();
 assert.equal(response.status, expected, `${method} ${url} ${JSON.stringify(result)}`); checks++;
 return result;
}
const register = (phone, name) => require('./accountFixture.cjs')({ fullName:name, phoneNumber:phone, password:'QAAuth123' });
const change = token => call('POST','/auth/change-first-password',{newPassword:'QAAuthChanged123'},200,token);
async function main() {
 // The existing QLBV phoneNumber_1 index is unique+sparse. Exercise Mongoose's
 // actual index request so changing the schema cannot reintroduce code 86.
 const originalCreateIndex=User.collection.createIndex;let phoneIndexRequests=0;
 User.collection.createIndex=async(fields,options)=>{
   if (fields.phoneNumber===1 && Object.keys(fields).length===1) {
     phoneIndexRequests++;
     assert.equal(options.unique,true,'Existing phoneNumber_1 requires unique');
     assert.equal(options.sparse,true,'Existing phoneNumber_1 requires sparse');
   }
   return options.name || Object.entries(fields).map(([key,value])=>`${key}_${value}`).join('_');
 };
 try {await User.ensureIndexes();assert.equal(phoneIndexRequests,1);}
 finally {User.collection.createIndex=originalCreateIndex;}
 server=app.listen(0,'127.0.0.1'); await new Promise(resolve=>server.once('listening',resolve)); base=`http://127.0.0.1:${server.address().port}`;
 await call('GET','/auth/accounts',undefined,401);
 await call('GET','/care/visits',undefined,401);
 await call('GET','/doctor/doctor-schedules/time-table',undefined,401);
 await call('GET','/auth/check-token',undefined,401,'mock-token-Admin');
 await call('GET','/auth/check-token',undefined,401,'a.b.c');
 await call('POST','/auth/register',{fullName:{bad:true},phoneNumber:2},400);
 const admin=await register('0999900001','Quản trị QA');
 await User.updateOne({_id:admin.user.id},{$set:{role:'Admin'}});
 await call('GET','/auth/accounts',undefined,403,admin.data); // first-password gate
 await change(admin.data);
 await assert.rejects(User.create({fullName:'Trùng số QA',phoneNumber:'0999900001'}),error=>error.code===11000);
 const login=await call('POST','/auth/login-password',{phoneNumber:'0999900001',password:'QAAuthChanged123'});
 const at=login.data;
 await call('GET','/auth/accounts',undefined,200,at);
 await call('PUT',`/auth/accounts/${admin.user.id}/role`,{role:'User'},409,at);
 await call('PUT',`/auth/accounts/${admin.user.id}/toggle-lock`,{isLocked:true},409,at);
 const first=await register('0999900002','Trùng tên QA'); await change(first.data);
 const second=await register('0999900003','Trùng tên QA'); await change(second.data);
 await call('GET','/auth/accounts',undefined,403,first.data);
 await call('PUT',`/auth/accounts/${first.user.id}/role`,{role:'Admin'},403,first.data);
 const d=(await call('POST','/doctors',{doctorCode:'EXISTING_QA',fullName:'Trùng tên QA',specialty:'Khoa QA',phone:'0999900002'},201,at)).data;
 await call('PUT',`/auth/accounts/${first.user.id}/role`,{role:'Doctor'},400,at);
 assert.equal((await User.findById(first.user.id).lean()).role,'User');
 assert.equal(stores.get(Doctor).length,1);
 await call('PUT',`/auth/accounts/${first.user.id}/role`,{role:'Doctor',doctorId:d._id},200,at);
 await call('PUT',`/auth/accounts/${first.user.id}/role`,{role:'Doctor',doctorId:d._id},200,at);
 assert.equal(stores.get(Doctor).length,1); assert.equal(String((await Doctor.findById(d._id).lean()).userId),first.user.id);
 assert.equal((await call('GET','/auth/check-token',undefined,200,first.data)).data.role,'Doctor'); // old token's role ignored
 await call('PUT',`/auth/accounts/${second.user.id}/role`,{role:'Doctor',doctorId:d._id},409,at);
 assert.equal((await User.findById(second.user.id).lean()).role,'User');
 await call('PUT',`/auth/accounts/${second.user.id}/role`,{role:'Doctor',specialty:'Khoa khác QA'},200,at);
 const d2=await Doctor.findOne({userId:second.user.id}).lean(); assert.ok(d2); assert.notEqual(String(d2._id),d._id);
 await call('PUT',`/auth/accounts/${second.user.id}/role`,{role:'HeadDoctor'},200,at);
 assert.equal(stores.get(Doctor).length,2);
 const today=C.todayVN();
 await DoctorSchedule.create({doctorId:d._id,workDate:today,shift:'MORNING',roomName:'QA1',timeSlots:[],maxPatientsPerShift:10});
 await DoctorSchedule.create({doctorId:d2._id,workDate:today,shift:'MORNING',roomName:'QA2',timeSlots:[],maxPatientsPerShift:10});
 const own=(await call('GET','/doctor/doctor-schedules/time-table',undefined,200,first.data)).data;
 assert.equal(own.length,1); assert.equal(own[0].doctorId._id,d._id);
 await call('POST','/care/medicines',{},403,first.data);
 await call('POST','/lab-tests',{},403,first.data);
 await call('PUT',`/auth/accounts/${first.user.id}/toggle-lock`,{isLocked:true},200,at);
 await call('GET','/care/visits',undefined,401,first.data);
 await call('GET','/doctor/doctor-schedules',undefined,401,first.data);
 await call('POST','/auth/change-first-password',{newPassword:'QAChangedAgain'},404,first.data);
 await call('PUT',`/auth/accounts/${first.user.id}/toggle-lock`,{isLocked:false},200,at);
 await call('PUT',`/auth/accounts/${first.user.id}/role`,{role:'User'},200,at);
 assert.equal(stores.get(Doctor).length,2);
 await call('GET','/doctor/doctor-schedules',undefined,403,first.data);
 await call('GET','/care/visits',undefined,403,first.data);
 const customer=await register('0999900006','Khách hàng khác QA'); await change(customer.data);
 const profile=(await call('POST','/patients/patient-profiles',{fullName:'Hồ sơ riêng QA',gender:'MALE'},201,first.data)).data;
 await call('GET',`/booking/by-profile?patientProfileId=${profile._id}`,undefined,404,customer.data);
 await call('POST','/booking',{patientProfileId:profile._id},404,customer.data);
 await call('POST','/booking',{patientProfileId:profile._id},401);
 await call('GET','/booking/by-profile',undefined,400,first.data); // missing profile rejected, never lists everyone
 await call('POST','/booking',{patientProfileId:'GUEST_PROFILE',patientName:'Khách QA',phoneNumber:'0999900004',doctorId:d._id,date:today,requestId:'guest_auth_00000000001'},201);
 await call('GET','/booking',undefined,403,first.data);
 const ph=await register('0999900005','Dược sĩ QA'); await change(ph.data);
 await call('PUT',`/auth/accounts/${ph.user.id}/role`,{role:'Pharmacist'},200,at);
 await call('POST','/care/medicines',{code:'QA_AUTH',name:'Dữ liệu QA',unit:'viên',price:10,isActive:true},201,ph.data);
 await call('POST','/care/visits/000000000000000000000001/start',{},403,ph.data);
 await call('POST','/auth/login-password',{phoneNumber:'0999900002',password:'wrong'},401);
 // Classify failures without exposing database URIs, password values or tokens.
 const oldTx=C.tx, oldError=console.error, logs=[];
 console.error=(...args)=>logs.push(args.join(' '));
 try {
   for (const [fault,status,code] of [
     [Object.assign(new Error('E11000 private-email-value'),{code:11000,keyPattern:{email:1}}),409,'ROLE_PROFILE_DUPLICATE'],
     [Object.assign(new Error('not allowed'),{code:13}),503,'ROLE_DATABASE_PERMISSION'],
     [Object.assign(new Error('replica set required'),{code:20}),503,'ROLE_TRANSACTION_UNSUPPORTED'],
     [Object.assign(new Error('stale save'),{name:'VersionError'}),409,'ROLE_PROFILE_CHANGED'],
     [new Error('connect mongodb+srv://QA:PRIVATE_PASSWORD@qa.invalid/db Bearer PRIVATE_TOKEN password=PRIVATE_VALUE'),500,'ROLE_UPDATE_FAILED']
   ]) {
     C.tx=async()=>{throw fault;};
     const rejected=await call('PUT',`/auth/accounts/${customer.user.id}/role`,{role:'Nurse'},status,at);
     assert.equal(rejected.code,code);assert.match(rejected.reference,/^[A-F0-9]{12}$/);
     assert.ok(!JSON.stringify(rejected).includes('PRIVATE_'));
   }
   C.tx=oldTx;
   // A legacy account missing a required phone must return a clear error and roll back Doctor creation.
   const legacy=await register('0999900007','Hồ sơ cũ QA');
   const savedUser=stores.get(User).find(row=>String(row._id)===legacy.user.id);delete savedUser.phoneNumber;
   const beforeDoctors=stores.get(Doctor).length;
   const invalid=await call('PUT',`/auth/accounts/${legacy.user.id}/role`,{role:'Doctor',specialty:'Khoa QA'},400,at);
   assert.equal(invalid.code,'ROLE_PROFILE_INVALID');assert.match(invalid.message,/số điện thoại tài khoản/);
   assert.equal(stores.get(Doctor).length,beforeDoctors);assert.equal((await User.findById(legacy.user.id).lean()).role,'User');
   assert.ok(!logs.join(' ').includes('PRIVATE_'));assert.ok(!logs.join(' ').includes('private-email-value'));
 } finally { C.tx=oldTx;console.error=oldError; }
 // A partially merged route without session middleware must not throw on req.user.
 const bareApp=require('../node_modules/express')();bareApp.use(require('../node_modules/express').json());
 bareApp.put('/role/:userId',require('../controllers/authController').updateUserRole);
 const bareServer=bareApp.listen(0,'127.0.0.1');await new Promise(resolve=>bareServer.once('listening',resolve));
 try {
   const bareUrl=`http://127.0.0.1:${bareServer.address().port}/role/${customer.user.id}`;
   for(const [token,status] of [[null,401],[customer.data,403],[at,200]]) {
     const response=await fetch(bareUrl,{method:'PUT',headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},body:JSON.stringify({role:'User'})});
     const value=await response.json();assert.equal(response.status,status,JSON.stringify(value));checks++;
   }
 } finally {bareServer.closeAllConnections();bareServer.close();}
 // Tokens with expired exp, even correctly signed, are refused.
 const encode=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
 const h=encode({alg:'HS256',typ:'JWT'}),b=encode({id:admin.user.id,role:'Admin',exp:Math.floor(Date.now()/1000)-1});
 const sig=crypto.createHmac('sha256',process.env.JWT_SECRET||'Hospital_Medical_Smart_2026').update(`${h}.${b}`).digest('base64url');
 await call('GET','/auth/check-token',undefined,401,`${h}.${b}.${sig}`);
 console.log(JSON.stringify({outcome:'PASS',checks,claims:['login/change password','admin-only account API','explicit Doctor link; same names distinct','no duplicate doctor on retry','own doctor timetable','locked/demoted account rejected with old JWT','patient booking ownership','public guest booking','pharmacist role'],actualDatabaseConnections:0}));
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{server?.closeAllConnections();server?.close();});
