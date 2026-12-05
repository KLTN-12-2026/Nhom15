import { API_BASE_URL } from '../services/apiConfig';
import { request } from '../workflow/api';
export { request };
export async function download(path, filename) {
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 60000);
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, { headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` }, signal: controller.signal });
    if (!response.ok) { let message = 'Chưa tải được file.'; try { message = (await response.json()).message || message; } catch (_) {} throw new Error(message); }
    const blob = await response.blob(); if (!blob.size) throw new Error('File trả về đang rỗng.');
    const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
    return true;
  } catch (e) { if (e.name === 'AbortError') throw new Error('Báo cáo mất nhiều thời gian. Hãy chọn khoảng ngày ngắn hơn và thử lại.'); throw e; }
  finally { clearTimeout(timer); }
}
