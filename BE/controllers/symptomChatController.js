
const symptomChatService = require("../services/symptomChatService");

exports.ask = async (req, res) => {
  try {
    const messages = req.body?.messages;

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        message: "Vui lòng nhập triệu chứng cần tư vấn.",
      });
    }

    // Chỉ xử lý tối đa 10 tin nhắn gần nhất.
    const recentMessages = messages.slice(-10);

    const validMessages = [];

    for (const message of recentMessages) {
      if (
        !message ||
        !["user", "assistant"].includes(message.sender) ||
        typeof message.text !== "string"
      ) {
        return res.status(400).json({
          message: "Dữ liệu hội thoại không hợp lệ.",
        });
      }

      const text = message.text.trim();

      if (!text) continue;

      if (text.length > 2000) {
        return res.status(400).json({
          message: "Mỗi tin nhắn không được vượt quá 2.000 ký tự.",
        });
      }

      validMessages.push({
        sender: message.sender === "user" ? "user" : "assistant",
        text,
      });
    }

    if (!validMessages.some((message) => message.sender === "user")) {
      return res.status(400).json({
        message: "Vui lòng nhập nội dung cần tư vấn.",
      });
    }

    const result = await symptomChatService.ask(validMessages);

    return res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("Symptom chatbot:", error.message);

    return res.status(error.status || 500).json({
      success: false,
      message: error.message || "Không thể xử lý yêu cầu chatbot.",
    });
  }
};
