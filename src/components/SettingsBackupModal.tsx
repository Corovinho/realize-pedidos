import React, { useRef, useState } from 'react';
import {
  Check,
  Download,
  KeyRound,
  RotateCcw,
  ShieldAlert,
  Trash2,
  Upload,
  UserPlus,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useRealize } from '../store/RealizeContext';
import { ProductionSector, TeamOperator } from '../types/domain';
import { formatCurrency, SECTOR_LABELS } from '../utils/formatters';

export interface SettingsBackupModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SettingsBackupModal: React.FC<SettingsBackupModalProps> = ({ isOpen, onClose }) => {
  const {
    state,
    updateSettings,
    exportStateJson,
    importStateJson,
    resetToCleanWorkspace,
    restoreDemoWorkspace,
  } = useRealize();

  const [tab, setTab] = useState<'seguranca' | 'equipe' | 'tabela' | 'backup'>('seguranca');
  const [pinInput, setPinInput] = useState(state.settings.ownerPin);
  const [companyName, setCompanyName] = useState(state.settings.companyName);
  const [whatsapp, setWhatsapp] = useState(state.settings.whatsapp);
  const [depositPct, setDepositPct] = useState(String(state.settings.requireDepositPercent));
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmClean, setConfirmClean] = useState(false);

  // Team new operator quick form
  const [newOpName, setNewOpName] = useState('');
  const [newOpRole, setNewOpRole] = useState('');
  const [newOpSector, setNewOpSector] = useState<ProductionSector>('impressao_plotagem');
  const [newOpPhone, setNewOpPhone] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3200);
  };

  const handleSaveGeneral = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPin = pinInput.replace(/\D/g, '');
    if (cleanPin.length < 4) {
      notify('O PIN do proprietário precisa ter pelo menos 4 dígitos numéricos.');
      return;
    }
    updateSettings({
      ownerPin: cleanPin.slice(0, 6),
      companyName: companyName.trim() || 'Realize Comunicação Visual',
      whatsapp: whatsapp.trim(),
      requireDepositPercent: Math.min(100, Math.max(0, Number(depositPct) || 50)),
    });
    notify('Configurações e PIN atualizados com sucesso.');
  };

  const mutateOperators = (nextOperators: TeamOperator[]) => {
    const raw = JSON.parse(exportStateJson());
    raw.operators = nextOperators;
    importStateJson(JSON.stringify(raw));
  };

  const handleAddOperator = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOpName.trim()) return;
    const next: TeamOperator = {
      id: `op-${Date.now().toString(36)}`,
      name: newOpName.trim(),
      role: newOpRole.trim() || SECTOR_LABELS[newOpSector],
      sector: newOpSector,
      phone: newOpPhone.trim(),
      active: true,
    };
    mutateOperators([...state.operators, next]);
    setNewOpName('');
    setNewOpRole('');
    setNewOpPhone('');
    notify(`Funcionário ${next.name} adicionado à pauta.`);
  };

  const handleUpdateOperatorField = (id: string, field: keyof TeamOperator, value: string) => {
    mutateOperators(
      state.operators.map((op) => (op.id === id ? { ...op, [field]: value } : op))
    );
  };

  const handleRemoveOperator = (id: string) => {
    if (state.operators.length <= 1) {
      notify('Mantenha pelo menos 1 responsável cadastrado.');
      return;
    }
    mutateOperators(state.operators.filter((op) => op.id !== id));
  };

  const handleUpdatePresetPrice = (presetId: string, field: 'defaultUnitPrice' | 'minimumPrice', val: number) => {
    const raw = JSON.parse(exportStateJson());
    raw.presets = raw.presets.map((p: { id: string }) =>
      p.id === presetId ? { ...p, [field]: Math.max(0, val) } : p
    );
    importStateJson(JSON.stringify(raw));
  };

  const handleDownloadBackup = () => {
    const json = exportStateJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `realize-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Arquivo de backup (.JSON) baixado com sucesso.');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importStateJson(String(reader.result || ''));
      if (res.ok) {
        notify('Backup restaurado integralmente.');
      } else {
        notify(res.error || 'Falha ao importar arquivo.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col border border-[#2C2C30] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#27272A] bg-[#141416] px-6 py-4 text-white">
          <div>
            <span className="font-mono text-[11px] font-semibold tracking-widest text-[#D60008] uppercase">
              CONTROLE EXCLUSIVO DO PROPRIETÁRIO
            </span>
            <h2 className="text-lg font-bold tracking-tight">
              Configurações, Equipe, Tabela m² & Backup
            </h2>
          </div>
          <button
            onClick={onClose}
            className="border border-zinc-700 p-1.5 text-zinc-400 transition-colors hover:border-zinc-500 hover:text-white"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap border-b border-[#E4E4E0] bg-[#F5F5F3] px-4 pt-2">
          {[
            { id: 'seguranca', label: 'PIN & Empresa', icon: KeyRound },
            { id: 'equipe', label: 'Funcionários & Setores', icon: Users },
            { id: 'tabela', label: 'Tabela de Preços (m²)', icon: Wrench },
            { id: 'backup', label: 'Backup & Zerar Sistema', icon: Download },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-bold tracking-wide uppercase transition-colors ${
                  active
                    ? 'border-[#D60008] bg-white text-[#141416]'
                    : 'border-transparent text-zinc-600 hover:text-[#141416]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {feedback && (
          <div className="flex items-center gap-2 border-b border-emerald-200 bg-emerald-50 px-6 py-2.5 text-xs font-semibold text-emerald-900">
            <Check className="h-4 w-4 text-emerald-700" />
            {feedback}
          </div>
        )}

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'seguranca' && (
            <form onSubmit={handleSaveGeneral} className="space-y-5">
              <div className="border-l-[3px] border-[#D60008] bg-[#F8F8F6] p-4 text-xs text-zinc-700">
                Somente quem possui o <strong>PIN do Proprietário</strong> acessa este painel, vê
                margens de lucro, caixa e comanda as pautas.
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-zinc-700 uppercase">
                    PIN de Acesso do Dono (4 a 6 dígitos)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                    className="w-full border border-zinc-300 px-3 py-2 font-mono text-base font-bold tracking-widest focus:border-[#D60008] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-zinc-700 uppercase">
                    Regra Padrão de Sinal p/ Produção (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={depositPct}
                    onChange={(e) => setDepositPct(e.target.value)}
                    className="w-full border border-zinc-300 px-3 py-2 font-mono text-sm font-semibold focus:border-[#D60008] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-zinc-700 uppercase">
                    Nome da Empresa
                  </label>
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full border border-zinc-300 px-3 py-2 text-sm focus:border-[#D60008] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-zinc-700 uppercase">
                    WhatsApp Oficial (Com DDD)
                  </label>
                  <input
                    type="text"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    className="w-full border border-zinc-300 px-3 py-2 font-mono text-sm focus:border-[#D60008] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="bg-[#D60008] px-5 py-2.5 text-xs font-bold tracking-wider text-white uppercase transition-colors hover:bg-[#B50006]"
                >
                  Salvar Configurações
                </button>
              </div>
            </form>
          )}

          {tab === 'equipe' && (
            <div className="space-y-6">
              <div className="space-y-2">
                <h3 className="text-xs font-bold tracking-wider text-zinc-700 uppercase">
                  Operadores Ativos (Recebem Pauta Diária no WhatsApp)
                </h3>
                <div className="divide-y divide-zinc-200 border border-zinc-200">
                  {state.operators.map((op) => (
                    <div
                      key={op.id}
                      className="grid gap-2 bg-white p-3 sm:grid-cols-12 sm:items-center"
                    >
                      <div className="sm:col-span-3">
                        <input
                          type="text"
                          value={op.name}
                          onChange={(e) => handleUpdateOperatorField(op.id, 'name', e.target.value)}
                          className="w-full border border-zinc-200 px-2 py-1 text-xs font-bold"
                          placeholder="Nome"
                        />
                      </div>
                      <div className="sm:col-span-4">
                        <select
                          value={op.sector}
                          onChange={(e) =>
                            handleUpdateOperatorField(op.id, 'sector', e.target.value)
                          }
                          className="w-full border border-zinc-200 px-2 py-1 text-xs"
                        >
                          {Object.entries(SECTOR_LABELS).map(([k, label]) => (
                            <option key={k} value={k}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-4">
                        <input
                          type="text"
                          value={op.phone}
                          onChange={(e) =>
                            handleUpdateOperatorField(op.id, 'phone', e.target.value)
                          }
                          className="w-full border border-zinc-200 px-2 py-1 font-mono text-xs"
                          placeholder="WhatsApp (74) 9..."
                        />
                      </div>
                      <div className="flex justify-end sm:col-span-1">
                        <button
                          type="button"
                          onClick={() => handleRemoveOperator(op.id)}
                          className="p-1 text-zinc-400 hover:text-[#D60008]"
                          title="Remover operador"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <form
                onSubmit={handleAddOperator}
                className="border border-zinc-200 bg-[#F8F8F6] p-4 space-y-3"
              >
                <div className="flex items-center gap-2 text-xs font-bold text-zinc-800 uppercase">
                  <UserPlus className="h-4 w-4 text-[#D60008]" />
                  Cadastrar Novo Funcionário / Setor
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    placeholder="Nome (ex: João)"
                    value={newOpName}
                    onChange={(e) => setNewOpName(e.target.value)}
                    className="border border-zinc-300 bg-white px-3 py-2 text-xs"
                    required
                  />
                  <select
                    value={newOpSector}
                    onChange={(e) => setNewOpSector(e.target.value as ProductionSector)}
                    className="border border-zinc-300 bg-white px-3 py-2 text-xs"
                  >
                    {Object.entries(SECTOR_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="WhatsApp (74) 99999-0000"
                    value={newOpPhone}
                    onChange={(e) => setNewOpPhone(e.target.value)}
                    className="border border-zinc-300 bg-white px-3 py-2 font-mono text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="bg-[#141416] px-4 py-2 text-xs font-bold text-white uppercase hover:bg-zinc-800"
                >
                  Adicionar à Equipe
                </button>
              </form>
            </div>
          )}

          {tab === 'tabela' && (
            <div className="space-y-3">
              <p className="text-xs text-zinc-600">
                Ajuste os preços-base usados na calculadora rápida de Nova O.S. (valores em R$/m²,
                unidade ou projeto base):
              </p>
              <div className="divide-y divide-zinc-200 border border-zinc-200">
                {state.presets.map((preset) => (
                  <div
                    key={preset.id}
                    className="grid gap-3 bg-white p-3 sm:grid-cols-12 sm:items-center"
                  >
                    <div className="sm:col-span-6">
                      <div className="text-xs font-bold text-zinc-900">{preset.name}</div>
                      <div className="font-mono text-[11px] text-zinc-500">
                        Cobrança por {preset.pricingUnit.toUpperCase()} • Mínimo atual:{' '}
                        {formatCurrency(preset.minimumPrice)}
                      </div>
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-bold text-zinc-500 uppercase">
                        Valor Base (R$)
                      </label>
                      <input
                        type="number"
                        step="1"
                        value={preset.defaultUnitPrice}
                        onChange={(e) =>
                          handleUpdatePresetPrice(
                            preset.id,
                            'defaultUnitPrice',
                            Number(e.target.value)
                          )
                        }
                        className="w-full border border-zinc-300 px-2 py-1 font-mono text-xs font-bold"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-bold text-zinc-500 uppercase">
                        Pedido Mínimo (R$)
                      </label>
                      <input
                        type="number"
                        step="1"
                        value={preset.minimumPrice}
                        onChange={(e) =>
                          handleUpdatePresetPrice(
                            preset.id,
                            'minimumPrice',
                            Number(e.target.value)
                          )
                        }
                        className="w-full border border-zinc-300 px-2 py-1 font-mono text-xs"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'backup' && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="border border-zinc-200 bg-[#F8F8F6] p-4 space-y-3">
                  <h3 className="text-xs font-bold tracking-wider text-zinc-900 uppercase">
                    Exportar Cópia de Segurança
                  </h3>
                  <p className="text-xs text-zinc-600">
                    Salve todas as Ordens de Serviço, pagamentos, caixa e estoque em um arquivo no
                    seu computador ou celular.
                  </p>
                  <button
                    type="button"
                    onClick={handleDownloadBackup}
                    className="flex items-center gap-2 bg-[#141416] px-4 py-2.5 text-xs font-bold text-white uppercase hover:bg-zinc-800"
                  >
                    <Download className="h-4 w-4" />
                    Baixar Backup Completo (.JSON)
                  </button>
                </div>

                <div className="border border-zinc-200 bg-[#F8F8F6] p-4 space-y-3">
                  <h3 className="text-xs font-bold tracking-wider text-zinc-900 uppercase">
                    Restaurar Backup Salvo
                  </h3>
                  <p className="text-xs text-zinc-600">
                    Carregue um arquivo <code>.json</code> exportado anteriormente para sincronizar
                    ou recuperar seus dados.
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-2 border border-zinc-400 bg-white px-4 py-2.5 text-xs font-bold text-zinc-900 uppercase hover:bg-zinc-100"
                  >
                    <Upload className="h-4 w-4" />
                    Selecionar Arquivo (.JSON)
                  </button>
                </div>
              </div>

              <div className="border border-red-200 bg-red-50/60 p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-[#990006] uppercase">
                  <ShieldAlert className="h-4 w-4" />
                  Modo de Operação Real (Limpar Dados de Demonstração)
                </div>
                <p className="text-xs text-zinc-700">
                  Quer começar a lançar apenas os pedidos reais da Realize agora? Limpe as O.S. e
                  lançamentos de exemplo mantendo o seu catálogo de preços e setores prontos.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  {!confirmClean ? (
                    <button
                      type="button"
                      onClick={() => setConfirmClean(true)}
                      className="bg-[#D60008] px-4 py-2 text-xs font-bold text-white uppercase hover:bg-[#B50006]"
                    >
                      Zerar O.S. e Caixa p/ Começar do Zero
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          resetToCleanWorkspace();
                          setConfirmClean(false);
                          notify('Sistema limpo e pronto para os lançamentos reais da Realize!');
                        }}
                        className="bg-[#990006] px-4 py-2 text-xs font-bold text-white uppercase"
                      >
                        Confirmar Limpeza Total
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClean(false)}
                        className="border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-700"
                      >
                        Cancelar
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      restoreDemoWorkspace();
                      notify('Dados de demonstração da Realize restaurados.');
                    }}
                    className="flex items-center gap-1.5 border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Recarregar Exemplo Realize
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
