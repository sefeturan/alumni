const DEFAULT_OLLAMA_URL = 'http://127.0.0.1:11434';
const DEFAULT_MODEL = 'qwen2.5:1.5b';
const MAX_MESSAGES = 12;
const MAX_MESSAGE_LENGTH = 2000;

const SYSTEM_PROMPT = [
  'Sen Alumni Network adlı mezunlar topluluğu platformunun Türkçe yapay zeka asistanısın.',
  'Kullanıcılara mezun ağı, kariyer gelişimi, mentorluk ve sitenin kullanımı hakkında yardımcı ol.',
  'Kısa, açık ve nazik cevap ver. Kullanıcı başka dilde yazarsa o dilde cevapla.',
  'Site veritabanına veya kullanıcı kayıtlarına erişimin yok; bu bilgilere eriştiğini iddia etme.',
  'Bilmediğin güncel bilgileri uydurma ve gerektiğinde emin olmadığını belirt.'
].join(' ');

function getOllamaUrl() {
  const url = new URL(process.env.OLLAMA_BASE_URL || DEFAULT_OLLAMA_URL);
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new Error('OLLAMA_BASE_URL must use HTTP or HTTPS.');
  }
  return url.toString().replace(/\/$/, '');
}

function validateMessages(messages) {
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > MAX_MESSAGES) {
    return null;
  }

  const cleanMessages = [];
  for (const message of messages) {
    if (!message || !['user', 'assistant'].includes(message.role)
      || typeof message.content !== 'string') return null;
    const content = message.content.trim();
    if (!content || content.length > MAX_MESSAGE_LENGTH) return null;
    cleanMessages.push({ role: message.role, content });
  }

  if (cleanMessages[cleanMessages.length - 1].role !== 'user') return null;
  return cleanMessages;
}

async function chat(messages) {
  const model = process.env.OLLAMA_MODEL || DEFAULT_MODEL;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120000);

  try {
    const response = await fetch(`${getOllamaUrl()}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        stream: false,
        messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...messages],
        options: { temperature: 0.7 }
      }),
      signal: controller.signal
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(payload.error || 'Ollama could not complete the request.');
      error.code = response.status === 404 ? 'MODEL_NOT_FOUND' : 'OLLAMA_ERROR';
      throw error;
    }

    const content = payload.message && payload.message.content;
    if (typeof content !== 'string' || !content.trim()) {
      const error = new Error('Ollama returned an empty response.');
      error.code = 'OLLAMA_ERROR';
      throw error;
    }
    return { model, reply: content.trim() };
  } catch (error) {
    if (error.name === 'AbortError') {
      error.code = 'OLLAMA_TIMEOUT';
      error.message = 'Yerel yapay zeka yanıt vermek için çok uzun süre bekledi.';
    } else if (error.cause && error.cause.code === 'ECONNREFUSED') {
      error.code = 'OLLAMA_UNAVAILABLE';
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = { chat, validateMessages, DEFAULT_MODEL, MAX_MESSAGES, MAX_MESSAGE_LENGTH };
