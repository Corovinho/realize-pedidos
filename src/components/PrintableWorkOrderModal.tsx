import React, { useState } from 'react';
import { Eye, EyeOff, MapPin, Printer, X } from 'lucide-react';
import { ServiceOrder } from '../types/domain';
import { useRealize } from '../store/RealizeContext';
import {
  CATEGORY_LABELS,
  formatAreaM2,
  formatCurrency,
  formatDateBR,
  formatDimensions,
  PRIORITY_LABELS,
  SECTOR_LABELS,
  STAGE_LABELS,
} from '../utils/formatters';

export interface PrintableWorkOrderModalProps {
  order: ServiceOrder | null;
  onClose: () => void;
}

export const PrintableWorkOrderModal: React.FC<PrintableWorkOrderModalProps> = ({
  order,
  onClose,
}) => {
  const { state } = useRealize();
  const [hideFinancials, setHideFinancials] = useState<boolean>(true);

  if (!order) return null;

  const assignedOp = state.operators.find((op) => op.id === order.assignedOperatorId);
  const areaM2 = formatAreaM2(order.widthM, order.heightM, order.quantity);
  const remaining = Math.max(0, order.totalPrice - order.amountPaid);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-6 overflow-y-auto print:static print:bg-white print:p-0">
      {/* Dedicated Print Media Rules */}
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #printable-work-order,
          #printable-work-order * {
            visibility: visible !important;
          }
          #printable-work-order {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 12mm !important;
            border: none !important;
            box-shadow: none !important;
          }
          .no-print-toolbar {
            display: none !important;
          }
        }
      `}</style>

      <div className="w-full max-w-3xl bg-white rounded-lg shadow-2xl border border-[#E4E4E0] overflow-hidden my-auto max-h-[94vh] flex flex-col print:max-h-none print:border-none print:shadow-none">
        {/* Top Controls Bar (Hidden on Print) */}
        <div className="no-print-toolbar px-5 py-3.5 bg-[#111111] text-white flex flex-wrap items-center justify-between gap-3 border-b border-neutral-800">
          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer select-none">
            <input
              type="checkbox"
              checked={hideFinancials}
              onChange={(e) => setHideFinancials(e.target.checked)}
              className="w-4 h-4 accent-[#C8102E] rounded cursor-pointer"
            />
            {hideFinancials ? (
              <EyeOff className="w-4 h-4 text-emerald-400" />
            ) : (
              <Eye className="w-4 h-4 text-amber-400" />
            )}
            <span>Ocultar valores financeiros na ficha da produção</span>
          </label>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 text-xs font-bold uppercase tracking-wider bg-[#C8102E] hover:bg-[#a50d25] text-white rounded inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Imprimir / Salvar PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded cursor-pointer"
              title="Fechar visualização"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Sheet */}
        <div className="overflow-y-auto flex-1 bg-neutral-100 p-4 sm:p-6 print:p-0 print:bg-white">
          <div
            id="printable-work-order"
            className="bg-white border-2 border-[#111111] p-6 sm:p-8 text-[#111111] space-y-5 mx-auto"
          >
            {/* Header Block */}
            <div className="flex items-start justify-between border-b-2 border-[#111111] pb-4 gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-widest bg-[#111111] text-white">
                    REALIZE
                  </span>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#525252]">
                    {state.settings.companyName} • {state.settings.city}
                  </span>
                </div>
                <h1 className="text-lg sm:text-xl font-black uppercase tracking-tight mt-1">
                  FICHA TÉCNICA DE ORDEM DE SERVIÇO (CHÃO DE FÁBRICA)
                </h1>
                <p className="text-[11px] font-mono text-[#525252]">
                  {state.settings.instagram} • WhatsApp: (74) 98142-7051 • Emitida em{' '}
                  {formatDateBR(order.createdAt)}
                </p>
              </div>

              <div className="text-right shrink-0 border-2 border-[#111111] px-3.5 py-2 bg-[#F6F6F4]">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#525252]">
                  Nº Ordem
                </div>
                <div className="text-2xl font-mono font-black tracking-tight text-[#111111]">
                  {order.code}
                </div>
                <div className="text-[10px] font-extrabold uppercase mt-0.5 text-[#C8102E]">
                  PRIORIDADE: {PRIORITY_LABELS[order.priority]}
                </div>
              </div>
            </div>

            {/* Primary Meta Grid: Deadline, Sector, Operator, Client */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="border border-[#111111] p-2.5 bg-[#FAFAFA]">
                <div className="text-[10px] font-extrabold uppercase text-[#525252]">
                  Prazo Limite Entrega
                </div>
                <div className="text-base font-mono font-black text-[#111111] mt-0.5">
                  {formatDateBR(order.dueDate)}
                </div>
                <div className="text-[11px] font-mono font-bold text-[#525252]">
                  Horário: {order.dueTime || '17:30'}
                </div>
              </div>

              <div className="border border-[#111111] p-2.5 bg-[#FAFAFA]">
                <div className="text-[10px] font-extrabold uppercase text-[#525252]">
                  Setor Principal
                </div>
                <div className="text-sm font-black text-[#111111] mt-0.5">
                  {SECTOR_LABELS[order.sector]}
                </div>
                <div className="text-[11px] text-[#525252]">{STAGE_LABELS[order.stage]}</div>
              </div>

              <div className="border border-[#111111] p-2.5 bg-[#FAFAFA]">
                <div className="text-[10px] font-extrabold uppercase text-[#525252]">
                  Operador Responsável
                </div>
                <div className="text-sm font-black text-[#111111] mt-0.5">
                  {assignedOp ? assignedOp.name : 'Equipe Produção'}
                </div>
                <div className="text-[11px] text-[#525252]">
                  {CATEGORY_LABELS[order.category]}
                </div>
              </div>

              <div className="border border-[#111111] p-2.5 bg-[#FAFAFA]">
                <div className="text-[10px] font-extrabold uppercase text-[#525252]">
                  Cliente / Identificação
                </div>
                <div className="text-sm font-black text-[#111111] mt-0.5 break-words leading-snug">
                  {order.clientCompany || order.clientName}
                </div>
                <div className="text-[11px] font-mono text-[#525252]">
                  {order.clientCompany ? order.clientName : order.clientPhone}
                </div>
              </div>
            </div>

            {/* Huge Shop-Floor Dimensions Banner */}
            <div className="border-2 border-[#111111] p-4 bg-[#F6F6F4] flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#525252]">
                  Serviço a Executar
                </div>
                <div className="text-base sm:text-lg font-black text-[#111111]">
                  {order.title}
                </div>
              </div>

              <div className="text-left sm:text-right font-mono tabular-nums">
                <div className="text-[10px] font-sans font-extrabold uppercase tracking-wider text-[#525252]">
                  Medidas de Corte / Impressão & Quantidade
                </div>
                <div className="text-xl sm:text-2xl font-black text-[#111111]">
                  {formatDimensions(order.widthM, order.heightM)} × {order.quantity} un
                  {areaM2 > 0 && (
                    <span className="text-base font-extrabold text-[#525252] ml-2">
                      ({areaM2.toFixed(2).replace('.', ',')} m²)
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Material, Finishing, Installation Address & Notes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="border border-[#111111] p-3">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#525252] mb-1">
                  Substrato / Material Especificado
                </div>
                <div className="font-bold text-sm text-[#111111] leading-snug">
                  {order.materialSpec}
                </div>
              </div>

              <div className="border border-[#111111] p-3">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#525252] mb-1">
                  Acabamento / Iluminação / Fixação
                </div>
                <div className="font-bold text-sm text-[#111111] leading-snug">
                  {order.finishingSpec}
                </div>
              </div>
            </div>

            {(order.installationAddress || order.notes) && (
              <div className="space-y-2 text-xs">
                {order.installationAddress && (
                  <div className="border border-[#111111] p-3 bg-[#FAFAFA] flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-[#111111] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-extrabold uppercase">
                        Endereço de Instalação Externa:{' '}
                      </span>
                      <span className="font-semibold">{order.installationAddress}</span>
                    </div>
                  </div>
                )}
                {order.notes && (
                  <div className="border border-[#111111] p-3 bg-[#FAFAFA]">
                    <span className="font-extrabold uppercase">
                      Observações Técnicas / Expedição:{' '}
                    </span>
                    <span className="font-semibold">{order.notes}</span>
                  </div>
                )}
              </div>
            )}

            {/* Physical POP Checklist */}
            <div className="border-2 border-[#111111] p-4 space-y-2.5">
              <div className="flex items-center justify-between border-b border-[#111111] pb-1.5">
                <span className="text-xs font-black uppercase tracking-wider">
                  Checklist Obrigatório de Produção & Qualidade (POP Realize)
                </span>
                <span className="text-[11px] font-mono font-bold text-[#525252]">
                  Assinalar à caneta cada etapa concluída
                </span>
              </div>

              <div className="space-y-2 pt-1">
                {order.checklist.map((item, index) => (
                  <div
                    key={item.id}
                    className="flex items-start gap-3 text-xs sm:text-sm py-1 border-b border-dashed border-neutral-300 last:border-none"
                  >
                    <span className="font-mono font-black text-base leading-none select-none">
                      {item.done ? '[ ✓ ]' : '[   ]'}
                    </span>
                    <span className="font-semibold text-[#111111]">
                      {index + 1}. {item.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Optional Financial Summary (ONLY when owner explicitly unchecks hideFinancials) */}
            {!hideFinancials && (
              <div className="border border-[#111111] p-3 bg-[#FAFAFA] flex flex-wrap items-center justify-between gap-4 text-xs font-mono">
                <div>
                  <span className="font-sans font-bold uppercase text-[#525252]">
                    Valor Total O.S.:{' '}
                  </span>
                  <strong className="text-sm">{formatCurrency(order.totalPrice)}</strong>
                </div>
                <div>
                  <span className="font-sans font-bold uppercase text-[#525252]">
                    Sinal / Pago:{' '}
                  </span>
                  <strong className="text-sm">{formatCurrency(order.amountPaid)}</strong>
                </div>
                <div>
                  <span className="font-sans font-bold uppercase text-[#525252]">
                    Saldo a Receber na Entrega:{' '}
                  </span>
                  <strong className="text-sm">
                    {remaining > 0 ? formatCurrency(remaining) : '100% QUITADO'}
                  </strong>
                </div>
              </div>
            )}

            {/* Physical Signature Lines */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-8 text-center text-[11px]">
              <div className="border-t border-[#111111] pt-1.5">
                <div className="font-extrabold uppercase">Responsável Execução</div>
                <div className="text-[#525252]">
                  {assignedOp ? assignedOp.name : SECTOR_LABELS[order.sector]}
                </div>
              </div>
              <div className="border-t border-[#111111] pt-1.5">
                <div className="font-extrabold uppercase">Conferência Qualidade Realize</div>
                <div className="text-[#525252]">Medidas, Acabamento & Limpeza</div>
              </div>
              <div className="border-t border-[#111111] pt-1.5">
                <div className="font-extrabold uppercase">Recebimento / Instalação</div>
                <div className="text-[#525252]">Data: ____/____/______ • Assinatura</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
