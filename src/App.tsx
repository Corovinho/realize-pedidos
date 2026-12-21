import React, { useEffect, useMemo, useState } from 'react';
import { ActiveView, OrderStage, ServiceOrder } from './types/domain';
import { useRealize } from './store/RealizeContext';
import { isOrderDueToday, isOrderOverdue } from './utils/formatters';
import { PinLockScreen } from './components/PinLockScreen';
import { LayoutShell } from './components/LayoutShell';
import { OwnerCommandCenter } from './components/OwnerCommandCenter';
import { OrdersModule } from './components/OrdersModule';
import { TeamDispatchModule } from './components/TeamDispatchModule';
import { FinanceModule } from './components/FinanceModule';
import { NewOrderModal } from './components/NewOrderModal';
import { PrintableWorkOrderModal } from './components/PrintableWorkOrderModal';
import { SettingsBackupModal } from './components/SettingsBackupModal';

const SESSION_UNLOCK_KEY = 'realize_owner_unlocked_v1';

export const App: React.FC = () => {
  const { state, resetToCleanWorkspace } = useRealize();

  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(SESSION_UNLOCK_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [activeView, setActiveView] = useState<ActiveView>('comando');
  const [ordersFilterHint, setOrdersFilterHint] = useState<
    OrderStage | 'todas' | 'atrasadas' | 'sem_sinal'
  >('todas');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [isNewOrderOpen, setIsNewOrderOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<ServiceOrder | null>(null);
  const [printingOrder, setPrintingOrder] = useState<ServiceOrder | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const handleUnlock = () => {
    setIsUnlocked(true);
    try {
      sessionStorage.setItem(SESSION_UNLOCK_KEY, 'true');
    } catch {
      // ignore
    }
  };

  const handleLock = () => {
    setIsUnlocked(false);
    try {
      sessionStorage.removeItem(SESSION_UNLOCK_KEY);
    } catch {
      // ignore
    }
  };

  // Global keyboard shortcut: 'N' opens New O.S. when unlocked & not typing in an input
  useEffect(() => {
    if (!isUnlocked) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isInput) return;

      if ((e.key === 'n' || e.key === 'N') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setEditingOrder(null);
        setIsNewOrderOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isUnlocked]);

  const urgentAlertsCount = useMemo(() => {
    return state.orders.filter((o) => {
      if (o.stage === 'entregue') return false;
      const overdue = isOrderOverdue(o.dueDate, o.stage);
      const dueToday = isOrderDueToday(o.dueDate, o.stage) && o.stage !== 'pronto_retirada';
      const blocked = o.bottleneck !== 'nenhum';
      const riskyNoDeposit =
        (o.stage === 'fila_producao' ||
          o.stage === 'em_execucao' ||
          o.stage === 'acabamento_instalacao') &&
        o.amountPaid < o.totalPrice * 0.45;
      return overdue || dueToday || blocked || riskyNoDeposit;
    }).length;
  }, [state.orders]);

  const pendingReceivablesCount = useMemo(() => {
    return state.orders.filter((o) => o.totalPrice - o.amountPaid > 0.5).length;
  }, [state.orders]);

  const handleNavigateFromCommand = (view: ActiveView, filterHint?: string) => {
    if (view === 'ordens' && filterHint) {
      setOrdersFilterHint(
        filterHint as OrderStage | 'todas' | 'atrasadas' | 'sem_sinal'
      );
    } else if (view === 'ordens') {
      setOrdersFilterHint('todas');
    }
    setActiveView(view);
  };

  const handleOpenNewOrder = (orderToEdit?: ServiceOrder) => {
    setEditingOrder(orderToEdit || null);
    setIsNewOrderOpen(true);
  };

  if (!isUnlocked) {
    return (
      <PinLockScreen
        expectedPin={state.settings.ownerPin}
        companyName={state.settings.companyName}
        onUnlock={handleUnlock}
      />
    );
  }

  return (
    <>
      <LayoutShell
        activeView={activeView}
        onSelectView={(v) => {
          if (v === 'ordens') setOrdersFilterHint('todas');
          setActiveView(v);
        }}
        onOpenNewOrder={() => handleOpenNewOrder()}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onLockSession={handleLock}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        urgentAlertsCount={urgentAlertsCount}
        pendingReceivablesCount={pendingReceivablesCount}
        isDemoData={state.isDemoData}
        onClearDemoData={resetToCleanWorkspace}
      >
        {activeView === 'comando' && (
          <OwnerCommandCenter
            onNavigate={handleNavigateFromCommand}
            onOpenNewOrder={() => handleOpenNewOrder()}
            onOpenPrintOrder={(o) => setPrintingOrder(o)}
          />
        )}

        {activeView === 'ordens' && (
          <OrdersModule
            searchQuery={searchQuery}
            initialStageFilter={ordersFilterHint}
            onOpenNewOrder={(o) => handleOpenNewOrder(o)}
            onOpenPrintOrder={(o) => setPrintingOrder(o)}
          />
        )}

        {activeView === 'equipe' && (
          <TeamDispatchModule
            onOpenPrintOrder={(o) => setPrintingOrder(o)}
            onOpenEditOrder={(o) => handleOpenNewOrder(o)}
          />
        )}

        {activeView === 'financeiro' && (
          <FinanceModule
            searchQuery={searchQuery}
            onInspectOrder={(o) => handleOpenNewOrder(o)}
          />
        )}
      </LayoutShell>

      <NewOrderModal
        isOpen={isNewOrderOpen}
        editOrder={editingOrder}
        onClose={() => {
          setIsNewOrderOpen(false);
          setEditingOrder(null);
        }}
      />

      <PrintableWorkOrderModal
        order={printingOrder}
        onClose={() => setPrintingOrder(null)}
      />

      <SettingsBackupModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />
    </>
  );
};

export default App;
