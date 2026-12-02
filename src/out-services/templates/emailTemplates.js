/**
 * Escapes HTML special characters for safe email template rendering.
 */
function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[ch]);
}

/**
 * Wraps email body content in a consistent Alumni Network HTML shell.
 */
function wrapHtmlLayout(title, bodyHtml) {
  return `<!doctype html>
<html lang="tr">
<head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:24px;background:#f4f7fb;font-family:Arial,Helvetica,sans-serif;color:#172b4d;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e5eaf2;border-radius:12px;overflow:hidden;">
    <tr>
      <td style="background:#2563eb;color:#ffffff;padding:20px 24px;font-size:18px;font-weight:700;">
        Alumni Network · Out Services
      </td>
    </tr>
    <tr>
      <td style="padding:24px;line-height:1.6;font-size:15px;">
        ${bodyHtml}
      </td>
    </tr>
    <tr>
      <td style="padding:14px 24px;background:#f8fafc;border-top:1px solid #e5eaf2;color:#64748b;font-size:12px;">
        Bu e-posta Alumni Network Out Services (Mailtrap.io) entegrasyonu üzerinden gönderilmiştir.
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Builds an admin-triggered test email payload.
 */
function buildTestEmail({ customSubject, customMessage, triggeredBy, templateType } = {}) {
  if (templateType === 'welcome') {
    return buildWelcomeEmail({ name: triggeredBy || 'Test Kullanıcısı', role: 'alumni' });
  }
  if (templateType === 'announcement') {
    return buildAnnouncementEmail({
      title: customSubject || 'Örnek Mezun Duyurusu (Test)',
      content: customMessage || 'Bu ileti Admin Paneli üzerinden Mailtrap.io test akışını doğrulamak için oluşturulmuştur.',
      category: 'Duyuru',
      priority: 'Normal'
    });
  }

  const subject = (customSubject && String(customSubject).trim()) || 'Alumni Network — Mailtrap.io Test E-postası';
  const message = (customMessage && String(customMessage).trim())
    || 'Merhaba! Bu e-posta Alumni Network Admin Portal üzerinden Mailtrap.io entegrasyonunu test etmek amacıyla gönderilmiştir.';
  const senderLabel = triggeredBy ? escapeHtml(triggeredBy) : 'Admin Portal';
  const sentAt = new Date().toISOString();

  const text = `${subject}\n\n${message}\n\nTetikleyen: ${triggeredBy || 'Admin Portal'}\nZaman: ${sentAt}`;
  const html = wrapHtmlLayout(
    subject,
    `<h2 style="margin-top:0;color:#172b4d;">${escapeHtml(subject)}</h2>
     <p>${escapeHtml(message).replace(/\n/g, '<br>')}</p>
     <p style="margin-top:16px;padding:12px;background:#f4f7fb;border-radius:8px;font-size:13px;color:#475569;">
       <strong>Tetikleyen:</strong> ${senderLabel}<br>
       <strong>Zaman Damgası:</strong> ${escapeHtml(sentAt)}
     </p>`
  );

  return { subject, text, html, category: 'admin-test' };
}

/**
 * Builds a welcome email for newly registered accounts.
 */
function buildWelcomeEmail({ name, email, role, department, graduationYear, source } = {}) {
  const safeName = name ? String(name).trim() : 'Üye';
  const safeEmail = email ? String(email).trim() : '-';
  const roleLabel = role === 'student' ? 'Öğrenci' : role === 'admin' ? 'Yönetici' : 'Mezun';
  const safeDept = department ? String(department).trim() : 'Belirtilmedi';
  const safeYear = graduationYear ? String(graduationYear).trim() : 'Belirtilmedi';
  const safeSource = source || 'Kayıt Formu';
  const registeredAt = new Date().toISOString();

  const subject = `Alumni Network'e Hoş Geldin, ${safeName}!`;
  const text = [
    `Merhaba ${safeName},`,
    '',
    `Alumni Network platformuna (${roleLabel}) olarak kaydın başarıyla oluşturuldu.`,
    '',
    'Kayıt Bilgileri:',
    `- Ad Soyad: ${safeName}`,
    `- E-posta: ${safeEmail}`,
    `- Rol: ${roleLabel}`,
    `- Bölüm: ${safeDept}`,
    `- Mezuniyet Yılı: ${safeYear}`,
    `- Kayıt Kanalı: ${safeSource}`,
    `- Tarih: ${registeredAt}`
  ].join('\n');

  const html = wrapHtmlLayout(
    subject,
    `<h2 style="margin-top:0;color:#172b4d;">Hoş Geldin, ${escapeHtml(safeName)}!</h2>
     <p>Alumni Network platformuna <strong>${escapeHtml(roleLabel)}</strong> hesabınla katıldın.</p>
     <table role="presentation" width="100%" cellspacing="0" cellpadding="8" style="margin:16px 0;background:#f4f7fb;border-radius:8px;font-size:14px;">
       <tr><td><strong>Ad Soyad:</strong></td><td>${escapeHtml(safeName)}</td></tr>
       <tr><td><strong>Girilen E-posta:</strong></td><td>${escapeHtml(safeEmail)}</td></tr>
       <tr><td><strong>Rol:</strong></td><td>${escapeHtml(roleLabel)}</td></tr>
       <tr><td><strong>Bölüm:</strong></td><td>${escapeHtml(safeDept)}</td></tr>
       <tr><td><strong>Mezuniyet Yılı:</strong></td><td>${escapeHtml(safeYear)}</td></tr>
       <tr><td><strong>Kayıt Kanalı:</strong></td><td>${escapeHtml(safeSource)}</td></tr>
       <tr><td><strong>Kayıt Zamanı:</strong></td><td>${escapeHtml(registeredAt)}</td></tr>
     </table>
     <p>Topluluk duyurularını, mezun rehberini ve kariyer fırsatlarını hesabından takip edebilirsin.</p>`
  );
  return { subject, text, html, category: 'welcome' };
}

/**
 * Builds a notification email for announcements.
 */
function buildAnnouncementEmail({ title, content, category = 'Genel', priority = 'Normal' } = {}) {
  const safeTitle = title || 'Yeni Duyuru';
  const subject = `[Alumni Network] ${safeTitle}`;
  const text = `${safeTitle} (${category} / ${priority})\n\n${content || ''}`;
  const html = wrapHtmlLayout(
    subject,
    `<span style="display:inline-block;background:#e8edff;color:#3157d5;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700;">${escapeHtml(category)} · ${escapeHtml(priority)}</span>
     <h2 style="margin:12px 0 8px;color:#172b4d;">${escapeHtml(safeTitle)}</h2>
     <p>${escapeHtml(content || '').replace(/\n/g, '<br>')}</p>`
  );
  return { subject, text, html, category: 'announcement' };
}

/**
 * Builds a password reset email with a single-use reset URL.
 */
function buildPasswordResetEmail({ name, email, resetUrl, expiresMinutes = 30 } = {}) {
  const safeName = name ? String(name).trim() : 'Üye';
  const safeEmail = email ? String(email).trim() : '-';
  const subject = 'Alumni Network — Şifre Sıfırlama Talebi';
  const text = [
    `Merhaba ${safeName},`,
    '',
    `${safeEmail} hesabınız için şifre sıfırlama talebi alındı.`,
    `Yeni şifrenizi belirlemek için aşağıdaki bağlantıyı kullanın (${expiresMinutes} dakika geçerlidir):`,
    resetUrl,
    '',
    'Bu talebi siz oluşturmadıysanız bu e-postayı güvenle görmezden gelebilirsiniz.'
  ].join('\n');

  const html = wrapHtmlLayout(
    subject,
    `<h2 style="margin-top:0;color:#172b4d;">Şifre Sıfırlama Talebi</h2>
     <p>Merhaba <strong>${escapeHtml(safeName)}</strong>,</p>
     <p><strong>${escapeHtml(safeEmail)}</strong> hesabınız için şifre sıfırlama talebi alındı.</p>
     <p style="margin:20px 0;">
       <a href="${escapeHtml(resetUrl)}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:700;">Şifremi Sıfırla</a>
     </p>
     <p style="font-size:13px;color:#475569;word-break:break-all;">
       Buton çalışmazsa bu bağlantıyı tarayıcınıza yapıştırın:<br>
       <a href="${escapeHtml(resetUrl)}">${escapeHtml(resetUrl)}</a>
     </p>
     <p style="font-size:13px;color:#64748b;">Bu bağlantı <strong>${escapeHtml(expiresMinutes)} dakika</strong> boyunca tek kullanımlık olarak geçerlidir. Talebi siz yapmadıysanız dikkate almayın.</p>`
  );

  return { subject, text, html, category: 'password-reset' };
}

/**
 * Builds a confirmation email after a user's password is changed.
 */
function buildPasswordChangedEmail({ name, email } = {}) {
  const safeName = name ? String(name).trim() : 'Üye';
  const safeEmail = email ? String(email).trim() : '-';
  const changedAt = new Date().toISOString();
  const subject = 'Alumni Network — Şifreniz Güncellendi';
  const text = `Merhaba ${safeName},\n\n${safeEmail} hesabınızın şifresi ${changedAt} tarihinde başarıyla güncellendi.\nBu işlemi siz yapmadıysanız lütfen yönetici ile iletişime geçin.`;
  const html = wrapHtmlLayout(
    subject,
    `<h2 style="margin-top:0;color:#172b4d;">Şifreniz Güncellendi</h2>
     <p>Merhaba <strong>${escapeHtml(safeName)}</strong>,</p>
     <p><strong>${escapeHtml(safeEmail)}</strong> hesabınızın şifresi başarıyla güncellendi.</p>
     <p style="font-size:13px;color:#64748b;">İşlem zamanı: ${escapeHtml(changedAt)}. Bu işlemi siz yapmadıysanız lütfen yönetici ile iletişime geçin.</p>`
  );
  return { subject, text, html, category: 'password-changed' };
}

/**
 * Builds a notification email when an admin updates a user's role.
 */
function buildRoleUpdateEmail({ name, newRole } = {}) {
  const safeName = name || 'Kullanıcı';
  const subject = 'Alumni Network — Hesap Rolün Güncellendi';
  const text = `Merhaba ${safeName},\n\nHesap rolün yönetici tarafından "${newRole}" olarak güncellendi.`;
  const html = wrapHtmlLayout(
    subject,
    `<h2 style="margin-top:0;color:#172b4d;">Hesap Rolü Güncellemesi</h2>
     <p>Merhaba <strong>${escapeHtml(safeName)}</strong>,</p>
     <p>Hesabının rolü yönetici tarafından <strong>${escapeHtml(newRole)}</strong> olarak güncellendi.</p>`
  );
  return { subject, text, html, category: 'role-update' };
}

module.exports = {
  buildTestEmail,
  buildWelcomeEmail,
  buildAnnouncementEmail,
  buildPasswordResetEmail,
  buildPasswordChangedEmail,
  buildRoleUpdateEmail
};
