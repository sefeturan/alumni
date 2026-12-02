const express = require('express');
const path = require('path');
const User = require('../models/User');
const { hashPassword, verifyPassword, isPasswordHash } = require('../services/password');
const { createResetToken, verifyResetToken, consumeResetToken } = require('../services/passwordReset');
const { requireAuth, createSessionToken, setSessionCookie, clearSessionCookie } = require('../middlewares/auth');
const mailService = require('../out-services/mailService');

const router = express.Router();
const views = path.join(__dirname, '..', 'views');

function wantsJson(req) {
  return req.accepts(['html', 'json']) === 'json' || req.is('application/json');
}

router.get('/register', (req, res) => res.sendFile(path.join(views, 'register.html')));
router.get('/login', (req, res) => res.sendFile(path.join(views, 'login.html')));
router.get('/forgot-password', (req, res) => res.sendFile(path.join(views, 'forgot-password.html')));
router.get('/reset-password', (req, res) => res.sendFile(path.join(views, 'reset-password.html')));

router.post('/auth/register', async (req, res, next) => {
  try {
    const { name, email, password, role, department, graduationYear } = req.body;
    if (!name || String(name).trim().length < 2 || !email || !/^\S+@\S+\.\S+$/.test(String(email))) {
      return res.status(400).send('Geçerli ad ve e-posta adresi girin.');
    }
    if (typeof password !== 'string' || password.length < 10) {
      return res.status(400).send('Şifre en az 10 karakter olmalıdır.');
    }
    const safeRole = role === 'student' ? 'student' : 'alumni';
    const user = await User.create({
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      password: await hashPassword(password),
      role: safeRole,
      department: department ? String(department).trim() : null,
      graduationYear: graduationYear ? Number(graduationYear) : null
    });
    setSessionCookie(res, createSessionToken(user));
    try {
      await mailService.sendWelcomeMail({
        to: user.email,
        email: user.email,
        name: user.name,
        role: user.role,
        department: user.department,
        graduationYear: user.graduationYear,
        source: 'Kayıt Formu (/register)'
      });
    } catch (mailErr) {
      console.warn('Welcome email failed:', mailErr.message);
    }
    return res.redirect('/account');
  } catch (error) {
    if (error.message.includes('already exists')) return res.status(409).send('Bu e-posta adresi zaten kayıtlı.');
    return next(error);
  }
});

router.post('/auth/login', async (req, res, next) => {
  try {
    const user = await User.findByEmail(req.body.email);
    if (!user || !(await verifyPassword(req.body.password || '', user.password))) {
      return res.status(401).send('E-posta veya şifre hatalı.');
    }
    if (!isPasswordHash(user.password)) {
      await User.findByIdAndUpdate(user.id, { password: await hashPassword(req.body.password) });
    }
    setSessionCookie(res, createSessionToken(user));
    return res.redirect('/account');
  } catch (error) {
    return next(error);
  }
});

router.post('/auth/logout', (req, res) => {
  clearSessionCookie(res);
  res.redirect('/');
});

router.post('/auth/forgot-password', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      if (wantsJson(req)) {
        return res.status(400).json({ success: false, message: 'Geçerli bir e-posta adresi girin.' });
      }
      return res.status(400).send('Geçerli bir e-posta adresi girin.');
    }

    const user = await User.findByEmail(email);
    let mailDispatch = { sent: false, skipped: true };

    if (user) {
      const { token, ttlMinutes } = createResetToken(user);
      const baseUrl = process.env.APP_BASE_URL || `${req.protocol}://${req.get('host')}`;
      const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(token)}`;
      try {
        mailDispatch = await mailService.sendPasswordResetMail({
          to: user.email,
          name: user.name,
          resetUrl,
          expiresMinutes: ttlMinutes
        });
      } catch (mailErr) {
        console.warn('Password reset email failed:', mailErr.message);
      }
    }

    const message = 'Eğer bu e-posta adresine kayıtlı bir hesap varsa, şifre sıfırlama bağlantısı Mailtrap.io gelen kutusuna gönderildi.';
    if (wantsJson(req)) {
      return res.status(200).json({ success: true, message, mail: { sent: Boolean(mailDispatch.sent) } });
    }
    return res.redirect('/forgot-password?sent=1');
  } catch (error) {
    return next(error);
  }
});

router.post('/auth/reset-password', async (req, res, next) => {
  try {
    const token = String(req.body.token || '').trim();
    const password = req.body.password;
    const confirmPassword = req.body.confirmPassword;

    if (!token || !verifyResetToken(token)) {
      if (wantsJson(req)) {
        return res.status(400).json({ success: false, message: 'Şifre sıfırlama bağlantısı geçersiz veya süresi dolmuş.' });
      }
      return res.status(400).send('Şifre sıfırlama bağlantısı geçersiz veya süresi dolmuş. <a href="/forgot-password">Yeni talep oluştur</a>');
    }

    if (typeof password !== 'string' || password.length < 10) {
      if (wantsJson(req)) {
        return res.status(400).json({ success: false, message: 'Yeni şifre en az 10 karakter olmalıdır.' });
      }
      return res.status(400).send('Yeni şifre en az 10 karakter olmalıdır.');
    }

    if (confirmPassword !== undefined && password !== confirmPassword) {
      if (wantsJson(req)) {
        return res.status(400).json({ success: false, message: 'Şifreler birbiriyle eşleşmiyor.' });
      }
      return res.status(400).send('Şifreler birbiriyle eşleşmiyor.');
    }

    const record = consumeResetToken(token);
    if (!record) {
      if (wantsJson(req)) {
        return res.status(400).json({ success: false, message: 'Şifre sıfırlama bağlantısı geçersiz veya süresi dolmuş.' });
      }
      return res.status(400).send('Şifre sıfırlama bağlantısı geçersiz veya süresi dolmuş.');
    }

    const updatedUser = await User.findByIdAndUpdate(record.userId, {
      password: await hashPassword(password)
    });
    if (!updatedUser) {
      if (wantsJson(req)) {
        return res.status(404).json({ success: false, message: 'Kullanıcı bulunamadı.' });
      }
      return res.status(404).send('Kullanıcı bulunamadı.');
    }

    try {
      await mailService.sendPasswordChangedMail({
        to: updatedUser.email,
        name: updatedUser.name
      });
    } catch (mailErr) {
      console.warn('Password changed confirmation email failed:', mailErr.message);
    }

    if (wantsJson(req)) {
      return res.status(200).json({ success: true, message: 'Şifreniz başarıyla güncellendi.' });
    }
    return res.redirect('/login?reset=success');
  } catch (error) {
    return next(error);
  }
});

router.get('/auth/me', (req, res) => {
  res.json({ user: req.user ? req.user.toJSON() : null });
});

function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[ch]);
}

router.get('/account', requireAuth, (req, res) => {
  const user = req.user;
  const page = require('fs').readFileSync(path.join(views, 'account.html'), 'utf8')
    .replace(/{{USER_NAME}}/g, escapeHtml(user.name))
    .replace(/{{USER_EMAIL}}/g, escapeHtml(user.email))
    .replace(/{{USER_ROLE}}/g, escapeHtml(user.role))
    .replace(/{{USER_DEPARTMENT}}/g, escapeHtml(user.department || 'Henüz eklenmedi'))
    .replace(/{{USER_YEAR}}/g, escapeHtml(user.graduationYear || 'Belirtilmedi'))
    .replace(/{{ROLE_MESSAGE}}/g, user.role === 'student'
      ? 'Öğrenci alanın: topluluk etkinliklerini ve mezun bağlantılarını keşfet.'
      : user.role === 'alumni'
        ? 'Mezun alanın: deneyimini paylaş, bağlantılarını geliştir ve fırsatları takip et.'
        : 'Yönetici hesabın. Sistem yönetim araçlarına erişebilirsin.');
  res.send(page);
});

module.exports = router;
