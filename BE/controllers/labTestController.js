const LabTest = require('../models/LabTest');
const { normalizeLabTest, validId, parseList, handleError } = require('../utils/labValidation');

exports.createLabTest = async (req, res) => {
  try {
    const result = normalizeLabTest(req.body);
    if (result.error) return res.status(400).json({ message: result.error });
    const test = await LabTest.create(result.data);
    return res.status(201).json({ message: 'Thêm danh mục xét nghiệm thành công.', data: test });
  } catch (error) { return handleError(error, res); }
};

exports.getLabTests = async (req, res) => {
  try {
    const page = parseList(req.query, ['isActive']);
    if (page.error) return res.status(400).json({ message: page.error });
    const filter = {};
    if (req.query.isActive !== undefined) {
      if (!['true', 'false'].includes(req.query.isActive)) return res.status(400).json({ message: 'isActive phải là true hoặc false.' });
      filter.isActive = req.query.isActive === 'true';
    }
    const [data, total] = await Promise.all([
      LabTest.find(filter).sort({ testCode: 1, _id: 1 }).skip((page.page - 1) * page.limit).limit(page.limit),
      LabTest.countDocuments(filter)
    ]);
    return res.json({ data, pagination: { page: page.page, limit: page.limit, total, totalPages: Math.ceil(total / page.limit) } });
  } catch (error) { return handleError(error, res); }
};

exports.getLabTest = async (req, res) => {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ message: 'ID xét nghiệm không hợp lệ.' });
    const data = await LabTest.findById(req.params.id);
    if (!data) return res.status(404).json({ message: 'Không tìm thấy xét nghiệm.' });
    return res.json({ data });
  } catch (error) { return handleError(error, res); }
};

exports.updateLabTest = async (req, res) => {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ message: 'ID xét nghiệm không hợp lệ.' });
    const previous = await LabTest.findById(req.params.id).lean();
    if (!previous) return res.status(404).json({ message: 'Không tìm thấy xét nghiệm.' });
    const result = normalizeLabTest(req.body, previous);
    if (result.error) return res.status(400).json({ message: result.error });
    if (previous.version !== req.body.expectedVersion) return res.status(409).json({ message: 'Danh mục đã thay đổi. Hãy tải lại trước khi cập nhật.' });
    const update = { $set: result.data, $inc: { version: 1 } };
    if (result.data.resultType === 'text') update.$unset = { referenceMin: 1, referenceMax: 1 };
    const data = await LabTest.findOneAndUpdate({ _id: req.params.id, version: req.body.expectedVersion }, update, { returnDocument: 'after', runValidators: true });
    if (!data) return res.status(409).json({ message: 'Danh mục đã thay đổi hoặc bị xóa. Hãy tải lại trước khi cập nhật.' });
    return res.json({ message: 'Cập nhật danh mục xét nghiệm thành công.', data });
  } catch (error) { return handleError(error, res); }
};
