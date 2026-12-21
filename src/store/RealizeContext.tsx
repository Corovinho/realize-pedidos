import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  BottleneckReason,
  CatalogPreset,
  CompanySettings,
  FinancialTransaction,
  OrderStage,
  PaymentMethod,
  RealizeState,
  ServiceOrder,
  StockMaterial,
  TeamOperator,
} from '../types/domain';
import { getInitialRealizeState, getCleanProductionState } from '../data/initialData';
import { getTodayISO, STAGE_ORDER } from '../utils/formatters';

const STORAGE_KEY = 'realize_cv_gestao_v1';

export interface NewOrderInput {
  dueDate: string;
  dueTime?: string;
  clientName: string;
  clientCompany?: string;
  clientPhone: string;
  title: string;
  category: ServiceOrder['category'];
  sector: ServiceOrder['sector'];
  assignedOperatorId: string;
  stage: OrderStage;
  priority: ServiceOrder['priority'];
  pricingUnit: ServiceOrder['pricingUnit'];
  widthM?: number;
  heightM?: number;
  quantity: number;
  materialSpec: string;
  finishingSpec: string;
  installationAddress?: string;
  notes?: string;
  checklistLabels: string[];
  totalPrice: number;
  estimatedMaterialCost: number;
  initialDepositPaid: number;
  initialPaymentMethod: PaymentMethod;
}

export interface RealizeContextValue {
  state: RealizeState;
  addOrder: (input: NewOrderInput) => ServiceOrder;
  updateOrder: (orderId: string, patch: Partial<ServiceOrder>) => void;
  deleteOrder: (orderId: string) => void;
  advanceOrderStage: (orderId: string, targetStage?: OrderStage) => void;
  toggleChecklistItem: (orderId: string, itemId: string) => void;
  setOrderBottleneck: (orderId: string, bottleneck: BottleneckReason) => void;
  recordOrderPayment: (
    orderId: string,
    amount: number,
    method: PaymentMethod,
    note: string
  ) => void;
  addTransaction: (tx: Omit<FinancialTransaction, 'id'>) => void;
  toggleTransactionPaid: (txId: string) => void;
  deleteTransaction: (txId: string) => void;
  adjustStock: (stockId: string, delta: number) => void;
  saveStockItem: (item: Omit<StockMaterial, 'id'> & { id?: string }) => void;
  updateSettings: (patch: Partial<CompanySettings>) => void;
  resetToCleanWorkspace: () => void;
  restoreDemoWorkspace: () => void;
  importStateJson: (jsonStr: string) => { ok: boolean; error?: string };
  exportStateJson: () => string;
}

const RealizeContext = createContext<RealizeContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export const RealizeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<RealizeState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as RealizeState;
        if (parsed && Array.isArray(parsed.orders) && parsed.settings) {
          return parsed;
        }
      }
    } catch {
      // fallback to initial state
    }
    return getInitialRealizeState();
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // storage quota guard
    }
  }, [state]);

  const addOrder = (input: NewOrderInput): ServiceOrder => {
    const today = getTodayISO();
    const orderNum = state.settings.nextOrderNumber;
    const code = `OS-${orderNum}`;
    const orderId = makeId('os');
    const paid = Math.max(0, Math.min(input.totalPrice, Number(input.initialDepositPaid) || 0));

    const payments =
      paid > 0
        ? [
            {
              id: makeId('pay'),
              date: today,
              amount: paid,
              method: input.initialPaymentMethod,
              note: paid >= input.totalPrice ? 'Pagamento Integral' : 'Sinal de Entrada',
            },
          ]
        : [];

    const newOrder: ServiceOrder = {
      id: orderId,
      code,
      createdAt: today,
      dueDate: input.dueDate || today,
      dueTime: input.dueTime || '17:30',
      clientName: input.clientName.trim(),
      clientCompany: input.clientCompany?.trim() || undefined,
      clientPhone: input.clientPhone.trim(),
      title: input.title.trim(),
      category: input.category,
      sector: input.sector,
      assignedOperatorId: input.assignedOperatorId,
      stage: input.stage,
      priority: input.priority,
      bottleneck: 'nenhum',
      pricingUnit: input.pricingUnit,
      widthM: input.widthM,
      heightM: input.heightM,
      quantity: Math.max(1, input.quantity || 1),
      materialSpec: input.materialSpec.trim(),
      finishingSpec: input.finishingSpec.trim(),
      installationAddress: input.installationAddress?.trim() || undefined,
      notes: input.notes?.trim() || undefined,
      checklist: input.checklistLabels
        .filter((l) => l.trim().length > 0)
        .map((label, idx) => ({
          id: `${orderId}-chk-${idx}`,
          label: label.trim(),
          done: false,
        })),
      totalPrice: Number(input.totalPrice) || 0,
      estimatedMaterialCost: Number(input.estimatedMaterialCost) || 0,
      amountPaid: paid,
      payments,
    };

    setState((prev) => {
      const nextTransactions = [...prev.transactions];
      if (paid > 0) {
        nextTransactions.unshift({
          id: makeId('tx'),
          date: today,
          type: 'entrada',
          status: 'pago',
          description: `${code} — ${newOrder.clientName} (${payments[0].note})`,
          category: 'receita_os',
          amount: paid,
          method: input.initialPaymentMethod,
          linkedOrderId: orderId,
          linkedOrderCode: code,
        });
      }
      return {
        ...prev,
        orders: [newOrder, ...prev.orders],
        transactions: nextTransactions,
        settings: {
          ...prev.settings,
          nextOrderNumber: prev.settings.nextOrderNumber + 1,
        },
      };
    });

    return newOrder;
  };

  const updateOrder = (orderId: string, patch: Partial<ServiceOrder>) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) => (o.id === orderId ? { ...o, ...patch } : o)),
    }));
  };

  const deleteOrder = (orderId: string) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.filter((o) => o.id !== orderId),
    }));
  };

  const advanceOrderStage = (orderId: string, targetStage?: OrderStage) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) => {
        if (o.id !== orderId) return o;
        if (targetStage) {
          return {
            ...o,
            stage: targetStage,
            bottleneck: targetStage === 'entregue' ? 'nenhum' : o.bottleneck,
          };
        }
        const idx = STAGE_ORDER.indexOf(o.stage);
        const nextStage = idx >= 0 && idx < STAGE_ORDER.length - 1 ? STAGE_ORDER[idx + 1] : o.stage;
        return {
          ...o,
          stage: nextStage,
          bottleneck: nextStage === 'entregue' ? 'nenhum' : o.bottleneck,
        };
      }),
    }));
  };

  const toggleChecklistItem = (orderId: string, itemId: string) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) => {
        if (o.id !== orderId) return o;
        return {
          ...o,
          checklist: o.checklist.map((item) =>
            item.id === itemId ? { ...item, done: !item.done } : item
          ),
        };
      }),
    }));
  };

  const setOrderBottleneck = (orderId: string, bottleneck: BottleneckReason) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) => (o.id === orderId ? { ...o, bottleneck } : o)),
    }));
  };

  const recordOrderPayment = (
    orderId: string,
    amount: number,
    method: PaymentMethod,
    note: string
  ) => {
    const cleanAmount = Number(amount);
    if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) return;
    const today = getTodayISO();

    setState((prev) => {
      const target = prev.orders.find((o) => o.id === orderId);
      if (!target) return prev;

      const remaining = Math.max(0, target.totalPrice - target.amountPaid);
      const actualPay = remaining > 0 ? Math.min(cleanAmount, remaining) : cleanAmount;
      if (actualPay <= 0) return prev;

      const paymentRecord = {
        id: makeId('pay'),
        date: today,
        amount: actualPay,
        method,
        note: note || 'Recebimento O.S.',
      };

      const newPaid = Number((target.amountPaid + actualPay).toFixed(2));
      const shouldUnblockSignal =
        target.stage === 'aguardando_sinal' && newPaid >= target.totalPrice * 0.45;

      const updatedOrders = prev.orders.map((o) => {
        if (o.id !== orderId) return o;
        return {
          ...o,
          amountPaid: newPaid,
          payments: [...o.payments, paymentRecord],
          stage: shouldUnblockSignal ? ('fila_producao' as OrderStage) : o.stage,
          bottleneck:
            o.bottleneck === 'aguardando_sinal_50' && newPaid >= target.totalPrice * 0.45
              ? ('nenhum' as BottleneckReason)
              : o.bottleneck,
        };
      });

      const newTx: FinancialTransaction = {
        id: makeId('tx'),
        date: today,
        type: 'entrada',
        status: 'pago',
        description: `${target.code} — ${target.clientName} (${paymentRecord.note})`,
        category: 'receita_os',
        amount: actualPay,
        method,
        linkedOrderId: target.id,
        linkedOrderCode: target.code,
      };

      return {
        ...prev,
        orders: updatedOrders,
        transactions: [newTx, ...prev.transactions],
      };
    });
  };

  const addTransaction = (tx: Omit<FinancialTransaction, 'id'>) => {
    setState((prev) => ({
      ...prev,
      transactions: [{ ...tx, id: makeId('tx') }, ...prev.transactions],
    }));
  };

  const toggleTransactionPaid = (txId: string) => {
    const today = getTodayISO();
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) =>
        t.id === txId
          ? {
              ...t,
              status: t.status === 'pago' ? 'pendente' : 'pago',
              date: t.status === 'pendente' ? today : t.date,
            }
          : t
      ),
    }));
  };

  const deleteTransaction = (txId: string) => {
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== txId),
    }));
  };

  const adjustStock = (stockId: string, delta: number) => {
    setState((prev) => ({
      ...prev,
      stock: prev.stock.map((s) =>
        s.id === stockId ? { ...s, quantity: Math.max(0, Number((s.quantity + delta).toFixed(1))) } : s
      ),
    }));
  };

  const saveStockItem = (item: Omit<StockMaterial, 'id'> & { id?: string }) => {
    setState((prev) => {
      if (item.id) {
        return {
          ...prev,
          stock: prev.stock.map((s) => (s.id === item.id ? { ...item, id: item.id } : s)),
        };
      }
      return {
        ...prev,
        stock: [...prev.stock, { ...item, id: makeId('stk') }],
      };
    });
  };

  const updateSettings = (patch: Partial<CompanySettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const resetToCleanWorkspace = () => {
    setState((prev) => getCleanProductionState(prev.settings, prev.operators, prev.presets));
  };

  const restoreDemoWorkspace = () => {
    setState(getInitialRealizeState());
  };

  const importStateJson = (jsonStr: string): { ok: boolean; error?: string } => {
    try {
      const parsed = JSON.parse(jsonStr) as RealizeState;
      if (!parsed || !Array.isArray(parsed.orders) || !parsed.settings) {
        return { ok: false, error: 'Arquivo JSON inválido para o sistema Realize.' };
      }
      setState(parsed);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : 'Erro ao ler JSON.' };
    }
  };

  const exportStateJson = (): string => {
    return JSON.stringify(state, null, 2);
  };

  return (
    <RealizeContext.Provider
      value={{
        state,
        addOrder,
        updateOrder,
        deleteOrder,
        advanceOrderStage,
        toggleChecklistItem,
        setOrderBottleneck,
        recordOrderPayment,
        addTransaction,
        toggleTransactionPaid,
        deleteTransaction,
        adjustStock,
        saveStockItem,
        updateSettings,
        resetToCleanWorkspace,
        restoreDemoWorkspace,
        importStateJson,
        exportStateJson,
      }}
    >
      {children}
    </RealizeContext.Provider>
  );
};

export function useRealize(): RealizeContextValue {
  const ctx = useContext(RealizeContext);
  if (!ctx) {
    throw new Error('useRealize deve ser usado dentro de RealizeProvider');
  }
  return ctx;
}
