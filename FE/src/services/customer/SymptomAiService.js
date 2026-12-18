
const API_BASE_URL = (
  process.env.REACT_APP_API_BASE_URL ||
  process.env.REACT_APP_BASE_URL ||
  "http://localhost:5000/api"
).replace(/\/+$/, "");

export async function askSymptomAssistant(messages) {
  const conversation = (Array.isArray(messages) ? messages : [])
    .filter((message) => message.text?.trim())
    .slice(-10)
    .map((message) => ({
      sender: message.sender === "user" ? "user" : "assistant",
      text: message.text.trim(),
    }));

  if (!conversation.some((message) => message.sender === "user")) {
    throw new Error("Vui lòng nhập triệu chứng cần tư vấn.");
  }

  const response = await fetch(`${API_BASE_URL}/symptom-chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messages: conversation,
    }),
  });

  let data;

  try {
    data = await response.json();
  } catch {
    throw new Error("Máy chủ trả về dữ liệu không hợp lệ.");
  }

  if (!response.ok) {
    throw new Error(
      data?.message || "Không thể kết nối chatbot. Vui lòng thử lại."
    );
  }

  return {
    reply: data?.data?.reply || "AI chưa có phản hồi.",
    followUpGroups: Array.isArray(data?.data?.followUpGroups)
      ? data.data.followUpGroups
      : [],
  };
}
