import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  Clock,
  DollarSign,
  Edit3,
  FileText,
  Kanban,
  List,
  MapPin,
  MessageCircle,
  Plus,
  Printer,
  Square,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  BottleneckReason,
  OrderStage,
  PaymentMethod,
  ProductionSector,
  ServiceOrder,
} from '../types/domain';
import { useRealize } from '../store/RealizeContext';
import {
  BOTTLENECK_LABELS,
  buildWhatsAppUrl,
  CATEGORY_LABELS,
  formatAreaM2,
  formatCurrency,
  formatDateBR,
  formatDimensions,
  formatShortDateBR,
  isOrderDueToday,
  isOrderOverdue,
  PAYMENT_METHOD_LABELS,
  PRIORITY_LABELS,
  SECTOR_LABELS,
  STAGE_LABELS,
  STAGE_ORDER,
} from '../utils/formatters';

export interface OrdersModuleProps {
  searchQuery: string;
  initialStageFilter?: OrderStage | 'todas' | 'atrasadas' | 'sem_sinal';
  onOpenNewOrder: (editOrder?: ServiceOrder) => void;
  onOpenPrintOrder: (order: ServiceOrder) => void;
}

type QuickFilterKey =
  | 'ativas'
  | 'todas'
  | 'atrasadas'
  | 'sem_sinal'
  | 'pronto_retirada'
  | 'entregue'
  | OrderStage;

const PRODUCTION_STAGES_REQUIRING_SIGNAL: OrderStage[] = [
  'fila_producao',
  'em_execucao',
  'acabamento_instalacao',
  'pronto_retirada',
];

export function isOrderMissingSignalInProd(
  order: ServiceOrder,
  requiredPercent = 50
): boolean {
  if (!PRODUCTION_STAGES_REQUIRING_SIGNAL.includes(order.stage)) return false;
  if (order.totalPrice <= 0) return false;
  const threshold = order.totalPrice * ((requiredPercent - 5) / 100);
  return order.amountPaid < threshold;
}

export const OrdersModule: React.FC<OrdersModuleProps> = ({
  searchQuery,
  initialStageFilter,
  onOpenNewOrder,
  onOpenPrintOrder,
}) => {
  const {
    state,
    advanceOrderStage,
    toggleChecklistItem,
    setOrderBottleneck,
    recordOrderPayment,
    deleteOrder,
  } = useRealize();

  const [viewMode, setViewMode] = useState<'pipeline' | 'lista'>('pipeline');
  const [quickFilter, setQuickFilter] = useState<QuickFilterKey>(
    initialStageFilter || 'ativas'
  );
  const [sectorFilter, setSectorFilter] = useState<ProductionSector | 'todos'>('todos');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  // Payment inline state inside inspector drawer
  const [payAmount, setPayAmount] = useState<string>('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('pix');
  const [payNote, setPayNote] = useState<string>('Sinal 50% Entrada');
  const [showPayBox, setShowPayBox] = useState<boolean>(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (initialStageFilter) {
      setQuickFilter(initialStageFilter);
    }
  }, [initialStageFilter]);

  const requiredPercent = state.settings.requireDepositPercent || 50;

  const operatorMap = useMemo(() => {
    const map: Record<string, string> = {};
    state.operators.forEach((op) => {
      map[op.id] = op.name;
    });
    return map;
  }, [state.operators]);

  // Counts for filter pills
  const counts = useMemo(() => {
    let ativas = 0;
    let atrasadasOuHoje = 0;
    let semSinal = 0;
    let prontas = 0;
    let entregues = 0;

    state.orders.forEach((o) => {
      if (o.stage !== 'entregue') ativas++;
      if (isOrderOverdue(o.dueDate, o.stage) || isOrderDueToday(o.dueDate, o.stage)) {
        atrasadasOuHoje++;
      }
      if (isOrderMissingSignalInProd(o, requiredPercent)) semSinal++;
      if (o.stage === 'pronto_retirada') prontas++;
      if (o.stage === 'entregue') entregues++;
    });

    return { ativas, atrasadasOuHoje, semSinal, prontas, entregues };
  }, [state.orders, requiredPercent]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return state.orders.filter((o) => {
      if (sectorFilter !== 'todos' && o.sector !== sectorFilter) {
        return false;
      }

      if (quickFilter === 'ativas') {
        if (o.stage === 'entregue') return false;
      } else if (quickFilter === 'atrasadas') {
        if (!isOrderOverdue(o.dueDate, o.stage) && !isOrderDueToday(o.dueDate, o.stage)) {
          return false;
        }
      } else if (quickFilter === 'sem_sinal') {
        if (!isOrderMissingSignalInProd(o, requiredPercent)) return false;
      } else if (quickFilter !== 'todas') {
        if (o.stage !== quickFilter) return false;
      }

      if (q) {
        const opName = (operatorMap[o.assignedOperatorId] || '').toLowerCase();
        const hay = [
          o.code,
          o.clientName,
          o.clientCompany || '',
          o.clientPhone,
          o.title,
          o.materialSpec,
          opName,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [state.orders, sectorFilter, quickFilter, searchQuery, requiredPercent, operatorMap]);

  const selectedOrder = useMemo(
    () => state.orders.find((o) => o.id === selectedOrderId) || null,
    [state.orders, selectedOrderId]
  );

  const openOrderInspector = (order: ServiceOrder, openPayment = false) => {
    setSelectedOrderId(order.id);
    setConfirmDeleteId(null);
    const remaining = Math.max(0, Number((order.totalPrice - order.amountPaid).toFixed(2)));
    const half = Number(((order.totalPrice * requiredPercent) / 100).toFixed(2));
    if (order.amountPaid === 0 && remaining >= half) {
      setPayAmount(String(half));
      setPayNote(`Sinal ${requiredPercent}% Entrada`);
    } else {
      setPayAmount(String(remaining));
      setPayNote('Quitação Saldo O.S.');
    }
    setPayMethod('pix');
    setShowPayBox(openPayment);
  };

  const handleConfirmPayment = (order: ServiceOrder) => {
    const val = Number(String(payAmount).replace(',', '.'));
    if (!Number.isFinite(val) || val <= 0) return;
    recordOrderPayment(order.id, val, payMethod, payNote.trim() || 'Recebimento O.S.');
    setShowPayBox(false);
  };

  const buildClientWhatsAppMessages = (order: ServiceOrder) => {
    const companySig = `*${state.settings.companyName}* (${state.settings.city})`;
    const dims = formatDimensions(order.widthM, order.heightM);
    const half = formatCurrency((order.totalPrice * requiredPercent) / 100);
    const remaining = formatCurrency(Math.max(0, order.totalPrice - order.amountPaid));

    const msgQuote = [
      `Olá, *${order.clientName}*! Tudo bem?`,
      `Segue o resumo da sua Ordem de Serviço *${order.code}* na ${companySig}:`,
      ``,
      `• *Serviço:* ${order.title}`,
      `• *Medidas / Qtd:* ${dims} (${order.quantity}x)`,
      `• *Material:* ${order.materialSpec}`,
      `• *Valor Total:* ${formatCurrency(order.totalPrice)}`,
      `• *Prazo Previsto:* ${formatDateBR(order.dueDate)}`,
      ``,
      `Para liberarmos o corte/produção na fila hoje, trabalhamos com o sinal de ${requiredPercent}% (*${half}*) via PIX e o restante na entrega.`,
      `Assim que enviar o comprovante por aqui já vinculamos à sua O.S.!`,
    ].join('\n');

    const msgArt = [
      `Olá, *${order.clientName}*! Aqui é da equipe de Arte da ${companySig}.`,
      `Referente à *${order.code}* (*${order.title}*):`,
      ``,
      `Precisamos da sua *aprovação final da arte / medidas (${dims})* para liberarmos a máquina sem atrasar seu prazo de ${formatDateBR(order.dueDate)}.`,
      `Por favor, confira atentamente grafia, cores e medidas e responda *"ARTE APROVADA"* para iniciarmos!`,
    ].join('\n');

    const msgReady = [
      `Olá, *${order.clientName}*! Boa notícia:`,
      `Seu pedido *${order.code}* (*${order.title}*) já passou pela conferência de qualidade e está *PRONTO* aqui na ${companySig}!`,
      ``,
      order.amountPaid >= order.totalPrice
        ? `• *Situação Financeira:* 100% Quitado.`
        : `• *Valor Total:* ${formatCurrency(order.totalPrice)} | *Já Pago:* ${formatCurrency(order.amountPaid)}\n• *Saldo Restante na Retirada/Entrega:* *${remaining}*`,
      ``,
      `Pode vir retirar ou confirmar o horário da nossa equipe!`,
    ].join('\n');

    return {
      quoteUrl: buildWhatsAppUrl(order.clientPhone, msgQuote),
      artUrl: buildWhatsAppUrl(order.clientPhone, msgArt),
      readyUrl: buildWhatsAppUrl(order.clientPhone, msgReady),
    };
  };

  const pipelineStagesToDisplay: OrderStage[] = useMemo(() => {
    if (quickFilter === 'entregue' || quickFilter === 'todas') {
      return STAGE_ORDER;
    }
    return STAGE_ORDER.filter((st) => st !== 'entregue');
  }, [quickFilter]);

  const getCardLeftBorderColor = (order: ServiceOrder): string => {
    if (order.stage === 'entregue') return 'border-l-emerald-600';
    if (isOrderOverdue(order.dueDate, order.stage)) return 'border-l-[#C8102E]';
    if (isOrderMissingSignalInProd(order, requiredPercent)) return 'border-l-amber-500';
    if (order.bottleneck !== 'nenhum') return 'border-l-amber-600';
    if (order.stage === 'pronto_retirada') return 'border-l-emerald-500';
    if (order.priority === 'urgente') return 'border-l-[#C8102E]';
    return 'border-l-neutral-800';
  };

  return (
    <div className="space-y-4">
      {/* Top Toolbar: Filters + View Switcher + New OS */}
      <div className="bg-white border border-[#E4E4E0] rounded-md p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#111111] tracking-tight">
              Ordens de Serviço & Chão de Fábrica
            </h2>
            <p className="text-xs text-[#525252]">
              Controle visual da pré-impressão à entrega • Regra de sinal {requiredPercent}% ativa
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Sector Dropdown */}
            <select
              value={sectorFilter}
              onChange={(e) =>
                setSectorFilter(e.target.value as ProductionSector | 'todos')
              }
              className="px-2.5 py-1.5 text-xs font-semibold bg-[#F6F6F4] border border-[#D4D4D0] rounded text-[#111111] focus:outline-none focus:border-[#C8102E]"
            >
              <option value="todos">Todos os Setores (5)</option>
              {(Object.keys(SECTOR_LABELS) as ProductionSector[]).map((sec) => (
                <option key={sec} value={sec}>
                  {SECTOR_LABELS[sec]}
                </option>
              ))}
            </select>

            {/* View Switcher */}
            <div className="inline-flex bg-[#F6F6F4] p-0.5 border border-[#E4E4E0] rounded">
              <button
                type="button"
                onClick={() => setViewMode('pipeline')}
                className={`px-2.5 py-1.5 text-xs font-bold rounded inline-flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'pipeline'
                    ? 'bg-[#111111] text-white'
                    : 'text-[#525252] hover:text-[#111111]'
                }`}
              >
                <Kanban className="w-3.5 h-3.5" />
                Quadro de Etapas
              </button>
              <button
                type="button"
                onClick={() => setViewMode('lista')}
                className={`px-2.5 py-1.5 text-xs font-bold rounded inline-flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'lista'
                    ? 'bg-[#111111] text-white'
                    : 'text-[#525252] hover:text-[#111111]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                Lista Técnica
              </button>
            </div>

            <button
              type="button"
              onClick={() => onOpenNewOrder()}
              className="px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider bg-[#C8102E] hover:bg-[#a50d25] text-white rounded inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Nova O.S.
            </button>
          </div>
        </div>

        {/* Quick Operational Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#F0F0EC]">
          <button
            type="button"
            onClick={() => setQuickFilter('ativas')}
            className={`px-2.5 py-1 text-xs font-bold rounded border cursor-pointer ${
              quickFilter === 'ativas'
                ? 'bg-[#111111] text-white border-[#111111]'
                : 'bg-[#FAFAFA] text-[#525252] border-[#E4E4E0] hover:bg-neutral-100'
            }`}
          >
            Todas Ativas ({counts.ativas})
          </button>

          <button
            type="button"
            onClick={() => setQuickFilter('atrasadas')}
            className={`px-2.5 py-1 text-xs font-bold rounded border cursor-pointer inline-flex items-center gap-1 ${
              quickFilter === 'atrasadas'
                ? 'bg-[#C8102E] text-white border-[#C8102E]'
                : counts.atrasadasOuHoje > 0
                ? 'bg-red-50 text-[#C8102E] border-red-200 hover:bg-red-100'
                : 'bg-[#FAFAFA] text-[#525252] border-[#E4E4E0]'
            }`}
          >
            <Clock className="w-3 h-3" />
            Vencendo Hoje / Atrasadas ({counts.atrasadasOuHoje})
          </button>

          <button
            type="button"
            onClick={() => setQuickFilter('sem_sinal')}
            className={`px-2.5 py-1 text-xs font-bold rounded border cursor-pointer inline-flex items-center gap-1 ${
              quickFilter === 'sem_sinal'
                ? 'bg-amber-600 text-white border-amber-600'
                : counts.semSinal > 0
                ? 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                : 'bg-[#FAFAFA] text-[#525252] border-[#E4E4E0]'
            }`}
          >
            <AlertTriangle className="w-3 h-3" />
            Em Produção Sem Sinal ({counts.semSinal})
          </button>

          <button
            type="button"
            onClick={() => setQuickFilter('pronto_retirada')}
            className={`px-2.5 py-1 text-xs font-bold rounded border cursor-pointer ${
              quickFilter === 'pronto_retirada'
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-[#FAFAFA] text-[#525252] border-[#E4E4E0] hover:bg-neutral-100'
            }`}
          >
            Prontas p/ Retirada ({counts.prontas})
          </button>

          <button
            type="button"
            onClick={() => setQuickFilter('entregue')}
            className={`px-2.5 py-1 text-xs font-bold rounded border cursor-pointer ${
              quickFilter === 'entregue'
                ? 'bg-[#111111] text-white border-[#111111]'
                : 'bg-[#FAFAFA] text-[#525252] border-[#E4E4E0] hover:bg-neutral-100'
            }`}
          >
            Entregues ({counts.entregues})
          </button>

          <button
            type="button"
            onClick={() => setQuickFilter('todas')}
            className={`px-2.5 py-1 text-xs font-bold rounded border cursor-pointer ${
              quickFilter === 'todas'
                ? 'bg-[#111111] text-white border-[#111111]'
                : 'bg-[#FAFAFA] text-[#525252] border-[#E4E4E0] hover:bg-neutral-100'
            }`}
          >
            Histórico Geral ({state.orders.length})
          </button>
        </div>
      </div>

      {/* Empty State */}
      {filteredOrders.length === 0 && (
        <div className="bg-white border border-[#E4E4E0] rounded-md p-10 text-center space-y-3">
          <FileText className="w-8 h-8 text-neutral-400 mx-auto" />
          <div className="text-sm font-bold text-[#111111]">
            Nenhuma Ordem de Serviço encontrada neste filtro
          </div>
          <p className="text-xs text-[#525252] max-w-md mx-auto">
            Limpe a busca ou clique em &ldquo;Nova O.S.&rdquo; para orçar um serviço em ACM, Lona,
            Adesivo ou Corte a Laser em menos de 15 segundos.
          </p>
          <div className="flex justify-center gap-2 pt-1">
            {quickFilter !== 'ativas' && (
              <button
                type="button"
                onClick={() => {
                  setQuickFilter('ativas');
                  setSectorFilter('todos');
                }}
                className="px-3 py-1.5 text-xs font-bold bg-neutral-100 hover:bg-neutral-200 text-[#111111] rounded cursor-pointer"
              >
                Ver Todas Ativas
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenNewOrder()}
              className="px-3.5 py-1.5 text-xs font-bold bg-[#C8102E] text-white rounded cursor-pointer"
            >
              + Abrir Nova O.S.
            </button>
          </div>
        </div>
      )}

      {/* PIPELINE VIEW */}
      {filteredOrders.length > 0 && viewMode === 'pipeline' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6 gap-3 items-start">
          {pipelineStagesToDisplay.map((stageKey) => {
            const stageOrders = filteredOrders.filter((o) => o.stage === stageKey);
            const stageTotal = stageOrders.reduce((acc, o) => acc + o.totalPrice, 0);

            return (
              <div
                key={stageKey}
                className="bg-[#EFEFEC] border border-[#E4E4E0] rounded-md flex flex-col min-h-[220px]"
              >
                {/* Column Header */}
                <div className="px-3 py-2.5 bg-white border-b border-[#E4E4E0] rounded-t-md flex items-center justify-between">
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-wider text-[#111111]">
                      {STAGE_LABELS[stageKey]}
                    </div>
                    <div className="text-[11px] font-mono text-[#525252] tabular-nums">
                      {formatCurrency(stageTotal)}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 text-xs font-mono font-bold bg-[#F6F6F4] border border-[#D4D4D0] rounded text-[#111111]">
                    {stageOrders.length}
                  </span>
                </div>

                {/* Cards */}
                <div className="p-2 space-y-2 flex-1">
                  {stageOrders.length === 0 ? (
                    <div className="py-8 text-center text-[11px] text-neutral-400 font-medium">
                      Sem O.S. nesta etapa
                    </div>
                  ) : (
                    stageOrders.map((order) => {
                      const overdue = isOrderOverdue(order.dueDate, order.stage);
                      const dueToday = isOrderDueToday(order.dueDate, order.stage);
                      const noSignal = isOrderMissingSignalInProd(order, requiredPercent);
                      const doneSteps = order.checklist.filter((c) => c.done).length;
                      const totalSteps = order.checklist.length;
                      const areaM2 = formatAreaM2(order.widthM, order.heightM, order.quantity);
                      const remaining = Math.max(0, order.totalPrice - order.amountPaid);

                      return (
                        <div
                          key={order.id}
                          onClick={() => openOrderInspector(order)}
                          className={`bg-white border border-[#E4E4E0] border-l-[3px] ${getCardLeftBorderColor(
                            order
                          )} rounded p-2.5 shadow-2xs hover:border-neutral-400 transition-all cursor-pointer space-y-2`}
                        >
                          {/* Top Row: Code + Badges */}
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono text-xs font-extrabold text-[#111111]">
                              {order.code}
                            </span>
                            <div className="flex items-center gap-1 flex-wrap justify-end">
                              {overdue && (
                                <span className="px-1.5 py-0.5 text-[10px] font-extrabold uppercase bg-[#C8102E] text-white rounded">
                                  ATRASADA
                                </span>
                              )}
                              {!overdue && dueToday && (
                                <span className="px-1.5 py-0.5 text-[10px] font-extrabold uppercase bg-amber-100 text-amber-900 border border-amber-300 rounded">
                                  HOJE {order.dueTime || ''}
                                </span>
                              )}
                              {order.priority === 'urgente' && !overdue && (
                                <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase bg-red-50 text-[#C8102E] border border-red-200 rounded">
                                  URGENTE
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Client + Service Title */}
                          <div>
                            <div className="text-xs font-bold text-[#111111] truncate">
                              {order.clientCompany || order.clientName}
                            </div>
                            <div className="text-[11px] text-[#525252] line-clamp-2 leading-snug mt-0.5">
                              {order.title}
                            </div>
                          </div>

                          {/* Warning Banners */}
                          {noSignal && (
                            <div className="px-2 py-1 bg-amber-50 border border-amber-300 rounded text-[10px] font-bold text-amber-900 flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" />
                              <span>SEM SINAL {requiredPercent}%</span>
                            </div>
                          )}

                          {order.bottleneck !== 'nenhum' && (
                            <div className="px-2 py-1 bg-red-50 border border-red-200 rounded text-[10px] font-bold text-[#C8102E] flex items-center gap-1">
                              <AlertOctagon className="w-3 h-3 shrink-0" />
                              <span className="truncate">
                                {BOTTLENECK_LABELS[order.bottleneck]}
                              </span>
                            </div>
                          )}

                          {/* Technical Specs Pill */}
                          <div className="flex items-center justify-between text-[11px] font-mono bg-[#F6F6F4] px-2 py-1 rounded text-[#111111] tabular-nums">
                            <span>
                              {formatDimensions(order.widthM, order.heightM)} ({order.quantity}x)
                            </span>
                            {areaM2 > 0 && (
                              <span className="font-bold text-[#525252]">
                                {areaM2.toFixed(2).replace('.', ',')} m²
                              </span>
                            )}
                          </div>

                          {/* Operator + Checklist + Deadline */}
                          <div className="flex items-center justify-between text-[11px] text-[#525252]">
                            <span className="inline-flex items-center gap-1 truncate max-w-[125px]">
                              <User className="w-3 h-3 shrink-0" />
                              {(operatorMap[order.assignedOperatorId] || 'Equipe').split(' ')[0]}
                            </span>
                            <span className="font-mono text-[10px] font-bold">
                              POP {doneSteps}/{totalSteps} • {formatShortDateBR(order.dueDate)}
                            </span>
                          </div>

                          {/* Financial & Quick Footer Actions */}
                          <div
                            className="pt-2 border-t border-[#F0F0EC] flex items-center justify-between gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="font-mono tabular-nums">
                              <div className="text-xs font-extrabold text-[#111111]">
                                {formatCurrency(order.totalPrice)}
                              </div>
                              <div
                                className={`text-[10px] font-bold ${
                                  remaining === 0
                                    ? 'text-emerald-700'
                                    : noSignal
                                    ? 'text-[#C8102E]'
                                    : 'text-[#525252]'
                                }`}
                              >
                                {remaining === 0
                                  ? '100% Quitado'
                                  : `Falta ${formatCurrency(remaining)}`}
                              </div>
                            </div>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onOpenPrintOrder(order)}
                                className="p-1.5 text-[#525252] hover:text-[#111111] bg-[#F6F6F4] hover:bg-neutral-200 rounded cursor-pointer"
                                title="Imprimir Ficha Chão de Fábrica"
                              >
                                <Printer className="w-3.5 h-3.5" />
                              </button>
                              {order.stage !== 'entregue' && (
                                <button
                                  type="button"
                                  onClick={() => advanceOrderStage(order.id)}
                                  className="px-2 py-1 text-[10px] font-bold uppercase bg-[#111111] hover:bg-[#C8102E] text-white rounded inline-flex items-center gap-0.5 cursor-pointer transition-colors"
                                  title="Avançar para próxima etapa"
                                >
                                  Avançar
                                  <ArrowRight className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TECHNICAL TABLE VIEW */}
      {filteredOrders.length > 0 && viewMode === 'lista' && (
        <div className="bg-white border border-[#E4E4E0] rounded-md overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[960px]">
            <thead>
              <tr className="bg-[#F6F6F4] border-b border-[#E4E4E0] text-[11px] font-extrabold uppercase tracking-wider text-[#525252]">
                <th className="py-2.5 px-3">O.S. / Prazo</th>
                <th className="py-2.5 px-3">Cliente & Serviço</th>
                <th className="py-2.5 px-3">Medidas / m²</th>
                <th className="py-2.5 px-3">Setor & Operador</th>
                <th className="py-2.5 px-3">Etapa / POP</th>
                <th className="py-2.5 px-3 text-right">Total / Saldo</th>
                <th className="py-2.5 px-3 text-right">Ações Rápidas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E0] text-xs">
              {filteredOrders.map((order) => {
                const overdue = isOrderOverdue(order.dueDate, order.stage);
                const dueToday = isOrderDueToday(order.dueDate, order.stage);
                const noSignal = isOrderMissingSignalInProd(order, requiredPercent);
                const areaM2 = formatAreaM2(order.widthM, order.heightM, order.quantity);
                const remaining = Math.max(0, order.totalPrice - order.amountPaid);
                const doneSteps = order.checklist.filter((c) => c.done).length;

                return (
                  <tr
                    key={order.id}
                    onClick={() => openOrderInspector(order)}
                    className="hover:bg-[#FAFAFA] cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-3 align-top">
                      <div className="font-mono font-extrabold text-[#111111] flex items-center gap-1.5">
                        <span>{order.code}</span>
                        {order.priority === 'urgente' && (
                          <span className="px-1.5 py-0.5 text-[9px] font-bold bg-red-100 text-[#C8102E] rounded">
                            URG
                          </span>
                        )}
                      </div>
                      <div
                        className={`font-mono text-[11px] mt-0.5 ${
                          overdue
                            ? 'text-[#C8102E] font-bold'
                            : dueToday
                            ? 'text-amber-700 font-bold'
                            : 'text-[#525252]'
                        }`}
                      >
                        {formatDateBR(order.dueDate)} {order.dueTime || ''}
                        {overdue && ' (ATRASO)'}
                      </div>
                    </td>

                    <td className="py-3 px-3 align-top max-w-xs">
                      <div className="font-bold text-[#111111]">
                        {order.clientCompany
                          ? `${order.clientCompany} (${order.clientName})`
                          : order.clientName}
                      </div>
                      <div className="text-[#525252] truncate">{order.title}</div>
                      {order.bottleneck !== 'nenhum' && (
                        <div className="text-[10px] font-bold text-[#C8102E] mt-0.5">
                          • {BOTTLENECK_LABELS[order.bottleneck]}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-3 align-top font-mono tabular-nums">
                      <div className="text-[#111111] font-semibold">
                        {formatDimensions(order.widthM, order.heightM)} × {order.quantity}
                      </div>
                      <div className="text-[11px] text-[#525252]">
                        {areaM2 > 0
                          ? `${areaM2.toFixed(2).replace('.', ',')} m²`
                          : CATEGORY_LABELS[order.category]}
                      </div>
                    </td>

                    <td className="py-3 px-3 align-top">
                      <div className="font-semibold text-[#111111]">
                        {SECTOR_LABELS[order.sector]}
                      </div>
                      <div className="text-[11px] text-[#525252]">
                        {operatorMap[order.assignedOperatorId] || 'Sem operador'}
                      </div>
                    </td>

                    <td className="py-3 px-3 align-top" onClick={(e) => e.stopPropagation()}>
                      <select
                        value={order.stage}
                        onChange={(e) =>
                          advanceOrderStage(order.id, e.target.value as OrderStage)
                        }
                        className="px-2 py-1 text-xs font-bold bg-[#F6F6F4] border border-[#D4D4D0] rounded text-[#111111]"
                      >
                        {STAGE_ORDER.map((st) => (
                          <option key={st} value={st}>
                            {STAGE_LABELS[st]}
                          </option>
                        ))}
                      </select>
                      <div className="text-[10px] font-mono text-[#525252] mt-1">
                        Checklist POP: {doneSteps}/{order.checklist.length}
                      </div>
                    </td>

                    <td className="py-3 px-3 align-top text-right font-mono tabular-nums">
                      <div className="font-extrabold text-[#111111]">
                        {formatCurrency(order.totalPrice)}
                      </div>
                      {remaining === 0 ? (
                        <span className="text-[10px] font-bold text-emerald-700">
                          100% Quitado
                        </span>
                      ) : (
                        <div
                          className={`text-[10px] font-bold ${
                            noSignal ? 'text-[#C8102E]' : 'text-amber-800'
                          }`}
                        >
                          {noSignal ? '⚠️ SEM SINAL • ' : ''}Falta {formatCurrency(remaining)}
                        </div>
                      )}
                    </td>

                    <td
                      className="py-3 px-3 align-top text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1">
                        {remaining > 0 && (
                          <button
                            type="button"
                            onClick={() => openOrderInspector(order, true)}
                            className="px-2 py-1 text-[11px] font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded cursor-pointer"
                            title="Dar baixa em sinal ou saldo"
                          >
                            R$ Baixa
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenPrintOrder(order)}
                          className="p-1.5 text-[#525252] hover:text-[#111111] bg-[#F6F6F4] hover:bg-neutral-200 rounded cursor-pointer"
                          title="Imprimir Ficha Técnica"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenNewOrder(order)}
                          className="p-1.5 text-[#525252] hover:text-[#111111] bg-[#F6F6F4] hover:bg-neutral-200 rounded cursor-pointer"
                          title="Editar O.S."
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* LIVE O.S. OPERATIONS DRAWER (1-Click Execution, Checklist, Payment & WhatsApp) */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-black/50"
          onClick={() => setSelectedOrderId(null)}
        >
          <div
            className="w-full max-w-xl bg-white h-full shadow-2xl border-l border-[#E4E4E0] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="px-5 py-4 bg-[#111111] text-white flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 text-xs font-mono font-extrabold bg-[#C8102E] text-white rounded">
                    {selectedOrder.code}
                  </span>
                  <span className="text-xs font-mono text-neutral-300">
                    Prazo: {formatDateBR(selectedOrder.dueDate)} {selectedOrder.dueTime || ''}
                  </span>
                  <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase bg-neutral-800 text-neutral-200 rounded">
                    {PRIORITY_LABELS[selectedOrder.priority]}
                  </span>
                </div>
                <h3 className="text-base font-bold mt-1.5 leading-snug">
                  {selectedOrder.title}
                </h3>
                <p className="text-xs text-neutral-300 mt-0.5">
                  {selectedOrder.clientCompany
                    ? `${selectedOrder.clientCompany} • ${selectedOrder.clientName}`
                    : selectedOrder.clientName}{' '}
                  {selectedOrder.clientPhone && `(${selectedOrder.clientPhone})`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrderId(null)}
                className="p-1.5 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Drawer Content */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-[#F6F6F4]">
              {/* Stage & Bottleneck Control */}
              <div className="bg-white border border-[#E4E4E0] rounded-md p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex-1 min-w-[200px]">
                    <label className="block text-[10px] font-extrabold uppercase tracking-wider text-[#525252] mb-1">
                      Etapa Atual da O.S.
                    </label>
                    <select
                      value={selectedOrder.stage}
                      onChange={(e) =>
                        advanceOrderStage(selectedOrder.id, e.target.value as OrderStage)
                      }
                      className="w-full px-2.5 py-2 text-xs font-bold bg-[#F6F6F4] border border-[#D4D4D0] rounded text-[#111111]"
                    >
                      {STAGE_ORDER.map((st) => (
                        <option key={st} value={st}>
                          {STAGE_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedOrder.stage !== 'entregue' && (
                    <button
                      type="button"
                      onClick={() => advanceOrderStage(selectedOrder.id)}
                      className="px-3.5 py-2 text-xs font-bold uppercase bg-[#C8102E] hover:bg-[#a50d25] text-white rounded inline-flex items-center gap-1.5 mt-4 cursor-pointer"
                    >
                      Avançar Etapa
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-[10px] font-extrabold uppercase tracking-wider text-[#525252] mb-1">
                    Status de Gargalo / Travamento na Fábrica
                  </label>
                  <select
                    value={selectedOrder.bottleneck}
                    onChange={(e) =>
                      setOrderBottleneck(
                        selectedOrder.id,
                        e.target.value as BottleneckReason
                      )
                    }
                    className={`w-full px-2.5 py-2 text-xs font-bold rounded border ${
                      selectedOrder.bottleneck === 'nenhum'
                        ? 'bg-white border-[#D4D4D0] text-[#111111]'
                        : 'bg-red-50 border-red-300 text-[#C8102E]'
                    }`}
                  >
                    {(Object.keys(BOTTLENECK_LABELS) as BottleneckReason[]).map((b) => (
                      <option key={b} value={b}>
                        {BOTTLENECK_LABELS[b]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Financial Summary & 1-Click Payment Recording */}
              {(() => {
                const remaining = Math.max(
                  0,
                  Number((selectedOrder.totalPrice - selectedOrder.amountPaid).toFixed(2))
                );
                const margin = selectedOrder.totalPrice - selectedOrder.estimatedMaterialCost;
                const marginPct =
                  selectedOrder.totalPrice > 0
                    ? Math.round((margin / selectedOrder.totalPrice) * 100)
                    : 0;
                const noSignal = isOrderMissingSignalInProd(selectedOrder, requiredPercent);

                return (
                  <div className="bg-white border border-[#E4E4E0] rounded-md p-3.5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-[#111111] flex items-center gap-1.5">
                        <DollarSign className="w-4 h-4 text-[#C8102E]" />
                        Financeiro da O.S. & Regra de Sinal {requiredPercent}%
                      </span>
                      <span className="text-[11px] font-mono font-bold text-[#525252]">
                        Margem est.: {formatCurrency(margin)} ({marginPct}%)
                      </span>
                    </div>

                    {noSignal && (
                      <div className="p-2.5 bg-amber-50 border border-amber-300 rounded text-xs text-amber-950 flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>
                          <strong>Atenção:</strong> O.S. em produção sem sinal mínimo de{' '}
                          {requiredPercent}% registrado!
                        </span>
                      </div>
                    )}

                    <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
                      <div className="p-2.5 bg-[#F6F6F4] rounded border border-[#E4E4E0]">
                        <div className="text-[10px] font-sans font-bold uppercase text-[#525252]">
                          Total O.S.
                        </div>
                        <div className="text-sm font-extrabold text-[#111111]">
                          {formatCurrency(selectedOrder.totalPrice)}
                        </div>
                      </div>
                      <div className="p-2.5 bg-emerald-50/70 rounded border border-emerald-200">
                        <div className="text-[10px] font-sans font-bold uppercase text-emerald-800">
                          Já Recebido
                        </div>
                        <div className="text-sm font-extrabold text-emerald-800">
                          {formatCurrency(selectedOrder.amountPaid)}
                        </div>
                      </div>
                      <div
                        className={`p-2.5 rounded border ${
                          remaining > 0
                            ? 'bg-red-50/70 border-red-200 text-[#C8102E]'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        }`}
                      >
                        <div className="text-[10px] font-sans font-bold uppercase">
                          Falta Receber
                        </div>
                        <div className="text-sm font-extrabold">
                          {remaining > 0 ? formatCurrency(remaining) : 'QUITADO'}
                        </div>
                      </div>
                    </div>

                    {remaining > 0 && !showPayBox && (
                      <div className="flex flex-wrap gap-2">
                        {selectedOrder.amountPaid === 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              const half = Number(
                                ((selectedOrder.totalPrice * requiredPercent) / 100).toFixed(2)
                              );
                              setPayAmount(String(half));
                              setPayNote(`Sinal ${requiredPercent}% Entrada`);
                              setShowPayBox(true);
                            }}
                            className="flex-1 px-3 py-2 text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white rounded cursor-pointer"
                          >
                            + Receber Sinal {requiredPercent}% (
                            {formatCurrency((selectedOrder.totalPrice * requiredPercent) / 100)})
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setPayAmount(String(remaining));
                            setPayNote(
                              selectedOrder.amountPaid === 0
                                ? 'Pagamento Integral O.S.'
                                : 'Saldo na Entrega'
                            );
                            setShowPayBox(true);
                          }}
                          className="flex-1 px-3 py-2 text-xs font-bold bg-[#111111] hover:bg-neutral-800 text-white rounded cursor-pointer"
                        >
                          + Quitar Saldo Restante ({formatCurrency(remaining)})
                        </button>
                      </div>
                    )}

                    {showPayBox && remaining > 0 && (
                      <div className="p-3 bg-emerald-50 border border-emerald-300 rounded space-y-2.5">
                        <div className="text-xs font-bold text-emerald-950">
                          Confirmar Entrada no Caixa Realize
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-emerald-900 mb-0.5">
                              Valor (R$)
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              max={remaining}
                              value={payAmount}
                              onChange={(e) => setPayAmount(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs font-mono font-bold bg-white border border-emerald-300 rounded"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-emerald-900 mb-0.5">
                              Forma Pagto.
                            </label>
                            <select
                              value={payMethod}
                              onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                              className="w-full px-2.5 py-1.5 text-xs font-bold bg-white border border-emerald-300 rounded"
                            >
                              {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map(
                                (m) => (
                                  <option key={m} value={m}>
                                    {PAYMENT_METHOD_LABELS[m]}
                                  </option>
                                )
                              )}
                            </select>
                          </div>
                        </div>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setShowPayBox(false)}
                            className="px-2.5 py-1 text-xs font-semibold text-emerald-900 hover:underline cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleConfirmPayment(selectedOrder)}
                            className="px-3.5 py-1.5 text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white rounded cursor-pointer"
                          >
                            Confirmar Recebimento
                          </button>
                        </div>
                      </div>
                    )}

                    {selectedOrder.payments.length > 0 && (
                      <div className="pt-2 border-t border-[#F0F0EC] space-y-1">
                        <div className="text-[10px] font-bold uppercase text-[#525252]">
                          Histórico de Pagamentos desta O.S.
                        </div>
                        {selectedOrder.payments.map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between text-xs font-mono text-[#525252]"
                          >
                            <span>
                              {formatDateBR(p.date)} • {p.note} ({PAYMENT_METHOD_LABELS[p.method]})
                            </span>
                            <span className="font-bold text-emerald-700">
                              + {formatCurrency(p.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Direct WhatsApp Messages to Client */}
              {(() => {
                const wa = buildClientWhatsAppMessages(selectedOrder);
                return (
                  <div className="bg-white border border-[#E4E4E0] rounded-md p-3.5 space-y-2.5">
                    <div className="text-xs font-extrabold uppercase tracking-wider text-[#111111] flex items-center gap-1.5">
                      <MessageCircle className="w-4 h-4 text-emerald-600" />
                      WhatsApp Direto p/ Cliente (Mensagens Prontas Realize)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <a
                        href={wa.quoteUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-2 text-xs font-bold text-center bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 rounded transition-colors"
                      >
                        1. Cobrar Sinal {requiredPercent}% PIX
                      </a>
                      <a
                        href={wa.artUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-2 text-xs font-bold text-center bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 rounded transition-colors"
                      >
                        2. Aprovação de Arte
                      </a>
                      <a
                        href={wa.readyUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-2 text-xs font-bold text-center bg-emerald-700 hover:bg-emerald-800 text-white rounded transition-colors"
                      >
                        3. Avisar Pedido Pronto
                      </a>
                    </div>
                  </div>
                );
              })()}

              {/* POP Technical Checklist */}
              <div className="bg-white border border-[#E4E4E0] rounded-md p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#111111]">
                    Checklist Técnico de Produção (POP)
                  </span>
                  <span className="text-xs font-mono font-bold text-[#525252]">
                    {selectedOrder.checklist.filter((c) => c.done).length}/
                    {selectedOrder.checklist.length} concluídas
                  </span>
                </div>

                <div className="space-y-1.5">
                  {selectedOrder.checklist.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleChecklistItem(selectedOrder.id, item.id)}
                      className={`w-full text-left px-3 py-2 rounded border text-xs flex items-start gap-2.5 cursor-pointer transition-colors ${
                        item.done
                          ? 'bg-emerald-50/50 border-emerald-200 text-neutral-500 line-through'
                          : 'bg-[#FAFAFA] border-[#E4E4E0] text-[#111111] hover:bg-neutral-100'
                      }`}
                    >
                      {item.done ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <Square className="w-4 h-4 text-neutral-400 shrink-0 mt-0.5" />
                      )}
                      <span className="font-medium">{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Technical Specs Summary */}
              <div className="bg-white border border-[#E4E4E0] rounded-md p-3.5 space-y-2 text-xs">
                <div className="font-extrabold uppercase tracking-wider text-[#111111]">
                  Especificações de Fábrica
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="bg-[#F6F6F4] p-2 rounded">
                    <span className="text-[10px] font-bold uppercase text-[#525252] block">
                      Medidas & Quantidade
                    </span>
                    <span className="font-mono font-bold text-[#111111]">
                      {formatDimensions(selectedOrder.widthM, selectedOrder.heightM)} ×{' '}
                      {selectedOrder.quantity} un
                    </span>
                  </div>
                  <div className="bg-[#F6F6F4] p-2 rounded">
                    <span className="text-[10px] font-bold uppercase text-[#525252] block">
                      Setor / Responsável
                    </span>
                    <span className="font-bold text-[#111111]">
                      {operatorMap[selectedOrder.assignedOperatorId] || 'Equipe'} (
                      {SECTOR_LABELS[selectedOrder.sector]})
                    </span>
                  </div>
                </div>
                <div>
                  <span className="font-bold text-[#525252]">Material: </span>
                  <span className="text-[#111111]">{selectedOrder.materialSpec}</span>
                </div>
                <div>
                  <span className="font-bold text-[#525252]">Acabamento: </span>
                  <span className="text-[#111111]">{selectedOrder.finishingSpec}</span>
                </div>
                {selectedOrder.installationAddress && (
                  <div className="flex items-start gap-1.5 text-[#111111] bg-amber-50/60 border border-amber-200 p-2 rounded">
                    <MapPin className="w-3.5 h-3.5 text-[#C8102E] shrink-0 mt-0.5" />
                    <span>
                      <strong>Local de Instalação:</strong> {selectedOrder.installationAddress}
                    </span>
                  </div>
                )}
                {selectedOrder.notes && (
                  <div className="bg-[#F6F6F4] border border-[#E4E4E0] p-2 rounded text-[#111111]">
                    <strong>Obs:</strong> {selectedOrder.notes}
                  </div>
                )}
              </div>
            </div>

            {/* Drawer Footer Actions */}
            <div className="px-5 py-3.5 bg-white border-t border-[#E4E4E0] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenPrintOrder(selectedOrder)}
                  className="px-3.5 py-2 text-xs font-bold bg-[#111111] hover:bg-neutral-800 text-white rounded inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Ficha de Produção
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedOrder;
                    setSelectedOrderId(null);
                    onOpenNewOrder(target);
                  }}
                  className="px-3 py-2 text-xs font-bold bg-[#F6F6F4] hover:bg-neutral-200 text-[#111111] border border-[#D4D4D0] rounded inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Editar O.S.
                </button>
              </div>

              {confirmDeleteId === selectedOrder.id ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      deleteOrder(selectedOrder.id);
                      setSelectedOrderId(null);
                      setConfirmDeleteId(null);
                    }}
                    className="px-2.5 py-1.5 text-xs font-bold bg-[#C8102E] text-white rounded cursor-pointer"
                  >
                    Confirmar Exclusão
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="px-2 py-1.5 text-xs font-semibold text-[#525252] cursor-pointer"
                  >
                    Não
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(selectedOrder.id)}
                  className="p-2 text-neutral-400 hover:text-[#C8102E] rounded cursor-pointer"
                  title="Excluir Ordem de Serviço"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Quick Legend Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#525252] px-1">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-[#C8102E] inline-block rounded-xs" />
            Prazo Atrasado / Urgente
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-amber-500 inline-block rounded-xs" />
            Em Produção Sem Sinal {requiredPercent}%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            Clique em qualquer O.S. para Checklist POP, Baixa PIX e WhatsApp
          </span>
        </div>
        <span className="font-mono">
          Exibindo {filteredOrders.length} de {state.orders.length} O.S.
        </span>
      </div>
    </div>
  );
};
