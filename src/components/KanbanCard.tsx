import React from 'react';
import { Calendar, CheckCircle2, Clock, Flame, Ruler, User } from 'lucide-react';
import { KanbanOrder } from '../types/kanban';
import { formatBRL, getDeliveryBadge, getPaymentStatus } from '../utils/kanbanHelpers';

interface KanbanCardProps {
  order: KanbanOrder;
  onSelect: (order: KanbanOrder) => void;
  onDragStart: (e: React.DragEvent<HTMLDivElement>, orderId: string) => void;
}

export const KanbanCard: React.FC<KanbanCardProps> = ({ order, onSelect, onDragStart }) => {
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
      className="kanban-card-transition animate-card-in group relative rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)] hover:border-zinc-300/90 focus:outline-none focus:ring-2 focus:ring-[#D60008]/30 cursor-pointer select-none"
    >
      {/* Top Row: Category + Delivery Pill */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-mono text-[11px] font-semibold text-zinc-400">
            {order.code}
          </span>
          <span className="truncate rounded-lg bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold text-zinc-600">
            {order.category}
          </span>
          {order.urgent && order.stage !== 'entregue' && (
            <span
              title="Pedido urgente"
              className="inline-flex items-center rounded-md bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-[#D60008]"
            >
              <Flame className="h-3 w-3" />
            </span>
          )}
        </div>

        <span
          className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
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
      <div className="mt-2.5">
        <h3 className="text-[15px] font-bold leading-snug text-zinc-900 group-hover:text-[#D60008] transition-colors duration-150">
          {order.clientName}
        </h3>
        <p className="mt-0.5 text-[13px] leading-relaxed text-zinc-600 line-clamp-2">
          {order.title}
        </p>
      </div>

      {/* Dimensions & Responsible subtle chips */}
      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-zinc-500">
        {order.dimensions && (
          <span className="inline-flex items-center gap-1 rounded-md bg-zinc-50 px-2 py-0.5 border border-zinc-200/60">
            <Ruler className="h-3 w-3 text-zinc-400" />
            {order.dimensions}
          </span>
        )}
        <span className="inline-flex items-center gap-1 rounded-md bg-zinc-50 px-2 py-0.5 border border-zinc-200/60">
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

      {/* Footer: Value & 50% Deposit Pill */}
      <div className="mt-3.5 flex items-center justify-between border-t border-zinc-100 pt-3">
        <div>
          <span className="font-mono text-sm font-bold text-zinc-900 tabular-nums">
            {formatBRL(order.totalValue, true)}
          </span>
          {pay.remaining > 0 && order.paidValue > 0 && (
            <span className="ml-1.5 text-[11px] text-zinc-400 tabular-nums">
              (falta {formatBRL(pay.remaining, true)})
            </span>
          )}
        </div>

        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors ${
            pay.kind === 'quitado'
              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80'
              : pay.kind === 'sinal_ok'
              ? 'bg-sky-50 text-sky-700 ring-1 ring-sky-200/80'
              : pay.kind === 'parcial'
              ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/80'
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
