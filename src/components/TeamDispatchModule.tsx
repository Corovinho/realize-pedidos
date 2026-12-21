import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  CheckSquare,
  ClipboardList,
  Clock,
  Copy,
  Edit3,
  Eye,
  MapPin,
  MessageSquare,
  Minus,
  Package,
  Play,
  Plus,
  Printer,
  Send,
  Square,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  BottleneckReason,
  OrderStage,
  ServiceOrder,
  StockMaterial,
  TeamOperator,
} from '../types/domain';
import { useRealize } from '../store/RealizeContext';
import {
  BOTTLENECK_LABELS,
  buildWhatsAppUrl,
  formatAreaM2,
  formatCurrency,
  formatDateBR,
  formatDimensions,
  formatShortDateBR,
  getTodayISO,
  isOrderDueToday,
  isOrderOverdue,
  PRIORITY_LABELS,
  SECTOR_LABELS,
  STAGE_LABELS,
} from '../utils/formatters';

export interface TeamDispatchModuleProps {
  onOpenPrintOrder: (order: ServiceOrder) => void;
  onOpenEditOrder: (order: ServiceOrder) => void;
}

const BOTTLENECK_OPTIONS: BottleneckReason[] = [
  'nenhum',
  'aguardando_arte_cliente',
  'aguardando_sinal_50',
  'falta_insumo',
  'aguardando_medicao_local',
  'manutencao_maquina',
];

const STOCK_CATEGORIES: StockMaterial['category'][] = [
  'ACM',
  'Acrílico',
  'MDF',
  'Lona / Vinil',
  'Elétrica / Insumo',
];

function getPriorityRank(order: ServiceOrder): number {
  if (order.priority === 'urgente') return 0;
  if (order.priority === 'alta') return 1;
  return 2;
}

function sortOperatorOrders(orders: ServiceOrder[]): ServiceOrder[] {
  return [...orders].sort((a, b) => {
    // 1. Executable orders (unblocked & not stuck waiting deposit) come first
    const aBlocked =
      a.bottleneck !== 'nenhum' || a.stage === 'aguardando_sinal' ? 1 : 0;
    const bBlocked =
      b.bottleneck !== 'nenhum' || b.stage === 'aguardando_sinal' ? 1 : 0;
    if (aBlocked !== bBlocked) return aBlocked - bBlocked;

    // 2. Overdue first
    const aOverdue = isOrderOverdue(a.dueDate, a.stage) ? 0 : 1;
    const bOverdue = isOrderOverdue(b.dueDate, b.stage) ? 0 : 1;
    if (aOverdue !== bOverdue) return aOverdue - bOverdue;

    // 3. Urgent priority
    const aUrg = a.priority === 'urgente' ? 0 : 1;
    const bUrg = b.priority === 'urgente' ? 0 : 1;
    if (aUrg !== bUrg) return aUrg - bUrg;

    // 4. Due Today
    const aToday = isOrderDueToday(a.dueDate, a.stage) ? 0 : 1;
    const bToday = isOrderDueToday(b.dueDate, b.stage) ? 0 : 1;
    if (aToday !== bToday) return aToday - bToday;

    // 5. Currently in execution / finishing so active work isn't interrupted mid-cut
    const aExec =
      a.stage === 'em_execucao' || a.stage === 'acabamento_instalacao' ? 0 : 1;
    const bExec =
      b.stage === 'em_execucao' || b.stage === 'acabamento_instalacao' ? 0 : 1;
    if (aExec !== bExec) return aExec - bExec;

    // 6. Priority rank (alta before normal)
    const pDiff = getPriorityRank(a) - getPriorityRank(b);
    if (pDiff !== 0) return pDiff;

    // 7. Earliest deadline
    const dateCmp = a.dueDate.localeCompare(b.dueDate);
    if (dateCmp !== 0) return dateCmp;

    return (a.dueTime || '23:59').localeCompare(b.dueTime || '23:59');
  });
}

function getNextStageActionLabel(stage: OrderStage): string {
  switch (stage) {
    case 'orcamento_arte':
      return 'Concluir Arte →';
    case 'aguardando_sinal':
      return 'Liberar p/ Fila →';
    case 'fila_producao':
      return 'Iniciar Execução ▶';
    case 'em_execucao':
      return 'Concluir → Acabamento';
    case 'acabamento_instalacao':
      return 'Finalizar → Pronto Balcão ✓';
    default:
      return 'Concluir Etapa →';
  }
}

export const TeamDispatchModule: React.FC<TeamDispatchModuleProps> = ({
  onOpenPrintOrder,
  onOpenEditOrder,
}) => {
  const {
    state,
    updateOrder,
    advanceOrderStage,
    toggleChecklistItem,
    setOrderBottleneck,
    adjustStock,
    saveStockItem,
  } = useRealize();

  const [selectedOperatorFilter, setSelectedOperatorFilter] = useState<string>('todos');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showBriefingModal, setShowBriefingModal] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Stock filter & form state
  const [stockFilter, setStockFilter] = useState<string>('todos');
  const [showStockForm, setShowStockForm] = useState<boolean>(false);
  const [editingStockId, setEditingStockId] = useState<string | undefined>(undefined);
  const [stockName, setStockName] = useState<string>('');
  const [stockCategory, setStockCategory] =
    useState<StockMaterial['category']>('ACM');
  const [stockUnit, setStockUnit] = useState<string>('chapas');
  const [stockQty, setStockQty] = useState<string>('5');
  const [stockMinQty, setStockMinQty] = useState<string>('2');
  const [stockUnitCost, setStockUnitCost] = useState<string>('280');

  const todayISO = getTodayISO();
  const depositPct = state.settings.requireDepositPercent || 50;

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3800);
  };

  const markCopied = (key: string, msg?: string) => {
    setCopiedKey(key);
    if (msg) triggerToast(msg);
    window.setTimeout(() => {
      setCopiedKey((curr) => (curr === key ? null : curr));
    }, 2600);
  };

  const copyToClipboard = async (text: string, key: string, toast?: string) => {
    try {
      await navigator.clipboard.writeText(text);
      markCopied(key, toast);
    } catch {
      // Fallback textarea copy
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      markCopied(key, toast);
    }
  };

  const activeOperators = useMemo(
    () => state.operators.filter((op) => op.active),
    [state.operators]
  );

  // Build per-operator prioritized lanes
  const operatorLanes = useMemo(() => {
    const validOpIds = new Set(activeOperators.map((op) => op.id));

    return activeOperators.map((operator) => {
      const rawOrders = state.orders.filter((o) => {
        if (o.stage === 'entregue' || o.stage === 'pronto_retirada') return false;
        if (o.assignedOperatorId === operator.id) return true;
        if (!validOpIds.has(o.assignedOperatorId) && o.sector === operator.sector) {
          return true;
        }
        return false;
      });

      const queue = sortOperatorOrders(rawOrders);

      const executingOrders = queue.filter(
        (o) =>
          o.bottleneck === 'nenhum' &&
          (o.stage === 'em_execucao' ||
            o.stage === 'acabamento_instalacao' ||
            (operator.sector === 'arte_preimpressao' &&
              o.stage === 'orcamento_arte'))
      );

      const readyInQueueOrders = queue.filter(
        (o) =>
          o.bottleneck === 'nenhum' &&
          (o.stage === 'fila_producao' ||
            (operator.sector !== 'arte_preimpressao' &&
              o.stage === 'orcamento_arte'))
      );

      let totalChecks = 0;
      let doneChecks = 0;
      queue.forEach((o) => {
        totalChecks += o.checklist.length;
        doneChecks += o.checklist.filter((c) => c.done).length;
      });

      const checklistPercent =
        totalChecks > 0 ? Math.round((doneChecks / totalChecks) * 100) : 100;

      const isIdle = executingOrders.length === 0;

      return {
        operator,
        queue,
        executingCount: executingOrders.length,
        queuedCount: readyInQueueOrders.length,
        totalChecks,
        doneChecks,
        checklistPercent,
        isIdle,
      };
    });
  }, [activeOperators, state.orders]);

  // Format complete morning group WhatsApp briefing
  const generalMorningBriefingText = useMemo(() => {
    const lines: string[] = [
      `*📋 PAUTA OFICIAL DO DIA — ${state.settings.companyName.toUpperCase()}*`,
      `📅 *Data:* ${formatDateBR(todayISO)} (${state.settings.city})`,
      `━━━━━━━━━━━━━━━━━━━━`,
    ];

    operatorLanes.forEach((lane) => {
      lines.push(
        `\n*👤 ${lane.operator.name.toUpperCase()}* _(${SECTOR_LABELS[lane.operator.sector]})_`
      );
      if (lane.queue.length === 0) {
        lines.push(
          `   ⚠️ _Sem O.S. ativa na fila — Apoiar setor de Acabamento / Conferir chapas e organização da bancada._`
        );
      } else {
        lane.queue.slice(0, 4).forEach((order, idx) => {
          const rankLabel =
            idx === 0 ? '▶ #1 EXECUTAR AGORA' : `⏭ #${idx + 1} NA SEQUÊNCIA`;
          const overdue = isOrderOverdue(order.dueDate, order.stage);
          const dueToday = isOrderDueToday(order.dueDate, order.stage);
          const deadlineTag = overdue
            ? `🚨 ATRASADA (${formatShortDateBR(order.dueDate)})`
            : dueToday
            ? `⏰ HOJE ${order.dueTime || '17:30'}`
            : `Prazo ${formatShortDateBR(order.dueDate)}`;
          const blockNote =
            order.bottleneck !== 'nenhum'
              ? ` [${BOTTLENECK_LABELS[order.bottleneck]}]`
              : '';

          lines.push(
            `   *${rankLabel}:* ${order.code} — ${order.title} (${order.clientName})`
          );
          lines.push(
            `      • Medida: ${formatDimensions(order.widthM, order.heightM)} (${order.quantity}x) | ${order.materialSpec}`
          );
          lines.push(`      • ${deadlineTag}${blockNote}`);
        });
        if (lane.queue.length > 4) {
          lines.push(`   _...e mais ${lane.queue.length - 4} O.S. na fila do setor._`);
        }
      }
    });

    lines.push(`\n━━━━━━━━━━━━━━━━━━━━`);
    lines.push(
      `⚡ *REGRA INEGOCIÁVEL REALIZE:* Terminou a *#1*, puxe a *#2* automaticamente seguindo o checklist técnico (POP) e envie foto da peça pronta no grupo. *Proibido ficar parado aguardando segunda ordem!*`
    );

    return lines.join('\n');
  }, [operatorLanes, state.settings.companyName, state.settings.city, todayISO]);

  // Format full daily queue for a single operator
  const buildOperatorQueueMessage = (
    operator: TeamOperator,
    queue: ServiceOrder[]
  ): string => {
    const firstName = operator.name.split(' ')[0];
    const lines: string[] = [
      `*🛠️ PAUTA INDIVIDUAL DE EXECUÇÃO — ${state.settings.companyName.toUpperCase()}*`,
      `Olá *${firstName}* (${SECTOR_LABELS[operator.sector]}), segue sua sequência obrigatória de hoje (${formatDateBR(todayISO)}):`,
      ``,
    ];

    if (queue.length === 0) {
      lines.push(
        `⚠️ Você está sem O.S. em execução neste momento. Apresente-se imediatamente para apoiar o Acabamento/Instalação ou puxar a próxima demanda liberada.`
      );
      return lines.join('\n');
    }

    queue.forEach((order, index) => {
      const rankTitle =
        index === 0
          ? `▶ #1 EXECUTAR AGORA`
          : `⏭ #${index + 1} PUXAR AUTOMATICAMENTE NA SEQUÊNCIA`;
      const overdue = isOrderOverdue(order.dueDate, order.stage);
      const dueStr = `${formatShortDateBR(order.dueDate)}${
        order.dueTime ? ` às ${order.dueTime}` : ''
      }${overdue ? ' (ATRASADA!)' : ''}`;

      lines.push(`*${rankTitle}*`);
      lines.push(`*${order.code} — ${order.title}*`);
      lines.push(`• Cliente: ${order.clientName}`);
      lines.push(
        `• Medida/Qtd: ${formatDimensions(order.widthM, order.heightM)} (${order.quantity} unid.)`
      );
      lines.push(`• Material: ${order.materialSpec}`);
      lines.push(`• Acabamento: ${order.finishingSpec}`);
      if (order.installationAddress) {
        lines.push(`• Local Instalação: ${order.installationAddress}`);
      }
      lines.push(`• Prazo Limite: *${dueStr}*`);

      if (order.checklist.length > 0) {
        lines.push(`• Checklist POP obrigatório:`);
        order.checklist.forEach((chk) => {
          lines.push(`   ${chk.done ? '✅' : '⬜'} ${chk.label}`);
        });
      }
      lines.push(``);
    });

    lines.push(
      `⚡ *REGRA:* Concluiu a #1 e conferiu todo o checklist? Envie foto da peça pronta no grupo e *inicie a #2 imediatamente sem esperar nova ordem*.`
    );

    return lines.join('\n');
  };

  // Format single O.S. execution order for WhatsApp
  const buildSingleOrderMessage = (
    operator: TeamOperator,
    order: ServiceOrder,
    rankIndex: number,
    nextOrder?: ServiceOrder
  ): string => {
    const firstName = operator.name.split(' ')[0];
    const rankTag =
      rankIndex === 0 ? '▶ EXECUTAR AGORA (#1)' : `FILA DE PRODUÇÃO (#${rankIndex + 1})`;
    const lines: string[] = [
      `*📌 ORDEM DE EXECUÇÃO ${rankTag} — ${state.settings.companyName.toUpperCase()}*`,
      `Responsável: *${firstName}* (${SECTOR_LABELS[operator.sector]})`,
      ``,
      `*${order.code} — ${order.title}*`,
      `• *Cliente:* ${order.clientName}${order.clientCompany ? ` (${order.clientCompany})` : ''}`,
      `• *Medida / Qtd:* ${formatDimensions(order.widthM, order.heightM)} — ${order.quantity} unid.`,
      `• *Material:* ${order.materialSpec}`,
      `• *Acabamento:* ${order.finishingSpec}`,
    ];

    if (order.installationAddress) {
      lines.push(`• *Endereço Instalação:* ${order.installationAddress}`);
    }
    if (order.notes) {
      lines.push(`• *Observações:* ${order.notes}`);
    }

    lines.push(
      `• *Prazo:* ${formatDateBR(order.dueDate)}${order.dueTime ? ` às ${order.dueTime}` : ''}`
    );

    if (order.checklist.length > 0) {
      lines.push(``, `*Checklist Técnico Obrigatório (POP):*`);
      order.checklist.forEach((chk) => {
        lines.push(`${chk.done ? '✅' : '⬜'} ${chk.label}`);
      });
    }

    if (nextOrder) {
      lines.push(
        ``,
        `⏭ *NA SEQUÊNCIA AUTOMÁTICA:* Assim que concluir e enviar foto desta ${order.code}, puxe imediatamente a *${nextOrder.code} (${nextOrder.title})*!`
      );
    } else {
      lines.push(
        ``,
        `📸 Ao finalizar, confira o checklist e envie foto da peça pronta no grupo da equipe.`
      );
    }

    return lines.join('\n');
  };

  const visibleLanes = useMemo(() => {
    if (selectedOperatorFilter === 'todos') return operatorLanes;
    return operatorLanes.filter((l) => l.operator.id === selectedOperatorFilter);
  }, [operatorLanes, selectedOperatorFilter]);

  // Stock filtering & form handlers
  const criticalStockCount = useMemo(
    () => state.stock.filter((s) => s.quantity <= s.minQuantity).length,
    [state.stock]
  );

  const filteredStock = useMemo(() => {
    return state.stock.filter((item) => {
      if (stockFilter === 'todos') return true;
      if (stockFilter === 'criticos') return item.quantity <= item.minQuantity;
      return item.category === stockFilter;
    });
  }, [state.stock, stockFilter]);

  const resetStockForm = () => {
    setEditingStockId(undefined);
    setStockName('');
    setStockCategory('ACM');
    setStockUnit('chapas');
    setStockQty('5');
    setStockMinQty('2');
    setStockUnitCost('280');
    setShowStockForm(false);
  };

  const openEditStockItem = (item: StockMaterial) => {
    setEditingStockId(item.id);
    setStockName(item.name);
    setStockCategory(item.category);
    setStockUnit(item.unit);
    setStockQty(String(item.quantity));
    setStockMinQty(String(item.minQuantity));
    setStockUnitCost(String(item.unitCost));
    setShowStockForm(true);
  };

  const handleSaveStockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockName.trim()) return;

    saveStockItem({
      id: editingStockId,
      name: stockName.trim(),
      category: stockCategory,
      unit: stockUnit.trim() || 'unid',
      quantity: Math.max(0, Number(stockQty) || 0),
      minQuantity: Math.max(0, Number(stockMinQty) || 0),
      unitCost: Math.max(0, Number(stockUnitCost) || 0),
    });

    triggerToast(
      editingStockId
        ? `Insumo "${stockName.trim()}" atualizado no estoque!`
        : `Novo insumo "${stockName.trim()}" cadastrado no chão de fábrica!`
    );
    resetStockForm();
  };

  return (
    <div className="space-y-6 pb-12 text-[#141416]">
      {/* TOP BAR — DESPACHO GERAL MATINAL (ANTI-OCIOSIDADE) */}
      <section className="bg-white border border-[#E4E4E0] border-l-[4px] border-l-[#D60008]">
        <div className="p-5 border-b border-[#E4E4E0] flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="bg-[#141416] text-white text-[11px] font-mono font-bold uppercase tracking-wider px-2 py-0.5">
                COMANDO ANTI-OCIOSIDADE • 5 SETORES
              </span>
              <span className="text-xs font-mono text-[#646460]">
                Pauta de Execução • {formatDateBR(todayISO)}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#141416] mt-1">
              Pauta da Equipe & Chão de Fábrica
            </h1>
            <p className="text-xs sm:text-sm text-[#5A5A56]">
              Sequência #1, #2 e #3 pronta para enviar no WhatsApp de cada funcionário: terminou uma O.S., puxa a próxima automaticamente com checklist POP.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowBriefingModal(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider bg-[#F7F7F5] text-[#141416] border border-[#D0D0CA] hover:bg-[#EAEAE5] transition-colors cursor-pointer"
            >
              <Eye className="w-4 h-4" />
              Ver Pauta Matinal
            </button>

            <button
              type="button"
              onClick={() => {
                copyToClipboard(
                  generalMorningBriefingText,
                  'general-briefing',
                  'Pauta Geral do Grupo copiada! Cole no grupo de WhatsApp da equipe Realize.'
                );
                setShowBriefingModal(true);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                copiedKey === 'general-briefing'
                  ? 'bg-[#15803D] text-white'
                  : 'bg-[#D60008] text-white hover:bg-[#B50007]'
              }`}
            >
              {copiedKey === 'general-briefing' ? (
                <>
                  <Check className="w-4 h-4" />
                  Copiado! Abrir Pauta
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  Copiar Pauta Geral do Grupo da Equipe
                </>
              )}
            </button>
          </div>
        </div>

        {/* Live Operator Status Strip */}
        <div className="p-4 bg-[#F9F9F7]">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#646460]">
              Status Agora por Funcionário (Clique para filtrar setor ou exibir todos)
            </span>
            {selectedOperatorFilter !== 'todos' && (
              <button
                type="button"
                onClick={() => setSelectedOperatorFilter('todos')}
                className="text-xs font-mono font-bold text-[#D60008] hover:underline cursor-pointer"
              >
                Mostrar Todos os 5 Setores
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {operatorLanes.map((lane) => {
              const isSelected = selectedOperatorFilter === lane.operator.id;
              return (
                <button
                  key={lane.operator.id}
                  type="button"
                  onClick={() =>
                    setSelectedOperatorFilter((curr) =>
                      curr === lane.operator.id ? 'todos' : lane.operator.id
                    )
                  }
                  className={`text-left p-3 border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#141416] text-white border-[#141416]'
                      : lane.isIdle
                      ? 'bg-[#FFF5F5] border-[#FCA5A5] hover:border-[#D60008]'
                      : 'bg-white border-[#E4E4E0] hover:border-[#141416]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-extrabold truncate">
                      {lane.operator.name}
                    </span>
                    <span
                      className={`text-[10px] font-mono font-bold px-1.5 py-0.5 ${
                        isSelected
                          ? 'bg-[#2A2A2E] text-white'
                          : 'bg-[#F4F4F1] text-[#5A5A56]'
                      }`}
                    >
                      {lane.checklistPercent}% POP
                    </span>
                  </div>

                  <div
                    className={`text-[11px] truncate mt-0.5 ${
                      isSelected ? 'text-[#C8C8C2]' : 'text-[#646460]'
                    }`}
                  >
                    {SECTOR_LABELS[lane.operator.sector]}
                  </div>

                  <div className="mt-2 pt-2 border-t border-current/10">
                    {lane.isIdle ? (
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-mono font-extrabold ${
                          isSelected ? 'text-[#FCA5A5]' : 'text-[#D60008]'
                        }`}
                      >
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        OCIOSO — Puxe a próxima O.S.!
                      </span>
                    ) : (
                      <div className="flex items-center justify-between text-[11px] font-mono font-bold">
                        <span
                          className={
                            isSelected ? 'text-[#4ADE80]' : 'text-[#15803D]'
                          }
                        >
                          ▶ {lane.executingCount} Executando
                        </span>
                        <span
                          className={
                            isSelected ? 'text-[#E4E4E0]' : 'text-[#5A5A56]'
                          }
                        >
                          +{lane.queuedCount} Fila
                        </span>
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="bg-[#141416] text-white border-l-[4px] border-l-[#D60008] px-4 py-3 flex items-center justify-between text-xs sm:text-sm font-medium">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0" />
            <span>{toastMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-xs font-mono uppercase text-[#A0A09C] hover:text-white ml-4 cursor-pointer"
          >
            OK
          </button>
        </div>
      )}

      {/* PER-OPERATOR EXECUTION LANES */}
      <div className="grid grid-cols-1 2xl:grid-cols-2 gap-5">
        {visibleLanes.map((lane) => {
          const firstName = lane.operator.name.split(' ')[0];
          const opCopyKey = `op-full-${lane.operator.id}`;

          return (
            <section
              key={lane.operator.id}
              className="bg-white border border-[#E4E4E0] flex flex-col"
            >
              {/* Operator Lane Header */}
              <div
                className={`p-4 border-b border-[#E4E4E0] border-t-[3px] ${
                  lane.isIdle
                    ? 'border-t-[#D60008] bg-[#FFF9F9]'
                    : 'border-t-[#141416] bg-white'
                } flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3`}
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Users className="w-4 h-4 text-[#141416]" />
                    <h2 className="text-base font-extrabold text-[#141416]">
                      {lane.operator.name}
                    </h2>
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 bg-[#141416] text-white">
                      {SECTOR_LABELS[lane.operator.sector]}
                    </span>
                    {lane.isIdle ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono font-extrabold bg-[#D60008] text-white">
                        <AlertTriangle className="w-3 h-3" />
                        ⚠️ OCIOSO — PUXE A PRÓXIMA O.S.!
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 text-[11px] font-mono font-bold bg-[#DCFCE7] text-[#166534]">
                        ▶ ATIVO ({lane.executingCount} exec / {lane.queuedCount} fila)
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[#646460] font-mono mt-1">
                    {lane.operator.role} • Checklist do dia: {lane.doneChecks}/
                    {lane.totalChecks} itens ({lane.checklistPercent}%)
                  </div>
                </div>

                {/* Operator Full Queue Dispatch Actions */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const msg = buildOperatorQueueMessage(
                        lane.operator,
                        lane.queue
                      );
                      copyToClipboard(
                        msg,
                        opCopyKey,
                        `Pauta completa de ${firstName} copiada!`
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold bg-[#F7F7F5] text-[#141416] border border-[#D0D0CA] hover:bg-[#EAEAE5] transition-colors cursor-pointer"
                    title={`Copiar pauta completa de ${lane.operator.name}`}
                  >
                    {copiedKey === opCopyKey ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#15803D]" />
                        Copiado!
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copiar Fila
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const msg = buildOperatorQueueMessage(
                        lane.operator,
                        lane.queue
                      );
                      window.open(
                        buildWhatsAppUrl(lane.operator.phone, msg),
                        '_blank',
                        'noopener,noreferrer'
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#141416] text-white hover:bg-[#2B2B30] transition-colors cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5 text-[#22C55E]" />
                    Pauta WhatsApp de {firstName}
                  </button>
                </div>
              </div>

              {/* Operator Queue Body */}
              <div className="p-4 space-y-4 flex-1 bg-[#F7F7F5]">
                {lane.queue.length === 0 && (
                  <div className="bg-white border border-dashed border-[#D0D0CA] p-6 text-center">
                    <AlertTriangle className="w-7 h-7 text-[#D60008] mx-auto mb-2" />
                    <p className="text-sm font-bold text-[#141416]">
                      {firstName} está sem nenhuma O.S. na fila deste setor!
                    </p>
                    <p className="text-xs text-[#646460] mt-1">
                      Redistribua uma O.S. de outro funcionário sobrecarregado usando o seletor &ldquo;Redistribuir Operador&rdquo; ao lado.
                    </p>
                  </div>
                )}

                {lane.queue.map((order, idx) => {
                  const isFirst = idx === 0;
                  const nextOrder = lane.queue[idx + 1];
                  const overdue = isOrderOverdue(order.dueDate, order.stage);
                  const dueToday = isOrderDueToday(order.dueDate, order.stage);
                  const isBlocked = order.bottleneck !== 'nenhum';
                  const isAwaitingDeposit = order.stage === 'aguardando_sinal';
                  const depositMissing =
                    order.totalPrice > 0 &&
                    order.amountPaid <
                      order.totalPrice * (depositPct / 100) * 0.95;

                  const doneChk = order.checklist.filter((c) => c.done).length;
                  const totalChk = order.checklist.length;
                  const chkPct =
                    totalChk > 0 ? Math.round((doneChk / totalChk) * 100) : 100;
                  const areaM2 = formatAreaM2(
                    order.widthM,
                    order.heightM,
                    order.quantity
                  );
                  const singleCopyKey = `os-copy-${order.id}`;

                  return (
                    <article
                      key={order.id}
                      className={`bg-white border ${
                        isFirst && !isBlocked && !isAwaitingDeposit
                          ? 'border-[#141416] shadow-xs'
                          : isBlocked
                          ? 'border-[#FCA5A5]'
                          : 'border-[#E4E4E0]'
                      }`}
                    >
                      {/* Sequence Rank Header Banner */}
                      <div
                        className={`px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono font-extrabold ${
                          isBlocked
                            ? 'bg-[#D60008] text-white'
                            : isAwaitingDeposit
                            ? 'bg-[#FEF3C7] text-[#92400E] border-b border-[#FDE68A]'
                            : isFirst
                            ? 'bg-[#141416] text-white'
                            : 'bg-[#ECECE8] text-[#141416] border-b border-[#E0E0DA]'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {isBlocked ? (
                            <span className="inline-flex items-center gap-1">
                              <AlertOctagon className="w-3.5 h-3.5" />
                              #{idx + 1} • {BOTTLENECK_LABELS[order.bottleneck].toUpperCase()}
                            </span>
                          ) : isAwaitingDeposit ? (
                            <span>
                              #{idx + 1} • AGUARDANDO SINAL {depositPct}% P/ CORTAR
                            </span>
                          ) : isFirst ? (
                            <span className="inline-flex items-center gap-1.5">
                              <Play className="w-3.5 h-3.5 fill-current text-[#D60008]" />
                              ▶ EXECUTAR AGORA (#1)
                            </span>
                          ) : (
                            <span>
                              PRÓXIMA DA FILA (#{idx + 1}) — PUXAR AUTOMATICAMENTE APÓS A #{idx}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          {order.priority === 'urgente' && (
                            <span className="px-1.5 py-0.5 text-[10px] bg-[#D60008] text-white border border-white/20">
                              {PRIORITY_LABELS[order.priority]}
                            </span>
                          )}
                          {order.priority === 'alta' && (
                            <span className="px-1.5 py-0.5 text-[10px] bg-[#F59E0B] text-[#141416]">
                              PRIORIDADE ALTA
                            </span>
                          )}
                          <span
                            className={`px-1.5 py-0.5 text-[10px] ${
                              overdue
                                ? 'bg-[#7F1D1D] text-white'
                                : dueToday
                                ? 'bg-[#FEF3C7] text-[#92400E]'
                                : 'bg-black/15 text-current'
                            }`}
                          >
                            {overdue
                              ? `ATRASADA (${formatShortDateBR(order.dueDate)})`
                              : dueToday
                              ? `HOJE • ${order.dueTime || '17:30'}`
                              : `PRAZO ${formatShortDateBR(order.dueDate)}`}
                          </span>
                        </div>
                      </div>

                      {/* Card Content */}
                      <div className="p-3.5 space-y-3">
                        {/* Title & Client Row */}
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-extrabold text-sm text-[#D60008]">
                                {order.code}
                              </span>
                              <span className="text-[11px] font-mono px-1.5 py-0.5 bg-[#F4F4F1] border border-[#E4E4E0] text-[#4A4A46]">
                                {STAGE_LABELS[order.stage]}
                              </span>
                              {depositMissing && (
                                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]">
                                  Sinal &lt; {depositPct}%
                                </span>
                              )}
                            </div>
                            <h3 className="text-sm sm:text-base font-extrabold text-[#141416] mt-0.5">
                              {order.title}
                            </h3>
                            <p className="text-xs text-[#5A5A56]">
                              Cliente: <strong className="text-[#141416]">{order.clientName}</strong>
                              {order.clientCompany ? ` • ${order.clientCompany}` : ''}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onOpenPrintOrder(order)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold bg-[#F7F7F5] text-[#141416] border border-[#D0D0CA] hover:bg-[#EAEAE5] cursor-pointer"
                              title="Imprimir Ficha de Produção Chão de Fábrica"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              Ficha
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenEditOrder(order)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold bg-[#F7F7F5] text-[#141416] border border-[#D0D0CA] hover:bg-[#EAEAE5] cursor-pointer"
                              title="Editar Ordem de Serviço"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Editar
                            </button>
                          </div>
                        </div>

                        {/* Technical Specs Box */}
                        <div className="bg-[#F9F9F7] border border-[#E6E6E2] p-2.5 text-xs space-y-1 font-mono">
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                            <span>
                              <strong className="text-[#141416]">MEDIDA:</strong>{' '}
                              {formatDimensions(order.widthM, order.heightM)} ({order.quantity}{' '}
                              unid.{areaM2 > 0 ? ` • ${areaM2} m²` : ''})
                            </span>
                            <span>
                              <strong className="text-[#141416]">ENTREGA:</strong>{' '}
                              {formatDateBR(order.dueDate)}
                              {order.dueTime ? ` às ${order.dueTime}` : ''}
                            </span>
                          </div>
                          <div>
                            <strong className="text-[#141416]">MATERIAL:</strong>{' '}
                            <span className="text-[#3A3A36]">{order.materialSpec}</span>
                          </div>
                          <div>
                            <strong className="text-[#141416]">ACABAMENTO:</strong>{' '}
                            <span className="text-[#3A3A36]">{order.finishingSpec}</span>
                          </div>
                          {order.installationAddress && (
                            <div className="flex items-start gap-1 text-[#D60008] font-bold pt-0.5">
                              <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                              <span>Instalação: {order.installationAddress}</span>
                            </div>
                          )}
                          {order.notes && (
                            <div className="text-[#5A5A56] pt-0.5">
                              <strong className="text-[#141416]">OBS:</strong> {order.notes}
                            </div>
                          )}
                        </div>

                        {/* Interactive POP Checklist */}
                        {order.checklist.length > 0 && (
                          <div className="border border-[#E4E4E0] p-2.5 bg-white">
                            <div className="flex items-center justify-between mb-1.5">
                              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-extrabold uppercase text-[#141416]">
                                <ClipboardList className="w-3.5 h-3.5 text-[#D60008]" />
                                Checklist Técnico Obrigatório (POP)
                              </span>
                              <span className="text-[11px] font-mono font-bold text-[#4A4A46]">
                                {doneChk}/{totalChk} ({chkPct}%)
                              </span>
                            </div>

                            {/* Progress Bar */}
                            <div className="w-full h-1.5 bg-[#ECECE8] mb-2">
                              <div
                                className={`h-1.5 transition-all ${
                                  chkPct === 100 ? 'bg-[#15803D]' : 'bg-[#141416]'
                                }`}
                                style={{ width: `${chkPct}%` }}
                              />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                              {order.checklist.map((item) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => toggleChecklistItem(order.id, item.id)}
                                  className={`text-left flex items-start gap-2 px-2 py-1.5 text-xs border transition-colors cursor-pointer ${
                                    item.done
                                      ? 'bg-[#F4FBF6] border-[#BBF7D0] text-[#166534] line-through'
                                      : 'bg-[#FAFAFA] border-[#E6E6E2] text-[#141416] hover:bg-[#F0F0EC]'
                                  }`}
                                >
                                  {item.done ? (
                                    <CheckSquare className="w-3.5 h-3.5 text-[#15803D] shrink-0 mt-0.5" />
                                  ) : (
                                    <Square className="w-3.5 h-3.5 text-[#7A7A75] shrink-0 mt-0.5" />
                                  )}
                                  <span className="leading-tight">{item.label}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Bottleneck & Reassign Operator Dropdowns */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                          <div>
                            <label className="block text-[10px] font-mono font-bold uppercase text-[#646460] mb-1">
                              Status de Fluxo / Gargalo
                            </label>
                            <select
                              value={order.bottleneck}
                              onChange={(e) => {
                                const nextReason = e.target.value as BottleneckReason;
                                setOrderBottleneck(order.id, nextReason);
                                triggerToast(
                                  nextReason === 'nenhum'
                                    ? `${order.code} liberada em fluxo normal!`
                                    : `${order.code} marcada como "${BOTTLENECK_LABELS[nextReason]}".`
                                );
                              }}
                              className={`w-full text-xs font-mono font-bold px-2.5 py-1.5 border focus:outline-none ${
                                isBlocked
                                  ? 'bg-[#FEF2F2] border-[#D60008] text-[#D60008]'
                                  : 'bg-[#F7F7F5] border-[#D0D0CA] text-[#141416]'
                              }`}
                            >
                              {BOTTLENECK_OPTIONS.map((reason) => (
                                <option key={reason} value={reason}>
                                  {BOTTLENECK_LABELS[reason]}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[10px] font-mono font-bold uppercase text-[#646460] mb-1">
                              Redistribuir p/ Outro Funcionário
                            </label>
                            <select
                              value={lane.operator.id}
                              onChange={(e) => {
                                const newOpId = e.target.value;
                                const targetOp = activeOperators.find(
                                  (op) => op.id === newOpId
                                );
                                if (!targetOp) return;
                                updateOrder(order.id, {
                                  assignedOperatorId: targetOp.id,
                                });
                                triggerToast(
                                  `${order.code} redistribuída para ${targetOp.name} (${SECTOR_LABELS[targetOp.sector]})!`
                                );
                              }}
                              className="w-full text-xs font-mono font-bold px-2.5 py-1.5 bg-[#F7F7F5] border border-[#D0D0CA] text-[#141416] focus:outline-none"
                            >
                              {activeOperators.map((op) => (
                                <option key={op.id} value={op.id}>
                                  {op.name} ({SECTOR_LABELS[op.sector]})
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {/* Execution Dispatch & Stage Advance Bar */}
                        <div className="pt-2 border-t border-[#EFEFEA] flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                const msg = buildSingleOrderMessage(
                                  lane.operator,
                                  order,
                                  idx,
                                  nextOrder
                                );
                                window.open(
                                  buildWhatsAppUrl(lane.operator.phone, msg),
                                  '_blank',
                                  'noopener,noreferrer'
                                );
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#141416] text-white hover:bg-[#2A2A2E] transition-colors cursor-pointer"
                            >
                              <MessageSquare className="w-3.5 h-3.5 text-[#22C55E]" />
                              Enviar Ordem p/ WhatsApp de {firstName}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                const msg = buildSingleOrderMessage(
                                  lane.operator,
                                  order,
                                  idx,
                                  nextOrder
                                );
                                copyToClipboard(
                                  msg,
                                  singleCopyKey,
                                  `Ordem ${order.code} copiada para enviar a ${firstName}!`
                                );
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold bg-[#F7F7F5] text-[#141416] border border-[#D0D0CA] hover:bg-[#EAEAE5] transition-colors cursor-pointer"
                              title="Copiar ordem desta O.S. com checklist"
                            >
                              {copiedKey === singleCopyKey ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-[#15803D]" />
                                  Copiada!
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  Copiar
                                </>
                              )}
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              advanceOrderStage(order.id);
                              triggerToast(
                                `${order.code} avançou de etapa! ${
                                  nextOrder
                                    ? `Próxima automática de ${firstName}: ${nextOrder.code}.`
                                    : ''
                                }`
                              );
                            }}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                              order.stage === 'fila_producao'
                                ? 'bg-[#D60008] text-white hover:bg-[#B50007]'
                                : 'bg-[#15803D] text-white hover:bg-[#166534]'
                            }`}
                          >
                            <span>{getNextStageActionLabel(order.stage)}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* BOTTOM PANEL — CONTROLE RÁPIDO DE CHAPAS & BOBINAS (ESTOQUE DE CHÃO DE FÁBRICA) */}
      <section className="bg-white border border-[#E4E4E0] border-t-[3px] border-t-[#141416]">
        <div className="p-5 border-b border-[#E4E4E0] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Package className="w-4 h-4 text-[#D60008]" />
              <h2 className="text-base font-extrabold uppercase tracking-wide text-[#141416]">
                Controle Rápido de Chapas & Bobinas — Estoque de Chão de Fábrica
              </h2>
              {criticalStockCount > 0 && (
                <span className="px-2 py-0.5 text-[11px] font-mono font-extrabold bg-[#D60008] text-white">
                  {criticalStockCount} ABAIXO DO MÍNIMO
                </span>
              )}
            </div>
            <p className="text-xs text-[#646460] mt-0.5">
              Dê baixa de chapas de ACM, Acrílico, MDF, Bobinas Lona/Vinil e Fontes LED em 1 toque para nenhuma máquina parar por falta surpresa de material.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (showStockForm && !editingStockId) {
                  setShowStockForm(false);
                } else {
                  resetStockForm();
                  setShowStockForm(true);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold uppercase tracking-wider bg-[#141416] text-white hover:bg-[#2A2A2E] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#D60008]" />
              Novo Insumo
            </button>
          </div>
        </div>

        {/* Add / Edit Stock Inline Form */}
        {showStockForm && (
          <form
            onSubmit={handleSaveStockSubmit}
            className="p-4 bg-[#F7F7F5] border-b border-[#E4E4E0] space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-extrabold uppercase text-[#141416] flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5 text-[#D60008]" />
                {editingStockId
                  ? 'Editar Insumo do Estoque'
                  : 'Cadastrar Nova Chapa / Bobina / Insumo'}
              </span>
              <button
                type="button"
                onClick={resetStockForm}
                className="text-xs font-mono text-[#646460] hover:text-[#141416] inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Cancelar
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <div className="lg:col-span-2">
                <label className="block text-[10px] font-mono font-bold uppercase text-[#5A5A56] mb-1">
                  Nome do Material *
                </label>
                <input
                  type="text"
                  required
                  value={stockName}
                  onChange={(e) => setStockName(e.target.value)}
                  placeholder="Ex: Chapa ACM Vermelho 3mm (5,00x1,22m)"
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#D0D0CA] focus:outline-none focus:border-[#141416]"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono font-bold uppercase text-[#5A5A56] mb-1">
                  Categoria
                </label>
                <select
                  value={stockCategory}
                  onChange={(e) =>
                    setStockCategory(e.target.value as StockMaterial['category'])
                  }
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#D0D0CA] focus:outline-none focus:border-[#141416]"
                >
                  {STOCK_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-mono font-bold uppercase text-[#5A5A56] mb-1">
                  Unidade
                </label>
                <input
                  type="text"
                  required
                  value={stockUnit}
                  onChange={(e) => setStockUnit(e.target.value)}
                  placeholder="chapas / bobinas / unid"
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#D0D0CA] focus:outline-none focus:border-[#141416]"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono font-bold uppercase text-[#5A5A56] mb-1">
                  Saldo / Mínimo
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    required
                    value={stockQty}
                    onChange={(e) => setStockQty(e.target.value)}
                    title="Quantidade atual"
                    placeholder="Qtd"
                    className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-[#D0D0CA] focus:outline-none focus:border-[#141416]"
                  />
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    required
                    value={stockMinQty}
                    onChange={(e) => setStockMinQty(e.target.value)}
                    title="Estoque mínimo de alerta"
                    placeholder="Mín"
                    className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-[#D0D0CA] focus:outline-none focus:border-[#141416]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-mono font-bold uppercase text-[#5A5A56] mb-1">
                  Custo Unit. (R$)
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={stockUnitCost}
                    onChange={(e) => setStockUnitCost(e.target.value)}
                    className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-[#D0D0CA] focus:outline-none focus:border-[#141416]"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 text-xs font-bold bg-[#D60008] text-white hover:bg-[#B50007] shrink-0 cursor-pointer"
                  >
                    Salvar
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}

        {/* Stock Category Filters */}
        <div className="px-5 pt-4 flex flex-wrap items-center gap-1.5">
          {[
            { id: 'todos', label: `Todos (${state.stock.length})` },
            { id: 'criticos', label: `Críticos (${criticalStockCount})` },
            ...STOCK_CATEGORIES.map((c) => ({ id: c, label: c })),
          ].map((pill) => {
            const active = stockFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStockFilter(pill.id)}
                className={`px-2.5 py-1 text-xs font-mono font-bold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#141416] text-white border-[#141416]'
                    : 'bg-[#F7F7F5] text-[#4A4A46] border-[#E4E4E0] hover:bg-[#ECECE8]'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        {/* Stock Cards Grid */}
        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {filteredStock.length === 0 && (
            <div className="col-span-full bg-[#F7F7F5] border border-[#E4E4E0] p-6 text-center text-xs text-[#646460]">
              Nenhum insumo encontrado neste filtro.
            </div>
          )}

          {filteredStock.map((item) => {
            const isCritical = item.quantity <= item.minQuantity;
            return (
              <div
                key={item.id}
                className={`border p-3.5 flex flex-col justify-between gap-3 ${
                  isCritical
                    ? 'border-[#FCA5A5] border-l-[4px] border-l-[#D60008] bg-[#FFF8F8]'
                    : 'border-[#E4E4E0] bg-[#FAFAFA]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono font-bold uppercase px-1.5 py-0.5 bg-[#EFEFEA] text-[#4A4A46]">
                      {item.category}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {isCritical && (
                        <span className="text-[10px] font-mono font-extrabold uppercase px-1.5 py-0.5 bg-[#D60008] text-white">
                          CRÍTICO • REPOR
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditStockItem(item)}
                        className="text-[#7A7A75] hover:text-[#141416] p-0.5 cursor-pointer"
                        title="Editar insumo"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <h3 className="text-xs sm:text-sm font-extrabold text-[#141416] mt-2 leading-snug">
                    {item.name}
                  </h3>
                  <div className="text-[11px] font-mono text-[#646460] mt-0.5">
                    Custo ref.: {formatCurrency(item.unitCost)} / {item.unit}
                  </div>
                </div>

                <div className="pt-2.5 border-t border-[#E6E6E2] flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-baseline gap-1">
                      <span
                        className={`text-2xl font-extrabold font-mono tabular-nums ${
                          isCritical ? 'text-[#D60008]' : 'text-[#141416]'
                        }`}
                      >
                        {item.quantity}
                      </span>
                      <span className="text-xs font-mono text-[#5A5A56]">
                        {item.unit}
                      </span>
                    </div>
                    <div className="text-[10px] font-mono text-[#7A7A75]">
                      Mínimo: {item.minQuantity} {item.unit}
                    </div>
                  </div>

                  {/* Tactile -1 / +1 Buttons */}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => adjustStock(item.id, -1)}
                      disabled={item.quantity <= 0}
                      className="w-9 h-9 inline-flex items-center justify-center bg-white border border-[#D0D0CA] text-[#141416] font-mono font-extrabold text-sm hover:bg-[#FEE2E2] hover:border-[#D60008] disabled:opacity-40 transition-colors cursor-pointer"
                      title={`Baixar -1 ${item.unit}`}
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustStock(item.id, 1)}
                      className="w-9 h-9 inline-flex items-center justify-center bg-[#141416] text-white font-mono font-extrabold text-sm hover:bg-[#D60008] transition-colors cursor-pointer"
                      title={`Adicionar +1 ${item.unit}`}
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* PREVIEW MODAL — PAUTA GERAL MATINAL DO GRUPO DA EQUIPE */}
      {showBriefingModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white border-2 border-[#141416] w-full max-w-2xl max-h-[90vh] flex flex-col">
            <div className="px-5 py-4 bg-[#141416] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#D60008]" />
                <h3 className="text-sm font-mono font-extrabold uppercase tracking-wider">
                  Pauta Matinal Pronta — Grupo WhatsApp da Equipe
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowBriefingModal(false)}
                className="text-[#C8C8C2] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1 space-y-3">
              <p className="text-xs text-[#5A5A56]">
                Abaixo está o resumo diário automático com as prioridades <strong>#1, #2 e #3</strong> de todos os setores e a regra anti-ociosidade da <strong>{state.settings.companyName}</strong>:
              </p>
              <pre className="bg-[#F7F7F5] border border-[#D0D0CA] p-4 text-xs font-mono whitespace-pre-wrap text-[#141416] leading-relaxed">
                {generalMorningBriefingText}
              </pre>
            </div>

            <div className="px-5 py-3.5 border-t border-[#E4E4E0] bg-[#FAFAFA] flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowBriefingModal(false)}
                className="px-3.5 py-2 text-xs font-bold bg-white border border-[#D0D0CA] text-[#141416] hover:bg-[#EFEFEA] cursor-pointer"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={() =>
                  window.open(
                    buildWhatsAppUrl('', generalMorningBriefingText),
                    '_blank',
                    'noopener,noreferrer'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-[#141416] text-white hover:bg-[#2A2A2E] cursor-pointer"
              >
                <Send className="w-3.5 h-3.5 text-[#22C55E]" />
                Abrir no WhatsApp Web
              </button>
              <button
                type="button"
                onClick={() =>
                  copyToClipboard(
                    generalMorningBriefingText,
                    'general-briefing',
                    'Pauta Geral copiada para a área de transferência!'
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#D60008] text-white hover:bg-[#B50007] cursor-pointer"
              >
                {copiedKey === 'general-briefing' ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Copiado!
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copiar Texto da Pauta
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TeamDispatchModule;
