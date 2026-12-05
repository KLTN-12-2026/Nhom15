import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { NotificationProvider } from '../labs/ui';
import { VisitBilling, InvoicePage } from './Billing';
import { integerMoney, read, send } from './api';
let mockRole = 'Cashier';
jest.mock('../auth/AuthProvider', () => ({ useAuth: () => ({ role: mockRole }) }));
jest.mock('./api', () => ({ ...jest.requireActual('./api'), read: jest.fn(), send: jest.fn() }));
const vid='6afae2347a839542a1702cb7', iid='6afae2347a839542a1702cb8';
const patient={fullName:'Bệnh nhân QA',patientCode:'BN_QA'};
const items=[{key:'consultation:qa',type:'consultation',code:'KHAM',name:'Phí khám bệnh',unit:'lượt',quantity:1,unitPrice:100000,amount:100000}];
const quote={items,consultationFee:100000,feeFromBooking:true,subtotal:100000,discount:0,discountReason:'',total:100000,sourceHash:'b'.repeat(64),canCreate:true,warnings:[]};
const invoice={_id:iid,visitId:vid,code:'HD_QA',patient,doctor:{fullName:'Bác sĩ QA'},items,subtotal:100000,discount:0,total:100000,status:'unpaid',version:0,createdAt:'2026-12-01T01:00:00Z'};
beforeEach(()=>{
 jest.clearAllMocks();mockRole='Cashier';
 Object.defineProperty(window, 'crypto', { configurable: true, value: { getRandomValues: array => require('crypto').randomFillSync(array) } });
});
function mount(path,component){return render(<MemoryRouter initialEntries={[path]}><NotificationProvider><Routes><Route path="/care/billing/visits/:visitId" element={component||<VisitBilling/>}/><Route path="/care/billing/invoices/:invoiceId" element={component||<div>Đã mở hóa đơn QA</div>}/></Routes></NotificationProvider></MemoryRouter>);}
test('tính lại từ BE, thay số tiền giảm buộc tính lại trước khi lập hóa đơn',async()=>{
 read.mockResolvedValue({data:{visit:{_id:vid,patientId:patient,status:'completed'},quote,invoices:[]}});
 send.mockResolvedValue({data:quote});mount(`/care/billing/visits/${vid}`);
 const create=await screen.findByRole('button',{name:'Lập hóa đơn'});expect(create.disabled).toBe(true);
 expect(screen.getByLabelText('Phí khám (đồng)').disabled).toBe(true);
 fireEvent.click(screen.getByRole('button',{name:'Tính lại chi phí'}));
 await waitFor(()=>expect(create.disabled).toBe(false));
 expect(send).toHaveBeenCalledWith(`/visits/${vid}/estimate`,{consultationFee:100000,discount:0,discountReason:''});
 fireEvent.change(screen.getByLabelText('Số tiền giảm (đồng)'),{target:{value:'1000'}});expect(create.disabled).toBe(true);
});
test('lập hóa đơn gửi bản tính BE và mã lần thao tác, không tự gửi tổng tiền',async()=>{
 read.mockResolvedValue({data:{visit:{_id:vid,patientId:patient,status:'completed'},quote,invoices:[]}});
 send.mockResolvedValueOnce({data:quote}).mockResolvedValueOnce({data:invoice});mount(`/care/billing/visits/${vid}`);
 fireEvent.click(await screen.findByRole('button',{name:'Tính lại chi phí'}));
 await waitFor(()=>expect(screen.getByRole('button',{name:'Lập hóa đơn'}).disabled).toBe(false));
 fireEvent.click(screen.getByRole('button',{name:'Lập hóa đơn'}));fireEvent.click(await screen.findByRole('button',{name:'Xác nhận lập hóa đơn'}));
 expect(await screen.findByText('Đã mở hóa đơn QA')).toBeTruthy();const [path,body]=send.mock.calls[1];
 expect(path).toBe(`/visits/${vid}/invoices`);expect(body.expectedSourceHash).toBe(quote.sourceHash);expect(body.requestId).toMatch(/^invoice_/);expect(body.total).toBeUndefined();
});
test('bác sĩ xem bảng phí nhưng không có nút lập hóa đơn',async()=>{
 mockRole='Doctor';read.mockResolvedValue({data:{visit:{_id:vid,patientId:patient,status:'completed'},quote,invoices:[]}});mount(`/care/billing/visits/${vid}`);
 expect(await screen.findByText('Thu ngân hoặc quản trị viên thực hiện lập hóa đơn và ghi nhận thanh toán.')).toBeTruthy();expect(screen.queryByRole('button',{name:'Lập hóa đơn'})).toBeNull();
});
test('thu tiền theo đúng hóa đơn và giữ mã lần thao tác khi bấm hai lần',async()=>{
 read.mockResolvedValue({data:invoice});let finish;send.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));mount(`/care/billing/invoices/${iid}`,<InvoicePage/>);
 fireEvent.click(await screen.findByRole('button',{name:'Ghi nhận thanh toán'}));const confirm=await screen.findByRole('button',{name:'Xác nhận đã nhận tiền'});
 fireEvent.click(confirm);fireEvent.click(confirm);expect(send).toHaveBeenCalledTimes(1);
 const [path,body]=send.mock.calls[0];expect(path).toBe(`/invoices/${iid}/payments`);expect(body).toMatchObject({amount:100000,method:'cash',expectedVersion:0});expect(body.requestId).toMatch(/^payment_/);expect(body.recordedByUserId).toBeUndefined();
 read.mockResolvedValue({data:{...invoice,status:'paid',payment:{code:'PT_QA',amount:100000,method:'cash'}}});await act(async () => { finish({data:{...invoice,status:'paid'}}); });
 expect(await screen.findByText('Đã thu')).toBeTruthy();expect(screen.queryByRole('button',{name:'Ghi nhận thanh toán'})).toBeNull();
});
test('hóa đơn 0 đồng dùng xác nhận không thu tiền',async()=>{
 read.mockResolvedValue({data:{...invoice,total:0,subtotal:0,items:items.map(item=>({...item,unitPrice:0,amount:0}))}});send.mockResolvedValue({data:{...invoice,status:'paid'}});mount(`/care/billing/invoices/${iid}`,<InvoicePage/>);
 fireEvent.click(await screen.findByRole('button',{name:'Ghi nhận thanh toán'}));
 const zeroConfirm = await screen.findByRole('button',{name:'Xác nhận không thu tiền'});
 await act(async () => { fireEvent.click(zeroConfirm); });
 await waitFor(()=>expect(screen.queryByRole('button',{name:'Xác nhận không thu tiền'})).toBeNull());expect(send.mock.calls[0][1]).toMatchObject({amount:0,method:'no_charge'});
});
test('lỗi thu tiền giữ trạng thái chưa thu và hiện nội dung lỗi BE',async()=>{
 read.mockResolvedValue({data:invoice});send.mockRejectedValue(Object.assign(new Error('Hóa đơn vừa thay đổi. Hãy xem bản mới.'),{status:409}));mount(`/care/billing/invoices/${iid}`,<InvoicePage/>);
 fireEvent.click(await screen.findByRole('button',{name:'Ghi nhận thanh toán'}));fireEvent.click(await screen.findByRole('button',{name:'Xác nhận đã nhận tiền'}));
 expect(await screen.findByText('Hóa đơn vừa thay đổi. Hãy xem bản mới.')).toBeTruthy();expect(screen.getByText('Chưa thu')).toBeTruthy();expect(screen.queryByText('Đã thu')).toBeNull();
});
test('số tiền không nhận chuỗi rỗng, số âm hoặc số lẻ',()=>{
 expect(integerMoney('0','Phí')).toBe(0);expect(integerMoney('100000','Phí')).toBe(100000);
 for(const value of ['', '-1', '1.5', 'abc', '1000000000001'])expect(()=>integerMoney(value,'Phí')).toThrow();
});
