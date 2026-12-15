import React, { useEffect } from 'react';
import {
  ArrowLeft,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  Gamepad2,
} from 'lucide-react';
import { sound } from '../utils/sound';
import { AdSlot } from './AdSlot';
import { adManager } from '../utils/adManager';
import type { LegalModalType } from './LegalModals';

export interface ResultStat {
  label: string;
  value: string;
}

export interface GameResult {
  outcome: 'win' | 'gameover';
  title: string;
  subtitle?: string;
  isNewRecord?: boolean;
  stats: ResultStat[];
}

interface GameShellProps {
  title: string;
  subtitle: string;
  hudContent: React.ReactNode;
  instructions: string;
  isPaused: boolean;
  canPause?: boolean;
  onTogglePause?: () => void;
  onRestart: () => void;
  onExit: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onOpenVisualSettings: () => void;
  showTouchControls?: boolean;
  onToggleTouchControls?: () => void;
  hasTouchControlOption?: boolean;
  result: GameResult | null;
  children: React.ReactNode;
  touchControlsSlot?: React.ReactNode;
  extraToolbarSlot?: React.ReactNode;
  onOpenLegal?: (type: LegalModalType) => void;
}

export const GameShell: React.FC<GameShellProps> = ({
  title,
  subtitle,
  hudContent,
  instructions,
  isPaused,
  canPause = true,
  onTogglePause,
  onRestart,
  onExit,
  muted,
  onToggleMute,
  onOpenVisualSettings,
  showTouchControls = false,
  onToggleTouchControls,
  hasTouchControlOption = false,
  result,
  children,
  touchControlsSlot,
  extraToolbarSlot,
  onOpenLegal,
}) => {
  // Disparar anuncio intersticial de forma segura ÚNICAMENTE al terminar la partida
  useEffect(() => {
    if (result) {
      adManager.triggerInterstitial('gameover');
    }
  }, [result]);

  const handleSafeExit = () => {
    sound.click();
    adManager.triggerInterstitial('back_to_menu');
    onExit();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toLowerCase();
      if (key === 'p' && canPause && onTogglePause && !result) {
        e.preventDefault();
        sound.click();
        onTogglePause();
      } else if (key === 'r' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        sound.click();
        onRestart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canPause, onTogglePause, onRestart, result]);

  return (
    <div className="mx-auto flex w-full max-w-7xl items-start justify-center gap-4 px-2 py-3 sm:px-4 sm:py-4">
      {/* 1. Banner Lateral Izquierdo (#ad-slot-left) - Visible solo en pantallas >= 1200px */}
      <AdSlot id="ad-slot-left" format="skyscraper-left" className="sticky top-16 mt-2" />

      {/* Contenedor Central del Juego */}
      <div className="flex w-full max-w-4xl flex-col gap-3 min-w-0">
        {/* Barra Superior del Juego */}
        <div className="retro-panel flex flex-wrap items-center justify-between gap-3 rounded-md px-3.5 py-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={handleSafeExit}
              className="retro-btn flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded bg-[#212838] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-[#2A3347]"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span>Menú</span>
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-pixel text-sm text-amber-400 sm:text-base">{title}</h1>
              <p className="hidden truncate text-[11px] text-slate-400 sm:block">{subtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {extraToolbarSlot}

            {canPause && onTogglePause && (
              <button
                type="button"
                disabled={Boolean(result)}
                onClick={() => {
                  sound.click();
                  onTogglePause();
                }}
                className="retro-btn flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded bg-[#212838] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-[#2A3347] disabled:opacity-45"
                title="Pausar (P)"
              >
                {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">{isPaused ? 'Reanudar' : 'Pausa'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                sound.click();
                onRestart();
              }}
              className="retro-btn flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded bg-[#212838] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-[#2A3347]"
              title="Reiniciar (R)"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reiniciar</span>
            </button>

            {hasTouchControlOption && onToggleTouchControls && (
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  onToggleTouchControls();
                }}
                className={`retro-btn flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-1.5 text-xs font-semibold ${
                  showTouchControls
                    ? 'bg-amber-500/20 text-amber-300 border-amber-400/70'
                    : 'bg-[#212838] text-slate-300 hover:bg-[#2A3347]'
                }`}
                title="Mostrar/ocultar controles táctiles"
                aria-label="Alternar controles táctiles"
              >
                <Gamepad2 className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                sound.click();
                onOpenVisualSettings();
              }}
              className="retro-btn flex min-h-[40px] items-center justify-center rounded bg-[#212838] px-2.5 py-1.5 text-slate-200 hover:bg-[#2A3347]"
              title="Ajustes visuales (CRT, Marco, Fósforo)"
              aria-label="Ajustes visuales"
            >
              <Monitor className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              className="retro-btn flex min-h-[40px] items-center justify-center rounded bg-[#212838] px-2.5 py-1.5 text-slate-200 hover:bg-[#2A3347]"
              title={muted ? 'Activar sonido' : 'Silenciar sonido'}
              aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
            >
              {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-emerald-400" />}
            </button>
          </div>
        </div>

        {/* 2. Banner Superior (#ad-slot-top) - Separado con márgenes y altura fija */}
        <AdSlot id="ad-slot-top" format="top" />

        {/* HUD Strip con datos de la partida */}
        <div className="retro-panel flex flex-wrap items-center justify-between gap-3 rounded-md bg-[#141922] px-4 py-2.5 tabular-nums">
          {hudContent}
        </div>

        {/* Área Principal de Juego (Canvas / Tablero) */}
        <div className="relative flex flex-col items-center">
          {children}

          {/* Pause Overlay */}
          {isPaused && !result && (
            <div className="absolute inset-0 z-30 flex items-center justify-center rounded-md bg-black/75 p-4 backdrop-blur-[2px]">
              <div className="retro-panel w-full max-w-xs rounded-md bg-[#161B26] p-6 text-center">
                <h2 className="font-pixel text-xl text-amber-400">PAUSA</h2>
                <p className="mt-2 text-xs text-slate-400">Pulsa P o Reanudar para continuar.</p>
                <div className="mt-5 flex flex-col gap-2.5">
                  {onTogglePause && (
                    <button
                      type="button"
                      onClick={() => {
                        sound.click();
                        onTogglePause();
                      }}
                      className="retro-btn-primary min-h-[42px] w-full rounded px-4 py-2 font-pixel text-xs font-bold"
                    >
                      Reanudar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      sound.click();
                      onRestart();
                    }}
                    className="retro-btn min-h-[42px] w-full rounded bg-[#232B3D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2D374E]"
                  >
                    Reiniciar partida
                  </button>
                  <button
                    type="button"
                    onClick={handleSafeExit}
                    className="retro-btn min-h-[42px] w-full rounded bg-[#1A202D] px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white"
                  >
                    Volver al menú
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Result Modal (Victory / Game Over) */}
          {result && (
            <div className="absolute inset-0 z-40 flex items-center justify-center rounded-md bg-black/80 p-4 backdrop-blur-[2px]">
              <div className="retro-panel w-full max-w-sm rounded-md bg-[#161B26] p-6 text-center">
                {result.isNewRecord && (
                  <div className="mb-2 flex items-center justify-center gap-1.5 text-xs font-bold text-amber-300">
                    <Trophy className="h-4 w-4 text-amber-400" />
                    <span>¡NUEVO RÉCORD PERSONAL!</span>
                  </div>
                )}
                <h2
                  className={`font-pixel text-xl ${
                    result.outcome === 'win' ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {result.title}
                </h2>
                {result.subtitle && <p className="mt-1.5 text-xs text-slate-300">{result.subtitle}</p>}

                <div className="mt-4 divide-y divide-[#283145] border-y border-[#283145] py-1 text-left tabular-nums">
                  {result.stats.map((st, idx) => (
                    <div key={idx} className="flex items-center justify-between py-2 text-xs">
                      <span className="text-slate-400">{st.label}</span>
                      <span className="font-bold text-white">{st.value}</span>
                    </div>
                  ))}
                </div>

                <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => {
                      sound.click();
                      onRestart();
                    }}
                    className="retro-btn-primary min-h-[44px] flex-1 whitespace-nowrap rounded px-4 py-2 font-pixel text-xs font-bold"
                  >
                    Jugar de nuevo
                  </button>
                  <button
                    type="button"
                    onClick={handleSafeExit}
                    className="retro-btn min-h-[44px] flex-1 whitespace-nowrap rounded bg-[#232B3D] px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-[#2F3A52]"
                  >
                    Menú principal
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Controles Táctiles (D-Pad, etc.) - Tienen PRIORIDAD y van ANTES del banner inferior */}
        {showTouchControls && touchControlsSlot && (
          <div className="retro-panel rounded-md bg-[#141922] p-3 select-none">{touchControlsSlot}</div>
        )}

        {/* 3. Banner Inferior (#ad-slot-bottom) - NUNCA superpuesto, siempre debajo de los controles */}
        <AdSlot id="ad-slot-bottom" format="bottom" />

        {/* Barra de Instrucciones y Atajos */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#232B3C] pt-2 text-xs text-slate-400">
          <span>{instructions}</span>
          <span className="whitespace-nowrap text-slate-500">Atajos: P Pausa · R Reiniciar</span>
        </div>

        {/* Enlaces Legales Rápidos en Partida */}
        {onOpenLegal && (
          <div className="flex items-center justify-center gap-3 pt-2 text-[11px] text-slate-500">
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="hover:text-slate-300 underline underline-offset-2"
            >
              Privacidad
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="hover:text-slate-300 underline underline-offset-2"
            >
              Términos
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => onOpenLegal('contact')}
              className="hover:text-slate-300 underline underline-offset-2"
            >
              Contacto
            </button>
          </div>
        )}
      </div>

      {/* 4. Banner Lateral Derecho (#ad-slot-right) - Visible solo en pantallas >= 1200px */}
      <AdSlot id="ad-slot-right" format="skyscraper-right" className="sticky top-16 mt-2" />
    </div>
  );
};
