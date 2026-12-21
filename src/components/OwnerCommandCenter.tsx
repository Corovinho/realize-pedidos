import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Banknote,
  CheckCircle2,
  Clock,
  Flame,
  Layers,
  MessageSquare,
  Package,
  Plus,
  Printer,
  Send,
  ShieldAlert,
  Unlock,
  Users,
} from 'lucide-react';
import {
  ActiveView,
  OrderStage,
  ServiceOrder,
  TeamOperator,
} from '../types/domain';
import { useRealize } from '../store/RealizeContext';
import {
  BOTTLENECK_LABELS,
  buildWhatsAppUrl,
  formatCurrency,
  formatDateBR,
  formatDimensions,
  formatShortDateBR,
  getTodayISO,
  isOrderDueToday,
  isOrderOverdue,
  SECTOR_LABELS,
  STAGE_LABELS,
} from '../utils/formatters';

export interface OwnerCommandCenterProps {
  onNavigate: (view: ActiveView, filterHint?: string) => void;
  onOpenNewOrder: () => void;
  onOpenPrintOrder: (order: ServiceOrder) => void;
}

type RadarFilter = 'todos' | 'prazo' | 'sem_sinal' | 'travadas' | 'balcao';

const PRODUCTION_FUNNEL_STAGES: { stage: OrderStage; shortLabel: string; step: string }[] = [
  { stage: 'orcamento_arte', shortLabel: 'Orçamento / Arte', step: '01' },
  { stage: 'aguardando_sinal', shortLabel: 'Aguard. Sinal 50%', step: '02' },
  { stage: 'fila_producao', shortLabel: 'Fila Produção', step: '03' },
  { stage: 'em_execucao', shortLabel: 'Em Execução', step: '04' },
  { stage: 'acabamento_instalacao', shortLabel: 'Acabamento / Inst.', step: '05' },
  { stage: 'pronto_retirada', shortLabel: 'Pronto p/ Entrega', step: '06' },
];

const SHOP_FLOOR_STAGES: OrderStage[] = [
  'fila_producao',
  'em_execucao',
  'acabamento_instalacao',
];

export const OwnerCommandCenter: React.FC<OwnerCommandCenterProps> = ({
  onNavigate,
  onOpenNewOrder,
  onOpenPrintOrder,
}) => {
  const {
    state,
    advanceOrderStage,
    setOrderBottleneck,
    recordOrderPayment,
    adjustStock,
  } = useRealize();

  const [radarFilter, setRadarFilter] = useState<RadarFilter>('todos');
  const [actionBanner, setActionBanner] = useState<string | null>(null);

  const todayISO = getTodayISO();
  const depositPct = state.settings.requireDepositPercent || 50;
  const depositRatio = depositPct / 100;

  const notifyAction = (msg: string) => {
    setActionBanner(msg);
    window.setTimeout(() => {
      setActionBanner((curr) => (curr === msg ? null : curr));
    }, 4200);
  };

  const operatorMap = useMemo(() => {
    const map = new Map<string, TeamOperator>();
    state.operators.forEach((op) => map.set(op.id, op));
    return map;
  }, [state.operators]);

  // Core order slices
  const activeProductionOrders = useMemo(
    () =>
      state.orders.filter(
        (o) => o.stage !== 'entregue' && o.stage !== 'pronto_retirada'
      ),
    [state.orders]
  );

  const overdueOrders = useMemo(
    () =>
      activeProductionOrders.filter((o) => isOrderOverdue(o.dueDate, o.stage)),
    [activeProductionOrders]
  );

  const dueTodayActiveOrders = useMemo(
    () =>
      activeProductionOrders.filter((o) => isOrderDueToday(o.dueDate, o.stage)),
    [activeProductionOrders]
  );

  const readyCounterOrders = useMemo(
    () => state.orders.filter((o) => o.stage === 'pronto_retirada'),
    [state.orders]
  );

  const readyBalanceToCollect = useMemo(
    () =>
      readyCounterOrders.reduce(
        (acc, o) => acc + Math.max(0, o.totalPrice - o.amountPaid),
        0
      ),
    [readyCounterOrders]
  );

  const ordersInProdWithoutDeposit = useMemo(
    () =>
      state.orders.filter((o) => {
        if (!SHOP_FLOOR_STAGES.includes(o.stage)) return false;
        if (o.totalPrice <= 0) return false;
        const requiredAmount = o.totalPrice * depositRatio;
        return o.amountPaid < requiredAmount * 0.95;
      }),
    [state.orders, depositRatio]
  );

  const blockedOrders = useMemo(
    () =>
      state.orders.filter(
        (o) => o.stage !== 'entregue' && o.bottleneck !== 'nenhum'
      ),
    [state.orders]
  );

  const uniqueRiskOrderIds = useMemo(() => {
    const ids = new Set<string>();
    overdueOrders.forEach((o) => ids.add(o.id));
    blockedOrders.forEach((o) => ids.add(o.id));
    ordersInProdWithoutDeposit.forEach((o) => ids.add(o.id));
    return ids;
  }, [overdueOrders, blockedOrders, ordersInProdWithoutDeposit]);

  // Financial Pulse
  const financialPulse = useMemo(() => {
    let realizedIn = 0;
    let realizedOut = 0;
    let pendingBills = 0;

    state.transactions.forEach((tx) => {
      if (tx.status === 'pago') {
        if (tx.type === 'entrada') realizedIn += tx.amount;
        else realizedOut += tx.amount;
      } else if (tx.type === 'saida' && tx.status === 'pendente') {
        pendingBills += tx.amount;
      }
    });

    const totalReceivableFromOrders = state.orders
      .filter((o) => o.stage !== 'entregue')
      .reduce((sum, o) => sum + Math.max(0, o.totalPrice - o.amountPaid), 0);

    return {
      netCash: realizedIn - realizedOut,
      realizedIn,
      realizedOut,
      pendingBills,
      totalReceivableFromOrders,
    };
  }, [state.transactions, state.orders]);

  // Radar buckets
  const urgentScheduleOrders = useMemo(() => {
    return [...activeProductionOrders]
      .filter(
        (o) =>
          isOrderOverdue(o.dueDate, o.stage) ||
          isOrderDueToday(o.dueDate, o.stage)
      )
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [activeProductionOrders]);

  const readyWithPendingBalance = useMemo(() => {
    return [...readyCounterOrders].sort((a, b) => {
      const balA = Math.max(0, a.totalPrice - a.amountPaid);
      const balB = Math.max(0, b.totalPrice - b.amountPaid);
      return balB - balA;
    });
  }, [readyCounterOrders]);

  const totalRadarCount =
    urgentScheduleOrders.length +
    ordersInProdWithoutDeposit.length +
    blockedOrders.length +
    readyWithPendingBalance.length;

  // Funnel stats
  const funnelMetrics = useMemo(() => {
    return PRODUCTION_FUNNEL_STAGES.map((item) => {
      const matching = state.orders.filter((o) => o.stage === item.stage);
      const volume = matching.reduce((sum, o) => sum + o.totalPrice, 0);
      const alertCount = matching.filter(
        (o) =>
          isOrderOverdue(o.dueDate, o.stage) || o.bottleneck !== 'nenhum'
      ).length;
      return {
        ...item,
        count: matching.length,
        volume,
        alertCount,
      };
    });
  }, [state.orders]);

  // Operator load & idleness analysis
  const operatorLoadList = useMemo(() => {
    const activeOps = state.operators.filter((op) => op.active);
    const validIds = new Set(activeOps.map((op) => op.id));

    return activeOps.map((op) => {
      const assigned = state.orders.filter((o) => {
        if (o.stage === 'entregue' || o.stage === 'pronto_retirada') return false;
        if (o.assignedOperatorId === op.id) return true;
        if (!validIds.has(o.assignedOperatorId) && o.sector === op.sector) {
          return true;
        }
        return false;
      });

      const executing = assigned.filter(
        (o) =>
          o.bottleneck === 'nenhum' &&
          (o.stage === 'em_execucao' ||
            o.stage === 'acabamento_instalacao' ||
            (op.sector === 'arte_preimpressao' && o.stage === 'orcamento_arte'))
      );

      const queued = assigned.filter(
        (o) =>
          o.bottleneck === 'nenhum' &&
          (o.stage === 'fila_producao' ||
            (op.sector !== 'arte_preimpressao' && o.stage === 'orcamento_arte'))
      );

      const blocked = assigned.filter(
        (o) => o.bottleneck !== 'nenhum' || o.stage === 'aguardando_sinal'
      );

      const isIdle = executing.length === 0;
      const isOverloaded = executing.length >= 3 || assigned.length >= 5;

      return {
        operator: op,
        totalActive: assigned.length,
        executing,
        queued,
        blocked,
        isIdle,
        isOverloaded,
      };
    });
  }, [state.operators, state.orders]);

  const idleOperatorsCount = useMemo(
    () => operatorLoadList.filter((item) => item.isIdle).length,
    [operatorLoadList]
  );

  // Critical stock items
  const criticalStock = useMemo(
    () => state.stock.filter((s) => s.quantity <= s.minQuantity),
    [state.stock]
  );

  const healthyStockPreview = useMemo(
    () =>
      state.stock
        .filter((s) => s.quantity > s.minQuantity)
        .sort((a, b) => a.quantity - a.minQuantity)
        .slice(0, Math.max(0, 4 - criticalStock.length)),
    [state.stock, criticalStock.length]
  );

  // WhatsApp Helpers
  const openWhatsApp = (phone: string, message: string) => {
    const url = buildWhatsAppUrl(phone, message);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleChargeOperatorWhatsApp = (order: ServiceOrder) => {
    const op = operatorMap.get(order.assignedOperatorId);
    const overdue = isOrderOverdue(order.dueDate, order.stage);
    const statusTag = overdue ? 'ATRASADA' : 'VENCE HOJE';
    const msg = [
      `*⚡ PRIORIDADE MÁXIMA — ${state.settings.companyName.toUpperCase()}*`,
      `Olá ${op ? op.name.split(' ')[0] : 'Equipe'}, atenção imediata na *${order.code}* (${statusTag}):`,
      `• *Serviço:* ${order.title}`,
      `• *Cliente:* ${order.clientName}`,
      `• *Medida/Qtd:* ${formatDimensions(order.widthM, order.heightM)} (${order.quantity}x)`,
      `• *Prazo:* ${formatDateBR(order.dueDate)}${order.dueTime ? ` às ${order.dueTime}` : ''}`,
      `• *Etapa Atual:* ${STAGE_LABELS[order.stage]}`,
      ``,
      `Confirme o andamento agora e envie foto no grupo assim que concluir a etapa.`,
    ].join('\n');
    openWhatsApp(op?.phone || '', msg);
  };

  const handleChargeDepositWhatsApp = (order: ServiceOrder) => {
    const requiredDeposit = Math.max(
      0,
      Number((order.totalPrice * depositRatio - order.amountPaid).toFixed(2))
    );
    const msg = [
      `Olá *${order.clientName}*, tudo bem? Aqui é da *${state.settings.companyName}* (${state.settings.city}).`,
      ``,
      `Sua Ordem de Serviço *${order.code} — ${order.title}* já está posicionada na nossa programação.`,
      `• *Valor Total:* ${formatCurrency(order.totalPrice)}`,
      `• *Pago até o momento:* ${formatCurrency(order.amountPaid)}`,
      `• *Sinal (${depositPct}%) pendente p/ liberação:* *${formatCurrency(requiredDeposit)}*`,
      ``,
      `Por gentileza, envie o comprovante do PIX do sinal para mantermos seu prazo de entrega (${formatDateBR(order.dueDate)}). Muito obrigado!`,
    ].join('\n');
    openWhatsApp(order.clientPhone, msg);
  };

  const handleQuickRecordDeposit = (order: ServiceOrder) => {
    const missingDeposit = Math.max(
      0,
      Number((order.totalPrice * depositRatio - order.amountPaid).toFixed(2))
    );
    if (missingDeposit <= 0) return;
    recordOrderPayment(
      order.id,
      missingDeposit,
      'pix',
      `Sinal ${depositPct}% (Baixa Rápida)`
    );
    notifyAction(
      `Baixa de ${formatCurrency(missingDeposit)} (PIX Sinal ${depositPct}%) registrada na ${order.code}!`
    );
  };

  const handleBottleneckClientWhatsApp = (order: ServiceOrder) => {
    let customBody = '';
    if (order.bottleneck === 'aguardando_arte_cliente') {
      customBody = `Precisamos da sua *aprovação final da arte* referente à *${order.code} (${order.title})* para liberarmos o corte/impressão hoje e garantirmos sua entrega sem atraso. Podemos aprovar?`;
    } else if (order.bottleneck === 'aguardando_sinal_50') {
      const needed = Math.max(0, order.totalPrice * depositRatio - order.amountPaid);
      customBody = `Aguardamos a confirmação do *sinal de ${depositPct}% (${formatCurrency(needed)})* da *${order.code} (${order.title})* para iniciarmos a fabricação imediatamente.`;
    } else if (order.bottleneck === 'aguardando_medicao_local') {
      customBody = `Precisamos confirmar o melhor horário hoje para realizarmos a *conferência de medidas no local* da sua *${order.code} (${order.title})*. Qual horário podemos ir?`;
    } else {
      customBody = `Estamos atualizando o status técnico da sua *${order.code} (${order.title})*.`;
    }

    const msg = [
      `Olá *${order.clientName}*, aqui é da *${state.settings.companyName}*!`,
      ``,
      customBody,
    ].join('\n');
    openWhatsApp(order.clientPhone, msg);
  };

  const handleNotifyPickupWhatsApp = (order: ServiceOrder) => {
    const balance = Math.max(0, order.totalPrice - order.amountPaid);
    const financialLine =
      balance > 0
        ? `• *Saldo restante na entrega (PIX / Cartão):* *${formatCurrency(balance)}*`
        : `• *Status Financeiro:* Quitada integralmente ✅`;

    const msg = [
      `Olá *${order.clientName}*! Boas notícias da *${state.settings.companyName}* (${state.settings.city}):`,
      ``,
      `Seu pedido *${order.code} — ${order.title}* já está *PRONTO* e conferido pelo nosso controle de qualidade!`,
      financialLine,
      ``,
      `Já pode vir retirar no balcão (ou confirme se deseja alinhar o horário de entrega/instalação). Ficou excelente!`,
    ].join('\n');
    openWhatsApp(order.clientPhone, msg);
  };

  const handleCollectBalanceAndDeliver = (order: ServiceOrder) => {
    const balance = Math.max(0, Number((order.totalPrice - order.amountPaid).toFixed(2)));
    if (balance > 0) {
      recordOrderPayment(order.id, balance, 'pix', 'Saldo na Entrega / Retirada');
    }
    advanceOrderStage(order.id, 'entregue');
    notifyAction(
      balance > 0
        ? `${order.code} entregue e saldo de ${formatCurrency(balance)} recebido no Caixa!`
        : `${order.code} marcada como Entregue / Finalizada!`
    );
  };

  return (
    <div className="space-y-6 pb-10 text-[#141416]">
      {/* Executive Command Header */}
      <div className="bg-white border border-[#E4E4E0] border-l-[4px] border-l-[#D60008] px-5 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 bg-[#141416] text-white text-[11px] font-mono font-bold uppercase tracking-wider px-2 py-0.5">
              COMANDO DO DONO • AO VIVO
            </span>
            <span className="text-xs font-mono text-[#646460]">
              {formatDateBR(todayISO)} • {state.settings.city}
            </span>
            {idleOperatorsCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('equipe')}
                className="inline-flex items-center gap-1 bg-[#FEF2F2] border border-[#FECACA] text-[#D60008] text-xs font-bold px-2 py-0.5 hover:bg-[#FEE2E2] transition-colors cursor-pointer"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                {idleOperatorsCount}{' '}
                {idleOperatorsCount === 1
                  ? 'funcionário ocioso agora'
                  : 'funcionários ociosos agora'}
              </button>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#141416] mt-1">
            Visão do Dono — O Que Está Acontecendo Agora
          </h1>
          <p className="text-xs sm:text-sm text-[#5A5A56]">
            Controle de gargalos, cobrança de sinal {depositPct}%, saldo pronto no balcão e combate imediato à ociosidade.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('equipe')}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider bg-[#F7F7F5] text-[#141416] border border-[#D0D0CA] hover:bg-[#EAEAE5] transition-colors cursor-pointer"
          >
            <Users className="w-4 h-4 text-[#D60008]" />
            Despachar Pauta da Equipe
          </button>
          <button
            type="button"
            onClick={onOpenNewOrder}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold uppercase tracking-wider bg-[#D60008] text-white hover:bg-[#B50007] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nova O.S. / Orçamento
          </button>
        </div>
      </div>

      {/* Action Confirmation Banner */}
      {actionBanner && (
        <div className="bg-[#141416] text-white border-l-[4px] border-l-[#D60008] px-4 py-3 flex items-center justify-between text-xs sm:text-sm font-medium">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0" />
            <span>{actionBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionBanner(null)}
            className="text-xs font-mono uppercase text-[#A0A09C] hover:text-white ml-4 cursor-pointer"
          >
            Fechar
          </button>
        </div>
      )}

      {/* 1. TOP EXECUTIVE PULSE STRIP */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: O.S. Ativas na Produção */}
        <button
          type="button"
          onClick={() => onNavigate('ordens')}
          className="text-left bg-white border border-[#E4E4E0] border-t-[3px] border-t-[#141416] p-4 hover:border-[#141416] transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#646460]">
              O.S. Ativas na Produção
            </span>
            <Layers className="w-4 h-4 text-[#141416]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-3xl font-extrabold font-mono tabular-nums text-[#141416]">
              {activeProductionOrders.length}
            </span>
            <span className="text-xs font-mono tabular-nums text-[#646460]">
              {formatCurrency(
                activeProductionOrders.reduce((s, o) => s + o.totalPrice, 0)
              )}
            </span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[#EFEFEA] flex flex-wrap items-center gap-2 text-[11px] font-mono font-bold">
            <span
              className={`px-1.5 py-0.5 ${
                overdueOrders.length > 0
                  ? 'bg-[#D60008] text-white'
                  : 'bg-[#F4F4F1] text-[#646460]'
              }`}
            >
              {overdueOrders.length} ATRASADAS
            </span>
            <span
              className={`px-1.5 py-0.5 ${
                dueTodayActiveOrders.length > 0
                  ? 'bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]'
                  : 'bg-[#F4F4F1] text-[#646460]'
              }`}
            >
              {dueTodayActiveOrders.length} VENCEM HOJE
            </span>
          </div>
        </button>

        {/* Card 2: Prontas p/ Entrega no Balcão */}
        <button
          type="button"
          onClick={() => onNavigate('ordens', 'pronto_retirada')}
          className="text-left bg-white border border-[#E4E4E0] border-t-[3px] border-t-[#15803D] p-4 hover:border-[#15803D] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#646460]">
              Prontas p/ Entrega no Balcão
            </span>
            <Package className="w-4 h-4 text-[#15803D]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-3xl font-extrabold font-mono tabular-nums text-[#141416]">
              {readyCounterOrders.length}
            </span>
            <span className="text-xs font-semibold text-[#15803D]">
              peças prontas
            </span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[#EFEFEA] flex items-center justify-between text-xs">
            <span className="text-[#5A5A56] font-medium">Saldo a cobrar hoje:</span>
            <span className="font-mono font-extrabold tabular-nums text-[#15803D]">
              {formatCurrency(readyBalanceToCollect)}
            </span>
          </div>
        </button>

        {/* Card 3: Gargalos / O.S. Travadas */}
        <button
          type="button"
          onClick={() => setRadarFilter('todos')}
          className="text-left bg-white border border-[#E4E4E0] border-t-[3px] border-t-[#D60008] p-4 hover:border-[#D60008] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#646460]">
              Gargalos / O.S. em Risco
            </span>
            <AlertOctagon className="w-4 h-4 text-[#D60008]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span
              className={`text-3xl font-extrabold font-mono tabular-nums ${
                uniqueRiskOrderIds.size > 0 ? 'text-[#D60008]' : 'text-[#141416]'
              }`}
            >
              {uniqueRiskOrderIds.size}
            </span>
            <span className="text-xs text-[#646460]">exigem ação do dono</span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[#EFEFEA] flex flex-wrap items-center gap-2 text-[11px] font-mono">
            <span className="text-[#D60008] font-bold">
              {blockedOrders.length} travadas
            </span>
            <span className="text-[#C0C0BA]">•</span>
            <span className="text-[#92400E] font-bold">
              {ordersInProdWithoutDeposit.length} s/ sinal {depositPct}%
            </span>
          </div>
        </button>

        {/* Card 4: Caixa Líquido Realizado */}
        <button
          type="button"
          onClick={() => onNavigate('financeiro')}
          className="text-left bg-white border border-[#E4E4E0] border-t-[3px] border-t-[#141416] p-4 hover:border-[#141416] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#646460]">
              Caixa Líquido Realizado
            </span>
            <Banknote className="w-4 h-4 text-[#141416]" />
          </div>
          <div className="mt-2">
            <span
              className={`text-2xl sm:text-3xl font-extrabold font-mono tabular-nums ${
                financialPulse.netCash >= 0 ? 'text-[#141416]' : 'text-[#D60008]'
              }`}
            >
              {formatCurrency(financialPulse.netCash)}
            </span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[#EFEFEA] flex items-center justify-between text-xs">
            <span className="text-[#5A5A56] font-medium">A Receber (O.S.):</span>
            <span className="font-mono font-extrabold tabular-nums text-[#141416]">
              {formatCurrency(financialPulse.totalReceivableFromOrders)}
            </span>
          </div>
        </button>
      </div>

      {/* 2. RADAR DE AÇÃO IMEDIATA DO DONO */}
      <section className="bg-white border border-[#E4E4E0]">
        <div className="px-5 py-4 border-b border-[#E4E4E0] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 bg-[#D60008] inline-block" />
              <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-wide text-[#141416]">
                Radar de Ação Imediata — O Que Precisa da Sua Decisão Agora
              </h2>
            </div>
            <p className="text-xs text-[#646460] mt-0.5">
              Resolva pendências em 1 clique: cobre sinal PIX, destrave arte/medição, acione operador ou chame cliente para retirar no balcão.
            </p>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'todos', label: `Tudo (${totalRadarCount})` },
                {
                  id: 'prazo',
                  label: `Atrasadas / Hoje (${urgentScheduleOrders.length})`,
                },
                {
                  id: 'sem_sinal',
                  label: `Sem Sinal ${depositPct}% (${ordersInProdWithoutDeposit.length})`,
                },
                {
                  id: 'travadas',
                  label: `Travadas (${blockedOrders.length})`,
                },
                {
                  id: 'balcao',
                  label: `Prontas Balcão (${readyWithPendingBalance.length})`,
                },
              ] as { id: RadarFilter; label: string }[]
            ).map((tab) => {
              const active = radarFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRadarFilter(tab.id)}
                  className={`px-2.5 py-1.5 text-xs font-mono font-bold transition-colors cursor-pointer border ${
                    active
                      ? 'bg-[#141416] text-white border-[#141416]'
                      : 'bg-[#F7F7F5] text-[#4A4A46] border-[#E4E4E0] hover:bg-[#ECECE8]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-5 space-y-3">
          {totalRadarCount === 0 && (
            <div className="bg-[#F7F7F5] border border-[#E4E4E0] p-6 text-center">
              <CheckCircle2 className="w-8 h-8 text-[#15803D] mx-auto mb-2" />
              <p className="text-sm font-bold text-[#141416]">
                Chão de fábrica limpo! Nenhum atraso, gargalo ou produção sem sinal neste momento.
              </p>
              <p className="text-xs text-[#646460] mt-1">
                Confira abaixo o funil vivo e a fila por funcionário para manter o ritmo de entregas.
              </p>
            </div>
          )}

          {/* 🔴 1. ATRASADAS OU VENCENDO HOJE */}
          {(radarFilter === 'todos' || radarFilter === 'prazo') &&
            urgentScheduleOrders.map((order) => {
              const overdue = isOrderOverdue(order.dueDate, order.stage);
              const op = operatorMap.get(order.assignedOperatorId);
              return (
                <div
                  key={`prazo-${order.id}`}
                  className={`border border-[#E4E4E0] border-l-[4px] ${
                    overdue ? 'border-l-[#D60008] bg-[#FFFDFD]' : 'border-l-[#D97706] bg-white'
                  } p-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono font-bold uppercase ${
                          overdue
                            ? 'bg-[#D60008] text-white'
                            : 'bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]'
                        }`}
                      >
                        <Clock className="w-3 h-3" />
                        {overdue
                          ? `ATRASADA • PRAZO ERA ${formatShortDateBR(order.dueDate)}`
                          : `ENTREGA HOJE • ${order.dueTime || '17:30'}`}
                      </span>
                      <span className="font-mono font-extrabold text-xs text-[#141416]">
                        {order.code}
                      </span>
                      <span className="text-xs font-mono px-1.5 py-0.5 bg-[#F4F4F1] border border-[#E4E4E0] text-[#4A4A46]">
                        {STAGE_LABELS[order.stage]}
                      </span>
                      <span className="text-xs text-[#646460]">
                        Resp:{' '}
                        <strong className="text-[#141416]">
                          {op ? op.name : SECTOR_LABELS[order.sector]}
                        </strong>
                      </span>
                    </div>
                    <div className="text-sm font-bold text-[#141416]">
                      {order.title}{' '}
                      <span className="font-normal text-[#5A5A56]">
                        — {order.clientName}
                      </span>
                    </div>
                    <div className="text-xs text-[#646460] font-mono">
                      {formatDimensions(order.widthM, order.heightM)} ({order.quantity}x) •{' '}
                      {order.materialSpec}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleChargeOperatorWhatsApp(order)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#141416] text-white hover:bg-[#2A2A2E] transition-colors cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Cobrar Operador
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenPrintOrder(order)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold bg-[#F7F7F5] text-[#141416] border border-[#D0D0CA] hover:bg-[#EAEAE5] transition-colors cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Ficha O.S.
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        advanceOrderStage(order.id);
                        notifyAction(`${order.code} avançou para a próxima etapa!`);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold bg-white text-[#141416] border border-[#141416] hover:bg-[#F7F7F5] transition-colors cursor-pointer"
                    >
                      Avançar Etapa
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}

          {/* ⚠️ 2. EM PRODUÇÃO SEM SINAL DE 50% */}
          {(radarFilter === 'todos' || radarFilter === 'sem_sinal') &&
            ordersInProdWithoutDeposit.map((order) => {
              const targetDeposit = Number((order.totalPrice * depositRatio).toFixed(2));
              const missingDeposit = Math.max(
                0,
                Number((targetDeposit - order.amountPaid).toFixed(2))
              );
              return (
                <div
                  key={`sinal-${order.id}`}
                  className="border border-[#E4E4E0] border-l-[4px] border-l-[#D97706] bg-[#FFFDF7] p-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono font-bold uppercase bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]">
                        <ShieldAlert className="w-3 h-3" />
                        EM PRODUÇÃO SEM SINAL DE {depositPct}%
                      </span>
                      <span className="font-mono font-extrabold text-xs text-[#141416]">
                        {order.code}
                      </span>
                      <span className="text-xs font-mono px-1.5 py-0.5 bg-white border border-[#E4E4E0] text-[#4A4A46]">
                        {STAGE_LABELS[order.stage]}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-[#141416]">
                      {order.title}{' '}
                      <span className="font-normal text-[#5A5A56]">
                        — {order.clientName}
                      </span>
                    </div>
                    <div className="text-xs font-mono text-[#5A5A56]">
                      Total: <strong>{formatCurrency(order.totalPrice)}</strong> • Pago:{' '}
                      <strong className="text-[#D60008]">
                        {formatCurrency(order.amountPaid)}
                      </strong>{' '}
                      • Falta p/ Sinal {depositPct}%:{' '}
                      <strong className="text-[#141416]">
                        {formatCurrency(missingDeposit)}
                      </strong>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleChargeDepositWhatsApp(order)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#D60008] text-white hover:bg-[#B50007] transition-colors cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Cobrar PIX {depositPct}% no WhatsApp
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickRecordDeposit(order)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#141416] text-white hover:bg-[#2A2A2E] transition-colors cursor-pointer"
                    >
                      <Banknote className="w-3.5 h-3.5" />
                      Dar Baixa ({formatCurrency(missingDeposit)})
                    </button>
                  </div>
                </div>
              );
            })}

          {/* 🛑 3. O.S. TRAVADAS (GARGALOS) */}
          {(radarFilter === 'todos' || radarFilter === 'travadas') &&
            blockedOrders.map((order) => {
              const op = operatorMap.get(order.assignedOperatorId);
              const isClientBottleneck =
                order.bottleneck === 'aguardando_arte_cliente' ||
                order.bottleneck === 'aguardando_sinal_50' ||
                order.bottleneck === 'aguardando_medicao_local';

              const clientCtaLabel =
                order.bottleneck === 'aguardando_arte_cliente'
                  ? 'Cobrar Aprovação Cliente'
                  : order.bottleneck === 'aguardando_sinal_50'
                  ? `Cobrar Sinal ${depositPct}%`
                  : 'Agendar Medição WhatsApp';

              return (
                <div
                  key={`travada-${order.id}`}
                  className="border border-[#E4E4E0] border-l-[4px] border-l-[#D60008] bg-[#FFF8F8] p-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono font-bold uppercase bg-[#D60008] text-white">
                        <AlertOctagon className="w-3 h-3" />
                        {BOTTLENECK_LABELS[order.bottleneck]}
                      </span>
                      <span className="font-mono font-extrabold text-xs text-[#141416]">
                        {order.code}
                      </span>
                      <span className="text-xs text-[#646460]">
                        Setor: <strong>{SECTOR_LABELS[order.sector]}</strong>
                        {op ? ` (${op.name.split(' ')[0]})` : ''}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-[#141416]">
                      {order.title}{' '}
                      <span className="font-normal text-[#5A5A56]">
                        — {order.clientName}
                      </span>
                    </div>
                    <div className="text-xs font-mono text-[#646460]">
                      Prazo: {formatDateBR(order.dueDate)} • Etapa: {STAGE_LABELS[order.stage]}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isClientBottleneck ? (
                      <button
                        type="button"
                        onClick={() => handleBottleneckClientWhatsApp(order)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#141416] text-white hover:bg-[#2A2A2E] transition-colors cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        {clientCtaLabel}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onNavigate('equipe')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#F7F7F5] text-[#141416] border border-[#D0D0CA] hover:bg-[#EAEAE5] transition-colors cursor-pointer"
                      >
                        Ver Chão de Fábrica
                      </button>
                    )}

                    {order.bottleneck === 'aguardando_sinal_50' &&
                      order.amountPaid < order.totalPrice * depositRatio && (
                        <button
                          type="button"
                          onClick={() => handleQuickRecordDeposit(order)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold bg-[#15803D] text-white hover:bg-[#166534] transition-colors cursor-pointer"
                        >
                          <Banknote className="w-3.5 h-3.5" />
                          Baixar Sinal
                        </button>
                      )}

                    <button
                      type="button"
                      onClick={() => {
                        setOrderBottleneck(order.id, 'nenhum');
                        notifyAction(`${order.code} destravada e liberada para fluxo normal!`);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-white text-[#D60008] border border-[#D60008] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                    >
                      <Unlock className="w-3.5 h-3.5" />
                      Destravar O.S.
                    </button>
                  </div>
                </div>
              );
            })}

          {/* 💰 4. PRONTAS NO BALCÃO C/ SALDO PENDENTE (OU RETIRADA) */}
          {(radarFilter === 'todos' || radarFilter === 'balcao') &&
            readyWithPendingBalance.map((order) => {
              const balance = Math.max(
                0,
                Number((order.totalPrice - order.amountPaid).toFixed(2))
              );
              return (
                <div
                  key={`balcao-${order.id}`}
                  className="border border-[#E4E4E0] border-l-[4px] border-l-[#15803D] bg-[#F7FDF9] p-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono font-bold uppercase bg-[#15803D] text-white">
                        <Package className="w-3 h-3" />
                        PRONTA NO BALCÃO P/ ENTREGA
                      </span>
                      <span className="font-mono font-extrabold text-xs text-[#141416]">
                        {order.code}
                      </span>
                      {balance > 0 ? (
                        <span className="text-xs font-mono font-extrabold text-[#15803D]">
                          SALDO A RECEBER: {formatCurrency(balance)}
                        </span>
                      ) : (
                        <span className="text-xs font-mono font-bold text-[#4A4A46]">
                          100% QUITADA
                        </span>
                      )}
                    </div>
                    <div className="text-sm font-bold text-[#141416]">
                      {order.title}{' '}
                      <span className="font-normal text-[#5A5A56]">
                        — {order.clientName}
                      </span>
                    </div>
                    <div className="text-xs font-mono text-[#646460]">
                      Total O.S.: {formatCurrency(order.totalPrice)} • Já pago:{' '}
                      {formatCurrency(order.amountPaid)}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleNotifyPickupWhatsApp(order)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#141416] text-white hover:bg-[#2A2A2E] transition-colors cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      {balance > 0
                        ? 'Avisar Cliente p/ Retirar + PIX Saldo'
                        : 'Avisar Cliente p/ Retirar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCollectBalanceAndDeliver(order)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#15803D] text-white hover:bg-[#166534] transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {balance > 0
                        ? `Receber ${formatCurrency(balance)} + Entregar`
                        : 'Confirmar Entrega'}
                    </button>
                  </div>
                </div>
              );
            })}
        </div>
      </section>

      {/* 3. FUNIL VIVO DO CHÃO DE FÁBRICA (6 STAGES) */}
      <section className="bg-white border border-[#E4E4E0] p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-wide text-[#141416]">
              Funil Vivo do Chão de Fábrica
            </h2>
            <p className="text-xs text-[#646460]">
              Clique em qualquer etapa para abrir e filtrar diretamente o quadro de Ordens de Serviço.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('ordens')}
            className="inline-flex items-center gap-1 text-xs font-mono font-bold text-[#D60008] hover:underline cursor-pointer"
          >
            Ver Quadro Completo de O.S.
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          {funnelMetrics.map((stageItem) => {
            const isReadyStage = stageItem.stage === 'pronto_retirada';
            const isExecStage = stageItem.stage === 'em_execucao';
            return (
              <button
                key={stageItem.stage}
                type="button"
                onClick={() => onNavigate('ordens', stageItem.stage)}
                className={`text-left border border-[#E4E4E0] p-3.5 transition-all hover:border-[#141416] cursor-pointer flex flex-col justify-between ${
                  isExecStage
                    ? 'bg-[#FDFDFC] border-t-[3px] border-t-[#D60008]'
                    : isReadyStage
                    ? 'bg-[#F7FDF9] border-t-[3px] border-t-[#15803D]'
                    : 'bg-[#FAFAFA] border-t-[3px] border-t-[#141416]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold text-[#7A7A75]">
                      ETAPA {stageItem.step}
                    </span>
                    {stageItem.alertCount > 0 && (
                      <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-[#D60008] text-white">
                        {stageItem.alertCount} alerta
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-bold text-[#141416] mt-1 leading-snug">
                    {stageItem.shortLabel}
                  </div>
                </div>

                <div className="mt-4 pt-2.5 border-t border-[#E6E6E2]">
                  <div className="flex items-baseline justify-between">
                    <span className="text-2xl font-extrabold font-mono tabular-nums text-[#141416]">
                      {stageItem.count}
                    </span>
                    <span className="text-[11px] font-mono text-[#646460]">O.S.</span>
                  </div>
                  <div className="text-xs font-mono font-bold tabular-nums text-[#4A4A46] mt-0.5">
                    {formatCurrency(stageItem.volume)}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. CARGA ATUAL POR OPERADOR/SETOR + ALERTAS DE CHAPA/BOBINA CRÍTICA */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left 7 cols: Carga por Funcionário / Detector de Ociosidade */}
        <section className="xl:col-span-7 bg-white border border-[#E4E4E0] flex flex-col">
          <div className="px-5 py-4 border-b border-[#E4E4E0] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-wide text-[#141416]">
                Carga Atual por Funcionário & Detector de Ociosidade
              </h2>
              <p className="text-xs text-[#646460]">
                Identifique na hora quem está sem O.S. ativa em execução e despache a fila do dia.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('equipe')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#141416] text-white hover:bg-[#2A2A2E] transition-colors shrink-0 cursor-pointer"
            >
              Pauta da Equipe
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-[#EFEFEA]">
            {operatorLoadList.map((row) => {
              const topExec = row.executing[0];
              return (
                <div
                  key={row.operator.id}
                  className={`px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                    row.isIdle ? 'bg-[#FFF8F8]' : 'bg-white'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold text-[#141416]">
                        {row.operator.name}
                      </span>
                      <span className="text-[11px] font-mono px-1.5 py-0.5 bg-[#F4F4F1] border border-[#E4E4E0] text-[#4A4A46]">
                        {SECTOR_LABELS[row.operator.sector]}
                      </span>

                      {row.isIdle ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono font-extrabold bg-[#D60008] text-white">
                          <AlertTriangle className="w-3 h-3" />
                          OCIOSO — Funcionário sem O.S. ativa!
                        </span>
                      ) : row.isOverloaded ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono font-bold bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]">
                          <Flame className="w-3 h-3" />
                          SOBRECARREGADO ({row.totalActive} O.S.)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono font-bold bg-[#DCFCE7] text-[#166534]">
                          EM EXECUÇÃO ({row.executing.length})
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-[#5A5A56] font-mono">
                      {topExec ? (
                        <span>
                          Executando agora: <strong className="text-[#141416]">{topExec.code}</strong> —{' '}
                          {topExec.title} • Na fila: <strong>{row.queued.length}</strong>
                        </span>
                      ) : row.queued.length > 0 ? (
                        <span className="text-[#D60008] font-bold">
                          Parado com {row.queued.length} O.S. aguardando na fila! Mande puxar a #1 agora.
                        </span>
                      ) : (
                        <span>
                          0 em execução • {row.blocked.length} aguardando sinal/destrave
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right mr-2 hidden md:block font-mono">
                      <div className="text-xs font-bold text-[#141416]">
                        {row.executing.length} exec / {row.queued.length} fila
                      </div>
                      <div className="text-[11px] text-[#7A7A75]">{row.operator.role}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('equipe')}
                      className={`px-3 py-1.5 text-xs font-bold border transition-colors cursor-pointer ${
                        row.isIdle
                          ? 'bg-[#D60008] text-white border-[#D60008] hover:bg-[#B50007]'
                          : 'bg-[#F7F7F5] text-[#141416] border-[#D0D0CA] hover:bg-[#EAEAE5]'
                      }`}
                    >
                      {row.isIdle ? 'Despachar Agora' : 'Ver Fila'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right 5 cols: Alertas de Chapa / Bobina Crítica */}
        <section className="xl:col-span-5 bg-white border border-[#E4E4E0] flex flex-col">
          <div className="px-5 py-4 border-b border-[#E4E4E0] flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-wide text-[#141416]">
                  Chapas & Bobinas Críticas
                </h2>
                {criticalStock.length > 0 && (
                  <span className="px-1.5 py-0.5 text-[11px] font-mono font-bold bg-[#D60008] text-white">
                    {criticalStock.length} CRÍTICO
                  </span>
                )}
              </div>
              <p className="text-xs text-[#646460]">
                Evite parada de máquina por falta de ACM, acrílico, lona ou fonte 12V.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('equipe')}
              className="text-xs font-mono font-bold text-[#141416] underline hover:text-[#D60008] shrink-0 cursor-pointer"
            >
              Estoque Completo
            </button>
          </div>

          <div className="p-4 space-y-2.5 flex-1">
            {criticalStock.length === 0 && (
              <div className="bg-[#F7FDF9] border border-[#BBF7D0] px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-[#166534] font-semibold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Nenhuma chapa ou bobina abaixo do estoque mínimo hoje.
              </div>
            )}

            {criticalStock.map((item) => (
              <div
                key={item.id}
                className="border border-[#FECACA] border-l-[3px] border-l-[#D60008] bg-[#FFF8F8] p-3 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-mono font-bold uppercase px-1.5 py-0.5 bg-[#D60008] text-white">
                      REPOR
                    </span>
                    <span className="text-xs font-bold text-[#141416]">
                      {item.name}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-[#646460] mt-1">
                    Saldo atual:{' '}
                    <strong className="text-[#D60008]">
                      {item.quantity} {item.unit}
                    </strong>{' '}
                    (Mín: {item.minQuantity})
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    adjustStock(item.id, 1);
                    notifyAction(`+1 ${item.unit} adicionado em "${item.name}".`);
                  }}
                  className="px-2.5 py-1.5 text-xs font-mono font-bold bg-white border border-[#141416] text-[#141416] hover:bg-[#141416] hover:text-white transition-colors shrink-0 cursor-pointer"
                  title="Entrada rápida de +1 no estoque"
                >
                  +1 {item.unit}
                </button>
              </div>
            ))}

            {healthyStockPreview.map((item) => (
              <div
                key={item.id}
                className="border border-[#E4E4E0] bg-[#FAFAFA] p-3 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 bg-[#EFEFEA] text-[#4A4A46]">
                      {item.category}
                    </span>
                    <span className="text-xs font-bold text-[#141416]">
                      {item.name}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-[#646460] mt-1">
                    Saldo: <strong className="text-[#141416]">{item.quantity} {item.unit}</strong>{' '}
                    (Mín: {item.minQuantity})
                  </div>
                </div>
                <span className="text-[11px] font-mono font-bold text-[#15803D]">
                  OK
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

export default OwnerCommandCenter;
