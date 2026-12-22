import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  Flame,
  MessageCircle,
  Pencil,
  Play,
  Plus,
  Printer,
  Ruler,
  Send,
  Trash2,
  User,
  Wallet,
  X,
} from 'lucide-react';
import {
  KANBAN_COLUMNS,
  KanbanOrder,
  KanbanStage,
  ORDER_CATEGORIES,
  OrderCategory,
  PAUSE_REASON_PRESETS,
  PaymentMethodSimple,
} from '../types/kanban';
import {
  buildClientMessage,
  buildEmployeeMessage,
  buildWhatsAppLink,
  formatBRL,
  formatDateFull,
  getDeliveryBadge,
  getPaymentStatus,
} from '../utils/kanbanHelpers';

interface OrderDetailDrawerProps {
  order: KanbanOrder | null;
  teamMembers: string[];
  onClose: () => void;
  onEdit: (order: KanbanOrder) => void;
  onUpdate: (orderId: string, patch: Partial<KanbanOrder>) => void;
  onDelete: (orderId: string) => void;
}

export const OrderDetailDrawer: React.FC<OrderDetailDrawerProps> = ({
  order,
  teamMembers,
  onClose,
  onEdit,
  onUpdate,
  onDelete,
}) => {
  const [isClosing, setIsClosing] = useState(false);
  const [editingCustomPay, setEditingCustomPay] = useState(false);
  const [customPayInput, setCustomPayInput] = useState('');
  const [customTotalInput, setCustomTotalInput] = useState('');
  const [editingTotal, setEditingTotal] = useState(false);
  const [newCheckText, setNewCheckText] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showPrintPreview, setShowPrintPreview] = useState(false);

  useEffect(() => {
    if (order) {
      setIsClosing(false);
      setEditingCustomPay(false);
      setEditingTotal(false);
      setConfirmDelete(false);
      setCustomPayInput(String(order.paidValue));
      setCustomTotalInput(String(order.totalValue));
    }
  }, [order?.id]);

  useEffect(() => {
    if (!order) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showPrintPreview) {
          setShowPrintPreview(false);
        } else {
          triggerClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [order, showPrintPreview]);

  if (!order) return null;

  const triggerClose = () => {
    setIsClosing(true);
    setTimeout(() => {
      onClose();
      setIsClosing(false);
    }, 175);
  };

  const pay = getPaymentStatus(order);
  const delivery = getDeliveryBadge(order.dueDate, order.stage);

  const handleSetHalfPaid = () => {
    onUpdate(order.id, { paidValue: pay.halfValue });
    setEditingCustomPay(false);
  };

  const handleSetFullPaid = () => {
    onUpdate(order.id, { paidValue: order.totalValue });
    setEditingCustomPay(false);
  };

  const handleSaveCustomPay = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Math.max(0, Number(customPayInput.replace(',', '.')) || 0);
    onUpdate(order.id, { paidValue: Math.min(order.totalValue, val) });
    setEditingCustomPay(false);
  };

  const handleSaveCustomTotal = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Math.max(0, Number(customTotalInput.replace(',', '.')) || 0);
    onUpdate(order.id, {
      totalValue: val,
      paidValue: Math.min(order.paidValue, val),
    });
    setEditingTotal(false);
  };

  const handleToggleCheck = (itemId: string) => {
    const updated = order.checklist.map((item) =>
      item.id === itemId ? { ...item, done: !item.done } : item
    );
    onUpdate(order.id, { checklist: updated });
  };

  const handleAddCheck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCheckText.trim()) return;
    const nextItem = {
      id: `chk-${Date.now().toString(36)}`,
      text: newCheckText.trim(),
      done: false,
    };
    onUpdate(order.id, { checklist: [...order.checklist, nextItem] });
    setNewCheckText('');
  };

  const handleRemoveCheck = (itemId: string) => {
    onUpdate(order.id, {
      checklist: order.checklist.filter((c) => c.id !== itemId),
    });
  };

  const waMode =
    order.stage === 'pronto'
      ? 'pronto'
      : pay.kind === 'pendente'
      ? 'sinal'
      : 'geral';

  const waClientUrl = buildWhatsAppLink(
    order.clientPhone,
    buildClientMessage(order, waMode)
  );

  const waEmployeeUrl = buildWhatsAppLink('', buildEmployeeMessage(order));

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end sm:items-stretch">
      {/* Soft Backdrop */}
      <div
        onClick={triggerClose}
        className={`fixed inset-0 bg-zinc-950/45 backdrop-blur-[2px] ${
          isClosing ? 'animate-backdrop-out' : 'animate-backdrop-in'
        }`}
      />

      {/* Mobile Bottom Sheet / Desktop Floating Rounded Drawer */}
      <aside
        role="dialog"
        aria-modal="true"
        className={`relative z-10 flex max-h-[92dvh] w-full flex-col rounded-t-3xl border border-zinc-200/80 bg-white shadow-2xl overflow-hidden sm:m-3 sm:h-[calc(100vh-24px)] sm:max-h-none sm:max-w-xl sm:rounded-3xl ${
          isClosing ? 'animate-sheet-out' : 'animate-sheet-in'
        }`}
      >
        {/* Mobile grab handle */}
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
          <div className="h-1.5 w-10 rounded-full bg-zinc-300" />
        </div>

        {/* Top Bar */}
        <div className="flex items-center justify-between gap-2 border-b border-zinc-100 px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex items-center gap-2 min-w-0">
            <span className="shrink-0 rounded-xl bg-zinc-100 px-2.5 py-1 font-mono text-xs font-bold text-zinc-700">
              {order.code}
            </span>
            <select
              value={order.category}
              onChange={(e) =>
                onUpdate(order.id, { category: e.target.value as OrderCategory })
              }
              className="hidden sm:inline-block rounded-xl bg-zinc-100/80 px-2.5 py-1 text-xs font-semibold text-zinc-700 hover:bg-zinc-200/70 transition-colors focus:outline-none cursor-pointer"
            >
              {ORDER_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onUpdate(order.id, { urgent: !order.urgent })}
              className={`inline-flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                order.urgent
                  ? 'bg-red-50 text-[#D60008] ring-1 ring-red-200'
                  : 'bg-zinc-50 text-zinc-500 hover:text-zinc-700'
              }`}
              title="Marcar como urgente"
            >
              <Flame className="h-3.5 w-3.5" />
              {order.urgent ? 'Urgente' : 'Normal'}
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => onEdit(order)}
              title="Editar dados do pedido"
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-100 px-3 py-1.5 text-xs font-bold text-zinc-800 hover:bg-zinc-200/80 active:scale-[0.98] transition-all cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" />
              Editar
            </button>

            <button
              type="button"
              onClick={() => setShowPrintPreview(true)}
              title="Imprimir ficha para a produção (sem valores)"
              className="inline-flex items-center gap-1.5 rounded-xl p-2 text-xs font-semibold text-zinc-600 hover:bg-zinc-100 transition-colors sm:px-3 sm:py-1.5 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              <span className="hidden sm:inline">Ficha</span>
            </button>

            <button
              type="button"
              onClick={triggerClose}
              aria-label="Fechar detalhes"
              className="rounded-xl p-2 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5 sm:px-6 sm:py-5 sm:space-y-6">
          {/* Client & Title Editable Header */}
          <div>
            <div className="mb-2 sm:hidden">
              <select
                value={order.category}
                onChange={(e) =>
                  onUpdate(order.id, { category: e.target.value as OrderCategory })
                }
                className="rounded-xl bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-700 focus:outline-none"
              >
                {ORDER_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              value={order.clientName}
              onChange={(e) => onUpdate(order.id, { clientName: e.target.value })}
              placeholder="Nome do cliente"
              className="w-full rounded-xl px-1 -mx-1 text-xl font-extrabold text-zinc-900 hover:bg-zinc-50 focus:bg-zinc-50 focus:outline-none focus:ring-2 focus:ring-[#D60008]/20 transition-colors"
            />
            <textarea
              rows={2}
              value={order.title}
              onChange={(e) => onUpdate(order.id, { title: e.target.value })}
              placeholder="Descrição do pedido"
              className="mt-1 w-full resize-none rounded-xl px-1 -mx-1 text-[15px] leading-snug font-medium text-zinc-600 hover:bg-zinc-50 focus:bg-zinc-50 focus:outline-none focus:ring-2 focus:ring-[#D60008]/20 transition-colors"
            />

            {/* Quick WhatsApp Bar */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <a
                href={waClientUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 active:scale-[0.98] transition-all"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                {order.stage === 'pronto'
                  ? 'Avisar que Está Pronto'
                  : pay.kind === 'pendente'
                  ? 'Cobrar Sinal 50% no WhatsApp'
                  : 'Falar com Cliente no WhatsApp'}
              </a>

              <input
                type="text"
                value={order.clientPhone}
                onChange={(e) => onUpdate(order.id, { clientPhone: e.target.value })}
                placeholder="WhatsApp (74) 9..."
                className="rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 py-1.5 font-mono text-xs text-zinc-700 focus:border-zinc-400 focus:bg-white focus:outline-none transition-colors w-40"
              />
            </div>
          </div>

          {/* Stage Selector Pills */}
          <div>
            <label className="mb-2 block text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Etapa do Pedido
            </label>
            <div className="flex flex-wrap gap-1.5">
              {KANBAN_COLUMNS.map((col) => {
                const active = order.stage === col.id;
                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() =>
                      onUpdate(order.id, {
                        stage: col.id as KanbanStage,
                        isPaused: col.id === 'parado',
                        pauseReason: col.id === 'parado' ? order.pauseReason || '' : '',
                      })
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-all duration-150 cursor-pointer ${
                      active
                        ? 'bg-zinc-900 text-white shadow-sm scale-[1.01]'
                        : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/80'
                    }`}
                  >
                    <span className={`h-2 w-2 rounded-full ${col.dotColor}`} />
                    {col.title}
                  </button>
                );
              })}
            </div>
          </div>

          {/* PAUSED / PROBLEM BLOCKER BOX */}
          <div
            className={`rounded-2xl border p-4 transition-all ${
              order.isPaused
                ? 'border-amber-300 bg-amber-50/80'
                : 'border-zinc-200/80 bg-zinc-50/50'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertTriangle
                  className={`h-4 w-4 ${
                    order.isPaused ? 'text-amber-700' : 'text-zinc-400'
                  }`}
                />
                <div>
                  <div
                    className={`text-xs font-bold ${
                      order.isPaused ? 'text-amber-950' : 'text-zinc-700'
                    }`}
                  >
                    {order.isPaused
                      ? 'Pedido Parado por Problema'
                      : 'Algum problema parou este pedido?'}
                  </div>
                  {!order.isPaused && (
                    <p className="text-[11px] text-zinc-400">
                      Sinalize para destacar no quadro e resolver rápido
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onUpdate(order.id, {
                    isPaused: !order.isPaused,
                    stage: order.isPaused
                      ? order.stage === 'parado'
                        ? 'producao'
                        : order.stage
                      : 'parado',
                    pauseReason: order.isPaused ? '' : order.pauseReason || '',
                  })
                }
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all active:scale-[0.98] cursor-pointer ${
                  order.isPaused
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-amber-100 text-amber-900 hover:bg-amber-200/80'
                }`}
              >
                {order.isPaused ? (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    Retomar Pedido
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Marcar Parado
                  </>
                )}
              </button>
            </div>

            {order.isPaused && (
              <div className="mt-3 space-y-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {PAUSE_REASON_PRESETS.map((reason) => {
                    const selected = order.pauseReason === reason;
                    return (
                      <button
                        key={reason}
                        type="button"
                        onClick={() => onUpdate(order.id, { pauseReason: reason })}
                        className={`rounded-xl px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
                          selected
                            ? 'bg-amber-700 text-white shadow-2xs'
                            : 'bg-white text-amber-900 border border-amber-200/90 hover:bg-amber-100/70'
                        }`}
                      >
                        {reason}
                      </button>
                    );
                  })}
                </div>

                <input
                  type="text"
                  value={order.pauseReason || ''}
                  onChange={(e) => onUpdate(order.id, { pauseReason: e.target.value })}
                  placeholder="Descreva o motivo ou problema (ex: cliente mudou a medida)..."
                  className="w-full rounded-xl border border-amber-300/90 bg-white px-3 py-2 text-xs font-medium text-zinc-900 placeholder:text-zinc-400 focus:border-amber-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* FINANCIAL / 50% SIGNAL CARD */}
          <div className="rounded-2xl border border-zinc-200/90 bg-zinc-50/80 p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wallet className="h-4 w-4 text-[#D60008]" />
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Pagamento & Sinal de 50%
                </span>
              </div>

              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                  pay.kind === 'quitado'
                    ? 'bg-emerald-100 text-emerald-800'
                    : pay.kind === 'sinal_ok'
                    ? 'bg-sky-100 text-sky-800'
                    : pay.kind === 'parcial'
                    ? 'bg-amber-100 text-amber-800'
                    : pay.kind === 'sem_valor'
                    ? 'bg-zinc-200/80 text-zinc-700'
                    : 'bg-rose-100 text-[#D60008]'
                }`}
              >
                {pay.kind === 'quitado' && <CheckCircle2 className="h-3.5 w-3.5" />}
                {pay.kind === 'quitado'
                  ? '100% Quitado'
                  : pay.kind === 'sinal_ok'
                  ? 'Sinal de 50% Pago'
                  : pay.kind === 'parcial'
                  ? `Entrada Parcial (${pay.percent}%)`
                  : pay.kind === 'sem_valor'
                  ? 'Informar Valor Total'
                  : 'Aguardando Sinal de 50%'}
              </span>
            </div>

            {/* Value Grid */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-2.5">
              <div className="flex items-center justify-between rounded-xl border border-zinc-200/70 bg-white px-3.5 py-2.5 sm:block sm:p-3">
                <div className="text-xs font-medium text-zinc-500 sm:text-[11px] sm:text-zinc-400">
                  Valor Total
                </div>
                {!editingTotal ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomTotalInput(String(order.totalValue));
                      setEditingTotal(true);
                    }}
                    title="Clique para alterar o valor total"
                    className="font-mono text-base font-bold text-zinc-900 hover:text-[#D60008] transition-colors cursor-pointer text-right sm:mt-0.5 sm:text-left"
                  >
                    {formatBRL(order.totalValue)}
                  </button>
                ) : (
                  <form onSubmit={handleSaveCustomTotal} className="w-32 sm:mt-1 sm:w-full">
                    <input
                      type="number"
                      step="0.01"
                      autoFocus
                      value={customTotalInput}
                      onChange={(e) => setCustomTotalInput(e.target.value)}
                      onBlur={handleSaveCustomTotal}
                      className="w-full rounded-lg border border-zinc-300 px-2 py-1 font-mono text-sm font-bold focus:outline-none"
                    />
                  </form>
                )}
              </div>

              <div className="flex items-center justify-between rounded-xl border border-zinc-200/70 bg-white px-3.5 py-2.5 sm:block sm:p-3">
                <div className="text-xs font-medium text-zinc-500 sm:text-[11px] sm:text-zinc-400">
                  Já Pagou
                </div>
                <div className="font-mono text-base font-bold text-emerald-700 tabular-nums sm:mt-0.5">
                  {formatBRL(order.paidValue)}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-zinc-200/70 bg-white px-3.5 py-2.5 sm:block sm:p-3">
                <div className="text-xs font-medium text-zinc-500 sm:text-[11px] sm:text-zinc-400">
                  Falta Receber
                </div>
                <div
                  className={`font-mono text-base font-bold tabular-nums sm:mt-0.5 ${
                    pay.remaining > 0 ? 'text-[#D60008]' : 'text-zinc-400'
                  }`}
                >
                  {formatBRL(pay.remaining)}
                </div>
              </div>
            </div>

            {/* Visual Progress Bar with 50% Mark */}
            <div className="relative pt-1">
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-200/80">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    pay.kind === 'quitado'
                      ? 'bg-emerald-500'
                      : pay.kind === 'sinal_ok'
                      ? 'bg-sky-500'
                      : 'bg-amber-500'
                  }`}
                  style={{ width: `${pay.percent}%` }}
                />
              </div>
              <div
                className="pointer-events-none absolute top-0.5 left-1/2 h-3.5 w-0.5 bg-zinc-400/70"
                title="Marca de 50% de sinal"
              />
              <div className="mt-1 flex justify-between text-[10px] font-medium text-zinc-400">
                <span>0%</span>
                <span>50% ({formatBRL(pay.halfValue)})</span>
                <span>100%</span>
              </div>
            </div>

            {/* One-Click Payment Actions */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {pay.percent < 50 && (
                <button
                  type="button"
                  onClick={handleSetHalfPaid}
                  className="rounded-xl bg-zinc-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-zinc-800 active:scale-[0.98] transition-all cursor-pointer"
                >
                  Confirmar Sinal 50% ({formatBRL(pay.halfValue)})
                </button>
              )}

              {pay.kind !== 'quitado' && (
                <button
                  type="button"
                  onClick={handleSetFullPaid}
                  className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 active:scale-[0.98] transition-all cursor-pointer"
                >
                  Quitar 100% ({formatBRL(pay.remaining)})
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setCustomPayInput(String(order.paidValue));
                  setEditingCustomPay((v) => !v);
                }}
                className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-600 hover:bg-zinc-100 transition-colors cursor-pointer"
              >
                {editingCustomPay ? 'Cancelar' : 'Outro valor'}
              </button>

              <select
                value={order.paymentMethod}
                onChange={(e) =>
                  onUpdate(order.id, {
                    paymentMethod: e.target.value as PaymentMethodSimple,
                  })
                }
                className="ml-auto rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-xs font-semibold text-zinc-700 focus:outline-none cursor-pointer"
              >
                <option value="PIX">PIX</option>
                <option value="Cartão">Cartão</option>
                <option value="Dinheiro">Dinheiro</option>
                <option value="Boleto">Boleto</option>
              </select>
            </div>

            {editingCustomPay && (
              <form
                onSubmit={handleSaveCustomPay}
                className="flex items-center gap-2 rounded-xl bg-white p-2.5 border border-zinc-200"
              >
                <span className="text-xs font-semibold text-zinc-500">Valor já pago (R$):</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  autoFocus
                  value={customPayInput}
                  onChange={(e) => setCustomPayInput(e.target.value)}
                  className="w-28 rounded-lg border border-zinc-300 px-2.5 py-1 font-mono text-sm font-bold focus:border-[#D60008] focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#D60008] px-3 py-1 text-xs font-bold text-white hover:bg-[#B80007] cursor-pointer"
                >
                  Salvar
                </button>
              </form>
            )}
          </div>

          {/* 3 Essential Info Cards: Delivery Date, Dimensions, Responsible */}
          <div className="grid gap-3 sm:grid-cols-2">
            {/* Delivery Date */}
            <div className="rounded-2xl border border-zinc-200/80 bg-white p-3.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-500">
                  <Calendar className="h-3.5 w-3.5 text-zinc-400" />
                  Dia da Entrega
                </span>
                <span
                  className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                    delivery.tone === 'overdue'
                      ? 'bg-red-50 text-[#D60008]'
                      : delivery.tone === 'today'
                      ? 'bg-amber-50 text-amber-700'
                      : 'bg-zinc-100 text-zinc-600'
                  }`}
                >
                  {delivery.label}
                </span>
              </div>
              <input
                type="date"
                value={order.dueDate}
                onChange={(e) => onUpdate(order.id, { dueDate: e.target.value })}
                className="mt-2 w-full rounded-xl border border-zinc-200 bg-zinc-50/60 px-3 py-1.5 font-mono text-sm font-semibold text-zinc-900 focus:border-zinc-400 focus:bg-white focus:outline-none"
              />
            </div>

            {/* Dimensions */}
            <div className="rounded-2xl border border-zinc-200/80 bg-white p-3.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-500">
                <Ruler className="h-3.5 w-3.5 text-zinc-400" />
                Medidas / Quantidade
              </span>
              <input
                type="text"
                value={order.dimensions}
                onChange={(e) => onUpdate(order.id, { dimensions: e.target.value })}
                placeholder="Ex: 4,50 x 1,20 m ou 50 unid."
                className="mt-2 w-full rounded-xl border border-zinc-200 bg-zinc-50/60 px-3 py-1.5 text-sm font-semibold text-zinc-900 focus:border-zinc-400 focus:bg-white focus:outline-none"
              />
            </div>

            {/* Responsible + Send Order */}
            <div className="rounded-2xl border border-zinc-200/80 bg-white p-3.5 sm:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-500">
                  <User className="h-3.5 w-3.5 text-zinc-400" />
                  Responsável na Produção
                </span>

                <a
                  href={waEmployeeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-700 hover:bg-zinc-200/80 transition-colors"
                >
                  <Send className="h-3 w-3" />
                  Enviar ordem pro WhatsApp da equipe
                </a>
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5">
                {teamMembers.map((member) => {
                  const active = order.responsible === member;
                  return (
                    <button
                      key={member}
                      type="button"
                      onClick={() => onUpdate(order.id, { responsible: member })}
                      className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                        active
                          ? 'bg-[#D60008] text-white shadow-sm'
                          : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70'
                      }`}
                    >
                      {member}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Checklist Simples */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Passos da Execução
              </label>
              <span className="font-mono text-xs text-zinc-400">
                {order.checklist.filter((c) => c.done).length}/{order.checklist.length}
              </span>
            </div>

            <div className="space-y-1.5">
              {order.checklist.map((item) => (
                <div
                  key={item.id}
                  className={`group flex items-center justify-between rounded-xl border px-3.5 py-2.5 transition-all ${
                    item.done
                      ? 'border-emerald-200/70 bg-emerald-50/40'
                      : 'border-zinc-200/80 bg-white hover:border-zinc-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleToggleCheck(item.id)}
                    className="flex flex-1 items-center gap-2.5 text-left cursor-pointer"
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-lg border transition-all ${
                        item.done
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-zinc-300 bg-white'
                      }`}
                    >
                      {item.done && <Check className="h-3.5 w-3.5 stroke-[2.6]" />}
                    </span>
                    <span
                      className={`text-sm font-medium transition-colors ${
                        item.done ? 'text-zinc-400 line-through' : 'text-zinc-800'
                      }`}
                    >
                      {item.text}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRemoveCheck(item.id)}
                    className="opacity-0 group-hover:opacity-100 rounded-lg p-1 text-zinc-400 hover:text-red-600 transition-opacity cursor-pointer"
                    title="Remover passo"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}

              <form onSubmit={handleAddCheck} className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={newCheckText}
                  onChange={(e) => setNewCheckText(e.target.value)}
                  placeholder="Adicionar passo (ex: Cortar ACM, Instalar LED...)"
                  className="flex-1 rounded-xl border border-zinc-200 bg-zinc-50/70 px-3.5 py-2 text-xs text-zinc-800 focus:border-zinc-400 focus:bg-white focus:outline-none transition-colors"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-xl bg-zinc-100 px-3 py-2 text-xs font-bold text-zinc-700 hover:bg-zinc-200 transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Adicionar
                </button>
              </form>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-zinc-400">
              Observações, Material ou Endereço de Instalação
            </label>
            <textarea
              rows={3}
              value={order.notes}
              onChange={(e) => onUpdate(order.id, { notes: e.target.value })}
              placeholder="Anote detalhes de cor, acabamento, endereço ou combinado com o cliente..."
              className="w-full rounded-2xl border border-zinc-200 bg-zinc-50/70 p-3.5 text-sm text-zinc-800 focus:border-zinc-400 focus:bg-white focus:outline-none transition-colors"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-zinc-100 bg-zinc-50/60 px-6 py-3.5">
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-zinc-400 hover:bg-red-50 hover:text-[#D60008] transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Excluir pedido
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onDelete(order.id);
                  onClose();
                }}
                className="rounded-xl bg-[#D60008] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#B80007] cursor-pointer"
              >
                Confirmar exclusão
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-xl px-2.5 py-1.5 text-xs font-semibold text-zinc-500 hover:bg-zinc-200/70 cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={triggerClose}
            className="rounded-xl bg-zinc-900 px-5 py-2 text-xs font-bold text-white hover:bg-zinc-800 active:scale-[0.98] transition-all cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </aside>

      {/* Clean Printable Floor Sheet Modal (No Financial Values) */}
      {showPrintPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs animate-backdrop-in">
          <div className="w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl animate-modal-in">
            <div className="no-print mb-4 flex items-center justify-between border-b border-zinc-100 pb-3">
              <span className="text-xs font-bold text-zinc-500">
                Ficha de Produção (sem preços — pronta para imprimir)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#D60008] px-4 py-2 text-xs font-bold text-white hover:bg-[#B80007] cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Imprimir
                </button>
                <button
                  type="button"
                  onClick={() => setShowPrintPreview(false)}
                  className="rounded-xl p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div id="printable-sheet" className="space-y-4 rounded-2xl border border-zinc-300 p-5 text-zinc-900">
              <div className="flex items-start justify-between border-b border-zinc-200 pb-3">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#D60008]">
                    Realize Comunicação Visual
                  </div>
                  <h2 className="text-lg font-extrabold">{order.title}</h2>
                  <p className="text-sm text-zinc-600">Cliente: {order.clientName}</p>
                </div>
                <div className="rounded-xl bg-zinc-100 px-3 py-2 text-right">
                  <div className="font-mono text-lg font-black">{order.code}</div>
                  <div className="text-xs font-semibold text-zinc-600">
                    Entrega: {formatDateFull(order.dueDate)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-xl bg-zinc-50 p-3 text-sm">
                <div>
                  <span className="block text-[11px] font-bold uppercase text-zinc-400">
                    Medidas / Quantidade
                  </span>
                  <span className="font-bold">{order.dimensions || 'Conferir na arte'}</span>
                </div>
                <div>
                  <span className="block text-[11px] font-bold uppercase text-zinc-400">
                    Responsável
                  </span>
                  <span className="font-bold">{order.responsible}</span>
                </div>
              </div>

              {order.notes && (
                <div className="rounded-xl border border-zinc-200 p-3 text-sm">
                  <span className="block text-[11px] font-bold uppercase text-zinc-400 mb-1">
                    Observações Técnicas
                  </span>
                  {order.notes}
                </div>
              )}

              {order.checklist.length > 0 && (
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-bold uppercase text-zinc-400">
                    Checklist
                  </span>
                  {order.checklist.map((c) => (
                    <div key={c.id} className="flex items-center gap-2 text-sm">
                      <span className="font-mono">{c.done ? '[✓]' : '[ ]'}</span>
                      <span>{c.text}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
