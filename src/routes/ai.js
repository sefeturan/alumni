const express = require('express');
const localAi = require('../services/localAi');
const { requireAuth } = require('../middlewares/auth');

const router = express.Router();

router.post('/chat', requireAuth, async (req, res) => {
  const messages = localAi.validateMessages(req.body && req.body.messages);
  if (!messages) {
    return res.status(400).json({
      success: false,
      message: `Mesajlar geçersiz. En fazla ${localAi.MAX_MESSAGES} mesaj gönderin; her mesaj ${localAi.MAX_MESSAGE_LENGTH} karakteri aşmamalı ve son mesajınız size ait olmalı.`
    });
  }

  try {
    const result = await localAi.chat(messages);
    return res.json({ success: true, ...result });
  } catch (error) {
    if (error.code === 'OLLAMA_UNAVAILABLE') {
      return res.status(503).json({
        success: false,
        code: error.code,
        message: 'Ollama çalışmıyor. Ollama uygulamasını başlatıp yerel modeli indirin.'
      });
    }
    if (error.code === 'MODEL_NOT_FOUND') {
      return res.status(503).json({
        success: false,
        code: error.code,
        message: `“${process.env.OLLAMA_MODEL || localAi.DEFAULT_MODEL}” modeli bulunamadı. Ollama terminalinde modeli indirip yeniden deneyin.`
      });
    }
    if (error.code === 'OLLAMA_AUTH_FAILED') {
      return res.status(502).json({
        success: false,
        code: error.code,
        message: 'Ollama API anahtarı geçersiz veya erişim izni yok. Sunucu ortam ayarlarını kontrol edin.'
      });
    }
    if (error.code === 'OLLAMA_LIMIT') {
      return res.status(429).json({
        success: false,
        code: error.code,
        message: 'Ollama kullanım kotası dolmuş olabilir. Hesabındaki ücretsiz kullanım ve kredi durumunu kontrol et.'
      });
    }
    if (error.code === 'OLLAMA_TIMEOUT') {
      return res.status(504).json({ success: false, code: error.code, message: error.message });
    }
    console.error('Local AI request failed:', error.message);
    return res.status(502).json({
      success: false,
      code: 'OLLAMA_ERROR',
      message: 'Yerel yapay zeka şu anda yanıt veremiyor. Biraz sonra tekrar deneyin.'
    });
  }
});

module.exports = router;
