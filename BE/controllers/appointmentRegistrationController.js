const AppointmentRegistration = require('../models/AppointmentRegistration');
const DoctorSchedule = require('../models/DoctorSchedule');
const Patient = require('../models/Patient');
const User = require('../models/User');
const { validateRegistration } = require('../utils/appointmentRegistrationValidation');
const auth = require('./authController');
const C = require('../utils/care');

// Đăng ký khám: kiểm tra số lượt khám còn trống trong ngày rồi mới tạo tài khoản + hồ sơ + yêu cầu khám.
exports.createAppointmentRegistration = async (req, res) => {
  try {
    const result = validateRegistration(req.body);
    if (result.error) {
      return res.status(400).json({ message: result.error });
    }

    if (AppointmentRegistration.db.readyState !== 1) {
      return res.status(503).json({
        message: 'Máy chủ chưa kết nối được MongoDB. Vui lòng thử lại sau.'
      });
    }

    const { fullName, phoneNumber, service, appointmentDate, symptoms } = result.data;

    const data = await C.tx(
      [User, Patient, AppointmentRegistration, DoctorSchedule],
      async (session) => {
        // 1. Kiểm tra lịch khám đang mở trong ngày appointmentDate
        const schedules = await DoctorSchedule.find({
          workDate: appointmentDate,
          status: 'ACTIVE',
          scheduleType: 'EXAMINATION'
        })
          .session(session)
          .lean();

        if (!schedules.length) {
          C.fail(
            `Ngày ${appointmentDate} hiện chưa có lịch khám nào được mở. Vui lòng chọn ngày khác.`,
            409
          );
        }

        let totalCapacity = 0;
        let bookedCount = 0;

        for (const s of schedules) {
          if (Array.isArray(s.timeSlots) && s.timeSlots.length > 0) {
            for (const slot of s.timeSlots) {
              if (slot.isAvailable === false) continue;
              totalCapacity += Number(slot.maxPatients || 0);
              bookedCount += Number(slot.bookedCount || 0);
            }
          } else {
            totalCapacity += Number(s.maxPatientsPerShift || 0);
            bookedCount += Number(s.currentQueueNumber || 0);
          }
        }

        // Chỉ đếm đơn pending (đơn confirmed đã được tính vào bookedCount khi tạo Booking)
        const pendingCount = await AppointmentRegistration.countDocuments({
          appointmentDate,
          status: 'pending'
        }).session(session);

        const remainingSlots = totalCapacity - bookedCount - pendingCount;

        if (totalCapacity <= 0 || remainingSlots <= 0) {
          C.fail(
            `Ngày ${appointmentDate} đã nhận đủ ${totalCapacity} lượt khám. Vui lòng chọn ngày khác.`,
            409
          );
        }

        // 2. Không tạo tài khoản trùng số điện thoại.
        const existingUser = await User.findOne({ phoneNumber })
          .session(session)
          .lean();

        if (existingUser) {
          C.fail(
            'Số điện thoại đã có tài khoản. Vui lòng đăng nhập hoặc liên hệ lễ tân.',
            409
          );
        }

        // 3. Không tự tạo hồ sơ trùng số điện thoại.
        const existingPatient = await Patient.findOne({
          phone: phoneNumber,
          deleted: { $ne: true }
        }).session(session).lean();

        if (existingPatient) {
          C.fail(
            'Số điện thoại đã có hồ sơ bệnh nhân. Vui lòng liên hệ lễ tân để được hỗ trợ.',
            409
          );
        }

        // 4. Tạo tài khoản bệnh nhân.
        const [user] = await User.create([{
          fullName,
          phoneNumber,
          password: auth.hashPassword('12345'),
          role: 'User',
          isFirstLogin: true,
          isLocked: false,
          initialBooking: {
            service,
            appointmentDate,
            symptoms
          }
        }], { session });

        // 5. Tạo hồ sơ bệnh nhân và liên kết với tài khoản.
        const [patient] = await Patient.create([{
          userId: user._id,
          fullName,
          phone: phoneNumber
        }], { session });

        // 6. Lưu yêu cầu đăng ký khám, vẫn chờ lễ tân xác nhận.
        const [registration] = await AppointmentRegistration.create([{
          ...result.data,
          patientId: patient._id
        }], { session });

        return {
          registration: registration.toObject(),
          account: {
            phoneNumber: user.phoneNumber,
            role: user.role,
            isFirstLogin: user.isFirstLogin
          },
          patientId: patient._id,
          slotInfo: {
            totalCapacity,
            remainingSlots: remainingSlots - 1
          }
        };
      }
    );

    return res.status(201).json({
      success: true,
      message: 'Đăng ký khám thành công. Tài khoản bệnh nhân đã được tạo. Mật khẩu mặc định là 12345. Vui lòng chờ lễ tân xác nhận lịch hẹn.',
      data: data.registration,
      account: data.account,
      patientId: data.patientId,
      slotInfo: data.slotInfo
    });

  } catch (error) {
    if (error instanceof C.CareError) {
      return C.handleError(error, res);
    }

    if (error.code === 11000) {
      return res.status(409).json({
        message: 'Số điện thoại hoặc thông tin bệnh nhân đã tồn tại. Vui lòng kiểm tra lại.'
      });
    }

    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return res.status(400).json({
        message: 'Thông tin đăng ký khám không hợp lệ.'
      });
    }

    return C.handleError(error, res);
  }
};

exports.list = C.action(async (req, res) => {
  const paging = C.page(req.query, ['status']);
  const filter = {};

  if (req.query.status) {
    filter.status = C.choice(
      req.query.status,
      ['pending', 'confirmed', 'cancelled'],
      'Trạng thái yêu cầu'
    );
  }

  res.json(await C.list(
    AppointmentRegistration,
    filter,
    paging,
    q => q
      .populate('patientId', 'patientCode fullName phone')
      .populate('bookingId', 'bookingCode bookingState date timeSlot')
  ));
});

exports.confirm = C.action(async (req, res) => {
  C.keys(req.body, [
    'patientId',
    'doctorScheduleId',
    'timeSlot',
    'expectedVersion',
    'identityConfirmed'
  ]);

  if (req.body.identityConfirmed !== true) {
    C.fail('Vui lòng đối chiếu họ tên, số điện thoại và hồ sơ trước khi xác nhận.');
  }

  const id = C.id(req.params.id);
  const patientId = C.id(req.body.patientId);
  const scheduleId = C.id(req.body.doctorScheduleId);
  const expected = C.version(req.body.expectedVersion);
  const timeSlot = C.text(req.body.timeSlot, 'Khung giờ', 100, true);

  const Booking = require('../models/Booking');
  const Schedule = require('../models/DoctorSchedule');

  const data = await C.tx([
    AppointmentRegistration,
    Booking,
    Schedule,
    require('../models/Operations').Notification
  ], async session => {
    const request = await AppointmentRegistration.findOneAndUpdate(
      { _id: id, status: 'pending', __v: expected },
      { $inc: { __v: 1 } },
      { session, returnDocument: 'after' }
    ).lean();

    if (!request) {
      C.fail('Yêu cầu đã được xử lý hoặc vừa thay đổi. Hãy tải lại.', 409);
    }

    // Đảm bảo lễ tân đang xác nhận đúng hồ sơ được tạo từ yêu cầu.
    if (request.patientId && String(request.patientId) !== String(patientId)) {
      C.fail('Hồ sơ bệnh nhân không khớp với yêu cầu đăng ký.', 409);
    }

    const schedule = await Schedule.findById(scheduleId).session(session).lean();
    if (!schedule) C.fail('Không tìm thấy ca khám.', 404);

    const rows = await require('../utils/createBookings')({
      patientProfileId: patientId,
      doctorScheduleId: scheduleId,
      date: schedule.workDate,
      timeSlot,
      requestId: `inquiry_${id}`
    }, session);

    const booking = await Booking.findByIdAndUpdate(
      rows[0]._id,
      {
        $set: {
          bookingState: 'CONFIRMED',
          confirmedBy: req.user.fullName,
          confirmedAt: new Date()
        },
        $inc: { __v: 1 }
      },
      { session, returnDocument: 'after' }
    ).lean();

    await require('../services/operations').bookingNotice(booking, session);

    const saved = await AppointmentRegistration.findByIdAndUpdate(
      id,
      {
        $set: {
          status: 'confirmed',
          bookingId: booking._id,
          processedBy: req.user._id
        }
      },
      { session, returnDocument: 'after' }
    ).lean();

    return { ...saved, booking };
  });

  res.json({
    data,
    message: 'Đã tạo và xác nhận phiếu đặt khám. Chỉ tiếp nhận thành lượt khám khi bệnh nhân đến.'
  });
});

exports.cancel = C.action(async (req, res) => {
  C.keys(req.body, ['expectedVersion', 'reason']);

  const id = C.id(req.params.id);
  const expected = C.version(req.body.expectedVersion);
  const reason = C.text(req.body.reason, 'Lý do từ chối yêu cầu', 1000, true);

  const data = await AppointmentRegistration.findOneAndUpdate(
    { _id: id, status: 'pending', __v: expected },
    {
      $set: {
        status: 'cancelled',
        cancelReason: reason,
        processedBy: req.user._id
      },
      $inc: { __v: 1 }
    },
    { returnDocument: 'after', runValidators: true }
  ).lean();

  if (!data) {
    C.fail('Yêu cầu đã xử lý hoặc vừa thay đổi. Hãy tải lại.', 409);
  }

  res.json({
    data,
    message: 'Đã lưu kết quả xử lý yêu cầu.'
  });
});