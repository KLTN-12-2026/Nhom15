const mongoose = require('mongoose');
const ClinicalRecord = require('../models/ClinicalRecord');
const Visit = require('../models/Visit');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const { validId, validateClinical, ClinicalError, handleError } = require('../utils/clinicalValidation');

exports.getClinicalRecord = async (req, res) => {
  try {
    if (!validId(req.params.visitId)) return res.status(400).json({ message: 'Mã lượt khám không hợp lệ.' });
    const visit = await Visit.findById(req.params.visitId)
      .populate('patientId', 'patientCode fullName dateOfBirth gender')
      .populate('doctorId', 'doctorCode fullName specialty isActive').lean();
    if (!visit) return res.status(404).json({ message: 'Không tìm thấy lượt khám.' });
    await require('../utils/clinicalAccess').assertVisit(req.user,visit);
    const data = await ClinicalRecord.findById(visit._id).lean();
    if (data && (String(data.patientId) !== String(visit.patientId?._id) || String(data.doctorId) !== String(visit.doctorId?._id)))
      throw new ClinicalError(409, 'Bệnh nhân hoặc bác sĩ phụ trách đã thay đổi. Vui lòng liên hệ người quản trị để kiểm tra hồ sơ.', 'ASSIGNMENT_CHANGED');
    return res.json({ data, visit });
  } catch (error) { return handleError(error, res); }
};

exports.saveClinicalRecord = async (req, res) => {
  try {
    if (!validId(req.params.visitId)) return res.status(400).json({ message: 'Mã lượt khám không hợp lệ.' });
    const checked = validateClinical(req.body);
    if (checked.error) return res.status(400).json({ message: checked.error });
    const body = checked.data;
    // Tạo collection/index trước transaction; không tự sửa model hay route lượt khám hiện có.
    await ClinicalRecord.init();
    const data = await mongoose.connection.transaction(async session => {
      // Ghi vào Visit để tuần tự hóa với thao tác hoàn thành/hủy lượt khám.
      // Nếu transaction thất bại, thay đổi __v/updatedAt này cũng được hoàn tác.
      const visit = await Visit.findOneAndUpdate(
        { _id: req.params.visitId, status: 'in_progress' },
        { $inc: { __v: 1 } }, { session, returnDocument: 'after', runValidators: true }
      ).lean();
      if (!visit) {
        const exists = await Visit.exists({ _id: req.params.visitId }).session(session);
        throw new ClinicalError(exists ? 409 : 404, exists
          ? 'Chỉ lưu thông tin khi lượt khám đang diễn ra. Vui lòng kiểm tra lại trạng thái lượt khám.'
          : 'Không tìm thấy lượt khám.', exists ? 'VISIT_LOCKED' : 'VISIT_NOT_FOUND');
      }
      await require('../utils/clinicalAccess').assertVisit(req.user,visit,session);
      if (!visit.doctorId) throw new ClinicalError(409, 'Lượt khám chưa có bác sĩ phụ trách.', 'DOCTOR_REQUIRED');
      // Không chạy song song các thao tác trong cùng transaction.
      const doctor = await Doctor.findById(visit.doctorId).session(session).lean();
      if (!doctor || !doctor.isActive)
        throw new ClinicalError(409, 'Bác sĩ phụ trách không còn hoạt động. Vui lòng kiểm tra lại thông tin bác sĩ.', 'DOCTOR_INACTIVE');
      const patient = await Patient.exists({ _id: visit.patientId }).session(session);
      if (!patient) throw new ClinicalError(409, 'Không tìm thấy hồ sơ bệnh nhân của lượt khám.', 'PATIENT_NOT_FOUND');
      const previous = await ClinicalRecord.findById(visit._id).session(session).lean();
      const now = new Date();
      if (!previous) {
        if (body.expectedVersion !== null) throw new ClinicalError(409, 'Thông tin khám đã thay đổi. Vui lòng xem bản mới trước khi tiếp tục.', 'RECORD_CHANGED');
        const [created] = await ClinicalRecord.create([{
          _id: visit._id, visitId: visit._id, patientId: visit.patientId, doctorId: visit.doctorId,
          clinicalNotes: body.clinicalNotes, diagnosis: body.diagnosis, preliminaryDiagnosis: body.preliminaryDiagnosis, recordedAt: now
        }], { session });
        return created.toObject();
      }
      if (body.expectedVersion !== previous.version)
        throw new ClinicalError(409, 'Thông tin khám vừa được cập nhật. Vui lòng xem bản mới trước khi tiếp tục.', 'RECORD_CHANGED');
      if (String(previous.patientId) !== String(visit.patientId) || String(previous.doctorId) !== String(visit.doctorId))
        throw new ClinicalError(409, 'Bệnh nhân hoặc bác sĩ phụ trách đã thay đổi. Vui lòng liên hệ người quản trị để kiểm tra hồ sơ.', 'ASSIGNMENT_CHANGED');
      if (previous.clinicalNotes === body.clinicalNotes && previous.diagnosis === body.diagnosis && (previous.preliminaryDiagnosis || '') === body.preliminaryDiagnosis)
        throw new ClinicalError(400, 'Nội dung khám chưa có thay đổi để lưu.', 'NOT_CHANGED');
      if (!body.correctionReason) throw new ClinicalError(400, 'Vui lòng nhập lý do chỉnh sửa thông tin khám.', 'CORRECTION_REASON_REQUIRED');
      const updated = await ClinicalRecord.findOneAndUpdate(
        { _id: previous._id, version: body.expectedVersion },
        { $set: { clinicalNotes: body.clinicalNotes, diagnosis: body.diagnosis, preliminaryDiagnosis: body.preliminaryDiagnosis, recordedAt: now },
          $inc: { version: 1 }, $push: { history: {
            version: previous.version, clinicalNotes: previous.clinicalNotes, diagnosis: previous.diagnosis, preliminaryDiagnosis: previous.preliminaryDiagnosis || '',
            recordedAt: previous.recordedAt, changedAt: now,
            changedByDoctorId: visit.doctorId, correctionReason: body.correctionReason
          } } }, { session, returnDocument: 'after', runValidators: true }
      ).lean();
      if (!updated) throw new ClinicalError(409, 'Thông tin khám vừa được cập nhật. Vui lòng xem bản mới trước khi tiếp tục.', 'RECORD_CHANGED');
      return updated;
    }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' }, maxCommitTimeMS: 10000 });
    return res.status(body.expectedVersion === null ? 201 : 200).json({ message: 'Đã lưu ghi chú khám và kết luận chẩn đoán.', data });
  } catch (error) { return handleError(error, res); }
};
