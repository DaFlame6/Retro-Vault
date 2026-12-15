import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Undo2, Sparkles } from 'lucide-react';
import { GameShell, type GameResult } from '../components/GameShell';
import { sound } from '../utils/sound';
import { formatTime, type VaultRecords } from '../utils/storage';
import type { LegalModalType } from '../components/LegalModals';

interface SolitaireGameProps {
  records: VaultRecords;
  onSaveRecord: (updater: (prev: VaultRecords) => { next: VaultRecords; isNewRecord: boolean }) => boolean;
  onExit: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onOpenVisualSettings: () => void;
  onOpenLegal?: (type: LegalModalType) => void;
}

type Suit = 'spades' | 'hearts' | 'clubs' | 'diamonds';

interface Card {
  id: string;
  suit: Suit;
  rank: number; // 1 = A .. 13 = K
  faceUp: boolean;
}

interface BoardState {
  stock: Card[];
  waste: Card[];
  foundations: [Card[], Card[], Card[], Card[]];
  tableau: [Card[], Card[], Card[], Card[], Card[], Card[], Card[]];
  moves: number;
}

type Selection =
  | { source: 'waste' }
  | { source: 'foundation'; index: number }
  | { source: 'tableau'; col: number; cardIndex: number };

const SUITS: Suit[] = ['spades', 'hearts', 'clubs', 'diamonds'];
const SUIT_SYMBOL: Record<Suit, string> = {
  spades: '♠',
  hearts: '♥',
  clubs: '♣',
  diamonds: '♦',
};

function isRed(suit: Suit): boolean {
  return suit === 'hearts' || suit === 'diamonds';
}

function rankLabel(rank: number): string {
  if (rank === 1) return 'A';
  if (rank === 11) return 'J';
  if (rank === 12) return 'Q';
  if (rank === 13) return 'K';
  return String(rank);
}

function createShuffledDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (let rank = 1; rank <= 13; rank++) {
      deck.push({ id: `${suit}-${rank}`, suit, rank, faceUp: false });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function dealNewGame(): BoardState {
  const deck = createShuffledDeck();
  const tableau: [Card[], Card[], Card[], Card[], Card[], Card[], Card[]] = [[], [], [], [], [], [], []];
  let ptr = 0;
  for (let col = 0; col < 7; col++) {
    for (let row = 0; row <= col; row++) {
      const card = { ...deck[ptr++], faceUp: row === col };
      tableau[col].push(card);
    }
  }
  const stock = deck.slice(ptr).map((c) => ({ ...c, faceUp: false }));
  return {
    stock,
    waste: [],
    foundations: [[], [], [], []],
    tableau,
    moves: 0,
  };
}

function cloneBoard(b: BoardState): BoardState {
  return {
    stock: b.stock.map((c) => ({ ...c })),
    waste: b.waste.map((c) => ({ ...c })),
    foundations: [
      b.foundations[0].map((c) => ({ ...c })),
      b.foundations[1].map((c) => ({ ...c })),
      b.foundations[2].map((c) => ({ ...c })),
      b.foundations[3].map((c) => ({ ...c })),
    ],
    tableau: [
      b.tableau[0].map((c) => ({ ...c })),
      b.tableau[1].map((c) => ({ ...c })),
      b.tableau[2].map((c) => ({ ...c })),
      b.tableau[3].map((c) => ({ ...c })),
      b.tableau[4].map((c) => ({ ...c })),
      b.tableau[5].map((c) => ({ ...c })),
      b.tableau[6].map((c) => ({ ...c })),
    ],
    moves: b.moves,
  };
}

function canPlaceOnFoundation(card: Card, pile: Card[]): boolean {
  if (pile.length === 0) return card.rank === 1;
  const top = pile[pile.length - 1];
  return top.suit === card.suit && card.rank === top.rank + 1;
}

function canPlaceOnTableau(card: Card, col: Card[]): boolean {
  if (col.length === 0) return card.rank === 13;
  const top = col[col.length - 1];
  if (!top.faceUp) return false;
  return isRed(card.suit) !== isRed(top.suit) && card.rank === top.rank - 1;
}

export const SolitaireGame: React.FC<SolitaireGameProps> = ({
  records,
  onSaveRecord,
  onExit,
  muted,
  onToggleMute,
  onOpenVisualSettings,
  onOpenLegal,
}) => {
  const [board, setBoard] = useState<BoardState>(() => dealNewGame());
  const [history, setHistory] = useState<BoardState[]>([]);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [dragSelection, setDragSelection] = useState<Selection | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [started, setStarted] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [won, setWon] = useState(false);
  const [result, setResult] = useState<GameResult | null>(null);
  const victoryCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const winTriggeredRef = useRef(false);

  // Timer
  useEffect(() => {
    if (!started || isPaused || won) return;
    const id = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [started, isPaused, won]);

  // Classic Win95 cascading bouncing cards animation on victory!
  useEffect(() => {
    if (!won) return;
    const canvas = victoryCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = canvas.offsetWidth || 720;
    canvas.height = canvas.offsetHeight || 420;

    interface BouncingCard {
      x: number;
      y: number;
      vx: number;
      vy: number;
      rank: number;
      suit: Suit;
    }

    const particles: BouncingCard[] = [];
    let spawnTimer = 0;
    let nextCardIdx = 51;
    let raf = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      spawnTimer += dt;

      if (spawnTimer > 0.14 && nextCardIdx >= 0) {
        spawnTimer = 0;
        const suit = SUITS[nextCardIdx % 4];
        const rank = (Math.floor(nextCardIdx / 4) % 13) + 1;
        nextCardIdx--;
        particles.push({
          x: canvas.width * (0.45 + (nextCardIdx % 4) * 0.14),
          y: 24,
          vx: (Math.random() > 0.5 ? 1 : -1) * (140 + Math.random() * 160),
          vy: -80 - Math.random() * 120,
          rank,
          suit,
        });
      }

      // Faint trail instead of full clear (authentic Windows 95 solitaire cascade!)
      ctx.fillStyle = 'rgba(13, 74, 46, 0.06)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      for (const p of particles) {
        p.vy += 680 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.y + 72 > canvas.height) {
          p.y = canvas.height - 72;
          p.vy = -Math.abs(p.vy) * 0.78;
        }
        // Draw crisp mini retro card
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(p.x, p.y, 52, 72);
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 2;
        ctx.strokeRect(p.x, p.y, 52, 72);
        ctx.fillStyle = isRed(p.suit) ? '#DC2626' : '#111827';
        ctx.font = 'bold 14px monospace';
        ctx.fillText(`${rankLabel(p.rank)}${SUIT_SYMBOL[p.suit]}`, p.x + 6, p.y + 18);
        ctx.font = '22px monospace';
        ctx.fillText(SUIT_SYMBOL[p.suit], p.x + 17, p.y + 46);
      }

      raf = requestAnimationFrame(loop);
    };

    ctx.fillStyle = '#0D4A2E';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [won]);

  const checkWin = useCallback(
    (nextBoard: BoardState) => {
      const totalInFoundations = nextBoard.foundations.reduce((acc, f) => acc + f.length, 0);
      if (totalInFoundations === 52 && !winTriggeredRef.current) {
        winTriggeredRef.current = true;
        setWon(true);
        sound.victory();

        const finalTime = elapsedSec;
        const finalMoves = nextBoard.moves;
        const isNew = onSaveRecord((prev) => {
          const betterTime = prev.solitaire.bestTimeSec === null || finalTime < prev.solitaire.bestTimeSec;
          const betterMoves = prev.solitaire.fewestMoves === null || finalMoves < prev.solitaire.fewestMoves;
          return {
            isNewRecord: betterTime,
            next: {
              ...prev,
              solitaire: {
                wins: prev.solitaire.wins + 1,
                bestTimeSec: betterTime ? finalTime : prev.solitaire.bestTimeSec,
                fewestMoves: betterMoves ? finalMoves : prev.solitaire.fewestMoves,
                gamesPlayed: prev.solitaire.gamesPlayed + 1,
              },
            },
          };
        });

        window.setTimeout(() => {
          setResult({
            outcome: 'win',
            title: '¡SOLITARIO COMPLETADO!',
            subtitle: 'Completaste los 4 palos del As al Rey.',
            isNewRecord: isNew,
            stats: [
              { label: 'Tiempo', value: formatTime(finalTime) },
              { label: 'Movimientos', value: `${finalMoves}` },
              { label: 'Victorias totales', value: `${records.solitaire.wins + 1}` },
              {
                label: 'Mejor tiempo',
                value: formatTime(
                  records.solitaire.bestTimeSec === null
                    ? finalTime
                    : Math.min(records.solitaire.bestTimeSec, finalTime)
                ),
              },
            ],
          });
        }, 1600);
      }
    },
    [elapsedSec, onSaveRecord, records.solitaire.bestTimeSec, records.solitaire.wins]
  );

  const commitMove = useCallback(
    (mutator: (draft: BoardState) => boolean, sfx: 'flip' | 'place' | 'bonus' = 'place') => {
      if (isPaused || won) return false;
      const draft = cloneBoard(board);
      const changed = mutator(draft);
      if (!changed) return false;
      draft.moves += 1;
      setHistory((prev) => [...prev.slice(-49), cloneBoard(board)]);
      setBoard(draft);
      setSelection(null);
      setDragSelection(null);
      if (!started) setStarted(true);
      if (sfx === 'flip') sound.cardFlip();
      else if (sfx === 'bonus') sound.bonus();
      else sound.cardPlace();
      checkWin(draft);
      return true;
    },
    [board, isPaused, won, started, checkWin]
  );

  const handleDrawStock = useCallback(() => {
    setSelection(null);
    commitMove((draft) => {
      if (draft.stock.length > 0) {
        const card = draft.stock.pop()!;
        card.faceUp = true;
        draft.waste.push(card);
        return true;
      }
      if (draft.waste.length > 0) {
        draft.stock = draft.waste.reverse().map((c) => ({ ...c, faceUp: false }));
        draft.waste = [];
        return true;
      }
      return false;
    }, 'flip');
  }, [commitMove]);

  const moveSelectionToFoundation = useCallback(
    (sel: Selection, targetIndex: number): boolean => {
      return commitMove((draft) => {
        let card: Card | undefined;
        if (sel.source === 'waste') {
          card = draft.waste[draft.waste.length - 1];
        } else if (sel.source === 'tableau') {
          const col = draft.tableau[sel.col];
          if (sel.cardIndex !== col.length - 1) return false;
          card = col[col.length - 1];
        } else if (sel.source === 'foundation') {
          if (sel.index === targetIndex) return false;
          const f = draft.foundations[sel.index];
          card = f[f.length - 1];
        }
        if (!card || !canPlaceOnFoundation(card, draft.foundations[targetIndex])) return false;

        if (sel.source === 'waste') {
          draft.waste.pop();
        } else if (sel.source === 'tableau') {
          draft.tableau[sel.col].pop();
          const remaining = draft.tableau[sel.col];
          if (remaining.length > 0 && !remaining[remaining.length - 1].faceUp) {
            remaining[remaining.length - 1].faceUp = true;
          }
        } else if (sel.source === 'foundation') {
          draft.foundations[sel.index].pop();
        }
        draft.foundations[targetIndex].push(card);
        return true;
      }, 'bonus');
    },
    [commitMove]
  );

  const moveSelectionToTableau = useCallback(
    (sel: Selection, targetCol: number): boolean => {
      return commitMove((draft) => {
        if (sel.source === 'tableau' && sel.col === targetCol) return false;
        let movingCards: Card[] = [];

        if (sel.source === 'waste') {
          if (draft.waste.length === 0) return false;
          movingCards = [draft.waste[draft.waste.length - 1]];
        } else if (sel.source === 'foundation') {
          const f = draft.foundations[sel.index];
          if (f.length === 0) return false;
          movingCards = [f[f.length - 1]];
        } else if (sel.source === 'tableau') {
          const col = draft.tableau[sel.col];
          if (sel.cardIndex < 0 || sel.cardIndex >= col.length) return false;
          if (!col[sel.cardIndex].faceUp) return false;
          movingCards = col.slice(sel.cardIndex);
        }

        if (movingCards.length === 0) return false;
        if (!canPlaceOnTableau(movingCards[0], draft.tableau[targetCol])) return false;

        if (sel.source === 'waste') {
          draft.waste.pop();
        } else if (sel.source === 'foundation') {
          draft.foundations[sel.index].pop();
        } else if (sel.source === 'tableau') {
          draft.tableau[sel.col] = draft.tableau[sel.col].slice(0, sel.cardIndex);
          const rem = draft.tableau[sel.col];
          if (rem.length > 0 && !rem[rem.length - 1].faceUp) {
            rem[rem.length - 1].faceUp = true;
          }
        }

        draft.tableau[targetCol].push(...movingCards);
        return true;
      }, 'place');
    },
    [commitMove]
  );

  const tryAutoFoundation = useCallback(
    (sel: Selection) => {
      for (let i = 0; i < 4; i++) {
        let card: Card | undefined;
        if (sel.source === 'waste') card = board.waste[board.waste.length - 1];
        else if (sel.source === 'tableau') {
          const col = board.tableau[sel.col];
          if (sel.cardIndex === col.length - 1) card = col[col.length - 1];
        }
        if (card && canPlaceOnFoundation(card, board.foundations[i])) {
          moveSelectionToFoundation(sel, i);
          return true;
        }
      }
      return false;
    },
    [board, moveSelectionToFoundation]
  );

  const handleUndo = useCallback(() => {
    if (history.length === 0 || won) return;
    sound.cardFlip();
    const previous = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setBoard(previous);
    setSelection(null);
  }, [history, won]);

  // Ctrl+Z shortcut for Undo
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleUndo]);

  const handleRestart = useCallback(() => {
    winTriggeredRef.current = false;
    setBoard(dealNewGame());
    setHistory([]);
    setSelection(null);
    setDragSelection(null);
    setElapsedSec(0);
    setStarted(false);
    setIsPaused(false);
    setWon(false);
    setResult(null);
  }, []);

  // Check if auto-complete is available (stock + waste empty, all tableau cards faceUp)
  const canAutoComplete = useMemo(() => {
    if (won) return false;
    if (board.stock.length > 0 || board.waste.length > 0) return false;
    const totalFoundations = board.foundations.reduce((s, f) => s + f.length, 0);
    if (totalFoundations === 52) return false;
    return board.tableau.every((col) => col.every((c) => c.faceUp));
  }, [board, won]);

  const handleAutoComplete = useCallback(() => {
    if (!canAutoComplete) return;
    const draft = cloneBoard(board);
    let moved = true;
    while (moved) {
      moved = false;
      for (let colIdx = 0; colIdx < 7; colIdx++) {
        const col = draft.tableau[colIdx];
        if (col.length === 0) continue;
        const top = col[col.length - 1];
        for (let fIdx = 0; fIdx < 4; fIdx++) {
          if (canPlaceOnFoundation(top, draft.foundations[fIdx])) {
            col.pop();
            draft.foundations[fIdx].push(top);
            draft.moves += 1;
            moved = true;
            break;
          }
        }
      }
    }
    setHistory((prev) => [...prev.slice(-49), cloneBoard(board)]);
    setBoard(draft);
    setSelection(null);
    checkWin(draft);
  }, [board, canAutoComplete, checkWin]);

  const isSelected = (src: Selection): boolean => {
    if (!selection) return false;
    if (selection.source !== src.source) return false;
    if (selection.source === 'waste') return true;
    if (selection.source === 'foundation' && src.source === 'foundation') {
      return selection.index === src.index;
    }
    if (selection.source === 'tableau' && src.source === 'tableau') {
      return selection.col === src.col && src.cardIndex >= selection.cardIndex;
    }
    return false;
  };

  const renderCardFace = (card: Card, selected: boolean, compactTop: boolean = false) => {
    const red = isRed(card.suit);
    const label = rankLabel(card.rank);
    const sym = SUIT_SYMBOL[card.suit];
    return (
      <div
        className={`relative flex h-full w-full flex-col justify-between rounded-[4px] border-2 bg-[#F8FAFC] p-1 sm:p-1.5 select-none transition-transform duration-100 ${
          selected
            ? 'border-amber-400 ring-2 ring-amber-400/70 -translate-y-0.5 shadow-lg'
            : 'border-[#1E293B] shadow-[0_2px_0_rgba(0,0,0,0.45)]'
        }`}
      >
        <div
          className={`flex items-center justify-between leading-none font-bold ${
            red ? 'text-[#DC2626]' : 'text-[#111827]'
          }`}
        >
          <span className="text-xs sm:text-sm tabular-nums">{label}</span>
          <span className="text-xs sm:text-sm">{sym}</span>
        </div>
        {!compactTop && (
          <div
            className={`my-auto text-center text-xl sm:text-3xl leading-none ${
              red ? 'text-[#DC2626]' : 'text-[#111827]'
            }`}
          >
            {sym}
          </div>
        )}
        <div
          className={`hidden sm:flex items-center justify-between leading-none font-bold rotate-180 ${
            red ? 'text-[#DC2626]' : 'text-[#111827]'
          }`}
        >
          <span className="text-xs">{label}</span>
          <span className="text-xs">{sym}</span>
        </div>
      </div>
    );
  };

  const renderCardBack = () => (
    <div
      className="h-full w-full rounded-[4px] border-2 border-[#E2E8F0] bg-[#1E3A8A] p-1 shadow-[0_2px_0_rgba(0,0,0,0.45)] select-none"
      style={{
        backgroundImage:
          'repeating-linear-gradient(45deg, rgba(255,255,255,0.14) 0px, rgba(255,255,255,0.14) 2px, transparent 2px, transparent 6px)',
      }}
    >
      <div className="h-full w-full rounded-[2px] border border-[#93C5FD]/60" />
    </div>
  );

  const foundationCount = board.foundations.reduce((s, f) => s + f.length, 0);

  return (
    <GameShell
      title="SOLITAIRE KLONDIKE"
      subtitle="Solitario Clásico · Baraja de 52 cartas"
      isPaused={isPaused}
      canPause={!won}
      onTogglePause={() => setIsPaused((p) => !p)}
      onRestart={handleRestart}
      onExit={onExit}
      muted={muted}
      onToggleMute={onToggleMute}
      onOpenVisualSettings={onOpenVisualSettings}
      onOpenLegal={onOpenLegal}
      result={result}
      instructions="Clic/toque para seleccionar y mover, o arrastra y suelta. Doble clic envía la carta a su base. Ctrl+Z deshace."
      extraToolbarSlot={
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={history.length === 0 || won}
            onClick={handleUndo}
            className="retro-btn flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded bg-[#212838] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-[#2A3347] disabled:opacity-40"
            title="Deshacer último movimiento (Ctrl+Z)"
          >
            <Undo2 className="h-3.5 w-3.5" />
            <span>Deshacer</span>
          </button>
          {canAutoComplete && (
            <button
              type="button"
              onClick={handleAutoComplete}
              className="retro-btn-primary flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded px-3 py-1.5 text-xs font-bold"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Autocompletar</span>
            </button>
          )}
        </div>
      }
      hudContent={
        <>
          <div className="flex flex-wrap items-center gap-5 text-xs">
            <div>
              <span className="text-slate-400">Tiempo: </span>
              <span className="font-bold text-white">{formatTime(elapsedSec)}</span>
            </div>
            <div>
              <span className="text-slate-400">Movimientos: </span>
              <span className="font-bold text-amber-400">{board.moves}</span>
            </div>
            <div>
              <span className="text-slate-400">Base: </span>
              <span className="font-bold text-emerald-400">{foundationCount}/52</span>
            </div>
          </div>
          <div className="text-xs text-slate-400">
            Victorias: <span className="font-bold text-white">{records.solitaire.wins}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            Mejor: <span className="font-bold text-white">{formatTime(records.solitaire.bestTimeSec)}</span>
          </div>
        </>
      }
    >
      {/* Classic Green Felt Table */}
      <div className="relative w-full overflow-x-auto rounded-md border-2 border-[#1D5E3F] bg-[#0F5132] p-2.5 sm:p-5 shadow-[inset_0_0_40px_rgba(0,0,0,0.45),4px_4px_0_#07090D]">
        {won && (
          <canvas
            ref={victoryCanvasRef}
            className="pointer-events-none absolute inset-0 z-20 h-full w-full rounded"
          />
        )}

        <div className="mx-auto min-w-[320px] max-w-[820px]">
          {/* Top Row: Stock + Waste on left, 4 Foundations on right */}
          <div className="grid grid-cols-7 gap-1.5 sm:gap-3">
            {/* Stock */}
            <button
              type="button"
              onClick={handleDrawStock}
              aria-label={board.stock.length > 0 ? 'Robar carta del mazo' : 'Reciclar descarte'}
              className="aspect-[5/7] w-full rounded-[4px] focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              {board.stock.length > 0 ? (
                <div className="relative h-full w-full">
                  {renderCardBack()}
                  <span className="absolute right-1 bottom-1 rounded bg-black/70 px-1 text-[10px] font-bold text-white tabular-nums">
                    {board.stock.length}
                  </span>
                </div>
              ) : (
                <div className="flex h-full w-full items-center justify-center rounded-[4px] border-2 border-dashed border-emerald-300/40 bg-black/15 text-lg text-emerald-200/70 hover:bg-black/25">
                  ↺
                </div>
              )}
            </button>

            {/* Waste */}
            <div className="aspect-[5/7] w-full">
              {board.waste.length > 0 ? (
                <div
                  draggable
                  onDragStart={() => setDragSelection({ source: 'waste' })}
                  onDragEnd={() => setDragSelection(null)}
                  onClick={() => {
                    if (selection?.source === 'waste') {
                      setSelection(null);
                    } else {
                      sound.click();
                      setSelection({ source: 'waste' });
                    }
                  }}
                  onDoubleClick={() => tryAutoFoundation({ source: 'waste' })}
                  className="h-full w-full cursor-pointer"
                >
                  {renderCardFace(board.waste[board.waste.length - 1], isSelected({ source: 'waste' }))}
                </div>
              ) : (
                <div className="h-full w-full rounded-[4px] border-2 border-emerald-900/60 bg-black/15" />
              )}
            </div>

            {/* Spacer */}
            <div />

            {/* 4 Foundations */}
            {board.foundations.map((pile, fIdx) => {
              const topCard = pile[pile.length - 1];
              const fSel: Selection = { source: 'foundation', index: fIdx };
              return (
                <div
                  key={fIdx}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragSelection) moveSelectionToFoundation(dragSelection, fIdx);
                  }}
                  onClick={() => {
                    if (selection) {
                      const moved = moveSelectionToFoundation(selection, fIdx);
                      if (!moved) {
                        setSelection(pile.length > 0 ? fSel : null);
                      }
                    } else if (pile.length > 0) {
                      sound.click();
                      setSelection(fSel);
                    }
                  }}
                  className="aspect-[5/7] w-full cursor-pointer"
                >
                  {topCard ? (
                    <div
                      draggable
                      onDragStart={() => setDragSelection(fSel)}
                      onDragEnd={() => setDragSelection(null)}
                      className="h-full w-full"
                    >
                      {renderCardFace(topCard, isSelected(fSel))}
                    </div>
                  ) : (
                    <div className="flex h-full w-full items-center justify-center rounded-[4px] border-2 border-dashed border-emerald-300/40 bg-black/15 text-lg sm:text-2xl text-emerald-200/45">
                      {SUIT_SYMBOL[SUITS[fIdx]]}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Tableau: 7 Columns */}
          <div className="mt-4 sm:mt-6 grid grid-cols-7 gap-1.5 sm:gap-3 min-h-[340px] sm:min-h-[430px]">
            {board.tableau.map((col, colIdx) => {
              return (
                <div
                  key={colIdx}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragSelection) moveSelectionToTableau(dragSelection, colIdx);
                  }}
                  onClick={() => {
                    if (col.length === 0 && selection) {
                      moveSelectionToTableau(selection, colIdx);
                    }
                  }}
                  className="relative"
                >
                  {/* Empty slot */}
                  {col.length === 0 && (
                    <div className="flex aspect-[5/7] w-full items-center justify-center rounded-[4px] border-2 border-dashed border-emerald-300/30 bg-black/10 text-sm font-bold text-emerald-200/35">
                      K
                    </div>
                  )}

                  {col.map((card, cardIdx) => {
                    const isTop = cardIdx === col.length - 1;
                    // Compute vertical offset cleanly
                    let topPx = 0;
                    for (let k = 0; k < cardIdx; k++) {
                      topPx += col[k].faceUp ? 24 : 10;
                    }
                    const sel: Selection = { source: 'tableau', col: colIdx, cardIndex: cardIdx };
                    const cardSelected = isSelected(sel);

                    return (
                      <div
                        key={card.id}
                        style={{ top: `${topPx}px`, zIndex: cardIdx + 1 }}
                        draggable={card.faceUp}
                        onDragStart={(e) => {
                          e.stopPropagation();
                          if (card.faceUp) setDragSelection(sel);
                        }}
                        onDragEnd={() => setDragSelection(null)}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!card.faceUp) return;
                          if (selection) {
                            // Clicking own selected card deselects
                            if (
                              selection.source === 'tableau' &&
                              selection.col === colIdx &&
                              selection.cardIndex === cardIdx
                            ) {
                              setSelection(null);
                              return;
                            }
                            // Attempt move onto this column
                            const moved = moveSelectionToTableau(selection, colIdx);
                            if (!moved) {
                              sound.click();
                              setSelection(sel);
                            }
                          } else {
                            sound.click();
                            setSelection(sel);
                          }
                        }}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          if (card.faceUp && isTop) {
                            tryAutoFoundation(sel);
                          }
                        }}
                        className={`absolute left-0 right-0 aspect-[5/7] ${
                          card.faceUp ? 'cursor-pointer' : 'cursor-default'
                        }`}
                      >
                        {card.faceUp ? renderCardFace(card, cardSelected, !isTop) : renderCardBack()}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </GameShell>
  );
};
