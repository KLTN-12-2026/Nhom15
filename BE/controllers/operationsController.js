const crypto = require('node:crypto');
const C = require('../utils/care');
const { Settings, Notification, ActivityLog } = require('../models/Operations');
const report = require('../services/reportService');
const docs = require('../services/documentExport');
const { Invoice, Payment } = require('../models/BillingModels');
exports.dashboard = C.action(async (req, res) => { const data = await report.build(req.query); const sourceHash = crypto.createHash('sha256').update(JSON.stringify({ ...data, generatedAt: undefined })).digest('hex'); res.json({ data: { ...data, sourceHash } }); });
exports.export = C.action(async (req, res) => {
  const { expectedHash, ...query } = req.query; const type = C.choice(query.type || 'activity', Object.keys(docs.labels), 'Loại báo cáo'), format = C.choice(query.format || 'xlsx', ['xlsx', 'pdf'], 'Định dạng');
  const data = await report.build(query), hash = crypto.createHash('sha256').update(JSON.stringify({ ...data, generatedAt: undefined })).digest('hex');
  if (expectedHash && expectedHash !== hash) C.fail('Dữ liệu báo cáo đã thay đổi. Hãy tải lại báo cáo trước khi xuất.', 409);
  const buffer = format === 'xlsx' ? await docs.xlsx(data, type) : await docs.reportPdf(data, type);
  res.set('Content-Type', format === 'xlsx' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'application/pdf');
  res.attachment(`bao-cao-${type}-${data.range.from}-${data.range.to}.${format}`).send(buffer);
});
exports.alerts = C.action(async (req, res) => res.json({ data: await report.stockAlerts() }));
exports.settings = C.action(async (req, res) => res.json({ data: await require('../services/operations').settings() }));
exports.saveSettings = C.action(async (req, res) => {
  C.keys(req.body, ['expectedVersion', 'lowStock', 'nearExpiryDays', 'reminderHours']);
  const expected = C.version(req.body.expectedVersion, true), fields = { lowStock: C.integer(req.body.lowStock, 'Ngưỡng tồn thấp', 0, 1000000), nearExpiryDays: C.integer(req.body.nearExpiryDays, 'Số ngày gần hết hạn', 1, 365), reminderHours: C.integer(req.body.reminderHours, 'Số giờ nhắc trước lịch', 1, 168), updatedBy: req.user._id };
  let data;
  if (expected === null) data = await Settings.create({ _id: 'hospital', ...fields });
  else data = await Settings.findOneAndUpdate({ _id: 'hospital', version: expected }, { $set: fields, $inc: { version: 1 } }, { returnDocument: 'after', runValidators: true }).lean();
  if (!data) C.fail('Thiết lập vừa thay đổi. Vui lòng tải lại.', 409);
  res.json({ data, message: 'Đã lưu ngưỡng cảnh báo và nhắc lịch.' });
});
exports.logs = C.action(async (req, res) => {
  const paging = C.page(req.query, ['from', 'to', 'outcome']), filter = {};
  if (req.query.from || req.query.to) { const r = report.range({ from: req.query.from, to: req.query.to }); filter.createdAt = { $gte: r.start, $lt: r.end }; }
  if (req.query.outcome) filter.outcome = C.choice(req.query.outcome, ['pending', 'success', 'rejected', 'failed'], 'Kết quả thao tác');
  res.json(await C.list(ActivityLog, filter, paging, q => q.populate('actorId', 'fullName role')));
});
exports.notifications = C.action(async (req, res) => {
  const paging = C.page(req.query); const result = await C.list(Notification, { userId: req.user._id }, paging);
  res.json({ ...result, unread: await Notification.countDocuments({ userId: req.user._id, readAt: { $exists: false } }) });
});
exports.readNotice = C.action(async (req, res) => {
  C.keys(req.body, []); const data = await Notification.findOneAndUpdate({ _id: C.id(req.params.id), userId: req.user._id }, { $set: { readAt: new Date() } }, { returnDocument: 'after' }).lean();
  if (!data) C.fail('Không tìm thấy thông báo của bạn.', 404); res.json({ data });
});
async function ownInvoice(req) {
  const invoice = await Invoice.findById(C.id(req.params.id, 'Mã hóa đơn')).lean(); if (!invoice) C.fail('Không tìm thấy hóa đơn.', 404);
  const patient = await C.Patient.findOne({ _id: invoice.patientId, userId: req.user._id }).lean(); if (!patient) C.fail('Không tìm thấy hóa đơn của bạn.', 404);
  return invoice;
}
exports.myInvoices = C.action(async (req, res) => {
  const paging = C.page(req.query), patients = await C.Patient.find({ userId: req.user._id }).select('_id').lean();
  res.json(await C.list(Invoice, { patientId: { $in: patients.map(p => p._id) } }, paging));
});
exports.myInvoice = C.action(async (req, res) => { const invoice = await ownInvoice(req); res.json({ data: { ...invoice, payment: await Payment.findOne({ invoiceId: invoice._id }).lean() } }); });
const downloadReceipt = async (req, res, own) => {
  const invoice = own ? await ownInvoice(req) : await Invoice.findById(C.id(req.params.id, 'Mã hóa đơn')).lean(); if (!invoice) C.fail('Không tìm thấy hóa đơn.', 404);
  const payment = await Payment.findOne({ invoiceId: invoice._id }).lean();
  res.type('pdf').attachment(`${invoice.code}.pdf`).send(await docs.receipt(invoice, payment));
};
exports.receipt = C.action((req, res) => downloadReceipt(req, res, false));
exports.myReceipt = C.action((req, res) => downloadReceipt(req, res, true));

exports.nurseAssignments = C.action(async(req,res)=>{
 const nurses=await require('../models/User').find({role:{$in:['Nurse','HeadNurse']},isLocked:false}).select('fullName role').lean();
 const visits=await C.people(C.Visit.find({status:{$in:['waiting','in_progress']}})).populate('nurseUserId','fullName').sort({createdAt:-1}).limit(200).lean();
 res.json({data:{nurses,visits}});
});
exports.assignNurse = C.action(async(req,res)=>{
 C.keys(req.body,['visitId','nurseUserId','expectedVersion']); const visitId=C.id(req.body.visitId),nurseUserId=C.id(req.body.nurseUserId),expected=C.version(req.body.expectedVersion);
 if(!await require('../models/User').exists({_id:nurseUserId,role:{$in:['Nurse','HeadNurse']},isLocked:false})) C.fail('Không tìm thấy tài khoản điều dưỡng đang hoạt động.',404);
 const data=await C.Visit.findOneAndUpdate({_id:visitId,__v:expected,status:{$in:['waiting','in_progress']}},{$set:{nurseUserId},$inc:{__v:1}},{returnDocument:'after',runValidators:true}).lean();
 if(!data) C.fail('Lượt khám đã thay đổi hoặc kết thúc. Vui lòng tải lại.',409);res.json({data,message:'Đã phân công điều dưỡng cho lượt khám.'});
});
