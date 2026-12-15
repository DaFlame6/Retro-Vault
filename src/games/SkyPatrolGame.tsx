import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Crosshair, Shield, Zap } from 'lucide-react';
import { GameShell, type GameResult } from '../components/GameShell';
import { TouchDPad } from '../components/TouchDPad';
import { sound } from '../utils/sound';
import type { VaultRecords } from '../utils/storage';
import type { LegalModalType } from '../components/LegalModals';

interface SkyPatrolGameProps {
  records: VaultRecords;
  onSaveRecord: (updater: (prev: VaultRecords) => { next: VaultRecords; isNewRecord: boolean }) => boolean;
  onExit: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onOpenVisualSettings: () => void;
  defaultTouch: boolean;
  onOpenLegal?: (type: LegalModalType) => void;
}

type EnemyKind = 'scout' | 'interceptor' | 'cruiser' | 'boss';
type DropKind = 'SHIELD' | 'DOUBLE' | 'RAPID';

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  fromPlayer: boolean;
  color: string;
}

interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  vx: number;
  baseY: number;
  age: number;
  fireTimer: number;
  points: number;
}

interface DropItem {
  x: number;
  y: number;
  vx: number;
  kind: DropKind;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
}

const W = 680;
const H = 420;

export const SkyPatrolGame: React.FC<SkyPatrolGameProps> = ({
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
  const [phase, setPhase] = useState<'ready' | 'playing' | 'paused' | 'gameover'>('ready');
  const [autoFire, setAutoFire] = useState(true);
  const [showTouch, setShowTouch] = useState(defaultTouch);
  const [waveNotice, setWaveNotice] = useState<string | null>(null);
  const [result, setResult] = useState<GameResult | null>(null);
  const [hud, setHud] = useState({
    score: 0,
    wave: 1,
    lives: 3,
    shieldHits: 0,
    doubleSec: 0,
    rapidSec: 0,
  });

  const autoFireRef = useRef(true);
  useEffect(() => {
    autoFireRef.current = autoFire;
  }, [autoFire]);

  const keysRef = useRef({
    up: false,
    down: false,
    left: false,
    right: false,
    fire: false,
  });

  const starsRef = useRef(
    Array.from({ length: 68 }, (_, i) => ({
      x: (i * 97) % W,
      y: (i * 59) % H,
      speed: 25 + (i % 3) * 42,
      size: i % 3 === 0 ? 2 : 1.5,
    }))
  );

  const stateRef = useRef<{
    phase: 'ready' | 'playing' | 'paused' | 'gameover';
    px: number;
    py: number;
    lives: number;
    invulnTimer: number;
    shieldHits: number;
    doubleTimer: number;
    rapidTimer: number;
    fireCooldown: number;
    score: number;
    wave: number;
    enemiesToSpawn: number;
    spawnTimer: number;
    bossSpawned: boolean;
    enemies: Enemy[];
    bullets: Bullet[];
    drops: DropItem[];
    particles: Particle[];
    nextId: number;
    hudAcc: number;
  }>({
    phase: 'ready',
    px: 84,
    py: H / 2,
    lives: 3,
    invulnTimer: 0,
    shieldHits: 0,
    doubleTimer: 0,
    rapidTimer: 0,
    fireCooldown: 0,
    score: 0,
    wave: 1,
    enemiesToSpawn: 8,
    spawnTimer: 0.6,
    bossSpawned: false,
    enemies: [],
    bullets: [],
    drops: [],
    particles: [],
    nextId: 1,
    hudAcc: 0,
  });

  const startGame = useCallback((playNow: boolean) => {
    const nextPhase = playNow ? 'playing' : 'ready';
    stateRef.current = {
      phase: nextPhase,
      px: 84,
      py: H / 2,
      lives: 3,
      invulnTimer: 0,
      shieldHits: 0,
      doubleTimer: 0,
      rapidTimer: 0,
      fireCooldown: 0,
      score: 0,
      wave: 1,
      enemiesToSpawn: 8,
      spawnTimer: 0.6,
      bossSpawned: false,
      enemies: [],
      bullets: [],
      drops: [],
      particles: [],
      nextId: 1,
      hudAcc: 0,
    };
    setHud({ score: 0, wave: 1, lives: 3, shieldHits: 0, doubleSec: 0, rapidSec: 0 });
    setResult(null);
    setPhase(nextPhase);
    if (playNow) {
      setWaveNotice('OLEADA 1');
      window.setTimeout(() => setWaveNotice(null), 1400);
    }
  }, []);

  // Keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'w') {
        e.preventDefault();
        keysRef.current.up = true;
      } else if (k === 'arrowdown' || k === 's') {
        e.preventDefault();
        keysRef.current.down = true;
      } else if (k === 'arrowleft' || k === 'a') {
        e.preventDefault();
        keysRef.current.left = true;
      } else if (k === 'arrowright' || k === 'd') {
        e.preventDefault();
        keysRef.current.right = true;
      } else if (k === ' ' || k === 'z') {
        e.preventDefault();
        keysRef.current.fire = true;
        if (stateRef.current.phase === 'ready') {
          sound.click();
          startGame(true);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'w') keysRef.current.up = false;
      else if (k === 'arrowdown' || k === 's') keysRef.current.down = false;
      else if (k === 'arrowleft' || k === 'a') keysRef.current.left = false;
      else if (k === 'arrowright' || k === 'd') keysRef.current.right = false;
      else if (k === ' ' || k === 'z') keysRef.current.fire = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [startGame]);

  // RAF Loop with deltaTime
  useEffect(() => {
    let rafId = 0;
    let last = performance.now();

    const explode = (x: number, y: number, color: string, count: number = 12) => {
      const st = stateRef.current;
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * 170;
        st.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0.35 + Math.random() * 0.3,
          color,
          size: 2 + Math.random() * 3,
        });
      }
    };

    const finishGame = () => {
      const st = stateRef.current;
      st.phase = 'gameover';
      setPhase('gameover');
      sound.gameOver();

      const finalScore = st.score;
      const finalWave = st.wave;

      const isNew = onSaveRecord((prev) => {
        const isRec = finalScore > prev.skypatrol.highScore;
        return {
          isNewRecord: isRec,
          next: {
            ...prev,
            skypatrol: {
              highScore: Math.max(prev.skypatrol.highScore, finalScore),
              bestWave: Math.max(prev.skypatrol.bestWave, finalWave),
              gamesPlayed: prev.skypatrol.gamesPlayed + 1,
            },
          },
        };
      });

      setResult({
        outcome: 'gameover',
        title: 'NAVE DESTRUIDA',
        subtitle: `Resististe hasta la Oleada ${finalWave}`,
        isNewRecord: isNew,
        stats: [
          { label: 'Puntaje final', value: `${finalScore} pts` },
          { label: 'Oleada alcanzada', value: `${finalWave}` },
          { label: 'Récord personal', value: `${Math.max(records.skypatrol.highScore, finalScore)} pts` },
        ],
      });
    };

    const damagePlayer = () => {
      const st = stateRef.current;
      if (st.invulnTimer > 0) return;

      if (st.shieldHits > 0) {
        st.shieldHits -= 1;
        st.invulnTimer = 1.0;
        explode(st.px, st.py, '#38BDF8', 14);
        sound.hit();
        return;
      }

      st.lives -= 1;
      st.invulnTimer = 1.6;
      st.doubleTimer = 0;
      explode(st.px, st.py, '#F97316', 20);
      sound.explosion();

      if (st.lives <= 0) {
        finishGame();
      }
    };

    const draw = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const st = stateRef.current;

      // Deep space sky
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#070B14');
      grad.addColorStop(0.5, '#0D1526');
      grad.addColorStop(1, '#101A2E');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Parallax Stars
      for (const star of starsRef.current) {
        ctx.fillStyle = star.speed > 90 ? '#E2E8F0' : star.speed > 55 ? '#94A3B8' : '#475569';
        ctx.fillRect(star.x, star.y, star.size, star.size);
      }

      // Draw Power-Up Drops
      for (const d of st.drops) {
        const bg = d.kind === 'SHIELD' ? '#38BDF8' : d.kind === 'DOUBLE' ? '#F59E0B' : '#10B981';
        const label = d.kind === 'SHIELD' ? 'ESC' : d.kind === 'DOUBLE' ? '2X' : 'RAP';
        ctx.fillStyle = bg;
        ctx.fillRect(d.x - 16, d.y - 10, 32, 20);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(d.x - 16, d.y - 10, 32, 20);
        ctx.fillStyle = '#070B14';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(label, d.x, d.y + 3.5);
      }

      // Draw Bullets
      for (const b of st.bullets) {
        ctx.fillStyle = b.color;
        if (b.fromPlayer) {
          ctx.fillRect(b.x - 6, b.y - 2, 14, 4);
        } else {
          ctx.beginPath();
          ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw Enemies
      for (const en of st.enemies) {
        const x = en.x;
        const y = en.y;
        if (en.kind === 'scout') {
          ctx.fillStyle = '#A855F7';
          ctx.fillRect(x - 14, y - 9, 28, 18);
          ctx.fillStyle = '#F43F5E';
          ctx.fillRect(x - 18, y - 4, 10, 8);
          ctx.fillStyle = '#FDE047';
          ctx.fillRect(x - 4, y - 3, 6, 6);
        } else if (en.kind === 'interceptor') {
          ctx.fillStyle = '#EF4444';
          ctx.fillRect(x - 16, y - 12, 32, 24);
          ctx.fillStyle = '#FCA5A5';
          ctx.fillRect(x - 20, y - 3, 12, 6);
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(x - 2, y - 6, 10, 12);
        } else if (en.kind === 'cruiser') {
          ctx.fillStyle = '#F97316';
          ctx.fillRect(x - 24, y - 18, 48, 36);
          ctx.fillStyle = '#FED7AA';
          ctx.fillRect(x - 28, y - 8, 14, 16);
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(x - 6, y - 10, 16, 20);
        } else {
          // Boss Dreadnought
          ctx.fillStyle = '#DC2626';
          ctx.fillRect(x - 40, y - 36, 80, 72);
          ctx.fillStyle = '#991B1B';
          ctx.fillRect(x - 48, y - 22, 16, 44);
          ctx.fillStyle = '#FDE047';
          ctx.fillRect(x - 20, y - 12, 16, 24);
          ctx.strokeStyle = '#FCA5A5';
          ctx.lineWidth = 2;
          ctx.strokeRect(x - 40, y - 36, 80, 72);
        }

        // Health bar for multi-HP enemies
        if (en.maxHp > 1) {
          const barW = en.w;
          ctx.fillStyle = '#090D14';
          ctx.fillRect(x - barW / 2, y - en.h / 2 - 9, barW, 4);
          ctx.fillStyle = en.kind === 'boss' ? '#F59E0B' : '#EF4444';
          ctx.fillRect(x - barW / 2, y - en.h / 2 - 9, barW * (en.hp / en.maxHp), 4);
        }
      }

      // Draw Player Starfighter
      const hideBlink = st.invulnTimer > 0 && Math.floor(st.invulnTimer * 16) % 2 === 0;
      if (!hideBlink) {
        const px = st.px;
        const py = st.py;

        // Thruster flame
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(px - 26 - Math.random() * 6, py - 4, 10, 8);
        ctx.fillStyle = '#FEF08A';
        ctx.fillRect(px - 22, py - 2, 6, 4);

        // Wings
        ctx.fillStyle = '#2563EB';
        ctx.fillRect(px - 14, py - 15, 16, 30);
        // Main fuselage
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(px - 16, py - 7, 34, 14);
        // Nose cone
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(px + 14, py - 4, 10, 8);
        // Cockpit
        ctx.fillStyle = '#0EA5E9';
        ctx.fillRect(px - 2, py - 4, 10, 6);

        // Shield energy ring
        if (st.shieldHits > 0) {
          ctx.strokeStyle = st.shieldHits > 1 ? '#38BDF8' : '#7DD3FC';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(px + 2, py, 26, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Particles
      for (const pt of st.particles) {
        ctx.globalAlpha = Math.max(0, pt.life * 2);
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      const st = stateRef.current;

      // Always animate stars smoothly
      for (const star of starsRef.current) {
        star.x -= star.speed * dt * (st.phase === 'playing' ? 1.4 : 0.4);
        if (star.x < 0) {
          star.x = W;
          star.y = Math.random() * H;
        }
      }

      if (st.phase === 'playing') {
        const keys = keysRef.current;
        let dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        let dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
        if (dx !== 0 && dy !== 0) {
          dx *= 0.7071;
          dy *= 0.7071;
        }
        const shipSpd = 285;
        st.px = Math.max(26, Math.min(W * 0.65, st.px + dx * shipSpd * dt));
        st.py = Math.max(24, Math.min(H - 24, st.py + dy * shipSpd * dt));

        // Timers
        if (st.invulnTimer > 0) st.invulnTimer = Math.max(0, st.invulnTimer - dt);
        if (st.doubleTimer > 0) st.doubleTimer = Math.max(0, st.doubleTimer - dt);
        if (st.rapidTimer > 0) st.rapidTimer = Math.max(0, st.rapidTimer - dt);
        if (st.fireCooldown > 0) st.fireCooldown = Math.max(0, st.fireCooldown - dt);

        // Player Fire
        const wantsFire = keys.fire || autoFireRef.current;
        if (wantsFire && st.fireCooldown <= 0) {
          const cd = st.rapidTimer > 0 ? 0.1 : 0.17;
          st.fireCooldown = cd;
          if (st.doubleTimer > 0) {
            st.bullets.push(
              { x: st.px + 20, y: st.py - 10, vx: 580, vy: -22, fromPlayer: true, color: '#FDE047' },
              { x: st.px + 20, y: st.py + 10, vx: 580, vy: 22, fromPlayer: true, color: '#FDE047' },
              { x: st.px + 24, y: st.py, vx: 600, vy: 0, fromPlayer: true, color: '#38BDF8' }
            );
          } else {
            st.bullets.push({
              x: st.px + 22,
              y: st.py,
              vx: 580,
              vy: 0,
              fromPlayer: true,
              color: '#FDE047',
            });
          }
          sound.laser();
        }

        // Wave Spawner
        st.spawnTimer -= dt;
        if (st.enemiesToSpawn > 0 && st.spawnTimer <= 0) {
          const isBossWave = st.wave % 3 === 0;
          if (isBossWave && st.enemiesToSpawn === 1 && !st.bossSpawned) {
            st.bossSpawned = true;
            st.enemiesToSpawn -= 1;
            const bossHp = 22 + st.wave * 6;
            st.enemies.push({
              id: st.nextId++,
              kind: 'boss',
              x: W + 45,
              y: H / 2,
              w: 80,
              h: 72,
              hp: bossHp,
              maxHp: bossHp,
              vx: -70,
              baseY: H / 2,
              age: 0,
              fireTimer: 1.1,
              points: 800,
            });
          } else {
            st.enemiesToSpawn -= 1;
            st.spawnTimer = Math.max(0.42, 1.15 - st.wave * 0.06);
            const roll = Math.random();
            const kind: EnemyKind =
              roll < 0.52 ? 'scout' : roll < 0.82 ? 'interceptor' : 'cruiser';
            const ey = 44 + Math.random() * (H - 88);
            const hp = kind === 'cruiser' ? 4 + Math.floor(st.wave / 2) : kind === 'interceptor' ? 2 : 1;
            st.enemies.push({
              id: st.nextId++,
              kind,
              x: W + 30,
              y: ey,
              w: kind === 'cruiser' ? 48 : 30,
              h: kind === 'cruiser' ? 36 : 22,
              hp,
              maxHp: hp,
              vx: kind === 'cruiser' ? -(85 + st.wave * 5) : -(145 + st.wave * 10),
              baseY: ey,
              age: 0,
              fireTimer: 0.7 + Math.random() * 1.1,
              points: kind === 'cruiser' ? 220 : kind === 'interceptor' ? 120 : 75,
            });
          }
        }

        // Next Wave Progression
        if (st.enemiesToSpawn <= 0 && st.enemies.length === 0) {
          st.wave += 1;
          st.enemiesToSpawn = 7 + st.wave * 2;
          st.bossSpawned = false;
          st.spawnTimer = 1.2;
          st.score += 250;
          sound.checkpoint();
          setWaveNotice(st.wave % 3 === 0 ? `OLEADA ${st.wave} · JEFE` : `OLEADA ${st.wave}`);
          window.setTimeout(() => setWaveNotice(null), 1600);
        }

        // Update Enemies
        for (const en of st.enemies) {
          en.age += dt;
          if (en.kind === 'boss') {
            if (en.x > W - 115) en.x += en.vx * dt;
            en.y = H / 2 + Math.sin(en.age * 1.6) * (H * 0.32);
          } else if (en.kind === 'scout') {
            en.x += en.vx * dt;
            en.y = en.baseY + Math.sin(en.age * 4.2) * 38;
          } else {
            en.x += en.vx * dt;
          }

          en.fireTimer -= dt;
          if (en.fireTimer <= 0 && en.x < W - 18 && en.x > 40) {
            if (en.kind === 'boss') {
              en.fireTimer = Math.max(0.55, 1.05 - st.wave * 0.04);
              for (const vy of [-130, -45, 45, 130]) {
                st.bullets.push({
                  x: en.x - 42,
                  y: en.y,
                  vx: -260,
                  vy,
                  fromPlayer: false,
                  color: '#FB7185',
                });
              }
            } else if (en.kind === 'cruiser') {
              en.fireTimer = 1.35;
              for (const vy of [-70, 0, 70]) {
                st.bullets.push({
                  x: en.x - 24,
                  y: en.y,
                  vx: -245,
                  vy,
                  fromPlayer: false,
                  color: '#F97316',
                });
              }
            } else if (en.kind === 'interceptor') {
              en.fireTimer = 1.45;
              const ang = Math.atan2(st.py - en.y, st.px - en.x);
              st.bullets.push({
                x: en.x - 16,
                y: en.y,
                vx: Math.cos(ang) * 240,
                vy: Math.sin(ang) * 240,
                fromPlayer: false,
                color: '#FB7185',
              });
            } else {
              en.fireTimer = 2.2;
            }
          }

          // Enemy collision with player
          if (Math.abs(en.x - st.px) < en.w / 2 + 14 && Math.abs(en.y - st.py) < en.h / 2 + 10) {
            if (en.kind !== 'boss') en.hp = 0;
            damagePlayer();
          }
        }

        // Update Bullets & Hit Detection
        for (const b of st.bullets) {
          b.x += b.vx * dt;
          b.y += b.vy * dt;

          if (b.fromPlayer) {
            for (const en of st.enemies) {
              if (en.hp <= 0) continue;
              if (
                b.x >= en.x - en.w / 2 - 4 &&
                b.x <= en.x + en.w / 2 + 4 &&
                b.y >= en.y - en.h / 2 - 4 &&
                b.y <= en.y + en.h / 2 + 4
              ) {
                en.hp -= 1;
                b.x = W + 200;
                explode(b.x > W ? en.x : b.x, b.y, '#FDE047', 4);
                if (en.hp <= 0) {
                  st.score += en.points;
                  explode(en.x, en.y, en.kind === 'boss' ? '#F59E0B' : '#FB7185', en.kind === 'boss' ? 32 : 14);
                  sound.explosion();

                  // Drop power-up chance
                  const dropChance = en.kind === 'boss' ? 1 : en.kind === 'cruiser' ? 0.45 : 0.14;
                  if (Math.random() < dropChance) {
                    const r = Math.random();
                    const kind: DropKind = r < 0.36 ? 'SHIELD' : r < 0.72 ? 'DOUBLE' : 'RAPID';
                    st.drops.push({ x: en.x, y: en.y, vx: -95, kind });
                  }
                } else {
                  sound.hit();
                }
                break;
              }
            }
          } else {
            // Enemy bullet hitting player
            if (Math.abs(b.x - st.px) < 15 && Math.abs(b.y - st.py) < 11) {
              b.x = -200;
              damagePlayer();
            }
          }
        }

        st.bullets = st.bullets.filter((b) => b.x > -20 && b.x < W + 20 && b.y > -20 && b.y < H + 20);
        st.enemies = st.enemies.filter((e) => e.hp > 0 && e.x > -60);

        // Update Drops
        for (const d of st.drops) {
          d.x += d.vx * dt;
          if (Math.abs(d.x - st.px) < 28 && Math.abs(d.y - st.py) < 22) {
            sound.bonus();
            st.score += 100;
            if (d.kind === 'SHIELD') st.shieldHits = Math.min(3, st.shieldHits + 2);
            else if (d.kind === 'DOUBLE') st.doubleTimer = 12;
            else if (d.kind === 'RAPID') st.rapidTimer = 10;
            d.x = -100;
          }
        }
        st.drops = st.drops.filter((d) => d.x > -30);

        // Update Particles
        for (const pt of st.particles) {
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.life -= dt;
        }
        st.particles = st.particles.filter((p) => p.life > 0);

        // Sync HUD
        st.hudAcc += dt;
        if (st.hudAcc >= 0.08) {
          st.hudAcc = 0;
          setHud({
            score: st.score,
            wave: st.wave,
            lives: st.lives,
            shieldHits: st.shieldHits,
            doubleSec: Math.ceil(st.doubleTimer),
            rapidSec: Math.ceil(st.rapidTimer),
          });
        }
      }

      draw();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [onSaveRecord, records.skypatrol.highScore]);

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
      title="SKY PATROL 2D"
      subtitle="Shooter Arcade · Oleadas, Escudo y Doble Cañón"
      isPaused={phase === 'paused'}
      canPause={phase === 'playing' || phase === 'paused'}
      onTogglePause={handleTogglePause}
      onRestart={() => startGame(true)}
      onExit={onExit}
      muted={muted}
      onToggleMute={onToggleMute}
      onOpenVisualSettings={onOpenVisualSettings}
      onOpenLegal={onOpenLegal}
      hasTouchControlOption
      showTouchControls={showTouch}
      onToggleTouchControls={() => setShowTouch((v) => !v)}
      result={result}
      instructions="Muévete con Flechas / WASD (o D-Pad táctil). Dispara con Espacio/Z o mantén activado Auto-Disparo."
      extraToolbarSlot={
        <button
          type="button"
          onClick={() => {
            sound.click();
            setAutoFire((v) => !v);
          }}
          className={`retro-btn flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded px-3 py-1.5 text-xs font-semibold ${
            autoFire
              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/70'
              : 'bg-[#212838] text-slate-300'
          }`}
        >
          <Crosshair className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{autoFire ? 'Auto-Disparo: Sí' : 'Auto-Disparo: No'}</span>
        </button>
      }
      hudContent={
        <>
          <div className="flex flex-wrap items-center gap-5 text-xs">
            <div>
              <span className="text-slate-400">Puntaje: </span>
              <span className="font-bold text-amber-400">{hud.score}</span>
            </div>
            <div>
              <span className="text-slate-400">Oleada: </span>
              <span className="font-bold text-sky-400">{hud.wave}</span>
            </div>
            <div>
              <span className="text-slate-400">Vidas: </span>
              <span className="font-bold text-rose-400">{'♥'.repeat(Math.max(0, hud.lives))}</span>
            </div>
            <div>
              <span className="text-slate-400">Récord: </span>
              <span className="font-bold text-white">{Math.max(records.skypatrol.highScore, hud.score)}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs">
            {hud.shieldHits > 0 && (
              <span className="flex items-center gap-1 font-bold text-sky-400">
                <Shield className="h-3.5 w-3.5" /> ESCUDO ×{hud.shieldHits}
              </span>
            )}
            {hud.doubleSec > 0 && (
              <span className="flex items-center gap-1 font-bold text-amber-300">
                <Zap className="h-3.5 w-3.5" /> DOBLE {hud.doubleSec}s
              </span>
            )}
            {hud.rapidSec > 0 && <span className="font-bold text-emerald-400">RÁPIDO {hud.rapidSec}s</span>}
          </div>
        </>
      }
      touchControlsSlot={
        <TouchDPad
          mode="4way"
          onPress={(dir) => {
            keysRef.current[dir] = true;
          }}
          onRelease={(dir) => {
            keysRef.current[dir] = false;
          }}
          rightActions={
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                keysRef.current.fire = true;
                if (stateRef.current.phase === 'ready') startGame(true);
              }}
              onPointerUp={() => (keysRef.current.fire = false)}
              onPointerLeave={() => (keysRef.current.fire = false)}
              onPointerCancel={() => (keysRef.current.fire = false)}
              className="retro-btn-primary flex h-16 w-24 items-center justify-center rounded font-pixel text-xs font-bold"
            >
              FUEGO
            </button>
          }
        />
      }
    >
      <div className="relative w-full max-w-[680px]">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="pixel-art block aspect-[680/420] w-full rounded border-2 border-[#313C52] bg-[#070B14] shadow-[4px_4px_0px_#07090D]"
        />

        {waveNotice && phase === 'playing' && (
          <div className="pointer-events-none absolute inset-x-0 top-5 z-20 flex justify-center">
            <div className="retro-panel rounded bg-[#101319]/90 px-4 py-1.5 font-pixel text-xs text-sky-300 sm:text-sm">
              {waveNotice}
            </div>
          </div>
        )}

        {phase === 'ready' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center rounded bg-black/70 p-4">
            <div className="retro-panel w-full max-w-xs rounded-md bg-[#161B26] p-5 text-center">
              <h2 className="font-pixel text-lg text-sky-400">SKY PATROL 2D</h2>
              <p className="mt-2 text-xs text-slate-300">
                Esquiva ráfagas enemigas, derrota escuadrones y jefes cada 3 oleadas, y recoge mejoras de Escudo y Doble Cañón.
              </p>
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  startGame(true);
                }}
                className="retro-btn-primary mt-5 min-h-[44px] w-full rounded px-4 py-2 font-pixel text-xs font-bold"
              >
                Despegar misión
              </button>
            </div>
          </div>
        )}
      </div>
    </GameShell>
  );
};
