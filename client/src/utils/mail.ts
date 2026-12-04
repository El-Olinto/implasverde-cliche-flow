// Utilitários para abrir rascunhos de e-mail de forma confiável.
const MAILTO_MAX_BODY = 1400; // URLs mailto muito longas são truncadas/ignoradas por clientes de e-mail
const GMAIL_MAX_BODY = 4000;

function truncateBody(body: string, max: number): string {
  const text = String(body || '').replace(/\r\n|\r/g, '\n');
  if (text.length <= max) return text;
  return (
    text.slice(0, max).replace(/\s+\S*$/, '') +
    '\n\n[...] (texto completo disponível no botão "Copiar texto")'
  );
}

function normalizeRecipients(to: string): string {
  return String(to || '')
    .split(/[;,]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .join(',');
}

export function buildMailtoUrl(to: string, subject: string, body: string): string {
  const addr = normalizeRecipients(to)
    .split(',')
    .filter(Boolean)
    .map((a) => encodeURIComponent(a).replace(/%40/g, '@'))
    .join(',');
  const crlfBody = truncateBody(body, MAILTO_MAX_BODY).replace(/\n/g, '\r\n');
  return `mailto:${addr}?subject=${encodeURIComponent(subject || '')}&body=${encodeURIComponent(crlfBody)}`;
}

export function buildGmailUrl(to: string, subject: string, body: string): string {
  const text = truncateBody(body, GMAIL_MAX_BODY).replace(/\n/g, '\r\n');
  return (
    'https://mail.google.com/mail/?view=cm&fs=1' +
    `&to=${encodeURIComponent(normalizeRecipients(to))}` +
    `&su=${encodeURIComponent(subject || '')}` +
    `&body=${encodeURIComponent(text)}`
  );
}

export function buildOutlookWebUrl(to: string, subject: string, body: string): string {
  const text = truncateBody(body, GMAIL_MAX_BODY).replace(/\n/g, '\r\n');
  return (
    'https://outlook.office.com/mail/deeplink/compose' +
    `?to=${encodeURIComponent(normalizeRecipients(to))}` +
    `&subject=${encodeURIComponent(subject || '')}` +
    `&body=${encodeURIComponent(text)}`
  );
}

function clickAnchor(href: string, newTab: boolean) {
  const a = document.createElement('a');
  a.href = href;
  if (newTab) {
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  }
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => a.remove(), 0);
}

/** Abre o cliente de e-mail padrão via clique em âncora temporária (não usa window.open). */
export function openMailClient(to: string, subject: string, body: string) {
  clickAnchor(buildMailtoUrl(to, subject, body), false);
}

export function openGmail(to: string, subject: string, body: string) {
  clickAnchor(buildGmailUrl(to, subject, body), true);
}

export function openOutlookWeb(to: string, subject: string, body: string) {
  clickAnchor(buildOutlookWebUrl(to, subject, body), true);
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // cai para o fallback
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}
