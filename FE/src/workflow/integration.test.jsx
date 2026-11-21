import React from 'react';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from '../App';

const interact = Object.fromEntries(['click', 'type', 'clear'].map(method => [method, (...args) => act(async () => { userEvent[method](...args); })]));

const patient = { _id: '6ae9dc0959e2b1c666580839', patientCode: 'BN001', fullName: 'Nguyen Van A', gender: 'Nam', phone: '0900000000' };
const doctor = { _id: '6afae1f17a839542a1702cb6', doctorCode: 'BS001', fullName: 'Nguyen Van B', specialty: 'Noi khoa', isActive: true };
const visitId = '6afae2347a839542a1702cb7';
const response = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(body) });

function backend(initialVisit = null) {
  let visit = initialVisit;
  let count = 0;
  const writes = [];
  let rejectVitals = false;
  const populated = () => ({ ...visit, patientId: patient, doctorId: doctor });
  global.fetch = jest.fn(async (address, options) => {
    const path = new URL(address).pathname;
    const method = options.method;
    if (method === 'GET' && path === '/api/patients') return response({ data: [patient] });
    if (method === 'GET' && path === '/api/doctors') return response({ data: [doctor], pagination: { totalPages: 1 } });
    if (method === 'GET' && path === '/api/visits') return response({ data: visit ? [populated()] : [], pagination: { totalPages: 1, total: visit ? 1 : 0 } });
    if (method === 'POST' && path === '/api/visits') {
      const body = JSON.parse(options.body); writes.push({ method, path, body });
      visit = { _id: visitId, ...body, status: 'waiting', createdAt: '2026-11-21T03:00:00Z', updatedAt: '2026-11-21T03:00:00Z' };
      return response({ data: visit }, 201);
    }
    if (method === 'GET' && path === `/api/visits/${visitId}`) return response({ data: populated() });
    if (method === 'PATCH' && path === `/api/visits/${visitId}/vitals`) {
      const body = JSON.parse(options.body); writes.push({ method, path, body });
      if (rejectVitals) return response({ message: 'Xung đột: lượt khám đã được khóa trên BE.' }, 409);
      visit = { ...visit, vitals: { ...visit.vitals, ...body }, updatedAt: `2026-11-21T03:00:${String(++count).padStart(2, '0')}Z` };
      return response({ data: visit });
    }
    if (method === 'PATCH' && path === `/api/visits/${visitId}/status`) {
      const body = JSON.parse(options.body); writes.push({ method, path, body });
      visit = { ...visit, ...body, updatedAt: `2026-11-21T03:00:${String(++count).padStart(2, '0')}Z` };
      return response({ data: visit });
    }
    throw new Error(`Unexpected request: ${method} ${path}`);
  });
  return { writes, getVisit: () => visit, rejectVitals: () => { rejectVitals = true; } };
}
const renderAt = path => render(<MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><App /></MemoryRouter>);
beforeEach(() => localStorage.clear());

test('mot luot kham dung chung tu le tan qua dieu duong den bac si, luu dung API va khoa sau hoan tat', async () => {
  const be = backend(); renderAt('/reception');
  const patients = await screen.findByRole('combobox', { name: 'Tìm theo mã, tên hoặc số điện thoại' });
  await waitFor(() => expect(patients).not.toBeDisabled());
  await interact.type(patients, 'Nguyen');
  await interact.click(await screen.findByRole('option', { name: /BN001/ }));
  await interact.type(screen.getByRole('combobox', { name: 'Bác sĩ phụ trách' }), 'Nguyen');
  await interact.click(await screen.findByRole('option', { name: /BS001/ }));
  await interact.type(screen.getByRole('textbox', { name: /Lý do khám/ }), 'Kham lan dau');
  await interact.type(screen.getByLabelText('Triệu chứng do người đến khám cung cấp'), 'Ho');
  await interact.click(screen.getByRole('button', { name: 'Tạo lượt khám' }));
  await interact.click(await screen.findByRole('link', { name: 'Mở phần dấu hiệu sinh tồn' }));
  const temperature = await screen.findByRole('spinbutton', { name: 'Nhiệt độ' });
  await interact.type(temperature, '37.5');
  await interact.click(screen.getByRole('button', { name: 'Lưu chỉ số vào lượt khám' }));
  await waitFor(() => expect(be.getVisit().vitals).toEqual({ temperature: 37.5 }));
  const nav = within(screen.getByRole('navigation', { name: 'Khu vực nghiệp vụ' }));
  await interact.click(nav.getByRole('link', { name: /^Bác sĩ/ }));
  await interact.click(await screen.findByRole('link', { name: 'Mở lượt khám' }));
  await interact.click(await screen.findByRole('button', { name: 'Bắt đầu khám' }));
  await interact.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Xác nhận' }));
  await waitFor(() => expect(be.getVisit().status).toBe('in_progress'));
  await interact.click(await screen.findByRole('button', { name: 'Hoàn tất lượt khám' }));
  await interact.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Xác nhận' }));
  await waitFor(() => expect(screen.getByRole('spinbutton', { name: 'Nhiệt độ' })).toBeDisabled());
  expect(be.getVisit().status).toBe('completed');
  expect(be.writes.map(row => row.path)).toEqual(['/api/visits', `/api/visits/${visitId}/vitals`, `/api/visits/${visitId}/status`, `/api/visits/${visitId}/status`]);
  expect(be.writes[0].body).toEqual({ patientId: patient._id, doctorId: doctor._id, reason: 'Kham lan dau', symptoms: 'Ho' });
  expect(screen.queryByRole('button', { name: 'Lưu chỉ số vào lượt khám' })).not.toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem(localStorage.key(0)))).toEqual([visitId]);
}, 30000);

test('API tu choi luu thi hien loi, khong bao thanh cong va khong ghi gia tri moi vao BE', async () => {
  const be = backend({ _id: visitId, patientId: patient._id, doctorId: doctor._id, reason: 'Kham', status: 'waiting', vitals: { temperature: 37 }, updatedAt: '2026-11-21T03:00:00Z' });
  be.rejectVitals(); renderAt(`/nurse/visits/${visitId}`);
  const input = await screen.findByRole('spinbutton', { name: 'Nhiệt độ' });
  await interact.clear(input); await interact.type(input, '38');
  await interact.click(screen.getByRole('button', { name: 'Lưu chỉ số vào lượt khám' }));
  expect(await screen.findByText('Xung đột: lượt khám đã được khóa trên BE.')).toBeInTheDocument();
  expect(be.getVisit().vitals.temperature).toBe(37);
  expect(screen.queryByText('Đã lưu dấu hiệu sinh tồn trên BE.')).not.toBeInTheDocument();
});
