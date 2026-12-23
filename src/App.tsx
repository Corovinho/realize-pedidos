import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, RefreshCw, Search, Wallet, X } from 'lucide-react';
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

const STORAGE_KEY = 'realize_kanban_real_v4';

type QuickFilter = 'todos' | 'parados' | 'falta_50' | 'hoje_atrasados';
type MobileStageTab = 'todos' | KanbanStage;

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
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('todos');
  const [mobileStageTab, setMobileStageTab] = useState<MobileStageTab>('todos');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [isCashOpen, setIsCashOpen] = useState(false);
  const [draggedOrderId, setDraggedOrderId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<KanbanStage | null>(null);
  const [syncingSiscom, setSyncingSiscom] = useState(false);
  const [siscomConnected, setSiscomConnected] = useState(false);

  const postSiscom = useCallback((payload: Record<string, unknown>) => {
    fetch('/api/siscom', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => {
      // mantém alteração otimista local em caso de queda momentânea
    });
  }, []);

  const syncFromSiscom = useCallback(async (silent = false) => {
    if (!silent) setSyncingSiscom(true);
    try {
      const res = await fetch('/api/siscom', { cache: 'no-store' });
      if (!res.ok) return;
      const json = await res.json();
      if (json && Array.isArray(json.orders)) {
        setSiscomConnected(true);
        setState((prev) => ({
          ...prev,
          orders: json.orders,
          expenses: Array.isArray(json.expenses) ? json.expenses : prev.expenses,
          nextCodeNumber:
            typeof json.nextCodeNumber === 'number'
              ? Math.max(prev.nextCodeNumber, json.nextCodeNumber)
              : prev.nextCodeNumber,
          isSampleData: false,
        }));
      }
    } catch {
      // fallback silencioso para localStorage
    } finally {
      if (!silent) setSyncingSiscom(false);
    }
  }, []);

  useEffect(() => {
    syncFromSiscom(false);
    const timer = window.setInterval(() => {
      syncFromSiscom(true);
    }, 30000);
    return () => window.clearInterval(timer);
  }, [syncFromSiscom]);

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
      if (selectedOrderId || editingOrderId || isNewModalOpen || isCashOpen) return;
      if ((e.key === 'n' || e.key === 'N') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setIsNewModalOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedOrderId, editingOrderId, isNewModalOpen, isCashOpen]);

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
    let fullOrder: KanbanOrder | undefined;
    setState((prev) => {
      const nextOrders = prev.orders.map((o) => {
        if (o.id === orderId) {
          fullOrder = { ...o, ...patch };
          return fullOrder;
        }
        return o;
      });
      return { ...prev, orders: nextOrders };
    });
    postSiscom({ action: 'update_order', orderId, patch, fullOrder });
  };

  const handleCreateOrder = (newOrder: KanbanOrder) => {
    setState((prev) => ({
      ...prev,
      orders: [newOrder, ...prev.orders],
      nextCodeNumber: prev.nextCodeNumber + 1,
    }));
    postSiscom({ action: 'create_order', order: newOrder });
  };

  const handleDeleteOrder = (orderId: string) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.filter((o) => o.id !== orderId),
    }));
    if (selectedOrderId === orderId) setSelectedOrderId(null);
    if (editingOrderId === orderId) setEditingOrderId(null);
    postSiscom({ action: 'delete_order', orderId });
  };

  const handleAddExpense = (exp: SimpleExpense) => {
    setState((prev) => ({
      ...prev,
      expenses: [exp, ...prev.expenses],
    }));
    postSiscom({ action: 'add_expense', expense: exp });
  };

  const handleRemoveExpense = (id: string) => {
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((e) => e.id !== id),
    }));
    postSiscom({ action: 'remove_expense', id });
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

  // Drag & Drop handlers (Desktop)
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

  const mobileColumnsToRender = useMemo(() => {
    if (mobileStageTab !== 'todos') {
      return KANBAN_COLUMNS.filter((c) => c.id === mobileStageTab);
    }
    const nonEmpty = KANBAN_COLUMNS.filter((c) =>
      filteredOrders.some((o) => o.stage === c.id)
    );
    return nonEmpty.length > 0 ? nonEmpty : [KANBAN_COLUMNS[2]];
  }, [mobileStageTab, filteredOrders]);

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F5F7] text-zinc-900">
      {/* Sleek Adaptive Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#161618] text-white shadow-xs">
        <div className="mx-auto flex max-w-[1720px] items-center justify-between gap-2 px-3.5 py-2.5 sm:px-6 sm:py-3">
          {/* Brand */}
          <div className="shrink-0">
            <RealizeHeaderLockup theme="dark" compact={true} />
          </div>

          {/* Desktop Search & Quick Filters */}
          <div className="hidden lg:flex items-center gap-2">
            <div className="relative w-72">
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
                    ? 'bg-amber-400 text-zinc-950 shadow-xs'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                Para Hoje / Atrasados
              </button>
            </div>
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            {/* Mobile Search Toggle */}
            <button
              type="button"
              onClick={() => setShowMobileSearch((s) => !s)}
              aria-label="Buscar pedido"
              className={`lg:hidden flex h-9 w-9 items-center justify-center rounded-xl border transition-all cursor-pointer ${
                showMobileSearch || search
                  ? 'border-zinc-500 bg-zinc-700 text-white'
                  : 'border-zinc-700/80 bg-zinc-800/80 text-zinc-300'
              }`}
            >
              <Search className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => syncFromSiscom(false)}
              disabled={syncingSiscom}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-700/80 bg-zinc-800/80 px-2.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-700/80 active:scale-[0.98] transition-all sm:h-auto sm:px-3 sm:py-2 cursor-pointer disabled:opacity-50"
              title="Sincronizar agora com o SISCOM (a partir de 21/12/2026)"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  siscomConnected ? 'text-emerald-400' : 'text-zinc-400'
                } ${syncingSiscom ? 'animate-spin' : ''}`}
              />
              <span className="hidden md:inline">
                {siscomConnected ? 'SISCOM' : 'Sincronizar'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsCashOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-700/80 bg-zinc-800/80 px-2.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-700/80 active:scale-[0.98] transition-all sm:h-auto sm:px-3.5 sm:py-2 cursor-pointer"
              title="Abrir resumo simples do caixa e valores a receber"
            >
              <Wallet className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              <span className="hidden sm:inline text-zinc-400">A receber:</span>
              <span className="font-mono font-bold text-white tabular-nums">
                {formatBRL(totalToReceive, true)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsNewModalOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-[#D60008] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#B80007] active:scale-[0.98] transition-all cursor-pointer"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              Novo Pedido
            </button>
          </div>
        </div>

        {/* Mobile Expandable Search Input */}
        {showMobileSearch && (
          <div className="border-t border-zinc-800 px-3.5 py-2.5 lg:hidden">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar cliente, serviço ou #código..."
                className="w-full rounded-xl border border-zinc-700 bg-zinc-800 py-2.5 pr-9 pl-9 text-sm text-white placeholder:text-zinc-400 focus:border-zinc-500 focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-zinc-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* MOBILE STAGE TABS & QUICK FILTER BAR (< lg) */}
      <div className="sticky top-[57px] z-20 border-b border-zinc-200/80 bg-[#F4F5F7]/95 backdrop-blur-md lg:hidden">
        {/* Horizontal Stage Pills */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto px-3.5 pt-3 pb-2">
          <button
            type="button"
            onClick={() => setMobileStageTab('todos')}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
              mobileStageTab === 'todos'
                ? 'bg-zinc-900 text-white shadow-xs'
                : 'bg-white text-zinc-600 border border-zinc-200/80'
            }`}
          >
            Todos
            <span
              className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                mobileStageTab === 'todos'
                  ? 'bg-white/20 text-white'
                  : 'bg-zinc-100 text-zinc-500'
              }`}
            >
              {filteredOrders.length}
            </span>
          </button>

          {KANBAN_COLUMNS.map((col) => {
            const count = filteredOrders.filter((o) => o.stage === col.id).length;
            const active = mobileStageTab === col.id;
            const isPausedCol = col.id === 'parado';
            return (
              <button
                key={col.id}
                type="button"
                onClick={() => setMobileStageTab(col.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? isPausedCol
                      ? 'bg-amber-500 text-zinc-950 shadow-xs'
                      : 'bg-zinc-900 text-white shadow-xs'
                    : isPausedCol && count > 0
                    ? 'bg-amber-50 text-amber-900 border border-amber-300'
                    : 'bg-white text-zinc-600 border border-zinc-200/80'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    active && !isPausedCol ? 'bg-white' : col.dotColor
                  }`}
                />
                {col.title}
                {count > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                      active
                        ? isPausedCol
                          ? 'bg-zinc-950/15 text-zinc-950'
                          : 'bg-white/20 text-white'
                        : 'bg-zinc-100 text-zinc-600'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Subtle Single-Line Filter Chips */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto px-3.5 pb-2.5">
          {[
            { id: 'todos', label: 'Sem filtro' },
            {
              id: 'parados',
              label: `Parados${pausedCount > 0 ? ` (${pausedCount})` : ''}`,
            },
            {
              id: 'falta_50',
              label: `Falta 50%${missingHalfCount > 0 ? ` (${missingHalfCount})` : ''}`,
            },
            { id: 'hoje_atrasados', label: 'Hoje / Atrasados' },
          ].map((f) => {
            const active = quickFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() =>
                  setQuickFilter(
                    active && f.id !== 'todos' ? 'todos' : (f.id as QuickFilter)
                  )
                }
                className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
                  active
                    ? f.id === 'parados'
                      ? 'bg-amber-500 text-zinc-950'
                      : f.id === 'falta_50'
                      ? 'bg-[#D60008] text-white'
                      : 'bg-zinc-800 text-white'
                    : 'bg-zinc-200/70 text-zinc-600'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* MOBILE CLEAN VERTICAL BOARD (< lg) */}
      <main className="flex-1 px-3.5 pt-4 pb-24 space-y-5 lg:hidden">
        {mobileColumnsToRender.map((col) => {
          const colOrders = filteredOrders.filter((o) => o.stage === col.id);
          const colTotal = colOrders.reduce((acc, o) => acc + (o.totalValue || 0), 0);
          const isPausedCol = col.id === 'parado';

          return (
            <section key={col.id} className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${col.dotColor}`} />
                  <h2 className="text-sm font-extrabold text-zinc-800">
                    {col.title}
                  </h2>
                  <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-zinc-500 shadow-2xs">
                    {colOrders.length}
                  </span>
                </div>
                {colTotal > 0 && (
                  <span className="font-mono text-xs font-semibold text-zinc-400">
                    {formatBRL(colTotal, true)}
                  </span>
                )}
              </div>

              {colOrders.length > 0 ? (
                <div className="space-y-3">
                  {colOrders.map((order) => (
                    <KanbanCard
                      key={order.id}
                      order={order}
                      onSelect={(o) => setSelectedOrderId(o.id)}
                      onEdit={(o) => setEditingOrderId(o.id)}
                      onDragStart={handleDragStart}
                    />
                  ))}
                </div>
              ) : (
                <div
                  className={`rounded-2xl border border-dashed p-8 text-center ${
                    isPausedCol
                      ? 'border-amber-300/80 bg-amber-50/40'
                      : 'border-zinc-300/80 bg-white/60'
                  }`}
                >
                  <p className="text-xs font-medium text-zinc-400">
                    Nenhum pedido em {col.title}
                  </p>
                </div>
              )}
            </section>
          );
        })}
      </main>

      {/* MOBILE FLOATING "+ Novo Pedido" BUTTON */}
      <div className="fixed right-4 bottom-5 z-30 sm:hidden">
        <button
          type="button"
          onClick={() => setIsNewModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-full bg-[#D60008] px-5 py-3.5 text-sm font-bold text-white shadow-[0_8px_24px_rgba(214,0,8,0.35)] active:scale-95 transition-transform cursor-pointer"
        >
          <Plus className="h-5 w-5 stroke-[2.5]" />
          Novo Pedido
        </button>
      </div>

      {/* DESKTOP 6-COLUMN KANBAN BOARD (>= lg) */}
      <main className="mx-auto hidden w-full max-w-[1720px] flex-1 overflow-x-auto px-6 py-5 lg:flex">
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

      {/* Slide-over / Mobile Bottom Sheet Order Details */}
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
        onDelete={handleDeleteOrder}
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
