import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Search, Wallet, X } from 'lucide-react';
import { RealizeHeaderLockup } from './components/BrandAssets';
import { KanbanCard } from './components/KanbanCard';
import { OrderDetailDrawer } from './components/OrderDetailDrawer';
import { QuickNewOrderModal } from './components/QuickNewOrderModal';
import { SimpleCashDrawer } from './components/SimpleCashDrawer';
import { getInitialKanbanState, todayISO } from './data/kanbanSeed';
import {
  KANBAN_COLUMNS,
  KanbanAppState,
  KanbanOrder,
  KanbanStage,
  SimpleExpense,
} from './types/kanban';
import { formatBRL, getPaymentStatus } from './utils/kanbanHelpers';

const STORAGE_KEY = 'realize_kanban_real_v3';

type QuickFilter = 'todos' | 'parados' | 'falta_50' | 'hoje_atrasados';

export const App: React.FC = () => {
  const [state, setState] = useState<KanbanAppState>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as KanbanAppState;
        if (parsed && Array.isArray(parsed.orders)) {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return getInitialKanbanState();
  });

  const [search, setSearch] = useState('');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('todos');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [isCashOpen, setIsCashOpen] = useState(false);
  const [draggedOrderId, setDraggedOrderId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<KanbanStage | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state]);

  // Shortcut 'N' to open New Order
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (selectedOrderId || isNewModalOpen || isCashOpen) return;
      if ((e.key === 'n' || e.key === 'N') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setIsNewModalOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedOrderId, isNewModalOpen, isCashOpen]);

  const selectedOrder = useMemo(
    () => state.orders.find((o) => o.id === selectedOrderId) || null,
    [state.orders, selectedOrderId]
  );

  const editingOrder = useMemo(
    () => state.orders.find((o) => o.id === editingOrderId) || null,
    [state.orders, editingOrderId]
  );

  const today = todayISO();

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.orders.filter((o) => {
      if (quickFilter === 'parados') {
        if (!o.isPaused && o.stage !== 'parado') return false;
      } else if (quickFilter === 'falta_50') {
        const pay = getPaymentStatus(o);
        if (pay.kind !== 'pendente' && pay.kind !== 'parcial') return false;
      } else if (quickFilter === 'hoje_atrasados') {
        if (o.stage === 'entregue' || o.dueDate > today) return false;
      }

      if (!q) return true;
      return (
        o.clientName.toLowerCase().includes(q) ||
        o.title.toLowerCase().includes(q) ||
        o.code.toLowerCase().includes(q) ||
        o.category.toLowerCase().includes(q) ||
        o.responsible.toLowerCase().includes(q)
      );
    });
  }, [state.orders, search, quickFilter, today]);

  const totalToReceive = useMemo(
    () =>
      state.orders.reduce(
        (acc, o) => acc + Math.max(0, (o.totalValue || 0) - (o.paidValue || 0)),
        0
      ),
    [state.orders]
  );

  const pausedCount = useMemo(
    () => state.orders.filter((o) => Boolean(o.isPaused) || o.stage === 'parado').length,
    [state.orders]
  );

  const missingHalfCount = useMemo(
    () =>
      state.orders.filter((o) => {
        const p = getPaymentStatus(o);
        return (p.kind === 'pendente' || p.kind === 'parcial') && o.stage !== 'entregue';
      }).length,
    [state.orders]
  );

  const handleUpdateOrder = (orderId: string, patch: Partial<KanbanOrder>) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) => (o.id === orderId ? { ...o, ...patch } : o)),
    }));
  };

  const handleCreateOrder = (newOrder: KanbanOrder) => {
    setState((prev) => ({
      ...prev,
      orders: [newOrder, ...prev.orders],
      nextCodeNumber: prev.nextCodeNumber + 1,
    }));
  };

  const handleDeleteOrder = (orderId: string) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.filter((o) => o.id !== orderId),
    }));
  };

  const handleAddExpense = (exp: SimpleExpense) => {
    setState((prev) => ({
      ...prev,
      expenses: [exp, ...prev.expenses],
    }));
  };

  const handleRemoveExpense = (id: string) => {
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((e) => e.id !== id),
    }));
  };

  const handleClearSamples = () => {
    setState((prev) => ({
      ...prev,
      orders: [],
      expenses: [],
      nextCodeNumber: 101,
      isSampleData: false,
    }));
  };

  const handleRestoreSamples = () => {
    setState(getInitialKanbanState());
  };

  // Drag & Drop handlers
  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, orderId: string) => {
    setDraggedOrderId(orderId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', orderId);
  };

  const handleDragOverColumn = (e: React.DragEvent<HTMLElement>, stage: KanbanStage) => {
    e.preventDefault();
    if (dragOverStage !== stage) {
      setDragOverStage(stage);
    }
  };

  const handleDropOnColumn = (e: React.DragEvent<HTMLElement>, stage: KanbanStage) => {
    e.preventDefault();
    const id = draggedOrderId || e.dataTransfer.getData('text/plain');
    if (id) {
      handleUpdateOrder(id, {
        stage,
        isPaused: stage === 'parado',
      });
    }
    setDraggedOrderId(null);
    setDragOverStage(null);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F5F7] text-zinc-900">
      {/* Clean Minimal Top Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#161618] px-4 py-3 text-white shadow-xs sm:px-6">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-4">
            <RealizeHeaderLockup theme="dark" compact={true} />
          </div>

          {/* Search & Simple Quick Filters */}
          <div className="order-3 flex w-full flex-wrap items-center gap-2 lg:order-2 lg:w-auto">
            <div className="relative flex-1 sm:w-64 lg:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar cliente, serviço ou #código..."
                className="w-full rounded-xl border border-zinc-700/80 bg-zinc-800/80 py-2 pr-8 pl-9 text-xs text-white placeholder:text-zinc-400 focus:border-zinc-500 focus:bg-zinc-800 focus:outline-none transition-all"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 rounded-xl bg-zinc-800/80 p-1">
              <button
                type="button"
                onClick={() => setQuickFilter('todos')}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                  quickFilter === 'todos'
                    ? 'bg-white text-zinc-900 shadow-xs'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                Todos
              </button>
              <button
                type="button"
                onClick={() =>
                  setQuickFilter(quickFilter === 'parados' ? 'todos' : 'parados')
                }
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                  quickFilter === 'parados'
                    ? 'bg-amber-500 text-zinc-950 shadow-xs'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                Parados {pausedCount > 0 ? `(${pausedCount})` : ''}
              </button>
              <button
                type="button"
                onClick={() =>
                  setQuickFilter(quickFilter === 'falta_50' ? 'todos' : 'falta_50')
                }
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                  quickFilter === 'falta_50'
                    ? 'bg-[#D60008] text-white shadow-xs'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                Falta 50% {missingHalfCount > 0 ? `(${missingHalfCount})` : ''}
              </button>
              <button
                type="button"
                onClick={() =>
                  setQuickFilter(
                    quickFilter === 'hoje_atrasados' ? 'todos' : 'hoje_atrasados'
                  )
                }
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                  quickFilter === 'hoje_atrasados'
                    ? 'bg-amber-500 text-zinc-950 shadow-xs'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                Para Hoje / Atrasados
              </button>
            </div>
          </div>

          {/* Right Actions: Caixa Summary Pill + Novo Pedido */}
          <div className="order-2 flex items-center gap-2.5 lg:order-3">
            <button
              type="button"
              onClick={() => setIsCashOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-700/80 bg-zinc-800/80 px-3.5 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-700/80 active:scale-[0.98] transition-all cursor-pointer"
              title="Abrir resumo simples do caixa e valores a receber"
            >
              <Wallet className="h-3.5 w-3.5 text-emerald-400" />
              <span className="hidden sm:inline text-zinc-400">A receber:</span>
              <span className="font-mono font-bold text-white tabular-nums">
                {formatBRL(totalToReceive, true)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsNewModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#D60008] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#B80007] active:scale-[0.98] transition-all cursor-pointer"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              Novo Pedido
            </button>
          </div>
        </div>
      </header>

      {/* Main Kanban Board */}
      <main className="mx-auto flex w-full max-w-[1720px] flex-1 overflow-x-auto px-4 py-5 sm:px-6">
        <div className="grid min-w-[1320px] flex-1 grid-cols-6 gap-3.5 items-start">
          {KANBAN_COLUMNS.map((col) => {
            const colOrders = filteredOrders.filter((o) => o.stage === col.id);
            const colTotal = colOrders.reduce((acc, o) => acc + (o.totalValue || 0), 0);
            const isOver = dragOverStage === col.id;
            const isPausedCol = col.id === 'parado';

            return (
              <section
                key={col.id}
                onDragOver={(e) => handleDragOverColumn(e, col.id)}
                onDragLeave={() => {
                  if (dragOverStage === col.id) setDragOverStage(null);
                }}
                onDrop={(e) => handleDropOnColumn(e, col.id)}
                className={`flex min-h-[calc(100vh-125px)] flex-col rounded-3xl p-3 transition-all duration-200 ${
                  isOver
                    ? 'bg-red-50/70 ring-2 ring-[#D60008]/40'
                    : isPausedCol
                    ? 'bg-amber-50/80 ring-1 ring-amber-200/70'
                    : 'bg-[#EAECEF]/75'
                }`}
              >
                {/* Column Header */}
                <div className="mb-3 flex items-center justify-between px-2 pt-1">
                  <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${col.dotColor}`} />
                    <h2 className="text-[13px] font-extrabold text-zinc-800">
                      {col.title}
                    </h2>
                    <span className="rounded-full bg-white/90 px-2 py-0.5 font-mono text-[11px] font-bold text-zinc-600 shadow-2xs">
                      {colOrders.length}
                    </span>
                  </div>

                  {colTotal > 0 && (
                    <span className="font-mono text-[11px] font-semibold text-zinc-400 tabular-nums">
                      {formatBRL(colTotal, true)}
                    </span>
                  )}
                </div>

                {/* Cards Stack */}
                <div className="flex flex-1 flex-col gap-2.5">
                  {colOrders.map((order) => (
                    <KanbanCard
                      key={order.id}
                      order={order}
                      onSelect={(o) => setSelectedOrderId(o.id)}
                      onEdit={(o) => setEditingOrderId(o.id)}
                      onDragStart={handleDragStart}
                    />
                  ))}

                  {colOrders.length === 0 && (
                    <div className="flex flex-1 items-center justify-center rounded-2xl border border-dashed border-zinc-300/70 p-6 text-center">
                      <p className="text-xs font-medium text-zinc-400">
                        Nenhum pedido aqui
                      </p>
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </main>

      {/* Slide-over Order Details */}
      <OrderDetailDrawer
        order={selectedOrder}
        teamMembers={state.teamMembers}
        onClose={() => setSelectedOrderId(null)}
        onEdit={(o) => setEditingOrderId(o.id)}
        onUpdate={handleUpdateOrder}
        onDelete={handleDeleteOrder}
      />

      {/* Quick New / Edit Order Modal */}
      <QuickNewOrderModal
        isOpen={isNewModalOpen || Boolean(editingOrder)}
        editOrder={editingOrder}
        teamMembers={state.teamMembers}
        nextCodeNumber={state.nextCodeNumber}
        onClose={() => {
          setIsNewModalOpen(false);
          setEditingOrderId(null);
        }}
        onCreate={handleCreateOrder}
        onSaveEdit={handleUpdateOrder}
      />

      {/* Optional Simple Cash Summary Drawer */}
      <SimpleCashDrawer
        isOpen={isCashOpen}
        state={state}
        onClose={() => setIsCashOpen(false)}
        onSelectOrder={(o) => setSelectedOrderId(o.id)}
        onAddExpense={handleAddExpense}
        onRemoveExpense={handleRemoveExpense}
        onClearSamples={handleClearSamples}
        onRestoreSamples={handleRestoreSamples}
      />
    </div>
  );
};

export default App;
