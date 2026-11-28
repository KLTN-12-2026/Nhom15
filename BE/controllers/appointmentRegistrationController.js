const AppointmentRegistration = require('../models/AppointmentRegistration');
const { validateRegistration } = require('../utils/appointmentRegistrationValidation');

exports.createAppointmentRegistration = async (req, res) => {
  try {
    const result = validateRegistration(req.body);
    if (result.error) return res.status(400).json({ message: result.error });
    if (AppointmentRegistration.db.readyState !== 1)
      return res.status(503).json({ message: 'Máy chủ chưa kết nối được Cơ Sở Dữ Liệu. Vui lòng thử lại sau.' });
    // Chỉ phản hồi thành công sau khi MongoDB xác nhận đã ghi dữ liệu.
    const registration = await AppointmentRegistration.create(result.data);
    return res.status(201).json({
      message: 'Đã lưu yêu cầu đăng ký khám. Vui lòng chờ lễ tân xác nhận lịch hẹn.',
      data: registration
    });
  } catch (error) {
    if (error.name === 'ValidationError' || error.name === 'CastError')
      return res.status(400).json({ message: 'Thông tin đăng ký khám không hợp lệ.' });
    console.error('Appointment registration API:', error.name);
    return res.status(503).json({
      message: 'Chưa xác nhận được việc lưu đăng ký khám. Vui lòng liên hệ lễ tân nếu đã gửi trước đó.'
    });
  }
};