import type { Order, OrderStatus } from '../types';

const CLIENT_SLA_STATUSES: OrderStatus[] = [
  'AGUARDANDO_APROVACAO_ARTE',
  'AGUARDANDO_APROVACAO_ORCAMENTO',
];

const CLICHERIA_SLA_STATUSES: OrderStatus[] = [
  'AGUARDANDO_ORCAMENTO_CLICHERIA',
  'EM_PRODUCAO_CLICHE',
];

export interface OrderSlaInfo {
  isDelayed: boolean;
  hoursInStage: number;
  thresholdHours: number | null;
  stageDurationLabel: string;
  badgeLabel: string;
  reason: string;
}

export function formatDurationHours(hours: number): string {
  const rounded = Math.max(0, Math.floor(hours));
  if (rounded < 24) return `${rounded}h`;
  const days = Math.floor(rounded / 24);
  const rem = rounded % 24;
  return rem > 0 ? `${days}d ${rem}h` : `${days}d`;
}

export function getOrderSlaInfo(order: Pick<Order, 'status' | 'updated_at'>): OrderSlaInfo {
  const updatedMs = new Date(order.updated_at).getTime();
  const hoursInStage = Number.isFinite(updatedMs)
    ? Math.max(0, (Date.now() - updatedMs) / (1000 * 60 * 60))
    : 0;
  const stageDurationLabel = formatDurationHours(hoursInStage);

  if (CLIENT_SLA_STATUSES.includes(order.status)) {
    const thresholdHours = 48;
    const isDelayed = hoursInStage > thresholdHours;
    return {
      isDelayed,
      hoursInStage,
      thresholdHours,
      stageDurationLabel,
      badgeLabel: `SLA • ${stageDurationLabel}`,
      reason: `Aguardando cliente há ${stageDurationLabel} (limite: 48h)`,
    };
  }

  if (CLICHERIA_SLA_STATUSES.includes(order.status)) {
    const thresholdHours = 72;
    const isDelayed = hoursInStage > thresholdHours;
    return {
      isDelayed,
      hoursInStage,
      thresholdHours,
      stageDurationLabel,
      badgeLabel: `SLA • ${stageDurationLabel}`,
      reason: `Aguardando clicheria há ${stageDurationLabel} (limite: 72h)`,
    };
  }

  return {
    isDelayed: false,
    hoursInStage,
    thresholdHours: null,
    stageDurationLabel,
    badgeLabel: '',
    reason: '',
  };
}
