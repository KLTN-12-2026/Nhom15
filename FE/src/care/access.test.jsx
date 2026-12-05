import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import CareApp from './CareApp';
import RequireSession, { STAFF_ROLES } from '../auth/RequireSession';
import { useAuth } from '../auth/AuthProvider';
import { request } from '../workflow/api';
import Reception from './Reception';

jest.mock('../auth/AuthProvider', () => ({ useAuth: jest.fn() }));
jest.mock('../workflow/api', () => ({ ...jest.requireActual('../workflow/api'), request: jest.fn() }));
jest.mock('./Reception', () => ({ __esModule: true, default: jest.fn(() => <h1>Quầy tiếp nhận QA</h1>) }));
jest.mock('./Medicines', () => ({ __esModule: true, default: () => <h1>Quản lý danh mục thuốc QA</h1> }));
jest.mock('./Stock', () => ({ __esModule: true, default: () => <h1>Quản lý kho thuốc QA</h1> }));
jest.mock('./Prescriptions', () => ({ ...jest.requireActual('./Prescriptions'), __esModule: true, default: () => <h1>Cấp thuốc theo đơn QA</h1> }));

const visitId = '6afae2347a839542a1702cb7';
const visit = {
  _id: visitId, patientId: { _id: '6ae9dc0959e2b1c666580839', fullName: 'Bệnh nhân QA', patientCode: 'QA001' },
  doctorId: { _id: '6afae1f17a839542a1702cb6', fullName: 'Bác sĩ QA' }, status: 'in_progress', vitals: {}, __v: 0
};
function Location() { return <output aria-label="Đường dẫn hiện tại">{useLocation().pathname}</output>; }
function Entry() {
  const { pathname } = useLocation();
  if (pathname === '/workspace') return <h1>Khu làm việc QA</h1>;
  if (pathname === '/auth/login') return <h1>Đăng nhập QA</h1>;
  return <RequireSession roles={STAFF_ROLES}><CareApp /></RequireSession>;
}
function open(role, path) {
  useAuth.mockReturnValue({ token: 'signed-test-token', role, fullName: 'Tài khoản QA', requestLogout: jest.fn() });
  return render(<MemoryRouter initialEntries={[path]}><Location /><Entry /></MemoryRouter>);
}
beforeEach(() => {
  jest.clearAllMocks();
  Reception.mockImplementation(() => <h1>Quầy tiếp nhận QA</h1>);
  request.mockImplementation(async path => {
    if (path.includes('/context')) return { data: { visit, booking: null, patientHistory: null, clinical: null, labs: [], imaging: [], prescription: null, followUps: [] } };
    return { data: [], pagination: { totalPages: 1 } };
  });
});

test.each(['Doctor', 'HeadDoctor'])('%s mở URL tiếp nhận trực tiếp được đưa về khám và điều trị', async role => {
  open(role, '/care/reception');
  expect(await screen.findByRole('heading', { name: 'Danh sách lượt khám' })).toBeTruthy();
  expect(await screen.findByText('Chưa có lượt khám phù hợp với bộ lọc.')).toBeTruthy();
  expect(screen.getByLabelText('Đường dẫn hiện tại').textContent).toBe('/care');
  expect(Reception).not.toHaveBeenCalled();
  expect(screen.queryByRole('link', { name: 'Tiếp nhận lượt mới' })).toBeNull();
  const nav = within(screen.getByRole('navigation', { name: 'Điều hướng khám và điều trị' }));
  expect(nav.queryByRole('link', { name: 'Danh mục thuốc' })).toBeNull();
  expect(nav.queryByRole('link', { name: 'Cấp thuốc theo đơn' })).toBeNull();
});

test.each(['Nurse', 'HeadNurse', 'SupportAgent', 'Admin'])('%s vẫn vào được quầy tiếp nhận và có nút tiếp nhận trên danh sách', async role => {
  const first = open(role, '/care/reception');
  expect(await screen.findByRole('heading', { name: 'Quầy tiếp nhận QA' })).toBeTruthy();
  first.unmount();
  open(role, '/care');
  expect(await screen.findByRole('link', { name: 'Tiếp nhận lượt mới' })).toBeTruthy();
  expect(await screen.findByText('Chưa có lượt khám phù hợp với bộ lọc.')).toBeTruthy();
});

test.each(['/care/medicines', '/care/stock', '/care/prescriptions', '/care/appointments'])('bác sĩ không mở được trang nghiệp vụ riêng qua %s', async path => {
  open('Doctor', path);
  expect(await screen.findByRole('heading', { name: 'Danh sách lượt khám' })).toBeTruthy();
  expect(await screen.findByText('Chưa có lượt khám phù hợp với bộ lọc.')).toBeTruthy();
  expect(screen.getByLabelText('Đường dẫn hiện tại').textContent).toBe('/care');
});

test.each([
  ['/care/medicines', 'Quản lý danh mục thuốc QA'],
  ['/care/stock', 'Quản lý kho thuốc QA'],
  ['/care/prescriptions', 'Cấp thuốc theo đơn QA']
])('dược sĩ vẫn sử dụng được %s', async (path, title) => {
  open('Pharmacist', path);
  expect(await screen.findByRole('heading', { name: title })).toBeTruthy();
  const nav = within(screen.getByRole('navigation', { name: 'Điều hướng khám và điều trị' }));
  expect(nav.getByRole('link', { name: 'Danh mục thuốc' })).toBeTruthy();
  expect(nav.getByRole('link', { name: 'Cấp thuốc theo đơn' })).toBeTruthy();
});

test('dược sĩ không mở quầy tiếp nhận bằng URL', async () => {
  open('Pharmacist', '/care/reception');
  expect(await screen.findByRole('heading', { name: 'Khu làm việc QA' })).toBeTruthy();
  expect(Reception).not.toHaveBeenCalled();
});

test('bác sĩ vẫn kê đơn trong hồ sơ khám, không có thao tác cấp thuốc', async () => {
  open('Doctor', `/care/visits/${visitId}?tab=prescription`);
  expect(await screen.findByRole('tab', { name: 'Kê đơn và điều trị' })).toBeTruthy();
  expect(screen.getByRole('tab', { name: 'Khám và chẩn đoán' })).toBeTruthy();
  const save = await screen.findByRole('button', { name: 'Lưu bản nháp đơn và điều trị' });
  await waitFor(() => expect(save.disabled).toBe(false));
  fireEvent.click(screen.getByRole('button', { name: 'Thêm dòng thuốc' }));
  expect(screen.getByLabelText(/Chọn thuốc/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Cấp thuốc' })).toBeNull();
});

test('chưa đăng nhập không được mở quầy tiếp nhận', async () => {
  useAuth.mockReturnValue({ token: null });
  render(<MemoryRouter initialEntries={['/care/reception']}><Entry /></MemoryRouter>);
  expect(await screen.findByRole('heading', { name: 'Đăng nhập QA' })).toBeTruthy();
  expect(Reception).not.toHaveBeenCalled();
});
