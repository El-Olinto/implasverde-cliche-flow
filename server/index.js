const express = require('express');
const crypto = require('crypto');
const compression = require('compression');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const {
  initDb,
  flushDb,
  getStorageInfo,
  readDb,
  writeDb,
  generateToken,
  generateNextCode,
  generateNextClicheCode,
  generateNextClicheCodesForOrder,
  generateNextClientCode,
  UPLOADS_DIR,
} = require('./store');
const {
  STATUSES,
  STATUS_META,
  VALID_TRANSITIONS,
  validateAndApplyTransition,
  generateDrafts,
} = require('./workflow');
const {
  ROLES,
  ALL_ROLES,
  INTERNAL_ROLES,
  CLICHERIA_VISIBLE_STATUSES,
  hashPassword,
  verifyPassword,
  createSessionToken,
  sanitizeUser,
  canUserViewOrder,
  canUserTransitionOrder,
  canUsersDirectChat,
} = require('./auth');
const {
  sendNotificationEmail,
  getSmtpConfig,
  maskSmtpUser,
  sanitizeSettingsForClient,
} = require('./mailer');

const app = express();
const PORT = process.env.PORT || 3001;

app.set('trust proxy', 1);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

const ALLOWED_ORIGINS = new Set(
  [
    'https://implasverde-cliche-flow.onrender.com',
    'http://localhost:5173',
    'http://localhost:3001',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:3001',
    process.env.ALLOWED_ORIGIN,
  ].filter(Boolean)
);

app.use(
  compression({
    filter: (req, res) => {
      if (req.path === '/api/chat/stream') return false;
      return compression.filter(req, res);
    },
  })
);
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || ALLOWED_ORIGINS.has(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
  })
);
app.use(express.json({ limit: '50mb' }));

function createRateLimiter({ windowMs, max, keyGenerator }) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const cutoff = now - windowMs;
    if (hits.size > 5000) {
      for (const [k, timestamps] of hits.entries()) {
        const fresh = timestamps.filter((t) => t > cutoff);
        if (fresh.length === 0) hits.delete(k);
        else hits.set(k, fresh);
      }
    }
    const key = keyGenerator(req);
    const recent = (hits.get(key) || []).filter((t) => t > cutoff);
    if (recent.length >= max) {
      return res.status(429).json({
        error: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.',
      });
    }
    recent.push(now);
    hits.set(key, recent);
    next();
  };
}

const loginRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 12,
  keyGenerator: (req) => {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const email = String(req.body?.email || '').trim().toLowerCase();
    return `${ip}:${email}`;
  },
});

const registerRateLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 6,
  keyGenerator: (req) => req.ip || req.socket?.remoteAddress || 'unknown',
});

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

app.get('/api/uploads/:filename', (req, res) => {
  const safeName = path.basename(String(req.params.filename || ''));
  if (!safeName || safeName !== req.params.filename) {
    return res.status(400).json({ error: 'Nome de arquivo inválido.' });
  }
  const filePath = path.join(UPLOADS_DIR, safeName);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Arquivo de arte não encontrado.' });
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (safeName.toLowerCase().endsWith('.svg')) {
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; style-src 'unsafe-inline'; sandbox"
    );
  }
  if (req.query.download === '1') {
    const rawName = String(req.query.name || safeName)
      .replace(/[\\/:*?"<>|]+/g, '_')
      .trim();
    return res.download(filePath, rawName || safeName);
  }
  res.sendFile(filePath);
});

function authenticateToken(token) {
  const cleanToken = String(token || '').trim();
  if (!cleanToken) return { error: 'Autenticação obrigatória. Faça login para continuar.' };
  const db = readDb();
  const session = db.sessions.find((s) => s.token === cleanToken);
  if (!session) {
    return { error: 'Sessão inválida ou expirada.' };
  }
  if (session.expires_at && new Date(session.expires_at).getTime() < Date.now()) {
    db.sessions = db.sessions.filter((s) => s.token !== cleanToken);
    writeDb(db);
    return { error: 'Sessão expirada. Faça login novamente.' };
  }
  const user = db.users.find((u) => u.id === session.user_id);
  if (!user || !user.active || (user.approval_status && user.approval_status !== 'APROVADO')) {
    return { error: 'Usuário inativo ou não encontrado.' };
  }
  return { user: sanitizeUser(user), token: cleanToken };
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return res.status(401).json({ error: 'Autenticação obrigatória. Faça login para continuar.' });
  }
  const auth = authenticateToken(match[1]);
  if (auth.error) {
    return res.status(401).json({ error: auth.error });
  }
  req.user = auth.user;
  req.sessionToken = auth.token;
  next();
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'Acesso negado: seu perfil não possui permissão para esta operação.',
      });
    }
    next();
  };
}

function getFrontendBaseUrl(req) {
  const origin = req.headers.origin;
  if (origin) return origin;
  const distPath = path.join(__dirname, '..', 'client', 'dist');
  if (fs.existsSync(distPath) && process.env.NODE_ENV === 'production') {
    return `${req.protocol}://${req.get('host')}`;
  }
  return 'http://localhost:5173';
}

function renderBagSvg({ title, subtitle, bagColor, inkColor, accentColor, tag }) {
  const safeTitle = String(title || 'IMPLASVERDE').replace(/[<>&"]/g, '');
  const safeSub = String(subtitle || 'Embalagens Sustentáveis').replace(/[<>&"]/g, '');
  const safeTag = String(tag || 'LAYOUT APROVADO').replace(/[<>&"]/g, '');
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 480" width="420" height="480">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f8fafc"/>
      <stop offset="100%" stop-color="#e2e8f0"/>
    </linearGradient>
    <filter id="shadow" x="-10%" y="-10%" width="120%" height="120%">
      <feDropShadow dx="0" dy="8" stdDeviation="10" flood-color="#0f172a" flood-opacity="0.12"/>
    </filter>
  </defs>
  <rect width="420" height="480" fill="url(#bg)"/>
  <g filter="url(#shadow)">
    <!-- Bag body with camiseta handles -->
    <path d="M95,70 L145,70 L145,140 C145,175 275,175 275,140 L275,70 L325,70 L345,145 L345,420 C345,432 335,442 323,442 L97,442 C85,442 75,432 75,420 L75,145 Z"
          fill="${bagColor}" stroke="#cbd5e1" stroke-width="2"/>
  </g>
  <!-- Print area guide -->
  <rect x="105" y="195" width="210" height="190" rx="8" fill="none" stroke="${inkColor}" stroke-opacity="0.2" stroke-dasharray="5 5"/>
  <!-- Brand emblem -->
  <circle cx="210" cy="245" r="34" fill="${inkColor}" fill-opacity="0.12" stroke="${inkColor}" stroke-width="2.5"/>
  <path d="M196,247 Q210,222 224,247 Q210,262 196,247 Z" fill="${accentColor}"/>
  <text x="210" y="308" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="800" fill="${inkColor}">${safeTitle}</text>
  <text x="210" y="330" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="600" fill="${inkColor}" fill-opacity="0.8">${safeSub}</text>
  <rect x="145" y="348" width="130" height="22" rx="11" fill="${inkColor}"/>
  <text x="210" y="363" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10" font-weight="700" fill="#ffffff">${safeTag}</text>
  <text x="210" y="466" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10" fill="#64748b">Simulação de Impressão — Implasverde</text>
</svg>`;
}

app.get('/api/assets/:name', (req, res) => {
  const { name } = req.params;
  const presets = {
    'sample-art-1.svg': {
      title: 'VERDE VALE',
      subtitle: 'Supermercado & Hortifruti',
      bagColor: '#ffffff',
      inkColor: '#15803d',
      accentColor: '#22c55e',
      tag: '40x50cm • 2 CORES',
    },
    'sample-art-2.svg': {
      title: 'PÃO DOURADO',
      subtitle: 'Padaria Artesanal • Desde 1998',
      bagColor: '#fef3c7',
      inkColor: '#78350f',
      accentColor: '#d97706',
      tag: '30x40cm • 1 COR',
    },
    'sample-art-3.svg': {
      title: 'VIDA PLENA',
      subtitle: 'Farmácia & Manipulação',
      bagColor: '#f8fafc',
      inkColor: '#1d4ed8',
      accentColor: '#10b981',
      tag: '25x35cm • 2 CORES',
    },
  };

  const preset = presets[name] || {
    title: req.query.title || 'SUA MARCA AQUI',
    subtitle: req.query.subtitle || 'Sacola Personalizada Implasverde',
    bagColor: '#ffffff',
    inkColor: '#047857',
    accentColor: '#10b981',
    tag: req.query.tag || 'PREVIEW DE ARTE',
  };

  res.setHeader('Content-Type', 'image/svg+xml');
  res.send(renderBagSvg(preset));
});

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'implasverde-cliche-flow',
    version: '7.0.0',
    db: getStorageInfo().db,
    storage: getStorageInfo(),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/settings/public', (req, res) => {
  const db = readDb();
  const s = db.settings || {};
  res.json({
    site_name: s.site_name || 'Implasverde | Fluxo de Artes',
    announcement_banner: s.announcement_banner || '',
    allow_client_registration: s.allow_client_registration !== false,
  });
});

// ==================== AUTENTICAÇÃO (/api/auth) ====================

app.post('/api/auth/login', loginRateLimiter, (req, res) => {
  const { email, password } = req.body || {};
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!normalizedEmail || !password) {
    return res.status(400).json({ error: 'Informe e-mail e senha.' });
  }

  const db = readDb();
  const user = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'E-mail ou senha inválidos.' });
  }
  if (user.approval_status === 'PENDENTE') {
    return res.status(403).json({ error: 'Sua conta está aguardando aprovação do administrador.' });
  }
  if (user.approval_status === 'REJEITADO' || !user.active) {
    return res.status(403).json({ error: 'Acesso não autorizado ou recusado.' });
  }

  const token = createSessionToken();
  const now = new Date();
  const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  db.sessions.push({
    token,
    user_id: user.id,
    created_at: now.toISOString(),
    expires_at: expires.toISOString(),
  });
  writeDb(db);

  res.json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/logout', requireAuth, (req, res) => {
  const db = readDb();
  db.sessions = db.sessions.filter((s) => s.token !== req.sessionToken);
  writeDb(db);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

app.patch('/api/auth/preferences', requireAuth, (req, res) => {
  const { theme_preference } = req.body || {};
  if (theme_preference !== 'light' && theme_preference !== 'dark') {
    return res.status(400).json({ error: 'theme_preference deve ser "light" ou "dark".' });
  }
  const db = readDb();
  const user = db.users.find((u) => u.id === req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'Usuário não encontrado.' });
  }
  user.theme_preference = theme_preference;
  writeDb(db);
  res.json({ ok: true, user: sanitizeUser(user) });
});

const ALLOWED_AVATAR_MIMES = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
};

function removeOldAvatarFile(avatarUrl) {
  if (!avatarUrl || typeof avatarUrl !== 'string' || !avatarUrl.startsWith('/api/uploads/')) {
    return;
  }
  const oldFilename = path.basename(avatarUrl);
  if (!oldFilename.startsWith('avatar-')) return;
  const oldPath = path.join(UPLOADS_DIR, oldFilename);
  try {
    if (fs.existsSync(oldPath)) {
      fs.unlinkSync(oldPath);
    }
  } catch {
    // ignore cleanup error
  }
}

app.post('/api/auth/avatar', requireAuth, (req, res) => {
  const { mimeType, dataBase64 } = req.body || {};
  const normalizedMime = String(mimeType || '').trim().toLowerCase();
  const ext = ALLOWED_AVATAR_MIMES[normalizedMime];
  if (!ext) {
    return res.status(400).json({
      error: 'Formato não suportado. Envie uma imagem PNG, JPG ou WebP.',
    });
  }

  const rawBase64 = String(dataBase64 || '').trim();
  if (!rawBase64) {
    return res.status(400).json({ error: 'Imagem vazia ou inválida.' });
  }
  const cleanBase64 = rawBase64.replace(/^data:[^;]+;base64,/, '');
  const buffer = Buffer.from(cleanBase64, 'base64');
  if (!buffer.length) {
    return res.status(400).json({ error: 'Não foi possível decodificar a imagem enviada.' });
  }
  if (buffer.length > 2 * 1024 * 1024) {
    return res.status(400).json({ error: 'A foto de perfil deve ter no máximo 2 MB.' });
  }

  const db = readDb();
  const user = db.users.find((u) => u.id === req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'Usuário não encontrado.' });
  }

  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }

  removeOldAvatarFile(user.avatar_url);

  const safeUserId = String(user.id).replace(/[^a-zA-Z0-9_-]/g, '');
  const savedFilename = `avatar-${safeUserId}-${Date.now()}.${ext}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, savedFilename), buffer);

  user.avatar_url = `/api/uploads/${savedFilename}`;
  writeDb(db);

  res.json({ ok: true, user: sanitizeUser(user) });
});

app.delete('/api/auth/avatar', requireAuth, (req, res) => {
  const db = readDb();
  const user = db.users.find((u) => u.id === req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'Usuário não encontrado.' });
  }
  removeOldAvatarFile(user.avatar_url);
  user.avatar_url = null;
  writeDb(db);
  res.json({ ok: true, user: sanitizeUser(user) });
});

const PUBLIC_REQUEST_ROLES = [
  ROLES.COMERCIAL,
  ROLES.DESIGN,
  ROLES.CLIENTE,
  ROLES.CLICHERIA,
  ROLES.GESTOR,
];

app.post('/api/auth/register', registerRateLimiter, async (req, res) => {
  const { name, email, password, company_name, requested_role, role } = req.body || {};
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!String(name || '').trim() || !normalizedEmail || !password) {
    return res.status(400).json({ error: 'Informe nome, e-mail e senha.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return res.status(400).json({ error: 'Informe um e-mail válido.' });
  }
  if (String(password).length < 4) {
    return res.status(400).json({ error: 'A senha deve ter pelo menos 4 caracteres.' });
  }

  const chosenRole = requested_role || role || ROLES.CLIENTE;
  if (!PUBLIC_REQUEST_ROLES.includes(chosenRole)) {
    return res.status(400).json({ error: 'Perfil solicitado inválido para auto-cadastro.' });
  }

  const db = readDb();
  if (db.settings && db.settings.allow_client_registration === false) {
    return res.status(403).json({ error: 'As solicitações de acesso estão desativadas pelo administrador.' });
  }
  if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    return res.status(409).json({ error: 'Já existe uma conta ou solicitação com este e-mail.' });
  }

  const now = new Date();
  const newUser = {
    id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: String(name).trim(),
    email: normalizedEmail,
    password_hash: hashPassword(password),
    role: chosenRole,
    requested_role: chosenRole,
    company_name: String(company_name || name).trim(),
    approval_status: 'PENDENTE',
    active: false,
    created_at: now.toISOString(),
  };

  db.users.push(newUser);

  const emailLog = await sendNotificationEmail({
    to: 'fabricioguilherme445@gmail.com',
    toName: 'Fabricio Olinto',
    subject: `[Implasverde] Nova solicitação de acesso: ${newUser.name} (${chosenRole})`,
    text: `Olá Fabricio,\n\nUma nova solicitação de acesso foi enviada na plataforma:\n\nNome: ${newUser.name}\nEmpresa / Setor: ${newUser.company_name}\nE-mail: ${newUser.email}\nPerfil Solicitado: ${chosenRole}\n\nAcesse o Painel Dev -> Usuários & Senhas para aprovar ou rejeitar esta solicitação.`,
    triggeredBy: newUser.id,
    fromName: db.settings?.smtp_from_name,
  });
  db.email_logs = db.email_logs || [];
  db.email_logs.push(emailLog);
  writeDb(db);

  res.status(201).json({
    ok: true,
    message: 'Solicitação enviada! Aguardando aprovação do administrador.',
    user: sanitizeUser(newUser),
  });
});

// ==================== GESTÃO DE USUÁRIOS (/api/users — GESTOR & DEV) ====================

app.get('/api/users', requireAuth, requireRole(ROLES.GESTOR, ROLES.DEV), (req, res) => {
  const db = readDb();
  res.json({ users: db.users.map((u) => sanitizeUser(u)) });
});

app.post('/api/users', requireAuth, requireRole(ROLES.GESTOR, ROLES.DEV), (req, res) => {
  const { name, email, password, role, company_name } = req.body || {};
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!String(name || '').trim() || !normalizedEmail || !password || !role) {
    return res.status(400).json({ error: 'Campos obrigatórios: name, email, password, role.' });
  }
  if (!ALL_ROLES.includes(role)) {
    return res.status(400).json({ error: `Papel inválido: ${role}` });
  }
  if (role === ROLES.DEV && req.user.role !== ROLES.DEV) {
    return res.status(403).json({ error: 'Apenas usuários DEV podem criar contas DEV.' });
  }
  const db = readDb();
  if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    return res.status(409).json({ error: 'Já existe um usuário com este e-mail.' });
  }

  const newUser = {
    id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: String(name).trim(),
    email: normalizedEmail,
    password_hash: hashPassword(password),
    role,
    company_name: String(company_name || 'Implasverde').trim(),
    approval_status: 'APROVADO',
    active: true,
    created_at: new Date().toISOString(),
  };

  db.users.push(newUser);
  writeDb(db);
  res.status(201).json({
    user: sanitizeUser(newUser),
  });
});

app.patch('/api/users/:id', requireAuth, requireRole(ROLES.GESTOR, ROLES.DEV), (req, res) => {
  const db = readDb();
  const idx = db.users.findIndex((u) => u.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Usuário não encontrado.' });
  }

  const { name, email, role, company_name, active } = req.body || {};
  if (email !== undefined) {
    if (req.user.role !== ROLES.DEV) {
      return res.status(403).json({ error: 'Apenas usuários DEV podem alterar o e-mail de usuários.' });
    }
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({ error: 'Informe um e-mail válido.' });
    }
    const duplicate = db.users.find(
      (u) => u.id !== db.users[idx].id && u.email.toLowerCase() === normalizedEmail
    );
    if (duplicate) {
      return res.status(409).json({ error: 'Já existe outro usuário com este e-mail.' });
    }
    db.users[idx].email = normalizedEmail;
  }
  if (role !== undefined) {
    if (!ALL_ROLES.includes(role)) {
      return res.status(400).json({ error: `Papel inválido: ${role}` });
    }
    if ((role === ROLES.DEV || db.users[idx].role === ROLES.DEV) && req.user.role !== ROLES.DEV) {
      return res.status(403).json({ error: 'Apenas usuários DEV podem alterar contas DEV.' });
    }
    db.users[idx].role = role;
  }
  if (name !== undefined && String(name).trim()) {
    db.users[idx].name = String(name).trim();
  }
  if (company_name !== undefined) {
    db.users[idx].company_name = String(company_name).trim();
  }
  if (typeof active === 'boolean') {
    db.users[idx].active = active;
    if (!active) {
      db.sessions = db.sessions.filter((s) => s.user_id !== db.users[idx].id);
    }
  }

  writeDb(db);
  res.json({
    user: sanitizeUser(db.users[idx]),
  });
});

app.patch('/api/users/:id/approval', requireAuth, requireRole(ROLES.GESTOR, ROLES.DEV), async (req, res) => {
  const { decision, role } = req.body || {};
  if (decision !== 'APROVADO' && decision !== 'REJEITADO') {
    return res.status(400).json({ error: 'Decisão inválida. Use APROVADO ou REJEITADO.' });
  }

  const db = readDb();
  const idx = db.users.findIndex((u) => u.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Usuário não encontrado.' });
  }

  const targetUser = db.users[idx];
  if (targetUser.role === ROLES.DEV && req.user.role !== ROLES.DEV) {
    return res.status(403).json({ error: 'Apenas usuários DEV podem alterar contas DEV.' });
  }

  if (role !== undefined) {
    if (!ALL_ROLES.includes(role)) {
      return res.status(400).json({ error: `Papel inválido: ${role}` });
    }
    if (role === ROLES.DEV && req.user.role !== ROLES.DEV) {
      return res.status(403).json({ error: 'Apenas usuários DEV podem atribuir papel DEV.' });
    }
    targetUser.role = role;
  }

  targetUser.approval_status = decision;
  if (decision === 'APROVADO') {
    targetUser.active = true;
    targetUser.approved_by = req.user.id;
    targetUser.approved_at = new Date().toISOString();
    if (targetUser.role === ROLES.CLIENTE) {
      for (const ord of db.orders) {
        if (!ord.client_user_id && ord.client_email && ord.client_email.toLowerCase() === targetUser.email.toLowerCase()) {
          ord.client_user_id = targetUser.id;
        }
      }
    }
  } else {
    targetUser.active = false;
    targetUser.rejected_by = req.user.id;
    targetUser.rejected_at = new Date().toISOString();
    db.sessions = (db.sessions || []).filter((s) => s.user_id !== targetUser.id);
  }

  const emailSubject =
    decision === 'APROVADO'
      ? '[Implasverde] Seu acesso ao Fluxo de Artes foi aprovado!'
      : '[Implasverde] Atualização sobre sua solicitação de acesso';
  const emailText =
    decision === 'APROVADO'
      ? `Olá ${targetUser.name},\n\nSua solicitação de acesso ao Implasverde | Fluxo de Artes foi APROVADA!\n\nPerfil atribuído: ${targetUser.role}\nE-mail de acesso: ${targetUser.email}\n\nVocê já pode fazer login na plataforma.`
      : `Olá ${targetUser.name},\n\nSua solicitação de acesso ao Implasverde | Fluxo de Artes não foi autorizada neste momento.\nCaso tenha dúvidas, entre em contato com a equipe Implasverde.`;

  const emailLog = await sendNotificationEmail({
    to: targetUser.email,
    toName: targetUser.name,
    subject: emailSubject,
    text: emailText,
    triggeredBy: req.user.id,
    fromName: db.settings?.smtp_from_name,
  });
  db.email_logs = db.email_logs || [];
  db.email_logs.push(emailLog);

  writeDb(db);
  res.json({ user: sanitizeUser(targetUser), emailLog });
});

app.patch('/api/users/:id/password', requireAuth, requireRole(ROLES.DEV), (req, res) => {
  const { password } = req.body || {};
  if (!password || String(password).length < 4) {
    return res.status(400).json({ error: 'A nova senha deve ter pelo menos 4 caracteres.' });
  }
  const db = readDb();
  const idx = db.users.findIndex((u) => u.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Usuário não encontrado.' });
  }
  db.users[idx].password_hash = hashPassword(password);
  writeDb(db);
  res.json({ ok: true, user: sanitizeUser(db.users[idx]) });
});

app.delete('/api/users/:id', requireAuth, requireRole(ROLES.DEV), (req, res) => {
  if (req.params.id === req.user.id) {
    return res.status(400).json({ error: 'Você não pode excluir sua própria conta.' });
  }
  const db = readDb();
  const idx = db.users.findIndex((u) => u.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Usuário não encontrado.' });
  }
  db.users.splice(idx, 1);
  db.sessions = db.sessions.filter((s) => s.user_id !== req.params.id);
  writeDb(db);
  res.json({ ok: true, deletedId: req.params.id });
});

// ==================== PAINEL DEV (/api/dev — Exclusivo DEV) ====================

app.get('/api/dev/overview', requireAuth, requireRole(ROLES.DEV), (req, res) => {
  const db = readDb();
  const nowMs = Date.now();
  const activeSessions = (db.sessions || []).filter(
    (s) => !s.expires_at || new Date(s.expires_at).getTime() > nowMs
  );
  const smtpCfg = getSmtpConfig(db.settings);
  res.json({
    counts: {
      orders: (db.orders || []).length,
      users: (db.users || []).length,
      active_users: (db.users || []).filter((u) => u.active).length,
      pending_users: (db.users || []).filter((u) => u.approval_status === 'PENDENTE').length,
      active_sessions: activeSessions.length,
      chat_messages: (db.chat_messages || []).length,
      email_logs: (db.email_logs || []).length,
      events: (db.events || []).length,
      clicherias: (db.clicherias || []).length,
    },
    uptime_seconds: Math.floor(process.uptime()),
    node_version: process.version,
    smtp_configured: Boolean(smtpCfg),
    smtp_host: smtpCfg ? smtpCfg.host : process.env.SMTP_HOST || null,
    smtp_from: smtpCfg ? smtpCfg.from : process.env.SMTP_FROM || process.env.SMTP_USER || null,
    version: '7.0.0',
  });
});

app.get('/api/dev/settings', requireAuth, requireRole(ROLES.DEV), (req, res) => {
  const db = readDb();
  const smtpCfg = getSmtpConfig(db.settings);
  res.json({
    settings: sanitizeSettingsForClient(db.settings),
    smtp_configured: Boolean(smtpCfg),
    smtp_host: smtpCfg ? smtpCfg.host : (db.settings?.smtp?.host || process.env.SMTP_HOST || null),
    storage: getStorageInfo(),
  });
});

app.patch('/api/dev/settings', requireAuth, requireRole(ROLES.DEV), (req, res) => {
  const db = readDb();
  const current = db.settings || {
    site_name: 'Implasverde | Fluxo de Artes',
    announcement_banner: '',
    allow_client_registration: true,
    smtp_from_name: 'Implasverde | Fluxo de Artes',
    smtp: {
      host: '',
      port: 587,
      secure: false,
      user: '',
      pass: '',
      from_name: 'Implasverde | Fluxo de Artes',
      from_email: '',
    },
  };
  const { site_name, announcement_banner, allow_client_registration, smtp_from_name, smtp, cliche_code_last_seq } = req.body || {};

  if (site_name !== undefined && String(site_name).trim()) {
    current.site_name = String(site_name).trim();
  }
  if (announcement_banner !== undefined) {
    current.announcement_banner = String(announcement_banner).trim();
  }
  if (typeof allow_client_registration === 'boolean') {
    current.allow_client_registration = allow_client_registration;
  }
  if (smtp_from_name !== undefined && String(smtp_from_name).trim()) {
    current.smtp_from_name = String(smtp_from_name).trim();
  }
  if (cliche_code_last_seq !== undefined) {
    const parsedSeq = Number(cliche_code_last_seq);
    if (Number.isFinite(parsedSeq) && parsedSeq >= 0) {
      current.cliche_code_last_seq = Math.floor(parsedSeq);
    }
  }

  if (smtp && typeof smtp === 'object') {
    const prevSmtp = current.smtp || {
      host: '',
      port: 587,
      secure: false,
      user: '',
      pass: '',
      from_name: current.smtp_from_name || 'Implasverde | Fluxo de Artes',
      from_email: '',
    };
    const nextSmtp = { ...prevSmtp };
    if (smtp.host !== undefined) nextSmtp.host = String(smtp.host || '').trim();
    if (smtp.port !== undefined) {
      const parsedPort = Number(smtp.port);
      if (Number.isFinite(parsedPort) && parsedPort > 0) {
        nextSmtp.port = parsedPort;
      }
    }
    if (typeof smtp.secure === 'boolean') nextSmtp.secure = smtp.secure;
    if (smtp.user !== undefined) {
      const incomingUser = String(smtp.user || '').trim();
      const maskedExisting = maskSmtpUser(prevSmtp.user || process.env.SMTP_USER || '');
      if (incomingUser === '') {
        nextSmtp.user = '';
      } else if (incomingUser !== maskedExisting) {
        nextSmtp.user = incomingUser;
      }
    }
    if (smtp.pass !== undefined && String(smtp.pass) !== '') {
      nextSmtp.pass = String(smtp.pass);
    } else if (smtp.clear_password === true) {
      nextSmtp.pass = '';
    }
    if (smtp.from_name !== undefined) {
      nextSmtp.from_name = String(smtp.from_name || '').trim() || current.smtp_from_name || 'Implasverde | Fluxo de Artes';
      current.smtp_from_name = nextSmtp.from_name;
    }
    if (smtp.from_email !== undefined) {
      nextSmtp.from_email = String(smtp.from_email || '').trim();
    }
    if (smtp.https_provider !== undefined) {
      nextSmtp.https_provider = String(smtp.https_provider || '').trim().toLowerCase();
    }
    if (smtp.https_webhook_url !== undefined) {
      nextSmtp.https_webhook_url = String(smtp.https_webhook_url || '').trim();
    }
    if (smtp.https_api_key !== undefined && String(smtp.https_api_key).trim() !== '') {
      nextSmtp.https_api_key = String(smtp.https_api_key).trim();
    } else if (smtp.clear_https_api_key === true) {
      nextSmtp.https_api_key = '';
    }
    if (smtp.https_secret !== undefined && String(smtp.https_secret).trim() !== '') {
      nextSmtp.https_secret = String(smtp.https_secret).trim();
    } else if (smtp.clear_https_secret === true) {
      nextSmtp.https_secret = '';
    }
    current.smtp = nextSmtp;
  }

  db.settings = current;
  writeDb(db);
  const smtpCfg = getSmtpConfig(db.settings);
  res.json({
    settings: sanitizeSettingsForClient(db.settings),
    smtp_configured: Boolean(smtpCfg),
    smtp_host: smtpCfg ? smtpCfg.host : (db.settings?.smtp?.host || process.env.SMTP_HOST || null),
    storage: getStorageInfo(),
  });
});

app.post('/api/dev/sync-cliche-codes', requireAuth, requireRole(ROLES.DEV, ROLES.GESTOR), (req, res) => {
  const { csvText, lastCode, lastSeq } = req.body || {};
  const db = readDb();
  let maxSeq = Number(db.settings?.cliche_code_last_seq || 451);
  let foundCodes = 0;

  if (lastSeq !== undefined && Number.isFinite(Number(lastSeq)) && Number(lastSeq) >= 0) {
    maxSeq = Math.max(maxSeq, Math.floor(Number(lastSeq)));
    foundCodes += 1;
  }

  const combinedText = `${String(lastCode || '')}\n${String(csvText || '')}`;
  const matches = combinedText.matchAll(/IMP0001-(\d+)/gi);
  for (const m of matches) {
    const n = parseInt(m[1], 10);
    if (Number.isFinite(n)) {
      foundCodes += 1;
      if (n > maxSeq) maxSeq = n;
    }
  }

  if (foundCodes === 0 && lastCode && /^\d+$/.test(String(lastCode).trim())) {
    const n = parseInt(String(lastCode).trim(), 10);
    if (Number.isFinite(n)) {
      foundCodes = 1;
      if (n > maxSeq) maxSeq = n;
    }
  }

  if (foundCodes === 0) {
    return res.status(400).json({
      error: 'Nenhum código IMP0001-XXX válido encontrado na planilha ou no campo informado.',
    });
  }

  if (!db.settings) db.settings = {};
  db.settings.cliche_code_last_seq = maxSeq;
  writeDb(db);

  const nextCode = generateNextClicheCode(db.orders, maxSeq);
  res.json({
    ok: true,
    last_seq: maxSeq,
    next_code: nextCode,
    found_codes: foundCodes,
  });
});

app.post('/api/dev/test-email', requireAuth, requireRole(ROLES.DEV), async (req, res) => {
  const db = readDb();
  const smtpCfg = getSmtpConfig(db.settings);
  if (!smtpCfg) {
    return res.status(400).json({
      ok: false,
      error: 'SMTP não configurado. Preencha Host, Usuário e Senha SMTP nas configurações antes de testar.',
    });
  }

  const recipient = String((req.body && req.body.to) || req.user.email || '').trim();
  if (!recipient) {
    return res.status(400).json({ ok: false, error: 'Informe um e-mail destinatário para o teste.' });
  }

  const logEntry = await sendNotificationEmail({
    to: recipient,
    toName: req.user.name,
    subject: `[Teste SMTP] ${db.settings?.site_name || 'Implasverde | Fluxo de Artes'}`,
    text: `Olá ${req.user.name},\n\nEste é um e-mail de teste enviado pelo Painel Dev do ${db.settings?.site_name || 'Implasverde | Fluxo de Artes'}.\nServidor SMTP: ${smtpCfg.host}:${smtpCfg.port} (TLS/SSL: ${smtpCfg.secure ? 'Sim' : 'Não'}).\nData/Hora: ${new Date().toLocaleString('pt-BR')}`,
    triggeredBy: req.user.id,
    settingsOverride: db.settings,
  });

  db.email_logs.push(logEntry);
  writeDb(db);

  if (logEntry.status === 'enviado_smtp') {
    return res.json({
      ok: true,
      message: `E-mail de teste enviado com sucesso para ${recipient} via ${smtpCfg.host}:${smtpCfg.port}.`,
      logEntry,
    });
  }

  return res.status(500).json({
    ok: false,
    error: logEntry.error || 'Falha desconhecida ao enviar e-mail via SMTP.',
    logEntry,
  });
});

app.get('/api/dev/backup', requireAuth, requireRole(ROLES.DEV), (req, res) => {
  const db = readDb();
  const dateStamp = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="implasverde-backup-${dateStamp}.json"`);
  res.send(JSON.stringify(db, null, 2));
});

app.post('/api/dev/sessions/revoke-all', requireAuth, requireRole(ROLES.DEV), (req, res) => {
  const db = readDb();
  const before = (db.sessions || []).length;
  db.sessions = (db.sessions || []).filter((s) => s.token === req.sessionToken);
  const revoked = Math.max(0, before - db.sessions.length);
  writeDb(db);
  res.json({ ok: true, revoked, remaining: db.sessions.length });
});

// ==================== CATÁLOGO DE CLICHERIAS (/api/clicherias) ====================

app.get(
  '/api/clicherias',
  requireAuth,
  requireRole(ROLES.DESIGN, ROLES.COMERCIAL, ROLES.DEV, ROLES.GESTOR),
  (req, res) => {
    const db = readDb();
    res.json({ clicherias: db.clicherias || [] });
  }
);

app.post(
  '/api/clicherias',
  requireAuth,
  requireRole(ROLES.DESIGN, ROLES.COMERCIAL, ROLES.DEV, ROLES.GESTOR),
  (req, res) => {
    const { name, email, phone, notes } = req.body || {};
    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim();
    if (!cleanName || !cleanEmail) {
      return res.status(400).json({ error: 'Informe nome e e-mail da clicheria.' });
    }
    const db = readDb();
    db.clicherias = db.clicherias || [];
    const existing = db.clicherias.find(
      (c) => c.email.toLowerCase() === cleanEmail.toLowerCase() || c.name.toLowerCase() === cleanName.toLowerCase()
    );
    if (existing) {
      existing.name = cleanName;
      existing.email = cleanEmail;
      if (phone !== undefined) existing.phone = String(phone || '').trim();
      if (notes !== undefined) existing.notes = String(notes || '').trim();
      writeDb(db);
      return res.status(200).json({ clicheria: existing, updated: true });
    }
    const item = {
      id: generateToken('clc'),
      name: cleanName,
      email: cleanEmail,
      phone: String(phone || '').trim(),
      notes: String(notes || '').trim(),
      created_at: new Date().toISOString(),
    };
    db.clicherias.push(item);
    writeDb(db);
    res.status(201).json({ clicheria: item });
  }
);

app.delete(
  '/api/clicherias/:id',
  requireAuth,
  requireRole(ROLES.DESIGN, ROLES.COMERCIAL, ROLES.DEV, ROLES.GESTOR),
  (req, res) => {
    const db = readDb();
    const before = (db.clicherias || []).length;
    db.clicherias = (db.clicherias || []).filter((c) => c.id !== req.params.id);
    if (db.clicherias.length === before) {
      return res.status(404).json({ error: 'Clicheria não encontrada.' });
    }
    writeDb(db);
    res.json({ ok: true, deletedId: req.params.id });
  }
);

// ==================== CLIENTES (/api/clients — Cadastro Comercial) ====================

app.get('/api/clients', requireAuth, (req, res) => {
  const db = readDb();
  const list = [...(db.clients || [])].sort((a, b) =>
    String(a.client_code || '').localeCompare(String(b.client_code || ''), 'pt-BR')
  );
  res.json({ clients: list });
});

app.post(
  '/api/clients',
  requireAuth,
  requireRole(ROLES.COMERCIAL, ROLES.DESIGN, ROLES.GESTOR, ROLES.DEV),
  (req, res) => {
    const { client_code, name, store_name, email, phone } = req.body || {};
    const cleanName = String(name || '').trim();
    const cleanStore = String(store_name || '').trim();
    if (!cleanName || !cleanStore) {
      return res.status(400).json({ error: 'Informe o nome do cliente e a loja/estabelecimento.' });
    }
    const db = readDb();
    db.clients = db.clients || [];
    const resolvedCode = String(client_code || '').trim().toUpperCase() || generateNextClientCode(db.clients);
    if (db.clients.some((c) => String(c.client_code || '').toUpperCase() === resolvedCode)) {
      return res.status(409).json({ error: `Já existe um cliente cadastrado com o ID ${resolvedCode}.` });
    }
    const newClient = {
      id: generateToken('cli_reg'),
      client_code: resolvedCode,
      name: cleanName,
      store_name: cleanStore,
      email: String(email || '').trim().toLowerCase(),
      phone: String(phone || '').trim(),
      created_by: req.user.id,
      created_at: new Date().toISOString(),
    };
    db.clients.push(newClient);
    writeDb(db);
    res.status(201).json({ client: newClient });
  }
);

app.delete(
  '/api/clients/:id',
  requireAuth,
  requireRole(ROLES.COMERCIAL, ROLES.DESIGN, ROLES.GESTOR, ROLES.DEV),
  (req, res) => {
    const db = readDb();
    const before = (db.clients || []).length;
    db.clients = (db.clients || []).filter((c) => c.id !== req.params.id);
    if (db.clients.length === before) {
      return res.status(404).json({ error: 'Cliente não encontrado.' });
    }
    writeDb(db);
    res.json({ ok: true, deletedId: req.params.id });
  }
);

// ==================== PEDIDOS (/api/orders — Protegido por RBAC) ====================

app.get('/api/orders', requireAuth, (req, res) => {
  const db = readDb();
  const { status, search, role } = req.query;

  // Isolamento por papel: só enxerga o que seu papel permite
  const visibleOrders = db.orders
    .filter((o) => canUserViewOrder(req.user, o))
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());

  let filtered = [...visibleOrders];

  if (status && status !== 'ALL') {
    filtered = filtered.filter((o) => o.status === status);
  } else if (role && role !== 'ALL') {
    filtered = filtered.filter((o) => STATUS_META[o.status]?.ownerRole === role);
  } else if (req.query.includeCancelled !== 'true') {
    filtered = filtered.filter((o) => o.status !== STATUSES.CANCELADO);
  }

  if (search) {
    const q = String(search).toLowerCase().trim();
    filtered = filtered.filter(
      (o) =>
        o.code.toLowerCase().includes(q) ||
        (o.client_code || '').toLowerCase().includes(q) ||
        (o.cliche_code || '').toLowerCase().includes(q) ||
        o.client_name.toLowerCase().includes(q) ||
        (o.client_store || '').toLowerCase().includes(q) ||
        (o.client_company || '').toLowerCase().includes(q) ||
        (o.clicheria_name || '').toLowerCase().includes(q) ||
        o.bag_type.toLowerCase().includes(q)
    );
  }

  const counts = {
    total: visibleOrders.filter((o) => o.status !== STATUSES.CANCELADO).length,
    byStatus: {},
    byOwnerRole: {
      COMERCIAL: 0,
      DESIGN: 0,
      CLIENTE: 0,
      CLICHERIA: 0,
      CONCLUIDO: 0,
      CANCELADO: 0,
    },
  };

  for (const ord of visibleOrders) {
    counts.byStatus[ord.status] = (counts.byStatus[ord.status] || 0) + 1;
    const ownerRole = STATUS_META[ord.status]?.ownerRole;
    if (ownerRole && counts.byOwnerRole[ownerRole] !== undefined) {
      counts.byOwnerRole[ownerRole] += 1;
    }
  }

  res.json({
    orders: filtered,
    counts,
    statusMeta: STATUS_META,
  });
});

const ALLOWED_ORDER_ATTACHMENT_MIMES = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'application/pdf': 'pdf',
};

function saveOrderAttachments(orderId, attachmentsInput) {
  if (!Array.isArray(attachmentsInput) || attachmentsInput.length === 0) {
    return { attachments: [] };
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  const saved = [];
  for (let i = 0; i < attachmentsInput.length; i += 1) {
    const item = attachmentsInput[i];
    if (!item || typeof item !== 'object') continue;
    const normalizedMime = String(item.mimeType || '').trim().toLowerCase();
    const ext = ALLOWED_ORDER_ATTACHMENT_MIMES[normalizedMime];
    if (!ext) {
      return {
        error: `Formato de anexo não suportado (${item.filename || 'arquivo'}). Envie PNG, JPG, WebP, SVG ou PDF.`,
      };
    }
    const rawBase64 = String(item.dataBase64 || '').trim();
    const base64Clean = rawBase64.includes('base64,') ? rawBase64.split('base64,').pop() : rawBase64;
    if (!base64Clean) {
      return { error: `Arquivo anexo vazio (${item.filename || 'arquivo'}).` };
    }
    const buffer = Buffer.from(base64Clean, 'base64');
    if (buffer.length > 15 * 1024 * 1024) {
      return {
        error: `O anexo "${item.filename || 'arquivo'}" excede o limite de 15 MB.`,
      };
    }
    const attId = `att_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`;
    const savedFilename = `order_${orderId}_${Date.now()}_${i}.${ext}`;
    const targetPath = path.join(UPLOADS_DIR, savedFilename);
    fs.writeFileSync(targetPath, buffer);
    saved.push({
      id: attId,
      filename: path.basename(String(item.filename || savedFilename)),
      mimeType: normalizedMime,
      sizeBytes: buffer.length,
      url: `/api/uploads/${savedFilename}`,
      uploaded_at: new Date().toISOString(),
    });
  }
  return { attachments: saved };
}

app.post('/api/orders', requireAuth, requireRole(ROLES.COMERCIAL, ROLES.CLIENTE, ROLES.GESTOR, ROLES.DEV), (req, res) => {
  const body = req.body || {};
  const db = readDb();
  const isClientRequester = req.user.role === ROLES.CLIENTE;
  const linkedClient = body.client_record_id
    ? (db.clients || []).find((c) => c.id === body.client_record_id)
    : null;

  const resolvedClientName = isClientRequester
    ? String(body.client_name || req.user.name || req.user.company_name).trim()
    : String(body.client_name || linkedClient?.name || '').trim();

  if (!resolvedClientName) {
    return res.status(400).json({ error: 'Campo obrigatório ausente: client_name' });
  }
  const required = ['bag_type', 'dimensions', 'material', 'print_colors'];
  for (const field of required) {
    if (!String(body[field] || '').trim()) {
      return res.status(400).json({ error: `Campo obrigatório ausente: ${field}` });
    }
  }

  const now = new Date().toISOString();
  const id = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const attachmentResult = saveOrderAttachments(id, body.attachments);
  if (attachmentResult.error) {
    return res.status(400).json({ error: attachmentResult.error });
  }
  const code = '';
  const cliche_code = String(body.cliche_code || '').trim();
  const resolvedClientCode = String(
    body.client_code || linkedClient?.client_code || ''
  )
    .trim()
    .toUpperCase();
  const resolvedClientStore = String(
    body.client_store ||
      body.client_company ||
      linkedClient?.store_name ||
      (isClientRequester ? req.user.company_name : '') ||
      ''
  ).trim();
  const finalClientName = linkedClient?.name || resolvedClientName;

  const rawClientEmail = isClientRequester
    ? String(req.user.email || body.client_email || '').trim()
    : String(body.client_email || linkedClient?.email || '').trim();
  const clientEmail = rawClientEmail.toLowerCase();

  let matchedClientUserId = isClientRequester ? req.user.id : (body.client_user_id || null);
  if (!matchedClientUserId && clientEmail) {
    const clientUser = db.users.find(
      (u) => u.role === ROLES.CLIENTE && u.email.toLowerCase() === clientEmail
    );
    if (clientUser) {
      matchedClientUserId = clientUser.id;
    }
  }

  const newOrder = {
    id,
    code,
    cliche_code,
    client_record_id: linkedClient?.id || null,
    client_code: resolvedClientCode,
    client_name: finalClientName,
    client_store: resolvedClientStore,
    client_email: rawClientEmail,
    client_phone: String(body.client_phone || linkedClient?.phone || '').trim(),
    client_user_id: matchedClientUserId,
    created_by_user_id: req.user.id,
    commercial_owner: isClientRequester
      ? String(body.commercial_owner || 'Portal do Cliente').trim()
      : String(body.commercial_owner || req.user.name).trim(),
    bag_type: String(body.bag_type).trim(),
    dimensions: String(body.dimensions).trim(),
    extra_dimensions: Array.isArray(body.extra_dimensions)
      ? Array.from(
          new Set(
            body.extra_dimensions
              .map((d) => String(d || '').trim())
              .filter((d) => d && d !== String(body.dimensions).trim()),
          ),
        ).slice(0, 15)
      : [],
    material: String(body.material).trim(),
    material_color: String(body.material_color || '').trim(),
    print_colors: String(body.print_colors).trim(),
    print_sides: body.print_sides === 'FRENTE_VERSO' ? 'FRENTE_VERSO' : 'FRENTE',
    quantity: Number(body.quantity) || 100,
    desired_deadline: String(body.desired_deadline || '').trim(),
    assigned_designer_id: null,
    assigned_designer_name: '',
    notes: String(body.notes || '').trim(),
    attachments: attachmentResult.attachments,
    status: STATUSES.PEDIDO_RECEBIDO,
    art_version: 1,
    art_url: '',
    art_preview_url: '',
    art_metadata: null,
    art_history: [],
    art_annotations: [],
    art_notes: '',
    clicheria_name: '',
    clicheria_email: '',
    quote_value_brl: null,
    quote_lead_time_days: null,
    quote_notes: '',
    quote_attachment: null,
    delivery_tracking: '',
    client_token: generateToken('cli'),
    supplier_token: generateToken('sup'),
    created_at: now,
    updated_at: now,
  };

  const initialEvent = {
    id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    order_id: id,
    actor_role: req.user.role,
    actor_name: req.user.name,
    from_status: null,
    to_status: STATUSES.PEDIDO_RECEBIDO,
    comment: isClientRequester
      ? 'Pedido solicitado pelo Cliente via portal.'
      : 'Pedido cadastrado pelo Comercial.',
    created_at: now,
  };

  db.orders.push(newOrder);
  db.events.push(initialEvent);
  writeDb(db);

  res.status(201).json({ order: newOrder, event: initialEvent });
});

app.get('/api/orders/:id', requireAuth, (req, res) => {
  const db = readDb();
  const order = db.orders.find((o) => o.id === req.params.id || o.code === req.params.id);
  if (!order) {
    return res.status(404).json({ error: 'Pedido não encontrado.' });
  }
  if (!canUserViewOrder(req.user, order)) {
    return res.status(403).json({ error: 'Acesso negado a este pedido.' });
  }

  const events = db.events
    .filter((e) => e.order_id === order.id)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const baseUrl = getFrontendBaseUrl(req);
  const canSeeDrafts = [ROLES.COMERCIAL, ROLES.DESIGN, ROLES.GESTOR, ROLES.DEV].includes(req.user.role);
  const drafts = canSeeDrafts ? generateDrafts(order, baseUrl) : [];
  const validTransitions = (VALID_TRANSITIONS[order.status] || [])
    .filter((st) => canUserTransitionOrder(req.user, order, st))
    .map((st) => STATUS_META[st]);

  res.json({
    order,
    events,
    drafts,
    validTransitions,
    statusMeta: STATUS_META,
  });
});

app.delete('/api/orders/:id', requireAuth, (req, res) => {
  const db = readDb();
  const idx = db.orders.findIndex((o) => o.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Pedido não encontrado.' });
  }
  const order = db.orders[idx];
  const isInternal = [ROLES.COMERCIAL, ROLES.DESIGN, ROLES.GESTOR, ROLES.DEV].includes(req.user.role);
  const isClientOwnCancelled =
    req.user.role === ROLES.CLIENTE &&
    canUserViewOrder(req.user, order) &&
    order.status === STATUSES.CANCELADO;

  if (!isInternal && !isClientOwnCancelled) {
    return res.status(403).json({ error: 'Seu perfil não possui permissão para excluir este pedido.' });
  }

  db.orders.splice(idx, 1);
  db.events = (db.events || []).filter((e) => e.order_id !== order.id);
  db.chat_messages = (db.chat_messages || []).filter((m) => m.order_id !== order.id);
  writeDb(db);
  res.json({ ok: true, deletedId: order.id });
});

const ALLOWED_QUOTE_MIMES = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
};

function saveQuoteAttachment(orderId, attachmentInput) {
  if (!attachmentInput || typeof attachmentInput !== 'object') return null;
  const { filename, mimeType, dataBase64 } = attachmentInput;
  const normalizedMime = String(mimeType || '').trim().toLowerCase();
  const ext = ALLOWED_QUOTE_MIMES[normalizedMime];
  if (!ext) {
    return { error: 'Formato de orçamento não suportado. Envie PDF, PNG, JPG ou WebP.' };
  }
  const rawBase64 = String(dataBase64 || '').trim();
  const base64Clean = rawBase64.includes('base64,') ? rawBase64.split('base64,').pop() : rawBase64;
  if (!base64Clean) {
    return { error: 'Arquivo de orçamento vazio.' };
  }
  const buffer = Buffer.from(base64Clean, 'base64');
  if (buffer.length > 20 * 1024 * 1024) {
    return { error: 'O anexo de orçamento excede o limite de 20 MB.' };
  }
  const savedFilename = `quote_${orderId}_${Date.now()}.${ext}`;
  const targetPath = path.join(UPLOADS_DIR, savedFilename);
  fs.writeFileSync(targetPath, buffer);
  return {
    attachment: {
      filename: path.basename(String(filename || savedFilename)),
      url: `/api/uploads/${savedFilename}`,
      mime_type: normalizedMime,
      size_bytes: buffer.length,
      uploaded_at: new Date().toISOString(),
    },
  };
}

async function notifyOrderTransition(db, order, toStatus, triggeredBy, baseUrl, replyTo = null) {
  const fromName = (db.settings && db.settings.smtp && db.settings.smtp.from_name) || db.settings?.smtp_from_name || 'Implasverde | Fluxo de Artes';
  const actorUser = triggeredBy && Array.isArray(db.users) ? db.users.find((u) => u.id === triggeredBy) : null;
  const resolvedReplyTo = String(replyTo || actorUser?.email || '').trim() || undefined;
  const clientPortalUrl = `${baseUrl}/aprovacao/${order.client_token}`;
  const supplierPortalUrl = `${baseUrl}/fornecedor/${order.supplier_token}`;
  const orderCodeLabel = order.code || 'Aguardando código';
  let payload = null;

  if (toStatus === STATUSES.AGUARDANDO_APROVACAO_ARTE && order.client_email) {
    payload = {
      to: order.client_email,
      toName: order.client_name,
      subject: `[${orderCodeLabel}] Arte v${order.art_version} disponível para aprovação — ${order.client_name}`,
      text: `Olá ${order.client_name},\n\nA arte v${order.art_version} do seu pedido ${orderCodeLabel} (${order.bag_type}, ${order.dimensions}) está pronta para conferência e aprovação.\n\nAcesse o Portal do Cliente sem necessidade de login:\n${clientPortalUrl}\n\nImplasverde Embalagens`,
    };
  } else if (toStatus === STATUSES.AGUARDANDO_ORCAMENTO_CLICHERIA && order.clicheria_email) {
    payload = {
      to: order.clicheria_email,
      toName: order.clicheria_name,
      subject: `[${orderCodeLabel}] Solicitação de Orçamento de Clichê — ${order.client_name}`,
      text: `Olá ${order.clicheria_name || 'Parceiro'},\n\nSolicitamos orçamento para confecção de clichê:\nPedido: ${orderCodeLabel}${order.cliche_code ? ` (${order.cliche_code})` : ''}\nCliente: ${order.client_name}\nEspecificação: ${order.bag_type} • ${order.dimensions} • ${order.print_colors}\n\nEnvie valor e prazo diretamente pelo Portal da Clicheria:\n${supplierPortalUrl}\n\nImplasverde Embalagens`,
    };
  } else if (toStatus === STATUSES.AGUARDANDO_APROVACAO_ORCAMENTO && order.client_email) {
    const val = order.quote_value_brl != null ? `R$ ${Number(order.quote_value_brl).toFixed(2)}` : 'Sob consulta';
    const days = order.quote_lead_time_days != null ? `${order.quote_lead_time_days} dias úteis` : 'A confirmar';
    const attachments = [];
    let attachmentText = '';
    if (order.quote_attachment && order.quote_attachment.url) {
      attachmentText = `\nOrçamento anexado: ${baseUrl}${order.quote_attachment.url}`;
      const localName = path.basename(order.quote_attachment.url);
      const localPath = path.join(UPLOADS_DIR, localName);
      if (fs.existsSync(localPath)) {
        attachments.push({
          filename: order.quote_attachment.filename || localName,
          path: localPath,
        });
      }
    }
    payload = {
      to: order.client_email,
      toName: order.client_name,
      subject: `[${orderCodeLabel}] Orçamento do Clichê disponível para aprovação`,
      text: `Olá ${order.client_name},\n\nO orçamento do clichê do pedido ${orderCodeLabel} está disponível:\nValor: ${val}\nPrazo de confecção: ${days}${attachmentText}\n\nAprove diretamente pelo Portal do Cliente:\n${clientPortalUrl}\n\nImplasverde Embalagens`,
      attachments,
    };
  } else if (
    (toStatus === STATUSES.ORCAMENTO_APROVADO || toStatus === STATUSES.EM_PRODUCAO_CLICHE) &&
    order.clicheria_email
  ) {
    const sizeCodesText =
      Array.isArray(order.size_cliche_codes) && order.size_cliche_codes.length > 0
        ? `\nCódigos por tamanho:\n${order.size_cliche_codes.map((s) => `• ${s.size}: ${s.cliche_code}`).join('\n')}`
        : '';
    const nfText = order.request_advance_nf ? '\nNF Prévia: Solicitada' : '';
    const costText =
      order.cliche_cost_bearer === 'CLIENTE'
        ? `\nCusteio do Clichê: Pelo Cliente${order.payment_proof_attachment?.url ? ` (Comprovante: ${baseUrl}${order.payment_proof_attachment.url})` : ''}`
        : order.cliche_cost_bearer === 'FABRICA'
        ? '\nCusteio do Clichê: Pela Fábrica (Implasverde)'
        : '';
    const corelText =
      Array.isArray(order.corel_files) && order.corel_files.length > 0
        ? `\nArquivos Corel/Arte:\n${order.corel_files.map((f) => `• ${f.renamed_filename}: ${baseUrl}${f.download_url || f.url}`).join('\n')}`
        : '';
    payload = {
      to: order.clicheria_email,
      toName: order.clicheria_name,
      subject: `[${orderCodeLabel}] Ordem de Produção de Clichê Autorizada — ${order.client_name}`,
      text: `Olá ${order.clicheria_name || 'Parceiro'},\n\nO orçamento do pedido ${orderCodeLabel}${order.cliche_code ? ` (${order.cliche_code})` : ''} foi aprovado e a produção do clichê está autorizada.${sizeCodesText}${nfText}${costText}${corelText}\n\nAcompanhe e informe a entrega pelo Portal da Clicheria:\n${supplierPortalUrl}\n\nImplasverde Embalagens`,
    };
  } else if (toStatus === STATUSES.CLICHE_ENTREGUE && order.client_email) {
    payload = {
      to: order.client_email,
      toName: order.client_name,
      subject: `[${orderCodeLabel}] Clichê entregue e conferido — ${order.client_name}`,
      text: `Olá ${order.client_name},\n\nO clichê do pedido ${orderCodeLabel}${order.cliche_code ? ` (${order.cliche_code})` : ''} foi entregue e conferido pela equipe Implasverde.${order.delivery_tracking ? `\nRegistro: ${order.delivery_tracking}` : ''}\n\nImplasverde Embalagens`,
    };
  }

  if (!payload) return null;

  const logEntry = await sendNotificationEmail({
    ...payload,
    orderId: order.id,
    orderCode: order.code || orderCodeLabel,
    triggeredBy,
    fromName,
    replyTo: resolvedReplyTo,
    settingsOverride: db.settings,
  });
  db.email_logs.push(logEntry);
  writeDb(db);
  return logEntry;
}

app.post(
  '/api/orders/:id/quote-attachment',
  requireAuth,
  requireRole(ROLES.CLICHERIA, ROLES.DESIGN, ROLES.GESTOR, ROLES.DEV),
  (req, res) => {
    const db = readDb();
    const idx = db.orders.findIndex((o) => o.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Pedido não encontrado.' });
    }
    const order = db.orders[idx];
    if (!canUserViewOrder(req.user, order)) {
      return res.status(403).json({ error: 'Acesso negado a este pedido.' });
    }
    const saved = saveQuoteAttachment(order.id, req.body);
    if (!saved) {
      return res.status(400).json({ error: 'Arquivo de orçamento inválido.' });
    }
    if (saved.error) {
      return res.status(400).json({ error: saved.error });
    }
    order.quote_attachment = saved.attachment;
    order.updated_at = new Date().toISOString();
    writeDb(db);
    res.json({ order, quote_attachment: saved.attachment });
  }
);

app.patch('/api/orders/:id/transition', requireAuth, async (req, res) => {
  try {
  const db = readDb();
  const idx = db.orders.findIndex((o) => o.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Pedido não encontrado.' });
  }

  const order = db.orders[idx];
  const body = req.body || {};
  const toStatus = body.to_status;

  if (!canUserViewOrder(req.user, order) || !canUserTransitionOrder(req.user, order, toStatus)) {
    return res.status(403).json({
      error:
        toStatus === 'CANCELADO'
          ? `Seu perfil (${req.user.role}) não tem permissão para cancelar este pedido.`
          : `Perfil ${req.user.role} não tem permissão para mover este pedido para ${toStatus}.`,
    });
  }

  let savedAttachment = undefined;
  if (toStatus === STATUSES.ORCAMENTO_RECEBIDO && body.quote_attachment && body.quote_attachment.dataBase64) {
    const saved = saveQuoteAttachment(order.id, body.quote_attachment);
    if (saved && saved.error) {
      return res.status(400).json({ error: saved.error });
    }
    if (saved && saved.attachment) {
      savedAttachment = saved.attachment;
    }
  }

  // Deriva actor_role e actor_name sempre do usuário autenticado
  const result = validateAndApplyTransition(order, {
    ...body,
    quote_attachment: savedAttachment !== undefined ? savedAttachment : undefined,
    actor_id: req.user.id,
    actor_role: req.user.role,
    actor_name: req.user.name,
  });
  if (result.error) {
    return res.status(400).json({ error: result.error });
  }

  if (toStatus === STATUSES.EM_PRODUCAO_CLICHE) {
    if (!result.updatedOrder.code) {
      result.updatedOrder.code = generateNextCode(db.orders);
    }
    const allSizes = [
      result.updatedOrder.dimensions,
      ...(Array.isArray(result.updatedOrder.extra_dimensions) ? result.updatedOrder.extra_dimensions : []),
    ]
      .map((s) => String(s || '').trim())
      .filter(Boolean);

    if (!Array.isArray(result.updatedOrder.size_cliche_codes) || result.updatedOrder.size_cliche_codes.length === 0) {
      const sizeCodes = generateNextClicheCodesForOrder(
        db.orders,
        allSizes,
        db.settings?.cliche_code_last_seq || 451,
      );
      result.updatedOrder.size_cliche_codes = sizeCodes;
      result.updatedOrder.cliche_code = sizeCodes.map((s) => s.cliche_code).join(', ');
    } else if (!result.updatedOrder.cliche_code) {
      result.updatedOrder.cliche_code = result.updatedOrder.size_cliche_codes.map((s) => s.cliche_code).join(', ');
    }

    result.updatedOrder.request_advance_nf = Boolean(body.request_advance_nf);
    result.updatedOrder.cliche_cost_bearer =
      body.cliche_cost_bearer === 'CLIENTE'
        ? 'CLIENTE'
        : body.cliche_cost_bearer === 'FABRICA'
        ? 'FABRICA'
        : '';

    if (
      result.updatedOrder.cliche_cost_bearer === 'CLIENTE' &&
      body.payment_proof_attachment &&
      body.payment_proof_attachment.dataBase64
    ) {
      const savedProof = saveQuoteAttachment(order.id, body.payment_proof_attachment);
      if (savedProof && savedProof.error) {
        return res.status(400).json({ error: savedProof.error });
      }
      if (savedProof && savedProof.attachment) {
        result.updatedOrder.payment_proof_attachment = savedProof.attachment;
      }
    }

    if (Array.isArray(body.corel_files) && body.corel_files.length > 0) {
      const savedCorelFiles = [];
      const cleanClient = String(result.updatedOrder.client_name || 'Cliente')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 40) || 'Cliente';
      const orderCodePart = result.updatedOrder.code || result.updatedOrder.id;

      for (const cf of body.corel_files) {
        if (!cf || !cf.dataBase64) continue;
        const sizeLabel = String(cf.size || result.updatedOrder.dimensions || '').trim();
        const matchedSizeObj =
          (result.updatedOrder.size_cliche_codes || []).find((s) => s.size === sizeLabel) ||
          (result.updatedOrder.size_cliche_codes || [])[0];
        const clicheCodePart = matchedSizeObj?.cliche_code || result.updatedOrder.cliche_code || 'CLICHE';
        const cleanSizePart = sizeLabel
          .replace(/[^a-zA-Z0-9xX_-]+/g, '_')
          .replace(/^_+|_+$/g, '')
          .slice(0, 25);

        const matchB64 = String(cf.dataBase64).match(/^data:([^;]+);base64,(.+)$/);
        const rawB64 = matchB64 ? matchB64[2] : String(cf.dataBase64).replace(/^data:[^,]+,/, '');
        const buffer = Buffer.from(rawB64, 'base64');
        if (!buffer.length || buffer.length > 25 * 1024 * 1024) {
          return res.status(400).json({ error: `Arquivo Corel "${cf.filename || sizeLabel}" inválido ou acima de 25 MB.` });
        }

        const origExt = path.extname(String(cf.filename || 'arte.cdr')).toLowerCase() || '.cdr';
        const safeExt = /\.(cdr|pdf|ai|eps|zip|svg|png|jpg|jpeg)$/.test(origExt) ? origExt : '.cdr';
        const renamedFilename = `${cleanClient}_${orderCodePart}_${clicheCodePart}${cleanSizePart ? `_${cleanSizePart}` : ''}${safeExt}`;
        const storedFilename = `corel_${order.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}${safeExt}`;
        fs.writeFileSync(path.join(UPLOADS_DIR, storedFilename), buffer);

        savedCorelFiles.push({
          id: `crl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          size: sizeLabel,
          cliche_code: clicheCodePart,
          original_filename: String(cf.filename || `arte${safeExt}`),
          renamed_filename: renamedFilename,
          url: `/api/uploads/${storedFilename}`,
          download_url: `/api/uploads/${storedFilename}?download=1&name=${encodeURIComponent(renamedFilename)}`,
          sizeBytes: buffer.length,
        });
      }
      if (savedCorelFiles.length > 0) {
        result.updatedOrder.corel_files = savedCorelFiles;
      }
    }
  }

  db.orders[idx] = result.updatedOrder;
  db.events.push(result.event);
  writeDb(db);

  const baseUrl = getFrontendBaseUrl(req);
  try {
    await notifyOrderTransition(db, result.updatedOrder, toStatus, req.user.id, baseUrl, req.user.email);
  } catch (notifyErr) {
    console.error('[Transition] Falha ao notificar por e-mail (transição já aplicada):', notifyErr && notifyErr.message);
  }
  const canSeeDrafts = [ROLES.COMERCIAL, ROLES.DESIGN, ROLES.GESTOR, ROLES.DEV].includes(req.user.role);
  res.json({
    order: result.updatedOrder,
    event: result.event,
    drafts: canSeeDrafts ? generateDrafts(result.updatedOrder, baseUrl) : [],
  });
  } catch (err) {
    console.error('[Transition] Erro inesperado:', err);
    res.status(500).json({ error: 'Erro interno ao atualizar a etapa do pedido. Tente novamente.' });
  }
});

// ==================== UPLOAD DE ARTE & ANOTAÇÕES (v3.1) ====================

const ALLOWED_ART_MIMES = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
};

app.post(
  '/api/orders/:id/artwork',
  requireAuth,
  requireRole(ROLES.DESIGN, ROLES.GESTOR, ROLES.DEV),
  (req, res) => {
    const db = readDb();
    const idx = db.orders.findIndex((o) => o.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Pedido não encontrado.' });
    }

    const order = db.orders[idx];
    if (!canUserViewOrder(req.user, order)) {
      return res.status(403).json({ error: 'Acesso negado a este pedido.' });
    }

    const { filename, mimeType, dataBase64, notes } = req.body || {};
    const normalizedMime = String(mimeType || '').trim().toLowerCase();
    const ext = ALLOWED_ART_MIMES[normalizedMime];
    if (!ext) {
      return res.status(400).json({
        error: 'Formato não suportado. Envie PNG, JPG, WebP ou SVG.',
      });
    }

    const rawBase64 = String(dataBase64 || '').trim();
    if (!rawBase64) {
      return res.status(400).json({ error: 'Arquivo de arte vazio ou inválido.' });
    }
    const cleanBase64 = rawBase64.replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(cleanBase64, 'base64');
    if (!buffer.length) {
      return res.status(400).json({ error: 'Não foi possível decodificar o arquivo enviado.' });
    }
    if (buffer.length > 20 * 1024 * 1024) {
      return res.status(400).json({ error: 'Arquivo excede o limite máximo de 20 MB.' });
    }

    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }

    const nextVersion = (order.art_version || 0) + 1;
    const safeOrderCode = String(order.code || order.id).replace(/[^a-zA-Z0-9_-]/g, '');
    const savedFilename = `${safeOrderCode}-v${nextVersion}-${Date.now()}.${ext}`;
    const filePath = path.join(UPLOADS_DIR, savedFilename);
    fs.writeFileSync(filePath, buffer);

    const now = new Date().toISOString();
    const originalFilename = path.basename(String(filename || `arte-v${nextVersion}.${ext}`));
    const trimmedNotes = String(notes || '').trim();
    const publicUrl = `/api/uploads/${savedFilename}`;

    const artMetadata = {
      filename: originalFilename,
      savedFilename,
      mimeType: normalizedMime,
      sizeBytes: buffer.length,
      uploadedAt: now,
      uploadedBy: req.user.name,
    };

    const historyEntry = {
      version: nextVersion,
      url: publicUrl,
      filename: originalFilename,
      mimeType: normalizedMime,
      sizeBytes: buffer.length,
      notes: trimmedNotes,
      uploaded_by: req.user.name,
      uploaded_at: now,
    };

    order.art_version = nextVersion;
    order.art_preview_url = publicUrl;
    order.art_url = publicUrl;
    order.art_metadata = artMetadata;
    if (trimmedNotes) {
      order.art_notes = trimmedNotes;
    }
    if (!Array.isArray(order.art_history)) {
      order.art_history = [];
    }
    order.art_history.push(historyEntry);
    order.updated_at = now;

    const uploadEvent = {
      id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      order_id: order.id,
      actor_role: req.user.role,
      actor_name: req.user.name,
      from_status: order.status,
      to_status: order.status,
      comment: `Nova arte v${nextVersion} enviada (${originalFilename})${trimmedNotes ? `: ${trimmedNotes}` : '.'}`,
      created_at: now,
    };

    db.orders[idx] = order;
    db.events.push(uploadEvent);
    writeDb(db);

    res.status(201).json({
      order,
      event: uploadEvent,
      art_metadata: artMetadata,
      art_history: order.art_history,
    });
  }
);

app.post('/api/orders/:id/annotations', requireAuth, (req, res) => {
  const db = readDb();
  const idx = db.orders.findIndex((o) => o.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Pedido não encontrado.' });
  }

  const order = db.orders[idx];
  if (!canUserViewOrder(req.user, order)) {
    return res.status(403).json({ error: 'Acesso negado a este pedido.' });
  }

  const { xPercent, yPercent, comment, severity } = req.body || {};
  const x = Number(xPercent);
  const y = Number(yPercent);
  if (!Number.isFinite(x) || x < 0 || x > 100 || !Number.isFinite(y) || y < 0 || y > 100) {
    return res.status(400).json({ error: 'Coordenadas do marcador inválidas (0 a 100%).' });
  }

  const trimmedComment = String(comment || '').trim();
  if (!trimmedComment) {
    return res.status(400).json({ error: 'Informe um comentário para o ponto marcado.' });
  }

  const allowedSeverities = ['erro', 'ajuste', 'ok'];
  const normalizedSeverity = allowedSeverities.includes(severity) ? severity : 'erro';

  if (!Array.isArray(order.art_annotations)) {
    order.art_annotations = [];
  }

  const now = new Date().toISOString();
  const annotation = {
    id: `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    number: order.art_annotations.length + 1,
    xPercent: Math.round(x * 100) / 100,
    yPercent: Math.round(y * 100) / 100,
    comment: trimmedComment,
    severity: normalizedSeverity,
    art_version: order.art_version || 1,
    author_id: req.user.id,
    author_name: req.user.name,
    author_role: req.user.role,
    resolved: false,
    resolved_by: null,
    resolved_at: null,
    created_at: now,
  };

  order.art_annotations.push(annotation);
  order.updated_at = now;
  db.orders[idx] = order;
  writeDb(db);

  res.status(201).json({
    annotation,
    annotations: order.art_annotations,
  });
});

app.patch(
  '/api/orders/:id/annotations/:annId',
  requireAuth,
  requireRole(ROLES.DESIGN, ROLES.GESTOR, ROLES.DEV),
  (req, res) => {
    const db = readDb();
    const idx = db.orders.findIndex((o) => o.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Pedido não encontrado.' });
    }

    const order = db.orders[idx];
    if (!canUserViewOrder(req.user, order)) {
      return res.status(403).json({ error: 'Acesso negado a este pedido.' });
    }

    if (!Array.isArray(order.art_annotations)) {
      order.art_annotations = [];
    }

    const annIdx = order.art_annotations.findIndex((a) => a.id === req.params.annId);
    if (annIdx === -1) {
      return res.status(404).json({ error: 'Anotação não encontrada.' });
    }

    const now = new Date().toISOString();
    const nextResolved =
      req.body && req.body.resolved !== undefined ? Boolean(req.body.resolved) : true;

    order.art_annotations[annIdx] = {
      ...order.art_annotations[annIdx],
      resolved: nextResolved,
      resolved_by: nextResolved ? req.user.name : null,
      resolved_at: nextResolved ? now : null,
    };
    order.updated_at = now;
    db.orders[idx] = order;
    writeDb(db);

    res.json({
      annotation: order.art_annotations[annIdx],
      annotations: order.art_annotations,
    });
  }
);

// Portal Público do Cliente
app.get('/api/public/client/:token', (req, res) => {
  const db = readDb();
  const order = db.orders.find((o) => o.client_token === req.params.token);
  if (!order) {
    return res.status(404).json({ error: 'Link de aprovação inválido ou expirado.' });
  }

  const events = db.events
    .filter((e) => e.order_id === order.id)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  res.json({
    order: {
      id: order.id,
      code: order.code,
      client_code: order.client_code || '',
      cliche_code: order.cliche_code,
      client_name: order.client_name,
      client_store: order.client_store || order.client_company || '',
      bag_type: order.bag_type,
      dimensions: order.dimensions,
      extra_dimensions: order.extra_dimensions || [],
      material: order.material,
      material_color: order.material_color || '',
      print_colors: order.print_colors,
      print_sides: order.print_sides || 'FRENTE',
      quantity: order.quantity,
      desired_deadline: order.desired_deadline || '',
      status: order.status,
      art_version: order.art_version,
      art_url: order.art_url,
      art_preview_url: order.art_preview_url || '',
      art_metadata: order.art_metadata || null,
      art_history: order.art_history || [],
      art_annotations: order.art_annotations || [],
      art_notes: order.art_notes,
      quote_value_brl: order.quote_value_brl,
      quote_lead_time_days: order.quote_lead_time_days,
      quote_notes: order.quote_notes,
      quote_attachment: order.quote_attachment || null,
      updated_at: order.updated_at,
    },
    events,
    statusMeta: STATUS_META[order.status],
  });
});

app.post('/api/public/client/:token/respond', async (req, res) => {
  const db = readDb();
  const idx = db.orders.findIndex((o) => o.client_token === req.params.token);
  if (idx === -1) {
    return res.status(404).json({ error: 'Link de aprovação inválido.' });
  }

  const order = db.orders[idx];
  const { action, actor_name, comment } = req.body || {};

  let to_status = null;
  if (order.status === STATUSES.AGUARDANDO_APROVACAO_ARTE) {
    if (action === 'APPROVE') to_status = STATUSES.ARTE_APROVADA;
    if (action === 'REJECT') to_status = STATUSES.AJUSTE_ARTE_SOLICITADO;
  } else if (order.status === STATUSES.AGUARDANDO_APROVACAO_ORCAMENTO) {
    if (action === 'APPROVE') to_status = STATUSES.ORCAMENTO_APROVADO;
    if (action === 'REJECT') to_status = STATUSES.ORCAMENTO_RECUSADO;
  }

  if (!to_status) {
    return res.status(400).json({
      error: 'Este pedido não está aguardando resposta do cliente no momento.',
    });
  }

  const result = validateAndApplyTransition(order, {
    to_status,
    actor_role: 'CLIENTE',
    actor_name: actor_name || order.client_name,
    comment:
      comment ||
      (action === 'APPROVE' ? 'Aprovado pelo cliente via Portal.' : ''),
  });

  if (result.error) {
    return res.status(400).json({ error: result.error });
  }

  db.orders[idx] = result.updatedOrder;
  db.events.push(result.event);
  writeDb(db);

  await notifyOrderTransition(db, result.updatedOrder, to_status, 'portal_cliente', getFrontendBaseUrl(req));

  res.json({
    order: result.updatedOrder,
    event: result.event,
    statusMeta: STATUS_META[result.updatedOrder.status],
  });
});

// Portal Público da Clicheria
app.get('/api/public/supplier/:token', (req, res) => {
  const db = readDb();
  const order = db.orders.find((o) => o.supplier_token === req.params.token);
  if (!order) {
    return res.status(404).json({ error: 'Link da clicheria inválido ou expirado.' });
  }

  const events = db.events
    .filter((e) => e.order_id === order.id)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  res.json({
    order: {
      id: order.id,
      code: order.code,
      client_code: order.client_code || '',
      cliche_code: order.cliche_code,
      client_name: order.client_name,
      client_store: order.client_store || order.client_company || '',
      clicheria_name: order.clicheria_name,
      bag_type: order.bag_type,
      dimensions: order.dimensions,
      extra_dimensions: order.extra_dimensions || [],
      material: order.material,
      material_color: order.material_color || '',
      print_colors: order.print_colors,
      print_sides: order.print_sides || 'FRENTE',
      quantity: order.quantity,
      desired_deadline: order.desired_deadline || '',
      status: order.status,
      art_version: order.art_version,
      art_url: order.art_url,
      art_preview_url: order.art_preview_url || '',
      art_metadata: order.art_metadata || null,
      art_history: order.art_history || [],
      art_annotations: order.art_annotations || [],
      art_notes: order.art_notes,
      quote_value_brl: order.quote_value_brl,
      quote_lead_time_days: order.quote_lead_time_days,
      quote_notes: order.quote_notes,
      quote_attachment: order.quote_attachment || null,
      size_cliche_codes: order.size_cliche_codes || [],
      request_advance_nf: Boolean(order.request_advance_nf),
      cliche_cost_bearer: order.cliche_cost_bearer || '',
      payment_proof_attachment: order.payment_proof_attachment || null,
      corel_files: order.corel_files || [],
      delivery_tracking: order.delivery_tracking,
      updated_at: order.updated_at,
    },
    events,
    statusMeta: STATUS_META[order.status],
  });
});

app.post('/api/public/supplier/:token/respond', async (req, res) => {
  const db = readDb();
  const idx = db.orders.findIndex((o) => o.supplier_token === req.params.token);
  if (idx === -1) {
    return res.status(404).json({ error: 'Link da clicheria inválido.' });
  }

  const order = db.orders[idx];
  const {
    action,
    actor_name,
    quote_value_brl,
    quote_lead_time_days,
    quote_notes,
    quote_attachment,
    delivery_tracking,
    comment,
  } = req.body || {};

  let to_status = null;
  if (order.status === STATUSES.AGUARDANDO_ORCAMENTO_CLICHERIA && action === 'SUBMIT_QUOTE') {
    to_status = STATUSES.ORCAMENTO_RECEBIDO;
  } else if (order.status === STATUSES.EM_PRODUCAO_CLICHE && action === 'MARK_DELIVERED') {
    to_status = STATUSES.CLICHE_ENTREGUE;
  }

  if (!to_status) {
    return res.status(400).json({
      error: 'Ação não disponível para o status atual deste pedido.',
    });
  }

  let savedAttachment = undefined;
  if (to_status === STATUSES.ORCAMENTO_RECEBIDO && quote_attachment && quote_attachment.dataBase64) {
    const saved = saveQuoteAttachment(order.id, quote_attachment);
    if (saved && saved.error) {
      return res.status(400).json({ error: saved.error });
    }
    if (saved && saved.attachment) {
      savedAttachment = saved.attachment;
    }
  }

  const defaultComment =
    to_status === STATUSES.ORCAMENTO_RECEBIDO
      ? `Orçamento enviado: R$ ${Number(quote_value_brl).toFixed(2)} • Prazo ${quote_lead_time_days} dias úteis.`
      : `Clichê entregue/despachado${delivery_tracking ? `: ${delivery_tracking}` : '.'}`;

  const result = validateAndApplyTransition(order, {
    to_status,
    actor_role: 'CLICHERIA',
    actor_name: actor_name || order.clicheria_name || 'Clicheria',
    comment: comment || defaultComment,
    quote_value_brl,
    quote_lead_time_days,
    quote_notes,
    quote_attachment: savedAttachment !== undefined ? savedAttachment : undefined,
    delivery_tracking,
  });

  if (result.error) {
    return res.status(400).json({ error: result.error });
  }

  db.orders[idx] = result.updatedOrder;
  db.events.push(result.event);
  writeDb(db);

  await notifyOrderTransition(db, result.updatedOrder, to_status, 'portal_clicheria', getFrontendBaseUrl(req));

  res.json({
    order: result.updatedOrder,
    event: result.event,
    statusMeta: STATUS_META[result.updatedOrder.status],
  });
});

// ==================== CHAT INTERNO & NOTIFICAÇÕES POR E-MAIL ====================

const chatSseClients = new Set();

function broadcastChatMessage(message, order, peer) {
  const payload = `event: chat_message\ndata: ${JSON.stringify({ message })}\n\n`;
  for (const client of chatSseClients) {
    try {
      if (message.type === 'ORDER' && order) {
        if (canUserViewOrder(client.user, order)) {
          client.res.write(payload);
        }
      } else if (message.type === 'DIRECT') {
        if (
          client.user.id === message.sender_id ||
          client.user.id === message.recipient_id ||
          (peer && client.user.id === peer.id)
        ) {
          client.res.write(payload);
        }
      }
    } catch {
      chatSseClients.delete(client);
    }
  }
}

const sseTickets = new Map();

app.post('/api/chat/sse-ticket', requireAuth, (req, res) => {
  const now = Date.now();
  if (sseTickets.size > 1000) {
    for (const [k, v] of sseTickets.entries()) {
      if (v.expiresAt < now) sseTickets.delete(k);
    }
  }
  const ticket = `sse_${crypto.randomBytes(24).toString('hex')}`;
  sseTickets.set(ticket, {
    user: req.user,
    expiresAt: now + 30_000,
  });
  res.json({ ticket });
});

app.get('/api/chat/stream', (req, res) => {
  const ticket = String(req.query.ticket || '').trim();
  if (!ticket) {
    return res.status(401).json({ error: 'Ticket SSE obrigatório.' });
  }
  const entry = sseTickets.get(ticket);
  sseTickets.delete(ticket);
  if (!entry || entry.expiresAt < Date.now()) {
    return res.status(401).json({ error: 'Ticket SSE inválido ou expirado.' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') {
    res.flushHeaders();
  }

  const client = { res, user: entry.user };
  chatSseClients.add(client);
  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

  const keepAlive = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(keepAlive);
      chatSseClients.delete(client);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(keepAlive);
    chatSseClients.delete(client);
  });
});

function getDirectThreadKey(userIdA, userIdB) {
  return `dm:${[userIdA, userIdB].sort().join(':')}`;
}

function enrichChatMessage(msg, users) {
  if (!msg) return msg;
  const sender = (users || []).find((u) => u.id === msg.sender_id);
  return {
    ...msg,
    sender_avatar_url: sender?.avatar_url || msg.sender_avatar_url || null,
  };
}

const CANCELLED_CHAT_TTL_MS = 48 * 60 * 60 * 1000;
const COMPLETED_CHAT_TTL_MS = 60 * 24 * 60 * 60 * 1000;

function purgeExpiredOrderChats(db, nowMs = Date.now()) {
  if (!db || !Array.isArray(db.chat_messages) || db.chat_messages.length === 0) {
    return 0;
  }
  const expiredOrderIds = new Set();
  for (const ord of db.orders || []) {
    const updatedMs = new Date(ord.updated_at || ord.created_at || 0).getTime();
    if (!Number.isFinite(updatedMs) || updatedMs <= 0) continue;
    const ageMs = nowMs - updatedMs;
    if (ord.status === STATUSES.CANCELADO && ageMs >= CANCELLED_CHAT_TTL_MS) {
      expiredOrderIds.add(ord.id);
    } else if (ord.status === STATUSES.CLICHE_ENTREGUE && ageMs >= COMPLETED_CHAT_TTL_MS) {
      expiredOrderIds.add(ord.id);
    }
  }
  if (expiredOrderIds.size === 0) return 0;
  const before = db.chat_messages.length;
  db.chat_messages = db.chat_messages.filter((m) => !m.order_id || !expiredOrderIds.has(m.order_id));
  return before - db.chat_messages.length;
}

function getOrderMentionCandidates(db, order, currentUserId) {
  if (!order) return [];
  return (db.users || [])
    .filter((u) => u.active && u.id !== currentUserId && canUserViewOrder(u, order))
    .map((u) => ({
      id: u.id,
      name: u.name,
      role: u.role,
      avatar_url: u.avatar_url || null,
    }));
}

setInterval(() => {
  try {
    const db = readDb();
    if (purgeExpiredOrderChats(db) > 0) {
      writeDb(db);
    }
  } catch {
    // ignore background cleanup error
  }
}, 60 * 60 * 1000);

app.get('/api/chat/threads', requireAuth, (req, res) => {
  const db = readDb();
  if (purgeExpiredOrderChats(db) > 0) {
    writeDb(db);
  }
  const messages = db.chat_messages || [];
  const currentUser = db.users.find((u) => u.id === req.user.id);
  const pinnedSet = new Set(Array.isArray(currentUser?.pinned_threads) ? currentUser.pinned_threads : []);

  const visibleOrders = db.orders
    .filter((o) => canUserViewOrder(req.user, o))
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());

  const orderThreads = visibleOrders
    .map((o) => {
      const key = `order:${o.id}`;
      const threadMsgs = messages
        .filter((m) => m.thread_key === key)
        .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
      const unread = threadMsgs.filter(
        (m) => m.sender_id !== req.user.id && !(m.read_by || []).includes(req.user.id)
      ).length;
      return {
        thread_key: key,
        pinned: pinnedSet.has(key),
        order_id: o.id,
        code: o.code,
        client_code: o.client_code || '',
        cliche_code: o.cliche_code || '',
        client_name: o.client_name,
        client_store: o.client_store || o.client_company || '',
        status: o.status,
        last_message: threadMsgs[threadMsgs.length - 1]
          ? enrichChatMessage(threadMsgs[threadMsgs.length - 1], db.users)
          : null,
        unread_count: unread,
      };
    })
    .sort((a, b) => Number(b.pinned) - Number(a.pinned));

  const directPeers = db.users.filter((u) => canUsersDirectChat(req.user, u));
  const directThreads = directPeers
    .map((peer) => {
      const key = getDirectThreadKey(req.user.id, peer.id);
      const threadMsgs = messages
        .filter((m) => m.thread_key === key)
        .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
      const unread = threadMsgs.filter(
        (m) => m.sender_id !== req.user.id && !(m.read_by || []).includes(req.user.id)
      ).length;
      return {
        thread_key: key,
        pinned: pinnedSet.has(key),
        peer: sanitizeUser(peer),
        last_message: threadMsgs[threadMsgs.length - 1]
          ? enrichChatMessage(threadMsgs[threadMsgs.length - 1], db.users)
          : null,
        unread_count: unread,
      };
    })
    .sort((a, b) => Number(b.pinned) - Number(a.pinned));

  const totalUnread =
    orderThreads.reduce((acc, t) => acc + t.unread_count, 0) +
    directThreads.reduce((acc, t) => acc + t.unread_count, 0);

  res.json({ orderThreads, directThreads, totalUnread });
});

app.post('/api/chat/threads/pin', requireAuth, (req, res) => {
  const { orderId, peerId, pinned } = req.body || {};
  if (!orderId && !peerId) {
    return res.status(400).json({ error: 'Informe orderId ou peerId.' });
  }
  const db = readDb();
  const userIdx = db.users.findIndex((u) => u.id === req.user.id);
  if (userIdx === -1) {
    return res.status(404).json({ error: 'Usuário não encontrado.' });
  }
  let threadKey = '';
  if (orderId) {
    const order = db.orders.find((o) => o.id === String(orderId));
    if (!order || !canUserViewOrder(req.user, order)) {
      return res.status(403).json({ error: 'Acesso negado.' });
    }
    threadKey = `order:${order.id}`;
  } else {
    const peer = db.users.find((u) => u.id === String(peerId));
    if (!peer || !canUsersDirectChat(req.user, peer)) {
      return res.status(403).json({ error: 'Acesso negado.' });
    }
    threadKey = getDirectThreadKey(req.user.id, peer.id);
  }

  const current = Array.isArray(db.users[userIdx].pinned_threads)
    ? db.users[userIdx].pinned_threads
    : [];
  const nextSet = new Set(current);
  if (pinned) {
    nextSet.add(threadKey);
  } else {
    nextSet.delete(threadKey);
  }
  db.users[userIdx].pinned_threads = Array.from(nextSet);
  writeDb(db);
  res.json({ ok: true, pinned_threads: db.users[userIdx].pinned_threads });
});

app.delete('/api/chat/messages', requireAuth, (req, res) => {
  const { orderId, peerId } = req.query;
  if (!orderId && !peerId) {
    return res.status(400).json({ error: 'Informe orderId ou peerId.' });
  }
  const db = readDb();
  let threadKey = '';
  if (orderId) {
    const order = db.orders.find((o) => o.id === String(orderId));
    if (!order) return res.status(404).json({ error: 'Pedido não encontrado.' });
    if (!canUserViewOrder(req.user, order)) return res.status(403).json({ error: 'Acesso negado.' });
    threadKey = `order:${order.id}`;
  } else {
    const peer = db.users.find((u) => u.id === String(peerId));
    if (!peer) return res.status(404).json({ error: 'Destinatário não encontrado.' });
    if (!canUsersDirectChat(req.user, peer)) return res.status(403).json({ error: 'Acesso negado.' });
    threadKey = getDirectThreadKey(req.user.id, peer.id);
  }
  const before = (db.chat_messages || []).length;
  db.chat_messages = (db.chat_messages || []).filter((m) => m.thread_key !== threadKey);
  const deletedCount = before - db.chat_messages.length;
  writeDb(db);
  res.json({ ok: true, deletedCount });
});

app.get('/api/chat/messages', requireAuth, (req, res) => {
  const { orderId, peerId } = req.query;
  if (!orderId && !peerId) {
    return res.status(400).json({ error: 'Informe orderId ou peerId.' });
  }

  const db = readDb();
  const purgedCount = purgeExpiredOrderChats(db);
  let threadKey = '';
  let order = null;

  if (orderId) {
    order = db.orders.find((o) => o.id === String(orderId));
    if (!order) {
      return res.status(404).json({ error: 'Pedido não encontrado.' });
    }
    if (!canUserViewOrder(req.user, order)) {
      return res.status(403).json({ error: 'Acesso negado ao chat deste pedido.' });
    }
    threadKey = `order:${order.id}`;
  } else {
    const peer = db.users.find((u) => u.id === String(peerId));
    if (!peer) {
      return res.status(404).json({ error: 'Usuário destinatário não encontrado.' });
    }
    if (!canUsersDirectChat(req.user, peer)) {
      return res.status(403).json({ error: 'Você não tem permissão para conversar diretamente com este usuário.' });
    }
    threadKey = getDirectThreadKey(req.user.id, peer.id);
  }

  let markedRead = false;
  const threadMessages = (db.chat_messages || [])
    .filter((m) => m.thread_key === threadKey)
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

  for (const msg of threadMessages) {
    if (!Array.isArray(msg.read_by)) msg.read_by = [];
    if (!msg.read_by.includes(req.user.id)) {
      msg.read_by.push(req.user.id);
      markedRead = true;
    }
  }

  if (markedRead || purgedCount > 0) {
    writeDb(db);
  }

  res.json({
    messages: threadMessages.map((m) => enrichChatMessage(m, db.users)),
    ...(order ? { mentionCandidates: getOrderMentionCandidates(db, order, req.user.id) } : {}),
  });
});

app.post('/api/chat/messages', requireAuth, async (req, res) => {
  const { orderId, peerId, text, mentionedUserIds } = req.body || {};
  const trimmedText = String(text || '').trim();
  if (!trimmedText) {
    return res.status(400).json({ error: 'A mensagem não pode estar vazia.' });
  }
  if (!orderId && !peerId) {
    return res.status(400).json({ error: 'Informe orderId ou peerId.' });
  }

  const db = readDb();
  const now = new Date().toISOString();
  let threadKey = '';
  let order = null;
  let peer = null;

  if (orderId) {
    order = db.orders.find((o) => o.id === String(orderId));
    if (!order) {
      return res.status(404).json({ error: 'Pedido não encontrado.' });
    }
    if (!canUserViewOrder(req.user, order)) {
      return res.status(403).json({ error: 'Acesso negado ao chat deste pedido.' });
    }
    threadKey = `order:${order.id}`;
  } else {
    peer = db.users.find((u) => u.id === String(peerId));
    if (!peer) {
      return res.status(404).json({ error: 'Usuário destinatário não encontrado.' });
    }
    if (!canUsersDirectChat(req.user, peer)) {
      return res.status(403).json({ error: 'Você não tem permissão para conversar diretamente com este usuário.' });
    }
    threadKey = getDirectThreadKey(req.user.id, peer.id);
  }

  const newMessage = {
    id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    type: order ? 'ORDER' : 'DIRECT',
    order_id: order ? order.id : null,
    thread_key: threadKey,
    sender_id: req.user.id,
    sender_name: req.user.name,
    sender_role: req.user.role,
    sender_avatar_url: req.user.avatar_url || null,
    recipient_id: peer ? peer.id : null,
    text: trimmedText,
    read_by: [req.user.id],
    created_at: now,
  };

  if (!Array.isArray(db.chat_messages)) db.chat_messages = [];
  if (!Array.isArray(db.email_logs)) db.email_logs = [];
  db.chat_messages.push(newMessage);

  // Coleta destinatários para notificação por e-mail
  const recipientsMap = new Map();
  const addRecipient = (email, name) => {
    const clean = String(email || '').trim().toLowerCase();
    if (!clean || clean === req.user.email.toLowerCase()) return;
    if (!recipientsMap.has(clean)) {
      recipientsMap.set(clean, { email: clean, name: name || clean });
    }
  };

  if (peer) {
    addRecipient(peer.email, peer.name);
  } else if (order) {
    const candidates = getOrderMentionCandidates(db, order, req.user.id);
    const mentionedSet = new Set(
      Array.isArray(mentionedUserIds) ? mentionedUserIds.map((id) => String(id)) : [],
    );
    const lowerText = trimmedText.toLowerCase();
    for (const c of candidates) {
      const nameLower = String(c.name || '').trim().toLowerCase();
      if (nameLower && lowerText.includes(`@${nameLower}`)) {
        mentionedSet.add(c.id);
      }
    }

    if (mentionedSet.size > 0) {
      for (const u of db.users) {
        if (u.active && mentionedSet.has(u.id) && canUserViewOrder(u, order)) {
          addRecipient(u.email, u.name);
        }
      }
    } else if (req.user.role === ROLES.CLIENTE) {
      for (const u of db.users) {
        if (u.active && (u.role === ROLES.DESIGN || u.role === ROLES.DEV || u.role === ROLES.COMERCIAL)) {
          addRecipient(u.email, u.name);
        }
      }
    } else if (req.user.role === ROLES.CLICHERIA) {
      for (const u of db.users) {
        if (u.active && (u.role === ROLES.DESIGN || u.role === ROLES.DEV || u.role === ROLES.GESTOR)) {
          addRecipient(u.email, u.name);
        }
      }
    } else {
      if (order.client_email) {
        addRecipient(order.client_email, order.client_name);
      }
      if (order.clicheria_email && CLICHERIA_VISIBLE_STATUSES.includes(order.status)) {
        addRecipient(order.clicheria_email, order.clicheria_name || 'Clicheria');
      }
    }
  }

  const subject = order
    ? `[Implasverde] Nova mensagem no pedido ${order.code} (${order.client_name})`
    : `[Implasverde] Nova mensagem direta de ${req.user.name}`;
  const body = order
    ? `${req.user.name} (${req.user.role}) enviou uma mensagem no pedido ${order.code} — ${order.client_name}:\n\n"${trimmedText}"`
    : `${req.user.name} (${req.user.company_name || req.user.role}) enviou uma mensagem para você:\n\n"${trimmedText}"`;

  const emailLogs = [];
  for (const r of recipientsMap.values()) {
    const log = await sendNotificationEmail({
      to: r.email,
      toName: r.name,
      subject,
      text: body,
      orderId: order ? order.id : null,
      orderCode: order ? order.code : null,
      triggeredBy: req.user.id,
      fromName: db.settings?.smtp_from_name,
      replyTo: req.user.email || undefined,
    });
    db.email_logs.push(log);
    emailLogs.push(log);
  }

  writeDb(db);
  broadcastChatMessage(newMessage, order, peer);
  res.status(201).json({ message: newMessage, emailLogs });
});

app.get('/api/notifications/emails', requireAuth, (req, res) => {
  const db = readDb();
  const logs = db.email_logs || [];
  const isInternal = INTERNAL_ROLES.includes(req.user.role);
  const myEmail = req.user.email.toLowerCase();

  const visibleLogs = logs
    .filter((l) => {
      if (isInternal) return true;
      return (
        (l.to && l.to.toLowerCase() === myEmail) ||
        l.triggered_by === req.user.id
      );
    })
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 60);

  res.json({ emails: visibleLogs });
});

// Serve static Vite build if present
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  const distAssets = path.join(clientDist, 'assets');
  if (fs.existsSync(distAssets)) {
    app.use('/assets', express.static(distAssets, { maxAge: '1y', immutable: true }));
  }
  app.use(
    express.static(clientDist, {
      setHeaders: (res, filePath) => {
        if (path.basename(filePath) === 'index.html') {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    })
  );
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

initDb()
  .then(() => {
    const server = app.listen(PORT, () => {
      console.log(`[Implasverde API] Rodando em http://localhost:${PORT} (storage: ${getStorageInfo().mode})`);
    });

    const shutdown = async () => {
      server.close(async () => {
        await flushDb();
        process.exit(0);
      });
    };
    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
  })
  .catch((err) => {
    console.error('[Implasverde API] Erro fatal ao inicializar banco:', err);
    process.exit(1);
  });
