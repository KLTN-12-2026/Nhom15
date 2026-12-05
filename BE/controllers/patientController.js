const Patient = require('../models/Patient');

// 1. Thêm bệnh nhân
const createPatient = async (req, res) => {
    try {
        const patient = await Patient.create(req.body);

        res.status(201).json({
            success: true,
            message: 'Thêm bệnh nhân thành công',
            data: patient
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: 'Không thể thêm bệnh nhân',
            error: error.message
        });
    }
};

// 2. Lấy danh sách bệnh nhân (hỗ trợ tìm kiếm theo tên, SĐT, mã BN, CCCD, BHYT & lọc trạng thái)
const getPatients = async (req, res) => {
    try {
        const { search, deleted, gender } = req.query;
        const filter = {};

        if (search && search.trim()) {
            const keyword = search.trim();
            filter.$or = [
                { fullName: { $regex: keyword, $options: 'i' } },
                { phone: { $regex: keyword, $options: 'i' } },
                { patientCode: { $regex: keyword, $options: 'i' } },
                { cccd: { $regex: keyword, $options: 'i' } },
                { bhytCode: { $regex: keyword, $options: 'i' } }
            ];
        }

        if (deleted === 'true' || deleted === 'false') {
            filter.deleted = deleted === 'true';
        }

        if (gender && gender !== 'ALL') {
            filter.gender = gender;
        }

        const patients = await Patient.find(filter)
            .populate('userId', 'fullName phoneNumber role isLocked')
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            message: 'Lấy danh sách bệnh nhân thành công',
            data: patients
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Lỗi khi lấy danh sách bệnh nhân',
            error: error.message
        });
    }
};

// 3. Lấy thông tin một bệnh nhân
const getPatientById = async (req, res) => {
    try {
        const patient = await Patient.findById(req.params.id)
            .populate('userId', 'fullName phoneNumber role isLocked');

        if (!patient) {
            return res.status(404).json({
                success: false,
                message: 'Không tìm thấy bệnh nhân'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Lấy thông tin bệnh nhân thành công',
            data: patient
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: 'ID bệnh nhân không hợp lệ',
            error: error.message
        });
    }
};

// 4. Cập nhật bệnh nhân
const updatePatient = async (req, res) => {
    try {
        const patient = await Patient.findByIdAndUpdate(
            req.params.id,
            req.body,
            {
                new: true,
                runValidators: true
            }
        );

        if (!patient) {
            return res.status(404).json({
                success: false,
                message: 'Không tìm thấy bệnh nhân'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Cập nhật bệnh nhân thành công',
            data: patient
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: 'Không thể cập nhật bệnh nhân',
            error: error.message
        });
    }
};

// 5. Xóa bệnh nhân
const deletePatient = async (req, res) => {
    try {
        const patient = await Patient.findByIdAndDelete(req.params.id);

        if (!patient) {
            return res.status(404).json({
                success: false,
                message: 'Không tìm thấy bệnh nhân'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Xóa bệnh nhân thành công'
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: 'ID bệnh nhân không hợp lệ',
            error: error.message
        });
    }
};

// 6. Ngưng hoạt động (khóa mềm) hoặc khôi phục hồ sơ bệnh nhân
const togglePatientStatus = async (req, res) => {
    try {
        const patient = await Patient.findById(req.params.id);

        if (!patient) {
            return res.status(404).json({
                success: false,
                message: 'Không tìm thấy bệnh nhân'
            });
        }

        patient.deleted = typeof req.body.deleted === 'boolean' ? req.body.deleted : !patient.deleted;
        await patient.save();

        res.status(200).json({
            success: true,
            message: patient.deleted
                ? `Đã ngưng hoạt động hồ sơ ${patient.fullName}`
                : `Đã khôi phục hồ sơ ${patient.fullName}`,
            data: patient
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: 'Không thể cập nhật trạng thái bệnh nhân',
            error: error.message
        });
    }
};

// 7. Tra cứu nhanh bệnh nhân theo SĐT hoặc Mã BN
const findPatientsByPhoneOrCode = async (req, res) => {
    try {
        const { keyword } = req.query;
        if (!keyword || !keyword.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Vui lòng nhập số điện thoại hoặc mã bệnh nhân'
            });
        }

        const q = keyword.trim();
        const patients = await Patient.find({
            deleted: { $ne: true },
            $or: [{ phone: q }, { patientCode: q }]
        }).sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            message: 'Tra cứu bệnh nhân thành công',
            data: patients
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Lỗi tra cứu bệnh nhân',
            error: error.message
        });
    }
};

module.exports = {
    createPatient,
    getPatients,
    getPatientById,
    updatePatient,
    deletePatient,
    togglePatientStatus,
    findPatientsByPhoneOrCode
};