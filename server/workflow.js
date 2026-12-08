const STATUSES = {
  PEDIDO_RECEBIDO: 'PEDIDO_RECEBIDO',
  EM_CRIACAO_ARTE: 'EM_CRIACAO_ARTE',
  AGUARDANDO_APROVACAO_ARTE: 'AGUARDANDO_APROVACAO_ARTE',
  AJUSTE_ARTE_SOLICITADO: 'AJUSTE_ARTE_SOLICITADO',
  ARTE_APROVADA: 'ARTE_APROVADA',
  AGUARDANDO_ORCAMENTO_CLICHERIA: 'AGUARDANDO_ORCAMENTO_CLICHERIA',
  ORCAMENTO_RECEBIDO: 'ORCAMENTO_RECEBIDO',
  AGUARDANDO_APROVACAO_ORCAMENTO: 'AGUARDANDO_APROVACAO_ORCAMENTO',
  ORCAMENTO_RECUSADO: 'ORCAMENTO_RECUSADO',
  ORCAMENTO_APROVADO: 'ORCAMENTO_APROVADO',
  EM_PRODUCAO_CLICHE: 'EM_PRODUCAO_CLICHE',
  CLICHE_ENTREGUE: 'CLICHE_ENTREGUE',
  CANCELADO: 'CANCELADO',
};

const STATUS_META = {
  [STATUSES.PEDIDO_RECEBIDO]: {
    key: STATUSES.PEDIDO_RECEBIDO,
    step: 1,
    label: 'Pedido Recebido',
    shortLabel: 'Recebido',
    ownerRole: 'DESIGN',
    stageGroup: 'COMERCIAL',
    color: 'slate',
    description: 'Pedido cadastrado pelo Comercial, aguardando Design assumir.',
  },
  [STATUSES.EM_CRIACAO_ARTE]: {
    key: STATUSES.EM_CRIACAO_ARTE,
    step: 2,
    label: 'Em Criação de Arte',
    shortLabel: 'Criando Arte',
    ownerRole: 'DESIGN',
    stageGroup: 'DESIGN',
    color: 'blue',
    description: 'Design/Marketing está desenvolvendo o layout da sacola.',
  },
  [STATUSES.AGUARDANDO_APROVACAO_ARTE]: {
    key: STATUSES.AGUARDANDO_APROVACAO_ARTE,
    step: 3,
    label: 'Aguardando Aprovação (Arte)',
    shortLabel: 'Aprovação Arte',
    ownerRole: 'CLIENTE',
    stageGroup: 'CLIENTE',
    color: 'amber',
    description: 'Link de aprovação enviado ao cliente; aguardando retorno.',
  },
  [STATUSES.AJUSTE_ARTE_SOLICITADO]: {
    key: STATUSES.AJUSTE_ARTE_SOLICITADO,
    step: 3,
    label: 'Ajuste de Arte Solicitado',
    shortLabel: 'Ajuste Arte',
    ownerRole: 'DESIGN',
    stageGroup: 'DESIGN',
    color: 'orange',
    description: 'Cliente solicitou alterações na arte. Design deve revisar.',
  },
  [STATUSES.ARTE_APROVADA]: {
    key: STATUSES.ARTE_APROVADA,
    step: 4,
    label: 'Arte Aprovada',
    shortLabel: 'Arte Aprovada',
    ownerRole: 'DESIGN',
    stageGroup: 'DESIGN',
    color: 'emerald',
    description: 'Arte aprovada pelo cliente. Pronto para cotar clichê.',
  },
  [STATUSES.AGUARDANDO_ORCAMENTO_CLICHERIA]: {
    key: STATUSES.AGUARDANDO_ORCAMENTO_CLICHERIA,
    step: 5,
    label: 'Aguardando Orçamento (Clicheria)',
    shortLabel: 'Cotando Clichê',
    ownerRole: 'CLICHERIA',
    stageGroup: 'CLICHERIA',
    color: 'purple',
    description: 'Solicitação enviada à clicheria; aguardando valor e prazo.',
  },
  [STATUSES.ORCAMENTO_RECEBIDO]: {
    key: STATUSES.ORCAMENTO_RECEBIDO,
    step: 6,
    label: 'Orçamento Recebido',
    shortLabel: 'Orçamento Recebido',
    ownerRole: 'DESIGN',
    stageGroup: 'DESIGN',
    color: 'indigo',
    description: 'Clicheria respondeu com valor e prazo. Pronto para enviar ao cliente.',
  },
  [STATUSES.AGUARDANDO_APROVACAO_ORCAMENTO]: {
    key: STATUSES.AGUARDANDO_APROVACAO_ORCAMENTO,
    step: 7,
    label: 'Aguardando Aprovação (Orçamento)',
    shortLabel: 'Aprovação Valor',
    ownerRole: 'CLIENTE',
    stageGroup: 'CLIENTE',
    color: 'amber',
    description: 'Orçamento enviado ao cliente para aprovação financeira.',
  },
  [STATUSES.ORCAMENTO_RECUSADO]: {
    key: STATUSES.ORCAMENTO_RECUSADO,
    step: 7,
    label: 'Orçamento Recusado',
    shortLabel: 'Valor Recusado',
    ownerRole: 'DESIGN',
    stageGroup: 'DESIGN',
    color: 'rose',
    description: 'Cliente recusou o orçamento. Necessário re-cotar ou cancelar.',
  },
  [STATUSES.ORCAMENTO_APROVADO]: {
    key: STATUSES.ORCAMENTO_APROVADO,
    step: 8,
    label: 'Orçamento Aprovado',
    shortLabel: 'Valor Aprovado',
    ownerRole: 'DESIGN',
    stageGroup: 'DESIGN',
    color: 'emerald',
    description: 'Cliente aprovou o orçamento. Emitir ordem final para a clicheria.',
  },
  [STATUSES.EM_PRODUCAO_CLICHE]: {
    key: STATUSES.EM_PRODUCAO_CLICHE,
    step: 9,
    label: 'Em Produção (Clichê)',
    shortLabel: 'Em Produção',
    ownerRole: 'CLICHERIA',
    stageGroup: 'CLICHERIA',
    color: 'cyan',
    description: 'Ordem emitida. Clicheria está fabricando o clichê.',
  },
  [STATUSES.CLICHE_ENTREGUE]: {
    key: STATUSES.CLICHE_ENTREGUE,
    step: 10,
    label: 'Clichê Entregue',
    shortLabel: 'Entregue',
    ownerRole: 'CONCLUIDO',
    stageGroup: 'CONCLUIDO',
    color: 'green',
    description: 'Clichê recebido e conferido na Implasverde. Ciclo concluído.',
  },
  [STATUSES.CANCELADO]: {
    key: STATUSES.CANCELADO,
    step: 0,
    label: 'Cancelado',
    shortLabel: 'Cancelado',
    ownerRole: 'CANCELADO',
    stageGroup: 'CANCELADO',
    color: 'gray',
    description: 'Pedido cancelado.',
  },
};

const VALID_TRANSITIONS = {
  [STATUSES.PEDIDO_RECEBIDO]: [STATUSES.EM_CRIACAO_ARTE, STATUSES.CANCELADO],
  [STATUSES.EM_CRIACAO_ARTE]: [STATUSES.AGUARDANDO_APROVACAO_ARTE, STATUSES.PEDIDO_RECEBIDO, STATUSES.CANCELADO],
  [STATUSES.AGUARDANDO_APROVACAO_ARTE]: [
    STATUSES.ARTE_APROVADA,
    STATUSES.AJUSTE_ARTE_SOLICITADO,
    STATUSES.CANCELADO,
  ],
  [STATUSES.AJUSTE_ARTE_SOLICITADO]: [STATUSES.EM_CRIACAO_ARTE, STATUSES.CANCELADO],
  [STATUSES.ARTE_APROVADA]: [STATUSES.AGUARDANDO_ORCAMENTO_CLICHERIA, STATUSES.CANCELADO],
  [STATUSES.AGUARDANDO_ORCAMENTO_CLICHERIA]: [STATUSES.ORCAMENTO_RECEBIDO, STATUSES.CANCELADO],
  [STATUSES.ORCAMENTO_RECEBIDO]: [STATUSES.AGUARDANDO_APROVACAO_ORCAMENTO, STATUSES.CANCELADO],
  [STATUSES.AGUARDANDO_APROVACAO_ORCAMENTO]: [
    STATUSES.ORCAMENTO_APROVADO,
    STATUSES.ORCAMENTO_RECUSADO,
    STATUSES.CANCELADO,
  ],
  [STATUSES.ORCAMENTO_RECUSADO]: [STATUSES.AGUARDANDO_ORCAMENTO_CLICHERIA, STATUSES.CANCELADO],
  [STATUSES.ORCAMENTO_APROVADO]: [STATUSES.EM_PRODUCAO_CLICHE, STATUSES.CANCELADO],
  [STATUSES.EM_PRODUCAO_CLICHE]: [STATUSES.CLICHE_ENTREGUE, STATUSES.CANCELADO],
  [STATUSES.CLICHE_ENTREGUE]: [],
  [STATUSES.CANCELADO]: [],
};

function formatBRL(value) {
  const num = Number(value || 0);
  return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function validateAndApplyTransition(order, payload) {
  const { to_status, actor_role, actor_name, comment } = payload;

  if (!to_status || !STATUS_META[to_status]) {
    return { error: `Status de destino inválido: ${to_status}` };
  }

  const allowed = VALID_TRANSITIONS[order.status] || [];
  if (!allowed.includes(to_status)) {
    return {
      error: `Transição não permitida: ${order.status} → ${to_status}.`,
    };
  }

  const trimmedComment = (comment || '').trim();
  const updates = {};

  if (to_status === STATUSES.CANCELADO && !trimmedComment) {
    return { error: 'Informe o motivo do cancelamento.' };
  }

  if (to_status === STATUSES.AGUARDANDO_APROVACAO_ARTE) {
    const nextArtUrl = (payload.art_url ?? order.art_preview_url ?? order.art_url ?? '').trim();
    if (!nextArtUrl) {
      return { error: 'Anexe uma arte antes de enviar o pedido para aprovação do cliente.' };
    }
    updates.art_url = nextArtUrl;
    if (!order.art_preview_url) {
      updates.art_preview_url = nextArtUrl;
    }
    if (payload.art_notes !== undefined) {
      updates.art_notes = String(payload.art_notes).trim();
    }
  }

  if (to_status === STATUSES.AJUSTE_ARTE_SOLICITADO && !trimmedComment) {
    return { error: 'Descreva os ajustes desejados na arte.' };
  }

  if (
    order.status === STATUSES.AJUSTE_ARTE_SOLICITADO &&
    to_status === STATUSES.EM_CRIACAO_ARTE
  ) {
    updates.art_version = (order.art_version || 1) + 1;
  }

  if (to_status === STATUSES.EM_CRIACAO_ARTE) {
    if (payload.actor_id) updates.assigned_designer_id = payload.actor_id;
    updates.assigned_designer_name = (actor_name || 'Equipe Implasverde').trim();
  }

  if (order.status === STATUSES.EM_CRIACAO_ARTE && to_status === STATUSES.PEDIDO_RECEBIDO) {
    updates.assigned_designer_id = null;
    updates.assigned_designer_name = '';
  }

  if (to_status === STATUSES.AGUARDANDO_ORCAMENTO_CLICHERIA) {
    const clicheriaName = (payload.clicheria_name ?? order.clicheria_name ?? '').trim();
    const clicheriaEmail = (payload.clicheria_email ?? order.clicheria_email ?? '').trim();
    if (!clicheriaName) {
      return { error: 'Informe o nome da clicheria para solicitar o orçamento.' };
    }
    if (!clicheriaEmail) {
      return { error: 'Informe o e-mail da clicheria para solicitar o orçamento.' };
    }
    if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(clicheriaEmail)) {
      return { error: 'E-mail da clicheria inválido. Use o formato nome@empresa.com.br.' };
    }
    updates.clicheria_name = clicheriaName;
    if (clicheriaEmail) updates.clicheria_email = clicheriaEmail;
  }

  if (to_status === STATUSES.ORCAMENTO_RECEBIDO) {
    const val = Number(payload.quote_value_brl ?? order.quote_value_brl);
    const days = Number(payload.quote_lead_time_days ?? order.quote_lead_time_days);
    if (!Number.isFinite(val) || val <= 0) {
      return { error: 'Informe um valor de orçamento válido (maior que zero).' };
    }
    if (!Number.isFinite(days) || days <= 0) {
      return { error: 'Informe o prazo de produção em dias (maior que zero).' };
    }
    updates.quote_value_brl = Math.round(val * 100) / 100;
    updates.quote_lead_time_days = Math.round(days);
    if (payload.quote_notes !== undefined) {
      updates.quote_notes = String(payload.quote_notes).trim();
    }
    if (payload.quote_attachment !== undefined) {
      updates.quote_attachment = payload.quote_attachment;
    }
  }

  if (to_status === STATUSES.ORCAMENTO_RECUSADO && !trimmedComment) {
    return { error: 'Informe o motivo da recusa do orçamento.' };
  }

  if (to_status === STATUSES.CLICHE_ENTREGUE && payload.delivery_tracking !== undefined) {
    updates.delivery_tracking = String(payload.delivery_tracking).trim();
  }

  const now = new Date().toISOString();
  const updatedOrder = {
    ...order,
    ...updates,
    status: to_status,
    updated_at: now,
  };

  let defaultComment = STATUS_META[to_status].description;
  if (to_status === STATUSES.EM_CRIACAO_ARTE) {
    defaultComment = `${(actor_name || 'Equipe Implasverde').trim()} está desenvolvendo o layout da sacola`;
  } else if (order.status === STATUSES.EM_CRIACAO_ARTE && to_status === STATUSES.PEDIDO_RECEBIDO) {
    defaultComment = `${(actor_name || 'Equipe Implasverde').trim()} desassumiu o pedido e devolveu para a fila.`;
  }

  const event = {
    id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    order_id: order.id,
    actor_role: actor_role || 'DESIGN',
    actor_name: (actor_name || 'Equipe Implasverde').trim(),
    from_status: order.status,
    to_status,
    comment: trimmedComment || defaultComment,
    created_at: now,
  };

  return { updatedOrder, event };
}

function cleanPhone(phone) {
  return String(phone || '').replace(/\D/g, '');
}

const MAILTO_MAX_BODY = 1400;

function buildMailto(to, subject, body) {
  const normalized = String(body || '').replace(/\r\n|\r|\n/g, '\n');
  let text = normalized;
  if (text.length > MAILTO_MAX_BODY) {
    text = text.slice(0, MAILTO_MAX_BODY).replace(/\s+\S*$/, '') + '\n\n[...] (texto completo disponível em "Copiar texto")';
  }
  const crlfBody = text.replace(/\n/g, '\r\n');
  const addr = String(to || '')
    .split(/[;,]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => encodeURIComponent(s).replace(/%40/g, '@'))
    .join(',');
  return `mailto:${addr}?subject=${encodeURIComponent(subject || '')}&body=${encodeURIComponent(crlfBody)}`;
}

function buildWhatsApp(phone, text) {
  const digits = cleanPhone(phone);
  const encoded = encodeURIComponent(text);
  return digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

function generateDrafts(order, baseUrl = 'http://localhost:5173') {
  const clientLink = `${baseUrl}/aprovacao/${order.client_token}`;
  const supplierLink = `${baseUrl}/fornecedor/${order.supplier_token}`;
  const orderCodeLabel = order.code || 'Aguardando código';
  const drafts = [];

  if (order.status === STATUSES.AGUARDANDO_APROVACAO_ARTE) {
    const subject = `[Implasverde] Aprovação de Arte v${order.art_version} - Pedido ${orderCodeLabel} (${order.client_name})`;
    const body =
      `Olá ${order.client_name},\n\n` +
      `A arte (versão v${order.art_version}) da sua sacola personalizada está pronta para revisão!\n\n` +
      `• Pedido: ${orderCodeLabel}\n` +
      `• Modelo: ${order.bag_type} (${order.dimensions})\n` +
      `• Material: ${order.material}\n` +
      `• Impressão: ${order.print_colors}\n` +
      `• Peso: ${Number(order.quantity).toLocaleString('pt-BR')} kg\n` +
      (order.art_notes ? `• Observações do Design: ${order.art_notes}\n` : '') +
      `\nAcesse o link abaixo para visualizar a arte e clicar em Aprovar ou Solicitar Ajuste (não precisa de senha):\n` +
      `${clientLink}\n\n` +
      `Atenciosamente,\nEquipe Design & Marketing — Implasverde`;

    drafts.push({
      id: 'client_art_approval',
      targetRole: 'CLIENTE',
      targetLabel: `Cliente (${order.client_name})`,
      title: 'Enviar Arte para Aprovação do Cliente',
      subject,
      body,
      to: order.client_email,
      phone: order.client_phone,
      link: clientLink,
      mailtoUrl: buildMailto(order.client_email, subject, body),
      whatsappUrl: buildWhatsApp(order.client_phone, body),
    });
  }

  if (order.status === STATUSES.AGUARDANDO_ORCAMENTO_CLICHERIA) {
    const subject = `[Implasverde] Solicitação de Orçamento de Clichê - ${orderCodeLabel} (${order.client_name})`;
    const body =
      `Olá equipe ${order.clicheria_name || 'da Clicheria'},\n\n` +
      `Solicitamos orçamento para confecção de clichê referente ao pedido ${orderCodeLabel} (arte v${order.art_version} já aprovada pelo cliente):\n\n` +
      `• Cliente: ${order.client_name}\n` +
      `• Tipo de Sacola: ${order.bag_type}\n` +
      `• Dimensões: ${order.dimensions}\n` +
      `• Material: ${order.material}\n` +
      `• Cores de Impressão: ${order.print_colors}\n` +
      (order.art_notes ? `• Detalhes Técnicos: ${order.art_notes}\n` : '') +
      `\nPor favor, informe o valor e o prazo de produção diretamente no link abaixo (sem login):\n` +
      `${supplierLink}\n\n` +
      `Obrigado,\nImplasverde`;

    drafts.push({
      id: 'supplier_quote_request',
      targetRole: 'CLICHERIA',
      targetLabel: `Clicheria (${order.clicheria_name || 'Fornecedor'})`,
      title: 'Solicitar Orçamento à Clicheria',
      subject,
      body,
      to: order.clicheria_email,
      phone: '',
      link: supplierLink,
      mailtoUrl: buildMailto(order.clicheria_email, subject, body),
      whatsappUrl: buildWhatsApp('', body),
    });
  }

  if (order.status === STATUSES.AGUARDANDO_APROVACAO_ORCAMENTO) {
    const quoteAttachmentLine =
      order.quote_attachment && order.quote_attachment.url
        ? `• Orçamento Anexo: ${baseUrl}${order.quote_attachment.url}\n`
        : '';
    const subject = `[Implasverde] Aprovação de Orçamento do Clichê - ${orderCodeLabel}`;
    const body =
      `Olá ${order.client_name},\n\n` +
      `Recebemos o orçamento do clichê para produção da sua sacola (${orderCodeLabel}):\n\n` +
      `• Valor do Clichê: ${formatBRL(order.quote_value_brl)}\n` +
      `• Prazo de Produção do Clichê: ${order.quote_lead_time_days} dias úteis\n` +
      (order.quote_notes ? `• Especificação: ${order.quote_notes}\n` : '') +
      quoteAttachmentLine +
      `\nPara autorizar a produção imediatamente, acesse o link abaixo e clique em Aprovar Orçamento:\n` +
      `${clientLink}\n\n` +
      `Atenciosamente,\nEquipe Implasverde`;

    drafts.push({
      id: 'client_quote_approval',
      targetRole: 'CLIENTE',
      targetLabel: `Cliente (${order.client_name})`,
      title: 'Enviar Orçamento para Aprovação do Cliente',
      subject,
      body,
      to: order.client_email,
      phone: order.client_phone,
      link: clientLink,
      mailtoUrl: buildMailto(order.client_email, subject, body),
      whatsappUrl: buildWhatsApp(order.client_phone, body),
    });
  }

  if (order.status === STATUSES.EM_PRODUCAO_CLICHE) {
    const subject = `[Implasverde] ORDEM DE PRODUÇÃO APROVADA - ${orderCodeLabel} (${order.client_name})`;
    const body =
      `Olá equipe ${order.clicheria_name || 'da Clicheria'},\n\n` +
      `O orçamento do pedido ${orderCodeLabel} foi APROVADO pelo cliente. Autorizamos a produção imediata do clichê!\n\n` +
      `• Valor Aprovado: ${formatBRL(order.quote_value_brl)}\n` +
      `• Prazo Combinado: ${order.quote_lead_time_days} dias úteis\n` +
      `• Sacola: ${order.bag_type} (${order.dimensions}) — ${order.print_colors}\n` +
      `• Arte Aprovada: Versão v${order.art_version}\n\n` +
      `Assim que o clichê for despachado/entregue, por favor confirme no portal:\n` +
      `${supplierLink}\n\n` +
      `Obrigado,\nEquipe Implasverde`;

    drafts.push({
      id: 'supplier_production_order',
      targetRole: 'CLICHERIA',
      targetLabel: `Clicheria (${order.clicheria_name || 'Fornecedor'})`,
      title: 'Ordem de Produção Final para Clicheria',
      subject,
      body,
      to: order.clicheria_email,
      phone: '',
      link: supplierLink,
      mailtoUrl: buildMailto(order.clicheria_email, subject, body),
      whatsappUrl: buildWhatsApp('', body),
    });
  }

  if (order.status === STATUSES.CLICHE_ENTREGUE) {
    const subject = `[Implasverde] Clichê Recebido - Pedido ${orderCodeLabel} pronto para impressão`;
    const body =
      `Olá ${order.commercial_owner || 'Comercial'},\n\n` +
      `O clichê do pedido ${orderCodeLabel} (${order.client_name}) foi recebido e conferido na Implasverde` +
      (order.delivery_tracking ? ` (${order.delivery_tracking})` : '') +
      `.\n\nO pedido está liberado para programação de máquina/produção das sacolas!`;

    drafts.push({
      id: 'internal_cliche_delivered',
      targetRole: 'COMERCIAL',
      targetLabel: `Comercial (${order.commercial_owner || 'Interno'})`,
      title: 'Avisar Comercial: Clichê Recebido',
      subject,
      body,
      to: '',
      phone: '',
      link: clientLink,
      mailtoUrl: buildMailto('', subject, body),
      whatsappUrl: buildWhatsApp('', body),
    });
  }

  return drafts;
}

module.exports = {
  STATUSES,
  STATUS_META,
  VALID_TRANSITIONS,
  validateAndApplyTransition,
  generateDrafts,
};
