import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider, createTheme } from '@mui/material';
import { SnackbarProvider } from 'notistack';
import AuthProvider, { useAuth } from './AuthProvider';
import RequireSession from './RequireSession';
import LoginPage from '../pages/auth/LoginPage';
import { loginWithPassword } from '../services/customer/AuthServices';
import { post } from '../services/AxiosInstance';
import { request } from '../workflow/api';
jest.mock('../services/customer/AuthServices', () => ({ loginWithPassword: jest.fn() }));
jest.mock('../services/AxiosInstance', () => ({ updateToken: jest.fn(), post: jest.fn() }));
const ok = data => ({ ok: true, status: 200, json: async () => ({ data }) });
beforeEach(() => { localStorage.clear(); global.fetch = jest.fn(); jest.clearAllMocks(); });
function Status() { const auth = useAuth(); return <div><span>{auth.role}</span><button onClick={auth.refreshSession}>Kiểm tra lại</button><button onClick={() => auth.setToken(null)}>Thoát</button></div>; }
function secured(roles = ['Doctor']) {
 return render(<MemoryRouter initialEntries={['/private']}><AuthProvider><Routes><Route path="/private" element={<RequireSession roles={roles}><Status /></RequireSession>} /><Route path="/auth/login" element={<div>Trang đăng nhập QA</div>} /></Routes></AuthProvider></MemoryRouter>);
}
test('đường dẫn nghiệp vụ yêu cầu đăng nhập kể cả khi nhập URL trực tiếp', async () => {
 secured(); expect(await screen.findByText('Trang đăng nhập QA')).toBeTruthy(); expect(fetch).not.toHaveBeenCalled();
});
test('vai trò lấy từ BE, không tin role tự sửa trong localStorage', async () => {
 localStorage.setItem('token','signed-qa'); localStorage.setItem('role','Admin');
 fetch.mockResolvedValue(ok({role:'User',fullName:'Khách QA',isFirstLogin:false}));
 secured(['Admin']); expect(await screen.findByText('Bạn không có quyền truy cập trang này')).toBeTruthy();
 expect(localStorage.getItem('role')).toBe('User');
});
test('phiên hết hạn xóa đăng nhập và chuyển về trang đăng nhập', async () => {
 localStorage.setItem('token','expired-qa'); fetch.mockResolvedValue({ok:false,status:401});
 secured(); expect(await screen.findByText('Trang đăng nhập QA')).toBeTruthy(); expect(localStorage.getItem('token')).toBeNull();
});
test('làm mới phiên không tháo màn đang nhập; đăng xuất xóa ca khám đã chọn', async () => {
 localStorage.setItem('token','signed-qa'); localStorage.setItem('doctorScheduleId','old-schedule');
 fetch.mockResolvedValue(ok({role:'Doctor',fullName:'Bác sĩ QA',isFirstLogin:false}));
 secured(); const role = await screen.findByText('Doctor');
 let finish; fetch.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
 fireEvent.click(screen.getByText('Kiểm tra lại'));
 expect(role.isConnected).toBe(true);
 await act(async () => { finish(ok({role:'Doctor',fullName:'Bác sĩ QA',isFirstLogin:false})); });
 await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
 fireEvent.click(screen.getByText('Thoát'));
 expect(await screen.findByText('Trang đăng nhập QA')).toBeTruthy(); expect(localStorage.getItem('doctorScheduleId')).toBeNull();
});
test('request của màn khám và xét nghiệm gửi token hiện tại, bỏ token sau đăng xuất', async () => {
 localStorage.setItem('token','signed-qa');
 fetch.mockResolvedValue({ok:true,status:200,text:async()=>JSON.stringify({data:[]})});
 await request('/care/visits'); expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer signed-qa');
 localStorage.removeItem('token'); await request('/care/visits'); expect(fetch.mock.calls[1][1].headers.Authorization).toBeUndefined();
});
test('đăng nhập lần đầu đổi mật khẩu rồi vào khu làm việc', async () => {
 loginWithPassword.mockResolvedValue({success:true,data:{data:'signed-qa',isFirstLogin:true,user:{fullName:'Bác sĩ QA',role:'Doctor'}}});
 post.mockResolvedValue({success:true,data:{message:'Đã đổi mật khẩu'}});
 fetch.mockResolvedValue(ok({role:'Doctor',fullName:'Bác sĩ QA',isFirstLogin:false}));
 render(<ThemeProvider theme={createTheme()}><SnackbarProvider><MemoryRouter initialEntries={['/auth/login']}><AuthProvider><Routes><Route path="/auth/login" element={<LoginPage />} /><Route path="/workspace" element={<RequireSession><div>Khu làm việc QA</div></RequireSession>} /></Routes></AuthProvider></MemoryRouter></SnackbarProvider></ThemeProvider>);
 fireEvent.change(screen.getByLabelText('Số điện thoại'),{target:{value:'0999900002'}});
 fireEvent.change(screen.getByLabelText('Mật khẩu'),{target:{value:'QAAuth123'}});
 fireEvent.click(screen.getByRole('button',{name:'Đăng nhập'}));
 expect(await screen.findByText('Đổi mật khẩu lần đầu')).toBeTruthy();
 expect(screen.queryByText('Khu làm việc QA')).toBeNull();
 fireEvent.change(screen.getByLabelText('Mật khẩu mới (tối thiểu 6 ký tự)'),{target:{value:'QAAuthChanged123'}});
 fireEvent.change(screen.getByLabelText('Xác nhận mật khẩu mới'),{target:{value:'QAAuthChanged123'}});
 fireEvent.click(screen.getByText('Xác nhận & Vào hệ thống'));
 expect(await screen.findByText('Khu làm việc QA')).toBeTruthy();
 expect(post).toHaveBeenCalledWith('/auth/change-first-password',{newPassword:'QAAuthChanged123'},{Authorization:'Bearer signed-qa'});
});
