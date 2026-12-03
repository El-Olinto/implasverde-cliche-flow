import { useState } from 'react';
import type { Order } from '../types';
import { StatusBadge } from './StatusBadge';
import { formatBRL, formatDateTime } from '../api';
import { ArrowRight, Clock, Palette, UserCheck, Factory, AlertTriangle, Trash2 } from 'lucide-react';
import { getOrderSlaInfo } from '../utils/sla';

interface PipelineBoardProps {
  orders: Order[];
  viewMode: 'kanban' | 'table';
  onSelectOrder: (order: Order) => void;
  canDeleteOrder?: boolean;
  onDeleteOrder?: (order: Order) => void;
}

const KANBAN_COLUMNS = [
  {
    id: 'ENTRADA_ARTE',
    title: '1. Entrada & Design',
    shortTitle: '1. Design',
    icon: Palette,
    accent: 'border-t-blue-500',
    statuses: ['PEDIDO_RECEBIDO', 'EM_CRIACAO_ARTE', 'AJUSTE_ARTE_SOLICITADO'],
  },
  {
    id: 'APROVACAO_ARTE',
    title: '2. Aprovação Arte (Cliente)',
    shortTitle: '2. Aprovação',
    icon: UserCheck,
    accent: 'border-t-amber-500',
    statuses: ['AGUARDANDO_APROVACAO_ARTE', 'ARTE_APROVADA'],
  },
  {
    id: 'COTACAO_CLICHERIA',
    title: '3. Cotação & Valor',
    shortTitle: '3. Cotação',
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
    shortTitle: '4. Produção',
    icon: Factory,
    accent: 'border-t-emerald-500',
    statuses: ['ORCAMENTO_APROVADO', 'EM_PRODUCAO_CLICHE', 'CLICHE_ENTREGUE'],
  },
];

function OrderCard({ order, onSelectOrder }: { order: Order; onSelectOrder: (o: Order) => void }) {
  const sla = getOrderSlaInfo(order);
  return (
    <button
      type="button"
      onClick={() => onSelectOrder(order)}
      className={`w-full text-left min-h-[44px] bg-white dark:bg-[#0F2414] rounded-xl p-3.5 border shadow-xs hover:shadow-md cursor-pointer transition-all group ${
        sla.isDelayed
          ? 'border-rose-300 dark:border-rose-700/80 hover:border-rose-400'
          : 'border-slate-200 dark:border-[#1D3B24] hover:border-emerald-300 dark:hover:border-[#00A63C]'
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-xs font-bold text-slate-500 dark:text-[#9DB8A3]">
          {order.client_code
            ? `${order.client_code}${order.code ? ` • ${order.code}` : ''}`
            : order.code || 'Aguardando código'}
        </span>
        <div className="flex items-center gap-1.5 flex-wrap justify-end">
          {sla.isDelayed && (
            <span
              title={sla.reason}
              className="inline-flex items-center gap-1 text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
            >
              <AlertTriangle className="w-3 h-3" /> {sla.badgeLabel}
            </span>
          )}
          {order.cliche_code && (
            <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-[#08140B] text-emerald-700 dark:text-[#99F90C] border border-emerald-100 dark:border-[#1D3B24]">
              {order.cliche_code}
            </span>
          )}
        </div>
      </div>

      <h4 className="font-bold text-slate-900 dark:text-[#F2F7F3] text-sm group-hover:text-emerald-700 dark:group-hover:text-[#99F90C] transition-colors">
        {order.client_name}
      </h4>
      {(order.client_store || order.client_company) && (
        <p className="text-[11px] font-semibold text-emerald-700 dark:text-[#99F90C] line-clamp-1">
          {order.client_store || order.client_company}
        </p>
      )}
      <p className="text-xs text-slate-500 dark:text-[#9DB8A3] mt-0.5 line-clamp-1">
        {order.bag_type} • {order.dimensions}
      </p>

      <div className="mt-3">
        <StatusBadge status={order.status} />
      </div>

      <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-[#1D3B24] flex items-center justify-between text-[11px] text-slate-500 dark:text-[#9DB8A3]">
        <span>Arte v{order.art_version}</span>
        {order.quote_value_brl ? (
          <span className="font-semibold text-slate-700 dark:text-[#F2F7F3]">
            {formatBRL(order.quote_value_brl)}
          </span>
        ) : (
          <span>{order.quantity.toLocaleString('pt-BR')} kg</span>
        )}
      </div>
    </button>
  );
}

export function PipelineBoard({
  orders,
  viewMode,
  onSelectOrder,
  canDeleteOrder = false,
  onDeleteOrder,
}: PipelineBoardProps) {
  const [mobileStageId, setMobileStageId] = useState(KANBAN_COLUMNS[0].id);

  if (viewMode === 'table') {
    return (
      <div className="bg-white dark:bg-[#0F2414] rounded-2xl border border-slate-200 dark:border-[#1D3B24] shadow-xs overflow-hidden">
        {/* Mobile (< md) card list */}
        <div className="md:hidden divide-y divide-slate-100 dark:divide-[#1D3B24]">
          {orders.length === 0 ? (
            <div className="py-10 px-4 text-center text-sm text-slate-400 dark:text-[#9DB8A3]">
              Nenhum pedido encontrado com os filtros atuais.
            </div>
          ) : (
            orders.map((order) => {
              const sla = getOrderSlaInfo(order);
              return (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => onSelectOrder(order)}
                  className="w-full text-left p-4 hover:bg-slate-50/80 dark:hover:bg-[#132D19] transition-colors space-y-2 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                      <span className="text-xs font-bold text-slate-900 dark:text-[#F2F7F3]">
                        {order.client_code
                          ? `${order.client_code}${order.code ? ` • ${order.code}` : ''}`
                          : order.code || 'Aguardando código'}
                      </span>
                      {order.cliche_code && (
                        <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-[#08140B] text-emerald-700 dark:text-[#99F90C]">
                          {order.cliche_code}
                        </span>
                      )}
                    </div>
                    {sla.isDelayed && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 shrink-0">
                        <AlertTriangle className="w-3 h-3" /> {sla.badgeLabel}
                      </span>
                    )}
                  </div>
                  <div>
                    <div className="font-bold text-sm text-slate-900 dark:text-[#F2F7F3]">
                      {order.client_name}
                      {(order.client_store || order.client_company) && (
                        <span className="block text-[11px] font-semibold text-emerald-700 dark:text-[#99F90C]">
                          {order.client_store || order.client_company}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-[#9DB8A3]">
                      {order.bag_type} • {order.dimensions}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <StatusBadge status={order.status} />
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-semibold text-emerald-700 dark:text-[#99F90C] inline-flex items-center gap-1">
                        {order.quote_value_brl ? formatBRL(order.quote_value_brl) : `${order.quantity.toLocaleString('pt-BR')} kg`}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                      {canDeleteOrder && onDeleteOrder && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteOrder(order);
                          }}
                          title="Apagar pedido"
                          aria-label="Apagar pedido"
                          className="p-1.5 rounded-full border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Desktop (>= md) table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#08140B] border-b border-slate-200 dark:border-[#1D3B24] text-xs font-semibold text-slate-500 dark:text-[#9DB8A3] uppercase tracking-wider">
                <th className="py-3.5 px-4">Pedido / Clichê</th>
                <th className="py-3.5 px-4">Cliente</th>
                <th className="py-3.5 px-4">Especificação</th>
                <th className="py-3.5 px-4">Status Atual</th>
                <th className="py-3.5 px-4">Orçamento</th>
                <th className="py-3.5 px-4">Atualizado</th>
                <th className="py-3.5 px-4 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1D3B24] text-sm">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400 dark:text-[#9DB8A3]">
                    Nenhum pedido encontrado com os filtros atuais.
                  </td>
                </tr>
              ) : (
                orders.map((order) => {
                  const sla = getOrderSlaInfo(order);
                  return (
                  <tr
                    key={order.id}
                    onClick={() => onSelectOrder(order)}
                    className="hover:bg-slate-50/80 dark:hover:bg-[#132D19] cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-slate-900 dark:text-[#F2F7F3]">
                          {order.client_code
                            ? `${order.client_code}${order.code ? ` • ${order.code}` : ''}`
                            : order.code || 'Aguardando código'}
                        </span>
                        {sla.isDelayed && (
                          <span
                            title={sla.reason}
                            className="inline-flex items-center gap-1 text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
                          >
                            <AlertTriangle className="w-3 h-3" /> {sla.badgeLabel}
                          </span>
                        )}
                      </div>
                      {order.cliche_code && (
                        <div className="text-[11px] font-mono text-emerald-700 dark:text-[#99F90C]">
                          {order.cliche_code}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-900 dark:text-[#F2F7F3]">{order.client_name}</div>
                      {(order.client_store || order.client_company) && (
                        <div className="text-xs font-semibold text-emerald-700 dark:text-[#99F90C]">
                          {order.client_store || order.client_company}
                        </div>
                      )}
                      <div className="text-xs text-slate-500 dark:text-[#9DB8A3]">{order.commercial_owner}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-slate-700 dark:text-[#F2F7F3]">{order.bag_type}</div>
                      <div className="text-xs text-slate-500 dark:text-[#9DB8A3]">
                        {order.dimensions} • {order.print_colors}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={order.status} />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-800 dark:text-[#F2F7F3]">
                        {formatBRL(order.quote_value_brl)}
                      </div>
                      {order.quote_lead_time_days && (
                        <div className="text-xs text-slate-500 dark:text-[#9DB8A3]">
                          {order.quote_lead_time_days} dias úteis
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500 dark:text-[#9DB8A3]">
                      {formatDateTime(order.updated_at)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <button
                          type="button"
                          className="min-h-[44px] inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-[#99F90C] hover:text-emerald-800"
                        >
                          Abrir <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        {canDeleteOrder && onDeleteOrder && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteOrder(order);
                            }}
                            title="Apagar pedido"
                            aria-label="Apagar pedido"
                            className="p-2 rounded-full border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  const activeMobileCol = KANBAN_COLUMNS.find((c) => c.id === mobileStageId) || KANBAN_COLUMNS[0];
  const mobileColOrders = orders.filter((o) => activeMobileCol.statuses.includes(o.status));

  return (
    <>
      {/* Mobile (< 768px): Horizontal scrollable stage pills + stacked full-width touch cards */}
      <div className="md:hidden space-y-3">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {KANBAN_COLUMNS.map((col) => {
            const Icon = col.icon;
            const count = orders.filter((o) => col.statuses.includes(o.status)).length;
            const isActive = col.id === activeMobileCol.id;
            return (
              <button
                key={col.id}
                type="button"
                onClick={() => setMobileStageId(col.id)}
                className={`min-h-[44px] shrink-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#009C3B] dark:bg-[#00A63C] text-white border-[#009C3B] dark:border-[#00A63C] shadow-xs'
                    : 'bg-white dark:bg-[#0F2414] text-[#4D4D4D] dark:text-[#9DB8A3] border-[#E6E6E6] dark:border-[#1D3B24]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{col.shortTitle}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none ${
                    isActive
                      ? 'bg-[#99F90C] text-[#0E3801]'
                      : 'bg-slate-200 dark:bg-[#08140B] text-slate-700 dark:text-[#F2F7F3]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="space-y-3">
          {mobileColOrders.length === 0 ? (
            <div className="h-28 flex items-center justify-center text-xs text-slate-400 dark:text-[#9DB8A3] bg-white dark:bg-[#0F2414] border border-dashed border-slate-300 dark:border-[#1D3B24] rounded-2xl">
              Nenhum pedido em {activeMobileCol.title}
            </div>
          ) : (
            mobileColOrders.map((order) => (
              <OrderCard key={order.id} order={order} onSelectOrder={onSelectOrder} />
            ))
          )}
        </div>
      </div>

      {/* Desktop (>= 768px): Multi-column Kanban */}
      <div className="hidden md:grid md:grid-cols-2 xl:grid-cols-4 gap-4">
        {KANBAN_COLUMNS.map((col) => {
          const Icon = col.icon;
          const colOrders = orders.filter((o) => col.statuses.includes(o.status));
          return (
            <div
              key={col.id}
              className={`bg-slate-100/80 dark:bg-[#0B1A0F] rounded-2xl border border-slate-200 dark:border-[#1D3B24] border-t-4 ${col.accent} flex flex-col min-h-[380px]`}
            >
              <div className="px-4 py-3 flex items-center justify-between border-b border-slate-200/80 dark:border-[#1D3B24] bg-white/70 dark:bg-[#0F2414] rounded-t-xl">
                <div className="flex items-center gap-2">
                  <Icon className="w-4 h-4 text-slate-600 dark:text-[#99F90C]" />
                  <h3 className="text-sm font-bold text-slate-800 dark:text-[#F2F7F3]">{col.title}</h3>
                </div>
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-200/80 dark:bg-[#08140B] text-slate-700 dark:text-[#F2F7F3]">
                  {colOrders.length}
                </span>
              </div>

              <div className="p-3 space-y-3 flex-1">
                {colOrders.length === 0 ? (
                  <div className="h-28 flex items-center justify-center text-xs text-slate-400 dark:text-[#9DB8A3] border border-dashed border-slate-300 dark:border-[#1D3B24] rounded-xl">
                    Nenhum pedido nesta etapa
                  </div>
                ) : (
                  colOrders.map((order) => (
                    <OrderCard key={order.id} order={order} onSelectOrder={onSelectOrder} />
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
