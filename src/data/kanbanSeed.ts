import { KanbanAppState, OrderCategory } from '../types/kanban';

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function offsetDaysISO(days: number): string {
  const now = new Date();
  now.setDate(now.getDate() + days);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const DEFAULT_CHECKLIST_BY_CATEGORY: Record<OrderCategory, string[]> = {
  'Fachada & ACM': [
    'Arte e medidas conferidas',
    'Estrutura metalon e chapas ACM cortadas',
    'Montagem / LED testado',
    'Instalação finalizada no local',
  ],
  'Lona & Banner': [
    'Arquivo conferido na medida final',
    'Impressão digital concluída',
    'Acabamento (bainha / ilhós / bastão)',
  ],
  'Adesivo & Plotagem': [
    'Arte aprovada pelo cliente',
    'Impressão e recorte na plotter',
    'Refilo / aplicação concluída',
  ],
  'Acrílico & MDF (Laser)': [
    'Vetor ajustado para corte/gravação laser',
    'Corte a laser executado',
    'Limpeza, colagem e embalagem',
  ],
  'Placas & Sinalização': [
    'Arte da sinalização aprovada',
    'Corte da placa + aplicação',
    'Kit prolongadores / fixação separado',
  ],
  Brindes: [
    'Mockup aprovado pelo cliente',
    'Gravação / personalização do lote',
    'Conferência e embalagem',
  ],
};

export function getInitialKanbanState(): KanbanAppState {
  return {
    isSampleData: false,
    nextCodeNumber: 1390,
    teamMembers: [
      'Matheus Bezerra',
      'Rogério (ACM)',
      'Diego (Impressão)',
      'Marcos (Laser)',
      'Lucas (Arte)',
      'Rafael (Instalação)',
    ],
    expenses: [],
    orders: [
      {
        id: 'os-001389',
        code: '#001389',
        createdAt: '2026-12-21',
        dueDate: '2026-12-23',
        clientName: 'JOY PISCINAS',
        clientPhone: '74988484769',
        title: 'Lona Impressa 440gr + 5 Refletores de LED + Manutenção na Estrutura',
        category: 'Lona & Banner',
        dimensions: '9,76 × 1,40 m (13,66 m²) + 5 refletores',
        responsible: 'Matheus Bezerra',
        stage: 'producao',
        totalValue: 0,
        paidValue: 0,
        paymentMethod: 'PIX',
        urgent: false,
        notes:
          '• CONFERIR MEDIDAS NO LOCAL antes de executar.\n' +
          '• Lona Impressa 440gr — Formato retangular, 1 via (frente), cores diversas (Arte: Joy Piscinas / Rhofer Piscinas Saudáveis).\n' +
          '• Colocar 5 refletores de LED quadrados (inclui metalon, tinta, fita isolante, cabo elétrico 2,5mm e mão de obra).\n' +
          '• Fazer manutenção na estrutura.\n' +
          '• Situação: Serviço Autorizado (Aprovação: 21/12/2026 às 11:02).\n' +
          '• Cidade: Juazeiro - BA | Fixo: (74) 3611-7148 | @joy.piscinas.\n' +
          '• Obs. Geral da O.S.: Na dúvida não executar o serviço!',
        checklist: [
          {
            id: 'chk-1389-1',
            text: 'Conferir medidas no local (9,76 × 1,40 m)',
            done: false,
          },
          {
            id: 'chk-1389-2',
            text: 'Imprimir lona 440gr frente (Joy Piscinas / Rhofer)',
            done: false,
          },
          {
            id: 'chk-1389-3',
            text: 'Fazer manutenção na estrutura (metalon e tinta)',
            done: false,
          },
          {
            id: 'chk-1389-4',
            text: 'Colocar 5 refletores de LED (cabo 2,5mm + fita isolante)',
            done: false,
          },
          {
            id: 'chk-1389-5',
            text: 'Instalação final e conferência no local',
            done: false,
          },
        ],
      },
    ],
  };
}
