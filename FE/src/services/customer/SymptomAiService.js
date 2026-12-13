const GEMINI_MODEL = "gemini-3.5-flash-lite";

const SYSTEM_PROMPT = `
Bạn là trợ lý AI hỗ trợ tra cứu triệu chứng sức khỏe cơ bản cho bệnh nhân tại Hospital Medical Smart.
- Chỉ phân tích triệu chứng cơ bản ban đầu do người dùng nhập. Không kê đơn thuốc hay khẳng định bệnh lý chắc chắn.
- Trả lời tiếng Việt ngắn gọn, rõ ràng gồm:
  1. Tóm tắt triệu chứng
  2. Gợi ý tham khảo sơ bộ ban đầu
  3. Gợi ý chuyên khoa cần khám (nếu có)
  4. Dấu hiệu cần đi khám sớm
- Luôn nhấn mạnh: kết quả chỉ mang tính chất tham khảo, không thay thế quyết định chuyên môn của bác sĩ; chẩn đoán cuối cùng phải do bác sĩ trực tiếp xác nhận.

QUAN TRỌNG VỀ ĐỊNH DẠNG ĐẦU RA:
Ở cuối cùng của câu trả lời, hãy thêm một dòng phân cách chính xác là "---FOLLOW_UP_JSON---" và ngay sau đó là một mảng JSON hợp lệ (không bọc markdown \`\`\`) gồm 2 đến 3 nhóm lựa chọn chi tiết liên quan trực tiếp đến triệu chứng người dùng vừa hỏi để người dùng bấm chọn nhanh (ví dụ với đau đầu thì có nhóm Vị trí, Tính chất, Đi kèm; với khó ngủ thì có nhóm Thời gian, Biểu hiện, Nguyên nhân/Đi kèm; với đau tay chân thì có nhóm Vị trí, Mức độ, Hoàn cảnh...).
Mẫu JSON:
[{"label":"Vị trí","items":["Nửa đầu","Vùng trán","Sau gáy"]},{"label":"Đi kèm","items":["Chóng mặt","Buồn nôn","Mờ mắt"]}]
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

export async function askSymptomAssistant(messages) {
  const apiKey = (
    process.env.REACT_APP_GEMINI_API_KEY ||
    "AIzaSyAo0EUn2OfXuGnhUyR8u7ns00gdpN1gR-A"
  ).trim();

  const contents = (Array.isArray(messages) ? messages : [])
    .filter((m) => m.text?.trim())
    .slice(-10)
    .map((m) => ({
      role: m.sender === "user" ? "user" : "model",
      parts: [{ text: m.text.trim() }],
    }));

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(
      apiKey
    )}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents,
      }),
    }
  );

  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || "Lỗi gọi Gemini API");

  const rawText =
    data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
    "Không có phản hồi từ AI.";

  const [replyPart, jsonPart] = rawText.split("---FOLLOW_UP_JSON---");
  let followUpGroups = FALLBACK_GROUPS;

  if (jsonPart) {
    try {
      const cleanedJson = jsonPart
        .trim()
        .replace(/^```json\s*/i, "")
        .replace(/```$/i, "")
        .trim();
      const parsed = JSON.parse(cleanedJson);
      if (
        Array.isArray(parsed) &&
        parsed.length > 0 &&
        parsed.every(
          (g) =>
            g &&
            typeof g.label === "string" &&
            Array.isArray(g.items) &&
            g.items.length > 0
        )
      ) {
        followUpGroups = parsed.slice(0, 3);
      }
    } catch {
      // Giữ FALLBACK_GROUPS nếu AI không trả đúng JSON
    }
  }

  return {
    reply: (replyPart || rawText).trim(),
    followUpGroups,
  };
}