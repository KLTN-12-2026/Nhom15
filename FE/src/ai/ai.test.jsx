import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import AiDiagnosisPanel from './AiDiagnosisPanel';
import ClinicalRecordPanel from '../clinical/ClinicalRecordPanel';
import { createAiSuggestion, getAiContext, getAiSuggestion } from './api';
import { getClinicalRecord, saveClinicalRecord } from '../clinical/api';
let mockRole='Doctor';
jest.mock('../auth/AuthProvider',()=>({useAuth:()=>({role:mockRole})}));
jest.mock('./api',()=>({...jest.requireActual('./api'),getAiContext:jest.fn(),getAiSuggestion:jest.fn(),createAiSuggestion:jest.fn()}));
jest.mock('../clinical/api',()=>({...jest.requireActual('../clinical/api'),getClinicalRecord:jest.fn(),saveClinicalRecord:jest.fn()}));
const vid='6afae2347a839542a1702cb7',aid='6afae2347a839542a1702cb8';
const visit={_id:vid,status:'in_progress',doctorId:{_id:'6afae2347a839542a1702cb9',isActive:true}};
const input={symptoms:'Ho, đau họng trong ca giả lập',reason:'Bài tập QA',ageYears:20,gender:'Nam',vitals:{temperature:37.5}};
const output={caseSummary:'Kết quả mô phỏng QA',insufficientInformation:true,differentials:[{condition:'Khả năng mô phỏng QA',supportingEvidence:['Triệu chứng đã gửi'],missingEvidence:['Cần hỏi thêm'],considerations:'Giới hạn bài tập'}],additionalQuestions:['Câu hỏi QA?'],warningSignsToCheck:[],limitations:['Chỉ dùng cho nghiên cứu ca giả lập']};
const record={_id:aid,visitId:vid,model:'gemini-3.8-flash',scope:'educational_demo',status:'completed',stale:false,inputSnapshot:input,output,createdAt:'2026-12-01T01:00:00Z'};
const context={input,sourceHash:'b'.repeat(64),configuration:{ready:true,canGenerate:true,reasons:[],model:'gemini-3.8-flash'},suggestions:[],pagination:{total:0,totalPages:0,page:1,limit:5}};
beforeEach(()=>{jest.clearAllMocks();mockRole='Doctor';localStorage.clear();Object.defineProperty(window,'crypto',{configurable:true,value:{getRandomValues:array=>require('crypto').randomFillSync(array)}});getAiContext.mockResolvedValue(context);});
test('thu ngân và bệnh nhân không thấy phần AI',()=>{
 mockRole='Cashier';const {rerender}=render(<AiDiagnosisPanel visit={visit}/>);expect(screen.queryByText('AI gợi ý cho ca mô phỏng')).toBeNull();mockRole='User';rerender(<AiDiagnosisPanel visit={visit}/>);expect(getAiContext).not.toHaveBeenCalled();
});
test('xem trước dữ liệu và xác nhận ca giả lập trước khi gửi, chặn bấm lặp',async()=>{
 let finish;createAiSuggestion.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));render(<AiDiagnosisPanel visit={visit}/>);
 fireEvent.click(await screen.findByRole('button',{name:'Gợi ý chẩn đoán AI'}));
 expect(await screen.findByText('Xem dữ liệu trước khi gửi Gemini')).toBeTruthy();
 const send=screen.getByRole('button',{name:'Gửi ca mô phỏng'});expect(send.disabled).toBe(true);expect(createAiSuggestion).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('checkbox'));fireEvent.click(send);fireEvent.click(send);expect(createAiSuggestion).toHaveBeenCalledTimes(1);
 expect(createAiSuggestion).toHaveBeenCalledWith(vid,context.sourceHash,expect.stringMatching(/^ai_/));
 getAiContext.mockResolvedValue({...context,suggestions:[record],pagination:{...context.pagination,total:1,totalPages:1}});
 await act(async()=>{finish(record);});expect(await screen.findByText('Kết quả mô phỏng QA')).toBeTruthy();
});
test('chưa cấu hình API key thì nút gửi bị khóa và Admin thấy hướng dẫn',async()=>{
 mockRole='Admin';getAiContext.mockResolvedValue({...context,configuration:{...context.configuration,ready:false,canGenerate:false,reasons:['BE chưa có GEMINI_API_KEY.']}});render(<AiDiagnosisPanel visit={visit}/>);
 expect(await screen.findByText('BE chưa có GEMINI_API_KEY.')).toBeTruthy();expect(screen.getByRole('button',{name:'Gợi ý chẩn đoán AI'}).disabled).toBe(true);
});
test('kết quả cũ có cảnh báo và không chèn vào chẩn đoán bác sĩ',async()=>{
 getAiContext.mockResolvedValue({...context,suggestions:[{...record,stale:true}],pagination:{...context.pagination,total:1,totalPages:1}});
 getClinicalRecord.mockResolvedValue({data:null,visit});render(<ClinicalRecordPanel visit={visit}/>);
 expect(await screen.findByText('Kết quả mô phỏng QA')).toBeTruthy();expect(screen.getByText('Dữ liệu đầu vào hoặc bác sĩ phụ trách đã thay đổi sau lần yêu cầu này. Kết quả thuộc bản dữ liệu cũ.')).toBeTruthy();
 expect(screen.getByLabelText(/Kết luận chẩn đoán/).value).toBe('');expect(saveClinicalRecord).not.toHaveBeenCalled();
});
test('lỗi dịch vụ hiển thị thông báo đã lưu, không giả kết quả thành công',async()=>{
 getAiContext.mockResolvedValue({...context,suggestions:[{...record,status:'failed',output:undefined,errorMessage:'Gemini đã hết hạn mức.'}],pagination:{...context.pagination,total:1,totalPages:1}});render(<AiDiagnosisPanel visit={visit}/>);
 fireEvent.click(await screen.findByText(/Không tạo được kết quả/));expect(await screen.findByText('Gemini đã hết hạn mức.')).toBeTruthy();expect(screen.queryByText('Kết quả mô phỏng QA')).toBeNull();
});
test('tự đọc tiếp trạng thái yêu cầu đang xử lý sau khi mở lại trang',async()=>{
 getAiContext.mockResolvedValueOnce({...context,suggestions:[{...record,status:'pending',output:undefined}],pagination:{...context.pagination,total:1,totalPages:1}}).mockResolvedValue({...context,suggestions:[record],pagination:{...context.pagination,total:1,totalPages:1}});
 getAiSuggestion.mockResolvedValue(record);render(<AiDiagnosisPanel visit={visit}/>);
 expect(await screen.findByText('AI đang phân tích ca mô phỏng. Trạng thái sẽ tự cập nhật.')).toBeTruthy();
 await waitFor(()=>expect(screen.getByText('Kết quả mô phỏng QA')).toBeTruthy(),{timeout:4000});
 expect(getAiSuggestion).toHaveBeenCalledWith(vid,aid,expect.any(AbortSignal));
 expect(createAiSuggestion).not.toHaveBeenCalled();
});
test('client gửi token và mã yêu cầu, không gửi dữ liệu triệu chứng tự nhập hoặc API key',async()=>{
 localStorage.setItem('token','signed-qa');global.fetch=jest.fn().mockResolvedValue({ok:true,status:201,text:async()=>JSON.stringify({data:{...record,status:'pending',output:undefined}})});
 const api=jest.requireActual('./api');await api.createAiSuggestion(vid,context.sourceHash,'ai_qa_request_000000001');
 const [url,options]=fetch.mock.calls[0];expect(url).toContain(`/ai/visits/${vid}/suggestions`);expect(options.headers.Authorization).toBe('Bearer signed-qa');expect(JSON.parse(options.body)).toEqual({expectedSourceHash:context.sourceHash,requestId:'ai_qa_request_000000001',syntheticAcknowledged:true});
});
