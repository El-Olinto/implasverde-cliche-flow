import type { OrderStatus } from '../types';

const BADGE_STYLES: Record<OrderStatus, { label: string; classes: string }> = {
  PEDIDO_RECEBIDO: {
    label: '1. Pedido Recebido',
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  EM_CRIACAO_ARTE: {
    label: '2. Em Criação de Arte',
    classes: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  AGUARDANDO_APROVACAO_ARTE: {
    label: '3. Aguardando Cliente (Arte)',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  AJUSTE_ARTE_SOLICITADO: {
    label: 'Ajuste de Arte Solicitado',
    classes: 'bg-orange-50 text-orange-700 border-orange-200',
  },
  ARTE_APROVADA: {
    label: '4. Arte Aprovada',
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  AGUARDANDO_ORCAMENTO_CLICHERIA: {
    label: '5. Cotando na Clicheria',
    classes: 'bg-purple-50 text-purple-700 border-purple-200',
  },
  ORCAMENTO_RECEBIDO: {
    label: '6. Orçamento Recebido',
    classes: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  AGUARDANDO_APROVACAO_ORCAMENTO: {
    label: '7. Aguardando Cliente (Valor)',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  ORCAMENTO_RECUSADO: {
    label: 'Orçamento Recusado',
    classes: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  ORCAMENTO_APROVADO: {
    label: '8. Orçamento Aprovado',
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  EM_PRODUCAO_CLICHE: {
    label: '9. Em Produção (Clichê)',
    classes: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  },
  CLICHE_ENTREGUE: {
    label: '10. Clichê Entregue',
    classes: 'bg-green-100 text-green-800 border-green-300',
  },
  CANCELADO: {
    label: 'Cancelado',
    classes: 'bg-gray-100 text-gray-500 border-gray-200',
  },
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  const info = BADGE_STYLES[status] || {
    label: status,
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${info.classes}`}
    >
      {info.label}
    </span>
  );
}
