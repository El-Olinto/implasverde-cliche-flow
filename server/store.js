const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { STATUSES } = require('./workflow');
const { ROLES, hashPassword } = require('./auth');

const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');
const UPLOADS_DIR = path.join(__dirname, 'uploads');

function createSeedUsers() {
  const now = new Date().toISOString();
  const initialPasswordHash = hashPassword('implas123');
  return [
    {
      id: 'usr_dev_1',
      name: 'Fabricio Olinto',
      email: 'fabricioguilherme445@gmail.com',
      password_hash: initialPasswordHash,
      password_plain: 'implas123',
      role: ROLES.DEV,
      company_name: 'Implasverde',
      approval_status: 'APROVADO',
      active: true,
      theme_preference: 'light',
      avatar_url: null,
      created_at: now,
    },
  ];
}

function createDefaultSmtpSettings() {
  return {
    host: '',
    port: 587,
    secure: false,
    user: '',
    pass: '',
    from_name: 'Implasverde Clichê Flow',
    from_email: '',
  };
}

function createDefaultSettings() {
  return {
    site_name: 'Implasverde Clichê Flow',
    announcement_banner: '',
    allow_client_registration: true,
    smtp_from_name: 'Implasverde Clichê Flow',
    smtp: createDefaultSmtpSettings(),
  };
}

function createSeedData() {
  const users = createSeedUsers();
  const sessions = [];
  const orders = [];
  const events = [];
  const chat_messages = [];
  const email_logs = [];
  const clicherias = [];
  const clients = [];
  const settings = createDefaultSettings();

  return { users, sessions, orders, events, chat_messages, email_logs, clicherias, clients, settings };
}

function ensureDb() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    writeDb(createSeedData());
  }
}

function readDb() {
  ensureDb();
  const raw = fs.readFileSync(DB_PATH, 'utf8');
  const db = JSON.parse(raw);
  let migrated = false;

  if (!Array.isArray(db.users) || db.users.length === 0) {
    db.users = createSeedUsers();
    migrated = true;
  }
  if (!Array.isArray(db.sessions)) {
    db.sessions = [];
    migrated = true;
  }
  for (const u of db.users) {
    if (u.approval_status === undefined) {
      u.approval_status = u.active ? 'APROVADO' : 'PENDENTE';
      migrated = true;
    }
    if (u.theme_preference === undefined) {
      u.theme_preference = 'light';
      migrated = true;
    }
    if (u.avatar_url === undefined) {
      u.avatar_url = null;
      migrated = true;
    }
  }
  const devSeedUser = db.users.find(
    (u) => u.email && u.email.toLowerCase() === 'fabricioguilherme445@gmail.com'
  );
  if (devSeedUser) {
    if (devSeedUser.role !== ROLES.DEV) {
      devSeedUser.role = ROLES.DEV;
      migrated = true;
    }
    if (devSeedUser.approval_status !== 'APROVADO') {
      devSeedUser.approval_status = 'APROVADO';
      migrated = true;
    }
    if (devSeedUser.password_plain === undefined) {
      devSeedUser.password_plain = 'implas123';
      migrated = true;
    }
  }
  if (!db.settings || typeof db.settings !== 'object') {
    db.settings = createDefaultSettings();
    migrated = true;
  } else {
    const defaults = createDefaultSettings();
    for (const [key, val] of Object.entries(defaults)) {
      if (db.settings[key] === undefined) {
        db.settings[key] = val;
        migrated = true;
      }
    }
    if (!db.settings.smtp || typeof db.settings.smtp !== 'object') {
      db.settings.smtp = createDefaultSmtpSettings();
      migrated = true;
    } else {
      const smtpDefaults = createDefaultSmtpSettings();
      for (const [k, v] of Object.entries(smtpDefaults)) {
        if (db.settings.smtp[k] === undefined) {
          db.settings.smtp[k] = v;
          migrated = true;
        }
      }
    }
  }
  if (!Array.isArray(db.clicherias)) {
    db.clicherias = [];
    migrated = true;
  }
  if (!Array.isArray(db.clients)) {
    db.clients = [];
    migrated = true;
  }
  if (!Array.isArray(db.orders)) {
    db.orders = [];
    migrated = true;
  }
  if (!Array.isArray(db.events)) {
    db.events = [];
    migrated = true;
  }
  if (!Array.isArray(db.chat_messages)) {
    db.chat_messages = [];
    migrated = true;
  }
  if (!Array.isArray(db.email_logs)) {
    db.email_logs = [];
    migrated = true;
  }
  for (const ord of db.orders) {
    if (ord.client_user_id === undefined) {
      ord.client_user_id = null;
      migrated = true;
    }
    if (ord.created_by_user_id === undefined) {
      ord.created_by_user_id = null;
      migrated = true;
    }
    if (ord.art_preview_url === undefined) {
      ord.art_preview_url = ord.art_url || '';
      migrated = true;
    }
    if (ord.art_metadata === undefined) {
      ord.art_metadata = null;
      migrated = true;
    }
    if (!Array.isArray(ord.art_history)) {
      ord.art_history = [];
      migrated = true;
    }
    if (!Array.isArray(ord.art_annotations)) {
      ord.art_annotations = [];
      migrated = true;
    }
    if (ord.quote_attachment === undefined) {
      ord.quote_attachment = null;
      migrated = true;
    }
  }
  if (migrated) {
    writeDb(db);
  }
  return db;
}

function writeDb(data) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

function generateToken(prefix) {
  return `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
}

function generateNextCode(orders) {
  const year = new Date().getFullYear();
  let maxSeq = 0;
  for (const ord of orders) {
    const match = String(ord.code || '').match(/IMP-\d{4}-(\d+)/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxSeq) maxSeq = n;
    }
  }
  return `IMP-${year}-${String(maxSeq + 1).padStart(3, '0')}`;
}

function generateNextClicheCode(orders) {
  let maxSeq = 451;
  for (const ord of orders) {
    const match = String(ord.cliche_code || '').match(/IMP0001-(\d+)/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxSeq) maxSeq = n;
    }
  }
  return `IMP0001-${maxSeq + 1}`;
}

function generateNextClientCode(clients) {
  let maxSeq = 0;
  for (const c of clients || []) {
    const match = String(c.client_code || '').match(/CLI-(\d+)/i);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxSeq) maxSeq = n;
    }
  }
  return `CLI-${String(maxSeq + 1).padStart(3, '0')}`;
}

module.exports = {
  readDb,
  writeDb,
  generateToken,
  generateNextCode,
  generateNextClicheCode,
  generateNextClientCode,
  DB_PATH,
  UPLOADS_DIR,
};
