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
    nextCodeNumber: 2408,
    teamMembers: ['Rogério (ACM)', 'Diego (Impressão)', 'Marcos (Laser)', 'Lucas (Arte)', 'Rafael (Instalação)'],
    expenses: [
      {
        id: 'exp-1',
        date: offsetDaysISO(-2),
        description: 'Chapas de ACM Vermelho e Preto 3mm',
        amount: 2150,
      },
      {
        id: 'exp-2',
        date: offsetDaysISO(-1),
        description: 'Bobina Lona 440g + Vinil Adesivo Brilho',
        amount: 890,
      },
      {
        id: 'exp-3',
        date: today,
        description: 'Fontes 12V e módulos de LED',
        amount: 420,
      },
    ],
    orders: [
      {
        id: 'ord-2401',
        code: '#2401',
        createdAt: offsetDaysISO(-3),
        dueDate: offsetDaysISO(1),
        clientName: 'Clínica Orion Imagem',
        clientPhone: '74988124410',
        title: 'Fachada em ACM + Letra Caixa c/ LED',
        category: 'Fachada & ACM',
        dimensions: '6,20 × 1,80 m',
        responsible: 'Rogério (ACM)',
        stage: 'producao',
        totalValue: 9800,
        paidValue: 4900, // 50% paid
        paymentMethod: 'PIX',
        urgent: true,
        notes: 'ACM preto fosco com detalhe vermelho carmim. Instalar pela manhã na Av. Adolfo Viana.',
        checklist: [
          { id: 'c1', text: 'Arte e medidas conferidas', done: true },
          { id: 'c2', text: 'Estrutura metalon e chapas ACM cortadas', done: true },
          { id: 'c3', text: 'Montagem / LED testado', done: false },
          { id: 'c4', text: 'Instalação finalizada no local', done: false },
        ],
      },
      {
        id: 'ord-2402',
        code: '#2402',
        createdAt: offsetDaysISO(-4),
        dueDate: offsetDaysISO(-1), // atrasado & sem sinal!
        clientName: 'Posto de Molas Juazeiro',
        clientPhone: '74991237788',
        title: 'Painel Lona 440g + Moldura ACM (BR-407)',
        category: 'Lona & Banner',
        dimensions: '5,00 × 2,00 m',
        responsible: 'Diego (Impressão)',
        stage: 'producao',
        totalValue: 3200,
        paidValue: 0, // falta sinal 50%!
        paymentMethod: 'PIX',
        urgent: true,
        notes: 'Cliente pediu urgência, cobrar o sinal de 50% antes de liberar para instalação.',
        checklist: [
          { id: 'c5', text: 'Arquivo conferido na medida final', done: true },
          { id: 'c6', text: 'Impressão digital concluída', done: true },
          { id: 'c7', text: 'Acabamento (bainha / ilhós reforçado)', done: false },
        ],
      },
      {
        id: 'ord-2403',
        code: '#2403',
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
        paidValue: 390, // 50% pago, falta 390 na retirada
        paymentMethod: 'PIX',
        notes: 'Gravação da logomarca na borda. Pacote embalado no balcão aguardando retirada.',
        checklist: [
          { id: 'c8', text: 'Vetor ajustado para corte/gravação laser', done: true },
          { id: 'c9', text: 'Corte a laser executado', done: true },
          { id: 'c10', text: 'Limpeza e embalagem', done: true },
        ],
      },
      {
        id: 'ord-2404',
        code: '#2404',
        createdAt: offsetDaysISO(-1),
        dueDate: offsetDaysISO(2),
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
        notes: 'Aguardando Dra. Camila aprovar o layout das portas e enviar o PIX de 50%.',
        checklist: [
          { id: 'c11', text: 'Arte da sinalização aprovada', done: false },
          { id: 'c12', text: 'Corte da placa + aplicação', done: false },
          { id: 'c13', text: 'Kit prolongadores / fixação separado', done: false },
        ],
      },
      {
        id: 'ord-2405',
        code: '#2405',
        createdAt: offsetDaysISO(-1),
        dueDate: today,
        clientName: 'Supermercado São Francisco',
        clientPhone: '74981193344',
        title: 'Adesivagem 2 Fiorinos + Adesivos Vitrine',
        category: 'Adesivo & Plotagem',
        dimensions: '3,20 × 1,60 m (kit)',
        responsible: 'Diego (Impressão)',
        stage: 'fila',
        totalValue: 2600,
        paidValue: 1300, // 50% pago
        paymentMethod: 'PIX',
        notes: 'Sinal de 50% confirmado. Carros encostam às 14h para aplicação.',
        checklist: [
          { id: 'c14', text: 'Arte aprovada pelo cliente', done: true },
          { id: 'c15', text: 'Impressão e recorte na plotter', done: false },
          { id: 'c16', text: 'Refilo / aplicação concluída', done: false },
        ],
      },
      {
        id: 'ord-2406',
        code: '#2406',
        createdAt: today,
        dueDate: offsetDaysISO(4),
        clientName: 'Formatura Direito UNEB',
        clientPhone: '74988015577',
        title: '15 Placas de Homenagem Acrílico & Inox',
        category: 'Brindes',
        dimensions: '15 estojos (20 × 15 cm)',
        responsible: 'Marcos (Laser)',
        stage: 'orcamento',
        totalValue: 2250,
        paidValue: 0,
        paymentMethod: 'Cartão',
        notes: 'Lista com os nomes dos formandos conferida. Falta pagamento dos 50%.',
        checklist: [
          { id: 'c17', text: 'Mockup aprovado pela comissão', done: true },
          { id: 'c18', text: 'Gravação / personalização do lote', done: false },
          { id: 'c19', text: 'Conferência e estojos', done: false },
        ],
      },
      {
        id: 'ord-2407',
        code: '#2407',
        createdAt: offsetDaysISO(-5),
        dueDate: offsetDaysISO(-2),
        clientName: 'Construtora Rio Mar',
        clientPhone: '74991448800',
        title: '20 Placas de Obra 50×50 cm ACM Adesivado',
        category: 'Placas & Sinalização',
        dimensions: '20 unid. (50 × 50 cm)',
        responsible: 'Rafael (Instalação)',
        stage: 'entregue',
        totalValue: 1900,
        paidValue: 1900, // 100% pago
        paymentMethod: 'PIX',
        notes: 'Entregue e 100% quitado.',
        checklist: [
          { id: 'c20', text: 'Arte da sinalização aprovada', done: true },
          { id: 'c21', text: 'Corte do ACM + aplicação de vinil', done: true },
          { id: 'c22', text: 'Conferência final e entrega', done: true },
        ],
      },
    ],
  };
}
