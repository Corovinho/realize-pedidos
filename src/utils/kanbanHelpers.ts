import { KanbanOrder, KanbanStage } from '../types/kanban';
import { todayISO } from '../data/kanbanSeed';

export function formatBRL(value: number, compact = false): string {
  const clean = Number.isFinite(value) ? value : 0;
  if (compact && Number.isInteger(clean)) {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(clean);
  }
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(clean);
}

export function formatDateShort(isoDate: string): string {
  if (!isoDate) return 'Sem data';
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

export function formatDateFull(isoDate: string): string {
  if (!isoDate) return 'Sem data';
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export interface PaymentStatusInfo {
  kind: 'quitado' | 'sinal_ok' | 'parcial' | 'pendente' | 'sem_valor';
  label: string;
  detailLabel: string;
  percent: number;
  remaining: number;
  halfValue: number;
}

export function getPaymentStatus(order: KanbanOrder): PaymentStatusInfo {
  const total = Math.max(0, order.totalValue || 0);
  const paid = Math.max(0, Math.min(total, order.paidValue || 0));
  const remaining = Math.max(0, Number((total - paid).toFixed(2)));
  const halfValue = Number((total / 2).toFixed(2));
  const percent = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0;

  if (total <= 0) {
    return {
      kind: 'sem_valor',
      label: 'Definir valor',
      detailLabel: 'Clique em Valor Total para informar o preço',
      percent: 0,
      remaining: 0,
      halfValue: 0,
    };
  }

  if (total > 0 && remaining <= 0.5) {
    return {
      kind: 'quitado',
      label: 'Pago 100%',
      detailLabel: 'Pedido totalmente quitado',
      percent: 100,
      remaining: 0,
      halfValue,
    };
  }

  if (paid >= total * 0.49 && paid > 0) {
    return {
      kind: 'sinal_ok',
      label: percent === 50 ? '50% Pago' : `${percent}% Pago`,
      detailLabel: `Sinal recebido • Falta ${formatBRL(remaining)}`,
      percent,
      remaining,
      halfValue,
    };
  }

  if (paid > 0) {
    return {
      kind: 'parcial',
      label: `${percent}% Pago`,
      detailLabel: `Entrada parcial • Falta ${formatBRL(remaining)}`,
      percent,
      remaining,
      halfValue,
    };
  }

  return {
    kind: 'pendente',
    label: 'Falta 50%',
    detailLabel: `Aguardando sinal de ${formatBRL(halfValue)}`,
    percent: 0,
    remaining: total,
    halfValue,
  };
}

export interface DeliveryBadgeInfo {
  label: string;
  tone: 'overdue' | 'today' | 'upcoming' | 'done';
}

export function getDeliveryBadge(dueDate: string, stage: KanbanStage): DeliveryBadgeInfo {
  if (stage === 'entregue') {
    return { label: 'Entregue', tone: 'done' };
  }
  const today = todayISO();
  if (!dueDate) {
    return { label: 'Sem prazo', tone: 'upcoming' };
  }
  if (dueDate < today && stage !== 'pronto') {
    return { label: 'Atrasado', tone: 'overdue' };
  }
  if (dueDate === today) {
    return { label: 'Hoje', tone: 'today' };
  }

  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tIso = `${tomorrowDate.getFullYear()}-${String(tomorrowDate.getMonth() + 1).padStart(2, '0')}-${String(tomorrowDate.getDate()).padStart(2, '0')}`;
  if (dueDate === tIso) {
    return { label: 'Amanhã', tone: 'upcoming' };
  }

  return { label: formatDateShort(dueDate), tone: 'upcoming' };
}

export function buildWhatsAppLink(phone: string, message: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  const clean = digits ? (digits.startsWith('55') && digits.length >= 12 ? digits : `55${digits}`) : '';
  const text = encodeURIComponent(message);
  return clean ? `https://wa.me/${clean}?text=${text}` : `https://wa.me/?text=${text}`;
}

export function buildClientMessage(
  order: KanbanOrder,
  mode: 'sinal' | 'pronto' | 'geral'
): string {
  const pay = getPaymentStatus(order);
  if (mode === 'sinal') {
    return `Olá, *${order.clientName}*! Tudo bem? Aqui é da *Realize Comunicação Visual*.\n\nReferente ao pedido *${order.code} (${order.title})*:\n• Valor total: *${formatBRL(order.totalValue)}*\n• Sinal de 50% para iniciar: *${formatBRL(pay.halfValue)}*\n• Previsão de entrega: *${formatDateFull(order.dueDate)}*\n\nAssim que confirmar o sinal via PIX já colocamos na produção!`;
  }
  if (mode === 'pronto') {
    const saldoTxt =
      pay.remaining > 0
        ? `\n• Saldo restante na entrega: *${formatBRL(pay.remaining)}*`
        : '\n• Pagamento: *100% quitado*';
    return `Olá, *${order.clientName}*! Aqui é da *Realize Comunicação Visual*.\n\nSeu pedido *${order.code} (${order.title})* já está *PRONTO*!${saldoTxt}\n\nPode vir retirar ou combinarmos a entrega!`;
  }
  return `Olá, *${order.clientName}*! Aqui é da *Realize Comunicação Visual*, falando sobre o pedido *${order.code} (${order.title})*.`;
}

export function buildEmployeeMessage(order: KanbanOrder): string {
  const steps =
    order.checklist.length > 0
      ? `\n*Passos:*\n${order.checklist.map((c) => `${c.done ? '✅' : '⬜'} ${c.text}`).join('\n')}`
      : '';
  const obs = order.notes?.trim() ? `\n*Obs:* ${order.notes.trim()}` : '';
  return `*ORDEM DE PRODUÇÃO ${order.code} — REALIZE*\n• *Cliente:* ${order.clientName}\n• *Serviço:* ${order.title}\n• *Medidas:* ${order.dimensions || 'Conferir na arte'}\n• *Entrega:* ${formatDateFull(order.dueDate)}${obs}${steps}`;
}
