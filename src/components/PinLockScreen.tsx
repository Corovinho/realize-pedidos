import React, { useCallback, useEffect, useState } from 'react';
import { Delete, Lock, ShieldCheck } from 'lucide-react';
import { RealizeBadgeLogo, RealizeWordmark } from './BrandAssets';

export interface PinLockScreenProps {
  expectedPin: string;
  companyName: string;
  onUnlock: () => void;
}

export const PinLockScreen: React.FC<PinLockScreenProps> = ({
  expectedPin,
  companyName,
  onUnlock,
}) => {
  const normalizedExpected = (expectedPin || '2222').trim();
  const pinLength = normalizedExpected.length >= 4 ? normalizedExpected.length : 4;

  const [enteredPin, setEnteredPin] = useState<string>('');
  const [hasError, setHasError] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');

  const verifyPin = useCallback(
    (candidate: string) => {
      if (candidate === normalizedExpected) {
        setHasError(false);
        setErrorMessage('');
        onUnlock();
      } else {
        setHasError(true);
        setErrorMessage('PIN INCORRETO — VERIFIQUE E TENTE NOVAMENTE');
        window.setTimeout(() => {
          setEnteredPin('');
          setHasError(false);
        }, 380);
      }
    },
    [normalizedExpected, onUnlock]
  );

  const handleDigit = useCallback(
    (digit: string) => {
      if (hasError) return;
      setErrorMessage('');
      setEnteredPin((prev) => {
        if (prev.length >= pinLength) return prev;
        const next = `${prev}${digit}`;
        if (next.length === pinLength) {
          window.setTimeout(() => verifyPin(next), 80);
        }
        return next;
      });
    },
    [hasError, pinLength, verifyPin]
  );

  const handleBackspace = useCallback(() => {
    if (hasError) return;
    setErrorMessage('');
    setEnteredPin((prev) => prev.slice(0, -1));
  }, [hasError]);

  const handleClear = useCallback(() => {
    setHasError(false);
    setErrorMessage('');
    setEnteredPin('');
  }, []);

  const handleSubmit = useCallback(() => {
    if (!enteredPin) return;
    if (enteredPin.length < pinLength) {
      setHasError(true);
      setErrorMessage(`DIGITE OS ${pinLength} DÍGITOS DO PIN`);
      window.setTimeout(() => setHasError(false), 360);
      return;
    }
    verifyPin(enteredPin);
  }, [enteredPin, pinLength, verifyPin]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        handleDigit(event.key);
      } else if (event.key === 'Backspace') {
        event.preventDefault();
        handleBackspace();
      } else if (event.key === 'Escape' || event.key === 'Delete') {
        event.preventDefault();
        handleClear();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        handleSubmit();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleBackspace, handleClear, handleDigit, handleSubmit]);

  const keypadDigits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-[#F5F5F3] text-[#18181B]">
      {/* Left / Top Brand Panel — Matte Charcoal & Crimson Faceted ACM Storefront */}
      <aside className="relative overflow-hidden bg-[#141416] acm-fascia text-white lg:w-[46%] xl:w-[44%] flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#27272A]">
        {/* Architectural Faceted ACM Polygons (Sharp Industrial Geometry, Zero Blur) */}
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 600 900"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {/* Top Crimson Structural Strip */}
          <polygon points="0,0 600,0 600,6 0,6" fill="#D60008" />
          {/* Subtle ACM Panel Seam Lines */}
          <line x1="0" y1="220" x2="600" y2="220" stroke="#232327" strokeWidth="1" />
          <line x1="0" y1="450" x2="600" y2="450" stroke="#232327" strokeWidth="1" />
          <line x1="300" y1="0" x2="300" y2="700" stroke="#1E1E22" strokeWidth="1" />
          {/* Bottom Faceted Crimson & Deep Burgundy ACM Geometry */}
          <polygon points="0,740 245,675 600,790 600,900 0,900" fill="#8A0005" />
          <polygon points="0,775 335,705 510,900 0,900" fill="#D60008" />
          <polygon points="335,705 600,645 600,900 510,900" fill="#6E0004" />
          <line x1="0" y1="775" x2="335" y2="705" stroke="#FF2A32" strokeOpacity="0.28" strokeWidth="1.5" />
        </svg>

        {/* Top Storefront Header */}
        <div className="relative z-10 px-6 pt-7 pb-6 sm:px-10 lg:px-12 lg:pt-12">
          <div className="inline-flex items-center gap-2 border border-[#2E2E33] bg-[#1A1A1E] px-2.5 py-1 text-[11px] font-mono uppercase tracking-widest text-[#D4D4D8]">
            <span className="inline-block h-2 w-2 bg-[#D60008]" />
            JUAZEIRO-BA • 22+ ANOS DE MERCADO
          </div>

          <div className="mt-7 flex items-center gap-4">
            <RealizeBadgeLogo size={50} />
            <RealizeWordmark theme="dark" size="lg" showSubtitle={true} />
          </div>

          <div className="mt-7 border-l-[3px] border-[#D60008] pl-4">
            <p className="font-display text-lg sm:text-xl font-bold tracking-tight text-white">
              Sua ideia, nossa Realização • Controle Interno
            </p>
            <p className="mt-1.5 text-sm text-[#A1A1AA] leading-relaxed max-w-md">
              Painel central de comando operacional, pauta anti-ociosidade de chão de fábrica,
              ordens de serviço e fluxo financeiro.
            </p>
          </div>
        </div>

        {/* Bottom Storefront Specs */}
        <div className="relative z-10 hidden lg:block px-12 pb-10">
          <div className="bg-[#141416]/95 border border-[#2E2E33] p-4">
            <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#A1A1AA]">
              SETORES INTEGRADOS DA FÁBRICA
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-y-1.5 gap-x-4 text-xs font-medium text-[#E4E4E7]">
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 bg-[#D60008]" />
                Fachadas ACM & Letra Caixa
              </div>
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 bg-[#D60008]" />
                Laser & Router CNC
              </div>
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 bg-[#D60008]" />
                Impressão Digital & Plotter
              </div>
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 bg-[#D60008]" />
                Sinais 50% & Caixa Diário
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Right / Center Tactile Owner PIN Terminal */}
      <main className="flex-1 flex items-center justify-center p-5 sm:p-8 lg:p-12">
        <div className="w-full max-w-[420px] bg-white border border-[#D4D4D8] border-t-[3px] border-t-[#D60008] shadow-[0_1px_2px_rgba(0,0,0,0.06)]">
          {/* Terminal Header */}
          <div className="px-6 pt-6 pb-5 border-b border-[#E4E4E7]">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-[#D60008]">
                <ShieldCheck className="w-3.5 h-3.5 stroke-[2.2]" />
                ACESSO EXCLUSIVO — DIRETORIA / PROPRIETÁRIO
              </span>
              <Lock className="w-4 h-4 text-[#52525B] shrink-0" />
            </div>

            <h1 className="mt-2.5 font-display text-xl font-bold text-[#141416] tracking-tight">
              {companyName || 'Realize Comunicação Visual'}
            </h1>
            <p className="mt-1 text-xs text-[#52525B]">
              Informe o PIN numérico de segurança para liberar o comando e os dados financeiros.
            </p>
          </div>

          {/* 4-Digit Slot Display & Keypad */}
          <div className="p-6">
            {/* PIN Slots */}
            <div
              className={`grid gap-3 ${hasError ? 'animate-pin-shake' : ''}`}
              style={{ gridTemplateColumns: `repeat(${pinLength}, minmax(0, 1fr))` }}
              aria-label="Indicador de dígitos do PIN"
            >
              {Array.from({ length: pinLength }).map((_, idx) => {
                const isFilled = idx < enteredPin.length;
                const isActive = idx === enteredPin.length && !hasError;

                return (
                  <div
                    key={idx}
                    className={`h-14 flex items-center justify-center border font-mono text-xl font-bold transition-colors ${
                      hasError
                        ? 'border-[#D60008] bg-[#FFF5F5] text-[#D60008]'
                        : isFilled
                        ? 'border-[#141416] bg-[#141416] text-white'
                        : isActive
                        ? 'border-[#D60008] border-2 bg-white text-[#141416]'
                        : 'border-[#D4D4D8] bg-[#F5F5F3] text-[#A1A1AA]'
                    }`}
                  >
                    {isFilled ? (
                      <span className="inline-block h-2.5 w-2.5 bg-current" />
                    ) : (
                      <span className="text-xs font-mono text-[#A1A1AA] tabular-nums">
                        0{idx + 1}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Error Feedback Line */}
            <div className="min-h-[24px] mt-2.5 flex items-center justify-center">
              {errorMessage ? (
                <p
                  role="alert"
                  className="text-[11px] font-mono font-semibold uppercase tracking-wide text-[#D60008]"
                >
                  {errorMessage}
                </p>
              ) : (
                <p className="text-[11px] font-mono text-[#71717A]">
                  USE O TECLADO FÍSICO (0–9) OU OS BOTÕES ABAIXO
                </p>
              )}
            </div>

            {/* Tactile 3x4 Industrial Keypad */}
            <div className="mt-2 grid grid-cols-3 gap-2">
              {keypadDigits.map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleDigit(digit)}
                  className="h-[52px] border border-[#D4D4D8] bg-[#FAFAFA] hover:bg-[#F0F0EE] hover:border-[#A1A1AA] active:bg-[#141416] active:text-white active:border-[#141416] font-mono text-lg font-bold text-[#141416] tabular-nums transition-colors cursor-pointer select-none"
                >
                  {digit}
                </button>
              ))}

              <button
                type="button"
                onClick={handleClear}
                className="h-[52px] border border-[#D4D4D8] bg-[#F5F5F3] hover:bg-[#E4E4E7] active:bg-[#141416] active:text-white font-mono text-[11px] font-semibold uppercase tracking-wider text-[#52525B] transition-colors cursor-pointer select-none"
              >
                LIMPAR
              </button>

              <button
                type="button"
                onClick={() => handleDigit('0')}
                className="h-[52px] border border-[#D4D4D8] bg-[#FAFAFA] hover:bg-[#F0F0EE] hover:border-[#A1A1AA] active:bg-[#141416] active:text-white active:border-[#141416] font-mono text-lg font-bold text-[#141416] tabular-nums transition-colors cursor-pointer select-none"
              >
                0
              </button>

              <button
                type="button"
                onClick={handleBackspace}
                aria-label="Apagar último dígito"
                className="h-[52px] flex items-center justify-center border border-[#D4D4D8] bg-[#F5F5F3] hover:bg-[#E4E4E7] active:bg-[#141416] active:text-white text-[#18181B] transition-colors cursor-pointer select-none"
              >
                <Delete className="w-4 h-4" />
              </button>
            </div>

            {/* Direct Enter Action Button */}
            <button
              type="button"
              onClick={handleSubmit}
              className="mt-3 w-full h-11 bg-[#D60008] hover:bg-[#B80007] active:bg-[#8A0005] text-white font-display text-xs font-bold uppercase tracking-widest transition-colors cursor-pointer"
            >
              LIBERAR PAINEL DE COMANDO
            </button>

            {/* Discreet Owner Onboarding Hint when using initial PIN '2222' */}
            {normalizedExpected === '2222' && (
              <div className="mt-4 border-l-[3px] border-[#D60008] bg-[#F5F5F3] px-3 py-2 text-xs text-[#3F3F46]">
                <span className="font-mono font-semibold text-[#141416]">
                  PIN inicial do proprietário: 2222 (altere em Configurações)
                </span>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
