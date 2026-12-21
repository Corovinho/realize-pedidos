import {
  ExpenseCategory,
  FinancialTransaction,
  OrderStage,
  RealizeState,
  ServiceCategory,
  ServiceOrder,
} from '../types/domain';
import {
  CATEGORY_LABELS,
  EXPENSE_CATEGORY_LABELS,
  getTodayISO,
} from './formatters';

export interface CategoryProfitabilityItem {
  category: ServiceCategory;
  label: string;
  revenue: number;
  estimatedCost: number;
  grossProfit: number;
  marginPercent: number;
  orderCount: number;
  receivedAmount: number;
  openBalance: number;
}

export interface ExpenseBreakdownItem {
  category: ExpenseCategory;
  label: string;
  paidAmount: number;
  pendingAmount: number;
  totalAmount: number;
  sharePercent: number;
  count: number;
}

export interface FinancialSummary {
  cashInPaid: number;
  cashOutPaid: number;
  netCashBalance: number;
  pendingPayablesTotal: number;
  overduePayablesCount: number;
  overduePayablesTotal: number;
  receivablesFromOrdersTotal: number;
  openOrdersCount: number;
  readyToCollectNowTotal: number;
  readyToCollectOrdersCount: number;
  ordersInProductionWithoutDeposit: ServiceOrder[];
  totalOrdersRevenue: number;
  totalOrdersMaterialCost: number;
  totalOrdersGrossProfit: number;
  averageMarginPercent: number;
  categoryProfitability: CategoryProfitabilityItem[];
  expenseBreakdown: ExpenseBreakdownItem[];
}

const PRODUCTION_RISK_STAGES: OrderStage[] = [
  'fila_producao',
  'em_execucao',
  'acabamento_instalacao',
];

const ALL_SERVICE_CATEGORIES: ServiceCategory[] = [
  'fachadas_acm',
  'impressao_digital',
  'laser_cnc',
  'sinalizacao_interna',
  'brindes_especiais',
];

const ALL_EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'chapas_acm_acrilico_mdf',
  'lonas_vinil_tintas',
  'serralheria_led_terceiros',
  'folha_comissoes',
  'energia_aluguel_fixos',
  'manutencao_maquinas',
  'outros',
];

function safeNum(val: unknown): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : 0;
}

function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function getOrderRemainingBalance(order: ServiceOrder): number {
  return round2(Math.max(0, safeNum(order.totalPrice) - safeNum(order.amountPaid)));
}

export function computeOrderMarginPercent(order: ServiceOrder): number {
  const total = safeNum(order.totalPrice);
  const cost = safeNum(order.estimatedMaterialCost);
  if (total <= 0) return 0;
  return round2(((total - cost) / total) * 100);
}

export function isTransactionOverdue(
  tx: FinancialTransaction,
  todayIso: string = getTodayISO()
): boolean {
  if (tx.status !== 'pendente') return false;
  const effectiveDue = (tx.dueDate || tx.date || '').slice(0, 10);
  if (!effectiveDue) return false;
  return effectiveDue < todayIso;
}

export function computeFinancialSummary(
  state: Pick<RealizeState, 'orders' | 'transactions'>
): FinancialSummary {
  const todayIso = getTodayISO();
  const orders = Array.isArray(state.orders) ? state.orders : [];
  const transactions = Array.isArray(state.transactions) ? state.transactions : [];

  let cashInPaid = 0;
  let cashOutPaid = 0;
  let pendingPayablesTotal = 0;
  let overduePayablesCount = 0;
  let overduePayablesTotal = 0;

  const expenseMap: Record<
    ExpenseCategory,
    { paidAmount: number; pendingAmount: number; count: number }
  > = {
    chapas_acm_acrilico_mdf: { paidAmount: 0, pendingAmount: 0, count: 0 },
    lonas_vinil_tintas: { paidAmount: 0, pendingAmount: 0, count: 0 },
    serralheria_led_terceiros: { paidAmount: 0, pendingAmount: 0, count: 0 },
    folha_comissoes: { paidAmount: 0, pendingAmount: 0, count: 0 },
    energia_aluguel_fixos: { paidAmount: 0, pendingAmount: 0, count: 0 },
    manutencao_maquinas: { paidAmount: 0, pendingAmount: 0, count: 0 },
    outros: { paidAmount: 0, pendingAmount: 0, count: 0 },
  };

  for (const tx of transactions) {
    const amount = Math.max(0, safeNum(tx.amount));
    if (tx.type === 'entrada') {
      if (tx.status === 'pago') {
        cashInPaid += amount;
      }
    } else if (tx.type === 'saida') {
      if (tx.status === 'pago') {
        cashOutPaid += amount;
      } else if (tx.status === 'pendente') {
        pendingPayablesTotal += amount;
        if (isTransactionOverdue(tx, todayIso)) {
          overduePayablesCount += 1;
          overduePayablesTotal += amount;
        }
      }

      const expCat: ExpenseCategory =
        tx.category !== 'receita_os' &&
        tx.category !== 'receita_avulsa' &&
        tx.category in expenseMap
          ? (tx.category as ExpenseCategory)
          : 'outros';

      if (tx.status === 'pago') {
        expenseMap[expCat].paidAmount += amount;
      } else {
        expenseMap[expCat].pendingAmount += amount;
      }
      expenseMap[expCat].count += 1;
    }
  }

  let receivablesFromOrdersTotal = 0;
  let openOrdersCount = 0;
  let readyToCollectNowTotal = 0;
  let readyToCollectOrdersCount = 0;
  let totalOrdersRevenue = 0;
  let totalOrdersMaterialCost = 0;

  const ordersInProductionWithoutDeposit: ServiceOrder[] = [];

  const categoryMap: Record<
    ServiceCategory,
    {
      revenue: number;
      estimatedCost: number;
      orderCount: number;
      receivedAmount: number;
      openBalance: number;
    }
  > = {
    fachadas_acm: {
      revenue: 0,
      estimatedCost: 0,
      orderCount: 0,
      receivedAmount: 0,
      openBalance: 0,
    },
    impressao_digital: {
      revenue: 0,
      estimatedCost: 0,
      orderCount: 0,
      receivedAmount: 0,
      openBalance: 0,
    },
    laser_cnc: {
      revenue: 0,
      estimatedCost: 0,
      orderCount: 0,
      receivedAmount: 0,
      openBalance: 0,
    },
    sinalizacao_interna: {
      revenue: 0,
      estimatedCost: 0,
      orderCount: 0,
      receivedAmount: 0,
      openBalance: 0,
    },
    brindes_especiais: {
      revenue: 0,
      estimatedCost: 0,
      orderCount: 0,
      receivedAmount: 0,
      openBalance: 0,
    },
  };

  for (const order of orders) {
    const price = Math.max(0, safeNum(order.totalPrice));
    const cost = Math.max(0, safeNum(order.estimatedMaterialCost));
    const paid = Math.max(0, safeNum(order.amountPaid));
    const remaining = Math.max(0, round2(price - paid));

    totalOrdersRevenue += price;
    totalOrdersMaterialCost += cost;

    if (remaining > 0) {
      receivablesFromOrdersTotal += remaining;
      openOrdersCount += 1;

      if (order.stage === 'pronto_retirada' || order.stage === 'entregue') {
        readyToCollectNowTotal += remaining;
        readyToCollectOrdersCount += 1;
      }
    }

    if (
      PRODUCTION_RISK_STAGES.includes(order.stage) &&
      price > 0 &&
      paid < price * 0.45
    ) {
      ordersInProductionWithoutDeposit.push(order);
    }

    const cat = order.category in categoryMap ? order.category : 'brindes_especiais';
    categoryMap[cat].revenue += price;
    categoryMap[cat].estimatedCost += cost;
    categoryMap[cat].orderCount += 1;
    categoryMap[cat].receivedAmount += Math.min(price, paid);
    categoryMap[cat].openBalance += remaining;
  }

  const totalOrdersGrossProfit = round2(totalOrdersRevenue - totalOrdersMaterialCost);
  const averageMarginPercent =
    totalOrdersRevenue > 0
      ? round2(((totalOrdersRevenue - totalOrdersMaterialCost) / totalOrdersRevenue) * 100)
      : 0;

  const categoryProfitability: CategoryProfitabilityItem[] = ALL_SERVICE_CATEGORIES.map(
    (category) => {
      const bucket = categoryMap[category];
      const revenue = round2(bucket.revenue);
      const estimatedCost = round2(bucket.estimatedCost);
      const grossProfit = round2(revenue - estimatedCost);
      const marginPercent =
        revenue > 0 ? round2(((revenue - estimatedCost) / revenue) * 100) : 0;

      return {
        category,
        label: CATEGORY_LABELS[category],
        revenue,
        estimatedCost,
        grossProfit,
        marginPercent,
        orderCount: bucket.orderCount,
        receivedAmount: round2(bucket.receivedAmount),
        openBalance: round2(bucket.openBalance),
      };
    }
  ).sort((a, b) => b.revenue - a.revenue);

  const totalAllExpenses = ALL_EXPENSE_CATEGORIES.reduce(
    (acc, cat) => acc + expenseMap[cat].paidAmount + expenseMap[cat].pendingAmount,
    0
  );

  const expenseBreakdown: ExpenseBreakdownItem[] = ALL_EXPENSE_CATEGORIES.map(
    (category) => {
      const bucket = expenseMap[category];
      const paidAmount = round2(bucket.paidAmount);
      const pendingAmount = round2(bucket.pendingAmount);
      const totalAmount = round2(paidAmount + pendingAmount);
      const sharePercent =
        totalAllExpenses > 0 ? round2((totalAmount / totalAllExpenses) * 100) : 0;

      return {
        category,
        label: EXPENSE_CATEGORY_LABELS[category],
        paidAmount,
        pendingAmount,
        totalAmount,
        sharePercent,
        count: bucket.count,
      };
    }
  ).sort((a, b) => b.totalAmount - a.totalAmount);

  return {
    cashInPaid: round2(cashInPaid),
    cashOutPaid: round2(cashOutPaid),
    netCashBalance: round2(cashInPaid - cashOutPaid),
    pendingPayablesTotal: round2(pendingPayablesTotal),
    overduePayablesCount,
    overduePayablesTotal: round2(overduePayablesTotal),
    receivablesFromOrdersTotal: round2(receivablesFromOrdersTotal),
    openOrdersCount,
    readyToCollectNowTotal: round2(readyToCollectNowTotal),
    readyToCollectOrdersCount,
    ordersInProductionWithoutDeposit,
    totalOrdersRevenue: round2(totalOrdersRevenue),
    totalOrdersMaterialCost: round2(totalOrdersMaterialCost),
    totalOrdersGrossProfit,
    averageMarginPercent,
    categoryProfitability,
    expenseBreakdown,
  };
}
