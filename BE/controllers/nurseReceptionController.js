const Patient = require('../models/Patient');
const Booking = require('../models/Booking');
const DoctorSchedule = require('../models/DoctorSchedule');
const Visit = require('../models/Visit');

// Hàm phụ: Chuẩn hóa dữ liệu Patient sang định dạng patientProfile mà FE đang đọc (InfoItem.jsx & ReceivingPatientsItem.jsx)
const formatPatientProfile = (patient) => {
    if (!patient) return null;
    const addressParts = (patient.address || '').split(',').map((s) => s.trim());
    return {
        patientProfileId: patient._id,
        _id: patient._id,
        patientCode: patient.patientCode || '',
        fullName: patient.fullName,
        gender:
            patient.gender === 'Nữ' || patient.gender === 'FEMALE' ? 'FEMALE' : 'MALE',
        dateOfBirth: patient.dateOfBirth,
        phoneNumber: patient.phone || '',
        identityNumber: patient.cccd || '',
        bhytCode: patient.bhytCode || '',
        district: {
            districtName: addressParts[0] || 'Chưa cập nhật'
        },
        province: {
            provinceName: addressParts[1] || ''
        }
    };
};

// 1. GET /api/nurse/patient-profiles — Tìm kiếm hồ sơ bệnh nhân tại quầy (PatientProfileServices.js)
const searchPatientProfiles = async (req, res) => {
    try {
        const { patientName, identityNumber } = req.query;
        const filter = { deleted: { $ne: true } };

        if (patientName && patientName.trim()) {
            filter.fullName = { $regex: patientName.trim(), $options: 'i' };
        }

        if (identityNumber && identityNumber.trim()) {
            const q = identityNumber.trim();
            filter.$or = [{ cccd: { $regex: q, $options: 'i' } }, { phone: { $regex: q, $options: 'i' } }];
        }

        const patients = await Patient.find(filter).sort({ createdAt: -1 }).limit(30);

        return res.status(200).json({
            success: true,
            data: patients.map(formatPatientProfile)
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Lỗi tìm kiếm hồ sơ bệnh nhân',
            error: error.message
        });
    }
};

// 2. POST /api/nurse/patient-profiles — Tạo mới hồ sơ bệnh nhân tại quầy (AddNewProfile)
const createPatientProfile = async (req, res) => {
    try {
        const {
            fullName,
            dateOfBirth,
            gender,
            phoneNumber,
            phone,
            identityNumber,
            cccd,
            address,
            districtName,
            provinceName
        } = req.body;

        if (!fullName || !fullName.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Vui lòng nhập họ và tên bệnh nhân'
            });
        }

        const formattedGender =
            gender === 'FEMALE' || gender === 'Nữ'
                ? 'Nữ'
                : gender === 'OTHER' || gender === 'Khác'
                ? 'Khác'
                : 'Nam';

        const fullAddress =
            address ||
            [districtName, provinceName].filter(Boolean).join(', ') ||
            'Chưa cập nhật';

        const patient = await Patient.create({
            fullName: fullName.trim(),
            dateOfBirth: dateOfBirth || null,
            gender: formattedGender,
            phone: (phoneNumber || phone || '').trim(),
            cccd: (identityNumber || cccd || '').trim(),
            address: fullAddress
        });

        return res.status(201).json({
            success: true,
            message: 'Tạo hồ sơ bệnh nhân thành công',
            data: formatPatientProfile(patient)
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: 'Không thể tạo hồ sơ bệnh nhân',
            error: error.message
        });
    }
};

// 3. PUT /api/nurse/patient-profiles — Cập nhật CCCD & cấp mã bệnh nhân (InfoItem.jsx)
const updatePatientProfile = async (req, res) => {
    try {
        const { patientProfileId, identityNumber } = req.body;
        const patient = await Patient.findById(patientProfileId);

        if (!patient) {
            return res.status(404).json({
                success: false,
                message: 'Không tìm thấy hồ sơ bệnh nhân'
            });
        }

        if (identityNumber && identityNumber.trim()) {
            patient.cccd = identityNumber.trim();
        }
        if (!patient.patientCode) {
            patient.patientCode = `BN${Date.now().toString().slice(-8)}${Math.floor(10 + Math.random() * 90)}`;
        }

        await patient.save();

        return res.status(200).json({
            success: true,
            message: 'Cập nhật CCCD/CMND thành công',
            data: formatPatientProfile(patient)
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: 'Lỗi cập nhật CCCD/CMND',
            error: error.message
        });
    }
};

// 4. GET /api/nurse/bookings/check-booking — Quét/nhập mã phiếu đặt trước (ReceivingPatients.jsx)
const checkBooking = async (req, res) => {
    try {
        const { bookingCode } = req.query;
        if (!bookingCode || !bookingCode.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Vui lòng nhập mã đặt trước'
            });
        }

        const booking = await Booking.findOne({
            bookingCode: bookingCode.trim().toUpperCase(),
            bookingState: { $ne: 'CANCELLED' }
        });

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: 'Không tìm thấy thông tin đặt trước'
            });
        }

        // Tìm hồ sơ Patient liên kết (nếu có) để trả về đúng object patientProfile cho ReceivingPatientsItem.jsx
        let patientDoc = null;
        if (booking.patientProfileId && booking.patientProfileId.match(/^[0-9a-fA-F]{24}$/)) {
            patientDoc = await Patient.findById(booking.patientProfileId);
        }
        if (!patientDoc && booking.patientCode && booking.patientCode !== 'Chưa cập nhật') {
            patientDoc = await Patient.findOne({ patientCode: booking.patientCode });
        }

        const patientProfile = patientDoc
            ? formatPatientProfile(patientDoc)
            : {
                  patientProfileId: booking.patientProfileId,
                  patientCode:
                      booking.patientCode && booking.patientCode !== 'Chưa cập nhật'
                          ? booking.patientCode
                          : '',
                  fullName: booking.patientName,
                  dateOfBirth: booking.patientDateOfBirth,
                  identityNumber: '',
                  district: { districtName: 'Chưa cập nhật' },
                  province: { provinceName: '' }
              };

        return res.status(200).json({
            success: true,
            data: {
                ...booking.toObject(),
                bookingId: booking._id,
                patientProfile
            }
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Lỗi kiểm tra mã đặt trước',
            error: error.message
        });
    }
};

// 5. GET /api/nurse/bookings/check-patient-code — Tìm mã bệnh nhân theo CCCD (ReceivingPatientsItem.jsx)
const checkPatientCodeByIdentity = async (req, res) => {
    try {
        const { identityNumber } = req.query;
        if (!identityNumber || !identityNumber.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Vui lòng nhập số CCCD/CMND'
            });
        }

        const patient = await Patient.findOne({
            cccd: identityNumber.trim(),
            deleted: { $ne: true }
        });

        if (!patient) {
            return res.status(404).json({
                success: false,
                message: 'Không tìm thấy mã bệnh nhân tương ứng'
            });
        }

        return res.status(200).json({
            success: true,
            data: formatPatientProfile(patient)
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Lỗi tìm kiếm mã bệnh nhân',
            error: error.message
        });
    }
};

// Tiếp nhận dùng chung Booking–Visit với khu vực khám và điều trị.
const C = require('../utils/care');
const bookingVisits = require('../utils/bookingVisits');
const createBookingAndMedicalRecord = C.action(async (req, res) => {
    const data = await bookingVisits.walkIn(req.body || {});
    res.status(data.repeated ? 200 : 201).json({ success: true, message: 'Đã tiếp nhận và mở hồ sơ khám.', data });
});
const acceptBookingAndCreateVisit = C.action(async (req, res) => {
    const data = await bookingVisits.accept(req.body?.bookingCode, req.body?.identityNumber, req.body?.roomId);
    res.json({ success: true, message: 'Đã tiếp nhận và mở hồ sơ khám.', data });
});

module.exports = {
    searchPatientProfiles,
    createPatientProfile,
    updatePatientProfile,
    checkBooking,
    checkPatientCodeByIdentity,
    createBookingAndMedicalRecord,
    acceptBookingAndCreateVisit
};