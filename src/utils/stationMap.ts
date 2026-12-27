import type {RoomId} from '../types';

export const TILE_SIZE = 16; // Logical pixel art tile size
export const MAP_COLS = 30;
export const MAP_ROWS = 18;
export const WORLD_W = MAP_COLS * TILE_SIZE; // 480
export const WORLD_H = MAP_ROWS * TILE_SIZE; // 288

// Tile types:
// 0 = outer space void
// 1 = station floor A/B
// 2 = wall
// 3 = cupola window (overlooking pixel Earth)
// 4 = corridor accent carpet
export type TileType = 0 | 1 | 2 | 3 | 4;

export interface PropItem {
  kind:
    | 'desk'
    | 'server'
    | 'plant'
    | 'books'
    | 'coffee'
    | 'holotable'
    | 'chair'
    | 'mading'
    | 'leaderboard_board';
  tx: number;
  ty: number;
  tw: number;
  th: number;
  solid: boolean;
  room?: Exclude<RoomId, 'anomaly'>;
  action?: 'mading' | 'leaderboard';
}

export interface RoomZone {
  id: Exclude<RoomId, 'anomaly'>;
  tx: number;
  ty: number;
  tw: number;
  th: number;
  spawnX: number; // pixel coordinates
  spawnY: number;
  patrolPoints: Array<{x: number; y: number}>;
  badgeColor: string;
}

export const ROOM_ZONES: RoomZone[] = [
  {
    id: 'mediawiki',
    tx: 1,
    ty: 2,
    tw: 8,
    th: 6,
    spawnX: 5 * TILE_SIZE,
    spawnY: 5.5 * TILE_SIZE,
    patrolPoints: [
      {x: 3 * TILE_SIZE, y: 5.5 * TILE_SIZE},
      {x: 7 * TILE_SIZE, y: 5.5 * TILE_SIZE},
      {x: 6 * TILE_SIZE, y: 7 * TILE_SIZE},
      {x: 3.5 * TILE_SIZE, y: 6.8 * TILE_SIZE},
    ],
    badgeColor: '#38bdf8',
  },
  {
    id: 'home',
    tx: 10,
    ty: 2,
    tw: 10,
    th: 6,
    spawnX: 15 * TILE_SIZE,
    spawnY: 5.8 * TILE_SIZE,
    patrolPoints: [
      {x: 12 * TILE_SIZE, y: 4.5 * TILE_SIZE},
      {x: 18 * TILE_SIZE, y: 4.5 * TILE_SIZE},
      {x: 15 * TILE_SIZE, y: 5.8 * TILE_SIZE},
    ],
    badgeColor: '#fbbf24',
  },
  {
    id: 'languages',
    tx: 21,
    ty: 2,
    tw: 8,
    th: 6,
    spawnX: 25 * TILE_SIZE,
    spawnY: 5.5 * TILE_SIZE,
    patrolPoints: [
      {x: 23 * TILE_SIZE, y: 5.3 * TILE_SIZE},
      {x: 27 * TILE_SIZE, y: 5.3 * TILE_SIZE},
      {x: 25 * TILE_SIZE, y: 7 * TILE_SIZE},
    ],
    badgeColor: '#34d399',
  },
  {
    id: 'stats',
    tx: 1,
    ty: 10,
    tw: 9,
    th: 5,
    spawnX: 5.5 * TILE_SIZE,
    spawnY: 13 * TILE_SIZE,
    patrolPoints: [
      {x: 3.2 * TILE_SIZE, y: 12.8 * TILE_SIZE},
      {x: 7.8 * TILE_SIZE, y: 12.8 * TILE_SIZE},
      {x: 5.5 * TILE_SIZE, y: 14 * TILE_SIZE},
    ],
    badgeColor: '#facc15',
  },
  {
    id: 'guide',
    tx: 20,
    ty: 10,
    tw: 9,
    th: 5,
    spawnX: 24.5 * TILE_SIZE,
    spawnY: 13 * TILE_SIZE,
    patrolPoints: [
      {x: 22.5 * TILE_SIZE, y: 12.8 * TILE_SIZE},
      {x: 27 * TILE_SIZE, y: 12.8 * TILE_SIZE},
      {x: 24 * TILE_SIZE, y: 14 * TILE_SIZE},
    ],
    badgeColor: '#c084fc',
  },
  {
    id: 'sumangeq',
    tx: 11,
    ty: 11,
    tw: 8,
    th: 5,
    spawnX: 15 * TILE_SIZE,
    spawnY: 13.4 * TILE_SIZE,
    patrolPoints: [
      {x: 13 * TILE_SIZE, y: 13.2 * TILE_SIZE},
      {x: 17 * TILE_SIZE, y: 13.2 * TILE_SIZE},
      {x: 15 * TILE_SIZE, y: 14.2 * TILE_SIZE},
    ],
    badgeColor: '#14b8a6',
  },
];

export const ANOMALY_WAYPOINTS: Array<{x: number; y: number}> = [
  {x: 11.5 * TILE_SIZE, y: 9.2 * TILE_SIZE},
  {x: 18.5 * TILE_SIZE, y: 9.2 * TILE_SIZE},
  {x: 8.5 * TILE_SIZE, y: 9.2 * TILE_SIZE},
  {x: 21.5 * TILE_SIZE, y: 9.2 * TILE_SIZE},
  {x: 15 * TILE_SIZE, y: 9.5 * TILE_SIZE},
  {x: 15 * TILE_SIZE, y: 8.6 * TILE_SIZE},
  {x: 13 * TILE_SIZE, y: 11.6 * TILE_SIZE},
  {x: 17.5 * TILE_SIZE, y: 11.6 * TILE_SIZE},
  {x: 6 * TILE_SIZE, y: 6.2 * TILE_SIZE},
  {x: 24 * TILE_SIZE, y: 6.2 * TILE_SIZE},
];

export const PROPS: PropItem[] = [
  // Lab MediaWiki (top-left)
  {kind: 'server', tx: 2, ty: 2, tw: 2, th: 1, solid: true, room: 'mediawiki'},
  {kind: 'desk', tx: 5, ty: 3, tw: 3, th: 1, solid: true, room: 'mediawiki'},
  {kind: 'plant', tx: 1, ty: 7, tw: 1, th: 1, solid: true},

  // Anjungan Utama (top-center cupola & holotable)
  {kind: 'holotable', tx: 14, ty: 4, tw: 2, th: 1, solid: true, room: 'home'},
  {kind: 'plant', tx: 11, ty: 2, tw: 1, th: 1, solid: true},
  {kind: 'plant', tx: 18, ty: 2, tw: 1, th: 1, solid: true},

  // Menara Bahasa (top-right)
  {kind: 'desk', tx: 22, ty: 3, tw: 3, th: 1, solid: true, room: 'languages'},
  {kind: 'server', tx: 26, ty: 2, tw: 2, th: 1, solid: true, room: 'languages'},
  {kind: 'plant', tx: 28, ty: 7, tw: 1, th: 1, solid: true},

  // Ruang Statistik (bottom-left — clear of north wall y=10 & doorway x=5..6)
  {kind: 'server', tx: 2, ty: 11, tw: 2, th: 1, solid: true, room: 'stats'},
  {kind: 'desk', tx: 7, ty: 11, tw: 2, th: 1, solid: true, room: 'stats'},
  {kind: 'plant', tx: 1, ty: 14, tw: 1, th: 1, solid: true},

  // Dek Panduan & Lounge (bottom-right — clear of north wall y=10 & doorway x=23..24)
  {kind: 'books', tx: 20, ty: 11, tw: 2, th: 1, solid: true, room: 'guide'},
  {kind: 'coffee', tx: 26, ty: 11, tw: 2, th: 1, solid: true, room: 'guide'},
  {kind: 'plant', tx: 28, ty: 14, tw: 1, th: 1, solid: true},

  // Lower central observatory lounge plants
  {kind: 'plant', tx: 12, ty: 15, tw: 1, th: 1, solid: true},
  {kind: 'plant', tx: 17, ty: 15, tw: 1, th: 1, solid: true},

  // Central station wall kiosk: Papan Mading & Papan Leaderboard dead-center side-by-side
  {kind: 'mading', tx: 13, ty: 7, tw: 2, th: 1, solid: true, action: 'mading'},
  {kind: 'leaderboard_board', tx: 15, ty: 7, tw: 2, th: 1, solid: true, action: 'leaderboard'},
];

export const MAP_GRID: TileType[][] = (() => {
  const g: TileType[][] = Array.from({length: MAP_ROWS}, () =>
    Array.from({length: MAP_COLS}, () => 1 as TileType),
  );

  // Outer walls
  for (let x = 0; x < MAP_COLS; x++) {
    g[0][x] = 0;
    g[1][x] = 2;
    g[MAP_ROWS - 1][x] = 2;
    g[MAP_ROWS - 2][x] = 2;
  }
  for (let y = 1; y < MAP_ROWS; y++) {
    g[y][0] = 2;
    g[y][MAP_COLS - 1] = 2;
  }

  // Huge panoramic cupola window overlooking pixel Earth in Anjungan Utama
  for (let x = 11; x <= 18; x++) {
    g[1][x] = 3;
  }
  // Small side observation windows
  g[1][4] = 3;
  g[1][5] = 3;
  g[1][24] = 3;
  g[1][25] = 3;

  // Interior room dividers with generous doorways so characters walk smoothly
  // Left vertical divider (Lab MediaWiki | Anjungan)
  for (let y = 2; y <= 7; y++) {
    if (y !== 5 && y !== 6) g[y][9] = 2;
  }
  // Right vertical divider (Anjungan | Menara Bahasa)
  for (let y = 2; y <= 7; y++) {
    if (y !== 5 && y !== 6) g[y][20] = 2;
  }
  // Horizontal wall below top rooms (corridor at y=8..10)
  for (let x = 1; x < 9; x++) {
    if (x !== 4 && x !== 5) g[8][x] = 2;
  }
  // Connect divider corners cleanly so Mading + Leaderboard boards mount on a full 4-tile wall
  g[8][9] = 2;
  g[8][20] = 2;
  for (let x = 21; x < 29; x++) {
    if (x !== 24 && x !== 25) g[8][x] = 2;
  }
  // Bottom room walls
  for (let x = 1; x < 10; x++) {
    if (x !== 5 && x !== 6) g[10][x] = 2;
  }
  for (let y = 11; y < 16; y++) {
    if (y !== 13) g[y][10] = 2;
  }
  for (let x = 20; x < 29; x++) {
    if (x !== 23 && x !== 24) g[10][x] = 2;
  }
  for (let y = 11; y < 16; y++) {
    if (y !== 13) g[y][19] = 2;
  }

  // Centered freestanding display wall for Papan Mading (13..14) & Papan Leaderboard (15..16)
  // Leaves generous 3-tile-wide corridors on both sides (x=10..12 and x=17..19)
  for (let x = 13; x <= 16; x++) {
    g[7][x] = 2;
  }

  // Open lower central lounge floor
  for (let x = 11; x <= 18; x++) {
    for (let y = 12; y <= 15; y++) {
      g[y][x] = 1;
    }
  }
  // Keep outer frame beneath lower lounge
  for (let x = 1; x < MAP_COLS - 1; x++) {
    g[MAP_ROWS - 1][x] = 0;
  }

  // Subtle central corridor carpet strip guiding the eye to the Mading/Leaderboard center wall
  for (let x = 4; x <= 25; x++) {
    g[9][x] = 4;
  }
  for (let y = 8; y <= 14; y++) {
    g[y][14] = 4;
    g[y][15] = 4;
  }
  g[5][14] = 4;
  g[5][15] = 4;
  g[6][14] = 4;
  g[6][15] = 4;

  return g;
})();

export function isPointWalkable(px: number, py: number, radius = 5): boolean {
  const checks = [
    [px - radius, py - 2],
    [px + radius, py - 2],
    [px - radius, py + 4],
    [px + radius, py + 4],
  ];

  for (const [cx, cy] of checks) {
    const tx = Math.floor(cx / TILE_SIZE);
    const ty = Math.floor(cy / TILE_SIZE);
    if (tx < 1 || ty < 2 || tx >= MAP_COLS - 1 || ty >= MAP_ROWS - 2) {
      return false;
    }
    const tile = MAP_GRID[ty]?.[tx];
    if (tile === 0 || tile === 2 || tile === 3) {
      return false;
    }
    for (const p of PROPS) {
      if (!p.solid) continue;
      const x0 = p.tx * TILE_SIZE + 1;
      const y0 = p.ty * TILE_SIZE + 2;
      const x1 = (p.tx + p.tw) * TILE_SIZE - 1;
      const y1 = (p.ty + p.th) * TILE_SIZE - 1;
      if (cx > x0 && cx < x1 && cy > y0 && cy < y1) {
        return false;
      }
    }
  }
  return true;
}

export function findRoomAt(tx: number, ty: number): Exclude<RoomId, 'anomaly'> | null {
  for (const zone of ROOM_ZONES) {
    if (tx >= zone.tx && tx < zone.tx + zone.tw && ty >= zone.ty && ty < zone.ty + zone.th) {
      return zone.id;
    }
  }
  return null;
}
