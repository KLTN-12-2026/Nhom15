const C = require('../utils/care');
const access = require('../utils/clinicalAccess');
const { PatientHistory, Prescription, FollowUp, ImagingOrder } = require('../models/CareModels');
const ClinicalRecord = require('../models/ClinicalRecord');
const LabOrder = require('../models/LabOrder');
const { Booking, completeLinkedBooking } = require('../utils/bookingVisits');
const { validateVitals } = require('../utils/visitValidation');

const historyFields = ['medicalHistory', 'allergiesStatus', 'allergies', 'chronicStatus', 'chronicConditions', 'familyHistory', 'notes'];
const historySnapshot = record => Object.fromEntries(historyFields.map(key => [key, record[key]]));
exports.getHistory = C.action(async (req, res) => {
  const patientId = C.id(req.params.patientId, 'Mã bệnh nhân');
  await access.assertPatient(req.user, patientId);
  const patient = await C.Patient.findById(patientId).lean();
  if (!patient) C.fail('Không tìm thấy bệnh nhân.', 404);
  res.json({ data: await PatientHistory.findById(patientId).lean(), patient });
});
exports.saveHistory = C.action(async (req, res) => {
  const patientId = C.id(req.params.patientId, 'Mã bệnh nhân');
  await access.assertPatient(req.user, patientId);
  C.keys(req.body, [...historyFields, 'expectedVersion', 'correctionReason']);
  const expected = C.version(req.body.expectedVersion, true);
  const fields = {
    medicalHistory: C.text(req.body.medicalHistory, 'Tiền sử bệnh', 5000),
    allergiesStatus: C.choice(req.body.allergiesStatus, ['unknown', 'none', 'known'], 'Thông tin dị ứng'),
    allergies: C.strings(req.body.allergies, 'Danh sách dị ứng'),
    chronicStatus: C.choice(req.body.chronicStatus, ['unknown', 'none', 'known'], 'Thông tin bệnh nền'),
    chronicConditions: C.strings(req.body.chronicConditions, 'Danh sách bệnh nền'),
    familyHistory: C.text(req.body.familyHistory, 'Tiền sử gia đình'), notes: C.text(req.body.notes, 'Ghi chú')
  };
  for (const [status, list] of [[fields.allergiesStatus, fields.allergies], [fields.chronicStatus, fields.chronicConditions]]) {
    if ((status === 'known') !== (list.length > 0)) C.fail('Chọn trạng thái phù hợp và nhập danh sách dị ứng hoặc bệnh nền tương ứng.');
  }
  const reason = C.text(req.body.correctionReason, 'Lý do cập nhật', 1000, expected !== null);
  const data = await C.tx([PatientHistory], async session => {
    const patient = await C.Patient.findOneAndUpdate({ _id: patientId }, { $inc: { __v: 1 } }, { session, returnDocument: 'after' }).lean();
    if (!patient) C.fail('Không tìm thấy bệnh nhân.', 404);
    const previous = await PatientHistory.findById(patientId).session(session).lean();
    C.matchVersion(previous, expected);
    if (!previous) return (await PatientHistory.create([{ _id: patientId, patientId, ...fields }], { session }))[0].toObject();
    if (JSON.stringify(historySnapshot(previous)) === JSON.stringify(fields)) C.fail('Chưa có nội dung thay đổi để lưu.');
    return PatientHistory.findOneAndUpdate({ _id: patientId, version: expected }, {
      $set: fields, $inc: { version: 1 }, $push: { history: C.recordChange(historySnapshot(previous), reason) }
    }, { session, returnDocument: 'after', runValidators: true }).lean();
  });
  C.response(res, data, 'Đã lưu tiền sử bệnh, dị ứng và bệnh nền.', expected === null ? 201 : 200);
});

exports.timeline = C.action(async (req, res) => {
  const patientId = C.id(req.params.patientId, 'Mã bệnh nhân'), paging = C.page(req.query);
  await access.assertPatient(req.user, patientId);
  const patient = await C.Patient.findById(patientId).lean();
  if (!patient) C.fail('Không tìm thấy bệnh nhân.', 404);
  const result = await C.list(C.Visit, { patientId }, paging, C.people);
  const ids = result.data.map(row => row._id), filter = { patientId, visitId: { $in: ids } };
  const [clinical, lab, imaging, prescriptions, followUps] = await Promise.all([
    ClinicalRecord.find(filter).lean(), LabOrder.find(filter).lean(), ImagingOrder.find(filter).lean(),
    Prescription.find(filter).lean(), FollowUp.find(filter).sort({ startAt: -1 }).populate('newVisitId', 'status').lean()
  ]);
  result.data = result.data.map(visit => {
    const belongs = row => String(row.visitId) === String(visit._id);
    return { ...visit, clinical: clinical.find(belongs) || null, labs: lab.filter(belongs), imaging: imaging.filter(belongs), prescription: prescriptions.find(belongs) || null, followUps: followUps.filter(belongs) };
  });
  res.json({ ...result, patient });
});

exports.visits = C.action(async (req, res) => {
  const paging = C.page(req.query, ['status', 'doctorId', 'patientId', 'doctorScheduleId', 'patientName']);
  const filter = {};
  if (req.query.status) filter.status = C.choice(req.query.status, ['waiting', 'in_progress', 'completed', 'cancelled'], 'Trạng thái');
  if (req.query.patientId) filter.patientId = C.id(req.query.patientId, 'Mã bệnh nhân');
  if (req.query.doctorId) filter.doctorId = C.id(req.query.doctorId, 'Mã bác sĩ');
  if (req.query.doctorScheduleId) filter.doctorScheduleId = C.id(req.query.doctorScheduleId, 'Mã ca khám');
  if (req.query.patientName) {
    const escaped = C.text(req.query.patientName, 'Tên bệnh nhân', 150).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const patients = await C.Patient.find({ fullName: { $regex: escaped, $options: 'i' }, deleted: { $ne: true } }).select('_id').lean();
    filter.patientId = filter.patientId ? (patients.some(p => String(p._id) === filter.patientId) ? filter.patientId : { $in: [] }) : { $in: patients.map(p => p._id) };
  }
  res.json(await C.list(C.Visit, await access.visitFilter(req.user, filter), paging, C.people, filter.doctorScheduleId ? { queueNumber: 1, createdAt: 1, _id: 1 } : undefined));
});
exports.context = C.action(async (req, res) => {
  const visitId = C.id(req.params.visitId, 'Mã lượt khám');
  const visit = await C.people(C.Visit.findById(visitId)).lean();
  if (!visit) C.fail('Không tìm thấy lượt khám.', 404);
  await access.assertVisit(req.user, visit);
  if (!visit.patientId) C.fail('Không tìm thấy bệnh nhân liên kết với lượt khám.', 409);
  const [patientHistory, clinical, labs, imaging, prescription, followUps] = await Promise.all([
    visit.patientId ? PatientHistory.findById(visit.patientId._id).lean() : Promise.resolve(null),
    ClinicalRecord.findById(visitId).lean(), LabOrder.find({ visitId }).sort({ createdAt: -1 }).lean(),
    ImagingOrder.find({ visitId }).sort({ createdAt: -1 }).lean(), Prescription.findById(visitId).lean(),
    FollowUp.find({ visitId }).sort({ startAt: -1 }).populate('newVisitId', 'status').lean()
  ]);
  for (const record of [clinical, prescription, ...labs, ...imaging]) C.sameAssignment(record, visit);
  for (const record of followUps) C.samePatient(record, visit);
  const booking = visit.bookingId ? await Booking.findById(visit.bookingId).select('bookingCode visitId patientProfileId doctorScheduleId queueNumber date roomName bookingState').lean() : null;
  if (booking && (String(booking.visitId) !== String(visit._id) || booking.patientProfileId !== String(visit.patientId._id))) C.fail('Liên kết phiếu đặt khám đã thay đổi.', 409);
  const full = ['Admin','Doctor','HeadDoctor'].includes(req.user?.role);
  const pharmacy = req.user?.role === 'Pharmacist', laboratory = ['LaboratoryTechnician','Nurse','HeadNurse'].includes(req.user?.role);
  const allergy = patientHistory ? {allergiesStatus:patientHistory.allergiesStatus,allergies:patientHistory.allergies,chronicStatus:patientHistory.chronicStatus,chronicConditions:patientHistory.chronicConditions} : null;
  res.json({ data: { visit, booking, patientHistory: full ? patientHistory : pharmacy ? allergy : null, clinical: full ? clinical : null, labs: full || laboratory ? labs : [], imaging: full || laboratory ? imaging : [], prescription: full || pharmacy ? prescription?.status === 'draft' && pharmacy ? null : prescription : null, followUps: full ? followUps : [] } });
});
exports.start = C.action(async (req, res) => {
  C.keys(req.body, []);
  const visitId = C.id(req.params.visitId, 'Mã lượt khám');
  const data = await C.tx([], async session => {
    await C.lockVisit(visitId, session, ['waiting']);
    return C.Visit.findOneAndUpdate({ _id: visitId, status: 'waiting' }, { $set: { status: 'in_progress' } }, { session, returnDocument: 'after' }).lean();
  });
  C.response(res, data, 'Đã bắt đầu khám.');
});
exports.complete = C.action(async (req, res) => {
  C.keys(req.body, []);
  const visitId = C.id(req.params.visitId, 'Mã lượt khám');
  const data = await C.tx([Prescription, ClinicalRecord, Booking, require('../models/Operations').Notification], async session => {
    const visit = await C.lockVisit(visitId, session);
    const clinical = await ClinicalRecord.findById(visitId).session(session).lean();
    C.sameAssignment(clinical, visit);
    if (!clinical?.diagnosis?.trim()) C.fail('Lưu ghi chú khám và kết luận chẩn đoán trước khi hoàn tất.', 409);
    const prescription = await Prescription.findById(visitId).session(session).lean();
    C.sameAssignment(prescription, visit);
    if (prescription?.status === 'draft') C.fail('Đơn thuốc vẫn là bản nháp. Hãy phát hành hoặc hủy đơn trước khi hoàn tất.', 409);
    const saved = await C.Visit.findOneAndUpdate({ _id: visitId, status: 'in_progress' }, { $set: { status: 'completed' } }, { session, returnDocument: 'after' }).lean();
    await completeLinkedBooking(saved, session);
    return saved;
  });
  C.response(res, data, 'Đã hoàn tất lượt khám.');
});
exports.symptoms = C.action(async (req, res) => {
  C.keys(req.body, ['symptoms', 'expectedSymptoms']);
  const visitId = C.id(req.params.visitId, 'Mã lượt khám'), symptoms = C.text(req.body.symptoms, 'Triệu chứng', 5000);
  const previous = C.text(req.body.expectedSymptoms, 'Triệu chứng đã đọc', 5000);
  const data = await C.tx([], async session => {
    const visit = await C.lockVisit(visitId, session, ['waiting', 'in_progress']);
    if ((visit.symptoms || '') !== previous) C.fail('Triệu chứng vừa được cập nhật. Vui lòng xem bản mới.', 409);
    return C.Visit.findByIdAndUpdate(visitId, { $set: { symptoms } }, { session, returnDocument: 'after', runValidators: true }).lean();
  });
  C.response(res, data, 'Đã lưu triệu chứng.');
});
exports.vitals = C.action(async (req, res) => {
  C.keys(req.body, ['values', 'expectedVersion']); C.version(req.body.expectedVersion);
  const invalid = validateVitals(req.body.values);
  if (invalid) C.fail(invalid);
  const visitId = C.id(req.params.visitId, 'Mã lượt khám');
  const updates = Object.fromEntries(Object.entries(req.body.values).map(([key, value]) => [`vitals.${key}`, value]));
  const data = await C.tx([], async session => {
    const visit = await C.lockVisit(visitId, session, ['waiting', 'in_progress']);
    if ((visit.__v || 1) - 1 !== req.body.expectedVersion) C.fail('Lượt khám vừa được cập nhật. Vui lòng xem bản mới.', 409);
    return C.Visit.findByIdAndUpdate(visitId, { $set: updates }, { session, returnDocument: 'after', runValidators: true }).lean();
  });
  C.response(res, data, 'Đã lưu dấu hiệu sinh tồn.');
});
