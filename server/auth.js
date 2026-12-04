const crypto = require('crypto');

const ROLES = {
  COMERCIAL: 'COMERCIAL',
  DESIGN: 'DESIGN',
  CLIENTE: 'CLIENTE',
  CLICHERIA: 'CLICHERIA',
  GESTOR: 'GESTOR',
  DEV: 'DEV',
};

const ALL_ROLES = Object.values(ROLES);

const CLICHERIA_VISIBLE_STATUSES = [
  'AGUARDANDO_ORCAMENTO_CLICHERIA',
  'ORCAMENTO_RECEBIDO',
  'AGUARDANDO_APROVACAO_ORCAMENTO',
  'ORCAMENTO_RECUSADO',
  'ORCAMENTO_APROVADO',
  'EM_PRODUCAO_CLICHE',
  'CLICHE_ENTREGUE',
];

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(String(password), salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function createSessionToken() {
  return `tok_${crypto.randomBytes(24).toString('hex')}`;
}

function sanitizeUser(user, { includePassword = false } = {}) {
  if (!user) return null;
  const { password_hash, password_plain, ...safe } = user;
  const result = {
    ...safe,
    theme_preference: safe.theme_preference === 'dark' ? 'dark' : 'light',
    avatar_url: safe.avatar_url || null,
  };
  if (includePassword) {
    result.password_plain = password_plain || null;
  }
  return result;
}

function canUserViewOrder(user, order) {
  if (!user || !order) return false;
  if (
    user.role === ROLES.COMERCIAL ||
    user.role === ROLES.DESIGN ||
    user.role === ROLES.GESTOR ||
    user.role === ROLES.DEV
  ) {
    return true;
  }
  if (user.role === ROLES.CLIENTE) {
    if (order.client_user_id && order.client_user_id === user.id) return true;
    if (
      order.client_email &&
      user.email &&
      order.client_email.toLowerCase() === user.email.toLowerCase()
    ) {
      return true;
    }
    return false;
  }
  if (user.role === ROLES.CLICHERIA) {
    return CLICHERIA_VISIBLE_STATUSES.includes(order.status);
  }
  return false;
}

const TRANSITION_ROLE_MATRIX = {
  'PEDIDO_RECEBIDO->EM_CRIACAO_ARTE': [ROLES.DESIGN, ROLES.GESTOR, ROLES.DEV],
  'EM_CRIACAO_ARTE->AGUARDANDO_APROVACAO_ARTE': [ROLES.DESIGN, ROLES.GESTOR, ROLES.DEV],
  'AGUARDANDO_APROVACAO_ARTE->ARTE_APROVADA': [ROLES.CLIENTE, ROLES.GESTOR, ROLES.DEV],
  'AGUARDANDO_APROVACAO_ARTE->AJUSTE_ARTE_SOLICITADO': [ROLES.CLIENTE, ROLES.GESTOR, ROLES.DEV],
  'AJUSTE_ARTE_SOLICITADO->EM_CRIACAO_ARTE': [ROLES.DESIGN, ROLES.GESTOR, ROLES.DEV],
  'ARTE_APROVADA->AGUARDANDO_ORCAMENTO_CLICHERIA': [ROLES.DESIGN, ROLES.COMERCIAL, ROLES.GESTOR, ROLES.DEV],
  'AGUARDANDO_ORCAMENTO_CLICHERIA->ORCAMENTO_RECEBIDO': [
    ROLES.CLICHERIA,
    ROLES.DESIGN,
    ROLES.GESTOR,
    ROLES.DEV,
  ],
  'ORCAMENTO_RECEBIDO->AGUARDANDO_APROVACAO_ORCAMENTO': [
    ROLES.DESIGN,
    ROLES.COMERCIAL,
    ROLES.GESTOR,
    ROLES.DEV,
  ],
  'AGUARDANDO_APROVACAO_ORCAMENTO->ORCAMENTO_APROVADO': [ROLES.CLIENTE, ROLES.GESTOR, ROLES.DEV],
  'AGUARDANDO_APROVACAO_ORCAMENTO->ORCAMENTO_RECUSADO': [ROLES.CLIENTE, ROLES.GESTOR, ROLES.DEV],
  'ORCAMENTO_RECUSADO->AGUARDANDO_ORCAMENTO_CLICHERIA': [ROLES.DESIGN, ROLES.COMERCIAL, ROLES.GESTOR, ROLES.DEV],
  'ORCAMENTO_APROVADO->EM_PRODUCAO_CLICHE': [ROLES.DESIGN, ROLES.GESTOR, ROLES.DEV],
  'EM_PRODUCAO_CLICHE->CLICHE_ENTREGUE': [ROLES.CLICHERIA, ROLES.DESIGN, ROLES.GESTOR, ROLES.DEV],
};

const CANCEL_ALLOWED_ROLES = [ROLES.COMERCIAL, ROLES.DESIGN, ROLES.GESTOR, ROLES.DEV];

function canUserTransitionOrder(user, order, toStatus) {
  if (!canUserViewOrder(user, order)) return false;
  if (toStatus === 'CANCELADO') {
    return CANCEL_ALLOWED_ROLES.includes(user.role);
  }
  const key = `${order.status}->${toStatus}`;
  const allowed = TRANSITION_ROLE_MATRIX[key];
  if (!allowed) return false;
  return allowed.includes(user.role);
}

const INTERNAL_ROLES = [ROLES.COMERCIAL, ROLES.DESIGN, ROLES.GESTOR, ROLES.DEV];

function canUsersDirectChat(userA, userB) {
  if (!userA || !userB || !userA.active || !userB.active) return false;
  if (userA.id === userB.id) return false;
  const aInternal = INTERNAL_ROLES.includes(userA.role);
  const bInternal = INTERNAL_ROLES.includes(userB.role);
  // Clientes e Clicherias só conversam diretamente com a equipe Implasverde
  return aInternal || bInternal;
}

module.exports = {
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
};
