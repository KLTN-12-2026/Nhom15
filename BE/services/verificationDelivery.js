const nodemailer = require('nodemailer');
exports.available = () => ({email: false,sms: Boolean(process.env.TWILIO_ACCOUNT_SID &&process.env.TWILIO_AUTH_TOKEN &&process.env.TWILIO_FROM)});
exports.send = async ({ email, phone, code, purpose }) => {
  const body = `${purpose === 'email' ? 'Mã xác minh email' : purpose === 'signup' ? 'Mã xác minh tài khoản' : purpose === 'link' ? 'Mã liên kết hồ sơ bệnh nhân' : 'Mã đặt lại mật khẩu'} Hospital Medical Smart: ${code}. Có hiệu lực 10 phút, chỉ dùng một lần. Không chia sẻ mã này.`;
  if (email && exports.available().email) {
    const port = Number(process.env.SMTP_PORT || 587);
    const transport = nodemailer.createTransport({ host: process.env.SMTP_HOST, port, secure: port === 465, requireTLS: port !== 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000 });
    await transport.sendMail({ from: process.env.SMTP_FROM, to: {address:email}, subject: 'Mã xác minh Hospital Medical Smart', text: body }); return;
  }
  if (phone && exports.available().sms) {
    if (!/^0\d{9}$/.test(phone)) throw new Error('Invalid phone');
    const sid = process.env.TWILIO_ACCOUNT_SID;
    if (!/^AC[a-f0-9]{32}$/i.test(sid)) throw new Error('Invalid SMS configuration');
    const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, { method: 'POST', signal: AbortSignal.timeout(15000),
      headers: { Authorization: `Basic ${Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ From: process.env.TWILIO_FROM, To: `+84${phone.slice(1)}`, Body: body }) });
    if (!response.ok) throw new Error('SMS delivery failed'); return;
  }
  throw new Error('Verification channel unavailable');
};
