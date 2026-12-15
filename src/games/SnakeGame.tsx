import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameShell, type GameResult } from '../components/GameShell';
import { TouchDPad, type DPadDirection } from '../components/TouchDPad';
import type { LegalModalType } from '../components/LegalModals';
import { sound } from '../utils/sound';
import type { VaultRecords } from '../utils/storage';

interface SnakeGameProps {
  records: VaultRecords;
  onSaveRecord: (updater: (prev: VaultRecords) => { next: VaultRecords; isNewRecord: boolean }) => boolean;
  onExit: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onOpenVisualSettings: () => void;
  defaultTouch: boolean;
  onOpenLegal?: (type: LegalModalType) => void;
}

type SnakeMode = 'classic' | 'nowrap';
type SnakeSpeed = 'slow' | 'normal' | 'turbo';
type Point = { x: number; y: number };
type DirVec = { x: number; y: number };

const GRID_SIZE = 20;
const CANVAS_PX = 480;
const CELL_PX = CANVAS_PX / GRID_SIZE;

const SPEED_MS: Record<SnakeSpeed, number> = {
  slow: 145,
  normal: 100,
  turbo: 66,
};

const SPEED_LABELS: Record<SnakeSpeed, string> = {
  slow: 'Lento',
  normal: 'Normal',
  turbo: 'Turbo',
};

const DIR_MAP: Record<DPadDirection, DirVec> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

function spawnFreeCell(occupied: Point[]): Point {
  const occupiedSet = new Set(occupied.map((p) => `${p.x},${p.y}`));
  const free: Point[] = [];
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      if (!occupiedSet.has(`${x},${y}`)) {
        free.push({ x, y });
      }
    }
  }
  if (free.length === 0) return { x: 0, y: 0 };
  return free[Math.floor(Math.random() * free.length)];
}

export const SnakeGame: React.FC<SnakeGameProps> = ({
  records,
  onSaveRecord,
  onExit,
  muted,
  onToggleMute,
  onOpenVisualSettings,
  defaultTouch,
  onOpenLegal,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'setup' | 'playing' | 'paused' | 'gameover'>('setup');
  const [mode, setMode] = useState<SnakeMode>('classic');
  const [speed, setSpeed] = useState<SnakeSpeed>('normal');
  const [score, setScore] = useState(0);
  const [applesEaten, setApplesEaten] = useState(0);
  const [bonusTimerRatio, setBonusTimerRatio] = useState<number>(0);
  const [result, setResult] = useState<GameResult | null>(null);
  const [showTouch, setShowTouch] = useState(defaultTouch);

  const stateRef = useRef<{
    snake: Point[];
    dir: DirVec;
    dirQueue: DirVec[];
    apple: Point;
    bonus: { pos: Point; remainingMs: number; maxMs: number } | null;
    score: number;
    apples: number;
    accMs: number;
    phase: 'setup' | 'playing' | 'paused' | 'gameover';
    mode: SnakeMode;
    speed: SnakeSpeed;
    pulse: number;
  }>({
    snake: [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ],
    dir: { x: 1, y: 0 },
    dirQueue: [],
    apple: { x: 15, y: 10 },
    bonus: null,
    score: 0,
    apples: 0,
    accMs: 0,
    phase: 'setup',
    mode: 'classic',
    speed: 'normal',
    pulse: 0,
  });

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const initBoard = useCallback(
    (startImmediately: boolean, nextMode?: SnakeMode, nextSpeed?: SnakeSpeed) => {
      const m = nextMode ?? mode;
      const sp = nextSpeed ?? speed;
      const initialSnake: Point[] = [
        { x: 10, y: 10 },
        { x: 9, y: 10 },
        { x: 8, y: 10 },
      ];
      const apple = spawnFreeCell(initialSnake);
      const nextPhase = startImmediately ? 'playing' : 'setup';

      stateRef.current = {
        snake: initialSnake,
        dir: { x: 1, y: 0 },
        dirQueue: [],
        apple,
        bonus: null,
        score: 0,
        apples: 0,
        accMs: 0,
        phase: nextPhase,
        mode: m,
        speed: sp,
        pulse: 0,
      };
      setScore(0);
      setApplesEaten(0);
      setBonusTimerRatio(0);
      setResult(null);
      setPhase(nextPhase);
    },
    [mode, speed]
  );

  const queueDirection = useCallback((dirName: DPadDirection) => {
    const st = stateRef.current;
    if (st.phase !== 'playing') return;
    const nextVec = DIR_MAP[dirName];
    const lastPlanned = st.dirQueue.length > 0 ? st.dirQueue[st.dirQueue.length - 1] : st.dir;
    // Prevent 180-degree reversal or duplicate consecutive direction
    if (lastPlanned.x + nextVec.x === 0 && lastPlanned.y + nextVec.y === 0) return;
    if (lastPlanned.x === nextVec.x && lastPlanned.y === nextVec.y) return;
    if (st.dirQueue.length < 2) {
      st.dirQueue.push(nextVec);
    } else {
      st.dirQueue[1] = nextVec;
    }
  }, []);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'w') {
        e.preventDefault();
        queueDirection('up');
      } else if (k === 'arrowdown' || k === 's') {
        e.preventDefault();
        queueDirection('down');
      } else if (k === 'arrowleft' || k === 'a') {
        e.preventDefault();
        queueDirection('left');
      } else if (k === 'arrowright' || k === 'd') {
        e.preventDefault();
        queueDirection('right');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [queueDirection]);

  // Main RAF loop with deltaTime
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const finishGame = (won: boolean) => {
      const st = stateRef.current;
      st.phase = 'gameover';
      setPhase('gameover');
      setBonusTimerRatio(0);

      if (won) sound.victory();
      else sound.gameOver();

      const finalScore = st.score;
      const isNew = onSaveRecord((prev) => {
        const isRecord = finalScore > prev.snake.highScore;
        return {
          isNewRecord: isRecord,
          next: {
            ...prev,
            snake: {
              highScore: Math.max(prev.snake.highScore, finalScore),
              gamesPlayed: prev.snake.gamesPlayed + 1,
            },
          },
        };
      });

      setResult({
        outcome: won ? 'win' : 'gameover',
        title: won ? '¡TABLERO COMPLETO!' : 'FIN DE LA PARTIDA',
        subtitle: `${st.mode === 'classic' ? 'Modo Clásico' : 'Sin Muros'} · Velocidad ${SPEED_LABELS[st.speed]}`,
        isNewRecord: isNew,
        stats: [
          { label: 'Puntaje final', value: `${finalScore} pts` },
          { label: 'Manzanas comidas', value: `${st.apples}` },
          { label: 'Longitud final', value: `${st.snake.length}` },
          { label: 'Récord personal', value: `${Math.max(records.snake.highScore, finalScore)} pts` },
        ],
      });
    };

    const draw = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const st = stateRef.current;

      // Board background
      ctx.fillStyle = '#0B1117';
      ctx.fillRect(0, 0, CANVAS_PX, CANVAS_PX);

      // Subtle checkerboard pixel grid
      for (let y = 0; y < GRID_SIZE; y++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          ctx.fillStyle = (x + y) % 2 === 0 ? '#0F1720' : '#121C27';
          ctx.fillRect(x * CELL_PX, y * CELL_PX, CELL_PX, CELL_PX);
        }
      }

      // Wall indicator for Classic vs Wrap mode
      ctx.strokeStyle = st.mode === 'classic' ? '#DC2626' : '#0EA5E9';
      ctx.lineWidth = 3;
      if (st.mode === 'nowrap') ctx.setLineDash([8, 6]);
      else ctx.setLineDash([]);
      ctx.strokeRect(1.5, 1.5, CANVAS_PX - 3, CANVAS_PX - 3);
      ctx.setLineDash([]);

      // Draw Apple
      const ax = st.apple.x * CELL_PX;
      const ay = st.apple.y * CELL_PX;
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(ax + 3, ay + 5, CELL_PX - 6, CELL_PX - 8);
      ctx.fillRect(ax + 5, ay + 3, CELL_PX - 10, CELL_PX - 4);
      // Apple highlight & stem
      ctx.fillStyle = '#FCA5A5';
      ctx.fillRect(ax + 6, ay + 6, 4, 4);
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(ax + Math.floor(CELL_PX / 2), ay + 1, 4, 3);

      // Draw Golden Bonus Fruit if active
      if (st.bonus) {
        const bx = st.bonus.pos.x * CELL_PX;
        const by = st.bonus.pos.y * CELL_PX;
        const blink = Math.sin(st.pulse * 10) > -0.35;
        ctx.fillStyle = blink ? '#F59E0B' : '#FDE047';
        ctx.fillRect(bx + 3, by + 3, CELL_PX - 6, CELL_PX - 6);
        ctx.fillStyle = '#FEF08A';
        ctx.fillRect(bx + 7, by + 7, CELL_PX - 14, CELL_PX - 14);
        ctx.strokeStyle = '#FFFBEB';
        ctx.lineWidth = 2;
        ctx.strokeRect(bx + 3, by + 3, CELL_PX - 6, CELL_PX - 6);
      }

      // Draw Snake
      st.snake.forEach((seg, idx) => {
        const sx = seg.x * CELL_PX;
        const sy = seg.y * CELL_PX;
        const isHead = idx === 0;
        ctx.fillStyle = isHead ? '#34D399' : idx % 2 === 0 ? '#10B981' : '#059669';
        ctx.fillRect(sx + 1.5, sy + 1.5, CELL_PX - 3, CELL_PX - 3);

        // Inner pixel bevel
        ctx.fillStyle = isHead ? '#A7F3D0' : '#34D39944';
        ctx.fillRect(sx + 3, sy + 3, CELL_PX - 10, 3);

        // Eyes on head
        if (isHead) {
          ctx.fillStyle = '#062016';
          const ex1 = st.dir.x === 1 ? sx + 15 : st.dir.x === -1 ? sx + 5 : sx + 6;
          const ey1 = st.dir.y === 1 ? sy + 15 : st.dir.y === -1 ? sy + 5 : sy + 6;
          const ex2 = st.dir.x === 1 ? sx + 15 : st.dir.x === -1 ? sx + 5 : sx + 14;
          const ey2 = st.dir.y === 1 ? sy + 15 : st.dir.y === -1 ? sy + 5 : sy + 14;
          ctx.fillRect(ex1, ey1, 4, 4);
          ctx.fillRect(ex2, ey2, 4, 4);
        }
      });
    };

    const tick = (now: number) => {
      const dt = Math.min(80, now - lastTime);
      lastTime = now;

      const st = stateRef.current;
      st.pulse += dt / 1000;

      if (st.phase === 'playing') {
        // Update bonus timer
        if (st.bonus) {
          st.bonus.remainingMs -= dt;
          if (st.bonus.remainingMs <= 0) {
            st.bonus = null;
            setBonusTimerRatio(0);
          } else {
            setBonusTimerRatio(st.bonus.remainingMs / st.bonus.maxMs);
          }
        }

        const stepMs = SPEED_MS[st.speed];
        st.accMs += dt;
        if (st.accMs >= stepMs) {
          st.accMs -= stepMs;

          if (st.dirQueue.length > 0) {
            st.dir = st.dirQueue.shift()!;
          }

          const head = st.snake[0];
          let nx = head.x + st.dir.x;
          let ny = head.y + st.dir.y;

          if (st.mode === 'classic') {
            if (nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE) {
              sound.explosion();
              finishGame(false);
              draw();
              rafId = requestAnimationFrame(tick);
              return;
            }
          } else {
            nx = (nx + GRID_SIZE) % GRID_SIZE;
            ny = (ny + GRID_SIZE) % GRID_SIZE;
          }

          const eatsApple = nx === st.apple.x && ny === st.apple.y;
          const eatsBonus = st.bonus !== null && nx === st.bonus.pos.x && ny === st.bonus.pos.y;

          // Check self collision (tail moves out unless growing)
          const bodyToCheck = eatsApple ? st.snake : st.snake.slice(0, -1);
          if (bodyToCheck.some((s) => s.x === nx && s.y === ny)) {
            sound.explosion();
            finishGame(false);
            draw();
            rafId = requestAnimationFrame(tick);
            return;
          }

          const newHead = { x: nx, y: ny };
          st.snake.unshift(newHead);

          const speedBonus = st.speed === 'turbo' ? 5 : st.speed === 'normal' ? 2 : 0;

          if (eatsApple) {
            st.apples += 1;
            st.score += 10 + speedBonus;
            setScore(st.score);
            setApplesEaten(st.apples);
            sound.eat();

            if (st.snake.length >= GRID_SIZE * GRID_SIZE) {
              finishGame(true);
              draw();
              rafId = requestAnimationFrame(tick);
              return;
            }

            const occupied = st.bonus ? [...st.snake, st.bonus.pos] : st.snake;
            st.apple = spawnFreeCell(occupied);

            // Spawn temporary bonus fruit every 5 apples
            if (st.apples % 5 === 0 && !st.bonus) {
              const bPos = spawnFreeCell([...st.snake, st.apple]);
              st.bonus = { pos: bPos, remainingMs: 7500, maxMs: 7500 };
              setBonusTimerRatio(1);
            }
          } else {
            st.snake.pop();
          }

          if (eatsBonus) {
            st.score += 50 + speedBonus * 5;
            st.bonus = null;
            setScore(st.score);
            setBonusTimerRatio(0);
            sound.bonus();
          }
        }
      }

      draw();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [onSaveRecord, records.snake.highScore]);

  const handleTogglePause = useCallback(() => {
    const st = stateRef.current;
    if (st.phase === 'playing') {
      st.phase = 'paused';
      setPhase('paused');
    } else if (st.phase === 'paused') {
      st.phase = 'playing';
      setPhase('playing');
    }
  }, []);

  const handleRestart = useCallback(() => {
    initBoard(true);
  }, [initBoard]);

  // Swipe gestures on canvas
  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.hypot(dx, dy) < 22) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      queueDirection(dx > 0 ? 'right' : 'left');
    } else {
      queueDirection(dy > 0 ? 'down' : 'up');
    }
  };

  return (
    <GameShell
      title="SNAKE CLASSIC"
      subtitle="La Serpiente · Modo Clásico y Sin Muros"
      isPaused={phase === 'paused'}
      canPause={phase === 'playing' || phase === 'paused'}
      onTogglePause={handleTogglePause}
      onRestart={handleRestart}
      onExit={onExit}
      muted={muted}
      onToggleMute={onToggleMute}
      onOpenVisualSettings={onOpenVisualSettings}
      onOpenLegal={onOpenLegal}
      hasTouchControlOption
      showTouchControls={showTouch}
      onToggleTouchControls={() => setShowTouch((v) => !v)}
      result={result}
      instructions="Usa Flechas o WASD para girar. También puedes deslizar sobre el tablero o usar el D-Pad táctil."
      hudContent={
        <>
          <div className="flex flex-wrap items-center gap-5 text-xs">
            <div>
              <span className="text-slate-400">Puntaje: </span>
              <span className="font-bold text-amber-400">{score}</span>
            </div>
            <div>
              <span className="text-slate-400">Récord: </span>
              <span className="font-bold text-white">{Math.max(records.snake.highScore, score)}</span>
            </div>
            <div>
              <span className="text-slate-400">Manzanas: </span>
              <span className="font-bold text-emerald-400">{applesEaten}</span>
            </div>
            <div className="hidden sm:block text-slate-400">
              {mode === 'classic' ? 'Clásico' : 'Sin Muros'} · {SPEED_LABELS[speed]}
            </div>
          </div>

          {bonusTimerRatio > 0 && (
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-amber-300">BONUS</span>
              <div className="h-2.5 w-24 overflow-hidden border border-amber-500/60 bg-[#0B0F15]">
                <div
                  className="h-full bg-amber-400 transition-[width] duration-75"
                  style={{ width: `${Math.round(bonusTimerRatio * 100)}%` }}
                />
              </div>
            </div>
          )}
        </>
      }
      touchControlsSlot={
        <div className="flex justify-center">
          <TouchDPad onPress={(d) => queueDirection(d)} mode="4way" />
        </div>
      }
    >
      <div className="relative w-full max-w-[480px]">
        <canvas
          ref={canvasRef}
          width={CANVAS_PX}
          height={CANVAS_PX}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="pixel-art block aspect-square w-full touch-none rounded border-2 border-[#313C52] bg-[#0B1117] shadow-[4px_4px_0px_#07090D]"
        />

        {/* Setup Overlay before starting */}
        {phase === 'setup' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center rounded bg-[#0A0F16]/90 p-5 backdrop-blur-[1px]">
            <div className="retro-panel w-full max-w-xs rounded-md bg-[#161C27] p-5 text-center">
              <h2 className="font-pixel text-lg text-emerald-400">SNAKE CLASSIC</h2>
              <p className="mt-1 text-xs text-slate-400">Configura tu partida antes de iniciar</p>

              <div className="mt-4 text-left">
                <div className="mb-1.5 text-[11px] font-semibold text-slate-300">Modo de tablero</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      sound.click();
                      setMode('classic');
                      stateRef.current.mode = 'classic';
                    }}
                    className={`retro-btn min-h-[40px] rounded px-2.5 py-2 text-xs font-semibold ${
                      mode === 'classic'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400'
                        : 'bg-[#1F2736] text-slate-300'
                    }`}
                  >
                    Clásico
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sound.click();
                      setMode('nowrap');
                      stateRef.current.mode = 'nowrap';
                    }}
                    className={`retro-btn min-h-[40px] rounded px-2.5 py-2 text-xs font-semibold ${
                      mode === 'nowrap'
                        ? 'bg-sky-500/20 text-sky-300 border-sky-400'
                        : 'bg-[#1F2736] text-slate-300'
                    }`}
                  >
                    Sin Muros
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  {mode === 'classic'
                    ? 'Chocar con las paredes termina la partida.'
                    : 'Atraviesas los bordes de un lado a otro.'}
                </p>
              </div>

              <div className="mt-4 text-left">
                <div className="mb-1.5 text-[11px] font-semibold text-slate-300">Velocidad</div>
                <div className="grid grid-cols-3 gap-2">
                  {(['slow', 'normal', 'turbo'] as SnakeSpeed[]).map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => {
                        sound.click();
                        setSpeed(sp);
                        stateRef.current.speed = sp;
                      }}
                      className={`retro-btn min-h-[40px] rounded px-2 py-2 text-xs font-semibold ${
                        speed === sp
                          ? 'bg-amber-500/20 text-amber-300 border-amber-400'
                          : 'bg-[#1F2736] text-slate-300'
                      }`}
                    >
                      {SPEED_LABELS[sp]}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  sound.click();
                  initBoard(true, mode, speed);
                }}
                className="retro-btn-primary mt-5 min-h-[44px] w-full rounded px-4 py-2 font-pixel text-xs font-bold"
              >
                Iniciar partida
              </button>
            </div>
          </div>
        )}
      </div>
    </GameShell>
  );
};
