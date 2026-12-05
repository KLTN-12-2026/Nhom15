import { ApiError, request, validId } from '../workflow/api';
const pathOf = visitId => {
 if(!validId(visitId))throw new ApiError('Mã lượt khám chưa hợp lệ.');
 return `/ai/visits/${visitId}/suggestions`;
};
const invalid = () => { throw new ApiError('Thông tin AI máy chủ trả về chưa đầy đủ. Hãy tải lại để kiểm tra.'); };
function record(value) {
 if(!value || !validId(value._id) || !['pending','completed','failed'].includes(value.status) || value.scope!=='educational_demo' || typeof value.stale!=='boolean' || !value.inputSnapshot || typeof value.inputSnapshot.symptoms!=='string')invalid();
 if(value.status==='completed') {
   const out=value.output;
   if(!out || typeof out.caseSummary!=='string' || typeof out.insufficientInformation!=='boolean' || !Array.isArray(out.differentials) || out.differentials.length>5)invalid();
   for(const key of ['additionalQuestions','warningSignsToCheck','limitations'])if(!Array.isArray(out[key]) || !out[key].every(item=>typeof item==='string'))invalid();
   for(const item of out.differentials)if(typeof item.condition!=='string' || typeof item.considerations!=='string' || !Array.isArray(item.supportingEvidence) || !Array.isArray(item.missingEvidence) || ![...item.supportingEvidence,...item.missingEvidence].every(v=>typeof v==='string'))invalid();
 }
 return value;
}
export async function getAiContext(visitId,page,signal) {
 const result=await request(`${pathOf(visitId)}?page=${page}&limit=5`,{signal});
 const data=result.data;
 if(!data || !data.input || typeof data.input.symptoms!=='string' || !/^[a-f0-9]{64}$/.test(data.sourceHash) || typeof data.configuration?.ready!=='boolean' || !Array.isArray(data.configuration.reasons) || !Array.isArray(data.suggestions) || !Number.isSafeInteger(data.pagination?.totalPages))invalid();
 data.suggestions.forEach(record);return data;
}
export const newAiRequestId=()=>`ai_${Array.from(window.crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')}`;
export async function createAiSuggestion(visitId,expectedSourceHash,requestId) {
 try {
   const result=await request(pathOf(visitId),{method:'POST',body:{expectedSourceHash,requestId,syntheticAcknowledged:true}});
   return record(result.data);
 } catch(error) {
   if(error.status===0)throw new ApiError('Chưa nhận được xác nhận tạo yêu cầu AI. Hãy tải lại lịch sử để kiểm tra trước khi gửi lại.');
   throw error;
 }
}
export async function getAiSuggestion(visitId,id,signal) {
 if(!validId(id))throw new ApiError('Mã gợi ý AI chưa hợp lệ.');
 const result=await request(`${pathOf(visitId)}/${id}`,{signal});return record(result.data);
}

export async function reviewAiSuggestion(visitId, id, body) { const result = await request(`${pathOf(visitId)}/${id}/review`, { method: 'PUT', body }); return record(result.data); }
