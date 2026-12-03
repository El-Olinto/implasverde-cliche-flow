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
  const demoPasswordHash = hashPassword('implas123');
  return [
    {
      id: 'usr_comercial_1',
      name: 'Mariana Silva',
      email: 'comercial@implasverde.ind.br',
      password_hash: demoPasswordHash,
      role: ROLES.COMERCIAL,
      company_name: 'Implasverde',
      active: true,
      created_at: now,
    },
    {
      id: 'usr_design_1',
      name: 'Fabricio Olinto',
      email: 'fabricioguilherme445@gmail.com',
      password_hash: demoPasswordHash,
      role: ROLES.DEV,
      company_name: 'Implasverde',
      active: true,
      created_at: now,
    },
    {
      id: 'usr_cliente_1',
      name: 'João Mendes',
      email: 'compras@verdevale.com.br',
      password_hash: demoPasswordHash,
      role: ROLES.CLIENTE,
      company_name: 'Supermercado Verde Vale',
      active: true,
      created_at: now,
    },
    {
      id: 'usr_cliente_2',
      name: 'Carla Souza',
      email: 'contato@paodourado.com.br',
      password_hash: demoPasswordHash,
      role: ROLES.CLIENTE,
      company_name: 'Padaria Pão Dourado',
      active: true,
      created_at: now,
    },
    {
      id: 'usr_clicheria_1',
      name: 'Carlos Lima',
      email: 'orcamentos@clicheriapaulista.com.br',
      password_hash: demoPasswordHash,
      role: ROLES.CLICHERIA,
      company_name: 'Clicheria Paulista',
      active: true,
      created_at: now,
    },
    {
      id: 'usr_gestor_1',
      name: 'Diretoria Implasverde',
      email: 'gestor@implasverde.ind.br',
      password_hash: demoPasswordHash,
      role: ROLES.GESTOR,
      company_name: 'Implasverde',
      active: true,
      created_at: now,
    },
  ];
}

function createSeedChatMessages(isoFn) {
  const iso = isoFn || ((offsetMinutes) => new Date(Date.now() - offsetMinutes * 60000).toISOString());
  return [
    {
      id: 'msg_seed_001',
      type: 'ORDER',
      order_id: 'ord_001',
      thread_key: 'order:ord_001',
      sender_id: 'usr_comercial_1',
      sender_name: 'Mariana Silva',
      sender_role: ROLES.COMERCIAL,
      recipient_id: null,
      text: 'Oi Fabricio! Cliente Verde Vale pediu prioridade na arte v1 para a reinauguração.',
      read_by: ['usr_comercial_1', 'usr_design_1'],
      created_at: iso(170),
    },
    {
      id: 'msg_seed_002',
      type: 'ORDER',
      order_id: 'ord_001',
      thread_key: 'order:ord_001',
      sender_id: 'usr_design_1',
      sender_name: 'Fabricio Olinto',
      sender_role: ROLES.DESIGN,
      recipient_id: null,
      text: 'Arte v1 finalizada e disponível para aprovação! Qualquer ajuste me avisem por aqui.',
      read_by: ['usr_design_1', 'usr_comercial_1'],
      created_at: iso(85),
    },
    {
      id: 'msg_seed_003',
      type: 'DIRECT',
      order_id: null,
      thread_key: 'dm:usr_cliente_1:usr_design_1',
      sender_id: 'usr_cliente_1',
      sender_name: 'João Mendes',
      sender_role: ROLES.CLIENTE,
      recipient_id: 'usr_design_1',
      text: 'Olá Fabricio, estamos revisando o layout da sacola 40x50cm com a diretoria hoje à tarde.',
      read_by: ['usr_cliente_1'],
      created_at: iso(25),
    },
  ];
}

function createSeedEmailLogs(isoFn) {
  const iso = isoFn || ((offsetMinutes) => new Date(Date.now() - offsetMinutes * 60000).toISOString());
  return [
    {
      id: 'eml_seed_001',
      to: 'fabricioguilherme445@gmail.com',
      to_name: 'Fabricio Olinto',
      subject: '[Implasverde] Nova mensagem direta de João Mendes',
      body: 'João Mendes (Supermercado Verde Vale) enviou uma mensagem:\n\n"Olá Fabricio, estamos revisando o layout da sacola 40x50cm com a diretoria hoje à tarde."',
      order_id: null,
      order_code: null,
      triggered_by: 'usr_cliente_1',
      status: 'simulado_sem_smtp',
      error: null,
      created_at: iso(25),
    },
  ];
}

function createDefaultSettings() {
  return {
    site_name: 'Implasverde Clichê Flow',
    announcement_banner: '',
    allow_client_registration: true,
    smtp_from_name: 'Implasverde Clichê Flow',
  };
}

function createSeedData() {
  const now = Date.now();
  const iso = (offsetMinutes) => new Date(now - offsetMinutes * 60000).toISOString();
  const users = createSeedUsers();
  const sessions = [];

  const orders = [
    {
      id: 'ord_001',
      code: 'IMP-2026-001',
      cliche_code: 'IMP0001-452',
      client_name: 'Supermercado Verde Vale',
      client_email: 'compras@verdevale.com.br',
      client_phone: '5511998765432',
      client_user_id: 'usr_cliente_1',
      created_by_user_id: 'usr_comercial_1',
      commercial_owner: 'Mariana Silva',
      bag_type: 'Sacola Alça Camiseta',
      dimensions: '40x50 cm',
      material: 'PEAD Virgem 0,04mm',
      print_colors: '2 cores (Verde Pantone 355C + Branco)',
      quantity: 10000,
      notes: 'Cliente precisa antes da reinauguração da loja matriz.',
      status: STATUSES.AGUARDANDO_APROVACAO_ARTE,
      art_version: 1,
      art_url: '/api/assets/sample-art-1.svg',
      art_notes: 'Logo centralizado frente e verso, telefone e Instagram no rodapé.',
      clicheria_name: 'Clicheria Paulista',
      clicheria_email: 'orcamentos@clicheriapaulista.com.br',
      quote_value_brl: null,
      quote_lead_time_days: null,
      quote_notes: '',
      delivery_tracking: '',
      client_token: 'cli_verdevale_001',
      supplier_token: 'sup_verdevale_001',
      created_at: iso(240),
      updated_at: iso(90),
    },
    {
      id: 'ord_002',
      code: 'IMP-2026-002',
      cliche_code: 'IMP0001-453',
      client_name: 'Padaria Pão Dourado',
      client_email: 'contato@paodourado.com.br',
      client_phone: '5511987654321',
      client_user_id: 'usr_cliente_2',
      created_by_user_id: 'usr_comercial_1',
      commercial_owner: 'Mariana Silva',
      bag_type: 'Sacola Boca de Palhaço (Vazada)',
      dimensions: '30x40 cm',
      material: 'PEBD Brilho 0,06mm',
      print_colors: '1 cor (Marrom Café Pantone 476C)',
      quantity: 5000,
      notes: 'Sacola para pães especiais e encomendas.',
      status: STATUSES.AGUARDANDO_ORCAMENTO_CLICHERIA,
      art_version: 2,
      art_url: '/api/assets/sample-art-2.svg',
      art_notes: 'Arte v2 aprovada com selo "Desde 1998" ampliado.',
      clicheria_name: 'Clicheria Paulista',
      clicheria_email: 'orcamentos@clicheriapaulista.com.br',
      quote_value_brl: null,
      quote_lead_time_days: null,
      quote_notes: '',
      delivery_tracking: '',
      client_token: 'cli_paodourado_002',
      supplier_token: 'sup_paodourado_002',
      created_at: iso(1440),
      updated_at: iso(120),
    },
    {
      id: 'ord_003',
      code: 'IMP-2026-003',
      cliche_code: 'IMP0001-454',
      client_name: 'Farmácia Vida Plena',
      client_email: 'gerencia@vidaplena.com.br',
      client_phone: '5511976543210',
      client_user_id: 'usr_cliente_1',
      created_by_user_id: 'usr_comercial_1',
      commercial_owner: 'Mariana Silva',
      bag_type: 'Sacola Alça Fita',
      dimensions: '25x35 cm',
      material: 'PEAD Fosco 0,05mm',
      print_colors: '2 cores (Azul Royal + Verde Água)',
      quantity: 8000,
      notes: 'Entrega parcelada se possível.',
      status: STATUSES.ORCAMENTO_RECEBIDO,
      art_version: 1,
      art_url: '/api/assets/sample-art-3.svg',
      art_notes: 'Arte institucional aprovada sem ressalvas.',
      clicheria_name: 'Matriz Flexo Clichês',
      clicheria_email: 'vendas@matrizflexo.com.br',
      quote_value_brl: 540.0,
      quote_lead_time_days: 4,
      quote_notes: 'Clichê fotopolímero 1.7mm alta definição, incluso montagem em camisa.',
      delivery_tracking: '',
      client_token: 'cli_vidaplena_003',
      supplier_token: 'sup_vidaplena_003',
      created_at: iso(2880),
      updated_at: iso(45),
    },
    {
      id: 'ord_004',
      code: 'IMP-2026-004',
      cliche_code: 'IMP0001-455',
      client_name: 'Hortifruti Terra Boa',
      client_email: 'pedidos@terraboa.com.br',
      client_phone: '5511965432109',
      client_user_id: null,
      created_by_user_id: 'usr_comercial_1',
      commercial_owner: 'Lucas (Comercial)',
      bag_type: 'Sacola Alça Camiseta Reforçada',
      dimensions: '45x55 cm',
      material: 'PEAD Reciclado Verde 0,05mm',
      print_colors: '1 cor (Branco)',
      quantity: 15000,
      notes: 'Logo será enviado pelo WhatsApp caso precise vetorizar.',
      status: STATUSES.PEDIDO_RECEBIDO,
      art_version: 1,
      art_url: '',
      art_notes: '',
      clicheria_name: '',
      clicheria_email: '',
      quote_value_brl: null,
      quote_lead_time_days: null,
      quote_notes: '',
      delivery_tracking: '',
      client_token: 'cli_terraboa_004',
      supplier_token: 'sup_terraboa_004',
      created_at: iso(30),
      updated_at: iso(30),
    },
  ];

  const events = [
    {
      id: 'evt_seed_101',
      order_id: 'ord_001',
      actor_role: 'COMERCIAL',
      actor_name: 'Mariana (Comercial)',
      from_status: null,
      to_status: STATUSES.PEDIDO_RECEBIDO,
      comment: 'Pedido cadastrado pelo Comercial.',
      created_at: iso(240),
    },
    {
      id: 'evt_seed_102',
      order_id: 'ord_001',
      actor_role: 'DESIGN',
      actor_name: 'Fabricio (Design)',
      from_status: STATUSES.PEDIDO_RECEBIDO,
      to_status: STATUSES.EM_CRIACAO_ARTE,
      comment: 'Assumido pelo Design para criação do layout v1.',
      created_at: iso(180),
    },
    {
      id: 'evt_seed_103',
      order_id: 'ord_001',
      actor_role: 'DESIGN',
      actor_name: 'Fabricio (Design)',
      from_status: STATUSES.EM_CRIACAO_ARTE,
      to_status: STATUSES.AGUARDANDO_APROVACAO_ARTE,
      comment: 'Arte v1 finalizada e link de aprovação gerado para o cliente.',
      created_at: iso(90),
    },
    {
      id: 'evt_seed_201',
      order_id: 'ord_002',
      actor_role: 'COMERCIAL',
      actor_name: 'Rafael (Comercial)',
      from_status: null,
      to_status: STATUSES.PEDIDO_RECEBIDO,
      comment: 'Pedido cadastrado pelo Comercial.',
      created_at: iso(1440),
    },
    {
      id: 'evt_seed_202',
      order_id: 'ord_002',
      actor_role: 'CLIENTE',
      actor_name: 'Carlos (Pão Dourado)',
      from_status: STATUSES.AGUARDANDO_APROVACAO_ARTE,
      to_status: STATUSES.AJUSTE_ARTE_SOLICITADO,
      comment: 'Aumentar o selo "Desde 1998" abaixo do logo.',
      created_at: iso(600),
    },
    {
      id: 'evt_seed_203',
      order_id: 'ord_002',
      actor_role: 'CLIENTE',
      actor_name: 'Carlos (Pão Dourado)',
      from_status: STATUSES.AGUARDANDO_APROVACAO_ARTE,
      to_status: STATUSES.ARTE_APROVADA,
      comment: 'Arte v2 aprovada pelo cliente via portal!',
      created_at: iso(200),
    },
    {
      id: 'evt_seed_204',
      order_id: 'ord_002',
      actor_role: 'DESIGN',
      actor_name: 'Fabricio (Design)',
      from_status: STATUSES.ARTE_APROVADA,
      to_status: STATUSES.AGUARDANDO_ORCAMENTO_CLICHERIA,
      comment: 'Solicitado orçamento à Clicheria Paulista.',
      created_at: iso(120),
    },
    {
      id: 'evt_seed_301',
      order_id: 'ord_003',
      actor_role: 'CLIENTE',
      actor_name: 'Dra. Helena (Vida Plena)',
      from_status: STATUSES.AGUARDANDO_APROVACAO_ARTE,
      to_status: STATUSES.ARTE_APROVADA,
      comment: 'Arte v1 aprovada.',
      created_at: iso(300),
    },
    {
      id: 'evt_seed_302',
      order_id: 'ord_003',
      actor_role: 'CLICHERIA',
      actor_name: 'Matriz Flexo Clichês',
      from_status: STATUSES.AGUARDANDO_ORCAMENTO_CLICHERIA,
      to_status: STATUSES.ORCAMENTO_RECEBIDO,
      comment: 'Orçamento enviado: R$ 540,00 com prazo de 4 dias úteis.',
      created_at: iso(45),
    },
    {
      id: 'evt_seed_401',
      order_id: 'ord_004',
      actor_role: 'COMERCIAL',
      actor_name: 'Lucas (Comercial)',
      from_status: null,
      to_status: STATUSES.PEDIDO_RECEBIDO,
      comment: 'Novo pedido registrado pelo Comercial.',
      created_at: iso(30),
    },
  ];

  const chat_messages = createSeedChatMessages(iso);
  const email_logs = createSeedEmailLogs(iso);
  const settings = createDefaultSettings();

  return { users, sessions, orders, events, chat_messages, email_logs, settings };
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
  const designSeedUser = db.users.find(
    (u) => u.id === 'usr_design_1' || (u.email && u.email.toLowerCase() === 'fabricioguilherme445@gmail.com')
  );
  if (designSeedUser) {
    if (designSeedUser.email === 'design@implasverde.ind.br') {
      designSeedUser.email = 'fabricioguilherme445@gmail.com';
      migrated = true;
    }
    if (designSeedUser.role !== ROLES.DEV) {
      designSeedUser.role = ROLES.DEV;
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
  }
  if (!Array.isArray(db.chat_messages)) {
    db.chat_messages = createSeedChatMessages();
    migrated = true;
  }
  if (!Array.isArray(db.email_logs)) {
    db.email_logs = createSeedEmailLogs();
    migrated = true;
  }
  if (Array.isArray(db.orders)) {
    for (const ord of db.orders) {
      if (ord.client_user_id === undefined) {
        if (ord.id === 'ord_001' || ord.id === 'ord_003') {
          ord.client_user_id = 'usr_cliente_1';
        } else if (ord.id === 'ord_002') {
          ord.client_user_id = 'usr_cliente_2';
        } else {
          ord.client_user_id = null;
        }
        migrated = true;
      }
      if (ord.created_by_user_id === undefined) {
        ord.created_by_user_id = 'usr_comercial_1';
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

module.exports = {
  readDb,
  writeDb,
  generateToken,
  generateNextCode,
  generateNextClicheCode,
  DB_PATH,
  UPLOADS_DIR,
};
