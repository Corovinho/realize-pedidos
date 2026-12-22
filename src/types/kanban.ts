export type KanbanStage = 'orcamento' | 'fila' | 'producao' | 'parado' | 'pronto' | 'entregue';

export type OrderCategory =
  | 'Fachada & ACM'
  | 'Lona & Banner'
  | 'Adesivo & Plotagem'
  | 'Acrílico & MDF (Laser)'
  | 'Placas & Sinalização'
  | 'Brindes';

export type PaymentMethodSimple = 'PIX' | 'Cartão' | 'Dinheiro' | 'Boleto';

export interface SimpleCheckItem {
  id: string;
  text: string;
  done: boolean;
}

export interface KanbanOrder {
  id: string;
  code: string; // e.g. "#2401"
  createdAt: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  clientName: string;
  clientPhone: string;
  title: string;
  category: OrderCategory;
  dimensions: string; // e.g. "4,50 x 1,20 m" or "60 unidades"
  responsible: string; // e.g. "Rogério", "Diego", "Marcos"
  stage: KanbanStage;
  totalValue: number;
  paidValue: number;
  paymentMethod: PaymentMethodSimple;
  urgent?: boolean;
  isPaused?: boolean;
  pauseReason?: string;
  notes: string;
  checklist: SimpleCheckItem[];
}

export const PAUSE_REASON_PRESETS: string[] = [
  'Aguardando arte do cliente',
  'Falta sinal de 50%',
  'Falta material / chapa',
  'Aguardando medição no local',
  'Ajuste / manutenção máquina',
];

export interface SimpleExpense {
  id: string;
  date: string;
  description: string;
  amount: number;
}

export interface KanbanAppState {
  orders: KanbanOrder[];
  expenses: SimpleExpense[];
  teamMembers: string[];
  nextCodeNumber: number;
  isSampleData: boolean;
}

export const KANBAN_COLUMNS: {
  id: KanbanStage;
  title: string;
  subtitle: string;
  dotColor: string;
  badgeBg: string;
}[] = [
  {
    id: 'orcamento',
    title: 'Orçamento & Arte',
    subtitle: 'Aprovação ou sinal',
    dotColor: 'bg-amber-500',
    badgeBg: 'bg-amber-50 text-amber-800 border-amber-200/80',
  },
  {
    id: 'fila',
    title: 'Na Fila',
    subtitle: 'Pronto p/ iniciar',
    dotColor: 'bg-sky-500',
    badgeBg: 'bg-sky-50 text-sky-800 border-sky-200/80',
  },
  {
    id: 'producao',
    title: 'Em Produção',
    subtitle: 'Sendo executado',
    dotColor: 'bg-[#D60008]',
    badgeBg: 'bg-red-50 text-[#B80007] border-red-200/80',
  },
  {
    id: 'parado',
    title: 'Parado / Problema',
    subtitle: 'Aguardando solução',
    dotColor: 'bg-orange-500',
    badgeBg: 'bg-orange-50 text-orange-800 border-orange-200/80',
  },
  {
    id: 'pronto',
    title: 'Pronto p/ Entrega',
    subtitle: 'Retirada ou instalação',
    dotColor: 'bg-emerald-500',
    badgeBg: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
  },
  {
    id: 'entregue',
    title: 'Entregue',
    subtitle: 'Finalizados',
    dotColor: 'bg-zinc-400',
    badgeBg: 'bg-zinc-100 text-zinc-700 border-zinc-200/80',
  },
];

export const ORDER_CATEGORIES: OrderCategory[] = [
  'Fachada & ACM',
  'Lona & Banner',
  'Adesivo & Plotagem',
  'Acrílico & MDF (Laser)',
  'Placas & Sinalização',
  'Brindes',
];
