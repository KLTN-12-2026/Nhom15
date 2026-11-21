const limits = {
  temperature: [0, 50], heartRate: [1, 400],
  systolic: [1, 350], diastolic: [1, 250],
  respiratoryRate: [1, 150], spo2: [0, 100],
  height: [1, 300], weight: [0.1, 1000]
};
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
function onlyKeys(value, keys) {
  if (!object(value)) return 'Dữ liệu phải là một JSON object.';
  const unknown = Object.keys(value).filter(k => !keys.includes(k));
  return unknown.length ? `Trường không hỗ trợ: ${unknown.join(', ')}` : null;
}
function validateVitals(vitals) {
  const error = onlyKeys(vitals, Object.keys(limits));
  if (error) return error;
  if (!Object.keys(vitals).length) return 'Cần ít nhất một chỉ số.';
  for (const [key, value] of Object.entries(vitals)) {
    const [min, max] = limits[key];
    if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max)
      return `${key} phải là số trong khoảng ${min}–${max}.`;
  }
  return null;
}
module.exports = { limits, onlyKeys, validateVitals };
