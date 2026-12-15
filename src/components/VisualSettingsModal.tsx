import React, { useEffect } from 'react';
import { Monitor, Sparkles, Tv, X, RotateCcw, Check } from 'lucide-react';
import type { PhosphorPalette, VaultPrefs } from '../utils/storage';
import { DEFAULT_PREFS } from '../utils/storage';
import { sound } from '../utils/sound';

interface VisualSettingsModalProps {
  open: boolean;
  prefs: VaultPrefs;
  onClose: () => void;
  onUpdatePrefs: (patch: Partial<VaultPrefs>) => void;
}

const PALETTE_OPTIONS: Array<{
  id: PhosphorPalette;
  name: string;
  spec: string;
  swatches: [string, string, string];
  previewBg: string;
  previewText: string;
}> = [
  {
    id: 'rgb',
    name: 'Full RGB',
    spec: 'Color 16-Bit',
    swatches: ['#EF4444', '#10B981', '#3B82F6'],
    previewBg: '#161C28',
    previewText: '#F59E0B',
  },
  {
    id: 'green',
    name: 'Fósforo Verde',
    spec: 'CRT P1 Clásico',
    swatches: ['#062C14', '#16A34A', '#4ADE80'],
    previewBg: '#061A0D',
    previewText: '#4ADE80',
  },
  {
    id: 'amber',
    name: 'Fósforo Ámbar',
    spec: 'CRT P3 Terminal',
    swatches: ['#2C1604', '#D97706', '#FBBF24'],
    previewBg: '#1C0F04',
    previewText: '#FBBF24',
  },
  {
    id: 'monochrome',
    name: 'Monocromo',
    spec: 'CRT P4 Blanco/Negro',
    swatches: ['#18181B', '#71717A', '#F4F4F5'],
    previewBg: '#121214',
    previewText: '#F4F4F5',
  },
];

export const VisualSettingsModal: React.FC<VisualSettingsModalProps> = ({
  open,
  prefs,
  onClose,
  onUpdatePrefs,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        sound.click();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const isDefault =
    prefs.crtEnabled === DEFAULT_PREFS.crtEnabled &&
    prefs.cabinetFrame === DEFAULT_PREFS.cabinetFrame &&
    prefs.phosphorPalette === DEFAULT_PREFS.phosphorPalette;

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="visual-settings-title"
      onClick={() => {
        sound.click();
        onClose();
      }}
    >
      <div
        className="retro-panel w-full max-w-lg rounded-md bg-[#151A24] text-[#E6ECF5]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-[#2A3346] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Monitor className="h-5 w-5 text-amber-400 shrink-0" />
            <h2 id="visual-settings-title" className="font-pixel text-base tracking-wide text-white">
              AJUSTES VISUALES
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              sound.click();
              onClose();
            }}
            className="retro-btn flex h-9 w-9 items-center justify-center rounded bg-[#202736] text-slate-300 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-400"
            aria-label="Cerrar ajustes visuales"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-6 p-5">
          {/* Toggle 1: CRT Scanlines */}
          <div className="flex items-center justify-between gap-4 border-b border-[#252E40] pb-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Tv className="h-4 w-4 text-amber-400 shrink-0" />
                <span>Líneas CRT / Scanlines</span>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Superpone líneas de barrido sutiles y viñeta de tubo catódico.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={prefs.crtEnabled}
              onClick={() => {
                sound.click();
                onUpdatePrefs({ crtEnabled: !prefs.crtEnabled });
              }}
              className={`retro-btn min-h-[40px] min-w-[96px] shrink-0 whitespace-nowrap rounded px-3 py-2 text-xs font-bold ${
                prefs.crtEnabled
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/70'
                  : 'bg-[#202736] text-slate-400'
              }`}
            >
              {prefs.crtEnabled ? 'ACTIVADO' : 'APAGADO'}
            </button>
          </div>

          {/* Toggle 2: Glowing Arcade Cabinet Frame */}
          <div className="flex items-center justify-between gap-4 border-b border-[#252E40] pb-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Sparkles className="h-4 w-4 text-amber-400 shrink-0" />
                <span>Marco de Gabinete Arcade</span>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Añade un bisel iluminado estilo mueble arcade alrededor de la pantalla.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={prefs.cabinetFrame}
              onClick={() => {
                sound.click();
                onUpdatePrefs({ cabinetFrame: !prefs.cabinetFrame });
              }}
              className={`retro-btn min-h-[40px] min-w-[96px] shrink-0 whitespace-nowrap rounded px-3 py-2 text-xs font-bold ${
                prefs.cabinetFrame
                  ? 'bg-amber-500/20 text-amber-300 border-amber-400/80'
                  : 'bg-[#202736] text-slate-400'
              }`}
            >
              {prefs.cabinetFrame ? 'ACTIVADO' : 'APAGADO'}
            </button>
          </div>

          {/* Phosphor Color Palettes */}
          <div>
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <span className="text-sm font-semibold text-white">Paleta de Monitor Fósforo</span>
              <span className="text-xs text-slate-400">Se aplica en vivo a los juegos</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {PALETTE_OPTIONS.map((opt) => {
                const active = prefs.phosphorPalette === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      sound.click();
                      onUpdatePrefs({ phosphorPalette: opt.id });
                    }}
                    className={`retro-btn flex flex-col items-start rounded p-3 text-left transition-colors ${
                      active
                        ? 'bg-[#252F42] border-amber-400 text-white'
                        : 'bg-[#1B212E] text-slate-300 hover:bg-[#222938]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {opt.swatches.map((hex, i) => (
                          <span
                            key={i}
                            className="inline-block h-3.5 w-3.5 border border-black/60"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      {active && <Check className="h-4 w-4 text-amber-400 shrink-0" />}
                    </div>
                    <span className="mt-2.5 font-pixel text-xs text-white">{opt.name}</span>
                    <span className="mt-0.5 text-[11px] text-slate-400">{opt.spec}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t-2 border-[#2A3346] px-5 py-3.5">
          <button
            type="button"
            disabled={isDefault}
            onClick={() => {
              sound.click();
              onUpdatePrefs({
                crtEnabled: DEFAULT_PREFS.crtEnabled,
                cabinetFrame: DEFAULT_PREFS.cabinetFrame,
                phosphorPalette: DEFAULT_PREFS.phosphorPalette,
              });
            }}
            className="retro-btn flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded bg-[#1E2533] px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Restablecer</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sound.click();
              onClose();
            }}
            className="retro-btn-primary min-h-[40px] whitespace-nowrap rounded px-5 py-2 font-pixel text-xs font-bold"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
};
