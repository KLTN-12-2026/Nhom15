import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Checkbox, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Pagination, Paper, Stack, TextField, MenuItem, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { useAuth } from '../auth/AuthProvider';
import { useRead, useWrite } from '../labs/ui';
import { VITAL_FIELDS } from '../workflow/api';
import { createAiSuggestion, getAiContext, getAiSuggestion, newAiRequestId, reviewAiSuggestion } from './api';
const date = value => value ? new Date(value).toLocaleString('vi-VN') : '—';
const labels = { pending: 'Đang phân tích', completed: 'Đã lưu kết quả', failed: 'Không tạo được kết quả' };
function TextList({ title, items }) {
 if(!items?.length)return null;
 return <Box><Typography fontWeight={650} mb={0.5}>{title}</Typography><Box component="ul" sx={{ my: 0, pl: 2.5 }}>{items.map((item,index)=><Typography component="li" key={index} sx={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap', mb: 0.5 }}>{item}</Typography>)}</Box></Box>;
}
function InputPreview({ input }) {
 return <Stack spacing={1}>
   <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}><strong>Triệu chứng đã lưu:</strong> {input.symptoms || 'Chưa có'}</Typography>
   <Typography sx={{ whiteSpace: 'pre-wrap' }}><strong>Lý do khám:</strong> {input.reason || 'Chưa có'}</Typography>
   <Typography sx={{ whiteSpace: 'pre-wrap' }}><strong>Tiền sử / dị ứng / bệnh nền:</strong> {input.history || 'Chưa có'}</Typography>
   <Typography sx={{ whiteSpace: 'pre-wrap' }}><strong>Kết quả khám:</strong> {input.examination || 'Chưa có'}</Typography>
   <TextList title="Kết quả xét nghiệm / hình ảnh đã hoàn tất" items={input.results || []} />
   <Typography><strong>Tuổi:</strong> {input.ageYears ?? 'Chưa có'} · <strong>Giới tính:</strong> {input.gender || 'Chưa có'}</Typography>
   <Typography fontWeight={650}>Chỉ số đã lưu</Typography>
   <Stack direction="row" gap={1} flexWrap="wrap">{VITAL_FIELDS.filter(field=>typeof input.vitals?.[field.key]==='number').map(field=><Chip key={field.key} label={`${field.label}: ${input.vitals[field.key]} ${field.unit}`} />)}</Stack>
   {Object.keys(input.vitals || {}).length===0 && <Typography color="text.secondary">Chưa có chỉ số. AI sẽ ghi nhận đây là thông tin còn thiếu.</Typography>}
 </Stack>;
}
function ReviewSuggestion({ value, visitId, editable, reload }) {
 const [decision, setDecision] = useState(value.review?.decision || 'accepted'), [notes, setNotes] = useState(value.review?.notes || '');
 const write = useWrite(); const labels = { accepted: 'Chấp nhận để tham khảo', edited: 'Chỉnh sửa nhận xét', dismissed: 'Bỏ qua' };
 const save = async e => { e.preventDefault(); if (await write.run(() => reviewAiSuggestion(visitId, value._id, { expectedVersion: value.reviewVersion || 0, decision, notes }))) reload(); };
 return <Paper variant="outlined" sx={{ p: 2 }}><Stack component="form" spacing={2} onSubmit={save}><Typography fontWeight={700}>Bác sĩ xem xét kết quả mô phỏng</Typography>
   {value.review?.decision && <Alert severity="info">{labels[value.review.decision]} · {date(value.review.reviewedAt)}{value.review.notes ? ` · ${value.review.notes}` : ''}</Alert>}
   {editable && <><TextField select label="Kết quả xem xét" value={decision} onChange={e => setDecision(e.target.value)} disabled={write.busy}>{Object.entries(labels).map(([k,v]) => <MenuItem key={k} value={k}>{v}</MenuItem>)}</TextField><TextField label="Nhận xét / nội dung chỉnh sửa" multiline minRows={2} required={decision === 'edited'} value={notes} onChange={e => setNotes(e.target.value)} inputProps={{ maxLength: 5000 }} disabled={write.busy} /><Typography variant="caption">Kết quả xem xét lưu riêng trong lịch sử AI. Bác sĩ nhập kết luận khám ở phần lâm sàng.</Typography>{write.failure && <Alert severity="error">{write.failure.message}</Alert>}<Button type="submit" disabled={write.busy || (value.stale && decision !== 'dismissed')} variant="outlined">Lưu kết quả xem xét</Button></>}
   {value.reviewHistory?.length > 0 && <Typography variant="caption">Đã lưu {value.reviewHistory.length} lần xem xét; các bản trước được giữ trên hệ thống.</Typography>}
 </Stack></Paper>;
}
function SavedSuggestion({ value, visitId, editable, reload }) {
 const output=value.output;
 return <Accordion variant="outlined" defaultExpanded={value.status==='completed'} disableGutters sx={{ '&:before': { display: 'none' } }}>
   <AccordionSummary expandIcon={<ExpandMoreIcon />}><Stack gap={0.7}><Typography fontWeight={700}>{labels[value.status]} · {date(value.createdAt)}</Typography><Typography variant="caption" color="text.secondary">{value.model} · Demo nghiên cứu</Typography></Stack></AccordionSummary>
   <AccordionDetails><Stack spacing={2}>
     {value.stale && <Alert severity="warning">Dữ liệu đầu vào hoặc bác sĩ phụ trách đã thay đổi sau lần yêu cầu này. Kết quả thuộc bản dữ liệu cũ.</Alert>}
     {value.status==='pending' && <Alert severity="info">Yêu cầu đang xử lý. Có thể tải lại trang để xem tiếp trạng thái.</Alert>}
     {value.status==='failed' && <Alert severity="error">{value.errorMessage || 'Chưa tạo được kết quả AI.'}</Alert>}
     {value.status==='completed' && <>
       {output.insufficientInformation && <Alert severity="warning">Thông tin chưa đủ để phân biệt các khả năng. Xem các câu hỏi và dữ liệu cần bổ sung.</Alert>}
       <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{output.caseSummary}</Typography>
       {output.differentials.length===0 && <Typography>AI chưa đề xuất khả năng phân biệt cho ca mô phỏng này.</Typography>}
       {output.differentials.map((item,index)=><Paper variant="outlined" key={index} sx={{ p: 2, borderRadius: 2 }}><Stack spacing={1.5}><Typography variant="subtitle1" fontWeight={750}>{index+1}. {item.condition}</Typography><TextList title="Căn cứ từ dữ liệu đã gửi" items={item.supportingEvidence} /><TextList title="Thông tin còn thiếu để phân biệt" items={item.missingEvidence} /><Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{item.considerations}</Typography></Stack></Paper>)}
       <TextList title="Câu hỏi cần bổ sung cho bài tập" items={output.additionalQuestions} />
       <TextList title="Dấu hiệu cần hỏi hoặc kiểm tra thêm" items={output.warningSignsToCheck} />
       <TextList title="Giới hạn của kết quả" items={output.limitations} />
     </>}
     {value.status === 'completed' && <ReviewSuggestion value={value} visitId={visitId} editable={editable} reload={reload} />}
     <Accordion disableGutters elevation={0} sx={{ '&:before': { display: 'none' }, bgcolor: '#f7f9fc' }}><AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography variant="body2">Dữ liệu của lần yêu cầu này</Typography></AccordionSummary><AccordionDetails><InputPreview input={value.inputSnapshot} /></AccordionDetails></Accordion>
   </Stack></AccordionDetails>
 </Accordion>;
}
function Content({ visit, disabled, role }) {
 const [page,setPage]=useState(1),[open,setOpen]=useState(false),[ack,setAck]=useState(false);
 const [busy,setBusy]=useState(false),[failure,setFailure]=useState(''),[pendingId,setPendingId]=useState(null);
 const lock=useRef(false),requestId=useRef(null);
 const loader=useCallback(signal=>getAiContext(visit._id,page,signal),[visit._id,page]);
 const resource=useRead(loader),{data,reload}=resource;
 useEffect(()=>{if(data?.suggestions.some(row=>row.status==='pending'))setPendingId(old=>old || data.suggestions.find(row=>row.status==='pending')._id);},[data]);
 useEffect(()=>{
   if(!pendingId)return undefined;
   const controller=new AbortController();let timer;
   const poll=async()=>{
     try {
       const record=await getAiSuggestion(visit._id,pendingId,controller.signal);
       if(controller.signal.aborted)return;
       if(record.status==='pending')timer=setTimeout(poll,1500);
       else {setPendingId(null);reload();}
     } catch(error) {if(!controller.signal.aborted){setFailure(error.message);setPendingId(null);}}
   };
   timer=setTimeout(poll,1000);
   return()=>{controller.abort();clearTimeout(timer);};
 },[pendingId,visit._id,reload]);
 const pending=Boolean(pendingId || data?.suggestions.some(row=>row.status==='pending'));
 const start=()=>{requestId.current=newAiRequestId();setAck(false);setFailure('');setOpen(true);};
 const send=async()=>{
   if(lock.current || !ack || !data)return;
   lock.current=true;setBusy(true);setFailure('');
   try {
     const record=await createAiSuggestion(visit._id,data.sourceHash,requestId.current);
     setOpen(false);setAck(false);if(record.status==='pending')setPendingId(record._id);
     setPage(1);reload();
   } catch(error){setFailure(error.message);}
   finally{lock.current=false;setBusy(false);}
 };
 return <Paper component="section" variant="outlined" aria-label="AI gợi ý cho ca mô phỏng" sx={{ p: { xs: 2, sm: 3 }, my: 3, borderRadius: 2, borderColor: '#a9cddb', bgcolor: '#fbfdff' }}><Stack spacing={2.5}>
   <Stack direction={{ xs: 'column', sm: 'row' }} gap={2} justifyContent="space-between"><Box><Typography variant="h6" fontWeight={750}>AI gợi ý cho ca mô phỏng</Typography><Typography variant="body2" color="text.secondary">Phục vụ nghiên cứu khóa luận. Kết quả được lưu riêng để đối chiếu.</Typography></Box><Button disabled={busy || resource.loading} onClick={()=>{setFailure('');reload();}}>Xem bản mới</Button></Stack>
   <Alert severity="info">Chỉ dùng ca giả lập, không dùng cho khám chữa bệnh thực tế. Phần AI dùng triệu chứng và chỉ số đã lưu; kết luận của bác sĩ được nhập và lưu ở phần riêng bên dưới.</Alert>
   {(resource.error || failure) && <Alert severity="error">{failure || resource.error}</Alert>}
   {resource.loading && <Stack direction="row" gap={1.5} alignItems="center"><CircularProgress size={22} /><Typography>Đang đọc lịch sử AI…</Typography></Stack>}
   {data && <>
     {data.configuration.reasons.length>0 && <Alert severity="info">{role!=='Admin' && !data.configuration.ready ? 'Chức năng AI đang chờ cấu hình. Vui lòng liên hệ quản trị viên.' : data.configuration.reasons.join(' ')}</Alert>}
     <Button variant="outlined" disabled={busy || disabled || pending || !data.configuration.canGenerate || resource.loading} onClick={start}>Gợi ý chẩn đoán AI</Button>
     {pending && <Stack direction="row" gap={1.5} alignItems="center"><CircularProgress size={22} aria-label="AI đang phân tích" /><Typography>AI đang phân tích ca mô phỏng. Trạng thái sẽ tự cập nhật.</Typography></Stack>}
     {data.suggestions.length===0 ? <Typography color="text.secondary">Chưa có yêu cầu AI cho lượt khám này.</Typography> : data.suggestions.map(value=><SavedSuggestion key={`${value._id}:${value.reviewVersion || 0}`} value={value} visitId={visit._id} editable={visit.status === 'in_progress' && !disabled} reload={reload} />)}
     {data.pagination.totalPages>1 && <Pagination count={data.pagination.totalPages} page={page} onChange={(_,value)=>setPage(value)} />}
   </>}
   <Dialog open={open} fullWidth maxWidth="md" onClose={()=>{if(!busy)setOpen(false);}} aria-labelledby="ai-preview-title"><DialogTitle id="ai-preview-title">Xem dữ liệu trước khi gửi Gemini</DialogTitle><DialogContent dividers><Stack spacing={2.5}>
     <Alert severity="info">Dữ liệu hiển thị dưới đây sẽ được gửi đến dịch vụ Gemini. Bộ lọc chỉ che được một số thông tin nhận diện; hãy kiểm tra và chỉ gửi ca giả lập.</Alert>
     {data && <InputPreview input={data.input} />}
     <Typography variant="body2" color="text.secondary">Dữ liệu có thể gồm tiền sử, dấu hiệu sinh tồn, ghi chú khám và kết quả đã hoàn tất; hãy kiểm tra toàn bộ trước khi gửi.</Typography>
     <FormControlLabel control={<Checkbox checked={ack} disabled={busy} onChange={event=>setAck(event.target.checked)} />} label="Tôi xác nhận đây là ca giả lập phục vụ nghiên cứu, không phải dữ liệu người bệnh thật." />
     {failure && <Alert severity="error">{failure}</Alert>}
   </Stack></DialogContent><DialogActions><Button disabled={busy} onClick={()=>setOpen(false)}>Quay lại</Button><Button variant="contained" disabled={!ack || busy || disabled} onClick={send}>{busy ? 'Đang tạo yêu cầu…' : 'Gửi ca mô phỏng'}</Button></DialogActions></Dialog>
 </Stack></Paper>;
}
export default function AiDiagnosisPanel(props) {
 const auth=useAuth();
 if(!auth || !['Admin','Doctor','HeadDoctor'].includes(auth.role))return null;
 return <Content key={props.visit._id} {...props} role={auth.role} />;
}
