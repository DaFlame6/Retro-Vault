export type MinesweeperDifficulty = 'beginner' | 'intermediate' | 'expert';
export type PhosphorPalette = 'rgb' | 'green' | 'amber' | 'monochrome';

export interface VaultRecords {
  snake: {
    highScore: number;
    gamesPlayed: number;
  };
  solitaire: {
    wins: number;
    bestTimeSec: number | null;
    fewestMoves: number | null;
    gamesPlayed: number;
  };
  minesweeper: {
    wins: number;
    bestTimes: Record<MinesweeperDifficulty, number | null>;
    gamesPlayed: number;
  };
  turbo: {
    highScore: number;
    bestDistance: number;
    bestCheckpoints: number;
    gamesPlayed: number;
  };
  breaker: {
    highScore: number;
    bestLevel: number;
    gamesPlayed: number;
  };
  skypatrol: {
    highScore: number;
    bestWave: number;
    gamesPlayed: number;
  };
}

export interface VaultPrefs {
  muted: boolean;
  crtEnabled: boolean;
  cabinetFrame: boolean;
  phosphorPalette: PhosphorPalette;
}

const RECORDS_KEY = 'retro_vault_records_v1';
const PREFS_KEY = 'retro_vault_prefs_v1';

export const DEFAULT_RECORDS: VaultRecords = {
  snake: { highScore: 0, gamesPlayed: 0 },
  solitaire: { wins: 0, bestTimeSec: null, fewestMoves: null, gamesPlayed: 0 },
  minesweeper: {
    wins: 0,
    bestTimes: { beginner: null, intermediate: null, expert: null },
    gamesPlayed: 0,
  },
  turbo: { highScore: 0, bestDistance: 0, bestCheckpoints: 0, gamesPlayed: 0 },
  breaker: { highScore: 0, bestLevel: 0, gamesPlayed: 0 },
  skypatrol: { highScore: 0, bestWave: 0, gamesPlayed: 0 },
};

export const DEFAULT_PREFS: VaultPrefs = {
  muted: false,
  crtEnabled: true,
  cabinetFrame: false,
  phosphorPalette: 'rgb',
};

const VALID_PALETTES: PhosphorPalette[] = ['rgb', 'green', 'amber', 'monochrome'];

export function loadRecords(): VaultRecords {
  try {
    const raw = localStorage.getItem(RECORDS_KEY);
    if (!raw) return structuredClone(DEFAULT_RECORDS);
    const parsed = JSON.parse(raw) as Partial<VaultRecords>;
    return {
      snake: { ...DEFAULT_RECORDS.snake, ...(parsed.snake ?? {}) },
      solitaire: { ...DEFAULT_RECORDS.solitaire, ...(parsed.solitaire ?? {}) },
      minesweeper: {
        ...DEFAULT_RECORDS.minesweeper,
        ...(parsed.minesweeper ?? {}),
        bestTimes: {
          ...DEFAULT_RECORDS.minesweeper.bestTimes,
          ...(parsed.minesweeper?.bestTimes ?? {}),
        },
      },
      turbo: { ...DEFAULT_RECORDS.turbo, ...(parsed.turbo ?? {}) },
      breaker: { ...DEFAULT_RECORDS.breaker, ...(parsed.breaker ?? {}) },
      skypatrol: { ...DEFAULT_RECORDS.skypatrol, ...(parsed.skypatrol ?? {}) },
    };
  } catch {
    return structuredClone(DEFAULT_RECORDS);
  }
}

export function saveRecords(records: VaultRecords): void {
  try {
    localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
  } catch {
    // Ignore quota errors
  }
}

export function resetAllRecords(): VaultRecords {
  const fresh = structuredClone(DEFAULT_RECORDS);
  saveRecords(fresh);
  return fresh;
}

export function loadPrefs(): VaultPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<VaultPrefs>;
    const palette =
      parsed.phosphorPalette && VALID_PALETTES.includes(parsed.phosphorPalette)
        ? parsed.phosphorPalette
        : DEFAULT_PREFS.phosphorPalette;
    return {
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_PREFS.muted,
      crtEnabled: typeof parsed.crtEnabled === 'boolean' ? parsed.crtEnabled : DEFAULT_PREFS.crtEnabled,
      cabinetFrame: typeof parsed.cabinetFrame === 'boolean' ? parsed.cabinetFrame : DEFAULT_PREFS.cabinetFrame,
      phosphorPalette: palette,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePrefs(prefs: VaultPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore quota errors
  }
}

export function formatTime(totalSeconds: number | null): string {
  if (totalSeconds === null || !Number.isFinite(totalSeconds)) return '--:--';
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
