import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ClipboardList,
  LayoutDashboard,
  Lock,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { ActiveView } from '../types/domain';
import { formatDateBR, getTodayISO } from '../utils/formatters';
import { RealizeHeaderLockup } from './BrandAssets';

export interface LayoutShellProps {
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  onOpenNewOrder: () => void;
  onOpenSettings: () => void;
  onLockSession: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  urgentAlertsCount: number;
  pendingReceivablesCount: number;
  isDemoData: boolean;
  onClearDemoData: () => void;
  children: React.ReactNode;
}

interface NavItemConfig {
  id: ActiveView;
  label: string;
  shortLabel: string;
  sublabel: string;
  headerSubtitle: string;
  Icon: React.FC<{ className?: string }>;
  badgeCount?: number;
  badgeTone?: 'crimson' | 'amber';
}

const WEEKDAY_SHORT_PT = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];

function getTodayHeaderLabel(): string {
  const iso = getTodayISO();
  const weekday = WEEKDAY_SHORT_PT[new Date().getDay()] || '';
  return `${weekday} • ${formatDateBR(iso)}`;
}

export const LayoutShell: React.FC<LayoutShellProps> = ({
  activeView,
  onSelectView,
  onOpenNewOrder,
  onOpenSettings,
  onLockSession,
  searchQuery,
  onSearchChange,
  urgentAlertsCount,
  pendingReceivablesCount,
  isDemoData,
  onClearDemoData,
  children,
}) => {
  const [confirmingClearDemo, setConfirmingClearDemo] = useState<boolean>(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Reset confirmation state if demo mode turns off
  useEffect(() => {
    if (!isDemoData) {
      setConfirmingClearDemo(false);
    }
  }, [isDemoData]);

  // Tactile shop-floor keyboard shortcuts: 'N' opens New O.S., '/' focuses quick search
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"]')) {
        return;
      }

      if (event.key === 'n' || event.key === 'N') {
        event.preventDefault();
        onOpenNewOrder();
      } else if (event.key === '/') {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onOpenNewOrder]);

  const navItems: NavItemConfig[] = [
    {
      id: 'comando',
      label: 'Comando do Dono',
      shortLabel: 'Comando',
      sublabel: 'Alertas, gargalos & prazos',
      headerSubtitle: 'Visão executiva imediata de entregas críticas, sinais pendentes e produção',
      Icon: LayoutDashboard,
      badgeCount: urgentAlertsCount,
      badgeTone: 'crimson',
    },
    {
      id: 'ordens',
      label: 'Ordens de Serviço',
      shortLabel: 'Ordens',
      sublabel: 'Fila completa & fichas A4',
      headerSubtitle: 'Controle técnico de medidas, ACM, CNC, impressão, checklists e status',
      Icon: ClipboardList,
    },
    {
      id: 'equipe',
      label: 'Pauta da Equipe',
      shortLabel: 'Equipe',
      sublabel: 'Anti-ociosidade / Chão de fábrica',
      headerSubtitle: 'Alocação ativa por operador e setor — zero máquina ou equipe parada',
      Icon: Users,
    },
    {
      id: 'financeiro',
      label: 'Financeiro & Caixa',
      shortLabel: 'Caixa',
      sublabel: 'Sinais 50%, PIX & insumos',
      headerSubtitle: 'Fluxo de caixa real, saldos a receber na entrega, despesas e estoque mínimo',
      Icon: Wallet,
      badgeCount: pendingReceivablesCount,
      badgeTone: 'amber',
    },
  ];

  const currentNav = navItems.find((item) => item.id === activeView) || navItems[0];
  const todayLabel = getTodayHeaderLabel();

  return (
    <div className="min-h-screen bg-[#F5F5F3] text-[#18181B]">
      {/* DESKTOP FIXED LEFT MATTE-CHARCOAL ACM SIDEBAR */}
      <aside className="no-print hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col bg-[#141416] acm-fascia text-white border-r border-[#27272A] dark-scroll">
        {/* Top Crimson Structural Accent Line */}
        <div className="h-[3px] w-full bg-[#D60008] shrink-0" />

        {/* Brand Lockup Header */}
        <div className="px-5 pt-5 pb-4 border-b border-[#242428]">
          <RealizeHeaderLockup theme="dark" compact={false} />
        </div>

        {/* Primary Action: + NOVA O.S. */}
        <div className="px-4 pt-4 pb-3">
          <button
            type="button"
            onClick={onOpenNewOrder}
            className="w-full h-11 px-3.5 bg-[#D60008] hover:bg-[#B80007] active:bg-[#8A0005] text-white flex items-center justify-between transition-colors cursor-pointer group"
          >
            <span className="inline-flex items-center gap-2 font-display text-xs font-extrabold uppercase tracking-wider">
              <Plus className="w-4 h-4 stroke-[2.6]" />
              + NOVA O.S.
            </span>
            <kbd
              title="Atalho de teclado: N"
              className="px-1.5 py-0.5 bg-[#8A0005] border border-white/25 font-mono text-[10px] font-bold text-white tabular-nums"
            >
              N
            </kbd>
          </button>
        </div>

        {/* Main 4 Operational Views */}
        <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto" aria-label="Navegação principal">
          <div className="px-2 pb-1.5 text-[10px] font-mono font-semibold uppercase tracking-[0.18em] text-[#71717A]">
            OPERAÇÃO & GESTÃO
          </div>

          {navItems.map((item) => {
            const isActive = activeView === item.id;
            const { Icon } = item;
            const showBadge = typeof item.badgeCount === 'number' && item.badgeCount > 0;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`w-full text-left flex items-start justify-between gap-2 px-3 py-2.5 border-l-[3px] transition-colors cursor-pointer ${
                  isActive
                    ? 'border-l-[#D60008] bg-[#1F1F24] text-white'
                    : 'border-l-transparent text-[#A1A1AA] hover:bg-[#1A1A1E] hover:text-white'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      isActive ? 'text-[#D60008]' : 'text-[#71717A]'
                    }`}
                  />
                  <div className="min-w-0">
                    <div
                      className={`font-display text-[13px] leading-tight truncate ${
                        isActive ? 'font-bold text-white' : 'font-semibold'
                      }`}
                    >
                      {item.label}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#71717A] leading-tight truncate">
                      {item.sublabel}
                    </div>
                  </div>
                </div>

                {showBadge && (
                  <span
                    className={`shrink-0 px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums leading-none ${
                      item.badgeTone === 'crimson'
                        ? 'bg-[#D60008] text-white'
                        : 'bg-[#F59E0B] text-[#141416]'
                    }`}
                  >
                    {item.badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Sidebar Controls & Company Footer */}
        <div className="mt-auto border-t border-[#242428] bg-[#111113]">
          <div className="p-2.5 space-y-1">
            <button
              type="button"
              onClick={onOpenSettings}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#D4D4D8] hover:bg-[#1E1E22] hover:text-white transition-colors cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" />
              <span>Configurações & Backup</span>
            </button>

            <button
              type="button"
              onClick={onLockSession}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#D4D4D8] hover:bg-[#1E1E22] hover:text-white transition-colors cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 text-[#D60008] shrink-0" />
              <span>Bloquear Painel (PIN)</span>
            </button>
          </div>

          <div className="px-4 py-3 border-t border-[#1E1E22] text-[11px] font-mono text-[#71717A] tabular-nums">
            <div className="text-[#A1A1AA] font-semibold">Realize Comunicação Visual</div>
            <div className="mt-0.5">Juazeiro-BA • (74) 98142-7051</div>
          </div>
        </div>
      </aside>

      {/* MOBILE TOP BAR (Factory Floor / Facade Site Inspection) */}
      <div className="no-print lg:hidden sticky top-0 z-30 bg-[#141416] text-white border-b border-[#27272A]">
        <div className="h-[3px] w-full bg-[#D60008]" />
        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
          <RealizeHeaderLockup theme="dark" compact={true} />

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenNewOrder}
              className="h-9 px-2.5 bg-[#D60008] active:bg-[#8A0005] text-white font-display text-[11px] font-extrabold uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.6]" />
              <span>O.S.</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Configurações & Backup"
              className="h-9 w-9 flex items-center justify-center border border-[#2E2E33] bg-[#1C1C20] text-[#D4D4D8] active:bg-[#27272A] cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onLockSession}
              aria-label="Bloquear Painel (PIN)"
              className="h-9 w-9 flex items-center justify-center border border-[#2E2E33] bg-[#1C1C20] text-[#D60008] active:bg-[#27272A] cursor-pointer"
            >
              <Lock className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* MAIN CONTENT SHELL */}
      <div className="lg:pl-64 flex flex-col min-h-screen">
        {/* Discreet Demo Data Banner with 1-Click Wipe + Inline Confirmation */}
        {isDemoData && (
          <div className="no-print bg-[#1C1C20] text-[#E4E4E7] border-b border-[#2E2E33] border-l-[3px] border-l-[#D60008] px-4 sm:px-6 py-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
                <span className="font-medium">
                  Modo de avaliação ativo com O.S. reais simuladas de Juazeiro/Petrolina.
                </span>
              </div>

              {!confirmingClearDemo ? (
                <button
                  type="button"
                  onClick={() => setConfirmingClearDemo(true)}
                  className="inline-flex items-center gap-1.5 border border-[#3F3F46] bg-[#27272A] hover:bg-[#D60008] hover:border-[#D60008] px-2.5 py-1 font-mono text-[11px] font-semibold text-white transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Usando dados de demonstração da Realize — Zerar para uso real</span>
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] text-[#FCD34D]">
                    Apagar O.S. e lançamentos demo e iniciar do zero?
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmingClearDemo(false);
                      onClearDemoData();
                    }}
                    className="bg-[#D60008] hover:bg-[#B80007] px-2.5 py-1 font-mono text-[11px] font-bold uppercase text-white cursor-pointer"
                  >
                    CONFIRMAR ZERAMENTO
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingClearDemo(false)}
                    className="border border-[#3F3F46] bg-[#27272A] hover:bg-[#3F3F46] px-2 py-1 font-mono text-[11px] text-[#D4D4D8] cursor-pointer"
                  >
                    CANCELAR
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TOP HEADER BAR: Section Title, Quick Search & Date */}
        <header className="no-print bg-white border-b border-[#D4D4D8] px-4 sm:px-6 lg:px-8 py-3.5">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            {/* Section Title with Sharp 3px Crimson Vertical Accent */}
            <div className="border-l-[3px] border-[#D60008] pl-3.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-lg sm:text-xl font-extrabold text-[#141416] tracking-tight">
                  {currentNav.label}
                </h1>
                <span className="inline-block border border-[#D4D4D8] bg-[#F5F5F3] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#3F3F46] tabular-nums">
                  {todayLabel}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#52525B] truncate">
                {currentNav.headerSubtitle}
              </p>
            </div>

            {/* Quick Search Input */}
            <div className="flex items-center gap-2.5 w-full md:w-auto">
              <div className="relative flex-1 md:w-80">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#71717A]" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Buscar O.S., cliente, placa, ACM..."
                  aria-label="Buscar O.S., cliente, placa, ACM"
                  className="w-full h-9 pl-9 pr-8 bg-[#F5F5F3] focus:bg-white border border-[#D4D4D8] focus:border-[#D60008] text-xs text-[#18181B] placeholder:text-[#71717A] transition-colors"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => onSearchChange('')}
                    aria-label="Limpar busca"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-[#71717A] hover:text-[#141416] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <kbd className="hidden sm:inline-block pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 border border-[#D4D4D8] bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#71717A]">
                    /
                  </kbd>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* WORKSPACE BODY */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-5 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* MOBILE BOTTOM NAVIGATION BAR */}
      <nav
        aria-label="Navegação inferior mobile"
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#141416] text-white border-t border-[#27272A] grid grid-cols-4"
      >
        {navItems.map((item) => {
          const isActive = activeView === item.id;
          const { Icon } = item;
          const showBadge = typeof item.badgeCount === 'number' && item.badgeCount > 0;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              className={`relative flex flex-col items-center justify-center py-2.5 px-1 border-t-[3px] transition-colors cursor-pointer ${
                isActive
                  ? 'border-t-[#D60008] bg-[#1D1D22] text-white'
                  : 'border-t-transparent text-[#A1A1AA]'
              }`}
            >
              <div className="relative">
                <Icon
                  className={`w-4 h-4 ${isActive ? 'text-[#D60008]' : 'text-[#A1A1AA]'}`}
                />
                {showBadge && (
                  <span
                    className={`absolute -top-1.5 -right-3 px-1 min-w-[16px] h-4 flex items-center justify-center font-mono text-[10px] font-bold tabular-nums leading-none ${
                      item.badgeTone === 'crimson'
                        ? 'bg-[#D60008] text-white'
                        : 'bg-[#F59E0B] text-[#141416]'
                    }`}
                  >
                    {item.badgeCount}
                  </span>
                )}
              </div>
              <span
                className={`mt-1 font-display text-[11px] leading-none truncate max-w-full ${
                  isActive ? 'font-bold text-white' : 'font-medium'
                }`}
              >
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
