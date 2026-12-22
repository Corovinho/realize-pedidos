import React from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  Pencil,
  Ruler,
  User,
} from 'lucide-react';
import { KanbanOrder, OrderCategory } from '../types/kanban';
import { formatBRL, getDeliveryBadge, getPaymentStatus } from '../utils/kanbanHelpers';

interface KanbanCardProps {
  order: KanbanOrder;
  onSelect: (order: KanbanOrder) => void;
  onEdit: (order: KanbanOrder) => void;
  onDragStart: (e: React.DragEvent<HTMLDivElement>, orderId: string) => void;
}

const SHORT_CATEGORY: Record<OrderCategory, string> = {
  'Fachada & ACM': 'ACM & Fachada',
  'Lona & Banner': 'Lona',
  'Adesivo & Plotagem': 'Adesivo',
  'Acrílico & MDF (Laser)': 'Laser / MDF',
  'Placas & Sinalização': 'Placas',
  Brindes: 'Brindes',
};

export const KanbanCard: React.FC<KanbanCardProps> = ({
  order,
  onSelect,
  onEdit,
  onDragStart,
}) => {
  const pay = getPaymentStatus(order);
  const delivery = getDeliveryBadge(order.dueDate, order.stage);

  const doneCount = order.checklist.filter((c) => c.done).length;
  const totalCheck = order.checklist.length;
  const checkPct = totalCheck > 0 ? Math.round((doneCount / totalCheck) * 100) : 0;

  const firstName = (order.responsible || 'Equipe').split(' ')[0];

  return (
    <div
      draggable
      onDragStart={(e) => onDragStart(e, order.id)}
      onClick={() => onSelect(order)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(order);
        }
      }}
      className={`kanban-card-transition animate-card-in group relative rounded-2xl border p-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)] focus:outline-none focus:ring-2 focus:ring-[#D60008]/30 cursor-pointer select-none ${
        order.isPaused
          ? 'border-amber-300/90 bg-amber-50/40 hover:border-amber-400'
          : 'border-zinc-200/80 bg-white hover:border-zinc-300/90'
      }`}
    >
      {/* Paused Alert Banner inside Card */}
      {order.isPaused && (
        <div className="mb-2.5 flex items-center gap-1.5 rounded-xl bg-amber-100/90 px-2.5 py-1.5 text-[11px] font-bold text-amber-900">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-700" />
          <span className="truncate">
            Parado{order.pauseReason ? `: ${order.pauseReason}` : ' por problema'}
          </span>
        </div>
      )}
      {/* Top Row: Code + Short Category + Delivery Pill */}
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-mono text-[11px] font-semibold text-zinc-400 shrink-0">
            {order.code}
          </span>
          <span className="whitespace-nowrap rounded-lg bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold text-zinc-600">
            {SHORT_CATEGORY[order.category] || order.category}
          </span>
          {order.urgent && order.stage !== 'entregue' && (
            <span
              title="Pedido urgente"
              className="inline-flex shrink-0 items-center rounded-md bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-[#D60008]"
            >
              <Flame className="h-3 w-3" />
            </span>
          )}
        </div>

        <span
          className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
            delivery.tone === 'overdue'
              ? 'bg-red-50 text-[#D60008]'
              : delivery.tone === 'today'
              ? 'bg-amber-50 text-amber-700'
              : delivery.tone === 'done'
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-zinc-100/80 text-zinc-500'
          }`}
        >
          {delivery.tone === 'overdue' ? (
            <Clock className="h-3 w-3" />
          ) : (
            <Calendar className="h-3 w-3" />
          )}
          {delivery.label}
        </span>
      </div>

      {/* Main Content: Client & Order Title */}
      <div className="mt-2.5 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-[15px] font-bold leading-snug text-zinc-900 group-hover:text-[#D60008] transition-colors duration-150">
            {order.clientName}
          </h3>
          <p className="mt-0.5 text-[13px] leading-relaxed text-zinc-600 line-clamp-2">
            {order.title}
          </p>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onEdit(order);
          }}
          title="Editar pedido"
          className="shrink-0 rounded-xl p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800 transition-colors cursor-pointer"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Dimensions & Responsible subtle chips */}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-500">
        {order.dimensions && (
          <span className="inline-flex items-center gap-1 rounded-lg bg-zinc-50 px-2 py-0.5 border border-zinc-200/60">
            <Ruler className="h-3 w-3 text-zinc-400" />
            {order.dimensions}
          </span>
        )}
        <span className="inline-flex items-center gap-1 rounded-lg bg-zinc-50 px-2 py-0.5 border border-zinc-200/60">
          <User className="h-3 w-3 text-zinc-400" />
          {firstName}
        </span>
      </div>

      {/* Subtle Checklist bar if steps exist */}
      {totalCheck > 0 && (
        <div className="mt-3 flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-100">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                checkPct === 100 ? 'bg-emerald-500' : 'bg-zinc-800'
              }`}
              style={{ width: `${checkPct}%` }}
            />
          </div>
          <span className="font-mono text-[10px] font-medium text-zinc-400 tabular-nums">
            {doneCount}/{totalCheck}
          </span>
        </div>
      )}

      {/* Footer: Value & Single-Line 50% Deposit Pill */}
      <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-zinc-100 pt-3">
        <div className="min-w-0">
          <div className="font-mono text-sm font-bold text-zinc-900 tabular-nums leading-tight">
            {order.totalValue > 0 ? formatBRL(order.totalValue, true) : 'A informar'}
          </div>
          {pay.remaining > 0 && order.paidValue > 0 && (
            <div className="mt-0.5 text-[11px] text-zinc-400 tabular-nums leading-tight">
              falta {formatBRL(pay.remaining, true)}
            </div>
          )}
        </div>

        <span
          className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors ${
            pay.kind === 'quitado'
              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80'
              : pay.kind === 'sinal_ok'
              ? 'bg-sky-50 text-sky-700 ring-1 ring-sky-200/80'
              : pay.kind === 'parcial'
              ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/80'
              : pay.kind === 'sem_valor'
              ? 'bg-zinc-100 text-zinc-600 ring-1 ring-zinc-200/80'
              : 'bg-rose-50 text-[#D60008] ring-1 ring-rose-200/80'
          }`}
        >
          {pay.kind === 'quitado' && <CheckCircle2 className="h-3 w-3" />}
          {pay.label}
        </span>
      </div>
    </div>
  );
};
