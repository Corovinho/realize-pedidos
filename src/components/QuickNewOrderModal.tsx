import React, { useEffect, useState } from 'react';
import { AlertTriangle, Check, Flame, Plus, Trash2, X } from 'lucide-react';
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
  DEFAULT_CHECKLIST_BY_CATEGORY,
  offsetDaysISO,
  todayISO,
} from '../data/kanbanSeed';
import { formatBRL } from '../utils/kanbanHelpers';

interface QuickNewOrderModalProps {
  isOpen: boolean;
  editOrder?: KanbanOrder | null;
  teamMembers: string[];
  nextCodeNumber: number;
  onClose: () => void;
  onCreate: (newOrder: KanbanOrder) => void;
  onSaveEdit?: (orderId: string, patch: Partial<KanbanOrder>) => void;
  onDelete?: (orderId: string) => void;
}

type DepositChoice = 'zero' | 'half' | 'full' | 'custom';

export const QuickNewOrderModal: React.FC<QuickNewOrderModalProps> = ({
  isOpen,
  editOrder,
  teamMembers,
  nextCodeNumber,
  onClose,
  onCreate,
  onSaveEdit,
  onDelete,
}) => {
  const isEditing = Boolean(editOrder);
  const [isClosing, setIsClosing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [category, setCategory] = useState<OrderCategory>('Fachada & ACM');
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [title, setTitle] = useState('');
  const [dimensions, setDimensions] = useState('');
  const [dueDate, setDueDate] = useState(offsetDaysISO(3));
  const [responsible, setResponsible] = useState(teamMembers[0] || 'Equipe');
  const [stage, setStage] = useState<KanbanStage>('fila');
  const [totalInput, setTotalInput] = useState('');
  const [customPaidInput, setCustomPaidInput] = useState('');
  const [depositChoice, setDepositChoice] = useState<DepositChoice>('half');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodSimple>('PIX');
  const [urgent, setUrgent] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [pauseReason, setPauseReason] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setIsClosing(false);
    setConfirmDelete(false);
    if (editOrder) {
      setCategory(editOrder.category);
      setClientName(editOrder.clientName);
      setClientPhone(editOrder.clientPhone);
      setTitle(editOrder.title);
      setDimensions(editOrder.dimensions);
      setDueDate(editOrder.dueDate);
      setResponsible(editOrder.responsible);
      setStage(editOrder.stage);
      setTotalInput(editOrder.totalValue > 0 ? String(editOrder.totalValue) : '');
      setCustomPaidInput(String(editOrder.paidValue || 0));
      setPaymentMethod(editOrder.paymentMethod);
      setUrgent(Boolean(editOrder.urgent));
      setIsPaused(Boolean(editOrder.isPaused));
      setPauseReason(editOrder.pauseReason || '');
      setNotes(editOrder.notes || '');

      const t = editOrder.totalValue || 0;
      const p = editOrder.paidValue || 0;
      if (t <= 0 || p <= 0) {
        setDepositChoice('zero');
      } else if (p >= t - 0.5) {
        setDepositChoice('full');
      } else if (Math.abs(p - t / 2) <= 1) {
        setDepositChoice('half');
      } else {
        setDepositChoice('custom');
      }
    } else {
      setCategory('Fachada & ACM');
      setClientName('');
      setClientPhone('');
      setTitle('');
      setDimensions('');
      setDueDate(offsetDaysISO(3));
      setResponsible(teamMembers[0] || 'Equipe');
      setStage('fila');
      setTotalInput('');
      setCustomPaidInput('0');
      setDepositChoice('half');
      setPaymentMethod('PIX');
      setUrgent(false);
      setIsPaused(false);
      setPauseReason('');
      setNotes('');
    }
  }, [isOpen, editOrder]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') triggerClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  if (!isOpen) return null;

  const triggerClose = () => {
    setIsClosing(true);
    setTimeout(() => {
      onClose();
      setIsClosing(false);
    }, 165);
  };

  const handleCategoryChange = (cat: OrderCategory) => {
    setCategory(cat);
    if (isEditing) return;
    const matchMember =
      cat === 'Fachada & ACM'
        ? teamMembers.find((m) => m.includes('ACM'))
        : cat === 'Lona & Banner' || cat === 'Adesivo & Plotagem'
        ? teamMembers.find((m) => m.includes('Impressão'))
        : cat === 'Acrílico & MDF (Laser)'
        ? teamMembers.find((m) => m.includes('Laser'))
        : undefined;
    if (matchMember) setResponsible(matchMember);
  };

  const totalVal = Math.max(0, Number(totalInput.replace(',', '.')) || 0);
  const halfVal = Number((totalVal / 2).toFixed(2));
  const paidVal =
    depositChoice === 'full'
      ? totalVal
      : depositChoice === 'half'
      ? halfVal
      : depositChoice === 'custom'
      ? Math.min(totalVal, Math.max(0, Number(customPaidInput.replace(',', '.')) || 0))
      : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || !title.trim()) return;

    if (editOrder && onSaveEdit) {
      onSaveEdit(editOrder.id, {
        clientName: clientName.trim(),
        clientPhone: clientPhone.trim(),
        title: title.trim(),
        category,
        dimensions: dimensions.trim(),
        dueDate: dueDate || todayISO(),
        responsible,
        stage,
        totalValue: totalVal,
        paidValue: paidVal,
        paymentMethod,
        urgent,
        isPaused,
        pauseReason: isPaused ? pauseReason.trim() : '',
        notes: notes.trim(),
      });
      triggerClose();
      return;
    }

    const autoStage: KanbanStage =
      depositChoice === 'zero' ? 'orcamento' : 'fila';

    const steps = DEFAULT_CHECKLIST_BY_CATEGORY[category].map((text, idx) => ({
      id: `chk-${Date.now()}-${idx}`,
      text,
      done: false,
    }));

    const order: KanbanOrder = {
      id: `ord-${Date.now().toString(36)}`,
      code: `#${nextCodeNumber}`,
      createdAt: todayISO(),
      dueDate: dueDate || todayISO(),
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim(),
      title: title.trim(),
      category,
      dimensions: dimensions.trim(),
      responsible,
      stage: autoStage,
      totalValue: totalVal,
      paidValue: paidVal,
      paymentMethod,
      urgent,
      isPaused,
      pauseReason: isPaused ? pauseReason.trim() : '',
      notes: notes.trim(),
      checklist: steps,
    };

    onCreate(order);
    triggerClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div
        onClick={triggerClose}
        className={`fixed inset-0 bg-zinc-950/45 backdrop-blur-[2px] ${
          isClosing ? 'animate-backdrop-out' : 'animate-backdrop-in'
        }`}
      />

      <div
        role="dialog"
        aria-modal="true"
        className={`relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-zinc-200/80 bg-white shadow-2xl sm:max-h-[90vh] sm:max-w-lg sm:rounded-3xl ${
          isClosing ? 'animate-modal-out' : 'animate-modal-in'
        }`}
      >
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
          <div className="h-1.5 w-10 rounded-full bg-zinc-300" />
        </div>

        <div className="flex shrink-0 items-center justify-between border-b border-zinc-100 px-5 py-3 sm:px-6 sm:py-3.5">
          <div>
            <h2 className="text-lg font-extrabold text-zinc-900">
              {isEditing ? `Editar Pedido ${editOrder?.code}` : 'Novo Pedido'}
            </h2>
            <p className="text-xs text-zinc-400">
              {isEditing
                ? 'Atualize os dados do pedido e clique em salvar'
                : 'Preencha o básico e ele já entra direto no quadro'}
            </p>
          </div>
          <button
            type="button"
            onClick={triggerClose}
            className="rounded-xl p-2 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3.5">
            {isEditing && (
              <div>
                <label className="mb-1.5 block text-xs font-bold text-zinc-500">
                  Etapa no Kanban
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {KANBAN_COLUMNS.map((col) => {
                    const active = stage === col.id;
                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => setStage(col.id)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                          active
                            ? 'bg-zinc-900 text-white shadow-xs'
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
            )}
          {/* Category Chips */}
          <div>
            <label className="mb-1.5 block text-xs font-bold text-zinc-500">
              Tipo de Serviço
            </label>
            <div className="flex flex-wrap gap-1.5">
              {ORDER_CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleCategoryChange(cat)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? 'bg-[#D60008] text-white shadow-xs'
                        : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/80'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Client + WhatsApp */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-zinc-600">
                Cliente *
              </label>
              <input
                type="text"
                required
                autoFocus
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Ex: Farmácia Vale Saúde"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3.5 py-2.5 text-sm font-medium text-zinc-900 focus:border-zinc-400 focus:bg-white focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-zinc-600">
                WhatsApp
              </label>
              <input
                type="text"
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="(74) 99999-0000"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3.5 py-2.5 font-mono text-sm text-zinc-900 focus:border-zinc-400 focus:bg-white focus:outline-none transition-colors"
              />
            </div>
          </div>

          {/* Service Description & Dimensions */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-zinc-600">
                O que vai ser feito? *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: Fachada ACM + Letra Caixa"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3.5 py-2.5 text-sm font-medium text-zinc-900 focus:border-zinc-400 focus:bg-white focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-zinc-600">
                Medidas / Qtd.
              </label>
              <input
                type="text"
                value={dimensions}
                onChange={(e) => setDimensions(e.target.value)}
                placeholder="Ex: 4,0 x 1,5 m"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3.5 py-2.5 text-sm text-zinc-900 focus:border-zinc-400 focus:bg-white focus:outline-none transition-colors"
              />
            </div>
          </div>

          {/* Delivery Date & Responsible */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-zinc-600">
                Dia da Entrega
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3.5 py-2 font-mono text-sm font-semibold text-zinc-900 focus:border-zinc-400 focus:bg-white focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-zinc-600">
                Responsável
              </label>
              <select
                value={responsible}
                onChange={(e) => setResponsible(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3.5 py-2.5 text-sm font-semibold text-zinc-900 focus:border-zinc-400 focus:bg-white focus:outline-none transition-colors cursor-pointer"
              >
                {teamMembers.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Value & 50% Deposit Selector */}
          <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/80 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex-1">
                <label className="mb-1 block text-xs font-bold text-zinc-600">
                  Valor Total do Pedido (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={totalInput}
                  onChange={(e) => setTotalInput(e.target.value)}
                  placeholder="0,00"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2 font-mono text-base font-bold text-zinc-900 focus:border-[#D60008] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-zinc-600">
                  Forma
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as PaymentMethodSimple)
                  }
                  className="rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-xs font-bold text-zinc-700 focus:outline-none cursor-pointer"
                >
                  <option value="PIX">PIX</option>
                  <option value="Cartão">Cartão</option>
                  <option value="Dinheiro">Dinheiro</option>
                  <option value="Boleto">Boleto</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setDepositChoice('zero')}
                className={`rounded-xl py-2 px-2 text-xs font-bold transition-all cursor-pointer ${
                  depositChoice === 'zero'
                    ? 'bg-zinc-900 text-white shadow-xs'
                    : 'bg-white text-zinc-600 border border-zinc-200 hover:bg-zinc-100'
                }`}
              >
                Falta Sinal
                <span className="block font-mono text-[10px] font-normal opacity-80">
                  R$ 0
                </span>
              </button>

              <button
                type="button"
                onClick={() => setDepositChoice('half')}
                className={`rounded-xl py-2 px-2 text-xs font-bold transition-all cursor-pointer ${
                  depositChoice === 'half'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'bg-white text-zinc-600 border border-zinc-200 hover:bg-zinc-100'
                }`}
              >
                Pagou 50%
                <span className="block font-mono text-[10px] font-normal opacity-90">
                  {formatBRL(halfVal)}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setDepositChoice('full')}
                className={`rounded-xl py-2 px-2 text-xs font-bold transition-all cursor-pointer ${
                  depositChoice === 'full'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-white text-zinc-600 border border-zinc-200 hover:bg-zinc-100'
                }`}
              >
                Pago 100%
                <span className="block font-mono text-[10px] font-normal opacity-90">
                  {formatBRL(totalVal)}
                </span>
              </button>
            </div>
          </div>

          {/* Paused / Problem Option */}
          <div
            className={`rounded-2xl border p-3 transition-all ${
              isPaused
                ? 'border-amber-300 bg-amber-50/70'
                : 'border-zinc-200/80 bg-zinc-50/60'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-700">
                <AlertTriangle
                  className={`h-3.5 w-3.5 ${isPaused ? 'text-amber-700' : 'text-zinc-400'}`}
                />
                Pedido parado por problema?
              </span>
              <button
                type="button"
                onClick={() => setIsPaused((p) => !p)}
                className={`rounded-xl px-3 py-1 text-xs font-bold transition-all cursor-pointer ${
                  isPaused
                    ? 'bg-amber-600 text-white'
                    : 'bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-100'
                }`}
              >
                {isPaused ? 'Sim — Parado' : 'Não'}
              </button>
            </div>

            {isPaused && (
              <div className="mt-2.5 space-y-2">
                <div className="flex flex-wrap gap-1">
                  {PAUSE_REASON_PRESETS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setPauseReason(r)}
                      className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
                        pauseReason === r
                          ? 'bg-amber-700 text-white'
                          : 'bg-white text-amber-900 border border-amber-200 hover:bg-amber-100/70'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={pauseReason}
                  onChange={(e) => setPauseReason(e.target.value)}
                  placeholder="Digite o motivo do problema..."
                  className="w-full rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs text-zinc-900 focus:border-amber-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* Optional Note + Urgent Toggle */}
          <div className="flex items-center gap-3">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Observação rápida (opcional)..."
              className="flex-1 rounded-xl border border-zinc-200 bg-zinc-50/70 px-3.5 py-2 text-xs text-zinc-800 focus:border-zinc-400 focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setUrgent((u) => !u)}
              className={`inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold transition-all cursor-pointer ${
                urgent
                  ? 'bg-red-50 text-[#D60008] ring-1 ring-red-200'
                  : 'bg-zinc-100 text-zinc-500 hover:bg-zinc-200/70'
              }`}
            >
              <Flame className="h-3.5 w-3.5" />
              Urgente
            </button>
          </div>

          </div>

          {/* Sticky Submit Footer */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-zinc-100 bg-zinc-50/70 px-5 py-3.5 sm:px-6">
            <div>
              {isEditing && editOrder && onDelete && (
                !confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Excluir
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onDelete(editOrder.id);
                        triggerClose();
                      }}
                      className="rounded-xl bg-[#D60008] px-3 py-2 text-xs font-bold text-white hover:bg-[#B80007] cursor-pointer"
                    >
                      Confirmar exclusão
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="rounded-xl px-2 py-2 text-xs font-semibold text-zinc-500 hover:bg-zinc-200/60 cursor-pointer"
                    >
                      Não
                    </button>
                  </div>
                )
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={triggerClose}
                className="rounded-xl px-4 py-2 text-xs font-bold text-zinc-500 hover:bg-zinc-200/60 transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#D60008] px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#B80007] active:scale-[0.98] transition-all cursor-pointer"
              >
                {isEditing ? (
                  <>
                    <Check className="h-4 w-4" />
                    Salvar Alterações
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    Criar Pedido
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
