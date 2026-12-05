import React from 'react';
import { render,screen } from '@testing-library/react';
import {MemoryRouter,Routes,Route} from 'react-router-dom';
import Visit from './Visits';
import {request} from '../workflow/api';
jest.mock('../workflow/api',()=>({...jest.requireActual('../workflow/api'),request:jest.fn()}));
jest.mock('../auth/AuthProvider',()=>({useAuth:()=>({role:'Nurse'})}));
test('điều dưỡng mở lượt được phân công với chỉ số và kết quả, không có biểu mẫu chẩn đoán/kê đơn',async()=>{
 request.mockResolvedValue({data:{visit:{_id:'6afae2347a839542a1702cb7',patientId:{_id:'6ae9dc0959e2b1c666580839',patientCode:'BN_QA',fullName:'Ca giả lập QA'},doctorId:{_id:'6afae1f17a839542a1702cb6',fullName:'Bác sĩ QA',isActive:true},status:'waiting',symptoms:'Triệu chứng QA',vitals:{},__v:0},booking:null,patientHistory:null,clinical:null,labs:[],imaging:[],prescription:null,followUps:[]}});
 render(<MemoryRouter initialEntries={['/care/visits/6afae2347a839542a1702cb7']}><Routes><Route path="/care/visits/:visitId" element={<Visit/>}/></Routes></MemoryRouter>);
 expect(await screen.findByRole('tab',{name:'Triệu chứng và chỉ số'})).toBeTruthy();expect(screen.getByRole('tab',{name:'Xét nghiệm'})).toBeTruthy();expect(screen.queryByRole('tab',{name:'Khám và chẩn đoán'})).toBeNull();expect(screen.queryByRole('tab',{name:'Kê đơn và điều trị'})).toBeNull();expect(screen.queryByRole('tab',{name:'Xem đơn thuốc'})).toBeNull();expect(screen.queryByRole('button',{name:'Bắt đầu khám'})).toBeNull();expect(screen.getByRole('button',{name:'Cập nhật triệu chứng'})).toBeTruthy();
});
