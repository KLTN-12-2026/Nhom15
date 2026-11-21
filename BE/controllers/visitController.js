const mongoose = require('mongoose');
const Visit = require('../models/Visit');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const { onlyKeys, validateVitals } = require('../utils/visitValidation');
const validId = value => typeof value === 'string' && mongoose.isObjectIdOrHexString(value);
function handleError(error, res) {
  if (error.name === 'ValidationError' || error.name === 'CastError')
    return res.status(400).json({ message: 'Dữ liệu không hợp lệ.' });
  console.error('Visit API:', error.message);
  return res.status(500).json({ message: 'Lỗi máy chủ. Vui lòng thử lại.' });
}
exports.createVisit = async (req, res) => {
  try {
    const body = req.body;
    const error = onlyKeys(body, ['patientId', 'doctorId', 'reason', 'symptoms', 'vitals']);
    if (error) return res.status(400).json({ message: error });
    if (!validId(body.patientId)) return res.status(400).json({ message: 'patientId không hợp lệ.' });
    if (typeof body.reason !== 'string' || !body.reason.trim() || body.reason.trim().length > 1000)
      return res.status(400).json({ message: 'reason là chuỗi bắt buộc, tối đa 1000 ký tự.' });
    if (body.symptoms !== undefined && (typeof body.symptoms !== 'string' || body.symptoms.length > 5000))
      return res.status(400).json({ message: 'symptoms phải là chuỗi, tối đa 5000 ký tự.' });
    if (body.vitals !== undefined) {
      const vitalsError = validateVitals(body.vitals);
      if (vitalsError) return res.status(400).json({ message: vitalsError });
    }
    if (!await Patient.exists({ _id: body.patientId }))
      return res.status(404).json({ message: 'Không tìm thấy bệnh nhân.' });

    // tìm kiếm thông tin bác sĩ
    if (!validId(body.doctorId)) {
      return res.status(400).json({
        message: 'doctorId không hợp lệ hoặc chưa được gửi.'
      });
    }

    const doctor = await Doctor.findById(body.doctorId);

    if (!doctor) {
      return res.status(404).json({
        message: 'Không tìm thấy bác sĩ.'
      });
    }

    if (!doctor.isActive) {
      return res.status(409).json({
        message: 'Bác sĩ đã ngừng hoạt động.'
      });
    }
    // tạo lượt khám
    const visit = await Visit.create({
      patientId: body.patientId,
      doctorId: body.doctorId,
      reason: body.reason,
      symptoms: body.symptoms,
      vitals: body.vitals
    });

    return res.status(201).json({ message: 'Tạo lượt khám thành công.', data: visit });
  } catch (error) { return handleError(error, res); }
};
exports.getVisit = async (req, res) => {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ message: 'ID lượt khám không hợp lệ.' });
    const visit = await Visit.findById(req.params.id)
      .populate('patientId', 'patientCode fullName dateOfBirth gender')
      .populate('doctorId', 'doctorCode fullName specialty isActive');
    if (!visit) return res.status(404).json({ message: 'Không tìm thấy lượt khám.' });
    return res.status(200).json({ data: visit });
  } catch (error) { return handleError(error, res); }
};
exports.updateVitals = async (req, res) => {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ message: 'ID lượt khám không hợp lệ.' });
    const error = validateVitals(req.body);
    if (error) return res.status(400).json({ message: error });
    // Cập nhật từng chỉ số để giữ lại những chỉ số đã đo trước đó.
    const updates = Object.fromEntries(Object.entries(req.body).map(([k, v]) => [`vitals.${k}`, v]));
    const visit = await Visit.findOneAndUpdate(
      { _id: req.params.id, status: { $in: ['waiting', 'in_progress'] } },
      { $set: updates }, { returnDocument: 'after', runValidators: true }
    );
    if (!visit) {
      const exists = await Visit.exists({ _id: req.params.id });
      return res.status(exists ? 409 : 404).json({
        message: exists
          ? 'Không thể sửa chỉ số của lượt khám đã hoàn thành hoặc hủy.' : 'Không tìm thấy lượt khám.'
      });
    }
    return res.status(200).json({ message: 'Cập nhật dấu hiệu sinh tồn thành công.', data: visit });
  } catch (error) { return handleError(error, res); }
};
// Danh sách lượt khám, có lọc và phân trang
exports.getVisits = async (req, res) => {
    try {
        const allowed = [
            'patientId', 'doctorId', 'status', 'page', 'limit'
        ];

        if (Object.keys(req.query).some(key => !allowed.includes(key))) {
            return res.status(400).json({
                message: 'Tham số lọc không hỗ trợ.'
            });
        }

        const {
            patientId,
            doctorId,
            status,
            page = '1',
            limit = '20'
        } = req.query;

        if (
            typeof page !== 'string' ||
            typeof limit !== 'string' ||
            !/^[1-9]\d*$/.test(page) ||
            !/^[1-9]\d*$/.test(limit) ||
            Number(page) > 1000000 ||
            Number(limit) > 100
        ) {
            return res.status(400).json({
                message: 'page phải từ 1–1000000, limit từ 1–100.'
            });
        }

        const filter = {};

        if (patientId !== undefined) {
            if (!validId(patientId)) {
                return res.status(400).json({
                    message: 'patientId không hợp lệ.'
                });
            }

            filter.patientId = patientId;
        }

        if (doctorId !== undefined) {
            if (!validId(doctorId)) {
                return res.status(400).json({
                    message: 'doctorId không hợp lệ.'
                });
            }

            filter.doctorId = doctorId;
        }

        if (status !== undefined) {
            const statuses = [
                'waiting', 'in_progress', 'completed', 'cancelled'
            ];

            if (!statuses.includes(status)) {
                return res.status(400).json({
                    message: 'Trạng thái không hợp lệ.'
                });
            }

            filter.status = status;
        }

        const pageNumber = Number(page);
        const pageSize = Number(limit);

        const [visits, total] = await Promise.all([
            Visit.find(filter)
                .populate(
                    'patientId',
                    'patientCode fullName dateOfBirth gender'
                )
                .populate(
                    'doctorId',
                    'doctorCode fullName specialty isActive'
                )
                .sort({ createdAt: -1, _id: -1 })
                .skip((pageNumber - 1) * pageSize)
                .limit(pageSize),

            Visit.countDocuments(filter)
        ]);

        return res.status(200).json({
            message: 'Lấy danh sách lượt khám thành công.',
            data: visits,
            pagination: {
                page: pageNumber,
                limit: pageSize,
                total,
                totalPages: Math.ceil(total / pageSize)
            }
        });
    } catch (error) {
        return handleError(error, res);
    }
};

// Cập nhật trạng thái lượt khám
exports.updateVisitStatus = async (req, res) => {
    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({
                message: 'ID lượt khám không hợp lệ.'
            });
        }

        const error = onlyKeys(req.body, ['status']);

        if (error) {
            return res.status(400).json({ message: error });
        }

        const { status } = req.body;

        const statuses = [
            'waiting', 'in_progress', 'completed', 'cancelled'
        ];

        if (!statuses.includes(status)) {
            return res.status(400).json({
                message: 'Trạng thái không hợp lệ.'
            });
        }

        const visit = await Visit.findById(req.params.id);

        if (!visit) {
            return res.status(404).json({
                message: 'Không tìm thấy lượt khám.'
            });
        }

        // Gửi lại trạng thái hiện tại thì trả kết quả hiện tại.
        if (visit.status === status) {
            return res.status(200).json({
                message: 'Lượt khám đã ở trạng thái này.',
                data: visit
            });
        }

        const transitions = {
            waiting: ['in_progress', 'cancelled'],
            in_progress: ['completed', 'cancelled'],
            completed: [],
            cancelled: []
        };

        if (!transitions[visit.status]?.includes(status)) {
            return res.status(409).json({
                message:
                    `Không thể chuyển từ ${visit.status} sang ${status}.`
            });
        }

        // Điều kiện status tránh ghi đè nếu yêu cầu khác vừa đổi trạng thái.
        const updatedVisit = await Visit.findOneAndUpdate(
            {
                _id: visit._id,
                status: visit.status
            },
            {
                $set: { status }
            },
            {
                returnDocument: 'after',
                runValidators: true
            }
        );

        if (!updatedVisit) {
            return res.status(409).json({
                message: 'Lượt khám vừa thay đổi. Vui lòng tải lại.'
            });
        }

        return res.status(200).json({
            message: 'Cập nhật trạng thái thành công.',
            data: updatedVisit
        });
    } catch (error) {
        return handleError(error, res);
    }
};