const nodemailer = require('nodemailer');
const { readDb } = require('./store');

function resolveSmtpRaw(settingsOverride) {
  let dbSettings = settingsOverride;
  if (!dbSettings) {
    try {
      dbSettings = readDb().settings || {};
    } catch {
      dbSettings = {};
    }
  }
  const s = (dbSettings && dbSettings.smtp) || {};
  const host = String(s.host || process.env.SMTP_HOST || '').trim();
  const port = Number(s.port || process.env.SMTP_PORT || 587);
  const secure =
    typeof s.secure === 'boolean' && s.host
      ? s.secure
      : process.env.SMTP_SECURE === 'true' || s.secure === true;
  const user = String(s.user || process.env.SMTP_USER || '').trim();
  const pass = String(s.pass || process.env.SMTP_PASS || '');
  const from_name = String(
    s.from_name || dbSettings.smtp_from_name || 'Implasverde Clichê Flow'
  ).trim();
  const from_email = String(s.from_email || process.env.SMTP_FROM || user || '').trim();

  return { host, port, secure, user, pass, from_name, from_email };
}

function getSmtpConfig(settingsOverride) {
  const raw = resolveSmtpRaw(settingsOverride);
  if (!raw.host || !raw.user || !raw.pass) {
    return null;
  }
  return {
    host: raw.host,
    port: raw.port || 587,
    secure: Boolean(raw.secure),
    auth: { user: raw.user, pass: raw.pass },
    from: raw.from_email || raw.user,
    from_name: raw.from_name || 'Implasverde Clichê Flow',
  };
}

function maskSmtpUser(user) {
  const str = String(user || '').trim();
  if (!str) return '';
  const atIdx = str.indexOf('@');
  if (atIdx > 0) {
    const local = str.slice(0, atIdx);
    const domain = str.slice(atIdx);
    const visible = local.slice(0, Math.min(2, local.length));
    return `${visible}***${domain}`;
  }
  const visible = str.slice(0, Math.min(2, str.length));
  return `${visible}***`;
}

function sanitizeSettingsForClient(settings) {
  const s = settings || {};
  const raw = resolveSmtpRaw(s);
  return {
    site_name: s.site_name || 'Implasverde Clichê Flow',
    announcement_banner: s.announcement_banner || '',
    allow_client_registration: s.allow_client_registration !== false,
    smtp_from_name: s.smtp_from_name || raw.from_name || 'Implasverde Clichê Flow',
    smtp: {
      host: raw.host,
      port: raw.port || 587,
      secure: Boolean(raw.secure),
      user: maskSmtpUser(raw.user),
      has_password: Boolean(raw.pass),
      from_name: raw.from_name,
      from_email: raw.from_email,
    },
  };
}

async function sendNotificationEmail({
  to,
  toName,
  subject,
  text,
  html,
  attachments = null,
  orderId = null,
  orderCode = null,
  triggeredBy = null,
  fromName = null,
  settingsOverride = null,
}) {
  const now = new Date().toISOString();
  const logEntry = {
    id: `eml_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    to: String(to || '').trim(),
    to_name: String(toName || to || '').trim(),
    subject: String(subject || '').trim(),
    body: String(text || '').trim(),
    order_id: orderId,
    order_code: orderCode,
    triggered_by: triggeredBy,
    status: 'simulado_sem_smtp',
    error: null,
    created_at: now,
  };

  if (!logEntry.to) {
    logEntry.status = 'ignorado_sem_destinatario';
    return logEntry;
  }

  const smtp = getSmtpConfig(settingsOverride);
  if (!smtp) {
    console.log(`[Mailer Simulado] Para: ${logEntry.to} | Assunto: ${logEntry.subject}`);
    return logEntry;
  }

  try {
    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: smtp.auth,
    });

    const senderName = String(fromName || smtp.from_name || 'Implasverde Clichê Flow').replace(/"/g, '');
    await transporter.sendMail({
      from: `"${senderName}" <${smtp.from}>`,
      to: logEntry.to,
      subject: logEntry.subject,
      text: logEntry.body,
      html: html || undefined,
      attachments: Array.isArray(attachments) && attachments.length > 0 ? attachments : undefined,
    });

    logEntry.status = 'enviado_smtp';
    console.log(`[Mailer SMTP] E-mail enviado para ${logEntry.to}`);
  } catch (err) {
    const rawMsg = err.message || 'Falha ao enviar e-mail via SMTP';
    if (/534-5\.7\.9|Application-specific password|InvalidSecondFactor/i.test(rawMsg)) {
      logEntry.error =
        'O Gmail recusou a senha normal da conta (534-5.7.9). Gere uma Senha de App de 16 caracteres em myaccount.google.com/apppasswords e use-a no campo Senha SMTP.';
    } else {
      logEntry.error = rawMsg;
    }
    logEntry.status = 'erro_smtp';
    console.error(`[Mailer Erro] ${logEntry.error}`);
  }

  return logEntry;
}

module.exports = {
  sendNotificationEmail,
  getSmtpConfig,
  maskSmtpUser,
  sanitizeSettingsForClient,
};
