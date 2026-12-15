import React, { useCallback, useEffect, useState } from 'react';
import { Flag, Pickaxe } from 'lucide-react';
import { GameShell, type GameResult } from '../components/GameShell';
import { sound } from '../utils/sound';
import type { MinesweeperDifficulty, VaultRecords } from '../utils/storage';
import type { LegalModalType } from '../components/LegalModals';

interface MinesweeperGameProps {
  records: VaultRecords;
  onSaveRecord: (updater: (prev: VaultRecords) => { next: VaultRecords; isNewRecord: boolean }) => boolean;
  onExit: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onOpenVisualSettings: () => void;
  onOpenLegal?: (type: LegalModalType) => void;
}

interface Cell {
  row: number;
  col: number;
  isMine: boolean;
  isRevealed: boolean;
  isFlagged: boolean;
  adjacent: number;
  exploded?: boolean;
}

const DIFF_CONFIG: Record<
  MinesweeperDifficulty,
  { label: string; cols: number; rows: number; mines: number }
> = {
  beginner: { label: 'Principiante (9x9)', cols: 9, rows: 9, mines: 10 },
  intermediate: { label: 'Intermedio (16x16)', cols: 16, rows: 16, mines: 40 },
  expert: { label: 'Experto (24x16)', cols: 24, rows: 16, mines: 80 },
};

const NUM_COLORS: Record<number, string> = {
  1: '#0000FF',
  2: '#008000',
  3: '#FF0000',
  4: '#000080',
  5: '#800000',
  6: '#008080',
  7: '#000000',
  8: '#606060',
};

function createEmptyGrid(rows: number, cols: number): Cell[][] {
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => ({
      row: r,
      col: c,
      isMine: false,
      isRevealed: false,
      isFlagged: false,
      adjacent: 0,
    }))
  );
}

function getNeighbors(r: number, c: number, rows: number, cols: number): Array<[number, number]> {
  const list: Array<[number, number]> = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
        list.push([nr, nc]);
      }
    }
  }
  return list;
}

function placeMinesSafe(grid: Cell[][], mines: number, safeR: number, safeC: number): Cell[][] {
  const rows = grid.length;
  const cols = grid[0].length;
  const next = grid.map((row) => row.map((cell) => ({ ...cell })));

  // Exclude first click & its 8 neighbors when board has room; fallback to just excluding first click
  const forbidden = new Set<string>([`${safeR},${safeC}`]);
  if (rows * cols - 9 >= mines) {
    for (const [nr, nc] of getNeighbors(safeR, safeC, rows, cols)) {
      forbidden.add(`${nr},${nc}`);
    }
  }

  const candidates: Array<[number, number]> = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!forbidden.has(`${r},${c}`)) {
        candidates.push([r, c]);
      }
    }
  }

  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }

  for (let i = 0; i < Math.min(mines, candidates.length); i++) {
    const [mr, mc] = candidates[i];
    next[mr][mc].isMine = true;
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (next[r][c].isMine) continue;
      let count = 0;
      for (const [nr, nc] of getNeighbors(r, c, rows, cols)) {
        if (next[nr][nc].isMine) count++;
      }
      next[r][c].adjacent = count;
    }
  }

  return next;
}

export const MinesweeperGame: React.FC<MinesweeperGameProps> = ({
  records,
  onSaveRecord,
  onExit,
  muted,
  onToggleMute,
  onOpenVisualSettings,
  onOpenLegal,
}) => {
  const [difficulty, setDifficulty] = useState<MinesweeperDifficulty>('beginner');
  const cfg = DIFF_CONFIG[difficulty];
  const [grid, setGrid] = useState<Cell[][]>(() => createEmptyGrid(cfg.rows, cfg.cols));
  const [firstClickDone, setFirstClickDone] = useState(false);
  const [status, setStatus] = useState<'ready' | 'playing' | 'won' | 'lost'>('ready');
  const [isPaused, setIsPaused] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [flagMode, setFlagMode] = useState(false);
  const [isPressing, setIsPressing] = useState(false);
  const [result, setResult] = useState<GameResult | null>(null);

  const resetGame = useCallback((nextDiff?: MinesweeperDifficulty) => {
    const d = nextDiff ?? difficulty;
    const c = DIFF_CONFIG[d];
    setDifficulty(d);
    setGrid(createEmptyGrid(c.rows, c.cols));
    setFirstClickDone(false);
    setStatus('ready');
    setIsPaused(false);
    setElapsedSec(0);
    setResult(null);
  }, [difficulty]);

  useEffect(() => {
    if (status !== 'playing' || isPaused) return;
    const id = window.setInterval(() => {
      setElapsedSec((s) => Math.min(999, s + 1));
    }, 1000);
    return () => clearInterval(id);
  }, [status, isPaused]);

  const flagsUsed = grid.flat().filter((c) => c.isFlagged).length;
  const minesRemaining = cfg.mines - flagsUsed;

  const finishRound = useCallback(
    (won: boolean, finalSec: number, diff: MinesweeperDifficulty) => {
      if (won) sound.victory();
      else sound.explosion();

      const prevBest = records.minesweeper.bestTimes[diff];
      const isNew = won
        ? onSaveRecord((prev) => {
            const existing = prev.minesweeper.bestTimes[diff];
            const better = existing === null || finalSec < existing;
            return {
              isNewRecord: better,
              next: {
                ...prev,
                minesweeper: {
                  wins: prev.minesweeper.wins + 1,
                  gamesPlayed: prev.minesweeper.gamesPlayed + 1,
                  bestTimes: {
                    ...prev.minesweeper.bestTimes,
                    [diff]: better ? finalSec : existing,
                  },
                },
              },
            };
          })
        : (onSaveRecord((prev) => ({
            isNewRecord: false,
            next: {
              ...prev,
              minesweeper: {
                ...prev.minesweeper,
                gamesPlayed: prev.minesweeper.gamesPlayed + 1,
              },
            },
          })),
          false);

      const bestNow = won ? (prevBest === null ? finalSec : Math.min(prevBest, finalSec)) : prevBest;

      window.setTimeout(() => {
        setResult({
          outcome: won ? 'win' : 'gameover',
          title: won ? '¡CAMPO DESPEJADO!' : '¡MINA DETONADA!',
          subtitle: DIFF_CONFIG[diff].label,
          isNewRecord: isNew,
          stats: [
            { label: 'Tiempo', value: `${finalSec}s` },
            { label: 'Dificultad', value: DIFF_CONFIG[diff].label },
            { label: 'Mejor tiempo', value: bestNow !== null ? `${bestNow}s` : '--' },
            {
              label: 'Victorias totales',
              value: `${records.minesweeper.wins + (won ? 1 : 0)}`,
            },
          ],
        });
      }, 420);
    },
    [onSaveRecord, records.minesweeper.bestTimes, records.minesweeper.wins]
  );

  const revealCascade = (board: Cell[][], startR: number, startC: number) => {
    const rows = board.length;
    const cols = board[0].length;
    const stack: Array<[number, number]> = [[startR, startC]];

    while (stack.length > 0) {
      const [r, c] = stack.pop()!;
      const cell = board[r][c];
      if (cell.isRevealed || cell.isFlagged) continue;
      cell.isRevealed = true;
      if (cell.adjacent === 0 && !cell.isMine) {
        for (const [nr, nc] of getNeighbors(r, c, rows, cols)) {
          if (!board[nr][nc].isRevealed && !board[nr][nc].isFlagged) {
            stack.push([nr, nc]);
          }
        }
      }
    }
  };

  const checkVictory = (board: Cell[][], mines: number): boolean => {
    const total = board.length * board[0].length;
    let revealed = 0;
    for (const row of board) {
      for (const cell of row) {
        if (cell.isRevealed && !cell.isMine) revealed++;
      }
    }
    return revealed === total - mines;
  };

  const handleToggleFlag = useCallback(
    (r: number, c: number) => {
      if (status === 'won' || status === 'lost' || isPaused) return;
      const cell = grid[r][c];
      if (cell.isRevealed) return;
      sound.flag();
      setGrid((prev) =>
        prev.map((row, ri) =>
          row.map((item, ci) => (ri === r && ci === c ? { ...item, isFlagged: !item.isFlagged } : item))
        )
      );
    },
    [grid, status, isPaused]
  );

  const handleRevealCell = useCallback(
    (r: number, c: number) => {
      if (status === 'won' || status === 'lost' || isPaused) return;
      if (flagMode) {
        handleToggleFlag(r, c);
        return;
      }

      let working = grid.map((row) => row.map((cell) => ({ ...cell })));
      const target = working[r][c];

      // Chording on already revealed numbered cell
      if (target.isRevealed && target.adjacent > 0) {
        const neigh = getNeighbors(r, c, cfg.rows, cfg.cols);
        const flaggedCount = neigh.filter(([nr, nc]) => working[nr][nc].isFlagged).length;
        if (flaggedCount === target.adjacent) {
          let hitMine = false;
          for (const [nr, nc] of neigh) {
            const nCell = working[nr][nc];
            if (!nCell.isFlagged && !nCell.isRevealed) {
              if (nCell.isMine) {
                nCell.isRevealed = true;
                nCell.exploded = true;
                hitMine = true;
              } else {
                revealCascade(working, nr, nc);
              }
            }
          }
          if (hitMine) {
            for (const row of working) {
              for (const cell of row) {
                if (cell.isMine) cell.isRevealed = true;
              }
            }
            setGrid(working);
            setStatus('lost');
            finishRound(false, elapsedSec, difficulty);
            return;
          }
          sound.reveal();
          if (checkVictory(working, cfg.mines)) {
            for (const row of working) {
              for (const cell of row) {
                if (cell.isMine) cell.isFlagged = true;
              }
            }
            setGrid(working);
            setStatus('won');
            finishRound(true, elapsedSec, difficulty);
            return;
          }
          setGrid(working);
        }
        return;
      }

      if (target.isFlagged || target.isRevealed) return;

      if (!firstClickDone) {
        working = placeMinesSafe(working, cfg.mines, r, c);
        setFirstClickDone(true);
        setStatus('playing');
      }

      const cell = working[r][c];
      if (cell.isMine) {
        cell.exploded = true;
        for (const row of working) {
          for (const item of row) {
            if (item.isMine) item.isRevealed = true;
          }
        }
        setGrid(working);
        setStatus('lost');
        finishRound(false, elapsedSec, difficulty);
        return;
      }

      revealCascade(working, r, c);
      sound.reveal();

      if (checkVictory(working, cfg.mines)) {
        for (const row of working) {
          for (const item of row) {
            if (item.isMine) item.isFlagged = true;
          }
        }
        setGrid(working);
        setStatus('won');
        finishRound(true, elapsedSec, difficulty);
        return;
      }

      setGrid(working);
    },
    [
      status,
      isPaused,
      flagMode,
      handleToggleFlag,
      grid,
      cfg.rows,
      cfg.cols,
      cfg.mines,
      firstClickDone,
      elapsedSec,
      difficulty,
      finishRound,
    ]
  );

  const formatLed = (n: number) => {
    const clamped = Math.max(-99, Math.min(999, n));
    if (clamped < 0) return `-${String(Math.abs(clamped)).padStart(2, '0')}`;
    return String(clamped).padStart(3, '0');
  };

  const smiley =
    status === 'lost' ? 'X(' : status === 'won' ? 'B)' : isPressing ? ':O' : ':)';

  const cellSizeClass =
    difficulty === 'beginner'
      ? 'h-9 w-9 sm:h-10 sm:w-10 text-base'
      : difficulty === 'intermediate'
        ? 'h-7 w-7 sm:h-8 sm:w-8 text-sm'
        : 'h-6 w-6 sm:h-7 sm:w-7 text-xs';

  return (
    <GameShell
      title="MINESWEEPER 95"
      subtitle="Buscaminas Retro · Primera jugada siempre segura"
      isPaused={isPaused}
      canPause={status === 'playing'}
      onTogglePause={() => setIsPaused((p) => !p)}
      onRestart={() => resetGame()}
      onExit={onExit}
      muted={muted}
      onToggleMute={onToggleMute}
      onOpenVisualSettings={onOpenVisualSettings}
      onOpenLegal={onOpenLegal}
      result={result}
      instructions="Clic izquierdo abre casilla (clic en número con banderas completas abre vecinas). Clic derecho o modo Bandera marca minas."
      hudContent={
        <>
          <div className="flex flex-wrap items-center gap-2">
            {(['beginner', 'intermediate', 'expert'] as MinesweeperDifficulty[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  sound.click();
                  resetGame(d);
                }}
                className={`retro-btn min-h-[36px] whitespace-nowrap rounded px-3 py-1 text-xs font-semibold ${
                  difficulty === d
                    ? 'bg-amber-500/20 text-amber-300 border-amber-400'
                    : 'bg-[#1D2433] text-slate-300 hover:text-white'
                }`}
              >
                {DIFF_CONFIG[d].label}
              </button>
            ))}
          </div>

          {/* Mobile/Touch Flag vs Dig mode toggle */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                sound.click();
                setFlagMode(false);
              }}
              className={`retro-btn flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded px-3 py-1 text-xs font-semibold ${
                !flagMode
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400'
                  : 'bg-[#1D2433] text-slate-300'
              }`}
            >
              <Pickaxe className="h-3.5 w-3.5" />
              <span>Excavar</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sound.click();
                setFlagMode(true);
              }}
              className={`retro-btn flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded px-3 py-1 text-xs font-semibold ${
                flagMode
                  ? 'bg-rose-500/25 text-rose-300 border-rose-400'
                  : 'bg-[#1D2433] text-slate-300'
              }`}
            >
              <Flag className="h-3.5 w-3.5" />
              <span>Bandera</span>
            </button>
          </div>
        </>
      }
    >
      {/* Classic Win95 Beveled Chassis */}
      <div className="max-w-full overflow-x-auto pb-2">
        <div className="win95-window inline-block p-2.5 sm:p-3.5 shadow-[6px_6px_0px_#07090D]">
          {/* Classic Top LED Bar */}
          <div className="win95-inset mb-3 flex items-center justify-between bg-[#BDBDBD] px-2.5 py-2">
            {/* Mines LED */}
            <div
              className="rounded-[2px] border border-[#555] bg-[#140000] px-2 py-0.5 font-pixel text-lg sm:text-xl tracking-widest text-[#FF2A2A] tabular-nums"
              title="Minas restantes"
            >
              {formatLed(minesRemaining)}
            </div>

            {/* Classic Smiley Reset Button */}
            <button
              type="button"
              onClick={() => {
                sound.click();
                resetGame();
              }}
              className="win95-cell-closed flex h-10 w-10 items-center justify-center font-pixel text-sm font-bold text-black select-none"
              title="Reiniciar tablero"
              aria-label="Reiniciar tablero"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-black bg-[#FACC15] text-[11px] leading-none">
                {smiley}
              </span>
            </button>

            {/* Timer LED */}
            <div
              className="rounded-[2px] border border-[#555] bg-[#140000] px-2 py-0.5 font-pixel text-lg sm:text-xl tracking-widest text-[#FF2A2A] tabular-nums"
              title="Tiempo en segundos"
            >
              {formatLed(elapsedSec)}
            </div>
          </div>

          {/* Minefield Grid */}
          <div
            className="win95-inset inline-grid bg-[#808080] select-none"
            style={{ gridTemplateColumns: `repeat(${cfg.cols}, minmax(0, 1fr))` }}
            onContextMenu={(e) => e.preventDefault()}
          >
            {grid.map((row, r) =>
              row.map((cell, c) => {
                const isWrongFlag = status === 'lost' && cell.isFlagged && !cell.isMine;
                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onMouseDown={(e) => {
                      if (e.button === 0) setIsPressing(true);
                    }}
                    onMouseUp={() => setIsPressing(false)}
                    onMouseLeave={() => setIsPressing(false)}
                    onClick={() => handleRevealCell(r, c)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      handleToggleFlag(r, c);
                    }}
                    className={`flex items-center justify-center font-bold leading-none select-none ${cellSizeClass} ${
                      cell.isRevealed
                        ? cell.exploded
                          ? 'border border-[#7F1D1D] bg-[#EF4444]'
                          : 'win95-cell-open'
                        : 'win95-cell-closed'
                    }`}
                    aria-label={`Fila ${r + 1}, Columna ${c + 1}`}
                  >
                    {cell.isRevealed ? (
                      cell.isMine ? (
                        <span className="text-black" aria-hidden="true">
                          ✹
                        </span>
                      ) : cell.adjacent > 0 ? (
                        <span style={{ color: NUM_COLORS[cell.adjacent] }}>{cell.adjacent}</span>
                      ) : null
                    ) : isWrongFlag ? (
                      <span className="text-rose-700 font-black">✕</span>
                    ) : cell.isFlagged ? (
                      <span className="text-[#DC2626]" aria-hidden="true">
                        ⚑
                      </span>
                    ) : null}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Records strip for all 3 Minesweeper difficulties */}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-400 tabular-nums">
        <span>
          Mejor Principiante:{' '}
          <strong className="text-white">
            {records.minesweeper.bestTimes.beginner !== null
              ? `${records.minesweeper.bestTimes.beginner}s`
              : '--'}
          </strong>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Intermedio:{' '}
          <strong className="text-white">
            {records.minesweeper.bestTimes.intermediate !== null
              ? `${records.minesweeper.bestTimes.intermediate}s`
              : '--'}
          </strong>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Experto:{' '}
          <strong className="text-white">
            {records.minesweeper.bestTimes.expert !== null
              ? `${records.minesweeper.bestTimes.expert}s`
              : '--'}
          </strong>
        </span>
      </div>
    </GameShell>
  );
};
