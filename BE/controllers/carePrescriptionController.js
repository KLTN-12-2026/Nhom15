const C = require('../utils/care');
const { Prescription, Medicine, MedicineBatch, StockMovement } = require('../models/CareModels');
const ClinicalRecord = require('../models/ClinicalRecord');
const { lockMedicine, snapshot } = require('./careMedicineController');
const previousOf = p => ({ lines: p.lines, treatmentPlan: p.treatmentPlan, status: p.status, issuedAt: p.issuedAt });
const assigned = (p, visit) => { if (String(p.patientId) !== String(visit.patientId) || String(p.doctorId) !== String(visit.doctorId)) C.fail('Bệnh nhân hoặc bác sĩ của lượt khám đã thay đổi. Vui lòng kiểm tra lại hồ sơ.', 409); };
exports.get = C.action(async (req, res) => {
  const visitId = C.id(req.params.visitId, 'Mã lượt khám');
  const visit = await C.Visit.findById(visitId).lean();
  if (!visit) C.fail('Không tìm thấy lượt khám.', 404);
  const data = await Prescription.findById(visitId).lean(); C.sameAssignment(data, visit);
  if (req.user?.role === 'Pharmacist' && data?.status === 'draft') C.fail('Đơn thuốc chưa được phát hành.',403);
  C.response(res, data);
});
exports.list = C.action(async (req, res) => {
  const paging = C.page(req.query, ['status', 'patientId', 'prescriptionId', 'from', 'to']), filter = {};
  if (req.user?.role === 'Pharmacist') filter.status = { $in: ['issued','dispensed','cancelled'] };
  if (req.query.status) filter.status = C.choice(req.query.status, req.user?.role === 'Pharmacist' ? ['issued','dispensed','cancelled'] : ['draft','issued','dispensed','cancelled'], 'Trạng thái đơn');
  if (req.query.patientId) filter.patientId = C.id(req.query.patientId, 'Mã bệnh nhân');
  if (req.query.prescriptionId) filter._id = C.id(req.query.prescriptionId, 'Mã đơn thuốc');
  if (req.query.from || req.query.to) { const range = require('../services/reportService').range({from:req.query.from,to:req.query.to}); filter.dispensedAt = {$gte:range.start,$lt:range.end}; }
  res.json(await C.list(Prescription, await require('../utils/clinicalAccess').orderFilter(req.user, filter), paging, C.people));
});
exports.save = C.action(async (req, res) => {
  C.keys(req.body, ['lines', 'treatmentPlan', 'expectedVersion', 'correctionReason']);
  const visitId = C.id(req.params.visitId, 'Mã lượt khám'), expected = C.version(req.body.expectedVersion, true);
  const plan = C.text(req.body.treatmentPlan, 'Kế hoạch điều trị', 5000, true);
  const reason = C.text(req.body.correctionReason, 'Lý do chỉnh sửa đơn', 1000, expected !== null);
  if (!Array.isArray(req.body.lines) || req.body.lines.length > 30) C.fail('Đơn thuốc tối đa 30 loại thuốc.');
  const lines = req.body.lines.map(item => {
    C.keys(item, ['medicineId', 'quantity', 'dosage', 'instructions']);
    return { medicineId: C.id(item.medicineId, 'Mã thuốc'), quantity: C.integer(item.quantity, 'Số lượng kê', 1, 100000), dosage: C.text(item.dosage, 'Liều dùng do bác sĩ chỉ định', 300, true), instructions: C.text(item.instructions, 'Hướng dẫn dùng', 1000) };
  });
  if (new Set(lines.map(line => line.medicineId)).size !== lines.length) C.fail('Mỗi thuốc chỉ xuất hiện một dòng trong đơn.');
  const data = await C.tx([Prescription, Medicine], async session => {
    const visit = await C.lockVisit(visitId, session);
    const previous = await Prescription.findById(visitId).session(session).lean(); C.matchVersion(previous, expected);
    if (previous) { assigned(previous, visit); if (previous.status === 'dispensed') C.fail('Đơn đã cấp thuốc được giữ để xem lại, không chỉnh sửa.', 409); }
    const prepared = [];
    // Khóa thuốc theo thứ tự cố định để phối hợp với danh mục/kho và các đơn khác.
    const medicines = new Map();
    for (const medicineId of [...new Set(lines.map(line => line.medicineId))].sort()) medicines.set(medicineId, await lockMedicine(medicineId, session));
    for (const line of lines) prepared.push({ ...line, medicine: snapshot(medicines.get(line.medicineId)) });
    if (!previous) return (await Prescription.create([{ _id: visitId, visitId, patientId: visit.patientId, doctorId: visit.doctorId, lines: prepared, treatmentPlan: plan }], { session }))[0].toObject();
    const saved = await Prescription.findOneAndUpdate({ _id: visitId, version: expected, status: { $ne: 'dispensed' } }, {
      $set: { lines: prepared, treatmentPlan: plan, status: 'draft' }, $unset: { issuedAt: 1, cancelReason: 1 },
      $inc: { version: 1 }, $push: { history: C.recordChange(previousOf(previous), reason) }
    }, { session, returnDocument: 'after', runValidators: true }).lean();
    if (!saved) C.fail('Đơn thuốc vừa được cập nhật. Vui lòng xem bản mới.', 409); return saved;
  });
  C.response(res, data, 'Đã lưu bản nháp đơn thuốc và kế hoạch điều trị.', expected === null ? 201 : 200);
});
exports.issue = C.action(async (req, res) => {
  C.keys(req.body, ['expectedVersion']); const expected = C.version(req.body.expectedVersion), visitId = C.id(req.params.visitId);
  const data = await C.tx([Prescription, Medicine, ClinicalRecord], async session => {
    const visit = await C.lockVisit(visitId, session);
    const previous = await Prescription.findById(visitId).session(session).lean(); C.matchVersion(previous, expected);
    if (!previous || previous.status !== 'draft') C.fail('Chỉ phát hành đơn đang là bản nháp.', 409); assigned(previous, visit);
    const clinical = await ClinicalRecord.findById(visitId).session(session).lean(); C.sameAssignment(clinical, visit);
    if (!clinical?.diagnosis?.trim()) C.fail('Lưu kết luận chẩn đoán trước khi phát hành đơn thuốc.', 409);
    const medicines = new Map();
    for (const medicineId of previous.lines.map(line => String(line.medicineId)).sort()) medicines.set(medicineId, await lockMedicine(medicineId, session));
    const lines = previous.lines.map(line => ({ ...line, medicine: snapshot(medicines.get(String(line.medicineId))) }));
    const saved = await Prescription.findOneAndUpdate({ _id: visitId, version: expected, status: 'draft' }, { $set: { lines, status: 'issued', issuedAt: new Date() }, $inc: { version: 1 } }, { session, returnDocument: 'after', runValidators: true }).lean();
    if (!saved) C.fail('Đơn thuốc vừa được cập nhật. Vui lòng xem bản mới.', 409); return saved;
  });
  C.response(res, data, 'Đã phát hành đơn thuốc.');
});
exports.cancel = C.action(async (req, res) => {
  C.keys(req.body, ['expectedVersion', 'reason']); const expected = C.version(req.body.expectedVersion), visitId = C.id(req.params.visitId);
  const reason = C.text(req.body.reason, 'Lý do hủy đơn', 1000, true);
  const data = await C.tx([Prescription], async session => {
    const visit = await C.lockVisit(visitId, session);
    const previous = await Prescription.findById(visitId).session(session).lean(); C.matchVersion(previous, expected);
    if (!previous || !['draft', 'issued'].includes(previous.status)) C.fail('Chỉ hủy đơn chưa cấp thuốc.', 409); assigned(previous, visit);
    const saved = await Prescription.findOneAndUpdate({ _id: visitId, version: expected, status: previous.status }, {
      $set: { status: 'cancelled', cancelReason: reason }, $inc: { version: 1 }, $push: { history: C.recordChange(previousOf(previous), reason) }
    }, { session, returnDocument: 'after', runValidators: true }).lean();
    if (!saved) C.fail('Đơn thuốc vừa được cập nhật. Vui lòng xem bản mới.', 409); return saved;
  });
  C.response(res, data, 'Đã hủy đơn thuốc.');
});
exports.dispense = C.action(async (req, res) => {
  C.keys(req.body, ['expectedVersion']); const expected = C.version(req.body.expectedVersion), visitId = C.id(req.params.visitId);
  const data = await C.tx([Prescription, Medicine, MedicineBatch, StockMovement], async session => {
    const visit = await C.lockVisit(visitId, session, ['in_progress', 'completed']);
    const previous = await Prescription.findById(visitId).session(session).lean(); C.matchVersion(previous, expected);
    if (!previous || previous.status !== 'issued' || !previous.lines.length) C.fail('Chỉ cấp thuốc cho đơn đã phát hành và có thuốc.', 409); assigned(previous, visit);
    const sorted = [...previous.lines].sort((a, b) => String(a.medicineId).localeCompare(String(b.medicineId))), allocations = [];
    for (const line of sorted) {
      await lockMedicine(line.medicineId, session);
      const batches = await MedicineBatch.find({ medicineId: line.medicineId, isActive: true, expiryDate: { $gte: C.todayVN() }, quantity: { $gt: 0 } }).sort({ expiryDate: 1, _id: 1 }).session(session).lean();
      if (batches.reduce((sum, b) => sum + b.quantity, 0) < line.quantity) C.fail(`Không đủ tồn kho còn hạn cho thuốc ${line.medicine.name}.`, 409);
      let remaining = line.quantity;
      for (const batch of batches) {
        if (!remaining) break;
        const quantity = Math.min(remaining, batch.quantity);
        const saved = await MedicineBatch.findOneAndUpdate({ _id: batch._id, version: batch.version, quantity: { $gte: quantity }, isActive: true, expiryDate: { $gte: C.todayVN() } }, { $inc: { quantity: -quantity, version: 1 } }, { session, returnDocument: 'after', runValidators: true }).lean();
        if (!saved) C.fail('Tồn kho vừa thay đổi. Vui lòng xem lại đơn và cấp thuốc lại.', 409);
        allocations.push({ medicineId: line.medicineId, batchId: batch._id, batchCode: batch.batchCode, expiryDate: batch.expiryDate, quantity });
        await StockMovement.create([{ medicineId: line.medicineId, batchId: batch._id, type: 'dispense', quantityChange: -quantity, beforeQuantity: batch.quantity, afterQuantity: saved.quantity, prescriptionId: previous._id, reason: 'Cấp thuốc theo đơn đã phát hành' }], { session });
        remaining -= quantity;
      }
    }
    const saved = await Prescription.findOneAndUpdate({ _id: visitId, version: expected, status: 'issued' }, { $set: { status: 'dispensed', dispensedAt: new Date(), allocations }, $inc: { version: 1 } }, { session, returnDocument: 'after', runValidators: true }).lean();
    if (!saved) C.fail('Đơn thuốc vừa thay đổi. Vui lòng xem bản mới.', 409); return saved;
  });
  C.response(res, data, 'Đã cấp thuốc, trừ tồn kho theo lô còn hạn và ghi sổ kho.');
});
