import React from 'react';
import {fireEvent,render,screen,waitFor} from '@testing-library/react';
import {MemoryRouter,Route,Routes} from 'react-router-dom';
import Visit from '../care/Visits';
jest.mock('../auth/AuthProvider',()=>({useAuth:()=>({role:'Nurse'})}));
const id='6afae2347a839542a1702cb7';
const response=(body,status=200)=>({ok:status<400,status,text:async()=>JSON.stringify(body)});
function backend(reject=false){
 let visit={_id:id,patientId:{_id:'6ae9dc0959e2b1c666580839',fullName:'Ca giả lập QA',patientCode:'BN_QA'},doctorId:{_id:'6afae1f17a839542a1702cb6',fullName:'Bác sĩ QA',isActive:true},status:'waiting',symptoms:'QA',vitals:{temperature:37,spo2:99},__v:0},writes=[];
 global.fetch=jest.fn(async(url,options)=>{
  if(options.method==='GET' && String(url).includes('/context'))return response({data:{visit,booking:null,patientHistory:null,clinical:null,labs:[],imaging:[],prescription:null,followUps:[]}});
  if(options.method==='PATCH'&&String(url).endsWith('/vitals')){const body=JSON.parse(options.body);writes.push(body);if(reject)return response({message:'Dữ liệu vừa thay đổi QA'},409);visit={...visit,vitals:{...visit.vitals,...body.values},__v:visit.__v+1};return response({data:visit});}
  throw new Error('Unexpected API');
 });
 return {writes,visit:()=>visit};
}
const show=()=>render(<MemoryRouter initialEntries={[`/care/visits/${id}?tab=vitals`]}><Routes><Route path="/care/visits/:visitId" element={<Visit/>}/></Routes></MemoryRouter>);
beforeEach(()=>localStorage.clear());
test('điều dưỡng lưu chỉ số qua API hiện tại và giữ các chỉ số đã đo trước',async()=>{
 const be=backend();show();const input=await screen.findByRole('spinbutton',{name:'Nhiệt độ'});fireEvent.change(input,{target:{value:'37.5'}});fireEvent.click(screen.getByRole('button',{name:'Lưu chỉ số vào lượt khám'}));await waitFor(()=>expect(be.visit().vitals.temperature).toBe(37.5));await waitFor(()=>expect(screen.getByRole('button',{name:'Lưu chỉ số vào lượt khám'})).not.toBeDisabled());expect(be.visit().vitals.spo2).toBe(99);expect(be.writes[0]).toEqual({values:{temperature:37.5},expectedVersion:0});
});
test('xung đột lưu giữ nội dung đang nhập và không ghi dữ liệu thành công giả',async()=>{
 const be=backend(true);show();const input=await screen.findByRole('spinbutton',{name:'Nhiệt độ'});fireEvent.change(input,{target:{value:'38'}});fireEvent.click(screen.getByRole('button',{name:'Lưu chỉ số vào lượt khám'}));expect(await screen.findByText('Dữ liệu vừa thay đổi QA')).toBeTruthy();expect(be.visit().vitals.temperature).toBe(37);expect(input.value).toBe('38');expect(screen.queryByText('Đã lưu dấu hiệu sinh tồn.')).toBeNull();
});
