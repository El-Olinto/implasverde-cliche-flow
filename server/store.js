const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Pool } = require('pg');
const { STATUSES } = require('./workflow');
const { ROLES, hashPassword } = require('./auth');

const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');
const UPLOADS_DIR = path.join(__dirname, 'uploads');

let pgPool = null;
let memoryDb = null;
let pgWriteQueue = Promise.resolve();
let storageMode = 'json_file';
let lastPgError = null;

function createSeedUsers() {
  const now = new Date().toISOString();
  const initialPasswordHash = hashPassword('implas123');
  return [
    {
      id: 'usr_dev_1',
      name: 'Fabricio Olinto',
      email: 'fabricioguilherme445@gmail.com',
      password_hash: initialPasswordHash,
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
    from_name: 'Implasverde | Fluxo de Artes',
    from_email: '',
    https_provider: '',
    https_webhook_url: '',
    https_api_key: '',
    https_secret: '',
  };
}

function createDefaultSettings() {
  return {
    site_name: 'Implasverde | Fluxo de Artes',
    announcement_banner: '',
    allow_client_registration: true,
    smtp_from_name: 'Implasverde | Fluxo de Artes',
    smtp: createDefaultSmtpSettings(),
    cliche_code_last_seq: 451,
  };
}

function isLegacyOrMojibakeBrand(value) {
  const s = String(value || '').trim();
  if (!s) return false;
  return s === 'Implasverde Clichê Flow' || /ClichÃª|Implasverde Clich/i.test(s);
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
    writeLocalFile(createSeedData());
  }
}

function readDb() {
  let db;
  if (memoryDb) {
    db = JSON.parse(JSON.stringify(memoryDb));
  } else {
    ensureDb();
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    db = JSON.parse(raw);
  }
  const migrated = migrateDbObject(db);
  if (migrated) {
    writeDb(db);
  }
  return db;
}

function migrateDbObject(db) {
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
    if ('password_plain' in u) {
      delete u.password_plain;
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
    if (isLegacyOrMojibakeBrand(db.settings.site_name)) {
      db.settings.site_name = 'Implasverde | Fluxo de Artes';
      migrated = true;
    }
    if (isLegacyOrMojibakeBrand(db.settings.smtp_from_name)) {
      db.settings.smtp_from_name = 'Implasverde | Fluxo de Artes';
      migrated = true;
    }
    if (isLegacyOrMojibakeBrand(db.settings.smtp.from_name)) {
      db.settings.smtp.from_name = 'Implasverde | Fluxo de Artes';
      migrated = true;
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
    if (!Array.isArray(ord.attachments)) {
      ord.attachments = [];
      migrated = true;
    }
    if (ord.material_color === undefined) {
      ord.material_color = '';
      migrated = true;
    }
    if (ord.desired_deadline === undefined) {
      ord.desired_deadline = '';
      migrated = true;
    }
    if (ord.print_sides === undefined) {
      ord.print_sides = 'FRENTE';
      migrated = true;
    }
    if (!Array.isArray(ord.extra_dimensions)) {
      ord.extra_dimensions = [];
      migrated = true;
    }
    if (ord.assigned_designer_id === undefined) {
      ord.assigned_designer_id = null;
      migrated = true;
    }
    if (ord.assigned_designer_name === undefined) {
      ord.assigned_designer_name = '';
      migrated = true;
    }
  }
  return migrated;
}

function writeLocalFile(data) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

function writeDb(data) {
  const snapshot = JSON.parse(JSON.stringify(data));
  if (pgPool) {
    memoryDb = snapshot;
    pgWriteQueue = pgWriteQueue
      .then(() =>
        pgPool.query(
          `INSERT INTO app_state (id, data, updated_at)
           VALUES ('main', $1::jsonb, NOW())
           ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
          [JSON.stringify(snapshot)]
        )
      )
      .then(() => {
        lastPgError = null;
      })
      .catch((err) => {
        lastPgError = err.message || 'Erro ao salvar no PostgreSQL';
        console.error('[Store PG Erro]', lastPgError);
      });
  }
  try {
    writeLocalFile(snapshot);
  } catch (err) {
    if (!pgPool) throw err;
    console.warn('[Store Local Cache Aviso]', err.message);
  }
}

async function initDb() {
  const databaseUrl = String(process.env.DATABASE_URL || '').trim();
  if (!databaseUrl) {
    storageMode = 'json_file';
    ensureDb();
    console.log('[Store] DB=json | Modo arquivo local (server/data/db.json). Defina DATABASE_URL para persistência em PostgreSQL.');
    return;
  }

  try {
    const isLocalHost = /@(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/i.test(databaseUrl);
    const sslDisabled =
      process.env.DATABASE_SSL === 'false' || /sslmode=disable/i.test(databaseUrl) || isLocalHost;
    pgPool = new Pool({
      connectionString: databaseUrl,
      ssl: sslDisabled ? false : { rejectUnauthorized: false },
      max: 5,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    });
    // Evita que um erro de conexão ociosa derrube o processo.
    pgPool.on('error', (e) => {
      lastPgError = e.message || 'Erro no pool PostgreSQL';
      console.error('[Store PG Erro Pool]', lastPgError);
    });

    // Retry de conexão (bancos gerenciados podem demorar a acordar no boot).
    let lastErr = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await pgPool.query(`
          CREATE TABLE IF NOT EXISTS app_state (
            id TEXT PRIMARY KEY,
            data JSONB NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
        `);
        lastErr = null;
        break;
      } catch (e) {
        lastErr = e;
        console.warn(`[Store] Tentativa ${attempt}/3 de conectar no PostgreSQL falhou: ${e.message}`);
        if (attempt < 3) await new Promise((r) => setTimeout(r, 1500 * attempt));
      }
    }
    if (lastErr) throw lastErr;

    const res = await pgPool.query(`SELECT data FROM app_state WHERE id = 'main' LIMIT 1`);
    const existing = res.rows.length > 0 ? res.rows[0].data : null;
    const hasState = existing && typeof existing === 'object' && Array.isArray(existing.users) && existing.users.length > 0;
    if (hasState) {
      const loaded = existing;
      const pgMigrated = migrateDbObject(loaded);
      memoryDb = loaded;
      if (pgMigrated) {
        await pgPool.query(
          `INSERT INTO app_state (id, data, updated_at) VALUES ('main', $1::jsonb, NOW())
           ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
          [JSON.stringify(loaded)]
        );
      }
      try {
        writeLocalFile(loaded);
      } catch (e) {
        console.warn('[Store] Cache local não gravado:', e.message);
      }
      console.log(`[Store] DB=postgres | Estado carregado do PostgreSQL (${loaded.users?.length || 0} usuários, ${loaded.orders?.length || 0} pedidos).`);
    } else {
      ensureDb();
      const seedRaw = fs.readFileSync(DB_PATH, 'utf8').replace(/^\uFEFF/, '');
      const initial = JSON.parse(seedRaw);
      migrateDbObject(initial);
      memoryDb = initial;
      await pgPool.query(
        `INSERT INTO app_state (id, data, updated_at) VALUES ('main', $1::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
        [JSON.stringify(initial)]
      );
      console.log(`[Store] DB=postgres | app_state vazio: semeado a partir de server/data/db.json (${initial.users?.length || 0} usuários, ${initial.orders?.length || 0} pedidos).`);
    }
    storageMode = 'postgres';
    lastPgError = null;
  } catch (err) {
    lastPgError = err.message || 'Falha ao conectar no PostgreSQL';
    console.error('[Store PG Erro Init]', lastPgError);
    console.error('[Store] DB=json | ATENÇÃO: DATABASE_URL definido, mas o PostgreSQL falhou; usando arquivo local (dados podem não persistir em hospedagem efêmera).');
    pgPool = null;
    memoryDb = null;
    storageMode = 'json_file';
    ensureDb();
  }
}

async function flushDb() {
  if (pgPool) {
    try {
      await pgWriteQueue;
      await pgPool.end();
    } catch {
      // ignore on shutdown
    }
  }
}

function getStorageInfo() {
  return {
    mode: storageMode,
    db: storageMode === 'postgres' ? 'postgres' : 'json',
    postgres_connected: storageMode === 'postgres' && Boolean(pgPool),
    last_error: lastPgError,
  };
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

function getMaxClicheSeq(orders, minSeq = 451) {
  let maxSeq = Math.max(451, Number(minSeq) || 451);
  for (const ord of orders || []) {
    const matches = String(ord.cliche_code || '').matchAll(/IMP0001-(\d+)/g);
    for (const m of matches) {
      const n = parseInt(m[1], 10);
      if (n > maxSeq) maxSeq = n;
    }
    if (Array.isArray(ord.size_cliche_codes)) {
      for (const item of ord.size_cliche_codes) {
        const m = String(item?.cliche_code || '').match(/IMP0001-(\d+)/);
        if (m) {
          const n = parseInt(m[1], 10);
          if (n > maxSeq) maxSeq = n;
        }
      }
    }
  }
  return maxSeq;
}

function generateNextClicheCode(orders, minSeq = 451) {
  const maxSeq = getMaxClicheSeq(orders, minSeq);
  return `IMP0001-${maxSeq + 1}`;
}

function generateNextClicheCodesForOrder(orders, sizes, minSeq = 451) {
  let seq = getMaxClicheSeq(orders, minSeq);
  const cleanSizes = Array.isArray(sizes) && sizes.length > 0 ? sizes : ['Padrão'];
  return cleanSizes.map((size) => {
    seq += 1;
    return {
      size: String(size).trim(),
      cliche_code: `IMP0001-${seq}`,
    };
  });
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
  DB_PATH,
  UPLOADS_DIR,
};
