import { API_BASE, buildVitals, createVisit, getVisit, listAll, listVisits, loadRecentVisits, rememberVisit, request, updateStatus, updateVitals, validId } from './api';

const patientId = '6ae9dc0959e2b1c666580839';
const doctorId = '6afae1f17a839542a1702cb6';
const visitId = '6afae2347a839542a1702cb7';
const response = (data, status = 200) => ({ ok: status >= 200 && status < 300, status, text: async () => typeof data === 'string' ? data : JSON.stringify(data) });

beforeEach(() => { localStorage.clear(); global.fetch = jest.fn(); });
afterEach(() => jest.restoreAllMocks());

test('tao luot kham dung patientId, doctorId va symptoms cua BE; khong gui DTO cu', async () => {
  fetch.mockResolvedValue(response({ data: { _id: visitId, status: 'waiting' } }, 201));
  await createVisit({ patientId, doctorId, reason: ' Khám lần đầu ', symptoms: ' Ho ' });
  const [url, options] = fetch.mock.calls[0];
  expect(url).toBe(`${API_BASE}/visits`);
  expect(options.method).toBe('POST');
  expect(JSON.parse(options.body)).toEqual({ patientId, doctorId, reason: 'Khám lần đầu', symptoms: 'Ho' });
  expect(options.headers.Authorization).toBeUndefined();
});

test('khong gui request khi ID hoac ly do kham khong hop le', async () => {
  expect(validId(visitId)).toBe(true);
  await expect(createVisit({ patientId: 'BN001', doctorId, reason: 'Khám' })).rejects.toThrow('Chọn bệnh nhân');
  await expect(getVisit('khong-phai-id')).rejects.toThrow('24 ký tự');
  await expect(createVisit({ patientId, doctorId, reason: ' ' })).rejects.toThrow('Lý do khám');
  expect(fetch).not.toHaveBeenCalled();
});

test('chi so trong khong thanh 0; PATCH chi gui chi so thay doi va giu nguyen chi so khac', async () => {
  const previous = { systolic: 120, diastolic: 80, temperature: 37 };
  const body = buildVitals({ systolic: '', diastolic: 80, temperature: '37.5', heartRate: '' }, previous);
  expect(body).toEqual({ temperature: 37.5 });
  fetch.mockResolvedValue(response({ data: { _id: visitId, vitals: { ...previous, ...body } } }));
  const result = await updateVitals(visitId, body);
  expect(fetch.mock.calls[0][0]).toBe(`${API_BASE}/visits/${visitId}/vitals`);
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ temperature: 37.5 });
  expect(result.data.vitals.systolic).toBe(120);
});

test('tu choi chi so ngoai gioi han, NaN va bieu mau khong thay doi', () => {
  expect(() => buildVitals({ spo2: 101 })).toThrow('SpO₂');
  expect(() => buildVitals({ heartRate: 'abc' })).toThrow('Nhịp tim');
  expect(() => buildVitals({})).toThrow('Chưa có chỉ số');
  expect(() => buildVitals({ temperature: '37' }, { temperature: 37 })).toThrow('Chưa có chỉ số');
});

test('khong cho phep bo qua buoc hoac chuyen nguoc luot da ket thuc', async () => {
  await expect(updateStatus({ _id: visitId, status: 'waiting' }, 'completed')).rejects.toThrow('Không được chuyển');
  await expect(updateStatus({ _id: visitId, status: 'completed' }, 'in_progress')).rejects.toThrow('Không được chuyển');
  expect(fetch).not.toHaveBeenCalled();
  fetch.mockResolvedValue(response({ data: { _id: visitId, status: 'in_progress' } }));
  await updateStatus({ _id: visitId, status: 'waiting' }, 'in_progress');
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ status: 'in_progress' });
});

test('doc cac trang bac si, khong bo sot bac si o trang sau', async () => {
  fetch.mockResolvedValueOnce(response({ data: [{ _id: doctorId }], pagination: { totalPages: 2 } }))
    .mockResolvedValueOnce(response({ data: [{ _id: '6afae1f17a839542a1702cb8' }], pagination: { totalPages: 2 } }));
  const doctors = await listAll('doctors');
  expect(doctors).toHaveLength(2);
  expect(fetch.mock.calls[1][0]).toContain('page=2');
});

test('giu du lieu patient/doctor da populate, filter dung ten cua BE', async () => {
  const visit = { _id: visitId, patientId: { _id: patientId, fullName: 'A' }, doctorId: { _id: doctorId, fullName: 'B' } };
  fetch.mockResolvedValue(response({ data: [visit], pagination: { totalPages: 3 } }));
  const result = await listVisits({ doctorId, status: 'waiting', page: 2 });
  expect(fetch.mock.calls[0][0]).toContain(`doctorId=${doctorId}`);
  expect(result.data[0].patientId.fullName).toBe('A');
  expect(result.pagination.totalPages).toBe(3);
});

test('chi nhan dang route thieu khi Express tra Cannot GET; loi 500 va 403 khong thanh danh sach rong', async () => {
  fetch.mockResolvedValueOnce(response('<pre>Cannot GET /api/visits</pre>', 404));
  await expect(listVisits()).rejects.toMatchObject({ missingRoute: true, status: 404 });
  fetch.mockResolvedValueOnce(response({ message: 'Không đủ quyền' }, 403));
  await expect(listVisits()).rejects.toMatchObject({ missingRoute: false, status: 403, message: 'Không đủ quyền' });
  fetch.mockResolvedValueOnce(response({ message: 'Lỗi máy chủ' }, 500));
  await expect(listVisits()).rejects.toMatchObject({ status: 500 });
});

test('trinh duyet chi luu ID; luot gan day duoc doc lai tu BE', async () => {
  rememberVisit(visitId); rememberVisit(visitId); rememberVisit('bad');
  expect(localStorage.length).toBe(1);
  expect(JSON.parse(localStorage.getItem(localStorage.key(0)))).toEqual([visitId]);
  fetch.mockResolvedValue(response({ data: { _id: visitId, status: 'completed' } }));
  const result = await loadRecentVisits({});
  expect(fetch.mock.calls[0][0]).toBe(`${API_BASE}/visits/${visitId}`);
  expect(result.data[0].status).toBe('completed');
});

test('loi ghi du lieu va loi mang duoc tra cho UI, khong tra ket qua thanh cong gia', async () => {
  fetch.mockResolvedValueOnce(response({ message: 'Lượt khám đã hoàn thành.' }, 409));
  await expect(updateVitals(visitId, { temperature: 37 })).rejects.toMatchObject({ status: 409 });
  fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));
  await expect(request('/patients')).rejects.toThrow('Không kết nối được BE');
});
