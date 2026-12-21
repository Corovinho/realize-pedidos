import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  CatalogPreset,
  ChecklistItem,
  OrderPriority,
  OrderStage,
  PaymentMethod,
  ProductionSector,
  ServiceCategory,
  ServiceOrder,
} from '../types/domain';
import { useRealize } from '../store/RealizeContext';
import {
  addDaysISO,
  CATEGORY_LABELS,
  formatAreaM2,
  formatCurrency,
  getTodayISO,
  PAYMENT_METHOD_LABELS,
  PRIORITY_LABELS,
  SECTOR_LABELS,
  STAGE_LABELS,
  STAGE_ORDER,
} from '../utils/formatters';

export interface NewOrderModalProps {
  isOpen: boolean;
  editOrder?: ServiceOrder | null;
  onClose: () => void;
}

export const NewOrderModal: React.FC<NewOrderModalProps> = ({
  isOpen,
  editOrder,
  onClose,
}) => {
  const { state, addOrder, updateOrder } = useRealize();
  const isEditing = Boolean(editOrder);

  const [selectedPresetId, setSelectedPresetId] = useState<string>('');
  const [clientName, setClientName] = useState('');
  const [clientCompany, setClientCompany] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [title, setTitle] = useState('');

  const [category, setCategory] = useState<ServiceCategory>('fachadas_acm');
  const [sector, setSector] = useState<ProductionSector>('serralheria_acm');
  const [assignedOperatorId, setAssignedOperatorId] = useState<string>(
    state.operators[0]?.id || ''
  );
  const [stage, setStage] = useState<OrderStage>('aguardando_sinal');
  const [priority, setPriority] = useState<OrderPriority>('normal');
  const [dueDate, setDueDate] = useState<string>(addDaysISO(getTodayISO(), 3));
  const [dueTime, setDueTime] = useState<string>('17:30');

  // Dimensions & Pricing Calculator
  const [pricingUnit, setPricingUnit] = useState<'m2' | 'unidade' | 'projeto'>('m2');
  const [dimUnit, setDimUnit] = useState<'m' | 'cm'>('m');
  const [widthInput, setWidthInput] = useState<string>('3.00');
  const [heightInput, setHeightInput] = useState<string>('1.20');
  const [quantity, setQuantity] = useState<number>(1);

  const [unitReferencePrice, setUnitReferencePrice] = useState<number>(480);
  const [minReferencePrice, setMinReferencePrice] = useState<number>(0);
  const [costRatio, setCostRatio] = useState<number>(0.32);

  const [totalPrice, setTotalPrice] = useState<number>(1800);
  const [autoSyncPrice, setAutoSyncPrice] = useState<boolean>(true);
  const [estimatedMaterialCost, setEstimatedMaterialCost] = useState<number>(648);
  const [autoSyncCost, setAutoSyncCost] = useState<boolean>(true);

  // Down payment (50% Signal Rule)
  const [depositMode, setDepositMode] = useState<'none' | 'half' | 'full' | 'custom'>('half');
  const [customDepositPaid, setCustomDepositPaid] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');

  // Technical Specs & Checklist
  const [materialSpec, setMaterialSpec] = useState('');
  const [finishingSpec, setFinishingSpec] = useState('');
  const [installationAddress, setInstallationAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [checklistItems, setChecklistItems] = useState<ChecklistItem[]>([]);
  const [newChecklistStep, setNewChecklistStep] = useState('');
  const [formError, setFormError] = useState<string>('');

  // Reset or populate when modal opens
  useEffect(() => {
    if (!isOpen) return;
    setFormError('');

    if (editOrder) {
      setSelectedPresetId('');
      setClientName(editOrder.clientName);
      setClientCompany(editOrder.clientCompany || '');
      setClientPhone(editOrder.clientPhone);
      setTitle(editOrder.title);
      setCategory(editOrder.category);
      setSector(editOrder.sector);
      setAssignedOperatorId(editOrder.assignedOperatorId || state.operators[0]?.id || '');
      setStage(editOrder.stage);
      setPriority(editOrder.priority);
      setDueDate(editOrder.dueDate);
      setDueTime(editOrder.dueTime || '17:30');
      setPricingUnit(editOrder.pricingUnit);

      if (editOrder.widthM && editOrder.heightM) {
        const useCm = editOrder.widthM < 1 && editOrder.heightM < 1;
        setDimUnit(useCm ? 'cm' : 'm');
        setWidthInput(
          useCm ? String(Math.round(editOrder.widthM * 100)) : String(editOrder.widthM)
        );
        setHeightInput(
          useCm ? String(Math.round(editOrder.heightM * 100)) : String(editOrder.heightM)
        );
      } else {
        setDimUnit('m');
        setWidthInput('');
        setHeightInput('');
      }

      setQuantity(editOrder.quantity || 1);
      setTotalPrice(editOrder.totalPrice);
      setEstimatedMaterialCost(editOrder.estimatedMaterialCost);
      setAutoSyncPrice(false);
      setAutoSyncCost(false);

      setMaterialSpec(editOrder.materialSpec);
      setFinishingSpec(editOrder.finishingSpec);
      setInstallationAddress(editOrder.installationAddress || '');
      setNotes(editOrder.notes || '');
      setChecklistItems(editOrder.checklist.map((item) => ({ ...item })));
      setNewChecklistStep('');
    } else {
      const defaultPreset = state.presets[0];
      setClientName('');
      setClientCompany('');
      setClientPhone('');
      setPriority('normal');
      setDueDate(addDaysISO(getTodayISO(), 3));
      setDueTime('17:30');
      setDimUnit('m');
      setWidthInput('3.00');
      setHeightInput('1.20');
      setQuantity(1);
      setDepositMode('half');
      setCustomDepositPaid(0);
      setPaymentMethod('pix');
      setStage('fila_producao');
      setInstallationAddress('');
      setNotes('');
      setNewChecklistStep('');
      setAutoSyncPrice(true);
      setAutoSyncCost(true);

      if (defaultPreset) {
        applyPreset(defaultPreset, '3.00', '1.20', 'm', 1, true);
      } else {
        setSelectedPresetId('');
        setTitle('');
        setMaterialSpec('');
        setFinishingSpec('');
        setChecklistItems([]);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editOrder]);

  const parseNumeric = (raw: string): number => {
    if (!raw) return 0;
    const normalized = raw.replace(',', '.').trim();
    const n = parseFloat(normalized);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  };

  const widthM = useMemo(() => {
    const val = parseNumeric(widthInput);
    if (val <= 0) return undefined;
    return dimUnit === 'cm' ? Number((val / 100).toFixed(4)) : val;
  }, [widthInput, dimUnit]);

  const heightM = useMemo(() => {
    const val = parseNumeric(heightInput);
    if (val <= 0) return undefined;
    return dimUnit === 'cm' ? Number((val / 100).toFixed(4)) : val;
  }, [heightInput, dimUnit]);

  const totalAreaM2 = useMemo(() => {
    return formatAreaM2(widthM, heightM, quantity);
  }, [widthM, heightM, quantity]);

  const suggestedPrice = useMemo(() => {
    let raw = 0;
    if (pricingUnit === 'm2') {
      const area = totalAreaM2 > 0 ? totalAreaM2 : 1;
      raw = area * unitReferencePrice;
    } else if (pricingUnit === 'unidade') {
      raw = Math.max(1, quantity) * unitReferencePrice;
    } else {
      raw = unitReferencePrice * Math.max(1, quantity);
    }
    return Math.round(Math.max(minReferencePrice, raw));
  }, [pricingUnit, totalAreaM2, quantity, unitReferencePrice, minReferencePrice]);

  useEffect(() => {
    if (autoSyncPrice && !isEditing) {
      setTotalPrice(suggestedPrice);
      if (autoSyncCost) {
        setEstimatedMaterialCost(Math.round(suggestedPrice * costRatio));
      }
    }
  }, [suggestedPrice, autoSyncPrice, autoSyncCost, costRatio, isEditing]);

  const applyPreset = (
    preset: CatalogPreset,
    wStr = widthInput,
    hStr = heightInput,
    dUnit = dimUnit,
    qty = quantity,
    forceTitle = false
  ) => {
    setSelectedPresetId(preset.id);
    if (forceTitle || !title.trim() || state.presets.some((p) => p.name === title.trim())) {
      setTitle(preset.name);
    }
    setCategory(preset.category);
    setSector(preset.defaultSector);

    const sectorOp = state.operators.find(
      (op) => op.sector === preset.defaultSector && op.active
    );
    if (sectorOp) {
      setAssignedOperatorId(sectorOp.id);
    }

    setPricingUnit(preset.pricingUnit);
    setUnitReferencePrice(preset.defaultUnitPrice);
    setMinReferencePrice(preset.minimumPrice);
    setCostRatio(preset.estimatedCostRatio);
    setMaterialSpec(preset.defaultMaterialSpec);
    setFinishingSpec(preset.defaultFinishingSpec);
    setChecklistItems(
      preset.defaultChecklist.map((label, idx) => ({
        id: `tmp-chk-${Date.now()}-${idx}`,
        label,
        done: false,
      }))
    );

    let nextQty = qty;
    let nextWStr = wStr;
    let nextHStr = hStr;
    let nextDUnit = dUnit;

    if (preset.id === 'preset-cakeboard-mdf-laser' && qty < 10) {
      nextQty = 30;
      nextDUnit = 'cm';
      nextWStr = '28';
      nextHStr = '28';
      setQuantity(nextQty);
      setDimUnit('cm');
      setWidthInput('28');
      setHeightInput('28');
    } else if (preset.pricingUnit === 'unidade' && dUnit === 'm' && parseNumeric(wStr) >= 2) {
      nextDUnit = 'cm';
      nextWStr = '30';
      nextHStr = '20';
      setDimUnit('cm');
      setWidthInput('30');
      setHeightInput('20');
    }

    const wNum = parseNumeric(nextWStr);
    const hNum = parseNumeric(nextHStr);
    const wMeters = nextDUnit === 'cm' ? wNum / 100 : wNum;
    const hMeters = nextDUnit === 'cm' ? hNum / 100 : hNum;
    const area = formatAreaM2(wMeters || undefined, hMeters || undefined, nextQty);

    let calc = 0;
    if (preset.pricingUnit === 'm2') {
      calc = (area > 0 ? area : 1) * preset.defaultUnitPrice;
    } else {
      calc = Math.max(1, nextQty) * preset.defaultUnitPrice;
    }
    const finalPrice = Math.round(Math.max(preset.minimumPrice, calc));
    setTotalPrice(finalPrice);
    setEstimatedMaterialCost(Math.round(finalPrice * preset.estimatedCostRatio));
    setAutoSyncPrice(true);
    setAutoSyncCost(true);
  };

  const handleToggleDimUnit = (nextUnit: 'm' | 'cm') => {
    if (nextUnit === dimUnit) return;
    const wVal = parseNumeric(widthInput);
    const hVal = parseNumeric(heightInput);
    if (nextUnit === 'cm') {
      setWidthInput(wVal > 0 ? String(Math.round(wVal * 100)) : '');
      setHeightInput(hVal > 0 ? String(Math.round(hVal * 100)) : '');
    } else {
      setWidthInput(wVal > 0 ? (wVal / 100).toFixed(2) : '');
      setHeightInput(hVal > 0 ? (hVal / 100).toFixed(2) : '');
    }
    setDimUnit(nextUnit);
  };

  const handleSectorChange = (nextSector: ProductionSector) => {
    setSector(nextSector);
    const matchingOp = state.operators.find((op) => op.sector === nextSector && op.active);
    if (matchingOp) {
      setAssignedOperatorId(matchingOp.id);
    }
  };

  const requiredPercent = state.settings.requireDepositPercent || 50;
  const halfDepositValue = useMemo(
    () => Number(((totalPrice * requiredPercent) / 100).toFixed(2)),
    [totalPrice, requiredPercent]
  );

  const effectiveInitialDeposit = useMemo(() => {
    if (isEditing) return editOrder?.amountPaid || 0;
    if (depositMode === 'none') return 0;
    if (depositMode === 'half') return halfDepositValue;
    if (depositMode === 'full') return totalPrice;
    return Math.max(0, Math.min(totalPrice, Number(customDepositPaid) || 0));
  }, [isEditing, editOrder, depositMode, halfDepositValue, totalPrice, customDepositPaid]);

  const handleDepositModeSelect = (mode: 'none' | 'half' | 'full' | 'custom') => {
    setDepositMode(mode);
    if (mode === 'none' && stage === 'fila_producao') {
      setStage('aguardando_sinal');
    } else if ((mode === 'half' || mode === 'full') && stage === 'aguardando_sinal') {
      setStage('fila_producao');
    }
  };

  const grossMarginValue = totalPrice - estimatedMaterialCost;
  const grossMarginPercent =
    totalPrice > 0 ? Math.round((grossMarginValue / totalPrice) * 100) : 0;

  const isEnteringProductionWithoutDeposit =
    ['fila_producao', 'em_execucao', 'acabamento_instalacao'].includes(stage) &&
    effectiveInitialDeposit < totalPrice * ((requiredPercent - 5) / 100) &&
    totalPrice > 0;

  const handleAddChecklistStep = () => {
    const trimmed = newChecklistStep.trim();
    if (!trimmed) return;
    setChecklistItems((prev) => [
      ...prev,
      { id: `chk-${Date.now()}-${prev.length}`, label: trimmed, done: false },
    ]);
    setNewChecklistStep('');
  };

  const handleRemoveChecklistStep = (id: string) => {
    setChecklistItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleUpdateChecklistLabel = (id: string, nextLabel: string) => {
    setChecklistItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, label: nextLabel } : item))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim()) {
      setFormError('Informe o nome do cliente para emitir a O.S.');
      return;
    }
    if (!title.trim()) {
      setFormError('Informe o título / descrição principal do serviço.');
      return;
    }

    const cleanPrice = Math.max(0, Number(totalPrice) || 0);
    const cleanCost = Math.max(0, Number(estimatedMaterialCost) || 0);
    const cleanQty = Math.max(1, Math.round(Number(quantity) || 1));

    if (isEditing && editOrder) {
      updateOrder(editOrder.id, {
        dueDate,
        dueTime,
        clientName: clientName.trim(),
        clientCompany: clientCompany.trim() || undefined,
        clientPhone: clientPhone.trim(),
        title: title.trim(),
        category,
        sector,
        assignedOperatorId,
        stage,
        priority,
        pricingUnit,
        widthM,
        heightM,
        quantity: cleanQty,
        materialSpec: materialSpec.trim(),
        finishingSpec: finishingSpec.trim(),
        installationAddress: installationAddress.trim() || undefined,
        notes: notes.trim() || undefined,
        checklist: checklistItems.filter((c) => c.label.trim().length > 0),
        totalPrice: cleanPrice,
        estimatedMaterialCost: cleanCost,
      });
    } else {
      addOrder({
        dueDate,
        dueTime,
        clientName: clientName.trim(),
        clientCompany: clientCompany.trim() || undefined,
        clientPhone: clientPhone.trim(),
        title: title.trim(),
        category,
        sector,
        assignedOperatorId,
        stage,
        priority,
        pricingUnit,
        widthM,
        heightM,
        quantity: cleanQty,
        materialSpec: materialSpec.trim() || 'Conforme padrão técnico Realize',
        finishingSpec: finishingSpec.trim() || 'Acabamento revisado p/ entrega',
        installationAddress: installationAddress.trim() || undefined,
        notes: notes.trim() || undefined,
        checklistLabels: checklistItems.map((c) => c.label),
        totalPrice: cleanPrice,
        estimatedMaterialCost: cleanCost,
        initialDepositPaid: effectiveInitialDeposit,
        initialPaymentMethod: paymentMethod,
      });
    }

    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-5 overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-white border border-[#E4E4E0] rounded-lg shadow-2xl overflow-hidden my-auto max-h-[94vh] flex flex-col">
        {/* Top Industrial Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#111111] text-white border-b border-[#262626]">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center px-2 py-0.5 text-xs font-mono font-bold tracking-wider uppercase bg-[#C8102E] text-white rounded">
              {isEditing && editOrder ? editOrder.code : `NOVA OS-${state.settings.nextOrderNumber}`}
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-bold tracking-tight">
                {isEditing
                  ? 'Editar Ordem de Serviço & Ficha Técnica'
                  : 'Abertura Rápida de O.S. (15 Segundos)'}
              </h2>
              <p className="text-[11px] text-neutral-400">
                Realize Comunicação Visual — Cálculo m², Custo, Sinal 50% e POP de Produção
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded transition-colors cursor-pointer"
            title="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-5 flex-1 bg-[#F6F6F4]">
          {formError && (
            <div className="flex items-center gap-2 px-3.5 py-2.5 bg-red-50 border border-red-300 text-red-800 text-xs font-medium rounded">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* 1. Quick Preset Bar */}
          <div className="bg-white border border-[#E4E4E0] rounded-md p-3.5">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#525252] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#C8102E]" />
                1. Preencher pelo Catálogo Realize (Auto-configura Setor, Preço, Insumo e Checklist)
              </span>
              <span className="text-[11px] text-neutral-400 hidden sm:inline">
                1 clique preenche a ficha técnica
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {state.presets.map((preset) => {
                const active = selectedPresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      applyPreset(preset, widthInput, heightInput, dimUnit, quantity, true)
                    }
                    className={`px-2.5 py-1.5 text-xs font-medium rounded border transition-all cursor-pointer text-left ${
                      active
                        ? 'bg-[#C8102E] text-white border-[#C8102E] shadow-xs'
                        : 'bg-[#FAFAFA] text-[#111111] border-[#E4E4E0] hover:border-neutral-400 hover:bg-neutral-100'
                    }`}
                  >
                    <span>{preset.name}</span>
                    <span
                      className={`ml-1.5 font-mono text-[10px] ${
                        active ? 'text-red-100' : 'text-neutral-500'
                      }`}
                    >
                      {formatCurrency(preset.defaultUnitPrice)}/
                      {preset.pricingUnit === 'm2'
                        ? 'm²'
                        : preset.pricingUnit === 'unidade'
                        ? 'un'
                        : 'proj'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Client & Deadline Grid */}
          <div className="bg-white border border-[#E4E4E0] rounded-md p-4 space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525252] mb-1">
                  Nome do Cliente *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Dra. Camila / Sr. Raimundo"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D4D4D0] rounded focus:outline-none focus:border-[#C8102E]"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525252] mb-1">
                  Empresa / Loja (Opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ex: Clínica Orion / Ótica Prime"
                  value={clientCompany}
                  onChange={(e) => setClientCompany(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D4D4D0] rounded focus:outline-none focus:border-[#C8102E]"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525252] mb-1">
                  WhatsApp do Cliente
                </label>
                <input
                  type="text"
                  placeholder="(74) 99999-0000"
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#D4D4D0] rounded focus:outline-none focus:border-[#C8102E]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-6">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525252] mb-1">
                  Título do Serviço na O.S. *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Fachada em ACM Preto Fosco + Letra Caixa LED"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-medium bg-white border border-[#D4D4D0] rounded focus:outline-none focus:border-[#C8102E]"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525252] mb-1">
                  Prazo de Entrega
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-2.5 py-2 text-sm font-mono bg-white border border-[#D4D4D0] rounded focus:outline-none focus:border-[#C8102E]"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525252] mb-1">
                  Horário / Prioridade
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="time"
                    value={dueTime}
                    onChange={(e) => setDueTime(e.target.value)}
                    className="w-24 px-2 py-2 text-xs font-mono bg-white border border-[#D4D4D0] rounded focus:outline-none focus:border-[#C8102E]"
                  />
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as OrderPriority)}
                    className="flex-1 px-2 py-2 text-xs font-bold bg-white border border-[#D4D4D0] rounded focus:outline-none focus:border-[#C8102E]"
                  >
                    {(['normal', 'alta', 'urgente'] as OrderPriority[]).map((p) => (
                      <option key={p} value={p}>
                        {PRIORITY_LABELS[p]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-1">
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525252] mb-1">
                  Categoria
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ServiceCategory)}
                  className="w-full px-2.5 py-2 text-xs font-medium bg-white border border-[#D4D4D0] rounded focus:outline-none focus:border-[#C8102E]"
                >
                  {(Object.keys(CATEGORY_LABELS) as ServiceCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525252] mb-1">
                  Setor de Produção
                </label>
                <select
                  value={sector}
                  onChange={(e) => handleSectorChange(e.target.value as ProductionSector)}
                  className="w-full px-2.5 py-2 text-xs font-medium bg-white border border-[#D4D4D0] rounded focus:outline-none focus:border-[#C8102E]"
                >
                  {(Object.keys(SECTOR_LABELS) as ProductionSector[]).map((sec) => (
                    <option key={sec} value={sec}>
                      {SECTOR_LABELS[sec]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525252] mb-1">
                  Operador Responsável
                </label>
                <select
                  value={assignedOperatorId}
                  onChange={(e) => setAssignedOperatorId(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs font-medium bg-white border border-[#D4D4D0] rounded focus:outline-none focus:border-[#C8102E]"
                >
                  {state.operators.map((op) => (
                    <option key={op.id} value={op.id}>
                      {op.name} ({SECTOR_LABELS[op.sector]})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* 3. Live m² Calculator, Cost & 50% Deposit Rule */}
          <div className="bg-white border border-[#E4E4E0] border-l-4 border-l-[#C8102E] rounded-md p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#111111] flex items-center gap-1.5">
                <Calculator className="w-4 h-4 text-[#C8102E]" />
                2. Calculadora de Medidas (m²), Margem & Regra de Sinal {requiredPercent}%
              </span>
              <div className="flex items-center gap-1 bg-[#F6F6F4] p-0.5 rounded border border-[#E4E4E0]">
                <button
                  type="button"
                  onClick={() => handleToggleDimUnit('m')}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded cursor-pointer ${
                    dimUnit === 'm'
                      ? 'bg-[#111111] text-white'
                      : 'text-[#525252] hover:text-[#111111]'
                  }`}
                >
                  Metros (m)
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleDimUnit('cm')}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded cursor-pointer ${
                    dimUnit === 'cm'
                      ? 'bg-[#111111] text-white'
                      : 'text-[#525252] hover:text-[#111111]'
                  }`}
                >
                  Centímetros (cm)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-12 gap-3 items-end">
              <div className="col-span-1 sm:col-span-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525252] mb-1">
                  Cobrança
                </label>
                <select
                  value={pricingUnit}
                  onChange={(e) =>
                    setPricingUnit(e.target.value as 'm2' | 'unidade' | 'projeto')
                  }
                  className="w-full px-2 py-2 text-xs font-bold bg-white border border-[#D4D4D0] rounded"
                >
                  <option value="m2">Por m²</option>
                  <option value="unidade">Unidade</option>
                  <option value="projeto">Projeto</option>
                </select>
              </div>

              <div className="col-span-1 sm:col-span-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525252] mb-1">
                  Largura ({dimUnit})
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder={dimUnit === 'm' ? '5.00' : '50'}
                  value={widthInput}
                  onChange={(e) => setWidthInput(e.target.value)}
                  className="w-full px-2.5 py-2 text-sm font-mono bg-white border border-[#D4D4D0] rounded focus:outline-none focus:border-[#C8102E]"
                />
              </div>

              <div className="col-span-1 sm:col-span-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525252] mb-1">
                  Altura ({dimUnit})
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder={dimUnit === 'm' ? '2.00' : '30'}
                  value={heightInput}
                  onChange={(e) => setHeightInput(e.target.value)}
                  className="w-full px-2.5 py-2 text-sm font-mono bg-white border border-[#D4D4D0] rounded focus:outline-none focus:border-[#C8102E]"
                />
              </div>

              <div className="col-span-1 sm:col-span-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525252] mb-1">
                  Quant.
                </label>
                <input
                  type="number"
                  min={1}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full px-2.5 py-2 text-sm font-mono bg-white border border-[#D4D4D0] rounded focus:outline-none focus:border-[#C8102E]"
                />
              </div>

              <div className="col-span-2 sm:col-span-4 bg-[#F6F6F4] border border-[#E4E4E0] rounded px-3 py-2 flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-bold uppercase text-[#525252]">
                    Área Total Calculada
                  </div>
                  <div className="text-base font-mono font-bold text-[#111111] tabular-nums">
                    {totalAreaM2 > 0
                      ? `${totalAreaM2.toFixed(2).replace('.', ',')} m²`
                      : `${quantity} unid.`}
                  </div>
                </div>
                {suggestedPrice > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setTotalPrice(suggestedPrice);
                      setEstimatedMaterialCost(Math.round(suggestedPrice * costRatio));
                      setAutoSyncPrice(true);
                    }}
                    className="text-right cursor-pointer group"
                    title="Clique para aplicar o valor sugerido da tabela"
                  >
                    <div className="text-[10px] uppercase text-neutral-500 group-hover:text-[#C8102E]">
                      Sugerido Tabela
                    </div>
                    <div className="text-xs font-mono font-bold text-[#525252] group-hover:text-[#C8102E] underline decoration-dotted">
                      {formatCurrency(suggestedPrice)}
                    </div>
                  </button>
                )}
              </div>
            </div>

            {/* Price, Cost & Live Margin */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end pt-1">
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#111111] mb-1">
                  Valor Final Fechado (R$) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  value={totalPrice}
                  onChange={(e) => {
                    const nextVal = Number(e.target.value) || 0;
                    setTotalPrice(nextVal);
                    setAutoSyncPrice(false);
                    if (autoSyncCost) {
                      setEstimatedMaterialCost(Math.round(nextVal * costRatio));
                    }
                  }}
                  className="w-full px-3 py-2 text-base font-mono font-bold text-[#111111] bg-white border-2 border-[#111111] rounded focus:outline-none focus:border-[#C8102E] tabular-nums"
                />
              </div>

              <div className="sm:col-span-4">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525252] mb-1">
                  Custo Estimado Insumos (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  value={estimatedMaterialCost}
                  onChange={(e) => {
                    setEstimatedMaterialCost(Number(e.target.value) || 0);
                    setAutoSyncCost(false);
                  }}
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#D4D4D0] rounded focus:outline-none focus:border-[#C8102E] tabular-nums"
                />
              </div>

              <div className="sm:col-span-4">
                <div
                  className={`px-3 py-2 rounded border flex items-center justify-between ${
                    grossMarginPercent >= 55
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : grossMarginPercent >= 35
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-red-50 border-red-200 text-red-900'
                  }`}
                >
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider">
                      Margem Bruta O.S.
                    </div>
                    <div className="text-sm font-mono font-bold tabular-nums">
                      {formatCurrency(grossMarginValue)}
                    </div>
                  </div>
                  <span className="px-2 py-1 text-xs font-mono font-extrabold rounded bg-white/80 border border-current/20 tabular-nums">
                    {grossMarginPercent}%
                  </span>
                </div>
              </div>
            </div>

            {/* Stage + 50% Deposit Confirmation */}
            <div className="pt-2 border-t border-[#E4E4E0] space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525252] mb-1">
                    Etapa Inicial da O.S.
                  </label>
                  <select
                    value={stage}
                    onChange={(e) => setStage(e.target.value as OrderStage)}
                    className="w-full px-2.5 py-2 text-xs font-bold bg-white border border-[#D4D4D0] rounded focus:outline-none focus:border-[#C8102E]"
                  >
                    {STAGE_ORDER.map((st) => (
                      <option key={st} value={st}>
                        {STAGE_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>

                {!isEditing ? (
                  <div className="sm:col-span-8">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525252] mb-1">
                      Recebeu Sinal de {requiredPercent}% agora? (Lança automático no Caixa)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDepositModeSelect('half')}
                        className={`px-3 py-2 text-xs font-bold rounded border cursor-pointer flex items-center gap-1.5 ${
                          depositMode === 'half'
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-white text-[#111111] border-[#D4D4D0] hover:bg-neutral-50'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Sinal {requiredPercent}% ({formatCurrency(halfDepositValue)})
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDepositModeSelect('none')}
                        className={`px-2.5 py-2 text-xs font-bold rounded border cursor-pointer ${
                          depositMode === 'none'
                            ? 'bg-[#111111] text-white border-[#111111]'
                            : 'bg-white text-[#525252] border-[#D4D4D0] hover:bg-neutral-50'
                        }`}
                      >
                        R$ 0 (Aguardar PIX)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDepositModeSelect('full')}
                        className={`px-2.5 py-2 text-xs font-bold rounded border cursor-pointer ${
                          depositMode === 'full'
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-white text-[#525252] border-[#D4D4D0] hover:bg-neutral-50'
                        }`}
                      >
                        100% Quitado
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCustomDepositPaid(halfDepositValue);
                          handleDepositModeSelect('custom');
                        }}
                        className={`px-2.5 py-2 text-xs font-bold rounded border cursor-pointer ${
                          depositMode === 'custom'
                            ? 'bg-[#111111] text-white border-[#111111]'
                            : 'bg-white text-[#525252] border-[#D4D4D0] hover:bg-neutral-50'
                        }`}
                      >
                        Outro Valor
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="sm:col-span-8 bg-[#F6F6F4] border border-[#E4E4E0] rounded px-3 py-2 flex items-center justify-between text-xs">
                    <div>
                      <span className="text-[#525252] font-medium">Já recebido nesta O.S.: </span>
                      <span className="font-mono font-bold text-emerald-700">
                        {formatCurrency(editOrder?.amountPaid || 0)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#525252] font-medium">Saldo restante: </span>
                      <span className="font-mono font-bold text-[#C8102E]">
                        {formatCurrency(Math.max(0, totalPrice - (editOrder?.amountPaid || 0)))}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {!isEditing && depositMode !== 'none' && (
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center bg-emerald-50/70 border border-emerald-200 rounded p-2.5">
                  {depositMode === 'custom' && (
                    <div className="sm:col-span-4">
                      <label className="block text-[10px] font-bold uppercase text-emerald-900 mb-0.5">
                        Valor Recebido Agora (R$)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        max={totalPrice}
                        value={customDepositPaid}
                        onChange={(e) => setCustomDepositPaid(Number(e.target.value) || 0)}
                        className="w-full px-2.5 py-1.5 text-xs font-mono font-bold bg-white border border-emerald-300 rounded"
                      />
                    </div>
                  )}
                  <div className={depositMode === 'custom' ? 'sm:col-span-4' : 'sm:col-span-5'}>
                    <label className="block text-[10px] font-bold uppercase text-emerald-900 mb-0.5">
                      Meio de Pagamento
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                      className="w-full px-2.5 py-1.5 text-xs font-bold bg-white border border-emerald-300 rounded"
                    >
                      {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
                        <option key={m} value={m}>
                          {PAYMENT_METHOD_LABELS[m]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-4 text-xs text-emerald-900 font-mono">
                    <div>
                      Entrada: <strong>{formatCurrency(effectiveInitialDeposit)}</strong>
                    </div>
                    <div>
                      Restante Entrega:{' '}
                      <strong>
                        {formatCurrency(Math.max(0, totalPrice - effectiveInitialDeposit))}
                      </strong>
                    </div>
                  </div>
                </div>
              )}

              {isEnteringProductionWithoutDeposit && (
                <div className="flex items-start gap-2.5 p-2.5 bg-amber-50 border border-amber-300 rounded text-amber-900 text-xs">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <strong className="font-bold">
                      Alerta de Regra Financeira ({requiredPercent}% de Sinal):
                    </strong>{' '}
                    Esta O.S. está entrando direto em <strong>{STAGE_LABELS[stage]}</strong> com{' '}
                    <span className="font-mono font-bold">
                      {formatCurrency(effectiveInitialDeposit)}
                    </span>{' '}
                    recebido. Risco de cortar chapa/lona sem cobertura de custo!
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 4. Material, Finishing & Technical POP Checklist */}
          <div className="bg-white border border-[#E4E4E0] rounded-md p-4 space-y-3.5">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#111111]">
              <Layers className="w-4 h-4 text-[#C8102E]" />
              3. Especificação de Chão de Fábrica & Checklist Obrigatório (POP)
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525252] mb-1">
                  Substrato / Material Principal
                </label>
                <input
                  type="text"
                  placeholder="Ex: Chapa ACM 3mm Preto Fosco + Metalon 30x30"
                  value={materialSpec}
                  onChange={(e) => setMaterialSpec(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#D4D4D0] rounded focus:outline-none focus:border-[#C8102E]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525252] mb-1">
                  Acabamento / Fixação / Iluminação
                </label>
                <input
                  type="text"
                  placeholder="Ex: Bainha soldada + ilhós a cada 25cm / Fonte blindada 12V"
                  value={finishingSpec}
                  onChange={(e) => setFinishingSpec(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#D4D4D0] rounded focus:outline-none focus:border-[#C8102E]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525252] mb-1">
                  Endereço de Instalação (Se houver montagem externa)
                </label>
                <input
                  type="text"
                  placeholder="Ex: Av. Adolfo Viana, 412 - Centro, Juazeiro-BA"
                  value={installationAddress}
                  onChange={(e) => setInstallationAddress(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#D4D4D0] rounded focus:outline-none focus:border-[#C8102E]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525252] mb-1">
                  Observações p/ Operador / Expedição
                </label>
                <input
                  type="text"
                  placeholder="Ex: Levar escada extensível 6m / Cliente retira às 16h"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#D4D4D0] rounded focus:outline-none focus:border-[#C8102E]"
                />
              </div>
            </div>

            {/* Editable Checklist */}
            <div className="pt-1">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525252] mb-1.5">
                Checklist Passo a Passo da Equipe ({checklistItems.length} etapas)
              </label>
              <div className="space-y-1.5 mb-2">
                {checklistItems.map((item, idx) => (
                  <div key={item.id} className="flex items-center gap-2">
                    <span className="text-[11px] font-mono font-bold text-neutral-400 w-5 text-right">
                      {idx + 1}.
                    </span>
                    <input
                      type="text"
                      value={item.label}
                      onChange={(e) => handleUpdateChecklistLabel(item.id, e.target.value)}
                      className="flex-1 px-2.5 py-1.5 text-xs bg-[#FAFAFA] border border-[#E4E4E0] rounded focus:outline-none focus:bg-white focus:border-[#C8102E]"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveChecklistStep(item.id)}
                      className="p-1.5 text-neutral-400 hover:text-red-600 rounded cursor-pointer"
                      title="Remover etapa"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Adicionar instrução específica no checklist (Ex: Testar fonte 12V antes de fechar bandeja)..."
                  value={newChecklistStep}
                  onChange={(e) => setNewChecklistStep(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddChecklistStep();
                    }
                  }}
                  className="flex-1 px-3 py-1.5 text-xs bg-white border border-dashed border-[#D4D4D0] rounded focus:outline-none focus:border-[#C8102E]"
                />
                <button
                  type="button"
                  onClick={handleAddChecklistStep}
                  className="px-3 py-1.5 text-xs font-bold bg-neutral-100 hover:bg-neutral-200 text-[#111111] border border-[#D4D4D0] rounded inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Etapa
                </button>
              </div>
            </div>
          </div>

          {/* Sticky Footer Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#525252] bg-white border border-[#D4D4D0] rounded hover:bg-neutral-100 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white bg-[#C8102E] hover:bg-[#a50d25] rounded shadow-sm cursor-pointer"
            >
              {isEditing ? 'Salvar Alterações da O.S.' : 'Emitir Ordem de Serviço'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
