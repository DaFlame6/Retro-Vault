import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flame } from 'lucide-react';
import { GameShell, type GameResult } from '../components/GameShell';
import { TouchDPad } from '../components/TouchDPad';
import { sound } from '../utils/sound';
import type { VaultRecords } from '../utils/storage';
import type { LegalModalType } from '../components/LegalModals';

interface TurboHighwayGameProps {
  records: VaultRecords;
  onSaveRecord: (updater: (prev: VaultRecords) => { next: VaultRecords; isNewRecord: boolean }) => boolean;
  onExit: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onOpenVisualSettings: () => void;
  defaultTouch: boolean;
  onOpenLegal?: (type: LegalModalType) => void;
}

interface TrafficCar {
  id: number;
  lane: number; // -1, 0, 1
  z: number; // 0 (horizon) -> 1 (player plane)
  speed: number;
  kind: 'coupe' | 'van' | 'truck';
  color: string;
  overtaken: boolean;
}

const W = 640;
const H = 420;
const HORIZON_Y = 148;
const CHECKPOINT_DIST = 1200; // meters per checkpoint

export const TurboHighwayGame: React.FC<TurboHighwayGameProps> = ({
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
  const [hud, setHud] = useState({
    speedKmh: 0,
    score: 0,
    timeLeft: 35,
    nitro: 100,
    checkpoints: 0,
    distance: 0,
  });
  const [banner, setBanner] = useState<string | null>(null);
  const [result, setResult] = useState<GameResult | null>(null);
  const [showTouch, setShowTouch] = useState(defaultTouch);

  const keysRef = useRef({
    left: false,
    right: false,
    up: false,
    down: false,
    nitro: false,
  });

  const gameRef = useRef<{
    phase: 'ready' | 'playing' | 'paused' | 'gameover';
    playerX: number; // -1.3 .. 1.3 road units
    speed: number; // km/h
    nitro: number; // 0..100
    distance: number; // meters
    nextCheckpoint: number;
    checkpoints: number;
    timeLeft: number;
    score: number;
    roadOffset: number;
    curve: number;
    targetCurve: number;
    curveTimer: number;
    spawnTimer: number;
    traffic: TrafficCar[];
    nextCarId: number;
    shakeTimer: number;
    invulnTimer: number;
    nitroSoundCooldown: number;
    hudSyncTimer: number;
  }>({
    phase: 'ready',
    playerX: 0,
    speed: 0,
    nitro: 100,
    distance: 0,
    nextCheckpoint: CHECKPOINT_DIST,
    checkpoints: 0,
    timeLeft: 35,
    score: 0,
    roadOffset: 0,
    curve: 0,
    targetCurve: 0,
    curveTimer: 4,
    spawnTimer: 0.9,
    traffic: [],
    nextCarId: 1,
    shakeTimer: 0,
    invulnTimer: 0,
    nitroSoundCooldown: 0,
    hudSyncTimer: 0,
  });

  const startOrRestart = useCallback((immediatePlay: boolean) => {
    const nextPhase = immediatePlay ? 'playing' : 'ready';
    gameRef.current = {
      phase: nextPhase,
      playerX: 0,
      speed: immediatePlay ? 90 : 0,
      nitro: 100,
      distance: 0,
      nextCheckpoint: CHECKPOINT_DIST,
      checkpoints: 0,
      timeLeft: 35,
      score: 0,
      roadOffset: 0,
      curve: 0,
      targetCurve: 0,
      curveTimer: 3.5,
      spawnTimer: 0.9,
      traffic: [],
      nextCarId: 1,
      shakeTimer: 0,
      invulnTimer: 0,
      nitroSoundCooldown: 0,
      hudSyncTimer: 0,
    };
    setHud({
      speedKmh: immediatePlay ? 90 : 0,
      score: 0,
      timeLeft: 35,
      nitro: 100,
      checkpoints: 0,
      distance: 0,
    });
    setBanner(null);
    setResult(null);
    setPhase(nextPhase);
  }, []);

  // Keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') {
        e.preventDefault();
        keysRef.current.left = true;
      } else if (k === 'arrowright' || k === 'd') {
        e.preventDefault();
        keysRef.current.right = true;
      } else if (k === 'arrowup' || k === 'w') {
        e.preventDefault();
        keysRef.current.up = true;
      } else if (k === 'arrowdown' || k === 's') {
        e.preventDefault();
        keysRef.current.down = true;
      } else if (k === ' ' || k === 'shift') {
        e.preventDefault();
        keysRef.current.nitro = true;
        if (gameRef.current.phase === 'ready') {
          sound.click();
          startOrRestart(true);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') keysRef.current.left = false;
      else if (k === 'arrowright' || k === 'd') keysRef.current.right = false;
      else if (k === 'arrowup' || k === 'w') keysRef.current.up = false;
      else if (k === 'arrowdown' || k === 's') keysRef.current.down = false;
      else if (k === ' ' || k === 'shift') keysRef.current.nitro = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [startOrRestart]);

  // RAF Loop with deltaTime
  useEffect(() => {
    let rafId = 0;
    let last = performance.now();

    const finishRace = () => {
      const g = gameRef.current;
      g.phase = 'gameover';
      setPhase('gameover');
      sound.gameOver();

      const finalScore = Math.floor(g.score);
      const finalDist = Math.floor(g.distance);
      const finalCp = g.checkpoints;

      const isNew = onSaveRecord((prev) => {
        const isRec = finalScore > prev.turbo.highScore;
        return {
          isNewRecord: isRec,
          next: {
            ...prev,
            turbo: {
              highScore: Math.max(prev.turbo.highScore, finalScore),
              bestDistance: Math.max(prev.turbo.bestDistance, finalDist),
              bestCheckpoints: Math.max(prev.turbo.bestCheckpoints, finalCp),
              gamesPlayed: prev.turbo.gamesPlayed + 1,
            },
          },
        };
      });

      setResult({
        outcome: finalCp >= 2 ? 'win' : 'gameover',
        title: 'TIEMPO AGOTADO',
        subtitle: `Recorriste ${finalDist} m en Turbo Highway`,
        isNewRecord: isNew,
        stats: [
          { label: 'Puntaje final', value: `${finalScore} pts` },
          { label: 'Distancia', value: `${finalDist} m` },
          { label: 'Checkpoints', value: `${finalCp}` },
          { label: 'Récord personal', value: `${Math.max(records.turbo.highScore, finalScore)} pts` },
        ],
      });
    };

    const drawRoadScene = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const g = gameRef.current;

      ctx.save();
      if (g.shakeTimer > 0) {
        const mag = g.shakeTimer * 18;
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }

      // 1. Sunset Sky Gradient
      const sky = ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
      sky.addColorStop(0, '#13162D');
      sky.addColorStop(0.5, '#3B2358');
      sky.addColorStop(0.85, '#B45309');
      sky.addColorStop(1, '#F59E0B');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, HORIZON_Y);

      // Retro Pixel Sun
      const sunX = W * 0.5 - g.curve * 48;
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(sunX, HORIZON_Y - 22, 34, 0, Math.PI * 2);
      ctx.fill();
      // Horizontal sunset scanline cutouts across the sun
      ctx.fillStyle = '#D97706';
      for (let sy = HORIZON_Y - 12; sy < HORIZON_Y + 6; sy += 6) {
        ctx.fillRect(sunX - 36, sy, 72, 2);
      }

      // Parallax Mountains
      const mtnShift = -g.curve * 70;
      ctx.fillStyle = '#251B42';
      ctx.beginPath();
      ctx.moveTo(0, HORIZON_Y);
      for (let mx = -80; mx <= W + 80; mx += 70) {
        const peak = 28 + Math.abs(Math.sin((mx + 20) * 0.02)) * 34;
        ctx.lineTo(mx + mtnShift * 0.4, HORIZON_Y - peak);
        ctx.lineTo(mx + 35 + mtnShift * 0.4, HORIZON_Y);
      }
      ctx.lineTo(W, HORIZON_Y);
      ctx.closePath();
      ctx.fill();

      // 2. Pseudo-3D Perspective Ground & Road Strips
      const strips = H - HORIZON_Y;
      for (let i = 0; i < strips; i += 2) {
        const y = HORIZON_Y + i;
        const p = Math.max(0.015, i / strips); // depth 0..1
        const perspective = Math.pow(p, 1.35);

        // World z coordinate scrolling smoothly
        const worldZ = 1 / (p + 0.045) + g.roadOffset;
        const stripe = Math.floor(worldZ * 1.15) % 2 === 0;

        // Grass alternating bands
        ctx.fillStyle = stripe ? '#14532D' : '#166534';
        ctx.fillRect(0, y, W, 2);

        // Road center shifts by curve * (1 - p)^2 and playerX
        const curveOffset = g.curve * Math.pow(1 - p, 2) * 190;
        const roadCenter = W / 2 + curveOffset - g.playerX * perspective * 145;
        const roadHalfW = 28 + perspective * 245;
        const curbW = 4 + perspective * 20;

        // Red/White Rumble Strips
        ctx.fillStyle = stripe ? '#EF4444' : '#F8FAFC';
        ctx.fillRect(roadCenter - roadHalfW - curbW, y, curbW, 2);
        ctx.fillRect(roadCenter + roadHalfW, y, curbW, 2);

        // Asphalt
        ctx.fillStyle = stripe ? '#272E3B' : '#2C3442';
        ctx.fillRect(roadCenter - roadHalfW, y, roadHalfW * 2, 2);

        // 3-Lane Dashed Dividers (at -1/3 and +1/3 of road width)
        if (stripe) {
          const laneOffset = roadHalfW * 0.34;
          const dashW = Math.max(1.5, perspective * 6);
          ctx.fillStyle = '#F8FAFC';
          ctx.fillRect(roadCenter - laneOffset - dashW / 2, y, dashW, 2);
          ctx.fillRect(roadCenter + laneOffset - dashW / 2, y, dashW, 2);
        }
      }

      // Draw Checkpoint Arch when approaching checkpoint
      const distToCp = g.nextCheckpoint - g.distance;
      if (distToCp > 0 && distToCp < 240) {
        const cpP = 1 - distToCp / 240;
        const persp = Math.pow(cpP, 1.35);
        const cpY = HORIZON_Y + cpP * strips;
        const cpCenter = W / 2 + g.curve * Math.pow(1 - cpP, 2) * 190 - g.playerX * persp * 145;
        const cpHalfW = 30 + persp * 265;
        const postH = 18 + persp * 95;
        const postW = Math.max(3, persp * 12);

        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(cpCenter - cpHalfW - postW, cpY - postH, postW, postH);
        ctx.fillRect(cpCenter + cpHalfW, cpY - postH, postW, postH);
        ctx.fillStyle = '#111827';
        ctx.fillRect(cpCenter - cpHalfW - postW, cpY - postH, (cpHalfW + postW) * 2, Math.max(8, persp * 22));
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 2;
        ctx.strokeRect(cpCenter - cpHalfW - postW, cpY - postH, (cpHalfW + postW) * 2, Math.max(8, persp * 22));
        if (persp > 0.2) {
          ctx.fillStyle = '#FDE047';
          ctx.font = `bold ${Math.max(8, Math.floor(persp * 16))}px monospace`;
          ctx.textAlign = 'center';
          ctx.fillText('CHECKPOINT', cpCenter, cpY - postH + Math.max(7, persp * 16));
        }
      }

      // 3. Traffic Cars (sorted back-to-front by z)
      const sortedCars = [...g.traffic].sort((a, b) => a.z - b.z);
      for (const car of sortedCars) {
        if (car.z < 0.03 || car.z > 1.15) continue;
        const persp = Math.pow(car.z, 1.35);
        const y = HORIZON_Y + car.z * strips;
        const curveOffset = g.curve * Math.pow(1 - car.z, 2) * 190;
        const roadCenter = W / 2 + curveOffset - g.playerX * persp * 145;
        const roadHalfW = 28 + persp * 245;
        const carX = roadCenter + car.lane * roadHalfW * 0.62;

        const baseW = car.kind === 'truck' ? 88 : car.kind === 'van' ? 76 : 70;
        const baseH = car.kind === 'truck' ? 68 : car.kind === 'van' ? 52 : 38;
        const cw = Math.max(8, baseW * persp);
        const ch = Math.max(6, baseH * persp);

        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(carX - cw * 0.55, y - ch * 0.08, cw * 1.1, Math.max(3, ch * 0.16));

        // Body
        ctx.fillStyle = car.color;
        ctx.fillRect(carX - cw / 2, y - ch, cw, ch * 0.85);

        // Roof / Cabin
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(carX - cw * 0.36, y - ch * 0.92, cw * 0.72, ch * 0.32);

        // Wheels
        ctx.fillStyle = '#09090B';
        ctx.fillRect(carX - cw * 0.48, y - ch * 0.25, cw * 0.2, ch * 0.25);
        ctx.fillRect(carX + cw * 0.28, y - ch * 0.25, cw * 0.2, ch * 0.25);

        // Taillights
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(carX - cw * 0.44, y - ch * 0.42, cw * 0.18, Math.max(2, ch * 0.14));
        ctx.fillRect(carX + cw * 0.26, y - ch * 0.42, cw * 0.18, Math.max(2, ch * 0.14));
      }

      // 4. Player Retro Sports Car
      const px = W / 2;
      const py = H - 34;
      const steerLean = (keysRef.current.right ? 1 : 0) - (keysRef.current.left ? 1 : 0);
      const blinkHide = g.invulnTimer > 0 && Math.floor(g.invulnTimer * 16) % 2 === 0;

      if (!blinkHide) {
        ctx.save();
        ctx.translate(px + steerLean * 6, py);

        // Ground shadow
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(-52, 8, 104, 14);

        // Rear tires
        ctx.fillStyle = '#0A0D12';
        ctx.fillRect(-48, -6, 18, 20);
        ctx.fillRect(30, -6, 18, 20);

        // Lower chassis (crimson red Ferrari/OutRun vibe)
        ctx.fillStyle = '#DC2626';
        ctx.fillRect(-44, -22, 88, 26);

        // Upper deck & spoiler
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(-38, -32, 76, 14);
        ctx.fillStyle = '#991B1B';
        ctx.fillRect(-46, -26, 92, 5);

        // Rear windshield
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(-26, -34, 52, 12);
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(-22, -32, 44, 3);

        // Taillights & License Plate
        ctx.fillStyle = keysRef.current.down ? '#FCA5A5' : '#F59E0B';
        ctx.fillRect(-40, -14, 16, 7);
        ctx.fillRect(24, -14, 16, 7);
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(-10, -13, 20, 8);

        // Nitro flames!
        const nitroActive = keysRef.current.nitro && g.nitro > 2 && g.phase === 'playing';
        if (nitroActive) {
          const fl = 14 + Math.random() * 14;
          ctx.fillStyle = '#38BDF8';
          ctx.fillRect(-24, 4, 10, fl);
          ctx.fillRect(14, 4, 10, fl);
          ctx.fillStyle = '#FEF08A';
          ctx.fillRect(-22, 4, 6, fl * 0.6);
          ctx.fillRect(16, 4, 6, fl * 0.6);
        }

        ctx.restore();
      }

      // Speed Lines during Nitro
      if (g.speed > 255 && g.phase === 'playing') {
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 2;
        for (let s = 0; s < 8; s++) {
          const sx = (s * 97 + Math.floor(g.roadOffset * 180)) % W;
          ctx.beginPath();
          ctx.moveTo(sx, HORIZON_Y + 10);
          ctx.lineTo(sx + (sx < W / 2 ? -35 : 35), H);
          ctx.stroke();
        }
      }

      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const g = gameRef.current;

      if (g.phase === 'playing') {
        const keys = keysRef.current;
        const usingNitro = keys.nitro && g.nitro > 1;
        const maxSpeed = usingNitro ? 330 : keys.up ? 245 : 210;

        if (usingNitro) {
          g.nitro = Math.max(0, g.nitro - 34 * dt);
          g.speed = Math.min(maxSpeed, g.speed + 230 * dt);
          g.nitroSoundCooldown -= dt;
          if (g.nitroSoundCooldown <= 0) {
            sound.nitro();
            g.nitroSoundCooldown = 0.28;
          }
        } else if (keys.down) {
          g.speed = Math.max(45, g.speed - 260 * dt);
          g.nitro = Math.min(100, g.nitro + 10 * dt);
        } else {
          if (g.speed < maxSpeed) {
            g.speed = Math.min(maxSpeed, g.speed + 110 * dt);
          } else {
            g.speed = Math.max(maxSpeed, g.speed - 140 * dt);
          }
          g.nitro = Math.min(100, g.nitro + 12 * dt);
        }

        // Steering + off-road drag + subtle curve centrifugal pull
        const steerSpeed = 1.95 * (0.45 + Math.min(1, g.speed / 200) * 0.55);
        if (keys.left) g.playerX -= steerSpeed * dt;
        if (keys.right) g.playerX += steerSpeed * dt;
        g.playerX -= g.curve * (g.speed / 300) * 0.52 * dt;
        g.playerX = Math.max(-1.28, Math.min(1.28, g.playerX));

        // Off-road shoulder slows car slightly
        if (Math.abs(g.playerX) > 0.98) {
          g.speed = Math.max(70, g.speed - 125 * dt);
        }

        // Dynamic highway curves
        g.curveTimer -= dt;
        if (g.curveTimer <= 0) {
          g.curveTimer = 2.8 + Math.random() * 3.5;
          g.targetCurve = (Math.random() * 2 - 1) * 0.85;
        }
        g.curve += (g.targetCurve - g.curve) * Math.min(1, dt * 1.4);

        // Advance distance & road scroll
        const metersDelta = (g.speed / 3.6) * dt * 1.9;
        g.distance += metersDelta;
        g.roadOffset += (g.speed / 42) * dt;
        g.score += metersDelta * (usingNitro ? 2.2 : 1.0);

        // Countdown timer & Checkpoints
        g.timeLeft -= dt;
        if (g.distance >= g.nextCheckpoint) {
          g.checkpoints += 1;
          g.nextCheckpoint += CHECKPOINT_DIST;
          const timeBonus = Math.max(10, 17 - g.checkpoints);
          g.timeLeft = Math.min(60, g.timeLeft + timeBonus);
          g.score += 500;
          g.nitro = Math.min(100, g.nitro + 35);
          sound.checkpoint();
          setBanner(`¡CHECKPOINT ${g.checkpoints}! +${timeBonus}s · +500 PTS`);
          window.setTimeout(() => setBanner(null), 1900);
        }

        if (g.timeLeft <= 0) {
          g.timeLeft = 0;
          finishRace();
        }

        // Timers
        if (g.shakeTimer > 0) g.shakeTimer = Math.max(0, g.shakeTimer - dt);
        if (g.invulnTimer > 0) g.invulnTimer = Math.max(0, g.invulnTimer - dt);

        // Spawn Traffic
        g.spawnTimer -= dt;
        const spawnInterval = Math.max(0.42, 1.05 - g.checkpoints * 0.07);
        if (g.spawnTimer <= 0 && g.traffic.length < 7) {
          g.spawnTimer = spawnInterval * (0.7 + Math.random() * 0.6);
          const lanes = [-0.82, 0, 0.82];
          // Avoid blocking all 3 lanes at the exact same z
          const nearSpawnLanes = g.traffic.filter((c) => c.z < 0.28).map((c) => c.lane);
          const availableLanes = lanes.filter((l) => !nearSpawnLanes.includes(l));
          if (availableLanes.length > 0) {
            const lane = availableLanes[Math.floor(Math.random() * availableLanes.length)];
            const kinds: Array<{ kind: TrafficCar['kind']; color: string; spd: number }> = [
              { kind: 'coupe', color: '#38BDF8', spd: 125 },
              { kind: 'coupe', color: '#A855F7', spd: 135 },
              { kind: 'van', color: '#FACC15', spd: 105 },
              { kind: 'truck', color: '#10B981', spd: 90 },
            ];
            const pick = kinds[Math.floor(Math.random() * kinds.length)];
            g.traffic.push({
              id: g.nextCarId++,
              lane,
              z: 0.04,
              speed: pick.spd + Math.random() * 25,
              kind: pick.kind,
              color: pick.color,
              overtaken: false,
            });
          }
        }

        // Update Traffic & Collisions
        for (const car of g.traffic) {
          const relSpeed = Math.max(25, g.speed - car.speed * 0.55);
          car.z += (relSpeed / 260) * dt * (0.35 + car.z * 1.45);

          // Collision plane near player
          if (car.z >= 0.83 && car.z <= 0.98 && g.invulnTimer <= 0) {
            const dx = Math.abs(g.playerX - car.lane * 0.72);
            const hitThreshold = car.kind === 'truck' ? 0.36 : 0.31;
            if (dx < hitThreshold) {
              g.speed = Math.max(55, g.speed * 0.35);
              g.shakeTimer = 0.42;
              g.invulnTimer = 1.1;
              g.timeLeft = Math.max(0.5, g.timeLeft - 2.5);
              sound.explosion();
              setBanner('¡IMPACTO! -2.5s');
              window.setTimeout(() => setBanner(null), 900);
            }
          }

          if (car.z > 1.0 && !car.overtaken) {
            car.overtaken = true;
            g.score += 75;
            g.nitro = Math.min(100, g.nitro + 8);
          }
        }

        g.traffic = g.traffic.filter((c) => c.z < 1.18);

        // Throttled React HUD sync
        g.hudSyncTimer += dt;
        if (g.hudSyncTimer >= 0.08) {
          g.hudSyncTimer = 0;
          setHud({
            speedKmh: Math.round(g.speed),
            score: Math.floor(g.score),
            timeLeft: Math.ceil(g.timeLeft),
            nitro: Math.round(g.nitro),
            checkpoints: g.checkpoints,
            distance: Math.floor(g.distance),
          });
        }
      }

      drawRoadScene();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [onSaveRecord, records.turbo.highScore]);

  const handleTogglePause = useCallback(() => {
    const g = gameRef.current;
    if (g.phase === 'playing') {
      g.phase = 'paused';
      setPhase('paused');
    } else if (g.phase === 'paused') {
      g.phase = 'playing';
      setPhase('playing');
    }
  }, []);

  return (
    <GameShell
      title="TURBO HIGHWAY 2D"
      subtitle="Carreras estilo SNES · Checkpoints y Nitro"
      isPaused={phase === 'paused'}
      canPause={phase === 'playing' || phase === 'paused'}
      onTogglePause={handleTogglePause}
      onRestart={() => startOrRestart(true)}
      onExit={onExit}
      muted={muted}
      onToggleMute={onToggleMute}
      onOpenVisualSettings={onOpenVisualSettings}
      onOpenLegal={onOpenLegal}
      hasTouchControlOption
      showTouchControls={showTouch}
      onToggleTouchControls={() => setShowTouch((v) => !v)}
      result={result}
      instructions="←/→ o A/D para girar, ↑/W acelerar al máximo, ↓/S frenar, Espacio/Shift para activar Nitro."
      hudContent={
        <>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div>
              <span className="text-slate-400">Velocidad: </span>
              <span className="font-bold text-amber-400">{hud.speedKmh} km/h</span>
            </div>
            <div>
              <span className="text-slate-400">Tiempo: </span>
              <span className={`font-bold ${hud.timeLeft <= 8 ? 'text-rose-400' : 'text-emerald-400'}`}>
                {hud.timeLeft}s
              </span>
            </div>
            <div>
              <span className="text-slate-400">Puntaje: </span>
              <span className="font-bold text-white">{hud.score}</span>
            </div>
            <div>
              <span className="text-slate-400">CP: </span>
              <span className="font-bold text-sky-400">{hud.checkpoints}</span>
            </div>
            <div className="hidden sm:block">
              <span className="text-slate-400">Dist: </span>
              <span className="font-bold text-slate-200">{hud.distance} m</span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <Flame className="h-3.5 w-3.5 text-sky-400" />
            <span className="text-slate-400">Nitro</span>
            <div className="h-3 w-24 overflow-hidden border border-[#3B4A68] bg-[#0B0F15]">
              <div
                className="h-full bg-gradient-to-r from-sky-500 to-amber-400 transition-[width] duration-75"
                style={{ width: `${hud.nitro}%` }}
              />
            </div>
          </div>
        </>
      }
      touchControlsSlot={
        <TouchDPad
          mode="horizontal"
          onPress={(dir) => {
            if (dir === 'left') keysRef.current.left = true;
            if (dir === 'right') keysRef.current.right = true;
          }}
          onRelease={(dir) => {
            if (dir === 'left') keysRef.current.left = false;
            if (dir === 'right') keysRef.current.right = false;
          }}
          rightActions={
            <>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  keysRef.current.down = true;
                }}
                onPointerUp={() => (keysRef.current.down = false)}
                onPointerLeave={() => (keysRef.current.down = false)}
                onPointerCancel={() => (keysRef.current.down = false)}
                className="retro-btn flex h-14 items-center justify-center rounded bg-[#232B3E] px-4 text-xs font-bold text-slate-200 active:bg-rose-500 active:text-white"
              >
                FRENO
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  keysRef.current.nitro = true;
                  if (gameRef.current.phase === 'ready') startOrRestart(true);
                }}
                onPointerUp={() => (keysRef.current.nitro = false)}
                onPointerLeave={() => (keysRef.current.nitro = false)}
                onPointerCancel={() => (keysRef.current.nitro = false)}
                className="retro-btn-primary flex h-14 items-center gap-1.5 rounded px-4 font-pixel text-xs font-bold"
              >
                <Flame className="h-4 w-4" />
                <span>NITRO</span>
              </button>
            </>
          }
        />
      }
    >
      <div className="relative w-full max-w-[640px]">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="pixel-art block aspect-[640/420] w-full rounded border-2 border-[#313C52] bg-[#13162D] shadow-[4px_4px_0px_#07090D]"
        />

        {banner && phase === 'playing' && (
          <div className="pointer-events-none absolute inset-x-0 top-5 z-20 flex justify-center">
            <div className="retro-panel rounded bg-[#101319]/90 px-4 py-1.5 font-pixel text-xs text-amber-300 sm:text-sm">
              {banner}
            </div>
          </div>
        )}

        {phase === 'ready' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center rounded bg-black/70 p-4">
            <div className="retro-panel w-full max-w-xs rounded-md bg-[#161B26] p-5 text-center">
              <h2 className="font-pixel text-lg text-amber-400">TURBO HIGHWAY 2D</h2>
              <p className="mt-2 text-xs text-slate-300">
                Esquiva el tráfico, usa Nitro para adelantar y cruza cada Checkpoint antes de que el reloj llegue a cero.
              </p>
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  startOrRestart(true);
                }}
                className="retro-btn-primary mt-5 min-h-[44px] w-full rounded px-4 py-2 font-pixel text-xs font-bold"
              >
                Arrancar carrera
              </button>
            </div>
          </div>
        )}
      </div>
    </GameShell>
  );
};
