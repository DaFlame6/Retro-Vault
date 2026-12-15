import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameShell, type GameResult } from '../components/GameShell';
import { sound } from '../utils/sound';
import type { VaultRecords } from '../utils/storage';
import type { LegalModalType } from '../components/LegalModals';

interface BrickBreakerGameProps {
  records: VaultRecords;
  onSaveRecord: (updater: (prev: VaultRecords) => { next: VaultRecords; isNewRecord: boolean }) => boolean;
  onExit: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onOpenVisualSettings: () => void;
  onOpenLegal?: (type: LegalModalType) => void;
}

type PowerUpKind = 'WIDE' | 'MULTI' | 'LASER' | 'LIFE';

interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  stuck: boolean;
}

interface Brick {
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  color: string;
  indestructible?: boolean;
  row: number;
}

interface PowerUp {
  x: number;
  y: number;
  vy: number;
  kind: PowerUpKind;
}

interface LaserBolt {
  x: number;
  y: number;
  vy: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

const W = 640;
const H = 460;
const PADDLE_BASE_W = 104;
const PADDLE_H = 14;
const PADDLE_Y = H - 32;
const BALL_R = 7;

const ROW_COLORS = ['#EF4444', '#F97316', '#EAB308', '#10B981', '#38BDF8', '#A855F7'];

function buildLevelBricks(level: number): Brick[] {
  const bricks: Brick[] = [];
  const cols = 10;
  const rows = 6;
  const padX = 28;
  const gap = 6;
  const bw = (W - padX * 2 - gap * (cols - 1)) / cols;
  const bh = 22;
  const startY = 54;
  const pattern = ((level - 1) % 5) + 1;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let include = true;
      let hp = 1;
      let indestructible = false;

      if (pattern === 1) {
        hp = r === 0 ? 2 : 1;
      } else if (pattern === 2) {
        // Fortress
        if (r === 2 && (c === 3 || c === 6)) include = false;
        hp = r === 0 ? 3 : r === 1 ? 2 : 1;
      } else if (pattern === 3) {
        // Diamond
        const dist = Math.abs(c - 4.5) + Math.abs(r - 2.5);
        include = dist <= 4.5;
        hp = dist <= 1.8 ? 3 : dist <= 3 ? 2 : 1;
      } else if (pattern === 4) {
        // Twin Pillars with metal blocks
        include = c !== 4 && c !== 5;
        if (r === 5 && (c === 1 || c === 2 || c === 7 || c === 8)) {
          indestructible = true;
          hp = 99;
        } else {
          hp = r < 2 ? 2 : 1;
        }
      } else {
        // Pyramid
        include = c >= Math.floor(r / 2) && c < cols - Math.floor(r / 2);
        hp = r === 0 ? 3 : r <= 2 ? 2 : 1;
      }

      if (!include) continue;
      const color = indestructible
        ? '#64748B'
        : hp === 3
          ? '#FACC15'
          : hp === 2
            ? '#CBD5E1'
            : ROW_COLORS[r % ROW_COLORS.length];

      bricks.push({
        x: padX + c * (bw + gap),
        y: startY + r * (bh + gap),
        w: bw,
        h: bh,
        hp,
        maxHp: hp,
        color,
        indestructible,
        row: r,
      });
    }
  }
  return bricks;
}

const POWERUP_COLORS: Record<PowerUpKind, { bg: string; label: string }> = {
  WIDE: { bg: '#10B981', label: 'ANCHO' },
  MULTI: { bg: '#38BDF8', label: 'MULTI' },
  LASER: { bg: '#EF4444', label: 'LÁSER' },
  LIFE: { bg: '#F59E0B', label: '+VIDA' },
};

export const BrickBreakerGame: React.FC<BrickBreakerGameProps> = ({
  records,
  onSaveRecord,
  onExit,
  muted,
  onToggleMute,
  onOpenVisualSettings,
  onOpenLegal,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'paused' | 'gameover'>('ready');
  const [hud, setHud] = useState({
    score: 0,
    lives: 3,
    level: 1,
    wideSec: 0,
    laserSec: 0,
  });
  const [result, setResult] = useState<GameResult | null>(null);

  const keysRef = useRef({ left: false, right: false, fire: false });

  const stateRef = useRef<{
    phase: 'ready' | 'playing' | 'paused' | 'gameover';
    paddleX: number;
    paddleW: number;
    balls: Ball[];
    bricks: Brick[];
    powerUps: PowerUp[];
    lasers: LaserBolt[];
    sparks: Spark[];
    score: number;
    lives: number;
    level: number;
    wideTimer: number;
    laserTimer: number;
    laserCooldown: number;
    hudAcc: number;
  }>({
    phase: 'ready',
    paddleX: W / 2 - PADDLE_BASE_W / 2,
    paddleW: PADDLE_BASE_W,
    balls: [{ x: W / 2, y: PADDLE_Y - BALL_R - 1, vx: 0, vy: 0, stuck: true }],
    bricks: buildLevelBricks(1),
    powerUps: [],
    lasers: [],
    sparks: [],
    score: 0,
    lives: 3,
    level: 1,
    wideTimer: 0,
    laserTimer: 0,
    laserCooldown: 0,
    hudAcc: 0,
  });

  const baseBallSpeed = (level: number) => Math.min(480, 315 + (level - 1) * 26);

  const resetBallOnPaddle = (level: number, paddleX: number, paddleW: number): Ball => ({
    x: paddleX + paddleW / 2,
    y: PADDLE_Y - BALL_R - 1,
    vx: 0,
    vy: 0,
    stuck: true,
  });

  const launchStuckBalls = useCallback(() => {
    const st = stateRef.current;
    if (st.phase === 'ready') {
      st.phase = 'playing';
      setPhase('playing');
    }
    if (st.phase !== 'playing') return;
    const spd = baseBallSpeed(st.level);
    let launched = false;
    for (const b of st.balls) {
      if (b.stuck) {
        const angle = -Math.PI / 2 + (Math.random() * 0.5 - 0.25);
        b.vx = Math.cos(angle) * spd;
        b.vy = Math.sin(angle) * spd;
        b.stuck = false;
        launched = true;
      }
    }
    if (launched) sound.bounce(true);
  }, []);

  const fireLasers = useCallback(() => {
    const st = stateRef.current;
    if (st.phase !== 'playing' || st.laserTimer <= 0 || st.laserCooldown > 0) return;
    st.lasers.push(
      { x: st.paddleX + 10, y: PADDLE_Y - 8, vy: -520 },
      { x: st.paddleX + st.paddleW - 10, y: PADDLE_Y - 8, vy: -520 }
    );
    st.laserCooldown = 0.26;
    sound.laser();
  }, []);

  const restartGame = useCallback((startPlaying: boolean) => {
    const nextPhase = startPlaying ? 'playing' : 'ready';
    const px = W / 2 - PADDLE_BASE_W / 2;
    stateRef.current = {
      phase: nextPhase,
      paddleX: px,
      paddleW: PADDLE_BASE_W,
      balls: [resetBallOnPaddle(1, px, PADDLE_BASE_W)],
      bricks: buildLevelBricks(1),
      powerUps: [],
      lasers: [],
      sparks: [],
      score: 0,
      lives: 3,
      level: 1,
      wideTimer: 0,
      laserTimer: 0,
      laserCooldown: 0,
      hudAcc: 0,
    };
    setHud({ score: 0, lives: 3, level: 1, wideSec: 0, laserSec: 0 });
    setResult(null);
    setPhase(nextPhase);
    if (startPlaying) {
      launchStuckBalls();
    }
  }, [launchStuckBalls]);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') {
        e.preventDefault();
        keysRef.current.left = true;
      } else if (k === 'arrowright' || k === 'd') {
        e.preventDefault();
        keysRef.current.right = true;
      } else if (k === ' ') {
        e.preventDefault();
        keysRef.current.fire = true;
        launchStuckBalls();
        fireLasers();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') keysRef.current.left = false;
      else if (k === 'arrowright' || k === 'd') keysRef.current.right = false;
      else if (k === ' ') keysRef.current.fire = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [launchStuckBalls, fireLasers]);

  // Pointer/Touch paddle tracking on canvas
  const movePaddleToClientX = useCallback((clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const normX = ((clientX - rect.left) / rect.width) * W;
    const st = stateRef.current;
    st.paddleX = Math.max(8, Math.min(W - st.paddleW - 8, normX - st.paddleW / 2));
  }, []);

  // Main RAF Loop with deltaTime
  useEffect(() => {
    let rafId = 0;
    let last = performance.now();

    const spawnSparks = (x: number, y: number, color: string) => {
      const st = stateRef.current;
      for (let i = 0; i < 8; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 60 + Math.random() * 140;
        st.sparks.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0.35 + Math.random() * 0.25,
          color,
        });
      }
    };

    const damageBrick = (brick: Brick) => {
      const st = stateRef.current;
      if (brick.indestructible) {
        sound.bounce(false);
        return;
      }
      brick.hp -= 1;
      spawnSparks(brick.x + brick.w / 2, brick.y + brick.h / 2, brick.color);

      if (brick.hp <= 0) {
        st.score += brick.maxHp * 35;
        sound.brickBreak(brick.row);

        // 22% chance to drop a power-up
        if (Math.random() < 0.22) {
          const roll = Math.random();
          const kind: PowerUpKind =
            roll < 0.32 ? 'WIDE' : roll < 0.62 ? 'MULTI' : roll < 0.88 ? 'LASER' : 'LIFE';
          st.powerUps.push({
            x: brick.x + brick.w / 2,
            y: brick.y + brick.h / 2,
            vy: 145,
            kind,
          });
        }
      } else {
        st.score += 15;
        sound.bounce(true);
      }
    };

    const finishGame = () => {
      const st = stateRef.current;
      st.phase = 'gameover';
      setPhase('gameover');
      sound.gameOver();

      const finalScore = st.score;
      const finalLevel = st.level;

      const isNew = onSaveRecord((prev) => {
        const isRec = finalScore > prev.breaker.highScore;
        return {
          isNewRecord: isRec,
          next: {
            ...prev,
            breaker: {
              highScore: Math.max(prev.breaker.highScore, finalScore),
              bestLevel: Math.max(prev.breaker.bestLevel, finalLevel),
              gamesPlayed: prev.breaker.gamesPlayed + 1,
            },
          },
        };
      });

      setResult({
        outcome: 'gameover',
        title: 'FIN DE LA PARTIDA',
        subtitle: `Alcanzaste el Nivel ${finalLevel}`,
        isNewRecord: isNew,
        stats: [
          { label: 'Puntaje final', value: `${finalScore} pts` },
          { label: 'Nivel alcanzado', value: `${finalLevel}` },
          { label: 'Récord personal', value: `${Math.max(records.breaker.highScore, finalScore)} pts` },
        ],
      });
    };

    const draw = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const st = stateRef.current;

      // Deep arcade slate background
      ctx.fillStyle = '#0B0F17';
      ctx.fillRect(0, 0, W, H);

      // Subtle star dots
      ctx.fillStyle = 'rgba(148,163,184,0.14)';
      for (let i = 0; i < 36; i++) {
        ctx.fillRect((i * 73) % W, (i * 131) % H, 2, 2);
      }

      // Arena walls
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, W - 4, H - 4);

      // Draw Bricks
      for (const b of st.bricks) {
        if (b.hp <= 0) continue;
        ctx.fillStyle = b.color;
        ctx.fillRect(b.x, b.y, b.w, b.h);
        // Retro 16-bit top highlight & bottom shadow
        ctx.fillStyle = 'rgba(255,255,255,0.32)';
        ctx.fillRect(b.x, b.y, b.w, 3);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(b.x, b.y + b.h - 3, b.w, 3);
        // Damage cracks for multi-HP bricks
        if (!b.indestructible && b.hp < b.maxHp) {
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(b.x + b.w * 0.3, b.y + 2);
          ctx.lineTo(b.x + b.w * 0.5, b.y + b.h * 0.55);
          ctx.lineTo(b.x + b.w * 0.65, b.y + b.h - 2);
          ctx.stroke();
        }
      }

      // Draw Power-Up Capsules
      for (const pu of st.powerUps) {
        const meta = POWERUP_COLORS[pu.kind];
        ctx.fillStyle = meta.bg;
        ctx.fillRect(pu.x - 24, pu.y - 10, 48, 20);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(pu.x - 24, pu.y - 10, 48, 20);
        ctx.fillStyle = '#090D14';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(meta.label, pu.x, pu.y + 4);
      }

      // Draw Laser Bolts
      ctx.fillStyle = '#FB7185';
      for (const l of st.lasers) {
        ctx.fillRect(l.x - 2, l.y - 10, 4, 14);
      }

      // Draw Paddle
      const pColor = st.laserTimer > 0 ? '#EF4444' : st.wideTimer > 0 ? '#10B981' : '#E2E8F0';
      ctx.fillStyle = pColor;
      ctx.fillRect(st.paddleX, PADDLE_Y, st.paddleW, PADDLE_H);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(st.paddleX + 4, PADDLE_Y + 2, st.paddleW - 8, 3);
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(st.paddleX, PADDLE_Y, 8, PADDLE_H);
      ctx.fillRect(st.paddleX + st.paddleW - 8, PADDLE_Y, 8, PADDLE_H);

      if (st.laserTimer > 0) {
        // Twin laser emitters on paddle
        ctx.fillStyle = '#FCA5A5';
        ctx.fillRect(st.paddleX + 8, PADDLE_Y - 5, 4, 5);
        ctx.fillRect(st.paddleX + st.paddleW - 12, PADDLE_Y - 5, 4, 5);
      }

      // Draw Balls
      for (const b of st.balls) {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(b.x - 2, b.y - 2, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw Sparks
      for (const sp of st.sparks) {
        ctx.globalAlpha = Math.max(0, sp.life * 2);
        ctx.fillStyle = sp.color;
        ctx.fillRect(sp.x - 2, sp.y - 2, 4, 4);
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      const st = stateRef.current;

      if (st.phase === 'playing') {
        // Keyboard paddle movement
        const pSpd = 460;
        if (keysRef.current.left) st.paddleX -= pSpd * dt;
        if (keysRef.current.right) st.paddleX += pSpd * dt;

        // Power-up timers
        if (st.wideTimer > 0) {
          st.wideTimer = Math.max(0, st.wideTimer - dt);
          st.paddleW = st.wideTimer > 0 ? 152 : PADDLE_BASE_W;
        } else {
          st.paddleW = PADDLE_BASE_W;
        }
        st.paddleX = Math.max(8, Math.min(W - st.paddleW - 8, st.paddleX));

        if (st.laserTimer > 0) {
          st.laserTimer = Math.max(0, st.laserTimer - dt);
        }
        if (st.laserCooldown > 0) {
          st.laserCooldown = Math.max(0, st.laserCooldown - dt);
        }
        if (keysRef.current.fire && st.laserTimer > 0 && st.laserCooldown <= 0) {
          fireLasers();
        }

        // Update Balls
        const spd = baseBallSpeed(st.level);
        for (const ball of st.balls) {
          if (ball.stuck) {
            ball.x = st.paddleX + st.paddleW / 2;
            ball.y = PADDLE_Y - BALL_R - 1;
            continue;
          }

          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;

          // Wall collisions
          if (ball.x - BALL_R <= 4) {
            ball.x = 4 + BALL_R;
            ball.vx = Math.abs(ball.vx);
            sound.bounce(false);
          } else if (ball.x + BALL_R >= W - 4) {
            ball.x = W - 4 - BALL_R;
            ball.vx = -Math.abs(ball.vx);
            sound.bounce(false);
          }
          if (ball.y - BALL_R <= 4) {
            ball.y = 4 + BALL_R;
            ball.vy = Math.abs(ball.vy);
            sound.bounce(false);
          }

          // Paddle collision (angular bounce based on hit position)
          if (
            ball.vy > 0 &&
            ball.y + BALL_R >= PADDLE_Y &&
            ball.y - BALL_R <= PADDLE_Y + PADDLE_H &&
            ball.x + BALL_R >= st.paddleX &&
            ball.x - BALL_R <= st.paddleX + st.paddleW
          ) {
            const hitPos = (ball.x - (st.paddleX + st.paddleW / 2)) / (st.paddleW / 2);
            const clamped = Math.max(-0.92, Math.min(0.92, hitPos));
            const bounceAngle = clamped * (Math.PI * 0.38); // max ~68 deg
            ball.vx = Math.sin(bounceAngle) * spd;
            ball.vy = -Math.cos(bounceAngle) * spd;
            ball.y = PADDLE_Y - BALL_R - 0.5;
            sound.bounce(true);
          }

          // Brick collisions
          for (const brick of st.bricks) {
            if (brick.hp <= 0) continue;
            const closestX = Math.max(brick.x, Math.min(ball.x, brick.x + brick.w));
            const closestY = Math.max(brick.y, Math.min(ball.y, brick.y + brick.h));
            const dx = ball.x - closestX;
            const dy = ball.y - closestY;
            if (dx * dx + dy * dy <= BALL_R * BALL_R) {
              if (Math.abs(dx) > Math.abs(dy)) {
                ball.vx = -ball.vx;
              } else {
                ball.vy = -ball.vy;
              }
              // Keep slight vertical component to prevent infinite horizontal bounce
              if (Math.abs(ball.vy) < 90) {
                ball.vy = ball.vy >= 0 ? 110 : -110;
              }
              damageBrick(brick);
              break;
            }
          }
        }

        // Remove balls fallen below screen
        st.balls = st.balls.filter((b) => b.y - BALL_R <= H + 12);
        if (st.balls.length === 0) {
          st.lives -= 1;
          st.wideTimer = 0;
          st.laserTimer = 0;
          if (st.lives <= 0) {
            finishGame();
          } else {
            sound.hit();
            st.balls = [resetBallOnPaddle(st.level, st.paddleX, PADDLE_BASE_W)];
          }
        }

        // Update Lasers
        for (const l of st.lasers) {
          l.y += l.vy * dt;
          for (const brick of st.bricks) {
            if (brick.hp <= 0) continue;
            if (l.x >= brick.x && l.x <= brick.x + brick.w && l.y >= brick.y && l.y <= brick.y + brick.h) {
              damageBrick(brick);
              l.y = -999;
              break;
            }
          }
        }
        st.lasers = st.lasers.filter((l) => l.y > -20);

        // Update Power-Ups
        for (const pu of st.powerUps) {
          pu.y += pu.vy * dt;
          const caught =
            pu.y + 10 >= PADDLE_Y &&
            pu.y - 10 <= PADDLE_Y + PADDLE_H &&
            pu.x + 24 >= st.paddleX &&
            pu.x - 24 <= st.paddleX + st.paddleW;
          if (caught) {
            sound.bonus();
            st.score += 100;
            if (pu.kind === 'WIDE') {
              st.wideTimer = 14;
            } else if (pu.kind === 'LASER') {
              st.laserTimer = 12;
            } else if (pu.kind === 'LIFE') {
              st.lives = Math.min(5, st.lives + 1);
            } else if (pu.kind === 'MULTI') {
              const source = st.balls[0];
              if (source) {
                const spdNow = baseBallSpeed(st.level);
                st.balls.push(
                  { x: source.x, y: source.y, vx: spdNow * 0.52, vy: -spdNow * 0.85, stuck: false },
                  { x: source.x, y: source.y, vx: -spdNow * 0.52, vy: -spdNow * 0.85, stuck: false }
                );
              }
            }
            pu.y = H + 100;
          }
        }
        st.powerUps = st.powerUps.filter((pu) => pu.y < H + 30);

        // Update Sparks
        for (const sp of st.sparks) {
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.life -= dt;
        }
        st.sparks = st.sparks.filter((sp) => sp.life > 0);

        // Clean broken bricks & check level clear
        st.bricks = st.bricks.filter((b) => b.hp > 0);
        const breakablesLeft = st.bricks.filter((b) => !b.indestructible).length;
        if (breakablesLeft === 0) {
          st.level += 1;
          st.score += 300;
          st.bricks = buildLevelBricks(st.level);
          st.powerUps = [];
          st.lasers = [];
          st.balls = [resetBallOnPaddle(st.level, st.paddleX, st.paddleW)];
          sound.checkpoint();
        }

        // Sync HUD
        st.hudAcc += dt;
        if (st.hudAcc >= 0.08) {
          st.hudAcc = 0;
          setHud({
            score: st.score,
            lives: st.lives,
            level: st.level,
            wideSec: Math.ceil(st.wideTimer),
            laserSec: Math.ceil(st.laserTimer),
          });
        }
      }

      draw();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [fireLasers, onSaveRecord, records.breaker.highScore]);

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

  return (
    <GameShell
      title="BRICK BREAKER"
      subtitle="Arkanoid / Breakout · Niveles y Power-Ups"
      isPaused={phase === 'paused'}
      canPause={phase === 'playing' || phase === 'paused'}
      onTogglePause={handleTogglePause}
      onRestart={() => restartGame(true)}
      onExit={onExit}
      muted={muted}
      onToggleMute={onToggleMute}
      onOpenVisualSettings={onOpenVisualSettings}
      onOpenLegal={onOpenLegal}
      result={result}
      instructions="Mueve la pala con el mouse, deslizando el dedo sobre la pantalla o con ←/→ (A/D). Clic o Espacio lanza la pelota y dispara el láser."
      hudContent={
        <>
          <div className="flex flex-wrap items-center gap-5 text-xs">
            <div>
              <span className="text-slate-400">Puntaje: </span>
              <span className="font-bold text-amber-400">{hud.score}</span>
            </div>
            <div>
              <span className="text-slate-400">Nivel: </span>
              <span className="font-bold text-sky-400">{hud.level}</span>
            </div>
            <div>
              <span className="text-slate-400">Vidas: </span>
              <span className="font-bold text-rose-400">{'♥'.repeat(Math.max(0, hud.lives))}</span>
            </div>
            <div>
              <span className="text-slate-400">Récord: </span>
              <span className="font-bold text-white">{Math.max(records.breaker.highScore, hud.score)}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs">
            {hud.wideSec > 0 && <span className="font-bold text-emerald-400">ANCHO {hud.wideSec}s</span>}
            {hud.laserSec > 0 && <span className="font-bold text-rose-400">LÁSER {hud.laserSec}s</span>}
          </div>
        </>
      }
    >
      <div className="relative w-full max-w-[640px]">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onMouseMove={(e) => movePaddleToClientX(e.clientX)}
          onClick={() => {
            launchStuckBalls();
            fireLasers();
          }}
          onTouchStart={(e) => {
            if (e.touches[0]) movePaddleToClientX(e.touches[0].clientX);
            launchStuckBalls();
            fireLasers();
          }}
          onTouchMove={(e) => {
            if (e.touches[0]) movePaddleToClientX(e.touches[0].clientX);
          }}
          className="pixel-art block aspect-[640/460] w-full cursor-pointer touch-none rounded border-2 border-[#313C52] bg-[#0B0F17] shadow-[4px_4px_0px_#07090D]"
        />

        {phase === 'ready' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center rounded bg-black/70 p-4">
            <div className="retro-panel w-full max-w-xs rounded-md bg-[#161B26] p-5 text-center">
              <h2 className="font-pixel text-lg text-amber-400">BRICK BREAKER</h2>
              <p className="mt-2 text-xs text-slate-300">
                Destruye todos los bloques, recoge cápsulas de Pala Ancha, Multibola, Láser y Vida Extra.
              </p>
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  restartGame(true);
                }}
                className="retro-btn-primary mt-5 min-h-[44px] w-full rounded px-4 py-2 font-pixel text-xs font-bold"
              >
                Comenzar nivel 1
              </button>
            </div>
          </div>
        )}
      </div>
    </GameShell>
  );
};
