
const A = require('../utils/aiDiagnosis');

const SYSTEM = `
Đây là trợ lý AI hỗ trợ phân tích triệu chứng và cung cấp thông tin sức khỏe.

Hãy trả lời bằng tiếng Việt, ngắn gọn.

Chỉ đưa ra thông tin và gợi ý tham khảo, không khẳng định chẩn đoán hoặc thay thế ý kiến của bác sĩ.
`;

async function readLimited(response) {
  if (Number(response.headers?.get?.('content-length') || 0) > 1048576) {
    A.fail(502, 'AI_RESPONSE_TOO_LARGE', 'Phản hồi AI quá lớn. Chưa lưu kết quả này.');
  }

  let text = '';
  let bytes = 0;

  if (response.body?.getReader) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        bytes += value.byteLength;

        if (bytes > 1048576) {
          await reader.cancel();
          A.fail(502, 'AI_RESPONSE_TOO_LARGE', 'Phản hồi AI quá lớn. Chưa lưu kết quả này.');
        }

        text += decoder.decode(value, { stream: true });
      }

      text += decoder.decode();
    } finally {
      reader.releaseLock();
    }
  } else {
    text = await response.text();

    if (Buffer.byteLength(text) > 1048576) {
      A.fail(502, 'AI_RESPONSE_TOO_LARGE', 'Phản hồi AI quá lớn.');
    }
  }

  try {
    return JSON.parse(text);
  } catch (_) {
    A.fail(502, 'AI_INVALID_RESPONSE', 'Gemini trả phản hồi không đọc được. Hãy tạo yêu cầu mới.');
  }
}

exports.generate = async (input, settings) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${settings.model}:generateContent`,
      {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': settings.key
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: SYSTEM }]
          },
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: JSON.stringify({
                    scope: 'educational_demo',
                    case: input
                  })
                }
              ]
            }
          ],
          generationConfig: {
            candidateCount: 1,
            maxOutputTokens: 4096,
            thinkingConfig: {
              thinkingLevel: 'LOW'
            },
            responseFormat: {
              text: {
                mimeType: 'APPLICATION_JSON',
                schema: A.OUTPUT_SCHEMA
              }
            }
          }
        })
      }
    );

    if (!response.ok) {
      await response.body?.cancel?.();

      if ([401, 403].includes(response.status)) {
        A.fail(503, 'AI_KEY_REJECTED', 'Gemini từ chối API key hoặc quyền truy cập. Quản trị viên cần kiểm tra cấu hình BE.');
      }

      if (response.status === 429) {
        A.fail(429, 'AI_QUOTA_EXCEEDED', 'Gemini đang giới hạn lượt gọi hoặc đã hết hạn mức. Hãy thử lại sau.');
      }

      if (response.status === 503) {
        A.fail(503, 'AI_MODEL_OVERLOADED', 'Trợ lý AI hiện đang bận. Vui lòng thử lại sau.');
      }

      if (response.status === 404) {
        A.fail(503, 'AI_MODEL_UNAVAILABLE', 'Model Gemini chưa có quyền sử dụng hoặc không còn khả dụng. Kiểm tra GEMINI_MODEL trong BE/.env.');
      }

      if (response.status === 400) {
        A.fail(502, 'AI_REQUEST_REJECTED', 'Gemini không chấp nhận cấu hình yêu cầu. Quản trị viên cần kiểm tra model và định dạng API.');
      }

      A.fail(502, 'AI_PROVIDER_UNAVAILABLE', 'Dịch vụ Gemini chưa phản hồi thành công. Hãy thử lại sau.');
    }

    const data = await readLimited(response);
    const candidate = data.candidates?.[0];

    if (
      data.promptFeedback?.blockReason ||
      ['SAFETY', 'RECITATION', 'BLOCKLIST', 'PROHIBITED_CONTENT'].includes(candidate?.finishReason)
    ) {
      A.fail(422, 'AI_BLOCKED', 'Gemini không tạo kết quả cho nội dung này. Hãy kiểm tra dữ liệu ca mô phỏng.');
    }

    if (!candidate || candidate.finishReason !== 'STOP') {
      A.fail(502, 'AI_INCOMPLETE_RESPONSE', 'Gemini chưa trả kết quả hoàn chỉnh. Chưa lưu kết quả này; có thể tạo yêu cầu mới.');
    }

    const parts = candidate.content?.parts;

    if (!Array.isArray(parts)) {
      A.fail(502, 'AI_INVALID_RESPONSE', 'Phản hồi AI thiếu nội dung.');
    }

    const text = parts
      .filter(part => part.thought !== true && typeof part.text === 'string')
      .map(part => part.text)
      .join('');

    let output;

    try {
      output = JSON.parse(text);
    } catch (_) {
      A.fail(502, 'AI_INVALID_RESPONSE', 'Kết quả AI chưa đúng JSON. Chưa lưu kết quả này.');
    }

    return {
      output: A.validateOutput(output),
      modelVersion:
        typeof data.modelVersion === 'string'
          ? data.modelVersion.slice(0, 150)
          : settings.model
    };

  } catch (error) {
    if (error instanceof A.AiError) {
      throw error;
    }

    if (error.name === 'AbortError' || controller.signal.aborted) {
      A.fail(504, 'AI_TIMEOUT', 'Gemini phản hồi quá thời gian chờ. Hãy thử lại sau.');
    }

    A.fail(502, 'AI_NETWORK_ERROR', 'BE chưa kết nối được Gemini. Hãy kiểm tra kết nối mạng và thử lại.');
  } finally {
    clearTimeout(timer);
  }
};

