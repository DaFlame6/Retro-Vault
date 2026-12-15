import type { VaultRecords } from '../utils/storage';
import { formatTime } from '../utils/storage';

export type GameId =
  | 'snake'
  | 'solitaire'
  | 'minesweeper'
  | 'turbo'
  | 'breaker'
  | 'skypatrol';

export type GameCategory = 'table' | 'arcade';

export interface GameCatalogItem {
  id: GameId;
  title: string;
  subtitle: string;
  category: GameCategory;
  categoryLabel: string;
  mediaFormat: 'floppy' | 'cartridge';
  formatLabel: string;
  era: string;
  accentHex: string;
  imageUrl: string;
  shortDesc: string;
  controlsHint: string;
  getRecordSummary: (records: VaultRecords) => { label: string; value: string };
}

export const GAMES_CATALOG: GameCatalogItem[] = [
  {
    id: 'snake',
    title: 'SNAKE CLASSIC',
    subtitle: 'La Serpiente',
    category: 'table',
    categoryLabel: 'Clásicos de Mesa / Lógica',
    mediaFormat: 'floppy',
    formatLabel: 'Disquete 3.5"',
    era: '1991',
    accentHex: '#10B981',
    imageUrl: '/src/assets/images/cart_snake_classic_1797311962507.jpg',
    shortDesc: 'Come manzanas y frutas bonus temporales en modo Clásico o Sin Muros con 3 velocidades.',
    controlsHint: 'Flechas / WASD · D-Pad o deslizar',
    getRecordSummary: (r) => ({
      label: 'Mejor puntaje',
      value: r.snake.highScore > 0 ? `${r.snake.highScore} pts` : 'Sin récord',
    }),
  },
  {
    id: 'solitaire',
    title: 'SOLITAIRE KLONDIKE',
    subtitle: 'Solitario Clásico',
    category: 'table',
    categoryLabel: 'Clásicos de Mesa / Lógica',
    mediaFormat: 'floppy',
    formatLabel: 'Disquete 3.5"',
    era: '1995',
    accentHex: '#DC2626',
    imageUrl: '/src/assets/images/cart_solitaire_klondike_1797311962851.jpg',
    shortDesc: 'Baraja completa de 52 cartas, 7 columnas, arrastrar o tocar, doble clic a base y Deshacer.',
    controlsHint: 'Clic / Arrastrar · Doble clic a base',
    getRecordSummary: (r) => ({
      label: r.solitaire.wins > 0 ? `Victorias: ${r.solitaire.wins}` : 'Mejor tiempo',
      value:
        r.solitaire.bestTimeSec !== null
          ? formatTime(r.solitaire.bestTimeSec)
          : r.solitaire.wins > 0
            ? `${r.solitaire.wins} ganadas`
            : 'Sin récord',
    }),
  },
  {
    id: 'minesweeper',
    title: 'MINESWEEPER 95',
    subtitle: 'Buscaminas Retro',
    category: 'table',
    categoryLabel: 'Clásicos de Mesa / Lógica',
    mediaFormat: 'floppy',
    formatLabel: 'Disquete 3.5"',
    era: '1995',
    accentHex: '#3B82F6',
    imageUrl: '/src/assets/images/cart_minesweeper_95_1797311963913.jpg',
    shortDesc: 'Niveles Principiante, Intermedio y Experto. Primera jugada segura y apertura en cascada.',
    controlsHint: 'Clic izq: abrir · Clic der / Bandera',
    getRecordSummary: (r) => {
      const best =
        r.minesweeper.bestTimes.beginner ??
        r.minesweeper.bestTimes.intermediate ??
        r.minesweeper.bestTimes.expert;
      return {
        label: r.minesweeper.wins > 0 ? `Victorias: ${r.minesweeper.wins}` : 'Mejor tiempo',
        value: best !== null ? `${best}s` : 'Sin récord',
      };
    },
  },
  {
    id: 'turbo',
    title: 'TURBO HIGHWAY 2D',
    subtitle: 'Carreras estilo SNES',
    category: 'arcade',
    categoryLabel: 'Arcade Acción',
    mediaFormat: 'cartridge',
    formatLabel: 'Cartucho 16-Bit',
    era: '1993',
    accentHex: '#F59E0B',
    imageUrl: '/src/assets/images/cart_turbo_highway_1797311962116.jpg',
    shortDesc: 'Autopista en perspectiva con rivales, nitro recargable, velocidad en km/h y checkpoints.',
    controlsHint: 'Flechas / WASD · Espacio: Nitro',
    getRecordSummary: (r) => ({
      label: 'Mejor puntaje',
      value: r.turbo.highScore > 0 ? `${r.turbo.highScore} pts` : 'Sin récord',
    }),
  },
  {
    id: 'breaker',
    title: 'BRICK BREAKER',
    subtitle: 'Arkanoid / Breakout',
    category: 'arcade',
    categoryLabel: 'Arcade Acción',
    mediaFormat: 'cartridge',
    formatLabel: 'Cartucho 16-Bit',
    era: '1992',
    accentHex: '#EAB308',
    imageUrl: '/src/assets/images/cart_brick_breaker_1797311965518.jpg',
    shortDesc: 'Rebote angular, bloques blindados, niveles progresivos y power-ups de multibola y láser.',
    controlsHint: 'Mouse / Toque / A-D · Espacio: Láser',
    getRecordSummary: (r) => ({
      label: r.breaker.bestLevel > 0 ? `Nivel máx: ${r.breaker.bestLevel}` : 'Mejor puntaje',
      value: r.breaker.highScore > 0 ? `${r.breaker.highScore} pts` : 'Sin récord',
    }),
  },
  {
    id: 'skypatrol',
    title: 'SKY PATROL 2D',
    subtitle: 'Shooter Arcade',
    category: 'arcade',
    categoryLabel: 'Arcade Acción',
    mediaFormat: 'cartridge',
    formatLabel: 'Cartucho 16-Bit',
    era: '1994',
    accentHex: '#38BDF8',
    imageUrl: '/src/assets/images/cart_sky_patrol_1797311965686.jpg',
    shortDesc: 'Desplazamiento lateral, oleadas progresivas, disparos rápidos, escudo y doble cañón.',
    controlsHint: 'Flechas / WASD · Espacio: Disparo',
    getRecordSummary: (r) => ({
      label: r.skypatrol.bestWave > 0 ? `Oleada máx: ${r.skypatrol.bestWave}` : 'Mejor puntaje',
      value: r.skypatrol.highScore > 0 ? `${r.skypatrol.highScore} pts` : 'Sin récord',
    }),
  },
];
