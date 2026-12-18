const SERVICES = [
  'Khám tổng quát', 'Khám Nội khoa', 'Khám Ngoại khoa', 'Khám Nhi khoa',
  'Khám Sản - Phụ khoa', 'Khám Tai - Mũi - Họng', 'Khám Răng - Hàm - Mặt',
  'Khám Da liễu', 'Xét nghiệm & Chẩn đoán hình ảnh'
];

// Ngày hẹn giữ nguyên YYYY-MM-DD theo múi giờ Việt Nam.
function todayInVietnam(now = new Date()) {
  return new Date(now.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// Ngày đăng ký sớm nhất: cách hiện tại ít nhất 1 ngày trống (ví dụ nay 18 thì 20 mới đăng ký được).
function minAppointmentDateInVietnam(now = new Date(), minGapDays = 2) {
  return new Date(now.getTime() + 7 * 60 * 60 * 1000 + minGapDays * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
}

function isCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function normalizePhone(value) {
  const phone = value.trim().replace(/[\s().-]/g, '').replace(/^\+84/, '0');
  return /^0\d{9}$/.test(phone) ? phone : null;
}

function validateRegistration(body, now = new Date()) {
  if (!body || typeof body !== 'object' || Array.isArray(body))
    return { error: 'Nội dung đăng ký phải là một object JSON.' };
  const allowed = ['fullName', 'phoneNumber', 'service', 'appointmentDate', 'symptoms'];
  if (Object.keys(body).some(key => !allowed.includes(key)))
    return { error: 'Đăng ký chứa trường không được hỗ trợ.' };
  if (typeof body.fullName !== 'string' || !body.fullName.trim() || body.fullName.trim().length > 150)
    return { error: 'Họ và tên là chuỗi bắt buộc, tối đa 150 ký tự.' };
  if (typeof body.phoneNumber !== 'string' || body.phoneNumber.length > 40)
    return { error: 'Số điện thoại không hợp lệ.' };
  const phoneNumber = normalizePhone(body.phoneNumber);
  if (!phoneNumber) return { error: 'Nhập số điện thoại Việt Nam gồm 10 chữ số hoặc dạng +84.' };
  if (typeof body.service !== 'string' || !SERVICES.includes(body.service))
    return { error: 'Vui lòng chọn dịch vụ khám hợp lệ.' };
  if (!isCalendarDate(body.appointmentDate))
    return { error: 'Ngày hẹn phải là ngày hợp lệ theo định dạng YYYY-MM-DD.' };
  const minDate = minAppointmentDateInVietnam(now);
  if (body.appointmentDate < minDate)
    return { error: `Ngày hẹn phải cách ngày hiện tại ít nhất 1 ngày (chỉ được đăng ký từ ngày ${minDate} trở đi).` };
  if (body.symptoms !== undefined && (typeof body.symptoms !== 'string' || body.symptoms.length > 5000))
    return { error: 'Mô tả triệu chứng phải là chuỗi, tối đa 5000 ký tự.' };
  return { data: {
    fullName: body.fullName.trim(), phoneNumber, service: body.service,
    appointmentDate: body.appointmentDate, symptoms: (body.symptoms || '').trim()
  } };
}

module.exports = {
  SERVICES,
  todayInVietnam,
  minAppointmentDateInVietnam,
  isCalendarDate,
  normalizePhone,
  validateRegistration
};
