process.env.JWT_SECRET='QA_ONLY_AUTH_INTEGRATION_SECRET_2026_NO_REAL_DATABASE';
const assert=require('node:assert/strict');
const mongoose=require('../node_modules/mongoose');
mongoose.connect=async()=>{throw new Error('Real DB access forbidden');};
const app=require('../app');
const {install}=require('./memory-store.cjs');
const {stores}=install(Object.values(mongoose.models));
const {User,Patient,Doctor,Visit,Booking,LabTest,LabOrder,BillingInvoice:Invoice,BillingPayment:Payment,CareMedicine:Medicine,CarePrescription:Prescription,CareImagingService:ImagingService,CareImagingOrder:ImagingOrder}=mongoose.models;
let server,base,checks=0,admin,cashier,doctorToken;
async function call(method,url,body,status=200,token=admin){
 const response=await fetch(`${base}/api${url}`,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const result=await response.json(); assert.equal(response.status,status,`${method} ${url}: ${JSON.stringify(result)}`);checks++;return result;
}
async function account(phone,role){const x=await require('./accountFixture.cjs')({fullName:`QA ${role}`,phoneNumber:phone,password:'QAbilling123'});await call('POST','/auth/change-first-password',{newPassword:'QAbillingChanged'},200,x.data);await User.updateOne({_id:x.user.id},{$set:{role}});return x;}
const key=name=>`billing_request_${name}_0000000000`;
async function main(){
 server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));base=`http://127.0.0.1:${server.address().port}`;
 const a=await account('0999910001','Admin');admin=a.data;
 const c=await account('0999910002','Cashier');cashier=c.data;
 const d=await account('0999910003','Doctor');doctorToken=d.data;
 const patient=await Patient.create({fullName:'Bệnh nhân viện phí QA',gender:'Nam'});
 const doctor=await Doctor.create({doctorCode:'BS_BILL',fullName:'Bác sĩ QA',specialty:'Khoa QA'});
 const makeVisit=status=>Visit.create({patientId:patient._id,doctorId:doctor._id,reason:'Dữ liệu viện phí QA',status:status||'completed'});
 const visit=await makeVisit();const vid=String(visit._id);
 const test=await LabTest.create({testCode:'BILL_LAB',testName:'Xét nghiệm QA',resultType:'numeric',unit:'đơn vị',referenceMin:0,referenceMax:10,price:50000});
 const lab=await LabOrder.create({visitId:visit._id,patientId:patient._id,doctorId:doctor._id,labTestId:test._id,testSnapshot:{testCode:test.testCode,testName:test.testName,resultType:'numeric',unit:'đơn vị',referenceMin:0,referenceMax:10,price:50000}});
 const cancelledLab=await LabOrder.create({visitId:visit._id,patientId:patient._id,doctorId:doctor._id,labTestId:test._id,testSnapshot:{testCode:test.testCode,testName:'Đã hủy QA',resultType:'text',price:999999},status:'cancelled'});
 const service=await ImagingService.create({code:'BILL_IMG',name:'Hình ảnh QA',modality:'QA',price:75000});
 const image=await ImagingOrder.create({visitId:visit._id,patientId:patient._id,doctorId:doctor._id,serviceId:service._id,service:{code:'BILL_IMG',name:'Hình ảnh QA',modality:'QA',price:75000}});
 const medicine=await Medicine.create({code:'BILL_MED',name:'Thuốc QA',unit:'viên',price:2000});
 await Prescription.create({_id:visit._id,visitId:visit._id,patientId:patient._id,doctorId:doctor._id,treatmentPlan:'Dữ liệu QA',status:'issued',lines:[{medicineId:medicine._id,medicine:{code:medicine.code,name:medicine.name,unit:'viên',price:2000},quantity:3,dosage:'QA'}]});
 await call('GET','/billing/visits',undefined,401,null);
 const missing=(await call('GET',`/billing/visits/${vid}`)).data;assert.equal(missing.quote.consultationFee,null);assert.equal(missing.quote.canCreate,false);
 await call('POST',`/billing/visits/${vid}/estimate`,{discount:0},400,cashier);
 await call('POST',`/billing/visits/${vid}/estimate`,{consultationFee:-1},400,cashier);
 await call('POST',`/billing/visits/${vid}/estimate`,{consultationFee:'100000'},400,cashier);
 await call('POST',`/billing/visits/${vid}/estimate`,{consultationFee:100000,discount:1.5,discountReason:'QA'},400,cashier);
 await call('POST',`/billing/visits/${vid}/estimate`,{consultationFee:100000,discount:1},400,cashier);
 await call('POST',`/billing/visits/${vid}/estimate`,{consultationFee:100000,discount:9999999,discountReason:'QA'},400,cashier);
 const body={consultationFee:100000,discount:1000,discountReason:'Giảm phí QA'};
 const quote=(await call('POST',`/billing/visits/${vid}/estimate`,body,200,cashier)).data;
 assert.equal(quote.subtotal,231000);assert.equal(quote.total,230000);assert.equal(quote.items.length,4);assert.ok(!quote.items.some(x=>String(x.sourceId)===String(cancelledLab._id)));
 // Editing catalog prices never changes the prices already stored on clinical orders.
 await LabTest.updateOne({_id:test._id},{$set:{price:999999}});await Medicine.updateOne({_id:medicine._id},{$set:{price:999999}});await ImagingService.updateOne({_id:service._id},{$set:{price:999999}});
 assert.equal((await call('POST',`/billing/visits/${vid}/estimate`,body)).data.sourceHash,quote.sourceHash);
 await call('POST',`/billing/visits/${vid}/invoices`,{...body,expectedSourceHash:quote.sourceHash,requestId:key('doctor')},403,doctorToken);
 await call('POST',`/billing/visits/${vid}/invoices`,{...body,total:1,expectedSourceHash:quote.sourceHash,requestId:key('tamper')},400,cashier);
 await call('POST',`/billing/visits/${vid}/invoices`,{...body,expectedSourceHash:'a'.repeat(64),requestId:key('stale')},409,cashier);
 const creation={...body,expectedSourceHash:quote.sourceHash,requestId:key('create')};
 const invoice=(await call('POST',`/billing/visits/${vid}/invoices`,creation,201,cashier)).data;
 assert.equal(invoice.total,230000);assert.equal(invoice.createdByUserId,c.user.id);assert.equal(invoice.items.length,4);
 const repeated=(await call('POST',`/billing/visits/${vid}/invoices`,creation,200,cashier)).data;assert.equal(repeated._id,invoice._id);assert.equal(stores.get(Invoice).length,1);
 await call('POST',`/billing/visits/${vid}/invoices`,{...creation,requestId:key('duplicate')},409,cashier);
 await call('PATCH',`/lab-orders/${lab._id}/cancel`,{expectedVersion:0,reason:'QA'},409);
 await call('POST',`/care/imaging-orders/${image._id}/cancel`,{expectedVersion:0,reason:'QA'},409);
 assert.equal((await LabOrder.findById(lab._id).lean()).status,'pending');
 const pay={amount:230000,method:'cash',reference:'',note:'Đã nhận tiền QA',expectedVersion:0,requestId:key('pay')};
 await call('POST',`/billing/invoices/${invoice._id}/payments`,{...pay,amount:1},400,cashier);
 await call('POST',`/billing/invoices/${invoice._id}/payments`,{...pay,method:'bank_transfer'},400,cashier);
 await call('POST',`/billing/invoices/${invoice._id}/payments`,{...pay,expectedVersion:9},409,cashier);
 assert.equal(stores.get(Payment).length,0);
 const paid=(await call('POST',`/billing/invoices/${invoice._id}/payments`,pay,201,cashier)).data;
 assert.equal(paid.status,'paid');assert.equal(paid.payment.recordedByUserId,c.user.id);
 assert.equal((await call('POST',`/billing/invoices/${invoice._id}/payments`,pay,200,cashier)).data.payment._id,paid.payment._id);
 await call('POST',`/billing/invoices/${invoice._id}/payments`,{...pay,requestId:key('second_pay')},409,cashier);
 await call('POST',`/billing/invoices/${invoice._id}/cancel`,{expectedVersion:1,reason:'QA'},409,cashier);
 await call('PATCH',`/lab-orders/${lab._id}/cancel`,{expectedVersion:0,reason:'QA'},409);
 assert.equal(stores.get(Payment).length,1);
 assert.equal((await call('GET',`/billing/invoices/${invoice._id}`)).data.items[1].unitPrice,50000);
 // Cancelling an unpaid invoice frees the visit for a new invoice while preserving the cancelled copy.
 const v2=await makeVisit(),v2id=String(v2._id);const q2=(await call('POST',`/billing/visits/${v2id}/estimate`,{consultationFee:50000})).data;
 const inv2=(await call('POST',`/billing/visits/${v2id}/invoices`,{consultationFee:50000,expectedSourceHash:q2.sourceHash,requestId:key('cancel_create')},201,cashier)).data;
 await call('POST',`/billing/invoices/${inv2._id}/cancel`,{expectedVersion:0,reason:'Tính lại phí QA'},200,cashier);
 await call('POST',`/billing/invoices/${inv2._id}/payments`,{...pay,amount:50000,requestId:key('cancelled_pay')},409,cashier);
 const new2=(await call('POST',`/billing/visits/${v2id}/invoices`,{consultationFee:50000,expectedSourceHash:q2.sourceHash,requestId:key('recreate')},201,cashier)).data;
 assert.notEqual(new2.code,inv2.code);assert.equal((await call('GET',`/billing/visits/${v2id}`)).data.invoices.length,2);
 // A transaction failure must not leave a payment without a matching paid invoice.
 const original=Invoice.collection.findOneAndUpdate;Invoice.collection.findOneAndUpdate=async()=>{throw new Error('QA simulated invoice write failure');};
 const before=stores.get(Payment).length;
 await call('POST',`/billing/invoices/${new2._id}/payments`,{...pay,amount:50000,requestId:key('rollback')},500,cashier);
 Invoice.collection.findOneAndUpdate=original;assert.equal(stores.get(Payment).length,before);assert.equal((await Invoice.findById(new2._id).lean()).status,'unpaid');
 // Two different requests racing for the same invoice cannot both collect money.
 const racing=await Promise.all([0,1].map(i=>fetch(`${base}/api/billing/invoices/${new2._id}/payments`,{method:'POST',headers:{Authorization:`Bearer ${cashier}`,'Content-Type':'application/json'},body:JSON.stringify({...pay,amount:50000,requestId:key('race'+i)})})));
 assert.deepEqual(racing.map(r=>r.status).sort(),[201,409]);checks+=2;assert.equal(stores.get(Payment).length,before+1);
 const zero=await makeVisit(),zid=String(zero._id);const zq=(await call('POST',`/billing/visits/${zid}/estimate`,{consultationFee:0})).data;
 const zi=(await call('POST',`/billing/visits/${zid}/invoices`,{consultationFee:0,expectedSourceHash:zq.sourceHash,requestId:key('zero_create')},201,cashier)).data;
 await call('POST',`/billing/invoices/${zi._id}/payments`,{...pay,amount:0,requestId:key('zero_bad')},400,cashier);
 await call('POST',`/billing/invoices/${zi._id}/payments`,{...pay,amount:0,method:'no_charge',requestId:key('zero_pay')},201,cashier);
 const progress=await makeVisit('in_progress');const pq=(await call('POST',`/billing/visits/${progress._id}/estimate`,{consultationFee:1000})).data;
 assert.equal(pq.canCreate,false);await call('POST',`/billing/visits/${progress._id}/invoices`,{consultationFee:1000,expectedSourceHash:pq.sourceHash,requestId:key('unfinished')},409,cashier);
 // A visit linked to a booking must use the booking fee, including zero fees.
 const fixed=await makeVisit();const book=await Booking.create({patientProfileId:String(patient._id),patientName:patient.fullName,doctorId:doctor._id,doctorName:doctor.fullName,date:new Date(),scheduleSession:'MORNING',queueNumber:1,price:123000,visitId:fixed._id});await Visit.updateOne({_id:fixed._id},{$set:{bookingId:book._id}});
 await call('POST',`/billing/visits/${fixed._id}/estimate`,{consultationFee:1},400,cashier);
 assert.equal((await call('POST',`/billing/visits/${fixed._id}/estimate`,{})).data.total,123000);
 assert.equal((await call('GET','/billing/invoices?status=paid&page=1&limit=20')).data.length,3);
 console.log(JSON.stringify({outcome:'PASS',checks,totals:'100000 khám + 50000 xét nghiệm + 75000 hình ảnh + 3×2000 thuốc - 1000 giảm = 230000',claims:['stored prices','paid/unpaid/cancelled','no duplicate invoice','idempotent full payment','cashier permissions and real actor ID','zero fee and booking fee','transaction rollback','source cancellations blocked after invoicing','concurrent duplicate payment'],invoices:stores.get(Invoice).length,payments:stores.get(Payment).length,actualDatabaseConnections:0}));
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{server?.closeAllConnections();server?.close();});
