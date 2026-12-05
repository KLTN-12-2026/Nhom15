import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Reports from './Reports';
import Signup from './Signup';
import AccountSecurity, { RecoverPassword } from './AccountSecurity';
import Notifications from './Notifications';
import { request, download } from './api';
const mockSetToken=jest.fn();
jest.mock('./api',()=>({request:jest.fn(),download:jest.fn()}));
jest.mock('../auth/AuthProvider',()=>({useAuth:()=>({role:'User',setToken:mockSetToken})}));
const wrap = node => render(<MemoryRouter><Routes><Route path="/" element={node}/><Route path="/workspace" element={<div>Đã mở khu làm việc QA</div>}/><Route path="/auth/login" element={<div>Trang đăng nhập QA</div>}/></Routes></MemoryRouter>);
beforeEach(()=>{jest.clearAllMocks();});
const report={sourceHash:'a'.repeat(64),range:{from:'2026-12-01',to:'2026-12-02'},generatedAt:'2026-12-02T00:00:00Z',totals:{patients:2,doctors:1,visits:3,appointments:4,payments:1,revenue:100000},activity:[{period:'2026-12-02',visits:3,appointments:4,cancelled:0,completed:1,revenue:100000}],specialties:[],revenue:[],medicineUsage:[]};
test('xuất Excel dùng đúng khoảng lọc và phiên dữ liệu của báo cáo đang xem',async()=>{
 request.mockResolvedValue({data:report});download.mockResolvedValue(true);wrap(<Reports/>);
 expect(await screen.findByText('Hồ sơ bệnh nhân hiện có')).toBeTruthy();fireEvent.click(screen.getByRole('button',{name:'Xuất Excel'}));
 await waitFor(()=>expect(screen.getByRole('button',{name:'Xuất Excel'})).not.toBeDisabled());expect(download).toHaveBeenCalled();const [url,name]=download.mock.calls[0];expect(url).toContain('expectedHash='+report.sourceHash);expect(url).toContain('format=xlsx');expect(name).toMatch(/\.xlsx$/);
});
test('báo cáo lỗi quyền không hiển thị số liệu hoặc nút xuất giả',async()=>{
 request.mockRejectedValue(new Error('Không có quyền QA'));wrap(<Reports/>);expect(await screen.findByText('Không có quyền QA')).toBeTruthy();expect(screen.queryByText('Xuất Excel')).toBeNull();
});
test('đăng ký chỉ lưu phiên sau khi xác minh thành công',async()=>{
 request.mockResolvedValueOnce({data:{challengeId:'challenge-qa'},message:'Mã xác minh QA'}).mockResolvedValueOnce({data:{token:'signed-signup-qa'}});wrap(<Signup/>);
 for(const [label,value] of [['Họ tên','Người mô phỏng'],['Số điện thoại','0900000000'],['Mật khẩu','NewPassword123'],['Xác nhận mật khẩu','NewPassword123']])fireEvent.change(screen.getByLabelText(new RegExp('^'+label+' ?\\*?$')),{target:{value}});
 fireEvent.click(screen.getByRole('button',{name:'Gửi mã xác minh'}));const code=await screen.findByLabelText(/Mã xác minh 8 chữ số/);expect(mockSetToken).not.toHaveBeenCalled();fireEvent.change(code,{target:{value:'12345678'}});fireEvent.click(screen.getByRole('button',{name:'Xác minh và tạo tài khoản'}));expect(await screen.findByText('Đã mở khu làm việc QA')).toBeTruthy();expect(mockSetToken).toHaveBeenCalledWith('signed-signup-qa');
});
test('khôi phục mật khẩu gửi mã, mật khẩu mới và xác nhận cùng yêu cầu xác minh',async()=>{
 request.mockResolvedValueOnce({data:{challengeId:'reset-qa'},message:'Kiểm tra hộp thư QA'}).mockResolvedValueOnce({data:{},message:'Đã đặt lại QA'});wrap(<RecoverPassword/>);
 fireEvent.change(screen.getByLabelText(/Email hoặc số điện thoại/),{target:{value:'qa@example.test'}});fireEvent.click(screen.getByRole('button',{name:'Yêu cầu mã xác minh'}));fireEvent.change(await screen.findByLabelText(/^Mã xác minh/),{target:{value:'12345678'}});
 fireEvent.change(screen.getByLabelText(/^Mật khẩu mới/),{target:{value:'NewPassword123'}});fireEvent.change(screen.getByLabelText(/^Xác nhận mật khẩu mới/),{target:{value:'NewPassword123'}});fireEvent.click(screen.getByRole('button',{name:'Đặt lại mật khẩu'}));expect(await screen.findByText('Đã đặt lại QA')).toBeTruthy();expect(request.mock.calls[1][1].body).toEqual({challengeId:'reset-qa',code:'12345678',newPassword:'NewPassword123',confirmPassword:'NewPassword123'});
});
test('thông báo được đánh dấu đã đọc qua API rồi tải lại',async()=>{
 request.mockResolvedValueOnce({data:[{_id:'n1',title:'Lịch đã xác nhận QA',message:'Nội dung QA',createdAt:'2026-12-02T00:00:00Z'}],unread:1,pagination:{totalPages:1}}).mockResolvedValueOnce({data:{}}).mockResolvedValueOnce({data:[],unread:0,pagination:{totalPages:1}});wrap(<Notifications/>);
 fireEvent.click(await screen.findByRole('button',{name:'Đánh dấu đã đọc'}));await waitFor(()=>expect(request).toHaveBeenCalledWith('/notifications/n1/read',{method:'PATCH',body:{}}));expect(await screen.findByText('0 thông báo chưa đọc')).toBeTruthy();
});
test('đổi mật khẩu sai giữ nội dung và thông báo lỗi từ máy chủ',async()=>{
 request.mockResolvedValueOnce({data:{email:'',emailVerified:false,delivery:{email:false,sms:false}}}).mockRejectedValueOnce(new Error('Mật khẩu hiện tại chưa đúng.'));wrap(<AccountSecurity/>);
 const current=screen.getByLabelText(/^Mật khẩu hiện tại ?\*?$/);fireEvent.change(current,{target:{value:'WrongPassword123'}});fireEvent.change(screen.getByLabelText(/^Mật khẩu mới/),{target:{value:'NewPassword123'}});fireEvent.change(screen.getByLabelText(/^Xác nhận mật khẩu mới/),{target:{value:'NewPassword123'}});await screen.findByText(/Máy chủ chưa cấu hình gửi email/);fireEvent.click(screen.getByRole('button',{name:'Đổi mật khẩu và đăng nhập lại'}));expect(await screen.findByText('Mật khẩu hiện tại chưa đúng.')).toBeTruthy();expect(current.value).toBe('WrongPassword123');expect(mockSetToken).not.toHaveBeenCalled();
});
