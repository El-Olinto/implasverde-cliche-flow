import type { OrderStatus } from '../types';

const BADGE_STYLES: Record<OrderStatus, { label: string; classes: string }> = {
  PEDIDO_RECEBIDO: {
    label: '1. Pedido Recebido',
    classes:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/80 dark:text-slate-200 dark:border-slate-700',
  },
  EM_CRIACAO_ARTE: {
    label: '2. Em Criação de Arte',
    classes:
      'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800',
  },
  AGUARDANDO_APROVACAO_ARTE: {
    label: '3. Aguardando Cliente (Arte)',
    classes:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  },
  AJUSTE_ARTE_SOLICITADO: {
    label: 'Ajuste de Arte Solicitado',
    classes:
      'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800',
  },
  ARTE_APROVADA: {
    label: '4. Arte Aprovada',
    classes:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  },
  AGUARDANDO_ORCAMENTO_CLICHERIA: {
    label: '5. Cotando na Clicheria',
    classes:
      'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800',
  },
  ORCAMENTO_RECEBIDO: {
    label: '6. Orçamento Recebido',
    classes:
      'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800',
  },
  AGUARDANDO_APROVACAO_ORCAMENTO: {
    label: '7. Aguardando Cliente (Valor)',
    classes:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  },
  ORCAMENTO_RECUSADO: {
    label: 'Orçamento Recusado',
    classes:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
  },
  ORCAMENTO_APROVADO: {
    label: '8. Orçamento Aprovado',
    classes:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  },
  EM_PRODUCAO_CLICHE: {
    label: '9. Em Produção (Clichê)',
    classes:
      'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-800',
  },
  CLICHE_ENTREGUE: {
    label: '10. Clichê Entregue',
    classes:
      'bg-green-100 text-green-800 border-green-300 dark:bg-[#99F90C]/20 dark:text-[#99F90C] dark:border-[#99F90C]/40',
  },
  CANCELADO: {
    label: 'Cancelado',
    classes:
      'bg-gray-100 text-gray-500 border-gray-200 dark:bg-slate-800/60 dark:text-slate-400 dark:border-slate-700',
  },
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  const info = BADGE_STYLES[status] || {
    label: status,
    classes:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/80 dark:text-slate-200 dark:border-slate-700',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${info.classes}`}
    >
      {info.label}
    </span>
  );
}
