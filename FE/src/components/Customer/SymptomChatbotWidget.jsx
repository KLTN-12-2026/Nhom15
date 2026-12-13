import React, { useEffect, useRef, useState } from "react";
import {
  Avatar,
  Box,
  Chip,
  CircularProgress,
  Fab,
  IconButton,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import SmartToyOutlinedIcon from "@mui/icons-material/SmartToyOutlined";
import SendRoundedIcon from "@mui/icons-material/SendRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import { useAuth } from "../../auth/AuthProvider";
import { askSymptomAssistant } from "../../services/customer/SymptomAiService";

const NOTE =
  "Lưu ý: AI chỉ hỗ trợ tra cứu triệu chứng cơ bản và mang tính chất tham khảo, không thay thế quyết định chuyên môn của bác sĩ. Chẩn đoán cuối cùng phải do bác sĩ trực tiếp xác nhận.";

const ALLOWED_ROLES = ["User", "Doctor"];

const SYMPTOM_PRESETS = [
  {
    keywords: ["đau bụng", "bụng", "dạ dày", "tiêu hóa"],
    groups: [
      { label: "Vị trí", items: ["Đau bụng trên", "Đau bụng dưới", "Đau bụng trái", "Đau bụng phải"] },
      { label: "Mức độ", items: ["Đau âm ỉ", "Đau dữ dội", "Quặn từng cơn"] },
      { label: "Đi kèm", items: ["Buồn nôn", "Sốt", "Tiêu chảy", "Đầy hơi, khó tiêu"] },
    ],
  },
  {
    keywords: ["đau đầu", "nhức đầu", "chóng mặt", "tiền đình"],
    groups: [
      { label: "Vị trí", items: ["Đau nửa đầu", "Vùng trán", "Sau gáy", "Cả đầu"] },
      { label: "Tính chất", items: ["Đau âm ỉ", "Nhói từng cơn", "Căng tức nặng đầu"] },
      { label: "Đi kèm", items: ["Chóng mặt", "Buồn nôn", "Mờ mắt", "Nhạy cảm ánh sáng"] },
    ],
  },
  {
    keywords: ["khó ngủ", "mất ngủ", "ngủ không ngon", "thức giấc"],
    groups: [
      { label: "Biểu hiện", items: ["Khó vào giấc", "Hay thức giấc giữa đêm", "Dậy sớm mệt mỏi"] },
      { label: "Thời gian", items: ["Vài ngày gần đây", "Trên 2 tuần", "Kéo dài nhiều tháng"] },
      { label: "Đi kèm", items: ["Căng thẳng, lo âu", "Tim đập nhanh", "Đau đầu ban ngày"] },
    ],
  },
  {
    keywords: ["đau tay", "đau chân", "tay chân", "xương khớp", "đau lưng", "đau gối", "tê"],
    groups: [
      { label: "Vị trí", items: ["Tay / cổ tay", "Chân / đầu gối", "Vai gáy", "Lưng dưới"] },
      { label: "Tính chất", items: ["Đau nhức mỏi", "Tê bì, châm chích", "Sưng nóng khớp"] },
      { label: "Hoàn cảnh", items: ["Sau vận động / mang vác", "Sau chấn thương", "Đau nhiều về đêm"] },
    ],
  },
];

const DEFAULT_GROUPS = [
  { label: "Mức độ", items: ["Nhẹ / mới khởi phát", "Âm ỉ kéo dài", "Tăng dần / dữ dội"] },
  { label: "Thời gian", items: ["Mới hôm nay", "Vài ngày nay", "Trên 1 tuần"] },
  { label: "Đi kèm", items: ["Sốt", "Buồn nôn", "Mệt mỏi", "Chóng mặt"] },
];

function detectPresetGroups(text) {
  const normalized = (text || "").toLowerCase();
  const matched = SYMPTOM_PRESETS.find((preset) =>
    preset.keywords.some((kw) => normalized.includes(kw))
  );
  return matched ? matched.groups : DEFAULT_GROUPS;
}

function FormattedMessageText({ text, isUser }) {
  const cleaned = (text || "").replace(/\r\n/g, "\n").trim();
  const lines = cleaned.split("\n");

  const renderInline = (line) => {
    const boldParts = line.split(/(\*\*[^*]+\*\*)/g);
    return boldParts.map((part, idx) => {
      if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
        return (
          <Box
            component="strong"
            key={idx}
            sx={{ fontWeight: 700, color: isUser ? "#fff" : "#0f2f46" }}
          >
            {part.slice(2, -2)}
          </Box>
        );
      }
      const italicParts = part.split(/(\*[^*\n]+\*)/g);
      return italicParts.map((sub, sIdx) => {
        if (sub.startsWith("*") && sub.endsWith("*") && sub.length > 2) {
          return (
            <Box component="em" key={`${idx}-${sIdx}`} sx={{ fontStyle: "italic" }}>
              {sub.slice(1, -1)}
            </Box>
          );
        }
        return <React.Fragment key={`${idx}-${sIdx}`}>{sub}</React.Fragment>;
      });
    });
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 0.45 }}>
      {lines.map((rawLine, index) => {
        const line = rawLine.trim();
        if (!line) return <Box key={index} sx={{ height: 6 }} />;

        const isBullet = /^(\*|-|•)\s+/.test(line);
        const content = isBullet ? line.replace(/^(\*|-|•)\s+/, "") : rawLine;

        if (isBullet) {
          return (
            <Box
              key={index}
              sx={{ display: "flex", alignItems: "flex-start", gap: 0.8, pl: 0.5 }}
            >
              <Box
                component="span"
                sx={{
                  mt: "7px",
                  width: 5,
                  height: 5,
                  borderRadius: "50%",
                  flexShrink: 0,
                  bgcolor: isUser ? "rgba(255,255,255,0.9)" : "#179ecf",
                }}
              />
              <Typography component="div" sx={{ fontSize: 13.5, lineHeight: 1.55, flex: 1 }}>
                {renderInline(content)}
              </Typography>
            </Box>
          );
        }

        return (
          <Typography component="div" key={index} sx={{ fontSize: 13.5, lineHeight: 1.55 }}>
            {renderInline(content)}
          </Typography>
        );
      })}
    </Box>
  );
}

export default function SymptomChatbotWidget() {
  const auth = useAuth() || {};
  const activeRole = auth.role || localStorage.getItem("role");
  const activeToken = auth.token || localStorage.getItem("token");
  const activeName = auth.fullName || localStorage.getItem("fullName");

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedChips, setSelectedChips] = useState([]);
  const [showQuickChips, setShowQuickChips] = useState(false);
  const [dynamicGroups, setDynamicGroups] = useState(null);
  const [messages, setMessages] = useState([
    {
      id: "init",
      sender: "bot",
      text: `Xin chào${activeName ? ` ${activeName}` : ""}! Hãy nhập triệu chứng cơ bản bạn đang gặp (ví dụ: đau bụng, đau đầu, khó ngủ, đau tay chân...) để nhận gợi ý tham khảo ban đầu và chuyên khoa phù hợp.\n\n${NOTE}`,
    },
  ]);

  const bottomRef = useRef(null);
  const lastTokenRef = useRef(null);

  useEffect(() => {
    if (ALLOWED_ROLES.includes(activeRole) && activeToken) {
      if (lastTokenRef.current !== activeToken) {
        lastTokenRef.current = activeToken;
        setOpen(true);
      }
    } else {
      lastTokenRef.current = null;
      setOpen(false);
    }
  }, [activeRole, activeToken]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open, showQuickChips, dynamicGroups]);

  if (!ALLOWED_ROLES.includes(activeRole) || !activeToken) return null;

  const sendSymptomMessage = async (rawMessage, chipsToInclude = []) => {
    const cleanText = (rawMessage || "").trim();
    const cleanChips = chipsToInclude.filter(Boolean);
    if ((!cleanText && cleanChips.length === 0) || loading) return;

    const composedText =
      cleanText && cleanChips.length > 0
        ? `${cleanText} (${cleanChips.join(", ")})`
        : cleanText || cleanChips.join(", ");

    const next = [...messages, { id: Date.now(), sender: "user", text: composedText }];
    setMessages(next);
    setInput("");
    setSelectedChips([]);
    setShowQuickChips(true);
    setDynamicGroups(detectPresetGroups(composedText));
    setLoading(true);

    try {
      const { reply, followUpGroups } = await askSymptomAssistant(
        next.filter((m) => m.id !== "init")
      );
      setMessages((prev) => [
        ...prev,
        { id: Date.now() + 1, sender: "bot", text: `${reply}\n\n${NOTE}` },
      ]);
      if (Array.isArray(followUpGroups) && followUpGroups.length > 0) {
        setDynamicGroups(followUpGroups);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: "bot",
          text: `Lỗi: ${err.message}\n\n${NOTE}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    sendSymptomMessage(input, selectedChips);
  };

  const handleToggleChip = async (chipLabel) => {
    if (loading) return;
    const exists = selectedChips.includes(chipLabel);
    const updatedChips = exists
      ? selectedChips.filter((item) => item !== chipLabel)
      : [...selectedChips, chipLabel];
    setSelectedChips(updatedChips);

    const lastUserMsg = [...messages]
      .reverse()
      .find((m) => m.sender === "user")?.text;

    const baseSymptom = input.trim() || lastUserMsg || "Triệu chứng hiện tại";
    await sendSymptomMessage(baseSymptom, updatedChips);
  };

  const activeGroups =
    input.trim().length > 0
      ? detectPresetGroups(input)
      : dynamicGroups || DEFAULT_GROUPS;

  return (
    <>
      {open ? (
        <Box
          sx={{
            position: "fixed",
            top: 84,
            left: 0,
            right: 0,
            bottom: 24,
            zIndex: 1300,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            px: 2,
            pointerEvents: "none",
          }}
        >
          <Paper
            elevation={16}
            sx={{
              pointerEvents: "auto",
              width: { xs: "100%", sm: 780, md: 880 },
              maxWidth: "95vw",
              height: "100%",
              maxHeight: "calc(100vh - 110px)",
              borderRadius: "20px",
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
              bgcolor: "#ffffff",
              border: "1px solid #dbeaf2",
              boxShadow: "0 24px 60px rgba(15, 47, 70, 0.16)",
            }}
          >
            {/* Header */}
            <Box
              sx={{
                px: 2.5,
                py: 1.6,
                background:
                  "linear-gradient(120deg, #0e88c9 0%, #179ecf 50%, #0974f1 100%)",
                color: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Stack direction="row" spacing={1.4} alignItems="center">
                <Avatar
                  sx={{
                    bgcolor: "rgba(255,255,255,0.2)",
                    backdropFilter: "blur(6px)",
                    width: 38,
                    height: 38,
                    border: "1px solid rgba(255,255,255,0.35)",
                  }}
                >
                  <SmartToyOutlinedIcon fontSize="small" />
                </Avatar>
                <Box>
                  <Typography fontSize={15} fontWeight={700} letterSpacing={0.2}>
                    HMS CHATBOT
                  </Typography>
                  <Typography fontSize={11.5} sx={{ opacity: 0.9 }}>
                    Gợi ý triệu chứng cơ bản &amp; định hướng chuyên khoa tham khảo
                  </Typography>
                </Box>
              </Stack>

              <IconButton
                size="small"
                onClick={() => setOpen(false)}
                sx={{
                  color: "#fff",
                  bgcolor: "rgba(255,255,255,0.12)",
                  "&:hover": { bgcolor: "rgba(255,255,255,0.24)" },
                }}
              >
                <CloseRoundedIcon fontSize="small" />
              </IconButton>
            </Box>

            {/* Disclaimer Banner */}
            <Box
              sx={{
                px: 2.5,
                py: 0.9,
                bgcolor: "#f0f9fd",
                borderBottom: "1px solid #d8eef8",
                display: "flex",
                alignItems: "center",
                gap: 1,
              }}
            >
              <AutoAwesomeRoundedIcon
                sx={{ fontSize: 15, color: "#0e88c9", flexShrink: 0 }}
              />
              <Typography fontSize={11.5} color="#123c5a" fontWeight={500}>
                Chỉ tra cứu triệu chứng cơ bản &amp; tham khảo. Chẩn đoán cuối
                cùng do bác sĩ trực tiếp xác nhận.
              </Typography>
            </Box>

            {/* Chat Messages */}
            <Box
              sx={{
                flex: 1,
                px: 2.5,
                py: 2,
                overflowY: "auto",
                background:
                  "linear-gradient(180deg, #f8fbfd 0%, #f3f8fb 100%)",
                display: "flex",
                flexDirection: "column",
                gap: 1.5,
              }}
            >
              {messages.map((m) => {
                const isUser = m.sender === "user";
                return (
                  <Box
                    key={m.id}
                    sx={{
                      alignSelf: isUser ? "flex-end" : "flex-start",
                      maxWidth: isUser ? "76%" : "92%",
                      px: 2,
                      py: 1.35,
                      borderRadius: isUser
                        ? "18px 18px 4px 18px"
                        : "6px 18px 18px 18px",
                      background: isUser
                        ? "linear-gradient(135deg, #179ecf 0%, #0974f1 100%)"
                        : "#ffffff",
                      color: isUser ? "#ffffff" : "#1e3a4c",
                      border: isUser ? "none" : "1px solid #e2edf3",
                      boxShadow: isUser
                        ? "0 6px 18px rgba(9, 116, 241, 0.22)"
                        : "0 4px 14px rgba(18, 60, 90, 0.05)",
                    }}
                  >
                    <FormattedMessageText text={m.text} isUser={isUser} />
                  </Box>
                );
              })}

              {loading && (
                <Stack
                  direction="row"
                  spacing={1.2}
                  alignItems="center"
                  sx={{
                    alignSelf: "flex-start",
                    px: 2,
                    py: 1.1,
                    borderRadius: "14px",
                    bgcolor: "#ffffff",
                    border: "1px solid #e2edf3",
                  }}
                >
                  <CircularProgress size={16} sx={{ color: "#179ecf" }} />
                  <Typography fontSize={12.5} color="#4b6578" fontWeight={500}>
                    Đang phân tích triệu chứng...
                  </Typography>
                </Stack>
              )}
              <div ref={bottomRef} />
            </Box>

            {/* Quick Symptom Selector Chips */}
            {(showQuickChips || input.trim().length > 0) && (
              <Box
                sx={{
                  px: 2.2,
                  py: 1.25,
                  bgcolor: "#f7fbfe",
                  borderTop: "1px solid #e1eef5",
                }}
              >
                <Typography
                  fontSize={11.5}
                  fontWeight={700}
                  color="#123c5a"
                  sx={{ mb: 0.8 }}
                >
                  Bổ sung chi tiết triệu chứng nhanh:
                </Typography>

                <Stack spacing={0.85}>
                  {activeGroups.map((group) => (
                    <Box
                      key={group.label}
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: 0.7,
                      }}
                    >
                      <Typography
                        fontSize={11.5}
                        fontWeight={600}
                        color="#5c7688"
                        sx={{ minWidth: 66 }}
                      >
                        {group.label}:
                      </Typography>

                      {group.items.map((item) => {
                        const active = selectedChips.includes(item);
                        return (
                          <Chip
                            key={item}
                            label={item}
                            size="small"
                            disabled={loading}
                            onClick={() => handleToggleChip(item)}
                            sx={{
                              height: 26,
                              fontSize: 12,
                              fontWeight: active ? 600 : 500,
                              borderRadius: "8px",
                              cursor: "pointer",
                              transition: "all 0.15s ease",
                              bgcolor: active ? "#179ecf" : "#ffffff",
                              color: active ? "#ffffff" : "#123c5a",
                              border: "1px solid",
                              borderColor: active ? "#179ecf" : "#cfe2ec",
                              "&:hover": {
                                bgcolor: active ? "#0e88c9" : "#eaf6fc",
                                borderColor: "#179ecf",
                              },
                            }}
                          />
                        );
                      })}
                    </Box>
                  ))}
                </Stack>
              </Box>
            )}

            {/* Input Bar */}
            <Box
              component="form"
              onSubmit={handleFormSubmit}
              sx={{
                px: 2,
                py: 1.4,
                bgcolor: "#ffffff",
                borderTop: "1px solid #e2edf3",
                display: "flex",
                alignItems: "center",
                gap: 1.2,
              }}
            >
              <TextField
                fullWidth
                size="small"
                placeholder="Nhập triệu chứng (ví dụ: đau bụng, đau đầu, khó ngủ, đau tay chân...)"
                value={input}
                onChange={(e) => {
                  const val = e.target.value;
                  setInput(val);
                  if (val.trim().length > 0) {
                    setShowQuickChips(true);
                  }
                }}
                sx={{
                  "& .MuiOutlinedInput-root": {
                    borderRadius: "12px",
                    bgcolor: "#f8fbfd",
                    fontSize: 13.5,
                    "& fieldset": { borderColor: "#d5e5ee" },
                    "&:hover fieldset": { borderColor: "#179ecf" },
                    "&.Mui-focused fieldset": { borderColor: "#0974f1" },
                  },
                }}
              />
              <IconButton
                type="submit"
                disabled={(!input.trim() && selectedChips.length === 0) || loading}
                sx={{
                  width: 40,
                  height: 40,
                  borderRadius: "12px",
                  background: "linear-gradient(135deg, #179ecf 0%, #0974f1 100%)",
                  color: "#fff",
                  boxShadow: "0 6px 14px rgba(9, 116, 241, 0.25)",
                  "&:hover": {
                    background:
                      "linear-gradient(135deg, #128cb8 0%, #0663d0 100%)",
                  },
                  "&.Mui-disabled": {
                    background: "#dce6ed",
                    color: "#94a3b8",
                    boxShadow: "none",
                  },
                }}
              >
                <SendRoundedIcon fontSize="small" />
              </IconButton>
            </Box>
          </Paper>
        </Box>
      ) : (
        <Fab
          onClick={() => setOpen(true)}
          sx={{
            position: "fixed",
            bottom: 24,
            right: 24,
            zIndex: 1300,
            background: "linear-gradient(135deg, #179ecf 0%, #0974f1 100%)",
            color: "#fff",
            boxShadow: "0 10px 24px rgba(9, 116, 241, 0.32)",
          }}
        >
          <SmartToyOutlinedIcon />
        </Fab>
      )}
    </>
  );
}