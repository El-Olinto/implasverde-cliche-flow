const nodemailer = require('nodemailer');

function getSmtpConfig() {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!host || !user || !pass) {
    return null;
  }
  return {
    host,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user, pass },
    from: process.env.SMTP_FROM || user,
  };
}

async function sendNotificationEmail({
  to,
  toName,
  subject,
  text,
  html,
  orderId = null,
  orderCode = null,
  triggeredBy = null,
  fromName = null,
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

  const smtp = getSmtpConfig();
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

    const senderName = String(fromName || 'Implasverde Clichê Flow').replace(/"/g, '');
    await transporter.sendMail({
      from: `"${senderName}" <${smtp.from}>`,
      to: logEntry.to,
      subject: logEntry.subject,
      text: logEntry.body,
      html: html || undefined,
    });

    logEntry.status = 'enviado_smtp';
    console.log(`[Mailer SMTP] E-mail enviado para ${logEntry.to}`);
  } catch (err) {
    logEntry.status = 'erro_smtp';
    logEntry.error = err.message || 'Falha ao enviar e-mail via SMTP';
    console.error(`[Mailer Erro] ${logEntry.error}`);
  }

  return logEntry;
}

module.exports = {
  sendNotificationEmail,
  getSmtpConfig,
};
