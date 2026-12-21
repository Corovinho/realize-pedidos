export type ActiveView = 'comando' | 'ordens' | 'equipe' | 'financeiro';

export type ServiceCategory =
  | 'fachadas_acm'
  | 'impressao_digital'
  | 'laser_cnc'
  | 'sinalizacao_interna'
  | 'brindes_especiais';

export type ProductionSector =
  | 'arte_preimpressao'
  | 'impressao_plotagem'
  | 'laser_cnc'
  | 'serralheria_acm'
  | 'acabamento_instalacao';

export type OrderStage =
  | 'orcamento_arte'
  | 'aguardando_sinal'
  | 'fila_producao'
  | 'em_execucao'
  | 'acabamento_instalacao'
  | 'pronto_retirada'
  | 'entregue';

export type OrderPriority = 'urgente' | 'alta' | 'normal';

export type BottleneckReason =
  | 'nenhum'
  | 'aguardando_arte_cliente'
  | 'aguardando_sinal_50'
  | 'falta_insumo'
  | 'aguardando_medicao_local'
  | 'manutencao_maquina';

export type PaymentMethod = 'pix' | 'dinheiro' | 'cartao' | 'boleto' | 'transferencia';

export interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface OrderPaymentRecord {
  id: string;
  date: string; // YYYY-MM-DD
  amount: number;
  method: PaymentMethod;
  note: string; // e.g., 'Sinal 50%', 'Saldo na Entrega'
}

export interface ServiceOrder {
  id: string;
  code: string; // e.g., 'OS-2401'
  createdAt: string; // ISO date or YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  dueTime?: string; // e.g., '17:00'
  clientName: string;
  clientCompany?: string;
  clientPhone: string; // digits or formatted BR phone
  title: string;
  category: ServiceCategory;
  sector: ProductionSector;
  assignedOperatorId: string;
  stage: OrderStage;
  priority: OrderPriority;
  bottleneck: BottleneckReason;
  // Technical specs
  pricingUnit: 'm2' | 'unidade' | 'projeto';
  widthM?: number; // meters
  heightM?: number; // meters
  quantity: number;
  materialSpec: string; // e.g., 'ACM Vermelho 3mm + Estrutura Metalon + LED'
  finishingSpec: string; // e.g., 'Dobra usinada, fonte blindada 12V, instalação externa'
  installationAddress?: string; // optional if external install in Juazeiro/Petrolina
  notes?: string;
  checklist: ChecklistItem[];
  // Financials
  totalPrice: number;
  estimatedMaterialCost: number;
  amountPaid: number;
  payments: OrderPaymentRecord[];
}

export interface TeamOperator {
  id: string;
  name: string;
  role: string;
  sector: ProductionSector;
  phone: string;
  active: boolean;
}

export interface CatalogPreset {
  id: string;
  name: string;
  category: ServiceCategory;
  defaultSector: ProductionSector;
  pricingUnit: 'm2' | 'unidade' | 'projeto';
  defaultUnitPrice: number; // price per m² or per unit or base project
  minimumPrice: number;
  estimatedCostRatio: number; // 0.20 to 0.50
  defaultMaterialSpec: string;
  defaultFinishingSpec: string;
  defaultChecklist: string[];
}

export type ExpenseCategory =
  | 'chapas_acm_acrilico_mdf'
  | 'lonas_vinil_tintas'
  | 'serralheria_led_terceiros'
  | 'folha_comissoes'
  | 'energia_aluguel_fixos'
  | 'manutencao_maquinas'
  | 'outros';

export interface FinancialTransaction {
  id: string;
  date: string; // YYYY-MM-DD
  dueDate?: string; // YYYY-MM-DD for pending bills
  type: 'entrada' | 'saida';
  status: 'pago' | 'pendente';
  description: string;
  category: ExpenseCategory | 'receita_os' | 'receita_avulsa';
  amount: number;
  method: PaymentMethod;
  linkedOrderId?: string;
  linkedOrderCode?: string;
}

export interface StockMaterial {
  id: string;
  name: string;
  category: 'ACM' | 'Acrílico' | 'MDF' | 'Lona / Vinil' | 'Elétrica / Insumo';
  unit: string; // 'chapas', 'bobinas', 'unid', 'litros'
  quantity: number;
  minQuantity: number;
  unitCost: number;
}

export interface CompanySettings {
  companyName: string;
  city: string;
  whatsapp: string;
  instagram: string;
  ownerPin: string; // default '2222'
  requireDepositPercent: number; // default 50
  nextOrderNumber: number;
}

export interface RealizeState {
  orders: ServiceOrder[];
  operators: TeamOperator[];
  presets: CatalogPreset[];
  transactions: FinancialTransaction[];
  stock: StockMaterial[];
  settings: CompanySettings;
  isDemoData: boolean;
}
