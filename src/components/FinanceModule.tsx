import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  DollarSign,
  Download,
  ExternalLink,
  MessageCircle,
  Plus,
  Receipt,
  ShieldAlert,
  Trash2,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import {
  ExpenseCategory,
  FinancialTransaction,
  PaymentMethod,
  ServiceOrder,
} from '../types/domain';
import { useRealize } from '../store/RealizeContext';
import {
  buildWhatsAppUrl,
  EXPENSE_CATEGORY_LABELS,
  formatCurrency,
  formatDateBR,
  getTodayISO,
  PAYMENT_METHOD_LABELS,
  STAGE_LABELS,
} from '../utils/formatters';
import {
  computeFinancialSummary,
  computeOrderMarginPercent,
  getOrderRemainingBalance,
  isTransactionOverdue,
} from '../utils/financeEngine';

export interface FinanceModuleProps {
  searchQuery: string;
  onInspectOrder?: (order: ServiceOrder) => void;
}

type FinanceSubTab = 'receber_os' | 'fluxo_caixa' | 'lucratividade';
type ReceivableFilter = 'todos' | 'pronto_cobrar' | 'sem_sinal' | 'em_producao';
type LedgerFilter = 'tudo' | 'entradas' | 'saidas_pagas' | 'contas_pendentes';

interface QuickExpensePreset {
  label: string;
  category: ExpenseCategory;
  placeholder: string;
}

const QUICK_EXPENSE_PRESETS: QuickExpensePreset[] = [
  {
    label: 'Chapas ACM / Acrílico / MDF',
    category: 'chapas_acm_acrilico_mdf',
    placeholder: 'Ex: 4 Chapas ACM 3mm + 2 Acrílico Cristal',
  },
  {
    label: 'Bobinas Lona / Vinil / Tinta',
    category: 'lonas_vinil_tintas',
    placeholder: 'Ex: Bobina Lona 440g + Kit Tinta Eco-Solvente',
  },
  {
    label: 'Metalon / LED / Fontes',
    category: 'serralheria_led_terceiros',
    placeholder: 'Ex: Barras Metalon 20x20 + Módulos LED 12V',
  },
  {
    label: 'Folha / Diária Instalador',
    category: 'folha_comissoes',
    placeholder: 'Ex: Diária equipe instalação externa fachada',
  },
  {
    label: 'Energia / Aluguel / Fixos',
    category: 'energia_aluguel_fixos',
    placeholder: 'Ex: Conta Coelba Galpão / Internet / Aluguel',
  },
  {
    label: 'Manutenção Laser / Plotter',
    category: 'manutencao_maquinas',
    placeholder: 'Ex: Alinhamento espelho Laser / Cabeça Plotter',
  },
];

const PAYMENT_METHODS: PaymentMethod[] = [
  'pix',
  'dinheiro',
  'cartao',
  'boleto',
  'transferencia',
];

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'chapas_acm_acrilico_mdf',
  'lonas_vinil_tintas',
  'serralheria_led_terceiros',
  'folha_comissoes',
  'energia_aluguel_fixos',
  'manutencao_maquinas',
  'outros',
];

function buildBillingWhatsAppMessage(
  order: ServiceOrder,
  companyName: string,
  mode: 'sinal' | 'saldo'
): string {
  const remaining = getOrderRemainingBalance(order);
  const halfTarget = Math.max(0, Number((order.totalPrice * 0.5 - order.amountPaid).toFixed(2)));

  if (mode === 'sinal') {
    const signalDue = halfTarget > 0 ? halfTarget : remaining;
    return [
      `Olá, ${order.clientName}! Tudo bem? Aqui é do financeiro da *${companyName}*.`,
      ``,
      `Referente ao pedido *${order.code} — ${order.title}*:`,
      `• Valor Total: ${formatCurrency(order.totalPrice)}`,
      `• Já registrado: ${formatCurrency(order.amountPaid)}`,
      `• *Sinal pendente (50% p/ produção): ${formatCurrency(signalDue)}*`,
      ``,
      `Podemos confirmar o PIX do sinal para manter sua entrega dentro do prazo (${formatDateBR(order.dueDate)})? Assim que enviar o comprovante já damos baixa aqui!`,
    ].join('\n');
  }

  const isReady = order.stage === 'pronto_retirada' || order.stage === 'entregue';
  return [
    `Olá, ${order.clientName}! Tudo bem? Aqui é da *${companyName}*.`,
    ``,
    isReady
      ? `Seu serviço *${order.code} — ${order.title}* está *${STAGE_LABELS[order.stage].toUpperCase()}*!`
      : `Segue o resumo atualizado do seu pedido *${order.code} — ${order.title}*:`,
    `• Valor Total: ${formatCurrency(order.totalPrice)}`,
    `• Sinal / Pago: ${formatCurrency(order.amountPaid)}`,
    `• *Saldo p/ Quitação: ${formatCurrency(remaining)}*`,
    ``,
    `Pode realizar o fechamento via PIX ou cartão? Qualquer dúvida estamos à disposição!`,
  ].join('\n');
}

export const FinanceModule: React.FC<FinanceModuleProps> = ({
  searchQuery,
  onInspectOrder,
}) => {
  const {
    state,
    recordOrderPayment,
    addTransaction,
    toggleTransactionPaid,
    deleteTransaction,
  } = useRealize();

  const todayIso = getTodayISO();
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const [activeTab, setActiveTab] = useState<FinanceSubTab>('receber_os');
  const [receivableFilter, setReceivableFilter] = useState<ReceivableFilter>('todos');
  const [ledgerFilter, setLedgerFilter] = useState<LedgerFilter>('tudo');

  // Payment Modal State (for settling an O.S. deposit or final balance)
  const [settlingOrder, setSettlingOrder] = useState<ServiceOrder | null>(null);
  const [payAmountInput, setPayAmountInput] = useState<string>('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('pix');
  const [payNote, setPayNote] = useState<string>('Quitação / Saldo na Entrega');

  // New Transaction Form State
  const [showNewTxForm, setShowNewTxForm] = useState<boolean>(false);
  const [txType, setTxType] = useState<'saida' | 'entrada'>('saida');
  const [txStatus, setTxStatus] = useState<'pago' | 'pendente'>('pago');
  const [txCategory, setTxCategory] = useState<
    ExpenseCategory | 'receita_avulsa' | 'receita_os'
  >('chapas_acm_acrilico_mdf');
  const [txDescription, setTxDescription] = useState<string>('');
  const [txAmountInput, setTxAmountInput] = useState<string>('');
  const [txMethod, setTxMethod] = useState<PaymentMethod>('pix');
  const [txDate, setTxDate] = useState<string>(todayIso);
  const [txFormError, setTxFormError] = useState<string>('');

  // Two-step delete confirmation for ledger rows
  const [confirmDeleteTxId, setConfirmDeleteTxId] = useState<string | null>(null);

  const summary = useMemo(() => computeFinancialSummary(state), [state]);

  const ordersById = useMemo(() => {
    const map = new Map<string, ServiceOrder>();
    for (const o of state.orders) {
      map.set(o.id, o);
    }
    return map;
  }, [state.orders]);

  // Open Payment Modal helper
  const openSettleModal = (order: ServiceOrder, presetMode: 'sinal50' | 'total') => {
    const remaining = getOrderRemainingBalance(order);
    const missingFor50 = Math.max(
      0,
      Number((order.totalPrice * 0.5 - order.amountPaid).toFixed(2))
    );

    if (presetMode === 'sinal50' && missingFor50 > 0 && missingFor50 < remaining) {
      setPayAmountInput(missingFor50.toFixed(2));
      setPayNote('Sinal 50%');
    } else {
      setPayAmountInput(remaining.toFixed(2));
      setPayNote(
        order.amountPaid === 0
          ? 'Pagamento Integral O.S.'
          : 'Saldo Final na Entrega'
      );
    }
    setPayMethod('pix');
    setSettlingOrder(order);
  };

  const handleConfirmOrderPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settlingOrder) return;
    const parsed = Number(payAmountInput.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    recordOrderPayment(
      settlingOrder.id,
      parsed,
      payMethod,
      payNote.trim() || 'Recebimento O.S.'
    );
    setSettlingOrder(null);
  };

  // Filtered Receivables from O.S.
  const openReceivableOrders = useMemo(() => {
    return state.orders
      .filter((o) => getOrderRemainingBalance(o) > 0)
      .filter((o) => {
        if (receivableFilter === 'pronto_cobrar') {
          return o.stage === 'pronto_retirada' || o.stage === 'entregue';
        }
        if (receivableFilter === 'sem_sinal') {
          return o.totalPrice > 0 && o.amountPaid < o.totalPrice * 0.45;
        }
        if (receivableFilter === 'em_producao') {
          return (
            o.stage === 'fila_producao' ||
            o.stage === 'em_execucao' ||
            o.stage === 'acabamento_instalacao'
          );
        }
        return true;
      })
      .filter((o) => {
        if (!normalizedQuery) return true;
        const haystack = [
          o.code,
          o.clientName,
          o.clientCompany || '',
          o.title,
          o.materialSpec,
          STAGE_LABELS[o.stage],
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(normalizedQuery);
      })
      .sort((a, b) => {
        // Prioritize ready/delivered first so money on the counter is collected immediately
        const aReady = a.stage === 'pronto_retirada' || a.stage === 'entregue' ? 1 : 0;
        const bReady = b.stage === 'pronto_retirada' || b.stage === 'entregue' ? 1 : 0;
        if (aReady !== bReady) return bReady - aReady;
        return getOrderRemainingBalance(b) - getOrderRemainingBalance(a);
      });
  }, [state.orders, receivableFilter, normalizedQuery]);

  // Filtered Cashflow Transactions
  const filteredTransactions = useMemo(() => {
    return state.transactions
      .filter((tx) => {
        if (ledgerFilter === 'entradas') return tx.type === 'entrada';
        if (ledgerFilter === 'saidas_pagas') {
          return tx.type === 'saida' && tx.status === 'pago';
        }
        if (ledgerFilter === 'contas_pendentes') {
          return tx.status === 'pendente';
        }
        return true;
      })
      .filter((tx) => {
        if (!normalizedQuery) return true;
        const haystack = [
          tx.description,
          tx.linkedOrderCode || '',
          EXPENSE_CATEGORY_LABELS[tx.category] || '',
          PAYMENT_METHOD_LABELS[tx.method] || '',
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(normalizedQuery);
      })
      .sort((a, b) => {
        // Pending overdue bills float to top when viewing pending bills
        if (ledgerFilter === 'contas_pendentes') {
          const da = a.dueDate || a.date;
          const db = b.dueDate || b.date;
          return da.localeCompare(db);
        }
        const da = a.dueDate && a.status === 'pendente' ? a.dueDate : a.date;
        const db = b.dueDate && b.status === 'pendente' ? b.dueDate : b.date;
        return db.localeCompare(da);
      });
  }, [state.transactions, ledgerFilter, normalizedQuery]);

  const handleSwitchTxType = (nextType: 'saida' | 'entrada') => {
    setTxType(nextType);
    if (nextType === 'entrada') {
      setTxCategory('receita_avulsa');
      setTxStatus('pago');
    } else {
      setTxCategory('chapas_acm_acrilico_mdf');
    }
    setTxFormError('');
  };

  const handleCreateTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanDesc = txDescription.trim();
    const parsedAmount = Number(txAmountInput.replace(',', '.'));

    if (!cleanDesc) {
      setTxFormError('Informe uma descrição clara (ex: 3 Chapas ACM Branco).');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setTxFormError('Informe um valor válido maior que R$ 0,00.');
      return;
    }

    const effectiveDate = txDate || todayIso;

    addTransaction({
      date: txStatus === 'pago' ? effectiveDate : todayIso,
      dueDate: txStatus === 'pendente' ? effectiveDate : undefined,
      type: txType,
      status: txStatus,
      description: cleanDesc,
      category: txCategory,
      amount: Number(parsedAmount.toFixed(2)),
      method: txMethod,
    });

    setTxDescription('');
    setTxAmountInput('');
    setTxFormError('');
    setShowNewTxForm(false);
  };

  const handleExportCsv = () => {
    const headers = [
      'Data Registro',
      'Vencimento',
      'Tipo',
      'Situacao',
      'Categoria',
      'Descricao',
      'OS Vinculada',
      'Forma Pagamento',
      'Valor (R$)',
    ];

    const escapeCell = (val: string) => {
      const cleaned = val.replace(/"/g, '""');
      return `"${cleaned}"`;
    };

    const rows = state.transactions.map((tx) => {
      const signedVal = tx.type === 'saida' ? -Math.abs(tx.amount) : Math.abs(tx.amount);
      const formattedNum = signedVal.toFixed(2).replace('.', ',');
      return [
        escapeCell(formatDateBR(tx.date)),
        escapeCell(tx.dueDate ? formatDateBR(tx.dueDate) : formatDateBR(tx.date)),
        escapeCell(tx.type === 'entrada' ? 'ENTRADA' : 'SAIDA'),
        escapeCell(tx.status === 'pago' ? 'PAGO' : 'PENDENTE'),
        escapeCell(EXPENSE_CATEGORY_LABELS[tx.category] || tx.category),
        escapeCell(tx.description),
        escapeCell(tx.linkedOrderCode || '—'),
        escapeCell(PAYMENT_METHOD_LABELS[tx.method] || tx.method),
        formattedNum,
      ].join(';');
    });

    const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `realize-caixa-${todayIso}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const maxCategoryRevenue = useMemo(() => {
    const maxRev = Math.max(...summary.categoryProfitability.map((c) => c.revenue), 0);
    return maxRev > 0 ? maxRev : 1;
  }, [summary.categoryProfitability]);

  const maxExpenseCategoryTotal = useMemo(() => {
    const maxExp = Math.max(...summary.expenseBreakdown.map((e) => e.totalAmount), 0);
    return maxExp > 0 ? maxExp : 1;
  }, [summary.expenseBreakdown]);

  return (
    <div className="space-y-5">
      {/* SECTION 1 — RAIO-X DO CAIXA (4 EXECUTIVE KPI CARDS) */}
      <section aria-label="Raio-X do Caixa">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {/* KPI 1: Saldo Líquido em Caixa */}
          <div className="flex flex-col justify-between bg-white border border-[#E4E4E0] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#666660]">
                1. Saldo Líquido em Caixa
              </span>
              <span className="inline-flex h-7 w-7 items-center justify-center bg-[#141416] text-white">
                <Wallet className="h-3.5 w-3.5" />
              </span>
            </div>
            <div className="my-2.5">
              <div
                className={`font-mono text-2xl font-bold tabular-nums tracking-tight ${
                  summary.netCashBalance < 0 ? 'text-[#D60008]' : 'text-[#141416]'
                }`}
              >
                {formatCurrency(summary.netCashBalance)}
              </div>
              <p className="mt-0.5 text-xs text-[#666660]">
                Dinheiro real disponível (Entradas − Saídas pagas)
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-[#ECECE8] pt-2.5 text-[11px]">
              <div>
                <span className="block text-[#71716B]">Entradas Pagas</span>
                <span className="font-mono font-semibold tabular-nums text-emerald-700">
                  +{formatCurrency(summary.cashInPaid)}
                </span>
              </div>
              <div className="text-right">
                <span className="block text-[#71716B]">Saídas Pagas</span>
                <span className="font-mono font-semibold tabular-nums text-[#D60008]">
                  −{formatCurrency(summary.cashOutPaid)}
                </span>
              </div>
            </div>
          </div>

          {/* KPI 2: A Receber de O.S. (Na Rua / Balcão) */}
          <div className="flex flex-col justify-between bg-white border border-[#E4E4E0] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#666660]">
                2. A Receber de O.S. ({summary.openOrdersCount})
              </span>
              <span className="inline-flex h-7 w-7 items-center justify-center bg-[#F4F4F1] text-[#141416] border border-[#E4E4E0]">
                <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
            </div>
            <div className="my-2.5">
              <div className="font-mono text-2xl font-bold tabular-nums tracking-tight text-[#141416]">
                {formatCurrency(summary.receivablesFromOrdersTotal)}
              </div>
              <p className="mt-0.5 text-xs text-[#666660]">
                Sinais e saldos de entrega em aberto
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveTab('receber_os');
                setReceivableFilter(
                  summary.readyToCollectNowTotal > 0 ? 'pronto_cobrar' : 'todos'
                );
              }}
              className={`flex w-full items-center justify-between border px-2.5 py-1.5 text-left text-[11px] transition-colors ${
                summary.readyToCollectNowTotal > 0
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-950 hover:bg-emerald-100'
                  : 'border-[#ECECE8] bg-[#F8F8F6] text-[#666660] hover:bg-[#EFEFEB]'
              }`}
            >
              <span className="font-semibold">
                Pronto p/ Cobrar Já ({summary.readyToCollectOrdersCount}):
              </span>
              <span className="font-mono font-bold tabular-nums">
                {formatCurrency(summary.readyToCollectNowTotal)}
              </span>
            </button>
          </div>

          {/* KPI 3: Contas & Insumos a Pagar */}
          <div
            className={`flex flex-col justify-between bg-white border p-4 ${
              summary.overduePayablesCount > 0
                ? 'border-[#D60008]'
                : 'border-[#E4E4E0]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#666660]">
                3. Contas & Insumos a Pagar
              </span>
              <span
                className={`inline-flex h-7 w-7 items-center justify-center ${
                  summary.overduePayablesCount > 0
                    ? 'bg-[#D60008] text-white'
                    : 'bg-[#F4F4F1] text-[#141416] border border-[#E4E4E0]'
                }`}
              >
                <ArrowDownRight className="h-3.5 w-3.5" />
              </span>
            </div>
            <div className="my-2.5">
              <div className="font-mono text-2xl font-bold tabular-nums tracking-tight text-[#141416]">
                {formatCurrency(summary.pendingPayablesTotal)}
              </div>
              <p className="mt-0.5 text-xs text-[#666660]">
                Boletos de chapas, bobinas e despesas fixas
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveTab('fluxo_caixa');
                setLedgerFilter('contas_pendentes');
              }}
              className={`flex w-full items-center justify-between border px-2.5 py-1.5 text-left text-[11px] transition-colors ${
                summary.overduePayablesCount > 0
                  ? 'border-[#D60008] bg-[#FFF2F2] text-[#D60008] hover:bg-[#FFE6E6]'
                  : 'border-[#ECECE8] bg-[#F8F8F6] text-[#555550] hover:bg-[#EFEFEB]'
              }`}
            >
              {summary.overduePayablesCount > 0 ? (
                <>
                  <span className="inline-flex items-center gap-1 font-bold uppercase">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {summary.overduePayablesCount} Vencida(s)
                  </span>
                  <span className="font-mono font-bold tabular-nums">
                    {formatCurrency(summary.overduePayablesTotal)}
                  </span>
                </>
              ) : (
                <>
                  <span className="font-medium">Nenhuma conta atrasada</span>
                  <span className="font-semibold underline">Ver agenda</span>
                </>
              )}
            </button>
          </div>

          {/* KPI 4: Margem Bruta Média das O.S. */}
          <div className="flex flex-col justify-between bg-white border border-[#E4E4E0] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#666660]">
                4. Margem Bruta das O.S.
              </span>
              <span className="inline-flex h-7 w-7 items-center justify-center bg-[#F4F4F1] text-[#141416] border border-[#E4E4E0]">
                <TrendingUp className="h-3.5 w-3.5" />
              </span>
            </div>
            <div className="my-2.5">
              <div className="flex items-baseline gap-2">
                <span
                  className={`font-mono text-2xl font-bold tabular-nums tracking-tight ${
                    summary.averageMarginPercent < 45
                      ? 'text-amber-700'
                      : 'text-[#141416]'
                  }`}
                >
                  {summary.averageMarginPercent.toFixed(1).replace('.', ',')}%
                </span>
                <span className="font-mono text-xs font-semibold tabular-nums text-emerald-700">
                  ({formatCurrency(summary.totalOrdersGrossProfit)} sobra)
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#666660]">
                Faturamento O.S. descontando chapas/insumos
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-[#ECECE8] pt-2.5 text-[11px]">
              <div>
                <span className="block text-[#71716B]">Total O.S.</span>
                <span className="font-mono font-semibold tabular-nums text-[#141416]">
                  {formatCurrency(summary.totalOrdersRevenue)}
                </span>
              </div>
              <div className="text-right">
                <span className="block text-[#71716B]">Custo Material</span>
                <span className="font-mono font-semibold tabular-nums text-[#555550]">
                  {formatCurrency(summary.totalOrdersMaterialCost)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2 — ALERTA ANTI-PREJUÍZO: O.S. RODANDO SEM SINAL DE 50% */}
      {summary.ordersInProductionWithoutDeposit.length > 0 && (
        <section
          aria-label="Alerta Anti-Prejuízo"
          className="border-2 border-[#D60008] bg-white"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#D60008] px-4 py-2.5 text-white">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span className="text-xs font-bold uppercase tracking-wider">
                TRAVA ANTI-PREJUÍZO: {summary.ordersInProductionWithoutDeposit.length}{' '}
                O.S. EM PRODUÇÃO SEM O SINAL MÍNIMO DE 50%
              </span>
            </div>
            <span className="text-[11px] font-medium text-white/90">
              Risco direto de gastar chapa/lona do próprio bolso antes de receber
            </span>
          </div>

          <div className="divide-y divide-[#F2D5D6] bg-[#FFF8F8]">
            {summary.ordersInProductionWithoutDeposit.map((order) => {
              const paidPct =
                order.totalPrice > 0
                  ? Math.round((order.amountPaid / order.totalPrice) * 100)
                  : 0;
              const missingForHalf = Math.max(
                0,
                Number((order.totalPrice * 0.5 - order.amountPaid).toFixed(2))
              );
              const waUrl = buildWhatsAppUrl(
                order.clientPhone,
                buildBillingWhatsAppMessage(
                  order,
                  state.settings.companyName,
                  'sinal'
                )
              );

              return (
                <div
                  key={order.id}
                  className="flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onInspectOrder?.(order)}
                        className="font-mono text-xs font-bold uppercase bg-[#141416] text-white px-2 py-0.5 hover:bg-[#2B2B30]"
                        title="Abrir ficha completa da O.S."
                      >
                        {order.code}
                      </button>
                      <span className="text-xs font-bold uppercase px-2 py-0.5 bg-[#FFE3E4] text-[#B30006] border border-[#F5B7B9]">
                        {STAGE_LABELS[order.stage]}
                      </span>
                      <span className="font-semibold text-sm text-[#141416] truncate">
                        {order.clientName}
                        {order.clientCompany ? ` (${order.clientCompany})` : ''}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#4A4A45] truncate">
                      {order.title} • Material: {order.materialSpec}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 lg:justify-end">
                    <div className="bg-white border border-[#F0C7C9] px-3 py-1.5 text-right">
                      <div className="text-[10px] font-bold uppercase text-[#8A1C20]">
                        Pago {paidPct}% ({formatCurrency(order.amountPaid)} de{' '}
                        {formatCurrency(order.totalPrice)})
                      </div>
                      <div className="font-mono text-xs font-bold tabular-nums text-[#D60008]">
                        Falta p/ Sinal 50%: {formatCurrency(missingForHalf)}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 border border-[#141416] bg-white px-3 py-2 text-xs font-bold text-[#141416] hover:bg-[#F3F3F0]"
                      >
                        <MessageCircle className="h-3.5 w-3.5 text-emerald-700" />
                        Cobrar Sinal no WhatsApp
                      </a>
                      <button
                        type="button"
                        onClick={() => openSettleModal(order, 'sinal50')}
                        className="inline-flex items-center gap-1.5 bg-[#D60008] px-3 py-2 text-xs font-bold text-white hover:bg-[#B30006]"
                      >
                        <DollarSign className="h-3.5 w-3.5" />
                        Registrar Recebimento Agora
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* SECTION 3 — 3 CLEAN SUB-TABS INSIDE FINANCEIRO */}
      <section className="bg-white border border-[#E4E4E0]">
        {/* Sub-tab Navigation Header */}
        <div className="flex flex-col justify-between gap-2 border-b border-[#E4E4E0] bg-[#141416] px-4 pt-3 sm:flex-row sm:items-end">
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('receber_os')}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold uppercase tracking-wider transition-colors ${
                activeTab === 'receber_os'
                  ? 'bg-white text-[#141416]'
                  : 'bg-[#1F1F23] text-[#C8C8C2] hover:bg-[#2A2A30] hover:text-white'
              }`}
            >
              <span>A Receber das O.S. (Sinais & Saldos)</span>
              <span
                className={`font-mono text-[11px] px-1.5 py-0.5 tabular-nums ${
                  activeTab === 'receber_os'
                    ? 'bg-[#141416] text-white'
                    : 'bg-[#323238] text-white'
                }`}
              >
                {summary.openOrdersCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('fluxo_caixa')}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold uppercase tracking-wider transition-colors ${
                activeTab === 'fluxo_caixa'
                  ? 'bg-white text-[#141416]'
                  : 'bg-[#1F1F23] text-[#C8C8C2] hover:bg-[#2A2A30] hover:text-white'
              }`}
            >
              <span>Fluxo de Caixa & Despesas</span>
              {summary.overduePayablesCount > 0 ? (
                <span className="font-mono text-[11px] px-1.5 py-0.5 tabular-nums bg-[#D60008] text-white">
                  {summary.overduePayablesCount} venc.
                </span>
              ) : (
                <span
                  className={`font-mono text-[11px] px-1.5 py-0.5 tabular-nums ${
                    activeTab === 'fluxo_caixa'
                      ? 'bg-[#141416] text-white'
                      : 'bg-[#323238] text-white'
                  }`}
                >
                  {state.transactions.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('lucratividade')}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold uppercase tracking-wider transition-colors ${
                activeTab === 'lucratividade'
                  ? 'bg-white text-[#141416]'
                  : 'bg-[#1F1F23] text-[#C8C8C2] hover:bg-[#2A2A30] hover:text-white'
              }`}
            >
              <span>Lucratividade por Linha da Gráfica</span>
            </button>
          </div>

          {normalizedQuery && (
            <div className="pb-2.5 text-[11px] font-mono text-[#E4E4E0]">
              Filtro ativo: &ldquo;{searchQuery}&rdquo;
            </div>
          )}
        </div>

        {/* SUB-TAB 1: A RECEBER DAS O.S. (SINAIS & SALDOS) */}
        {activeTab === 'receber_os' && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4E0] bg-[#F8F8F6] px-4 py-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    {
                      id: 'todos',
                      label: 'Todas c/ Saldo Aberto',
                    },
                    {
                      id: 'pronto_cobrar',
                      label: `Pronto / Entregue — Cobrar Já (${summary.readyToCollectOrdersCount})`,
                    },
                    {
                      id: 'sem_sinal',
                      label: 'Pendente Sinal 50%',
                    },
                    {
                      id: 'em_producao',
                      label: 'Em Produção',
                    },
                  ] as { id: ReceivableFilter; label: string }[]
                ).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setReceivableFilter(pill.id)}
                    className={`px-3 py-1.5 text-xs font-semibold border transition-colors ${
                      receivableFilter === pill.id
                        ? 'border-[#141416] bg-[#141416] text-white'
                        : 'border-[#DCDCD6] bg-white text-[#4A4A45] hover:bg-[#EFEFEB]'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>

              <div className="text-xs text-[#555550]">
                Total listado p/ cobrar:{' '}
                <span className="font-mono font-bold tabular-nums text-[#141416]">
                  {formatCurrency(
                    openReceivableOrders.reduce(
                      (acc, o) => acc + getOrderRemainingBalance(o),
                      0
                    )
                  )}
                </span>
              </div>
            </div>

            {openReceivableOrders.length === 0 ? (
              <div className="p-10 text-center">
                <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
                <p className="mt-2 text-sm font-bold text-[#141416]">
                  Nenhuma O.S. com saldo pendente neste filtro!
                </p>
                <p className="mt-1 text-xs text-[#666660]">
                  Todas as ordens correspondentes já foram 100% quitadas no caixa.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E4E4E0] bg-[#F4F4F1] text-[11px] font-bold uppercase tracking-wider text-[#555550]">
                      <th className="py-2.5 px-4">O.S. & Cliente</th>
                      <th className="py-2.5 px-3">Etapa Atual</th>
                      <th className="py-2.5 px-3 text-right">Total O.S.</th>
                      <th className="py-2.5 px-3 text-right">Custo Mat. / Margem</th>
                      <th className="py-2.5 px-3 text-right">Já Pago</th>
                      <th className="py-2.5 px-3 text-right">Falta Receber</th>
                      <th className="py-2.5 px-4 text-right">Baixa & Cobrança</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECECE8]">
                    {openReceivableOrders.map((order) => {
                      const remaining = getOrderRemainingBalance(order);
                      const marginPct = computeOrderMarginPercent(order);
                      const paidPct =
                        order.totalPrice > 0
                          ? Math.min(
                              100,
                              Math.round((order.amountPaid / order.totalPrice) * 100)
                            )
                          : 0;
                      const isReadyToCollect =
                        order.stage === 'pronto_retirada' ||
                        order.stage === 'entregue';
                      const needsSignal =
                        order.totalPrice > 0 &&
                        order.amountPaid < order.totalPrice * 0.45;

                      const waMode = needsSignal && !isReadyToCollect ? 'sinal' : 'saldo';
                      const waUrl = buildWhatsAppUrl(
                        order.clientPhone,
                        buildBillingWhatsAppMessage(
                          order,
                          state.settings.companyName,
                          waMode
                        )
                      );

                      return (
                        <tr
                          key={order.id}
                          className={`hover:bg-[#FAFAFA] ${
                            isReadyToCollect ? 'bg-emerald-50/40' : ''
                          }`}
                        >
                          <td className="py-3 px-4 align-top">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onInspectOrder?.(order)}
                                className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#141416] underline decoration-[#BDBDB6] underline-offset-2 hover:text-[#D60008]"
                              >
                                {order.code}
                                {onInspectOrder && (
                                  <ExternalLink className="h-3 w-3 opacity-60" />
                                )}
                              </button>
                              <span className="font-mono text-[11px] text-[#71716B] tabular-nums">
                                Prazo {formatDateBR(order.dueDate)}
                              </span>
                            </div>
                            <div className="mt-0.5 font-bold text-[#141416]">
                              {order.clientName}
                              {order.clientCompany ? (
                                <span className="font-normal text-[#666660]">
                                  {' '}
                                  • {order.clientCompany}
                                </span>
                              ) : null}
                            </div>
                            <div className="mt-0.5 text-[11px] text-[#666660] max-w-xs truncate">
                              {order.title}
                            </div>
                          </td>

                          <td className="py-3 px-3 align-top">
                            <span
                              className={`inline-block border px-2 py-0.5 text-[11px] font-bold uppercase ${
                                isReadyToCollect
                                  ? 'border-emerald-400 bg-emerald-100 text-emerald-900'
                                  : needsSignal
                                  ? 'border-[#F2B8BA] bg-[#FFF0F0] text-[#B30006]'
                                  : 'border-[#DCDCD6] bg-[#F4F4F1] text-[#333330]'
                              }`}
                            >
                              {STAGE_LABELS[order.stage]}
                            </span>
                            {isReadyToCollect && (
                              <div className="mt-1 text-[10px] font-bold uppercase text-emerald-800">
                                Cobrar na entrega/balcão!
                              </div>
                            )}
                            {!isReadyToCollect && needsSignal && (
                              <div className="mt-1 text-[10px] font-bold uppercase text-[#D60008]">
                                Sinal &lt; 50% ({paidPct}%)
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-3 align-top text-right font-mono font-semibold tabular-nums text-[#141416]">
                            {formatCurrency(order.totalPrice)}
                          </td>

                          <td className="py-3 px-3 align-top text-right">
                            <div className="font-mono tabular-nums text-[#4A4A45]">
                              {formatCurrency(order.estimatedMaterialCost)}
                            </div>
                            <div
                              className={`font-mono text-[11px] font-bold tabular-nums ${
                                marginPct < 45 ? 'text-amber-700' : 'text-emerald-700'
                              }`}
                            >
                              {marginPct.toFixed(1).replace('.', ',')}% margem
                            </div>
                          </td>

                          <td className="py-3 px-3 align-top text-right">
                            <div className="font-mono font-semibold tabular-nums text-emerald-700">
                              {formatCurrency(order.amountPaid)}
                            </div>
                            <div className="mt-1 ml-auto h-1.5 w-20 bg-[#E8E8E3]">
                              <div
                                className={`h-1.5 ${
                                  paidPct >= 50 ? 'bg-emerald-600' : 'bg-[#D60008]'
                                }`}
                                style={{ width: `${paidPct}%` }}
                              />
                            </div>
                          </td>

                          <td className="py-3 px-3 align-top text-right">
                            <span className="font-mono text-sm font-bold tabular-nums text-[#D60008]">
                              {formatCurrency(remaining)}
                            </span>
                          </td>

                          <td className="py-3 px-4 align-top text-right">
                            <div className="inline-flex flex-wrap justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  openSettleModal(
                                    order,
                                    needsSignal && !isReadyToCollect
                                      ? 'sinal50'
                                      : 'total'
                                  )
                                }
                                className="inline-flex items-center gap-1 bg-[#141416] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#D60008] transition-colors"
                              >
                                <DollarSign className="h-3.5 w-3.5" />
                                Receber PIX / Quitar
                              </button>
                              <a
                                href={waUrl}
                                target="_blank"
                                rel="noreferrer"
                                title="Enviar resumo de cobrança direto no WhatsApp do cliente"
                                className="inline-flex items-center gap-1 border border-[#CCCCCC] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#141416] hover:bg-[#F3F3F0]"
                              >
                                <MessageCircle className="h-3.5 w-3.5 text-emerald-700" />
                                Cobrar WhatsApp
                              </a>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* SUB-TAB 2: FLUXO DE CAIXA & DESPESAS */}
        {activeTab === 'fluxo_caixa' && (
          <div>
            {/* Action & Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4E0] bg-[#F8F8F6] px-4 py-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'tudo', label: 'Tudo' },
                    { id: 'entradas', label: 'Entradas' },
                    { id: 'saidas_pagas', label: 'Saídas Pagas' },
                    {
                      id: 'contas_pendentes',
                      label: `Contas a Pagar Pendentes (${
                        state.transactions.filter((t) => t.status === 'pendente')
                          .length
                      })`,
                    },
                  ] as { id: LedgerFilter; label: string }[]
                ).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setLedgerFilter(pill.id)}
                    className={`px-3 py-1.5 text-xs font-semibold border transition-colors ${
                      ledgerFilter === pill.id
                        ? 'border-[#141416] bg-[#141416] text-white'
                        : 'border-[#DCDCD6] bg-white text-[#4A4A45] hover:bg-[#EFEFEB]'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 border border-[#CFCFC9] bg-white px-3 py-1.5 text-xs font-bold text-[#141416] hover:bg-[#EFEFEB]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Exportar Caixa (.CSV)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowNewTxForm((prev) => !prev);
                    setTxFormError('');
                  }}
                  className="inline-flex items-center gap-1.5 bg-[#D60008] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#B30006]"
                >
                  {showNewTxForm ? (
                    <>
                      <X className="h-3.5 w-3.5" />
                      Fechar Lançamento
                    </>
                  ) : (
                    <>
                      <Plus className="h-3.5 w-3.5" />
                      + Lançar Despesa ou Entrada Avulsa
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Inline Quick Transaction Form */}
            {showNewTxForm && (
              <form
                onSubmit={handleCreateTransaction}
                className="border-b-2 border-[#141416] bg-[#FAF9F5] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E4E4E0]">
                  <div className="flex items-center gap-2">
                    <Receipt className="h-4 w-4 text-[#D60008]" />
                    <span className="text-xs font-bold uppercase tracking-wider text-[#141416]">
                      Novo Lançamento no Caixa / Contas a Pagar
                    </span>
                  </div>
                  <div className="inline-flex border border-[#141416]">
                    <button
                      type="button"
                      onClick={() => handleSwitchTxType('saida')}
                      className={`px-3 py-1 text-xs font-bold uppercase ${
                        txType === 'saida'
                          ? 'bg-[#D60008] text-white'
                          : 'bg-white text-[#141416]'
                      }`}
                    >
                      Saída / Despesa / Insumo
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSwitchTxType('entrada')}
                      className={`px-3 py-1 text-xs font-bold uppercase ${
                        txType === 'entrada'
                          ? 'bg-emerald-700 text-white'
                          : 'bg-white text-[#141416]'
                      }`}
                    >
                      Entrada / Venda Balcão Avulsa
                    </button>
                  </div>
                </div>

                {/* 1-Click Graphic Shop Expense Shortcuts */}
                {txType === 'saida' && (
                  <div className="mt-3">
                    <span className="block text-[11px] font-bold uppercase text-[#666660] mb-1.5">
                      Atalho Rápido de Insumo / Conta da Gráfica:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_EXPENSE_PRESETS.map((preset) => (
                        <button
                          key={preset.category}
                          type="button"
                          onClick={() => {
                            setTxCategory(preset.category);
                            if (!txDescription.trim()) {
                              setTxDescription(preset.placeholder.replace('Ex: ', ''));
                            }
                          }}
                          className={`border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                            txCategory === preset.category
                              ? 'border-[#141416] bg-[#141416] text-white'
                              : 'border-[#D5D5CE] bg-white text-[#333330] hover:bg-[#EFEFEB]'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-12">
                  <div className="md:col-span-4">
                    <label className="block text-[11px] font-bold uppercase text-[#555550] mb-1">
                      Descrição Claríssima *
                    </label>
                    <input
                      type="text"
                      value={txDescription}
                      onChange={(e) => setTxDescription(e.target.value)}
                      placeholder={
                        txType === 'saida'
                          ? 'Ex: Boleto Fornecedor 5 Chapas ACM 3mm'
                          : 'Ex: Corte Laser Acrílico Balcão à vista'
                      }
                      className="w-full border border-[#CFCFC9] bg-white px-3 py-2 text-xs text-[#141416] focus:border-[#141416] focus:outline-none"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-[11px] font-bold uppercase text-[#555550] mb-1">
                      Categoria
                    </label>
                    {txType === 'saida' ? (
                      <select
                        value={txCategory}
                        onChange={(e) =>
                          setTxCategory(e.target.value as ExpenseCategory)
                        }
                        className="w-full border border-[#CFCFC9] bg-white px-2.5 py-2 text-xs text-[#141416] focus:border-[#141416] focus:outline-none"
                      >
                        {EXPENSE_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {EXPENSE_CATEGORY_LABELS[cat]}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <select
                        value={txCategory}
                        onChange={(e) =>
                          setTxCategory(
                            e.target.value as 'receita_avulsa' | 'receita_os'
                          )
                        }
                        className="w-full border border-[#CFCFC9] bg-white px-2.5 py-2 text-xs text-[#141416] focus:border-[#141416] focus:outline-none"
                      >
                        <option value="receita_avulsa">
                          {EXPENSE_CATEGORY_LABELS.receita_avulsa}
                        </option>
                        <option value="receita_os">
                          {EXPENSE_CATEGORY_LABELS.receita_os}
                        </option>
                      </select>
                    )}
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-bold uppercase text-[#555550] mb-1">
                      Valor (R$) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={txAmountInput}
                      onChange={(e) => setTxAmountInput(e.target.value)}
                      placeholder="0,00"
                      className="w-full border border-[#CFCFC9] bg-white px-3 py-2 font-mono text-xs font-bold tabular-nums text-[#141416] focus:border-[#141416] focus:outline-none"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-[11px] font-bold uppercase text-[#555550] mb-1">
                      Forma de Pagamento
                    </label>
                    <select
                      value={txMethod}
                      onChange={(e) => setTxMethod(e.target.value as PaymentMethod)}
                      className="w-full border border-[#CFCFC9] bg-white px-2.5 py-2 text-xs text-[#141416] focus:border-[#141416] focus:outline-none"
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {PAYMENT_METHOD_LABELS[m]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <div>
                      <span className="block text-[11px] font-bold uppercase text-[#555550] mb-1">
                        Situação do Pagamento
                      </span>
                      <div className="inline-flex border border-[#CFCFC9] bg-white">
                        <button
                          type="button"
                          onClick={() => setTxStatus('pago')}
                          className={`px-3 py-1.5 text-xs font-bold ${
                            txStatus === 'pago'
                              ? 'bg-[#141416] text-white'
                              : 'text-[#4A4A45]'
                          }`}
                        >
                          Pago Agora (Já no Caixa)
                        </button>
                        <button
                          type="button"
                          onClick={() => setTxStatus('pendente')}
                          className={`px-3 py-1.5 text-xs font-bold ${
                            txStatus === 'pendente'
                              ? 'bg-amber-600 text-white'
                              : 'text-[#4A4A45]'
                          }`}
                        >
                          Conta a Pagar c/ Vencimento
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase text-[#555550] mb-1">
                        {txStatus === 'pendente'
                          ? 'Data de Vencimento'
                          : 'Data do Movimento'}
                      </label>
                      <input
                        type="date"
                        value={txDate}
                        onChange={(e) => setTxDate(e.target.value)}
                        className="border border-[#CFCFC9] bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#141416]"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {txFormError && (
                      <span className="text-xs font-bold text-[#D60008]">
                        {txFormError}
                      </span>
                    )}
                    <button
                      type="submit"
                      className="bg-[#141416] px-5 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#D60008] transition-colors"
                    >
                      Salvar Lançamento
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* Cashflow & Payables Ledger Table */}
            {filteredTransactions.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#666660]">
                Nenhum lançamento encontrado para este filtro.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E4E4E0] bg-[#F4F4F1] text-[11px] font-bold uppercase tracking-wider text-[#555550]">
                      <th className="py-2.5 px-4">Data / Venc.</th>
                      <th className="py-2.5 px-3">Descrição & O.S.</th>
                      <th className="py-2.5 px-3">Categoria</th>
                      <th className="py-2.5 px-3">Forma</th>
                      <th className="py-2.5 px-3">Situação</th>
                      <th className="py-2.5 px-3 text-right">Valor (R$)</th>
                      <th className="py-2.5 px-4 text-right">Dar Baixa / Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECECE8]">
                    {filteredTransactions.map((tx) => {
                      const overdue = isTransactionOverdue(tx, todayIso);
                      const effectiveDate =
                        tx.status === 'pendente' && tx.dueDate
                          ? tx.dueDate
                          : tx.date;
                      const dueToday =
                        tx.status === 'pendente' && effectiveDate === todayIso;
                      const linkedOrder = tx.linkedOrderId
                        ? ordersById.get(tx.linkedOrderId)
                        : undefined;

                      return (
                        <tr
                          key={tx.id}
                          className={`hover:bg-[#FAFAFA] ${
                            overdue ? 'bg-[#FFF5F5]' : ''
                          }`}
                        >
                          <td className="py-3 px-4 align-middle whitespace-nowrap">
                            <div className="font-mono font-semibold tabular-nums text-[#141416]">
                              {formatDateBR(effectiveDate)}
                            </div>
                            {overdue && (
                              <span className="mt-0.5 inline-block bg-[#D60008] px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                                VENCIDA
                              </span>
                            )}
                            {!overdue && dueToday && (
                              <span className="mt-0.5 inline-block bg-amber-600 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                                VENCE HOJE
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-3 align-middle">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {tx.linkedOrderCode && (
                                <button
                                  type="button"
                                  disabled={!linkedOrder || !onInspectOrder}
                                  onClick={() =>
                                    linkedOrder && onInspectOrder?.(linkedOrder)
                                  }
                                  className="font-mono text-[11px] font-bold bg-[#141416] text-white px-1.5 py-0.5 hover:bg-[#D60008] disabled:hover:bg-[#141416]"
                                >
                                  {tx.linkedOrderCode}
                                </button>
                              )}
                              <span className="font-semibold text-[#141416]">
                                {tx.description}
                              </span>
                            </div>
                          </td>

                          <td className="py-3 px-3 align-middle text-[#555550]">
                            {EXPENSE_CATEGORY_LABELS[tx.category] || tx.category}
                          </td>

                          <td className="py-3 px-3 align-middle">
                            <span className="border border-[#DCDCD6] bg-[#F8F8F6] px-2 py-0.5 text-[11px] font-semibold text-[#333330]">
                              {PAYMENT_METHOD_LABELS[tx.method]}
                            </span>
                          </td>

                          <td className="py-3 px-3 align-middle">
                            {tx.status === 'pago' ? (
                              <span className="inline-flex items-center gap-1 border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold uppercase text-emerald-800">
                                <CheckCircle2 className="h-3 w-3" />
                                Pago
                              </span>
                            ) : (
                              <span
                                className={`inline-flex items-center gap-1 border px-2 py-0.5 text-[11px] font-bold uppercase ${
                                  overdue
                                    ? 'border-[#D60008] bg-[#FFE6E6] text-[#D60008]'
                                    : 'border-amber-300 bg-amber-50 text-amber-900'
                                }`}
                              >
                                <Clock className="h-3 w-3" />
                                Pendente
                              </span>
                            )}
                          </td>

                          <td
                            className={`py-3 px-3 align-middle text-right font-mono text-sm font-bold tabular-nums whitespace-nowrap ${
                              tx.type === 'entrada'
                                ? 'text-emerald-700'
                                : 'text-[#D60008]'
                            }`}
                          >
                            {tx.type === 'entrada' ? '+' : '−'}
                            {formatCurrency(tx.amount)}
                          </td>

                          <td className="py-3 px-4 align-middle text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {tx.status === 'pendente' ? (
                                <button
                                  type="button"
                                  onClick={() => toggleTransactionPaid(tx.id)}
                                  className="inline-flex items-center gap-1 bg-emerald-700 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-800"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Dar Baixa (Marcar Pago)
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => toggleTransactionPaid(tx.id)}
                                  className="border border-[#DCDCD6] bg-white px-2 py-1 text-[11px] font-semibold text-[#666660] hover:bg-[#F3F3F0] hover:text-[#141416]"
                                  title="Voltar status para Pendente"
                                >
                                  Reabrir
                                </button>
                              )}

                              {confirmDeleteTxId === tx.id ? (
                                <div className="inline-flex items-center border border-[#D60008] bg-[#FFF0F0]">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      deleteTransaction(tx.id);
                                      setConfirmDeleteTxId(null);
                                    }}
                                    className="px-2 py-1 text-[11px] font-bold text-[#D60008] hover:bg-[#D60008] hover:text-white"
                                  >
                                    Excluir?
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteTxId(null)}
                                    className="px-1.5 py-1 text-[11px] text-[#555550] hover:text-[#141416]"
                                  >
                                    ×
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteTxId(tx.id)}
                                  className="p-1.5 text-[#888880] hover:text-[#D60008]"
                                  title="Excluir lançamento"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* SUB-TAB 3: LUCRATIVIDADE POR LINHA DA GRÁFICA */}
        {activeTab === 'lucratividade' && (
          <div className="p-4 lg:p-5">
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              {/* Left 7 Cols: Gross Profit by Service Line */}
              <div className="xl:col-span-7 border border-[#E4E4E0] bg-white">
                <div className="border-b border-[#E4E4E0] bg-[#F8F8F6] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#141416]">
                      Lucro Bruto por Linha de Produção (O.S.)
                    </h3>
                    <p className="text-[11px] text-[#666660]">
                      Comparativo direto entre Faturamento, Custo de Chapa/Bobina e Sobra Real
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#141416]">
                      <span className="inline-block h-2.5 w-2.5 bg-[#141416]" />
                      Lucro Bruto (Sobra)
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#666660]">
                      <span className="inline-block h-2.5 w-2.5 bg-[#D60008]/75" />
                      Custo Material
                    </span>
                  </div>
                </div>

                <div className="divide-y divide-[#ECECE8] p-4 space-y-4">
                  {summary.categoryProfitability.map((item) => {
                    const totalBarWidthPct =
                      item.revenue > 0
                        ? Math.max(4, (item.revenue / maxCategoryRevenue) * 100)
                        : 0;
                    const costShareInsideBar =
                      item.revenue > 0
                        ? Math.min(100, (item.estimatedCost / item.revenue) * 100)
                        : 0;
                    const profitShareInsideBar = Math.max(0, 100 - costShareInsideBar);

                    return (
                      <div key={item.category} className="pt-4 first:pt-0">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-[#141416]">
                              {item.label}
                            </span>
                            <span className="font-mono text-[11px] text-[#71716B] tabular-nums">
                              ({item.orderCount} O.S.)
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`border px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                                item.orderCount === 0
                                  ? 'border-[#E4E4E0] bg-[#F8F8F6] text-[#888880]'
                                  : item.marginPercent >= 55
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                  : item.marginPercent >= 40
                                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                                  : 'border-[#F2B8BA] bg-[#FFF0F0] text-[#D60008]'
                              }`}
                            >
                              Margem {item.marginPercent.toFixed(1).replace('.', ',')}%
                            </span>
                          </div>
                        </div>

                        {/* Precision Horizontal Stacked CSS Bar */}
                        <div className="mt-2 h-5 w-full bg-[#F1F1ED] border border-[#E4E4E0] overflow-hidden">
                          {item.revenue > 0 ? (
                            <div
                              className="flex h-full"
                              style={{ width: `${totalBarWidthPct}%` }}
                            >
                              <div
                                className="h-full bg-[#D60008]/80"
                                style={{ width: `${costShareInsideBar}%` }}
                                title={`Custo Material: ${formatCurrency(item.estimatedCost)}`}
                              />
                              <div
                                className="h-full bg-[#141416]"
                                style={{ width: `${profitShareInsideBar}%` }}
                                title={`Lucro Bruto: ${formatCurrency(item.grossProfit)}`}
                              />
                            </div>
                          ) : null}
                        </div>

                        <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                          <div>
                            <span className="text-[#71716B]">Faturado: </span>
                            <span className="font-mono font-bold tabular-nums text-[#141416]">
                              {formatCurrency(item.revenue)}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#71716B]">Custo Mat.: </span>
                            <span className="font-mono font-semibold tabular-nums text-[#D60008]">
                              {formatCurrency(item.estimatedCost)}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#71716B]">Sobra Bruta: </span>
                            <span className="font-mono font-bold tabular-nums text-emerald-700">
                              {formatCurrency(item.grossProfit)}
                            </span>
                          </div>
                          <div className="sm:text-right">
                            <span className="text-[#71716B]">Falta Cobrar: </span>
                            <span className="font-mono font-semibold tabular-nums text-[#4A4A45]">
                              {formatCurrency(item.openBalance)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right 5 Cols: Where Money Leaks (Expense Breakdown) */}
              <div className="xl:col-span-5 flex flex-col justify-between gap-4">
                <div className="border border-[#E4E4E0] bg-white">
                  <div className="border-b border-[#E4E4E0] bg-[#F8F8F6] px-4 py-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#141416]">
                      Para Onde Vai o Caixa (Saídas & Contas)
                    </h3>
                    <p className="text-[11px] text-[#666660]">
                      Peso de cada grupo de insumo e custo fixo nas saídas
                    </p>
                  </div>

                  <div className="divide-y divide-[#ECECE8] p-4 space-y-3.5">
                    {summary.expenseBreakdown.map((exp) => {
                      const barPct =
                        exp.totalAmount > 0
                          ? Math.max(
                              3,
                              (exp.totalAmount / maxExpenseCategoryTotal) * 100
                            )
                          : 0;

                      return (
                        <div key={exp.category} className="pt-3.5 first:pt-0">
                          <div className="flex items-baseline justify-between gap-2 text-xs">
                            <span className="font-bold text-[#141416] truncate">
                              {exp.label}
                            </span>
                            <span className="font-mono font-bold tabular-nums text-[#141416] shrink-0">
                              {formatCurrency(exp.totalAmount)}{' '}
                              <span className="text-[11px] font-normal text-[#71716B]">
                                ({exp.sharePercent.toFixed(0)}%)
                              </span>
                            </span>
                          </div>

                          <div className="mt-1.5 h-3 w-full bg-[#F1F1ED] border border-[#E4E4E0]">
                            {exp.totalAmount > 0 && (
                              <div
                                className="h-full bg-[#D60008]"
                                style={{ width: `${barPct}%` }}
                              />
                            )}
                          </div>

                          <div className="mt-1 flex items-center justify-between text-[11px] text-[#666660]">
                            <span>
                              Pago:{' '}
                              <strong className="font-mono tabular-nums text-[#141416]">
                                {formatCurrency(exp.paidAmount)}
                              </strong>
                            </span>
                            {exp.pendingAmount > 0 && (
                              <span className="text-[#D60008]">
                                A Pagar:{' '}
                                <strong className="font-mono tabular-nums">
                                  {formatCurrency(exp.pendingAmount)}
                                </strong>
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Practical Financial Controller Diagnosis Box */}
                <div className="border border-[#141416] bg-[#141416] p-4 text-white">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#D60008]">
                    Regra de Ouro • Controladoria Realize
                  </div>
                  <ul className="mt-2 space-y-1.5 text-xs text-[#E4E4E0]">
                    <li>
                      • <strong>Sinal de 50% antes do corte/impressão:</strong>{' '}
                      cobre 100% da chapa de ACM, acrílico ou lona antes de ligar a máquina.
                    </li>
                    <li>
                      • <strong>Pronto no balcão = PIX na conta:</strong> há{' '}
                      <span className="font-mono font-bold text-white tabular-nums">
                        {formatCurrency(summary.readyToCollectNowTotal)}
                      </span>{' '}
                      em O.S. prontas/entregues aguardando baixa final.
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* MODAL DE RECEBIMENTO / QUITAÇÃO DE O.S. (1-CLICK SETTLEMENT) */}
      {settlingOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-baixa-os-title"
        >
          <div className="w-full max-w-md border-2 border-[#141416] bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#141416] px-4 py-3 text-white">
              <div>
                <span className="font-mono text-xs font-bold text-[#D60008]">
                  {settlingOrder.code}
                </span>
                <h3
                  id="modal-baixa-os-title"
                  className="text-sm font-bold uppercase tracking-wide"
                >
                  Registrar Entrada no Caixa
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSettlingOrder(null)}
                className="p-1 text-[#C8C8C2] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmOrderPayment} className="p-4 space-y-4">
              <div className="border border-[#E4E4E0] bg-[#F8F8F6] p-3 text-xs">
                <div className="font-bold text-[#141416]">
                  {settlingOrder.clientName} — {settlingOrder.title}
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 border-t border-[#E4E4E0] pt-2">
                  <div>
                    <span className="block text-[10px] uppercase text-[#71716B]">
                      Total O.S.
                    </span>
                    <span className="font-mono font-bold tabular-nums text-[#141416]">
                      {formatCurrency(settlingOrder.totalPrice)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase text-[#71716B]">
                      Já Pago
                    </span>
                    <span className="font-mono font-bold tabular-nums text-emerald-700">
                      {formatCurrency(settlingOrder.amountPaid)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="block text-[10px] uppercase text-[#71716B]">
                      Falta Receber
                    </span>
                    <span className="font-mono font-bold tabular-nums text-[#D60008]">
                      {formatCurrency(getOrderRemainingBalance(settlingOrder))}
                    </span>
                  </div>
                </div>
              </div>

              {/* Quick 50% vs 100% Amount Selectors */}
              <div>
                <span className="block text-[11px] font-bold uppercase text-[#555550] mb-1.5">
                  Atalho de Valor
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {settlingOrder.amountPaid < settlingOrder.totalPrice * 0.5 && (
                    <button
                      type="button"
                      onClick={() => {
                        const missing50 = Math.max(
                          0,
                          Number(
                            (
                              settlingOrder.totalPrice * 0.5 -
                              settlingOrder.amountPaid
                            ).toFixed(2)
                          )
                        );
                        setPayAmountInput(missing50.toFixed(2));
                        setPayNote('Sinal 50%');
                      }}
                      className="border border-[#141416] bg-[#F8F8F6] px-2.5 py-2 text-left text-xs hover:bg-[#EFEFEB]"
                    >
                      <span className="block font-bold text-[#141416]">
                        Completar Sinal 50%
                      </span>
                      <span className="font-mono text-[11px] font-semibold tabular-nums text-[#555550]">
                        {formatCurrency(
                          Math.max(
                            0,
                            settlingOrder.totalPrice * 0.5 -
                              settlingOrder.amountPaid
                          )
                        )}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const rem = getOrderRemainingBalance(settlingOrder);
                      setPayAmountInput(rem.toFixed(2));
                      setPayNote('Quitação / Saldo na Entrega');
                    }}
                    className="border border-emerald-700 bg-emerald-50 px-2.5 py-2 text-left text-xs hover:bg-emerald-100"
                  >
                    <span className="block font-bold text-emerald-950">
                      Quitar Saldo Total (100%)
                    </span>
                    <span className="font-mono text-[11px] font-bold tabular-nums text-emerald-800">
                      {formatCurrency(getOrderRemainingBalance(settlingOrder))}
                    </span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[#555550] mb-1">
                    Valor Recebido (R$) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={getOrderRemainingBalance(settlingOrder)}
                    value={payAmountInput}
                    onChange={(e) => setPayAmountInput(e.target.value)}
                    required
                    className="w-full border border-[#141416] bg-white px-3 py-2 font-mono text-sm font-bold tabular-nums text-[#141416] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[#555550] mb-1">
                    Observação no Recibo
                  </label>
                  <input
                    type="text"
                    value={payNote}
                    onChange={(e) => setPayNote(e.target.value)}
                    className="w-full border border-[#CFCFC9] bg-white px-3 py-2 text-xs text-[#141416] focus:border-[#141416] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <span className="block text-[11px] font-bold uppercase text-[#555550] mb-1.5">
                  Meio de Recebimento
                </span>
                <div className="grid grid-cols-5 gap-1.5">
                  {PAYMENT_METHODS.map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPayMethod(method)}
                      className={`border py-2 text-center text-[11px] font-bold transition-colors ${
                        payMethod === method
                          ? 'border-[#141416] bg-[#141416] text-white'
                          : 'border-[#DCDCD6] bg-white text-[#4A4A45] hover:bg-[#F3F3F0]'
                      }`}
                    >
                      {PAYMENT_METHOD_LABELS[method]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#E4E4E0] pt-3">
                <button
                  type="button"
                  onClick={() => setSettlingOrder(null)}
                  className="border border-[#CFCFC9] bg-white px-4 py-2 text-xs font-bold text-[#4A4A45] hover:bg-[#F3F3F0]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 bg-emerald-700 px-4 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-emerald-800"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Confirmar Entrada no Caixa
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default FinanceModule;
