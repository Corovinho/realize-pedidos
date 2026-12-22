import React, { useEffect, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Download,
  Plus,
  RotateCcw,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { KanbanAppState, KanbanOrder, SimpleExpense } from '../types/kanban';
import { formatBRL, formatDateShort, getPaymentStatus } from '../utils/kanbanHelpers';
import { todayISO } from '../data/kanbanSeed';

interface SimpleCashDrawerProps {
  isOpen: boolean;
  state: KanbanAppState;
  onClose: () => void;
  onSelectOrder: (order: KanbanOrder) => void;
  onAddExpense: (exp: SimpleExpense) => void;
  onRemoveExpense: (id: string) => void;
  onClearSamples: () => void;
  onRestoreSamples: () => void;
}

export const SimpleCashDrawer: React.FC<SimpleCashDrawerProps> = ({
  isOpen,
  state,
  onClose,
  onSelectOrder,
  onAddExpense,
  onRemoveExpense,
  onClearSamples,
  onRestoreSamples,
}) => {
  const [isClosing, setIsClosing] = useState(false);
  const [desc, setDesc] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIsClosing(false);
      setConfirmReset(false);
    }
  }, [isOpen]);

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
    }, 175);
  };

  const totalReceived = state.orders.reduce((acc, o) => acc + (o.paidValue || 0), 0);
  const totalToReceive = state.orders.reduce(
    (acc, o) => acc + Math.max(0, (o.totalValue || 0) - (o.paidValue || 0)),
    0
  );
  const totalExpenses = state.expenses.reduce((acc, e) => acc + (e.amount || 0), 0);
  const netBalance = totalReceived - totalExpenses;

  const ordersWithOpenBalance = state.orders.filter(
    (o) => (o.totalValue || 0) - (o.paidValue || 0) > 0.5
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(amountInput.replace(',', '.'));
    if (!desc.trim() || !val || val <= 0) return;
    onAddExpense({
      id: `exp-${Date.now().toString(36)}`,
      date: todayISO(),
      description: desc.trim(),
      amount: val,
    });
    setDesc('');
    setAmountInput('');
  };

  const handleBackup = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `realize-pedidos-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end sm:items-stretch">
      <div
        onClick={triggerClose}
        className={`fixed inset-0 bg-zinc-950/45 backdrop-blur-[2px] ${
          isClosing ? 'animate-backdrop-out' : 'animate-backdrop-in'
        }`}
      />

      <aside
        role="dialog"
        aria-modal="true"
        className={`relative z-10 flex max-h-[90dvh] w-full flex-col rounded-t-3xl border border-zinc-200/80 bg-white shadow-2xl overflow-hidden sm:m-3 sm:h-[calc(100vh-24px)] sm:max-h-none sm:max-w-md sm:rounded-3xl ${
          isClosing ? 'animate-sheet-out' : 'animate-sheet-in'
        }`}
      >
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
          <div className="h-1.5 w-10 rounded-full bg-zinc-300" />
        </div>

        <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3.5 sm:px-6 sm:py-4">
          <div className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-[#D60008]" />
            <h2 className="text-base font-extrabold text-zinc-900">Resumo do Caixa</h2>
          </div>
          <button
            type="button"
            onClick={triggerClose}
            className="rounded-xl p-2 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Summary Cards */}
          <div className="rounded-2xl bg-zinc-900 p-5 text-white">
            <span className="text-xs font-medium text-zinc-400">
              Saldo Livre em Caixa (Recebido − Gastos)
            </span>
            <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums">
              {formatBRL(netBalance)}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-zinc-800 pt-3.5 text-xs">
              <div>
                <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                  <ArrowUpCircle className="h-3.5 w-3.5" />
                  Já Recebido
                </span>
                <div className="mt-0.5 font-mono text-sm font-bold">
                  {formatBRL(totalReceived)}
                </div>
              </div>
              <div>
                <span className="inline-flex items-center gap-1 text-rose-400 font-semibold">
                  <ArrowDownCircle className="h-3.5 w-3.5" />
                  Gastos / Saídas
                </span>
                <div className="mt-0.5 font-mono text-sm font-bold">
                  {formatBRL(totalExpenses)}
                </div>
              </div>
            </div>
          </div>

          {/* Falta Receber dos Pedidos */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Falta Receber dos Pedidos
              </span>
              <span className="font-mono text-sm font-extrabold text-[#D60008]">
                {formatBRL(totalToReceive)}
              </span>
            </div>

            {ordersWithOpenBalance.length === 0 ? (
              <p className="rounded-2xl bg-zinc-50 p-4 text-center text-xs text-zinc-500">
                Todos os pedidos estão 100% quitados.
              </p>
            ) : (
              <div className="space-y-1.5">
                {ordersWithOpenBalance.map((o) => {
                  const pay = getPaymentStatus(o);
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectOrder(o);
                      }}
                      className="flex w-full items-center justify-between rounded-2xl border border-zinc-200/80 bg-white px-3.5 py-2.5 text-left hover:border-zinc-300 hover:bg-zinc-50 transition-all cursor-pointer"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="truncate text-xs font-bold text-zinc-900">
                          {o.code} • {o.clientName}
                        </div>
                        <div className="truncate text-[11px] text-zinc-500">
                          {pay.kind === 'pendente' ? 'Falta sinal de 50%' : 'Sinal pago • Falta restante'}
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-bold text-[#D60008]">
                        {formatBRL(pay.remaining)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Anotar Gasto Rápido */}
          <div>
            <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-zinc-400">
              Gastos & Compras de Material
            </span>

            <form onSubmit={handleAdd} className="flex gap-2">
              <input
                type="text"
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                placeholder="Ex: Chapas ACM, Vinil, Energia..."
                className="flex-1 rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 py-2 text-xs text-zinc-900 focus:border-zinc-400 focus:bg-white focus:outline-none"
              />
              <input
                type="number"
                step="0.01"
                min="0"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="R$"
                className="w-24 rounded-xl border border-zinc-200 bg-zinc-50/70 px-2.5 py-2 font-mono text-xs font-bold text-zinc-900 focus:border-zinc-400 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center rounded-xl bg-zinc-900 px-3 py-2 text-white hover:bg-zinc-800 transition-colors cursor-pointer"
                title="Registrar gasto"
              >
                <Plus className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-2.5 space-y-1.5">
              {state.expenses.map((exp) => (
                <div
                  key={exp.id}
                  className="group flex items-center justify-between rounded-xl bg-zinc-50 px-3 py-2 text-xs"
                >
                  <div className="min-w-0 pr-2">
                    <span className="font-medium text-zinc-800">{exp.description}</span>
                    <span className="ml-2 text-[11px] text-zinc-400">
                      {formatDateShort(exp.date)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-zinc-700">
                      -{formatBRL(exp.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveExpense(exp.id)}
                      className="opacity-0 group-hover:opacity-100 text-zinc-400 hover:text-red-600 transition-opacity cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Discreet Data Management */}
          <div className="rounded-2xl border border-zinc-200/70 bg-zinc-50/60 p-4 space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Dados do Aplicativo
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleBackup}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Salvar Backup
              </button>

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-600 hover:bg-red-50 hover:text-[#D60008] transition-colors cursor-pointer"
                >
                  Zerar pedidos p/ começar do zero
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClearSamples();
                      setConfirmReset(false);
                    }}
                    className="rounded-xl bg-[#D60008] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                  >
                    Confirmar limpeza
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded-xl px-2 py-1.5 text-xs text-zinc-500 cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              )}

              {!state.isSampleData && (
                <button
                  type="button"
                  onClick={onRestoreSamples}
                  className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-600 hover:bg-zinc-100 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  Restaurar exemplos
                </button>
              )}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
};
