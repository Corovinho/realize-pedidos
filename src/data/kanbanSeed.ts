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
  const today = todayISO();

  return {
    isSampleData: true,
    nextCodeNumber: 1395,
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
      // 1. Orçamento & Arte
      {
        id: 'ord-1390',
        code: '#1390',
        createdAt: today,
        dueDate: offsetDaysISO(3),
        clientName: 'OdontoVale Centro',
        clientPhone: '74999661122',
        title: 'Kit 8 Placas Acrílico c/ Prolongadores Inox',
        category: 'Placas & Sinalização',
        dimensions: '8 placas (35 × 15 cm)',
        responsible: 'Lucas (Arte)',
        stage: 'orcamento',
        totalValue: 1440,
        paidValue: 0,
        paymentMethod: 'PIX',
        notes: 'Aguardando aprovação final do layout das salas e pagamento do sinal de 50%.',
        checklist: [
          { id: 'c-1390-1', text: 'Arte da sinalização aprovada', done: false },
          { id: 'c-1390-2', text: 'Corte do acrílico + aplicação vinil', done: false },
          { id: 'c-1390-3', text: 'Separar kit prolongadores inox', done: false },
        ],
      },
      // 2. Na Fila
      {
        id: 'ord-1391',
        code: '#1391',
        createdAt: offsetDaysISO(-1),
        dueDate: offsetDaysISO(2),
        clientName: 'Supermercado São Francisco',
        clientPhone: '74981193344',
        title: 'Adesivagem 2 Fiorinos + Adesivos de Vitrine',
        category: 'Adesivo & Plotagem',
        dimensions: '3,20 × 1,60 m (kit)',
        responsible: 'Diego (Impressão)',
        stage: 'fila',
        totalValue: 2600,
        paidValue: 1300,
        paymentMethod: 'PIX',
        notes: 'Sinal de 50% confirmado via PIX. Veículos encostam às 14h para aplicação.',
        checklist: [
          { id: 'c-1391-1', text: 'Arte aprovada pelo cliente', done: true },
          { id: 'c-1391-2', text: 'Impressão e recorte na plotter', done: false },
          { id: 'c-1391-3', text: 'Aplicação nos veículos e vitrine', done: false },
        ],
      },
      // 3. Em Produção (O.S. Real 001389)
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
      // 4. Parado / Problema
      {
        id: 'ord-1392',
        code: '#1392',
        createdAt: offsetDaysISO(-2),
        dueDate: offsetDaysISO(1),
        clientName: 'Posto de Molas Juazeiro',
        clientPhone: '74991237788',
        title: 'Fachada em ACM + Letra Caixa (BR-407)',
        category: 'Fachada & ACM',
        dimensions: '5,00 × 2,00 m',
        responsible: 'Rogério (ACM)',
        stage: 'parado',
        totalValue: 4800,
        paidValue: 2400,
        paymentMethod: 'PIX',
        urgent: true,
        isPaused: true,
        pauseReason: 'Aguardando medição no local',
        notes: 'Cliente pediu para alterar a altura da testeira antes de cortar as chapas de ACM.',
        checklist: [
          { id: 'c-1392-1', text: 'Arte inicial aprovada', done: true },
          { id: 'c-1392-2', text: 'Nova medição da testeira no local', done: false },
          { id: 'c-1392-3', text: 'Usinagem das chapas ACM e instalação', done: false },
        ],
      },
      // 5. Pronto p/ Entrega
      {
        id: 'ord-1393',
        code: '#1393',
        createdAt: offsetDaysISO(-2),
        dueDate: today,
        clientName: 'Confeitaria Doce Benção',
        clientPhone: '74988459012',
        title: '60 Cake Boards MDF 3mm Gravação Laser',
        category: 'Acrílico & MDF (Laser)',
        dimensions: '60 unid. (28 cm)',
        responsible: 'Marcos (Laser)',
        stage: 'pronto',
        totalValue: 780,
        paidValue: 390,
        paymentMethod: 'PIX',
        notes: 'Pacote embalado no balcão aguardando retirada e pagamento dos R$ 390 restantes.',
        checklist: [
          { id: 'c-1393-1', text: 'Vetor ajustado para gravação laser', done: true },
          { id: 'c-1393-2', text: 'Corte e gravação MDF 3mm concluídos', done: true },
          { id: 'c-1393-3', text: 'Limpeza e embalagem final', done: true },
        ],
      },
      // 6. Entregue
      {
        id: 'ord-1394',
        code: '#1394',
        createdAt: offsetDaysISO(-4),
        dueDate: offsetDaysISO(-1),
        clientName: 'Construtora Rio Mar',
        clientPhone: '74991448800',
        title: '20 Placas de Obra 50×50 cm ACM Adesivado',
        category: 'Placas & Sinalização',
        dimensions: '20 unid. (50 × 50 cm)',
        responsible: 'Rafael (Instalação)',
        stage: 'entregue',
        totalValue: 1900,
        paidValue: 1900,
        paymentMethod: 'PIX',
        notes: 'Entregue e 100% quitado via PIX.',
        checklist: [
          { id: 'c-1394-1', text: 'Arte aprovada', done: true },
          { id: 'c-1394-2', text: 'Corte ACM + adesivagem', done: true },
          { id: 'c-1394-3', text: 'Entrega concluída', done: true },
        ],
      },
    ],
  };
}
