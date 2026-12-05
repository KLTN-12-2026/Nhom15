import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import RegisterPage from './RegisterPage';
import { postNonAuth } from '../../services/AxiosInstance';
import { useSnackbar } from 'notistack';

jest.mock('../customer/Home', () => () => <div>Nền trang chủ QA</div>);
jest.mock('../../services/AxiosInstance', () => ({ postNonAuth: jest.fn() }));
jest.mock('notistack', () => ({ useSnackbar: jest.fn() }));

const enqueue = jest.fn();
const body = { fullName: 'Bệnh nhân giả lập QA', phoneNumber: '0900000001', service: 'Khám Nội khoa', appointmentDate: '2030-12-20', symptoms: 'Triệu chứng giả lập QA' };
function open() {
  return render(<MemoryRouter initialEntries={['/auth/register']}><Routes>
    <Route path="/auth/register" element={<RegisterPage />} />
    <Route path="/" element={<h1>Trang chủ QA</h1>} />
  </Routes></MemoryRouter>);
}
async function fill() {
  fireEvent.change(screen.getByPlaceholderText('Họ và tên'), { target: { value: body.fullName } });
  fireEvent.change(screen.getByPlaceholderText('Số điện thoại'), { target: { value: body.phoneNumber } });
  fireEvent.mouseDown(screen.getByText('Chọn dịch vụ', { selector: 'span' }));
  fireEvent.click(await screen.findByRole('option', { name: body.service }));
  fireEvent.change(document.querySelector('input[type="date"]'), { target: { value: body.appointmentDate } });
  fireEvent.change(screen.getByPlaceholderText('Mô tả'), { target: { value: body.symptoms } });
  fireEvent.submit(screen.getByRole('button', { name: 'Đăng ký khám' }).closest('form'));
}
beforeEach(() => {
  jest.clearAllMocks();
  useSnackbar.mockReturnValue({ enqueueSnackbar: enqueue });
});

test('form cũ gửi yêu cầu khám đến BE, không yêu cầu tài khoản/email/OTP', async () => {
  postNonAuth.mockResolvedValue({ success: true, data: { message: 'Đã lưu yêu cầu khám QA' } });
  open();
  expect(screen.getByText('Nền trang chủ QA')).toBeTruthy();
  expect(document.querySelector('input[type="email"]')).toBeNull();
  expect(document.querySelector('input[type="password"]')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Gửi mã xác minh' })).toBeNull();
  await fill();
  expect(await screen.findByRole('heading', { name: 'Trang chủ QA' })).toBeTruthy();
  expect(postNonAuth).toHaveBeenCalledTimes(1);
  expect(postNonAuth).toHaveBeenCalledWith('/appointment-registrations', body);
  expect(enqueue).toHaveBeenCalledWith('Đã lưu yêu cầu khám QA', expect.objectContaining({ variant: 'success' }));
});

test('BE từ chối lưu thì giữ form và thông tin đã nhập để sửa hoặc gửi lại', async () => {
  postNonAuth.mockResolvedValue({ success: false, error: 'Chưa lưu được yêu cầu khám QA' });
  open();
  await fill();
  await screen.findByRole('button', { name: 'Đăng ký khám' });
  expect(enqueue).toHaveBeenCalledWith('Chưa lưu được yêu cầu khám QA', { variant: 'error' });
  expect(screen.getByPlaceholderText('Họ và tên').value).toBe(body.fullName);
  expect(screen.queryByRole('heading', { name: 'Trang chủ QA' })).toBeNull();
});
