const path = require('node:path');
const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const labels = { activity: 'Hoạt động khám bệnh', specialties: 'Bệnh nhân theo chuyên khoa', revenue: 'Doanh thu đã thu', medicineUsage: 'Thuốc đã cấp' };
const columns = {
  activity: [['period', 'Thời gian'], ['appointments', 'Lịch khám'], ['cancelled', 'Lịch hủy'], ['visits', 'Lượt khám'], ['completed', 'Hoàn thành'], ['revenue', 'Doanh thu (VNĐ)']],
  specialties: [['specialty', 'Chuyên khoa'], ['patients', 'Bệnh nhân riêng biệt'], ['visits', 'Lượt khám']],
  revenue: [['receipt', 'Phiếu thu'], ['invoice', 'Hóa đơn'], ['date', 'Ngày thu (Việt Nam)'], ['method', 'Hình thức'], ['amount', 'Đã thu (VNĐ)']],
  medicineUsage: [['code', 'Mã thuốc'], ['name', 'Tên thuốc'], ['unit', 'Đơn vị'], ['quantity', 'Số lượng đã cấp'], ['prescriptions', 'Số đơn']]
};
exports.labels = labels;
exports.xlsx = async (report, type) => {
  const book = new ExcelJS.Workbook(); book.creator = 'Nhom15'; book.created = new Date(report.generatedAt);
  const sheet = book.addWorksheet('Bao cao'); sheet.addRow([labels[type]]); sheet.addRow([`Từ ${report.range.from} đến ${report.range.to} · Asia/Ho_Chi_Minh`]);
  sheet.addRow(columns[type].map(([, label]) => label));
  // Văn bản luôn ghi kiểu string: không chuyển dữ liệu người dùng thành công thức Excel.
  for (const row of report[type]) sheet.addRow(columns[type].map(([key]) => typeof row[key] === 'number' ? row[key] : String(row[key] ?? '')));
  sheet.columns.forEach(column => { column.width = 25; }); sheet.getRow(3).font = { bold: true }; sheet.views = [{ state: 'frozen', ySplit: 3 }];
  sheet.autoFilter = { from: { row: 3, column: 1 }, to: { row: Math.max(3, sheet.rowCount), column: columns[type].length } };
  return Buffer.from(await book.xlsx.writeBuffer());
};
exports.pdf = async (title, subtitle, headings, rows) => new Promise((resolve, reject) => {
  const doc = new PDFDocument({ size: 'A4', layout: headings.length > 4 ? 'landscape' : 'portrait', margin: 36, bufferPages: true });
  const chunks = []; doc.on('data', chunk => chunks.push(chunk)); doc.on('error', reject); doc.on('end', () => resolve(Buffer.concat(chunks)));
  doc.font(path.join(__dirname, '../assets/fonts/DejaVuSans.ttf'));
  doc.fontSize(16).text(title); doc.moveDown(0.4); doc.fontSize(9).text(subtitle); doc.moveDown();
  const width = doc.page.width - 72, cell = width / headings.length;
  const draw = (values, header = false) => {
    const texts = values.map(v => String(v ?? '').replace(/\s+/g,' ').slice(0,1000)); doc.fontSize(header ? 9 : 8);
    const height = Math.max(...texts.map(t => doc.heightOfString(t, { width: cell - 12 })), 12) + 12;
    if (doc.y + height > doc.page.height - 55) { doc.addPage(); if (!header) draw(headings, true); }
    const y = doc.y;
    if (header) doc.rect(36, y, width, height).fill('#e8f3f8').fillColor('#17344a');
    texts.forEach((t, i) => doc.text(t, 42 + i * cell, y + 6, { width: cell - 12 }));
    doc.y = y + height; doc.moveTo(36, doc.y).lineTo(36 + width, doc.y).strokeColor('#d4dfe5').stroke(); doc.x = 36;
  };
  draw(headings, true); for (const row of rows) draw(row);
  if (!rows.length) doc.moveDown().text('Không có dữ liệu trong khoảng đã chọn.');
  const pages = doc.bufferedPageRange();
  for (let i = pages.start; i < pages.start + pages.count; i++) { doc.switchToPage(i); doc.fontSize(8).text(`Trang ${i + 1}/${pages.count}`, 36, doc.page.height - 30, { lineBreak: false }); }
  doc.end();
});
exports.reportPdf = (report, type) => exports.pdf(labels[type], `Từ ${report.range.from} đến ${report.range.to} · Múi giờ Việt Nam`, columns[type].map(([, label]) => label), report[type].map(row => columns[type].map(([key]) => typeof row[key]==='number'?row[key].toLocaleString('vi-VN'):row[key])));
exports.receipt = (invoice, payment) => {
  const paid = invoice.status === 'paid' && payment;
  const title = paid ? `Phiếu thu ${payment.code}` : `Hóa đơn ${invoice.code}`;
  const subtitle = `Hóa đơn ${invoice.code} · ${invoice.patient.fullName} · ${invoice.patient.patientCode}\n${paid ? `Đã thu ${payment.amount.toLocaleString('vi-VN')} VNĐ lúc ${new Date(payment.recordedAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}` : invoice.status === 'cancelled' ? 'ĐÃ HỦY · Không dùng để thu tiền' : 'CHƯA THANH TOÁN'}\nTổng khoản thu ${invoice.subtotal.toLocaleString('vi-VN')} · Giảm ${invoice.discount.toLocaleString('vi-VN')} · Cần thanh toán ${invoice.total.toLocaleString('vi-VN')} VNĐ\nBản tra cứu nội bộ, không thay thế hóa đơn điện tử theo quy định.`;
  return exports.pdf(title, subtitle, ['Khoản thu', 'SL', 'Đơn vị', 'Đơn giá (VNĐ)', 'Thành tiền (VNĐ)'], invoice.items.map(i => [i.name, i.quantity, i.unit, i.unitPrice.toLocaleString('vi-VN'), i.amount.toLocaleString('vi-VN')]));
};
