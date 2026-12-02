const nodemailer = require('nodemailer');

const DEFAULT_MAILTRAP_HOST = 'sandbox.smtp.mailtrap.io';
const DEFAULT_MAILTRAP_PORT = 2525;
const DEFAULT_FROM = 'Alumni Network <no-reply@alumni.local>';

/**
 * Parses a "Name <email@domain>" sender string into { name, email }.
 */
function parseFromAddress(fromValue) {
  const raw = String(fromValue || DEFAULT_FROM).trim();
  const match = raw.match(/^(.*?)\s*<([^>]+)>$/);
  if (match) {
    return {
      name: match[1].replace(/^["']|["']$/g, '').trim() || 'Alumni Network',
      email: match[2].trim()
    };
  }
  return { name: 'Alumni Network', email: raw };
}

/**
 * Resolves Mailtrap configuration from environment variables and optional runtime overrides.
 * Never returns raw secrets in the public status object.
 */
function resolveConfig(overrides = {}) {
  const apiToken = (overrides.apiToken != null ? String(overrides.apiToken) : process.env.MAILTRAP_API_TOKEN || '').trim();
  const inboxId = (overrides.inboxId != null ? String(overrides.inboxId) : process.env.MAILTRAP_INBOX_ID || '').trim();

  const host = (overrides.host != null ? String(overrides.host) : process.env.MAILTRAP_HOST || process.env.SMTP_HOST || DEFAULT_MAILTRAP_HOST).trim();
  const portRaw = overrides.port != null && String(overrides.port).trim() !== ''
    ? overrides.port
    : (process.env.MAILTRAP_PORT || process.env.SMTP_PORT || DEFAULT_MAILTRAP_PORT);
  const port = Number(portRaw) || DEFAULT_MAILTRAP_PORT;
  const user = (overrides.user != null ? String(overrides.user) : process.env.MAILTRAP_USER || process.env.SMTP_USER || '').trim();
  const pass = (overrides.pass != null ? String(overrides.pass) : process.env.MAILTRAP_PASS || process.env.SMTP_PASS || '').trim();
  const from = (overrides.from != null ? String(overrides.from) : process.env.MAIL_FROM || DEFAULT_FROM).trim();
  const secure = String(overrides.secure != null ? overrides.secure : process.env.SMTP_SECURE || 'false').toLowerCase() === 'true' || port === 465;

  const requestedProvider = (overrides.mode || process.env.MAIL_PROVIDER || 'mailtrap').toLowerCase().trim();
  const hasSmtpCreds = Boolean(host && user && pass);
  const hasApiCreds = Boolean(apiToken);

  let activeMode = 'unconfigured';
  if (requestedProvider === 'mailtrap-api' && hasApiCreds) {
    activeMode = 'api';
  } else if (hasSmtpCreds) {
    activeMode = 'smtp';
  } else if (hasApiCreds) {
    activeMode = 'api';
  }

  return {
    activeMode,
    hasSmtpCreds,
    hasApiCreds,
    host,
    port,
    secure,
    user,
    pass,
    from,
    apiToken,
    inboxId,
    statusSummary: {
      configured: activeMode !== 'unconfigured',
      activeMode,
      provider: 'Mailtrap.io',
      host,
      port,
      secure,
      from,
      hasSmtpCredentials: hasSmtpCreds,
      smtpUserMasked: user ? `${user.slice(0, 3)}***` : null,
      hasApiToken: hasApiCreds,
      inboxId: inboxId || null
    }
  };
}

/**
 * Creates a Nodemailer SMTP transporter for Mailtrap.
 */
function createSmtpTransporter(cfg) {
  return nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: {
      user: cfg.user,
      pass: cfg.pass
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000
  });
}

/**
 * Verifies the Mailtrap connection without sending an email.
 */
async function verifyConnection(overrides = {}) {
  const cfg = resolveConfig(overrides);
  if (cfg.activeMode === 'unconfigured') {
    throw new Error('Mailtrap kimlik bilgileri tanımlı değil. .env dosyasında MAILTRAP_USER / MAILTRAP_PASS veya MAILTRAP_API_TOKEN ayarlayın.');
  }

  if (cfg.activeMode === 'api') {
    const response = await fetch('https://mailtrap.io/api/accounts', {
      method: 'GET',
      headers: { Authorization: `Bearer ${cfg.apiToken}` }
    });
    if (!response.ok) {
      throw new Error(`Mailtrap API token doğrulaması başarısız (${response.status} ${response.statusText}).`);
    }
    const accounts = await response.json().catch(() => []);
    return {
      ok: true,
      mode: cfg.inboxId ? 'api-sandbox' : 'api-live',
      account: Array.isArray(accounts) && accounts[0] ? accounts[0].name : null,
      inboxId: cfg.inboxId || null,
      endpoint: cfg.inboxId
        ? `https://sandbox.api.mailtrap.io/api/send/${cfg.inboxId}`
        : 'https://send.api.mailtrap.io/api/send',
      message: 'Mailtrap HTTP API token doğrulandı.'
    };
  }

  const transporter = createSmtpTransporter(cfg);
  await transporter.verify();
  return {
    ok: true,
    mode: 'smtp',
    host: cfg.host,
    port: cfg.port,
    message: `Mailtrap SMTP bağlantısı doğrulandı (${cfg.host}:${cfg.port}).`
  };
}

/**
 * Sends an email through Mailtrap HTTP API (Sandbox or Live Sending).
 */
async function sendViaMailtrapApi(cfg, { to, subject, text, html, category }) {
  const endpoint = cfg.inboxId
    ? `https://sandbox.api.mailtrap.io/api/send/${encodeURIComponent(cfg.inboxId)}`
    : 'https://send.api.mailtrap.io/api/send';

  const sender = parseFromAddress(cfg.from);
  const recipients = (Array.isArray(to) ? to : [to]).map(email => ({ email: String(email).trim() }));

  const maxAttempts = 3;
  let data = {};
  let response;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${cfg.apiToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: sender,
        to: recipients,
        subject,
        text,
        html,
        category: category || 'alumni-network'
      })
    });

    data = await response.json().catch(() => ({}));
    if (response.status === 429 && attempt < maxAttempts) {
      const retryAfterSec = Number(response.headers.get('retry-after'));
      const waitMs = Number.isFinite(retryAfterSec) && retryAfterSec > 0
        ? retryAfterSec * 1000
        : attempt * 4000;
      await new Promise(resolve => setTimeout(resolve, waitMs));
      continue;
    }
    break;
  }

  if (!response.ok || data.success === false) {
    const reason = Array.isArray(data.errors) ? data.errors.join(', ') : (data.error || response.statusText);
    throw new Error(`Mailtrap API hatası (${response.status}): ${reason}`);
  }

  return {
    success: true,
    provider: 'Mailtrap.io',
    mode: cfg.inboxId ? 'api-sandbox' : 'api-live',
    messageId: Array.isArray(data.message_ids) ? data.message_ids[0] : (data.message_id || null),
    accepted: recipients.map(r => r.email),
    response: '200 OK (Mailtrap API)',
    timestamp: new Date().toISOString()
  };
}

/**
 * Delivers an email using the active Mailtrap transport (SMTP or HTTP API).
 */
async function deliverMail({ to, subject, text, html, category }, overrides = {}) {
  const cfg = resolveConfig(overrides);
  if (cfg.activeMode === 'unconfigured') {
    throw new Error('Mailtrap kimlik bilgileri tanımlı değil. .env dosyasında MAILTRAP_USER / MAILTRAP_PASS veya MAILTRAP_API_TOKEN ayarlayın (ya da formdan geçici bilgi girin).');
  }

  if (cfg.activeMode === 'api') {
    return sendViaMailtrapApi(cfg, { to, subject, text, html, category });
  }

  const transporter = createSmtpTransporter(cfg);
  const info = await transporter.sendMail({
    from: cfg.from,
    to,
    subject,
    text,
    html
  });

  return {
    success: true,
    provider: 'Mailtrap.io',
    mode: 'smtp',
    host: cfg.host,
    port: cfg.port,
    messageId: info.messageId,
    accepted: info.accepted || [to],
    rejected: info.rejected || [],
    response: info.response,
    timestamp: new Date().toISOString()
  };
}

let cachedAccountId = null;

/**
 * Resolves the Mailtrap account ID using the configured API token.
 */
async function resolveAccountId(apiToken) {
  if (cachedAccountId) return cachedAccountId;
  const response = await fetch('https://mailtrap.io/api/accounts', {
    method: 'GET',
    headers: { Authorization: `Bearer ${apiToken}` }
  });
  if (!response.ok) {
    throw new Error(`Mailtrap hesap bilgisi alınamadı (${response.status} ${response.statusText}).`);
  }
  const accounts = await response.json();
  if (!Array.isArray(accounts) || !accounts[0] || !accounts[0].id) {
    throw new Error('Mailtrap hesabına erişilemedi.');
  }
  cachedAccountId = String(accounts[0].id);
  return cachedAccountId;
}

/**
 * Fetches recent messages from the configured Mailtrap Sandbox Inbox.
 */
async function fetchInboxMessages(limit = 25) {
  const cfg = resolveConfig();
  if (!cfg.apiToken || !cfg.inboxId) {
    throw new Error('Mailtrap gelen kutusunu listelemek için MAILTRAP_API_TOKEN ve MAILTRAP_INBOX_ID tanımlı olmalıdır.');
  }
  const accountId = await resolveAccountId(cfg.apiToken);
  const url = `https://mailtrap.io/api/accounts/${encodeURIComponent(accountId)}/inboxes/${encodeURIComponent(cfg.inboxId)}/messages`;
  const response = await fetch(url, {
    method: 'GET',
    headers: { Authorization: `Bearer ${cfg.apiToken}` }
  });
  if (!response.ok) {
    throw new Error(`Mailtrap mesajları alınamadı (${response.status} ${response.statusText}).`);
  }
  const messages = await response.json();
  const list = Array.isArray(messages) ? messages.slice(0, limit) : [];
  return {
    accountId,
    inboxId: cfg.inboxId,
    inboxUrl: `https://mailtrap.io/inboxes/${encodeURIComponent(cfg.inboxId)}/messages`,
    messages: list.map(m => ({
      id: m.id,
      subject: m.subject,
      fromEmail: m.from_email,
      fromName: m.from_name,
      toEmail: m.to_email,
      toName: m.to_name,
      sentAt: m.sent_at || m.created_at,
      humanSize: m.human_size,
      isRead: Boolean(m.is_read)
    }))
  };
}

/**
 * Fetches the HTML and text body of a specific message in the Mailtrap Sandbox Inbox.
 */
async function fetchInboxMessageBody(messageId) {
  const cfg = resolveConfig();
  if (!cfg.apiToken || !cfg.inboxId) {
    throw new Error('MAILTRAP_API_TOKEN ve MAILTRAP_INBOX_ID tanımlı olmalıdır.');
  }
  const accountId = await resolveAccountId(cfg.apiToken);
  const baseUrl = `https://mailtrap.io/api/accounts/${encodeURIComponent(accountId)}/inboxes/${encodeURIComponent(cfg.inboxId)}/messages/${encodeURIComponent(messageId)}`;
  const headers = { Authorization: `Bearer ${cfg.apiToken}` };

  const [metaRes, htmlRes, textRes] = await Promise.all([
    fetch(baseUrl, { headers }),
    fetch(`${baseUrl}/body.html`, { headers }),
    fetch(`${baseUrl}/body.txt`, { headers })
  ]);

  if (!metaRes.ok) {
    throw new Error(`Mailtrap mesaj detayı alınamadı (${metaRes.status}).`);
  }

  const meta = await metaRes.json();
  const html = htmlRes.ok ? await htmlRes.text() : '';
  const text = textRes.ok ? await textRes.text() : '';

  return {
    id: meta.id,
    subject: meta.subject,
    fromEmail: meta.from_email,
    toEmail: meta.to_email,
    sentAt: meta.sent_at || meta.created_at,
    html,
    text
  };
}

module.exports = {
  resolveConfig,
  verifyConnection,
  deliverMail,
  fetchInboxMessages,
  fetchInboxMessageBody
};
