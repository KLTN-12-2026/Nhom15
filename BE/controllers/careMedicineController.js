const C = require('../utils/care');
const { Medicine, MedicineBatch, StockMovement } = require('../models/CareModels');
const fields = ['code', 'name', 'genericName', 'strength', 'dosageForm', 'unit', 'price', 'notes', 'isActive'];
const snapshot = doc => Object.fromEntries(['code', 'name', 'genericName', 'strength', 'dosageForm', 'unit', 'price'].map(key => [key, doc[key]]));
const catalogFields = body => {
  const data = {};
  for (const [key, label, max, required] of [['code', 'Mã thuốc', 30, true], ['name', 'Tên thuốc', 150, true], ['genericName', 'Hoạt chất', 150], ['strength', 'Hàm lượng', 100], ['dosageForm', 'Dạng bào chế', 100], ['unit', 'Đơn vị cấp phát', 30, true], ['notes', 'Ghi chú', 2000]]) data[key] = C.text(body[key], label, max, required);
  data.code = data.code.toUpperCase();
  if (!/^[A-Z0-9_-]{1,30}$/.test(data.code)) C.fail('Mã thuốc chỉ gồm chữ, số, gạch ngang hoặc gạch dưới.');
  data.price = C.integer(body.price, 'Giá mỗi đơn vị'); data.isActive = C.bool(body.isActive, 'Trạng thái thuốc');
  return data;
};
const lockMedicine = async (medicineId, session, active = true) => {
  const medicine = await Medicine.findOneAndUpdate({ _id: medicineId, ...(active ? { isActive: true } : {}) }, { $inc: { __v: 1 } }, { session, returnDocument: 'after' }).lean();
  if (!medicine) C.fail('Thuốc không tồn tại hoặc đã ngừng sử dụng.', 409);
  return medicine;
};
const totals = (batches, active = true) => ({
  physical: batches.reduce((sum, b) => sum + b.quantity, 0),
  available: batches.filter(b => active && b.isActive && b.expiryDate >= C.todayVN()).reduce((sum, b) => sum + b.quantity, 0)
});
exports.snapshot = snapshot; exports.lockMedicine = lockMedicine;
exports.list = C.action(async (req, res) => {
  const paging = C.page(req.query, ['isActive', 'q']), filter = {};
  if (req.query.isActive !== undefined) filter.isActive = C.choice(req.query.isActive, ['true', 'false'], 'Trạng thái') === 'true';
  if (req.query.q) {
    const escaped = C.text(req.query.q, 'Từ khóa', 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = ['code', 'name', 'genericName'].map(key => ({ [key]: { $regex: escaped, $options: 'i' } }));
  }
  const result = await C.list(Medicine, filter, paging);
  const batches = await MedicineBatch.find({ medicineId: { $in: result.data.map(m => m._id) } }).lean();
  result.data = result.data.map(m => ({ ...m, stock: totals(batches.filter(b => String(b.medicineId) === String(m._id)), m.isActive) }));
  res.json(result);
});
exports.get = C.action(async (req, res) => {
  const medicineId = C.id(req.params.id, 'Mã thuốc'), data = await Medicine.findById(medicineId).lean();
  if (!data) C.fail('Không tìm thấy thuốc.', 404);
  C.response(res, { ...data, stock: totals(await MedicineBatch.find({ medicineId }).lean(), data.isActive) });
});
exports.create = C.action(async (req, res) => {
  C.keys(req.body, fields);
  C.response(res, await Medicine.create(catalogFields(req.body)), 'Đã thêm thuốc vào danh mục.', 201);
});
exports.update = C.action(async (req, res) => {
  C.keys(req.body, [...fields, 'expectedVersion', 'correctionReason']);
  const medicineId = C.id(req.params.id, 'Mã thuốc'), expected = C.version(req.body.expectedVersion), data = catalogFields(req.body);
  const reason = C.text(req.body.correctionReason, 'Lý do cập nhật', 1000, true);
  const previous = await Medicine.findById(medicineId).lean();
  if (!previous) C.fail('Không tìm thấy thuốc.', 404); C.matchVersion(previous, expected);
  const saved = await Medicine.findOneAndUpdate({ _id: medicineId, version: expected }, {
    $set: data, $inc: { version: 1 }, $push: { history: C.recordChange(Object.fromEntries(fields.map(k => [k, previous[k]])), reason) }
  }, { returnDocument: 'after', runValidators: true }).lean();
  if (!saved) C.fail('Danh mục thuốc vừa thay đổi. Vui lòng xem bản mới.', 409);
  C.response(res, saved, 'Đã cập nhật thuốc.');
});
exports.batches = C.action(async (req, res) => {
  const paging = C.page(req.query, ['medicineId', 'expired', 'isActive']), filter = {};
  if (req.query.medicineId) filter.medicineId = C.id(req.query.medicineId, 'Mã thuốc');
  if (req.query.expired !== undefined) filter.expiryDate = C.choice(req.query.expired, ['true', 'false'], 'Hạn sử dụng') === 'true' ? { $lt: C.todayVN() } : { $gte: C.todayVN() };
  if (req.query.isActive !== undefined) filter.isActive = C.choice(req.query.isActive, ['true', 'false'], 'Trạng thái lô') === 'true';
  const result = await C.list(MedicineBatch, filter, paging, q => q.populate('medicineId', 'code name unit isActive'));
  result.data = result.data.map(b => ({ ...b, expired: b.expiryDate < C.todayVN() })); res.json(result);
});
exports.receive = C.action(async (req, res) => {
  C.keys(req.body, ['medicineId', 'batchCode', 'expiryDate', 'quantity', 'unitCost', 'expectedVersion', 'reason']);
  const medicineId = C.id(req.body.medicineId, 'Mã thuốc'), batchCode = C.text(req.body.batchCode, 'Số lô', 50, true).toUpperCase();
  const expiryDate = C.dateOnly(req.body.expiryDate, 'Hạn sử dụng'), quantity = C.integer(req.body.quantity, 'Số lượng nhập', 1);
  const unitCost = C.integer(req.body.unitCost, 'Giá nhập mỗi đơn vị'), expected = C.version(req.body.expectedVersion, true);
  const reason = C.text(req.body.reason, 'Lý do nhập kho', 1000, true);
  if (expiryDate < C.todayVN()) C.fail('Không nhập thêm lô đã hết hạn.');
  const data = await C.tx([Medicine, MedicineBatch, StockMovement], async session => {
    await lockMedicine(medicineId, session);
    const previous = await MedicineBatch.findOne({ medicineId, batchCode }).session(session).lean();
    C.matchVersion(previous, expected);
    if (previous && (!previous.isActive || previous.expiryDate !== expiryDate)) C.fail('Lô đã ngừng sử dụng hoặc hạn dùng không trùng với thông tin đã lưu.', 409);
    const before = previous?.quantity || 0, after = C.integer(before + quantity, 'Tồn kho sau nhập');
    const batch = previous ? await MedicineBatch.findOneAndUpdate({ _id: previous._id, version: expected }, { $set: { quantity: after, unitCost }, $inc: { version: 1 } }, { session, returnDocument: 'after', runValidators: true }).lean()
      : (await MedicineBatch.create([{ medicineId, batchCode, expiryDate, quantity, unitCost }], { session }))[0].toObject();
    if (!batch) C.fail('Lô thuốc vừa thay đổi. Vui lòng xem bản mới.', 409);
    await StockMovement.create([{ medicineId, batchId: batch._id, type: 'receive', quantityChange: quantity, beforeQuantity: before, afterQuantity: after, reason }], { session });
    return batch;
  });
  C.response(res, data, 'Đã nhập kho và ghi nhận biến động số lượng.', expected === null ? 201 : 200);
});
exports.adjust = C.action(async (req, res) => {
  C.keys(req.body, ['quantity', 'expectedVersion', 'reason']);
  const batchId = C.id(req.params.id, 'Mã lô thuốc'), expected = C.version(req.body.expectedVersion);
  const quantity = C.integer(req.body.quantity, 'Số lượng tồn sau kiểm kê'), reason = C.text(req.body.reason, 'Lý do điều chỉnh', 1000, true);
  const reference = await MedicineBatch.findById(batchId).lean(); if (!reference) C.fail('Không tìm thấy lô thuốc.', 404);
  const data = await C.tx([Medicine, MedicineBatch, StockMovement], async session => {
    await lockMedicine(reference.medicineId, session, false);
    const previous = await MedicineBatch.findById(batchId).session(session).lean(); C.matchVersion(previous, expected);
    if (previous.quantity === quantity) C.fail('Số lượng chưa có thay đổi.');
    const saved = await MedicineBatch.findOneAndUpdate({ _id: batchId, version: expected }, { $set: { quantity }, $inc: { version: 1 } }, { session, returnDocument: 'after', runValidators: true }).lean();
    if (!saved) C.fail('Lô thuốc vừa thay đổi. Vui lòng xem bản mới.', 409);
    await StockMovement.create([{ medicineId: reference.medicineId, batchId, type: 'adjust', quantityChange: quantity - previous.quantity, beforeQuantity: previous.quantity, afterQuantity: quantity, reason }], { session });
    return saved;
  });
  C.response(res, data, 'Đã điều chỉnh tồn kho.');
});
exports.updateBatch = C.action(async (req, res) => {
  C.keys(req.body, ['expiryDate', 'isActive', 'expectedVersion', 'reason']);
  const batchId = C.id(req.params.id, 'Mã lô thuốc'), expected = C.version(req.body.expectedVersion);
  const expiryDate = C.dateOnly(req.body.expiryDate, 'Hạn sử dụng'), isActive = C.bool(req.body.isActive, 'Trạng thái lô');
  const reason = C.text(req.body.reason, 'Lý do cập nhật lô', 1000, true);
  const reference = await MedicineBatch.findById(batchId).lean(); if (!reference) C.fail('Không tìm thấy lô thuốc.', 404);
  const data = await C.tx([Medicine, MedicineBatch, StockMovement], async session => {
    await lockMedicine(reference.medicineId, session, false);
    const previous = await MedicineBatch.findById(batchId).session(session).lean(); C.matchVersion(previous, expected);
    const saved = await MedicineBatch.findOneAndUpdate({ _id: batchId, version: expected }, {
      $set: { expiryDate, isActive }, $inc: { version: 1 }, $push: { history: C.recordChange({ expiryDate: previous.expiryDate, isActive: previous.isActive }, reason) }
    }, { session, returnDocument: 'after', runValidators: true }).lean();
    if (!saved) C.fail('Lô thuốc vừa thay đổi. Vui lòng xem bản mới.', 409);
    await StockMovement.create([{ medicineId: reference.medicineId, batchId, type: 'batch_update', quantityChange: 0, beforeQuantity: saved.quantity, afterQuantity: saved.quantity, reason }], { session });
    return saved;
  });
  C.response(res, data, 'Đã cập nhật hạn dùng và trạng thái lô.');
});
exports.movements = C.action(async (req, res) => {
  const paging = C.page(req.query, ['medicineId', 'batchId']), filter = {};
  for (const key of ['medicineId', 'batchId']) if (req.query[key]) filter[key] = C.id(req.query[key]);
  res.json(await C.list(StockMovement, filter, paging, q => q.populate('medicineId', 'code name unit').populate('batchId', 'batchCode expiryDate')));
});
