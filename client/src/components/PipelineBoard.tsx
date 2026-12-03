import type { Order } from '../types';
import { StatusBadge } from './StatusBadge';
import { formatBRL, formatDateTime } from '../api';
import { ArrowRight, Clock, Palette, UserCheck, Factory, CheckCircle2 } from 'lucide-react';

interface PipelineBoardProps {
  orders: Order[];
  viewMode: 'kanban' | 'table';
  onSelectOrder: (order: Order) => void;
}

const KANBAN_COLUMNS = [
  {
    id: 'ENTRADA_ARTE',
    title: '1. Entrada & Design',
    icon: Palette,
    accent: 'border-t-blue-500',
    statuses: ['PEDIDO_RECEBIDO', 'EM_CRIACAO_ARTE', 'AJUSTE_ARTE_SOLICITADO'],
  },
  {
    id: 'APROVACAO_ARTE',
    title: '2. Aprovação Arte (Cliente)',
    icon: UserCheck,
    accent: 'border-t-amber-500',
    statuses: ['AGUARDANDO_APROVACAO_ARTE', 'ARTE_APROVADA'],
  },
  {
    id: 'COTACAO_CLICHERIA',
    title: '3. Cotação & Valor',
    icon: Clock,
    accent: 'border-t-purple-500',
    statuses: [
      'AGUARDANDO_ORCAMENTO_CLICHERIA',
      'ORCAMENTO_RECEBIDO',
      'AGUARDANDO_APROVACAO_ORCAMENTO',
      'ORCAMENTO_RECUSADO',
    ],
  },
  {
    id: 'PRODUCAO_ENTREGA',
    title: '4. Produção & Entrega',
    icon: Factory,
    accent: 'border-t-emerald-500',
    statuses: ['ORCAMENTO_APROVADO', 'EM_PRODUCAO_CLICHE', 'CLICHE_ENTREGUE'],
  },
];

export function PipelineBoard({ orders, viewMode, onSelectOrder }: PipelineBoardProps) {
  if (viewMode === 'table') {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <th className="py-3.5 px-4">Pedido / Clichê</th>
                <th className="py-3.5 px-4">Cliente</th>
                <th className="py-3.5 px-4">Especificação</th>
                <th className="py-3.5 px-4">Status Atual</th>
                <th className="py-3.5 px-4">Orçamento</th>
                <th className="py-3.5 px-4">Atualizado</th>
                <th className="py-3.5 px-4 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    Nenhum pedido encontrado com os filtros atuais.
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr
                    key={order.id}
                    onClick={() => onSelectOrder(order)}
                    className="hover:bg-slate-50/80 cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{order.code}</div>
                      {order.cliche_code && (
                        <div className="text-[11px] font-mono text-emerald-700">
                          {order.cliche_code}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-900">{order.client_name}</div>
                      <div className="text-xs text-slate-500">{order.commercial_owner}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-slate-700">{order.bag_type}</div>
                      <div className="text-xs text-slate-500">
                        {order.dimensions} • {order.print_colors}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={order.status} />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-800">
                        {formatBRL(order.quote_value_brl)}
                      </div>
                      {order.quote_lead_time_days && (
                        <div className="text-xs text-slate-500">
                          {order.quote_lead_time_days} dias úteis
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500">
                      {formatDateTime(order.updated_at)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800">
                        Abrir <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
      {KANBAN_COLUMNS.map((col) => {
        const Icon = col.icon;
        const colOrders = orders.filter((o) => col.statuses.includes(o.status));
        return (
          <div
            key={col.id}
            className={`bg-slate-100/80 rounded-2xl border border-slate-200 border-t-4 ${col.accent} flex flex-col min-h-[380px]`}
          >
            <div className="px-4 py-3 flex items-center justify-between border-b border-slate-200/80 bg-white/70 rounded-t-xl">
              <div className="flex items-center gap-2">
                <Icon className="w-4 h-4 text-slate-600" />
                <h3 className="text-sm font-bold text-slate-800">{col.title}</h3>
              </div>
              <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-200/80 text-slate-700">
                {colOrders.length}
              </span>
            </div>

            <div className="p-3 space-y-3 flex-1">
              {colOrders.length === 0 ? (
                <div className="h-28 flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-300 rounded-xl">
                  Nenhum pedido nesta etapa
                </div>
              ) : (
                colOrders.map((order) => (
                  <div
                    key={order.id}
                    onClick={() => onSelectOrder(order)}
                    className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs hover:shadow-md hover:border-emerald-300 cursor-pointer transition-all group"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-xs font-bold text-slate-500">{order.code}</span>
                      {order.cliche_code && (
                        <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-100">
                          {order.cliche_code}
                        </span>
                      )}
                    </div>

                    <h4 className="font-bold text-slate-900 text-sm group-hover:text-emerald-700 transition-colors">
                      {order.client_name}
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                      {order.bag_type} • {order.dimensions}
                    </p>

                    <div className="mt-3">
                      <StatusBadge status={order.status} />
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                      <span>Arte v{order.art_version}</span>
                      {order.quote_value_brl ? (
                        <span className="font-semibold text-slate-700">
                          {formatBRL(order.quote_value_brl)}
                        </span>
                      ) : (
                        <span>{order.quantity.toLocaleString('pt-BR')} un.</span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
