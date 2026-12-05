import React from 'react';
import { render,screen } from '@testing-library/react';
import {MemoryRouter,useLocation} from 'react-router-dom';
import AppEntry from './AppEntry';
jest.mock('./App',()=>()=> <div>Trang chủ hiện có QA</div>);
jest.mock('./care/CareApp',()=>()=> <div>Ứng dụng khám QA</div>);
jest.mock('./labs/LabApp',()=>()=> <div>Ứng dụng xét nghiệm QA</div>);
jest.mock('./clinical/ClinicalApp',()=>()=> <div>Ứng dụng lâm sàng QA</div>);
jest.mock('./operations/OperationsApp',()=>()=> <div>Ứng dụng chức năng bổ sung QA</div>);
jest.mock('./auth/Workspace',()=>()=> <div>Khu làm việc QA</div>);
jest.mock('./auth/AuthProvider',()=>({useAuth:()=>({token:null})}));
function Location(){return <output aria-label="Đường dẫn hiện tại">{useLocation().pathname}</output>;}
const at=path=>render(<MemoryRouter initialEntries={[path]}><Location/><AppEntry/></MemoryRouter>);
test('trang gốc tiếp tục mở giao diện trang chủ đã có',()=>{at('/');expect(screen.getByText('Trang chủ hiện có QA')).toBeTruthy();});
test('trang báo cáo được chuyển đến ứng dụng chức năng mới',()=>{at('/reports');expect(screen.getByText('Ứng dụng chức năng bổ sung QA')).toBeTruthy();});
test('URL tạo tài khoản bổ sung chuyển về form đăng ký khám cũ',()=>{at('/account/register');expect(screen.getByLabelText('Đường dẫn hiện tại').textContent).toBe('/auth/register');expect(screen.getByText('Trang chủ hiện có QA')).toBeTruthy();expect(screen.queryByText('Ứng dụng chức năng bổ sung QA')).toBeNull();});
test('đường dẫn đăng ký khám cũ tiếp tục mở ứng dụng trang chủ',()=>{at('/auth/register');expect(screen.getByText('Trang chủ hiện có QA')).toBeTruthy();expect(screen.getByLabelText('Đường dẫn hiện tại').textContent).toBe('/auth/register');});
test('đường dẫn khám trực tiếp vẫn yêu cầu phiên đăng nhập',()=>{at('/care');expect(screen.queryByText('Ứng dụng khám QA')).toBeNull();expect(screen.getByText('Trang chủ hiện có QA')).toBeTruthy();});
