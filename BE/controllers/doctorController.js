const mongoose = require('mongoose');
const Doctor = require('../models/Doctor');
const { validateDoctor } = require('../utils/doctorValidation');

const validId = id => mongoose.isObjectIdOrHexString(id);

function fail(error, res) {
    if (error.code === 11000) {
        return res.status(409).json({
            message: 'Mã bác sĩ đã tồn tại.'
        });
    }

    if (['ValidationError', 'CastError'].includes(error.name)) {
        return res.status(400).json({
            message: 'Dữ liệu bác sĩ không hợp lệ.'
        });
    }

    console.error('Doctor API:', error.message);

    return res.status(500).json({
        message: 'Lỗi máy chủ.'
    });
}

// Thêm bác sĩ
exports.createDoctor = async (req, res) => {
    try {
        const error = validateDoctor(req.body);

        if (error) {
            return res.status(400).json({ message: error });
        }

        await Doctor.init();

        const doctor = await Doctor.create(req.body);

        return res.status(201).json({
            message: 'Thêm bác sĩ thành công.',
            data: doctor
        });
    } catch (error) {
        return fail(error, res);
    }
};

// Danh sách bác sĩ, có lọc và phân trang
exports.getDoctors = async (req, res) => {
    try {
        const {
            isActive,
            specialty,
            page = '1',
            limit = '20'
        } = req.query;

        const allowed = ['isActive', 'specialty', 'page', 'limit'];

        if (Object.keys(req.query).some(key => !allowed.includes(key))) {
            return res.status(400).json({
                message: 'Tham số lọc không hỗ trợ.'
            });
        }

        if (
            typeof page !== 'string' ||
            typeof limit !== 'string' ||
            !/^[1-9]\d*$/.test(page) ||
            !/^[1-9]\d*$/.test(limit) ||
            !Number.isSafeInteger(Number(page)) ||
            Number(page) > 1000000 ||
            Number(limit) > 100
        ) {
            return res.status(400).json({
                message: 'page: 1–1000000; limit: 1–100.'
            });
        }

        const filter = {};

        if (isActive !== undefined) {
            if (!['true', 'false'].includes(isActive)) {
                return res.status(400).json({
                    message: 'isActive phải là true hoặc false.'
                });
            }

            filter.isActive = isActive === 'true';
        }

        if (specialty !== undefined) {
            if (
                typeof specialty !== 'string' ||
                !specialty.trim() ||
                specialty.length > 150
            ) {
                return res.status(400).json({
                    message: 'Chuyên khoa không hợp lệ.'
                });
            }

            filter.specialty = specialty.trim();
        }

        const [data, total] = await Promise.all([
            Doctor.find(filter)
                .sort({ doctorCode: 1, _id: 1 })
                .skip((Number(page) - 1) * Number(limit))
                .limit(Number(limit)),

            Doctor.countDocuments(filter)
        ]);

        return res.status(200).json({
            message: 'Lấy danh sách bác sĩ thành công.',
            data,
            pagination: {
                page: Number(page),
                limit: Number(limit),
                total,
                totalPages: Math.ceil(total / Number(limit))
            }
        });
    } catch (error) {
        return fail(error, res);
    }
};

// Chi tiết bác sĩ
exports.getDoctor = async (req, res) => {
    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({
                message: 'ID bác sĩ không hợp lệ.'
            });
        }

        const doctor = await Doctor.findById(req.params.id);

        if (!doctor) {
            return res.status(404).json({
                message: 'Không tìm thấy bác sĩ.'
            });
        }

        return res.status(200).json({
            data: doctor
        });
    } catch (error) {
        return fail(error, res);
    }
};

// Cập nhật hồ sơ hoặc trạng thái làm việc
exports.updateDoctor = async (req, res) => {
    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({
                message: 'ID bác sĩ không hợp lệ.'
            });
        }

        const error = validateDoctor(req.body, true);

        if (error) {
            return res.status(400).json({ message: error });
        }

        await Doctor.init();

        const doctor = await Doctor.findByIdAndUpdate(
            req.params.id,
            { $set: req.body },
            {
                returnDocument: 'after',
                runValidators: true
            }
        );

        if (!doctor) {
            return res.status(404).json({
                message: 'Không tìm thấy bác sĩ.'
            });
        }

        return res.status(200).json({
            message: 'Cập nhật bác sĩ thành công.',
            data: doctor
        });
    } catch (error) {
        return fail(error, res);
    }
};