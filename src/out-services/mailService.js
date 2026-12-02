const mailtrapProvider = require('./providers/mailtrapProvider');
const emailTemplates = require('./templates/emailTemplates');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validates and normalizes recipient email address.
 */
function validateRecipient(to) {
  const normalized = String(to || '').trim();
  if (!EMAIL_PATTERN.test(normalized)) {
    throw new Error('Geçerli bir alıcı e-posta adresi girin.');
  }
  return normalized;
}

/**
 * Returns non-sensitive Mailtrap configuration status for diagnostics & Admin UI.
 */
function getMailConfigStatus() {
  return mailtrapProvider.resolveConfig().statusSummary;
}

/**
 * Verifies the active Mailtrap transport connection.
 */
async function verifyMailTransport(overrides = {}) {
  return mailtrapProvider.verifyConnection(overrides);
}

/**
 * Sends a generic email through the configured Out Service provider (Mailtrap.io).
 */
async function sendMail({ to, subject, text, html, category }, overrides = {}) {
  const recipient = validateRecipient(to);
  if (!subject || !String(subject).trim()) {
    throw new Error('E-posta konusu boş olamaz.');
  }
  return mailtrapProvider.deliverMail({
    to: recipient,
    subject: String(subject).trim(),
    text: text || '',
    html: html || `<p>${String(text || '')}</p>`,
    category
  }, overrides);
}

/**
 * Sends a test email triggered from the Admin Portal.
 */
async function sendTestMail({ to, subject, message, templateType, triggeredBy }, overrides = {}) {
  const recipient = validateRecipient(to);
  const payload = emailTemplates.buildTestEmail({
    customSubject: subject,
    customMessage: message,
    templateType,
    triggeredBy
  });
  return sendMail({ to: recipient, ...payload }, overrides);
}

/**
 * Sends a welcome email in a non-blocking manner when Mailtrap is configured.
 */
async function sendWelcomeMail({ to, name, email, role, department, graduationYear, source }) {
  const status = getMailConfigStatus();
  if (!status.configured) {
    return { sent: false, skipped: true, reason: 'Mailtrap not configured' };
  }
  const payload = emailTemplates.buildWelcomeEmail({
    name,
    email: email || to,
    role,
    department,
    graduationYear,
    source
  });
  const result = await sendMail({ to, ...payload });
  return { sent: true, ...result };
}

/**
 * Lists recent messages stored in the configured Mailtrap Sandbox Inbox.
 */
async function listMailtrapMessages(limit = 25) {
  return mailtrapProvider.fetchInboxMessages(limit);
}

/**
 * Retrieves the full preview (HTML/text) of a specific Mailtrap Sandbox message.
 */
async function getMailtrapMessagePreview(messageId) {
  return mailtrapProvider.fetchInboxMessageBody(messageId);
}

/**
 * Sends a password reset email when Mailtrap is configured.
 */
async function sendPasswordResetMail({ to, name, resetUrl, expiresMinutes = 30 }) {
  const status = getMailConfigStatus();
  if (!status.configured) {
    return { sent: false, skipped: true, reason: 'Mailtrap not configured' };
  }
  const payload = emailTemplates.buildPasswordResetEmail({
    name,
    email: to,
    resetUrl,
    expiresMinutes
  });
  const result = await sendMail({ to, ...payload });
  return { sent: true, ...result };
}

/**
 * Sends a password changed confirmation email when Mailtrap is configured.
 */
async function sendPasswordChangedMail({ to, name }) {
  const status = getMailConfigStatus();
  if (!status.configured) {
    return { sent: false, skipped: true, reason: 'Mailtrap not configured' };
  }
  const payload = emailTemplates.buildPasswordChangedEmail({ name, email: to });
  const result = await sendMail({ to, ...payload });
  return { sent: true, ...result };
}

/**
 * Sends a role-update notification email in a non-blocking manner when Mailtrap is configured.
 */
async function sendRoleUpdateMail({ to, name, newRole }) {
  const status = getMailConfigStatus();
  if (!status.configured) {
    return { skipped: true, reason: 'Mailtrap not configured' };
  }
  const payload = emailTemplates.buildRoleUpdateEmail({ name, newRole });
  return sendMail({ to, ...payload });
}

module.exports = {
  getMailConfigStatus,
  verifyMailTransport,
  sendMail,
  sendTestMail,
  sendWelcomeMail,
  sendPasswordResetMail,
  sendPasswordChangedMail,
  sendRoleUpdateMail,
  listMailtrapMessages,
  getMailtrapMessagePreview
};
