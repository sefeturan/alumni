const express = require('express');
const fs = require('fs');
const path = require('path');
const User = require('../models/User');
const { requireRole } = require('../middlewares/auth');
const mailService = require('../out-services/mailService');

const router = express.Router();

function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[ch]);
}

function extractMailOverrides(body = {}) {
  const overrides = {};
  if (body.mode) overrides.mode = String(body.mode).trim();
  if (body.host) overrides.host = String(body.host).trim();
  if (body.port) overrides.port = String(body.port).trim();
  if (body.user) overrides.user = String(body.user).trim();
  if (body.pass) overrides.pass = String(body.pass);
  if (body.from) overrides.from = String(body.from).trim();
  if (body.apiToken) overrides.apiToken = String(body.apiToken).trim();
  if (body.inboxId) overrides.inboxId = String(body.inboxId).trim();
  return overrides;
}

router.use(requireRole('admin'));

router.get('/', async (req, res, next) => {
  try {
    const users = await User.findAll();
    const rows = users.map(user => `<tr><td>${escapeHtml(user.name)}</td><td>${escapeHtml(user.email)}</td><td><span class="role-badge">${escapeHtml(user.role)}</span></td><td><form method="POST" action="/admin/users/${encodeURIComponent(user.id)}/role" class="role-form"><select name="role" aria-label="Yeni rol"><option value="student" ${user.role === 'student' ? 'selected' : ''}>Öğrenci</option><option value="alumni" ${user.role === 'alumni' ? 'selected' : ''}>Mezun</option><option value="admin" ${user.role === 'admin' ? 'selected' : ''}>Admin</option></select><button type="submit">Rolü kaydet</button></form></td></tr>`).join('');

    const mailStatus = mailService.getMailConfigStatus();
    const statusBadge = mailStatus.configured
      ? `<span class="mail-badge mail-badge-ok">Hazır (${escapeHtml(mailStatus.activeMode.toUpperCase())})</span>`
      : '<span class="mail-badge mail-badge-warn">Yapılandırılmadı (.env veya geçici bilgi girin)</span>';
    const statusDetails = mailStatus.activeMode === 'api'
      ? `Mod: Mailtrap HTTP API · Inbox: ${escapeHtml(mailStatus.inboxId || 'Live')} · Gönderen: ${escapeHtml(mailStatus.from)}`
      : `Mod: Mailtrap SMTP · Sunucu: ${escapeHtml(mailStatus.host)}:${escapeHtml(mailStatus.port)} · Kullanıcı: ${escapeHtml(mailStatus.smtpUserMasked || 'Tanımsız')} · Gönderen: ${escapeHtml(mailStatus.from)}`;

    const page = fs.readFileSync(path.join(__dirname, '..', 'views', 'admin.html'), 'utf8')
      .replace('{{USER_COUNT}}', String(users.length))
      .replace('<!-- ADMIN_USER_ROWS -->', rows || '<tr><td colspan="4">Henüz kullanıcı yok.</td></tr>')
      .replace(/{{ADMIN_EMAIL}}/g, escapeHtml(req.user.email || ''))
      .replace('{{MAILTRAP_STATUS_BADGE}}', statusBadge)
      .replace('{{MAILTRAP_STATUS_DETAILS}}', statusDetails);
    res.send(page);
  } catch (error) { next(error); }
});

router.post('/users/:id/role', async (req, res, next) => {
  try {
    const role = String(req.body.role || '');
    if (!['student', 'alumni', 'admin'].includes(role)) return res.status(400).send('Geçersiz rol.');
    if (req.params.id === String(req.user.id) && role !== 'admin') {
      return res.status(400).send('Kendi admin rolünüzü bu ekrandan kaldıramazsınız.');
    }
    const updated = await User.findByIdAndUpdate(req.params.id, { role });
    if (!updated) return res.status(404).send('Kullanıcı bulunamadı.');
    mailService.sendRoleUpdateMail({ to: updated.email, name: updated.name, newRole: role })
      .catch(err => console.warn('Role update mail skipped/failed:', err.message));
    res.redirect('/admin');
  } catch (error) { next(error); }
});

router.get('/mail/status', (req, res) => {
  res.json({ success: true, status: mailService.getMailConfigStatus() });
});

router.get('/mail/messages', async (req, res) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 25, 1), 100);
    const data = await mailService.listMailtrapMessages(limit);
    res.json({ success: true, ...data });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

router.get('/mail/messages/:messageId', async (req, res) => {
  try {
    const preview = await mailService.getMailtrapMessagePreview(req.params.messageId);
    res.json({ success: true, message: preview });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

router.post('/mail/verify', async (req, res) => {
  try {
    const overrides = extractMailOverrides(req.body);
    const result = await mailService.verifyMailTransport(overrides);
    res.json({ success: true, result });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

router.post('/mail/test', async (req, res) => {
  try {
    const { to, subject, message, templateType } = req.body || {};
    const overrides = extractMailOverrides(req.body);
    const result = await mailService.sendTestMail({
      to,
      subject,
      message,
      templateType,
      triggeredBy: req.user ? req.user.email : 'admin'
    }, overrides);
    res.json({ success: true, result });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

module.exports = router;
