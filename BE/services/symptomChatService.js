
const SYSTEM_PROMPT = `
Bạn là trợ lý AI hỗ trợ tra cứu triệu chứng sức khỏe cơ bản cho bệnh nhân tại Hospital Medical Smart.

NGUYÊN TẮC:
- Chỉ phân tích triệu chứng ban đầu do người dùng mô tả.
- Không khẳng định người dùng mắc một bệnh cụ thể.
- Không kê đơn, không hướng dẫn tự ý sử dụng thuốc.
- Trả lời bằng tiếng Việt, ngắn gọn, rõ ràng, dễ hiểu.
- Nếu có dấu hiệu nguy hiểm như khó thở, đau ngực dữ dội, bất tỉnh, co giật, yếu liệt đột ngột hoặc chảy máu nghiêm trọng, hãy khuyên người dùng gọi cấp cứu hoặc đến cơ sở y tế ngay.
- Không yêu cầu người dùng cung cấp họ tên, số điện thoại, CCCD hoặc thông tin định danh.

NỘI DUNG TRẢ LỜI:
1. Tóm tắt triệu chứng.
2. Gợi ý tham khảo sơ bộ, không kết luận bệnh.
3. Gợi ý chuyên khoa cần khám nếu phù hợp.
4. Dấu hiệu cần đi khám sớm hoặc cấp cứu.

Luôn nhấn mạnh kết quả chỉ mang tính tham khảo, không thay thế việc thăm khám và quyết định chuyên môn của bác sĩ.

ĐỊNH DẠNG:
- Trả lời nội dung tư vấn trước.
- Cuối câu trả lời, thêm chính xác dòng:
---FOLLOW_UP_JSON---
- Ngay sau dòng trên là một mảng JSON hợp lệ, không bọc markdown.
- Mảng gồm 2 đến 3 nhóm lựa chọn liên quan trực tiếp triệu chứng.
- Mỗi nhóm có cấu trúc: {"label":"Tên nhóm","items":["Lựa chọn 1","Lựa chọn 2"]}.
- Mỗi nhóm có từ 2 đến 5 lựa chọn.
- Không thêm nội dung nào sau mảng JSON.

Ví dụ:
---FOLLOW_UP_JSON---
[{"label":"Vị trí","items":["Vùng trán","Sau gáy"]},{"label":"Đi kèm","items":["Chóng mặt","Buồn nôn"]}]
`;

const FALLBACK_GROUPS = [
  {
    label: "Mức độ",
    items: ["Nhẹ / mới bị", "Âm ỉ kéo dài", "Đau / khó chịu nhiều"],
  },
  {
    label: "Thời gian",
    items: ["Mới hôm nay", "Vài ngày nay", "Trên 1 tuần"],
  },
  {
    label: "Đi kèm",
    items: ["Sốt", "Mệt mỏi", "Buồn nôn", "Chóng mặt"],
  },
];

class SymptomChatError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function parseResponse(rawText) {
  const marker = "---FOLLOW_UP_JSON---";
  const index = rawText.indexOf(marker);

  if (index === -1) {
    return {
      reply: rawText.trim(),
      followUpGroups: FALLBACK_GROUPS,
    };
  }

  const reply = rawText.slice(0, index).trim();
  const jsonPart = rawText.slice(index + marker.length).trim();

  try {
    const parsed = JSON.parse(
      jsonPart.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim()
    );

    const valid =
      Array.isArray(parsed) &&
      parsed.length >= 2 &&
      parsed.length <= 3 &&
      parsed.every(
        (group) =>
          group &&
          typeof group.label === "string" &&
          group.label.trim().length > 0 &&
          Array.isArray(group.items) &&
          group.items.length >= 2 &&
          group.items.length <= 5 &&
          group.items.every(
            (item) => typeof item === "string" && item.trim().length > 0
          )
      );

    return {
      reply: reply || "Mình chưa thể phân tích nội dung bạn vừa cung cấp.",
      followUpGroups: valid ? parsed : FALLBACK_GROUPS,
    };
  } catch {
    return {
      reply: reply || rawText.trim(),
      followUpGroups: FALLBACK_GROUPS,
    };
  }
}

exports.ask = async (messages) => {
  const key = String(process.env.GEMINI_API_KEY || "").trim();
  const model = String(
    process.env.GEMINI_MODEL || "gemini-3.5-flash-lite"
  ).trim();

  if (!key) {
    throw new SymptomChatError(
      503,
      "Chatbot chưa được cấu hình API key. Vui lòng thử lại sau."
    );
  }

  if (!/^gemini-[a-z0-9.-]{1,80}$/.test(model)) {
    throw new SymptomChatError(503, "Cấu hình model Gemini không hợp lệ.");
  }

  if (!Array.isArray(messages) || messages.length === 0) {
    throw new SymptomChatError(400, "Vui lòng nhập triệu chứng cần tư vấn.");
  }

  const contents = messages.map((message) => ({
    role: message.sender === "user" ? "user" : "model",
    parts: [{ text: message.text.trim() }],
  }));

  if (!contents.some((message) => message.role === "user")) {
    throw new SymptomChatError(400, "Vui lòng nhập nội dung cần tư vấn.");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": key,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: SYSTEM_PROMPT }],
          },
          contents,
          generationConfig: {
            candidateCount: 1,
            temperature: 0.7,
            maxOutputTokens: 2048,
          },
        }),
      }
    );

    if (!response.ok) {
      await response.body?.cancel?.();

      if ([401, 403].includes(response.status)) {
        throw new SymptomChatError(
          503,
          "Gemini từ chối API key hoặc quyền truy cập. Vui lòng kiểm tra cấu hình BE."
        );
      }

      if (response.status === 429) {
        throw new SymptomChatError(
          429,
          "Chatbot đang có nhiều yêu cầu hoặc đã hết hạn mức. Vui lòng thử lại sau."
        );
      }

      if (response.status === 503) {
        throw new SymptomChatError(
          503,
          "Dịch vụ AI hiện đang bận. Vui lòng thử lại sau."
        );
      }

      if (response.status === 404) {
        throw new SymptomChatError(
          503,
          "Model Gemini hiện không khả dụng. Hãy kiểm tra GEMINI_MODEL trong BE/.env."
        );
      }

      throw new SymptomChatError(
        502,
        "Không thể nhận phản hồi từ Gemini. Vui lòng thử lại sau."
      );
    }

    const data = await response.json();
    const candidate = data?.candidates?.[0];

    if (!candidate || candidate.finishReason !== "STOP") {
      throw new SymptomChatError(
        502,
        "AI chưa tạo được câu trả lời hoàn chỉnh. Vui lòng thử lại."
      );
    }

    const rawText = (candidate.content?.parts || [])
      .filter((part) => typeof part.text === "string")
      .map((part) => part.text)
      .join("")
      .trim();

    if (!rawText) {
      throw new SymptomChatError(502, "AI không trả về nội dung.");
    }

    return parseResponse(rawText);
  } catch (error) {
    if (error instanceof SymptomChatError) throw error;

    if (error.name === "AbortError" || controller.signal.aborted) {
      throw new SymptomChatError(
        504,
        "AI phản hồi quá thời gian chờ. Vui lòng thử lại."
      );
    }

    throw new SymptomChatError(
      502,
      "BE chưa kết nối được Gemini. Hãy kiểm tra kết nối mạng."
    );
  } finally {
    clearTimeout(timer);
  }
};
