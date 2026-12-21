import {
  BottleneckReason,
  ExpenseCategory,
  OrderPriority,
  OrderStage,
  PaymentMethod,
  ProductionSector,
  ServiceCategory,
} from '../types/domain';

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatAreaM2(widthM?: number, heightM?: number, quantity = 1): number {
  if (!widthM || !heightM) return 0;
  return Number((widthM * heightM * quantity).toFixed(2));
}

export function formatDimensions(widthM?: number, heightM?: number): string {
  if (!widthM || !heightM) return 'Sob medida / Unid.';
  if (widthM < 1 && heightM < 1) {
    return `${Math.round(widthM * 100)} × ${Math.round(heightM * 100)} cm`;
  }
  return `${widthM.toFixed(2).replace('.', ',')} × ${heightM.toFixed(2).replace('.', ',')} m`;
}

export function formatDateBR(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatShortDateBR(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(baseIso: string, days: number): string {
  const [y, m, d] = baseIso.slice(0, 10).split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + days);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

export function isOrderOverdue(dueDate: string, stage: OrderStage): boolean {
  if (stage === 'entregue' || stage === 'pronto_retirada') return false;
  return dueDate < getTodayISO();
}

export function isOrderDueToday(dueDate: string, stage: OrderStage): boolean {
  if (stage === 'entregue') return false;
  return dueDate === getTodayISO();
}

export function cleanPhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('55') && digits.length >= 12) return digits;
  return `55${digits}`;
}

export function buildWhatsAppUrl(phone: string, text: string): string {
  const clean = cleanPhoneForWhatsApp(phone);
  const encoded = encodeURIComponent(text);
  return clean ? `https://wa.me/${clean}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export const CATEGORY_LABELS: Record<ServiceCategory, string> = {
  fachadas_acm: 'Fachadas & ACM / Letra Caixa',
  impressao_digital: 'Impressão Digital (Lona / Adesivo)',
  laser_cnc: 'Corte Laser & CNC (Acrílico / MDF)',
  sinalizacao_interna: 'Sinalização Interna & Placas',
  brindes_especiais: 'Brindes & Projetos Especiais',
};

export const SECTOR_LABELS: Record<ProductionSector, string> = {
  arte_preimpressao: 'Arte & Pré-Impressão',
  impressao_plotagem: 'Impressão & Plotagem',
  laser_cnc: 'Laser & Router CNC',
  serralheria_acm: 'Serralheria & ACM',
  acabamento_instalacao: 'Acabamento & Instalação',
};

export const STAGE_LABELS: Record<OrderStage, string> = {
  orcamento_arte: 'Orçamento / Arte',
  aguardando_sinal: 'Aguardando Sinal 50%',
  fila_producao: 'Na Fila de Produção',
  em_execucao: 'Em Execução',
  acabamento_instalacao: 'Acabamento / Instalação',
  pronto_retirada: 'Pronto p/ Entrega',
  entregue: 'Entregue / Finalizado',
};

export const STAGE_ORDER: OrderStage[] = [
  'orcamento_arte',
  'aguardando_sinal',
  'fila_producao',
  'em_execucao',
  'acabamento_instalacao',
  'pronto_retirada',
  'entregue',
];

export const PRIORITY_LABELS: Record<OrderPriority, string> = {
  urgente: 'URGENTE',
  alta: 'ALTA',
  normal: 'NORMAL',
};

export const BOTTLENECK_LABELS: Record<BottleneckReason, string> = {
  nenhum: 'Fluxo Normal',
  aguardando_arte_cliente: 'Travado: Cliente não aprovou arte',
  aguardando_sinal_50: 'Travado: Aguardando Sinal 50%',
  falta_insumo: 'Travado: Falta chapa / insumo',
  aguardando_medicao_local: 'Travado: Pendente medição no local',
  manutencao_maquina: 'Travado: Máquina em ajuste',
};

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory | 'receita_os' | 'receita_avulsa', string> = {
  receita_os: 'Recebimento de O.S.',
  receita_avulsa: 'Venda Balcão / Avulsa',
  chapas_acm_acrilico_mdf: 'Chapas (ACM, Acrílico, MDF, PVC)',
  lonas_vinil_tintas: 'Bobinas (Lona, Vinil) & Tintas',
  serralheria_led_terceiros: 'Metalon, LED, Fontes & Terceiros',
  folha_comissoes: 'Folha Salarial & Diárias Instalação',
  energia_aluguel_fixos: 'Energia, Aluguel, Internet & Fixos',
  manutencao_maquinas: 'Manutenção Laser / Router / Plotter',
  outros: 'Outras Despesas Operacionais',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  pix: 'PIX',
  dinheiro: 'Dinheiro',
  cartao: 'Cartão',
  boleto: 'Boleto',
  transferencia: 'Transferência',
};
