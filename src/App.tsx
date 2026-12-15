import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Monitor, RotateCcw, Trophy, Volume2, VolumeX } from 'lucide-react';
import { GAMES_CATALOG, type GameId } from './data/gamesCatalog';
import { CartridgeCard } from './components/CartridgeCard';
import { VisualSettingsModal } from './components/VisualSettingsModal';
import { AdSlot } from './components/AdSlot';
import { LegalModals, type LegalModalType } from './components/LegalModals';
import { SiteFooter } from './components/SiteFooter';
import { adManager } from './utils/adManager';
import { SnakeGame } from './games/SnakeGame';
import { SolitaireGame } from './games/SolitaireGame';
import { MinesweeperGame } from './games/MinesweeperGame';
import { TurboHighwayGame } from './games/TurboHighwayGame';
import { BrickBreakerGame } from './games/BrickBreakerGame';
import { SkyPatrolGame } from './games/SkyPatrolGame';
import { sound } from './utils/sound';
import {
  formatTime,
  loadPrefs,
  loadRecords,
  resetAllRecords,
  savePrefs,
  saveRecords,
  type PhosphorPalette,
  type VaultPrefs,
  type VaultRecords,
} from './utils/storage';

type HubTab = 'all' | 'table' | 'arcade' | 'records';

const PALETTE_LABEL: Record<PhosphorPalette, string> = {
  rgb: 'Full RGB',
  green: 'Fósforo Verde',
  amber: 'Fósforo Ámbar',
  monochrome: 'Monocromo',
};

const CABINET_GLOW_VARS: Record<PhosphorPalette, React.CSSProperties> = {
  rgb: {
    ['--cabinet-glow' as string]: 'rgba(245, 158, 11, 0.34)',
    ['--cabinet-glow-soft' as string]: 'rgba(56, 189, 248, 0.22)',
    ['--cabinet-inner-ring' as string]: 'rgba(245, 158, 11, 0.45)',
    ['--cabinet-bar-a' as string]: '#F59E0B',
    ['--cabinet-bar-b' as string]: '#38BDF8',
  },
  green: {
    ['--cabinet-glow' as string]: 'rgba(74, 222, 128, 0.4)',
    ['--cabinet-glow-soft' as string]: 'rgba(22, 163, 74, 0.24)',
    ['--cabinet-inner-ring' as string]: 'rgba(74, 222, 128, 0.5)',
    ['--cabinet-bar-a' as string]: '#22C55E',
    ['--cabinet-bar-b' as string]: '#86EFAC',
  },
  amber: {
    ['--cabinet-glow' as string]: 'rgba(251, 191, 36, 0.42)',
    ['--cabinet-glow-soft' as string]: 'rgba(217, 119, 6, 0.24)',
    ['--cabinet-inner-ring' as string]: 'rgba(251, 191, 36, 0.52)',
    ['--cabinet-bar-a' as string]: '#D97706',
    ['--cabinet-bar-b' as string]: '#FDE68A',
  },
  monochrome: {
    ['--cabinet-glow' as string]: 'rgba(228, 228, 231, 0.3)',
    ['--cabinet-glow-soft' as string]: 'rgba(161, 161, 170, 0.18)',
    ['--cabinet-inner-ring' as string]: 'rgba(244, 244, 245, 0.42)',
    ['--cabinet-bar-a' as string]: '#A1A1AA',
    ['--cabinet-bar-b' as string]: '#F4F4F5',
  },
};

export default function App() {
  const [records, setRecords] = useState<VaultRecords>(() => loadRecords());
  const [prefs, setPrefs] = useState<VaultPrefs>(() => loadPrefs());
  const [activeGame, setActiveGame] = useState<GameId | null>(null);
  const [activeTab, setActiveTab] = useState<HubTab>('all');
  const [visualMenuOpen, setVisualMenuOpen] = useState(false);
  const [legalModal, setLegalModal] = useState<LegalModalType>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
  });

  useEffect(() => {
    sound.setMuted(prefs.muted);
    savePrefs(prefs);
  }, [prefs]);

  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)');
    const onResize = () => {
      setIsTouchDevice(mq.matches || window.innerWidth < 768);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const updatePrefs = useCallback((patch: Partial<VaultPrefs>) => {
    setPrefs((prev) => ({ ...prev, ...patch }));
  }, []);

  const toggleMute = useCallback(() => {
    setPrefs((prev) => {
      const nextMuted = !prev.muted;
      sound.setMuted(nextMuted);
      if (!nextMuted) {
        sound.click();
      }
      return { ...prev, muted: nextMuted };
    });
  }, []);

  const handleSaveRecord = useCallback(
    (updater: (prev: VaultRecords) => { next: VaultRecords; isNewRecord: boolean }): boolean => {
      let isNew = false;
      setRecords((prev) => {
        const res = updater(prev);
        isNew = res.isNewRecord;
        saveRecords(res.next);
        return res.next;
      });
      return isNew;
    },
    []
  );

  const handleGameSelect = (gameId: GameId) => {
    sound.click();
    setActiveGame(gameId);
  };

  const tableGames = useMemo(() => GAMES_CATALOG.filter((g) => g.category === 'table'), []);
  const arcadeGames = useMemo(() => GAMES_CATALOG.filter((g) => g.category === 'arcade'), []);

  const totalGamesPlayed =
    records.snake.gamesPlayed +
    records.solitaire.gamesPlayed +
    records.minesweeper.gamesPlayed +
    records.turbo.gamesPlayed +
    records.breaker.gamesPlayed +
    records.skypatrol.gamesPlayed;

  const paletteClass = `palette-${prefs.phosphorPalette}`;

  const renderActiveGame = () => {
    const commonProps = {
      records,
      onSaveRecord: handleSaveRecord,
      onExit: () => {
        sound.click();
        adManager.triggerInterstitial('back_to_menu');
        setActiveGame(null);
      },
      muted: prefs.muted,
      onToggleMute: toggleMute,
      onOpenVisualSettings: () => setVisualMenuOpen(true),
      onOpenLegal: (type: LegalModalType) => setLegalModal(type),
    };

    switch (activeGame) {
      case 'snake':
        return <SnakeGame {...commonProps} defaultTouch={isTouchDevice} />;
      case 'solitaire':
        return <SolitaireGame {...commonProps} />;
      case 'minesweeper':
        return <MinesweeperGame {...commonProps} />;
      case 'turbo':
        return <TurboHighwayGame {...commonProps} defaultTouch={isTouchDevice} />;
      case 'breaker':
        return <BrickBreakerGame {...commonProps} />;
      case 'skypatrol':
        return <SkyPatrolGame {...commonProps} defaultTouch={isTouchDevice} />;
      default:
        return null;
    }
  };

  const mainViewport = (
    <div className={`min-h-screen bg-[#101319] bg-arcade-grid text-[#E6ECF5] ${paletteClass}`}>
      {activeGame ? (
        <div className="flex min-h-screen flex-col justify-between">
          <main className="flex-1 pb-4">{renderActiveGame()}</main>
          <SiteFooter onOpenLegal={setLegalModal} />
        </div>
      ) : (
        <div className="flex min-h-screen flex-col">
          {/* Top Navigation Bar (Strict 3-Zone Contract) */}
          <header className="sticky top-0 z-40 border-b-2 border-[#252E40] bg-[#101319]/95 backdrop-blur-sm">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-4 py-3.5 sm:px-6">
              {/* Zone 1: Single-line Brand Wordmark */}
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  setActiveTab('all');
                }}
                className="font-pixel text-base tracking-wider text-amber-400 whitespace-nowrap shrink-0 sm:text-lg focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                RETRO VAULT
              </button>

              {/* Zone 2: Clean Single-Line Nav Links */}
              <nav aria-label="Categorías de juegos" className="hidden md:flex items-center gap-6 text-xs font-medium">
                {(
                  [
                    { id: 'all', label: 'Todos' },
                    { id: 'table', label: 'Clásicos de Mesa' },
                    { id: 'arcade', label: 'Arcade Acción' },
                    { id: 'records', label: 'Récords' },
                  ] as Array<{ id: HubTab; label: string }>
                ).map((item) => {
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        sound.click();
                        setActiveTab(item.id);
                        setConfirmReset(false);
                      }}
                      className={`whitespace-nowrap shrink-0 border-b-2 pb-1 transition-colors ${
                        active
                          ? 'border-amber-400 text-white font-semibold'
                          : 'border-transparent text-slate-400 hover:text-slate-100'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </nav>

              {/* Zone 3: Visual Settings Primary Control */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={toggleMute}
                  className="retro-btn flex min-h-[40px] items-center justify-center rounded bg-[#1B2230] px-2.5 py-2 text-slate-200 hover:bg-[#242D40]"
                  aria-label={prefs.muted ? 'Activar sonido' : 'Silenciar sonido'}
                  title={prefs.muted ? 'Activar sonido' : 'Silenciar sonido'}
                >
                  {prefs.muted ? (
                    <VolumeX className="h-4 w-4 text-rose-400" />
                  ) : (
                    <Volume2 className="h-4 w-4 text-emerald-400" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.click();
                    setVisualMenuOpen(true);
                  }}
                  className="retro-btn flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded bg-[#1F2738] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#283348]"
                >
                  <Monitor className="h-4 w-4 text-amber-400 shrink-0" />
                  <span>Pantalla</span>
                </button>
              </div>
            </div>

            {/* Mobile Category Bar */}
            <nav
              aria-label="Categorías móvil"
              className="flex items-center gap-1 overflow-x-auto border-t border-[#222A3A] px-3 py-2 md:hidden"
            >
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'table', label: 'Mesa / Lógica' },
                  { id: 'arcade', label: 'Arcade' },
                  { id: 'records', label: 'Récords' },
                ] as Array<{ id: HubTab; label: string }>
              ).map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      sound.click();
                      setActiveTab(item.id);
                      setConfirmReset(false);
                    }}
                    className={`min-h-[36px] whitespace-nowrap shrink-0 rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active ? 'bg-amber-500 text-[#101319]' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </header>

          {/* Main Layout Area flanked by safe Skyscraper ads on >= 1200px */}
          <div className="mx-auto flex w-full max-w-7xl items-start justify-center gap-4 px-2 sm:px-4">
            {/* Banner Lateral Izquierdo (#ad-slot-left) - Oculto en móviles, activo >= 1200px */}
            <AdSlot id="ad-slot-left" format="skyscraper-left" className="sticky top-20 mt-4" />

            {/* Columna Central de Contenido */}
            <div className="flex w-full max-w-6xl flex-1 flex-col min-w-0">
              {/* Banner Superior (#ad-slot-top) - Con min-height anti-CLS y márgenes limpios */}
              <AdSlot id="ad-slot-top" format="top" />

              {/* Main Hub Content */}
              <main className="w-full flex-1 px-4 py-4 sm:px-6">
                {/* Compact Hero Header */}
                <section className="mb-10 flex flex-col justify-between gap-6 border-b border-[#242D3F] pb-8 lg:flex-row lg:items-end">
                  <div className="max-w-2xl">
                    <p className="text-xs text-slate-400">
                      Classic &amp; Arcade Hub <span aria-hidden="true">·</span> 6 juegos 8-bit y 16-bit{' '}
                      <span aria-hidden="true">·</span> Teclado, mouse y táctil
                    </p>
                    <h1 className="mt-2.5 font-pixel text-2xl leading-snug text-white sm:text-4xl [text-wrap:balance]">
                      RETRO VAULT
                    </h1>
                    <p className="mt-3 text-sm leading-relaxed text-slate-300">
                      Inserta un disquete de los 90 o un cartucho arcade de 16 bits. Audio sintetizado en vivo, guardado
                      automático de récords y filtros de monitor CRT personalizables.
                    </p>
                  </div>

                  {/* Quick Display State Summary + Open Visual Menu */}
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
                    <div className="flex items-center gap-2 tabular-nums">
                      <span>Monitor:</span>
                      <span className="font-semibold text-white">{PALETTE_LABEL[prefs.phosphorPalette]}</span>
                      <span aria-hidden="true">·</span>
                      <span>CRT:</span>
                      <span className="font-semibold text-white">{prefs.crtEnabled ? 'Sí' : 'No'}</span>
                      <span aria-hidden="true">·</span>
                      <span>Gabinete:</span>
                      <span className="font-semibold text-white">{prefs.cabinetFrame ? 'Sí' : 'No'}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        sound.click();
                        setVisualMenuOpen(true);
                      }}
                      className="text-amber-400 underline underline-offset-4 hover:text-amber-300 whitespace-nowrap"
                    >
                      Configurar monitor
                    </button>
                  </div>
                </section>

                {/* Category Views */}
                {activeTab === 'records' ? (
                  <section aria-labelledby="records-heading" className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <h2 id="records-heading" className="font-pixel text-lg text-white sm:text-xl">
                          SALÓN DE RÉCORDS
                        </h2>
                        <p className="mt-1 text-xs text-slate-400 tabular-nums">
                          Guardados localmente en este navegador · Partidas jugadas: {totalGamesPlayed}
                        </p>
                      </div>

                      {!confirmReset ? (
                        <button
                          type="button"
                          onClick={() => {
                            sound.click();
                            setConfirmReset(true);
                          }}
                          className="retro-btn flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded bg-[#1E2534] px-3.5 py-2 text-xs font-semibold text-slate-300 hover:text-white"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Reiniciar récords</span>
                        </button>
                      ) : (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              sound.explosion();
                              setRecords(resetAllRecords());
                              setConfirmReset(false);
                            }}
                            className="retro-btn min-h-[40px] whitespace-nowrap rounded bg-rose-600 px-3.5 py-2 text-xs font-bold text-white border-rose-400"
                          >
                            Confirmar borrado
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              sound.click();
                              setConfirmReset(false);
                            }}
                            className="retro-btn min-h-[40px] whitespace-nowrap rounded bg-[#1E2534] px-3 py-2 text-xs text-slate-300"
                          >
                            Cancelar
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="retro-panel overflow-x-auto rounded-md">
                      <table className="w-full min-w-[560px] text-left text-xs tabular-nums">
                        <thead>
                          <tr className="border-b-2 border-[#2A3346] bg-[#141922] text-slate-400">
                            <th className="px-4 py-3 font-semibold">Juego</th>
                            <th className="px-4 py-3 font-semibold">Categoría</th>
                            <th className="px-4 py-3 font-semibold">Marca Principal</th>
                            <th className="px-4 py-3 font-semibold">Detalles</th>
                            <th className="px-4 py-3 text-right font-semibold">Acción</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#252E40]">
                          <tr className="hover:bg-[#1E2432]/60">
                            <td className="px-4 py-3.5 font-pixel text-white">SNAKE CLASSIC</td>
                            <td className="px-4 py-3.5 text-slate-400">Mesa / Lógica</td>
                            <td className="px-4 py-3.5 font-bold text-amber-400">{records.snake.highScore} pts</td>
                            <td className="px-4 py-3.5 text-slate-300">{records.snake.gamesPlayed} partidas</td>
                            <td className="px-4 py-3.5 text-right">
                              <button
                                type="button"
                                onClick={() => handleGameSelect('snake')}
                                className="text-amber-400 hover:underline font-semibold"
                              >
                                Jugar
                              </button>
                            </td>
                          </tr>
                          <tr className="hover:bg-[#1E2432]/60">
                            <td className="px-4 py-3.5 font-pixel text-white">SOLITAIRE KLONDIKE</td>
                            <td className="px-4 py-3.5 text-slate-400">Mesa / Lógica</td>
                            <td className="px-4 py-3.5 font-bold text-emerald-400">
                              {records.solitaire.wins} victorias
                            </td>
                            <td className="px-4 py-3.5 text-slate-300">
                              Mejor tiempo: {formatTime(records.solitaire.bestTimeSec)}
                              {records.solitaire.fewestMoves !== null
                                ? ` · Mín. mov: ${records.solitaire.fewestMoves}`
                                : ''}
                            </td>
                            <td className="px-4 py-3.5 text-right">
                              <button
                                type="button"
                                onClick={() => handleGameSelect('solitaire')}
                                className="text-amber-400 hover:underline font-semibold"
                              >
                                Jugar
                              </button>
                            </td>
                          </tr>
                          <tr className="hover:bg-[#1E2432]/60">
                            <td className="px-4 py-3.5 font-pixel text-white">MINESWEEPER 95</td>
                            <td className="px-4 py-3.5 text-slate-400">Mesa / Lógica</td>
                            <td className="px-4 py-3.5 font-bold text-emerald-400">
                              {records.minesweeper.wins} victorias
                            </td>
                            <td className="px-4 py-3.5 text-slate-300">
                              Princ: {records.minesweeper.bestTimes.beginner ?? '--'}s · Inter:{' '}
                              {records.minesweeper.bestTimes.intermediate ?? '--'}s · Exp:{' '}
                              {records.minesweeper.bestTimes.expert ?? '--'}s
                            </td>
                            <td className="px-4 py-3.5 text-right">
                              <button
                                type="button"
                                onClick={() => handleGameSelect('minesweeper')}
                                className="text-amber-400 hover:underline font-semibold"
                              >
                                Jugar
                              </button>
                            </td>
                          </tr>
                          <tr className="hover:bg-[#1E2432]/60">
                            <td className="px-4 py-3.5 font-pixel text-white">TURBO HIGHWAY 2D</td>
                            <td className="px-4 py-3.5 text-slate-400">Arcade Acción</td>
                            <td className="px-4 py-3.5 font-bold text-amber-400">{records.turbo.highScore} pts</td>
                            <td className="px-4 py-3.5 text-slate-300">
                              Máx dist: {records.turbo.bestDistance} m · Máx CP: {records.turbo.bestCheckpoints}
                            </td>
                            <td className="px-4 py-3.5 text-right">
                              <button
                                type="button"
                                onClick={() => handleGameSelect('turbo')}
                                className="text-amber-400 hover:underline font-semibold"
                              >
                                Jugar
                              </button>
                            </td>
                          </tr>
                          <tr className="hover:bg-[#1E2432]/60">
                            <td className="px-4 py-3.5 font-pixel text-white">BRICK BREAKER</td>
                            <td className="px-4 py-3.5 text-slate-400">Arcade Acción</td>
                            <td className="px-4 py-3.5 font-bold text-amber-400">{records.breaker.highScore} pts</td>
                            <td className="px-4 py-3.5 text-slate-300">Nivel máximo: {records.breaker.bestLevel}</td>
                            <td className="px-4 py-3.5 text-right">
                              <button
                                type="button"
                                onClick={() => handleGameSelect('breaker')}
                                className="text-amber-400 hover:underline font-semibold"
                              >
                                Jugar
                              </button>
                            </td>
                          </tr>
                          <tr className="hover:bg-[#1E2432]/60">
                            <td className="px-4 py-3.5 font-pixel text-white">SKY PATROL 2D</td>
                            <td className="px-4 py-3.5 text-slate-400">Arcade Acción</td>
                            <td className="px-4 py-3.5 font-bold text-amber-400">
                              {records.skypatrol.highScore} pts
                            </td>
                            <td className="px-4 py-3.5 text-slate-300">Oleada máxima: {records.skypatrol.bestWave}</td>
                            <td className="px-4 py-3.5 text-right">
                              <button
                                type="button"
                                onClick={() => handleGameSelect('skypatrol')}
                                className="text-amber-400 hover:underline font-semibold"
                              >
                                Jugar
                              </button>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </section>
                ) : (
                  <div className="space-y-12">
                    {/* Category A: Clásicos de Mesa / Lógica */}
                    {(activeTab === 'all' || activeTab === 'table') && (
                      <section aria-labelledby="cat-table-heading">
                        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
                          <div>
                            <h2 id="cat-table-heading" className="font-pixel text-lg text-white sm:text-xl">
                              Clásicos de Mesa / Lógica
                            </h2>
                            <p className="mt-1 text-xs text-slate-400">
                              Edición disquete 3.5&quot; · Estrategia, reflejos y clásicos de escritorio de los 90
                            </p>
                          </div>
                          <span className="text-xs text-slate-500 tabular-nums">3 títulos</span>
                        </div>
                        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                          {tableGames.map((game) => (
                            <CartridgeCard
                              key={game.id}
                              game={game}
                              records={records}
                              onPlay={() => handleGameSelect(game.id)}
                            />
                          ))}
                        </div>
                      </section>
                    )}

                    {/* Category B: Arcade Acción */}
                    {(activeTab === 'all' || activeTab === 'arcade') && (
                      <section aria-labelledby="cat-arcade-heading">
                        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
                          <div>
                            <h2 id="cat-arcade-heading" className="font-pixel text-lg text-white sm:text-xl">
                              Arcade Acción
                            </h2>
                            <p className="mt-1 text-xs text-slate-400">
                              Cartuchos 16-Bit · Velocidad constante a 60 FPS con controles de teclado, mouse y táctil
                            </p>
                          </div>
                          <span className="text-xs text-slate-500 tabular-nums">3 títulos</span>
                        </div>
                        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                          {arcadeGames.map((game) => (
                            <CartridgeCard
                              key={game.id}
                              game={game}
                              records={records}
                              onPlay={() => handleGameSelect(game.id)}
                            />
                          ))}
                        </div>
                      </section>
                    )}
                  </div>
                )}
              </main>

              {/* Banner Inferior (#ad-slot-bottom) - Con min-height anti-CLS y márgenes limpios */}
              <AdSlot id="ad-slot-bottom" format="bottom" />
            </div>

            {/* Banner Lateral Derecho (#ad-slot-right) - Oculto en móviles, activo >= 1200px */}
            <AdSlot id="ad-slot-right" format="skyscraper-right" className="sticky top-20 mt-4" />
          </div>

          {/* Pie de Página con Enlaces Legales */}
          <SiteFooter onOpenLegal={setLegalModal} onOpenRecords={() => setActiveTab('records')} />
        </div>
      )}
    </div>
  );

  return (
    <>
      {prefs.cabinetFrame ? (
        <div
          className="arcade-cabinet-outer"
          style={CABINET_GLOW_VARS[prefs.phosphorPalette]}
        >
          <div className="arcade-cabinet-bezel">
            <div className="arcade-cabinet-marquee" aria-hidden="true" />
            {mainViewport}
          </div>
        </div>
      ) : (
        mainViewport
      )}

      {/* Optional CRT Scanlines Overlay */}
      {prefs.crtEnabled && <div className="crt-overlay" aria-hidden="true" />}

      {/* Visual Settings Modal (kept outside phosphor filter so swatch previews remain accurate) */}
      <VisualSettingsModal
        open={visualMenuOpen}
        prefs={prefs}
        onClose={() => setVisualMenuOpen(false)}
        onUpdatePrefs={updatePrefs}
      />

      {/* Legal & Contact Modals (kept outside phosphor filter for optimal legibility) */}
      <LegalModals activeModal={legalModal} onClose={() => setLegalModal(null)} />
    </>
  );
}
