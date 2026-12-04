const fs = require('fs');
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
    s.from_name || dbSettings.smtp_from_name || 'Implasverde | Fluxo de Artes'
  ).trim();
  const from_email = String(s.from_email || process.env.SMTP_FROM || user || '').trim();

  const https_webhook_url = String(
    s.https_webhook_url || process.env.EMAIL_WEBHOOK_URL || ''
  ).trim();
  const https_api_key = String(
    s.https_api_key || process.env.RESEND_API_KEY || process.env.BREVO_API_KEY || ''
  ).trim();
  const https_secret = String(
    s.https_secret || process.env.EMAIL_WEBHOOK_SECRET || ''
  ).trim();

  let https_provider = String(s.https_provider || process.env.EMAIL_HTTPS_PROVIDER || '').trim().toLowerCase();
  if (!https_provider) {
    if (https_webhook_url) https_provider = 'apps_script';
    else if (process.env.RESEND_API_KEY) https_provider = 'resend';
    else if (process.env.BREVO_API_KEY) https_provider = 'brevo';
    else if (https_api_key.startsWith('re_')) https_provider = 'resend';
    else if (https_api_key.startsWith('xkeysib-')) https_provider = 'brevo';
  }

  return {
    host,
    port,
    secure,
    user,
    pass,
    from_name,
    from_email,
    https_provider,
    https_webhook_url,
    https_api_key,
    https_secret,
  };
}

function getHttpsEmailConfig(raw) {
  const provider = raw.https_provider;
  if (provider === 'apps_script' && raw.https_webhook_url) {
    return {
      mode: 'https_apps_script',
      provider: 'apps_script',
      webhook_url: raw.https_webhook_url,
      secret: raw.https_secret,
      from: raw.from_email || raw.user || 'fabricioguilherme445@gmail.com',
      from_name: raw.from_name || 'Implasverde | Fluxo de Artes',
      hostLabel: 'HTTPS (Google Apps Script)',
    };
  }
  if (provider === 'resend' && raw.https_api_key) {
    return {
      mode: 'https_resend',
      provider: 'resend',
      api_key: raw.https_api_key,
      from: raw.from_email || raw.user || 'onboarding@resend.dev',
      from_name: raw.from_name || 'Implasverde | Fluxo de Artes',
      hostLabel: 'HTTPS (Resend API)',
    };
  }
  if (provider === 'brevo' && raw.https_api_key) {
    return {
      mode: 'https_brevo',
      provider: 'brevo',
      api_key: raw.https_api_key,
      from: raw.from_email || raw.user,
      from_name: raw.from_name || 'Implasverde | Fluxo de Artes',
      hostLabel: 'HTTPS (Brevo API)',
    };
  }
  if (raw.https_webhook_url) {
    return {
      mode: 'https_apps_script',
      provider: 'apps_script',
      webhook_url: raw.https_webhook_url,
      secret: raw.https_secret,
      from: raw.from_email || raw.user || 'fabricioguilherme445@gmail.com',
      from_name: raw.from_name || 'Implasverde | Fluxo de Artes',
      hostLabel: 'HTTPS (Webhook)',
    };
  }
  return null;
}

function getSmtpConfig(settingsOverride) {
  const raw = resolveSmtpRaw(settingsOverride);
  const httpsCfg = getHttpsEmailConfig(raw);
  if (httpsCfg) {
    return {
      ...httpsCfg,
      host: httpsCfg.hostLabel,
      port: 443,
      secure: true,
    };
  }
  if (!raw.host || !raw.user || !raw.pass) {
    return null;
  }
  return {
    mode: 'smtp',
    host: raw.host,
    port: raw.port || 587,
    secure: Boolean(raw.secure),
    auth: { user: raw.user, pass: raw.pass },
    from: raw.from_email || raw.user,
    from_name: raw.from_name || 'Implasverde | Fluxo de Artes',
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
  const activeCfg = getSmtpConfig(s);
  return {
    site_name: s.site_name || 'Implasverde | Fluxo de Artes',
    announcement_banner: s.announcement_banner || '',
    allow_client_registration: s.allow_client_registration !== false,
    smtp_from_name: s.smtp_from_name || raw.from_name || 'Implasverde | Fluxo de Artes',
    smtp: {
      host: raw.host,
      port: raw.port || 587,
      secure: Boolean(raw.secure),
      user: maskSmtpUser(raw.user),
      has_password: Boolean(raw.pass),
      from_name: raw.from_name,
      from_email: raw.from_email,
      https_provider: raw.https_provider,
      https_webhook_url: raw.https_webhook_url,
      has_https_api_key: Boolean(raw.https_api_key),
      has_https_secret: Boolean(raw.https_secret),
      transport_mode: activeCfg ? activeCfg.mode : null,
    },
  };
}

function serializeAttachmentsForHttps(attachments) {
  if (!Array.isArray(attachments) || attachments.length === 0) return [];
  const list = [];
  for (const att of attachments) {
    if (!att) continue;
    try {
      let base64 = null;
      if (att.content && Buffer.isBuffer(att.content)) {
        base64 = att.content.toString('base64');
      } else if (typeof att.content === 'string') {
        base64 = Buffer.from(att.content).toString('base64');
      } else if (att.path && fs.existsSync(att.path)) {
        base64 = fs.readFileSync(att.path).toString('base64');
      }
      if (base64) {
        list.push({
          filename: att.filename || 'anexo',
          contentType: att.contentType || 'application/octet-stream',
          contentBase64: base64,
        });
      }
    } catch {
      // skip unreadable attachment
    }
  }
  return list;
}

async function sendViaHttps(cfg, { to, toName, subject, text, html, attachments, senderName, replyTo }) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20000);

  try {
    if (cfg.provider === 'apps_script') {
      const payload = {
        secret: cfg.secret || undefined,
        to,
        toName,
        subject,
        text,
        html: html || undefined,
        from_name: senderName,
        reply_to: replyTo || undefined,
        attachments: serializeAttachmentsForHttps(attachments),
      };
      const res = await fetch(cfg.webhook_url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        redirect: 'follow',
        signal: controller.signal,
      });
      const bodyText = await res.text();
      let parsed = null;
      try {
        parsed = JSON.parse(bodyText);
      } catch {
        parsed = null;
      }
      if (!res.ok || (parsed && parsed.ok === false)) {
        throw new Error((parsed && parsed.error) || `Webhook HTTPS retornou HTTP ${res.status}`);
      }
      return;
    }

    if (cfg.provider === 'resend') {
      const httpsAtts = serializeAttachmentsForHttps(attachments).map((a) => ({
        filename: a.filename,
        content: a.contentBase64,
      }));
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.api_key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: `"${senderName}" <${cfg.from}>`,
          to: [to],
          reply_to: replyTo || undefined,
          subject,
          text,
          html: html || undefined,
          attachments: httpsAtts.length > 0 ? httpsAtts : undefined,
        }),
        signal: controller.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || data.error || `Resend API retornou HTTP ${res.status}`);
      }
      return;
    }

    if (cfg.provider === 'brevo') {
      if (!cfg.from) {
        throw new Error('Preencha o E-mail Remetente (from_email) para enviar via Brevo API.');
      }
      const httpsAtts = serializeAttachmentsForHttps(attachments).map((a) => ({
        name: a.filename,
        content: a.contentBase64,
      }));
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': cfg.api_key,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          sender: { name: senderName, email: cfg.from },
          to: [{ email: to, name: toName || to }],
          replyTo: replyTo ? { email: replyTo } : undefined,
          subject,
          textContent: text,
          htmlContent: html || undefined,
          attachment: httpsAtts.length > 0 ? httpsAtts : undefined,
        }),
        signal: controller.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || data.code || `Brevo API retornou HTTP ${res.status}`);
      }
      return;
    }

    throw new Error('Provedor de e-mail HTTPS desconhecido.');
  } finally {
    clearTimeout(timeoutId);
  }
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
  replyTo = null,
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

  const senderName = String(fromName || smtp.from_name || 'Implasverde | Fluxo de Artes').replace(/"/g, '');
  const cleanReplyTo = String(replyTo || '').trim() || undefined;

  try {
    if (smtp.mode !== 'smtp') {
      await sendViaHttps(smtp, {
        to: logEntry.to,
        toName: logEntry.to_name,
        subject: logEntry.subject,
        text: logEntry.body,
        html,
        attachments,
        senderName,
        replyTo: cleanReplyTo,
      });
      logEntry.status = 'enviado_smtp';
      console.log(`[Mailer ${smtp.host}] E-mail enviado para ${logEntry.to}`);
    } else {
      const transporter = nodemailer.createTransport({
        host: smtp.host,
        port: smtp.port,
        secure: smtp.secure,
        auth: smtp.auth,
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
      });

      await transporter.sendMail({
        from: `"${senderName}" <${smtp.from}>`,
        to: logEntry.to,
        replyTo: cleanReplyTo,
        subject: logEntry.subject,
        text: logEntry.body,
        html: html || undefined,
        attachments: Array.isArray(attachments) && attachments.length > 0 ? attachments : undefined,
      });

      logEntry.status = 'enviado_smtp';
      console.log(`[Mailer SMTP] E-mail enviado para ${logEntry.to}`);
    }
  } catch (err) {
    const rawMsg = err.message || 'Falha ao enviar e-mail';
    if (/534-5\.7\.9|Application-specific password|InvalidSecondFactor/i.test(rawMsg)) {
      logEntry.error =
        'O Gmail recusou a senha normal da conta (534-5.7.9). Gere uma Senha de App de 16 caracteres em myaccount.google.com/apppasswords e use-a no campo Senha SMTP.';
    } else if (/Connection timeout|ETIMEDOUT|ECONNREFUSED/i.test(rawMsg)) {
      logEntry.error =
        'Timeout na conexão SMTP (portas 25/465/587 bloqueadas no plano gratuito do Render). Configure o Envio via HTTPS (Google Apps Script, Brevo ou Resend) na aba Configurações.';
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
