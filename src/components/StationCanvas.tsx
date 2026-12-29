import React, {useEffect, useRef} from 'react';
import {NPC_COLORS} from '../data/presets';
import type {
  AnomalyPhase,
  CustomContent,
  Direction,
  PlayerPose,
  PresenceEntry,
  RoomId,
  ThemeConfig,
  UserProfile,
  UserRole,
} from '../types';
import {PRESENCE_TTL_MS, getUniqueUserColor, isUserDocOnline} from '../utils/userUtils';
import {
  ANOMALY_WAYPOINTS,
  MAP_COLS,
  MAP_GRID,
  MAP_ROWS,
  PROPS,
  ROOM_ZONES,
  TILE_SIZE,
  WORLD_H,
  WORLD_W,
  isPointWalkable,
  type PropItem,
} from '../utils/stationMap';

export interface VirtualInput {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

interface StationCanvasProps {
  theme: ThemeConfig;
  content: CustomContent;
  activeRoom: RoomId | null;
  anomalyPhase: AnomalyPhase;
  anomalyCountdownSec: number;
  virtualInputRef: React.MutableRefObject<VirtualInput>;
  teleportTarget: {room: RoomId; nonce: number} | null;
  onlineUsers?: PresenceEntry[];
  registeredUsers?: UserProfile[];
  currentUserUid?: string;
  currentUserRole?: UserRole;
  currentUserLabel?: string;
  playerPose?: PlayerPose;
  onSelectRoom: (room: RoomId) => void;
  onNearEntityChange: (entity: RoomId | null) => void;
  onNearBoardChange?: (board: 'mading' | 'leaderboard' | null) => void;
  onOpenMading?: () => void;
  onOpenLeaderboard?: () => void;
  madingCount?: number;
  onStepSound: () => void;
  onPlayerMove?: (pos: {
    x: number;
    y: number;
    z: number;
    dir: Direction;
    moving: boolean;
    pose: PlayerPose;
  }) => void;
  onSelectOnlineUser?: (uid: string) => void;
}

interface Actor {
  id: RoomId | 'player';
  x: number;
  y: number;
  dir: Direction;
  walkFrame: number;
  moving: boolean;
  pose?: PlayerPose;
  targetX: number;
  targetY: number;
  pauseTimer: number;
  patrolIndex: number;
}

const STARS = Array.from({length: 72}, (_, i) => ({
  x: ((i * 97 + 23) % WORLD_W),
  y: ((i * 53 + 11) % WORLD_H),
  size: i % 5 === 0 ? 2 : 1,
  phase: (i * 0.7) % (Math.PI * 2),
  speed: 0.8 + (i % 4) * 0.35,
}));

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export const StationCanvas: React.FC<StationCanvasProps> = ({
  theme,
  content,
  activeRoom,
  anomalyPhase,
  anomalyCountdownSec,
  virtualInputRef,
  teleportTarget,
  onlineUsers = [],
  registeredUsers = [],
  currentUserUid,
  currentUserRole = 'user',
  currentUserLabel,
  playerPose,
  onSelectRoom,
  onNearEntityChange,
  onNearBoardChange,
  onOpenMading,
  onOpenLeaderboard,
  madingCount = 0,
  onStepSound,
  onPlayerMove,
  onSelectOnlineUser,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bufferRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef(theme);
  const contentRef = useRef(content);
  const anomalyPhaseRef = useRef(anomalyPhase);
  const countdownRef = useRef(anomalyCountdownSec);
  const activeRoomRef = useRef(activeRoom);
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const redLogoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const onlineUsersRef = useRef<PresenceEntry[]>(onlineUsers);
  const registeredUsersRef = useRef<UserProfile[]>(registeredUsers);
  const currentUserUidRef = useRef(currentUserUid);
  const currentUserRoleRef = useRef<UserRole>(currentUserRole);
  const currentUserLabelRef = useRef(currentUserLabel);
  const playerPoseRef = useRef<PlayerPose | undefined>(playerPose);
  const madingCountRef = useRef(madingCount);
  const lastMoveReportRef = useRef(0);
  const lastSentPosRef = useRef<{x: number; y: number}>({x: 240, y: 147});
  const lastSentDirRef = useRef<Direction>('down');
  const lastSentPoseRef = useRef<PlayerPose>('idle');
  const wasMovingRef = useRef(false);
  const remoteActorsRef = useRef<Map<string, Actor>>(new Map());
  const memberNpcsRef = useRef<Map<string, Actor>>(new Map());
  const callbacksRef = useRef({
    onSelectRoom,
    onNearEntityChange,
    onNearBoardChange,
    onOpenMading,
    onOpenLeaderboard,
    onStepSound,
    onPlayerMove,
    onSelectOnlineUser,
  });

  themeRef.current = theme;
  contentRef.current = content;
  anomalyPhaseRef.current = anomalyPhase;
  countdownRef.current = anomalyCountdownSec;
  activeRoomRef.current = activeRoom;
  onlineUsersRef.current = onlineUsers;
  registeredUsersRef.current = registeredUsers;
  currentUserUidRef.current = currentUserUid;
  currentUserRoleRef.current = currentUserRole;
  currentUserLabelRef.current = currentUserLabel;
  playerPoseRef.current = playerPose;
  madingCountRef.current = madingCount;
  callbacksRef.current = {
    onSelectRoom,
    onNearEntityChange,
    onNearBoardChange,
    onOpenMading,
    onOpenLeaderboard,
    onStepSound,
    onPlayerMove,
    onSelectOnlineUser,
  };

  // Preload station logo for Anomaly character and red logo emblem on atmin shirt / admin white coat
  useEffect(() => {
    const src = content.stationLogoUrl?.trim();
    if (!src) {
      logoImgRef.current = null;
      redLogoCanvasRef.current = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      logoImgRef.current = img;
      try {
        const size = 24;
        const off = document.createElement('canvas');
        off.width = size;
        off.height = size;
        const octx = off.getContext('2d');
        if (!octx) {
          redLogoCanvasRef.current = null;
          return;
        }
        octx.clearRect(0, 0, size, size);
        octx.drawImage(img, 0, 0, size, size);
        // Check if image has transparent pixels (PNG/SVG logo) so we can tint its silhouette pure red
        const imgData = octx.getImageData(0, 0, size, size).data;
        let hasAlpha = false;
        for (let i = 3; i < imgData.length; i += 4) {
          if (imgData[i] < 200) {
            hasAlpha = true;
            break;
          }
        }
        if (hasAlpha) {
          octx.globalCompositeOperation = 'source-in';
          octx.fillStyle = '#ef4444';
          octx.fillRect(0, 0, size, size);
          octx.globalCompositeOperation = 'source-over';
        }
        redLogoCanvasRef.current = off;
      } catch {
        // CORS-tainted image fallback: keep raw logoImgRef
        redLogoCanvasRef.current = null;
      }
    };
    img.onerror = () => {
      logoImgRef.current = null;
      redLogoCanvasRef.current = null;
    };
    img.src = src;
  }, [content.stationLogoUrl]);

  const keysRef = useRef<Record<string, boolean>>({});
  const walkGoalRef = useRef<{x: number; y: number; pendingRoom?: RoomId} | null>(null);
  const hoverEntityRef = useRef<RoomId | null>(null);
  const nearEntityRef = useRef<RoomId | null>(null);
  const hoverBoardRef = useRef<'mading' | 'leaderboard' | null>(null);
  const nearBoardRef = useRef<'mading' | 'leaderboard' | null>(null);
  const lastStepAtRef = useRef(0);
  const cameraRef = useRef({x: WORLD_W / 2, y: WORLD_H / 2, scale: 2});
  const viewSizeRef = useRef({w: 960, h: 576});

  const playerRef = useRef<Actor>({
    id: 'player',
    x: 15 * TILE_SIZE,
    y: 9.2 * TILE_SIZE,
    dir: 'down',
    walkFrame: 0,
    moving: false,
    targetX: 15 * TILE_SIZE,
    targetY: 9.2 * TILE_SIZE,
    pauseTimer: 0,
    patrolIndex: 0,
  });

  const npcsRef = useRef<Actor[]>(
    ROOM_ZONES.map((z, idx) => ({
      id: z.id,
      x: z.spawnX,
      y: z.spawnY,
      dir: idx % 2 === 0 ? 'down' : 'left',
      walkFrame: 0,
      moving: false,
      targetX: z.patrolPoints[0]?.x ?? z.spawnX,
      targetY: z.patrolPoints[0]?.y ?? z.spawnY,
      pauseTimer: 0.8 + idx * 0.5,
      patrolIndex: 0,
    })),
  );

  const anomalyRef = useRef<Actor>({
    id: 'anomaly',
    x: 18 * TILE_SIZE,
    y: 9.2 * TILE_SIZE,
    dir: 'left',
    walkFrame: 0,
    moving: false,
    targetX: ANOMALY_WAYPOINTS[0].x,
    targetY: ANOMALY_WAYPOINTS[0].y,
    pauseTimer: 1.4,
    patrolIndex: 0,
  });

  // Teleport player gracefully when jumping via top mini-bar
  useEffect(() => {
    if (!teleportTarget) return;
    if (teleportTarget.room === 'anomaly') {
      const a = anomalyRef.current;
      const offsetX = isPointWalkable(a.x - 20, a.y + 4) ? -20 : 20;
      walkGoalRef.current = {x: a.x + offsetX, y: a.y + 2, pendingRoom: 'anomaly'};
      return;
    }
    const zone = ROOM_ZONES.find((z) => z.id === teleportTarget.room);
    if (zone) {
      walkGoalRef.current = {x: zone.spawnX, y: zone.spawnY + 14, pendingRoom: zone.id};
    }
  }, [teleportTarget]);

  // Keyboard movement & interact listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) {
        keysRef.current[k] = true;
        walkGoalRef.current = null;
        e.preventDefault();
      }
      if (k === 'e' || k === 'enter') {
        if (nearBoardRef.current === 'mading' && callbacksRef.current.onOpenMading) {
          callbacksRef.current.onOpenMading();
        } else if (nearBoardRef.current === 'leaderboard' && callbacksRef.current.onOpenLeaderboard) {
          callbacksRef.current.onOpenLeaderboard();
        } else if (nearEntityRef.current) {
          callbacksRef.current.onSelectRoom(nearEntityRef.current);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Main pixel-art render & simulation loop
  useEffect(() => {
    if (!bufferRef.current) {
      const off = document.createElement('canvas');
      off.width = WORLD_W;
      off.height = WORLD_H;
      bufferRef.current = off;
    }
    const offCtx = bufferRef.current.getContext('2d');
    if (!offCtx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    function drawPixelEarth(ctx: CanvasRenderingContext2D, cx: number, cy: number, t: number) {
      const r = 20;
      // Soft atmospheric ring
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.fillRect(cx - r - 2, cy - r + 4, (r + 2) * 2, r + 4);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.fillRect(cx - r, cy - r + 2, r * 2, r + 6);

      // Ocean disc clipped to upper horizon circle
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy + 4, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(cx - r, cy - r, r * 2, r + 2);

      // Slowly drifting pixel continents
      const shift = Math.floor((t * 1.4) % 44) - 22;
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(cx - 14 + shift, cy - 10, 9, 5);
      ctx.fillRect(cx - 11 + shift, cy - 5, 7, 4);
      ctx.fillRect(cx + 2 + shift, cy - 13, 11, 6);
      ctx.fillRect(cx + 5 + shift, cy - 7, 6, 6);
      ctx.fillRect(cx - 40 + shift, cy - 11, 10, 5);
      ctx.fillRect(cx + 30 + shift, cy - 8, 9, 6);

      // Subtle cloud pixels
      const cloudShift = Math.floor((t * 2.2) % 48) - 24;
      ctx.fillStyle = 'rgba(248, 250, 252, 0.65)';
      ctx.fillRect(cx - 8 + cloudShift, cy - 12, 8, 2);
      ctx.fillRect(cx + 6 + cloudShift, cy - 5, 7, 2);
      ctx.fillRect(cx - 18 + cloudShift, cy - 3, 6, 2);
      ctx.restore();
    }

    function drawProp(
      ctx: CanvasRenderingContext2D,
      prop: PropItem,
      th: ThemeConfig,
      t: number,
    ) {
      const px = prop.tx * TILE_SIZE;
      const py = prop.ty * TILE_SIZE;
      const pw = prop.tw * TILE_SIZE;
      const ph = prop.th * TILE_SIZE;

      // Ground shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.fillRect(px + 1, py + ph - 1, pw - 2, 3);

      switch (prop.kind) {
        case 'desk': {
          // Console base
          ctx.fillStyle = th.wallFront;
          ctx.fillRect(px + 1, py + 4, pw - 2, ph - 4);
          ctx.fillStyle = th.wallTop;
          ctx.fillRect(px + 1, py + 2, pw - 2, 8);
          // Border highlight
          ctx.fillStyle = th.wallTrim;
          ctx.fillRect(px + 1, py + 2, pw - 2, 1);
          // Dual blinking monitors
          const blink = Math.floor(t * 2.4 + prop.tx) % 2 === 0;
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(px + 5, py + 3, 14, 6);
          ctx.fillRect(px + pw - 19, py + 3, 14, 6);
          ctx.fillStyle = prop.room === 'mediawiki' ? '#38bdf8' : prop.room === 'languages' ? '#34d399' : '#facc15';
          ctx.fillRect(px + 6, py + 4, 12, 4);
          ctx.fillRect(px + pw - 18, py + 4, 12, 4);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px + 7, py + 5, blink ? 6 : 3, 1);
          ctx.fillRect(px + pw - 17, py + 5, blink ? 4 : 8, 1);
          break;
        }
        case 'server': {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(px + 2, py - 4, pw - 4, ph + 4);
          ctx.fillStyle = th.wallTop;
          ctx.fillRect(px + 3, py - 3, pw - 6, 4);
          for (let i = 0; i < 3; i++) {
            const lit = (Math.floor(t * 3 + i + prop.tx) % 3) === 0;
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(px + 5, py + 2 + i * 4, pw - 10, 3);
            ctx.fillStyle = lit ? th.accent : '#38bdf8';
            ctx.fillRect(px + 6, py + 3 + i * 4, 2, 1);
            ctx.fillStyle = !lit ? '#34d399' : '#475569';
            ctx.fillRect(px + pw - 9, py + 3 + i * 4, 2, 1);
          }
          break;
        }
        case 'holotable': {
          // Orbital projection table in center
          ctx.fillStyle = th.wallFront;
          ctx.fillRect(px + 2, py + 4, pw - 4, ph - 4);
          ctx.fillStyle = th.wallTop;
          ctx.fillRect(px + 2, py + 1, pw - 4, 7);
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(px + 6, py + 2, pw - 12, 5);
          // Floating miniature planet hologram
          const bob = prefersReduced ? 0 : Math.round(Math.sin(t * 3) * 1);
          ctx.fillStyle = 'rgba(245, 166, 35, 0.25)';
          ctx.fillRect(px + 10, py - 7 + bob, 12, 10);
          ctx.fillStyle = th.accent;
          ctx.fillRect(px + 12, py - 5 + bob, 8, 6);
          ctx.fillStyle = '#fef3c7';
          ctx.fillRect(px + 13, py - 4 + bob, 2, 2);
          ctx.fillRect(px + 16, py - 2 + bob, 3, 1);
          break;
        }
        case 'plant': {
          // Cozy hydroponic plant pot
          ctx.fillStyle = '#b45309';
          ctx.fillRect(px + 4, py + 9, 8, 6);
          ctx.fillStyle = '#d97706';
          ctx.fillRect(px + 3, py + 8, 10, 2);
          ctx.fillStyle = '#15803d';
          ctx.fillRect(px + 4, py + 2, 8, 6);
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(px + 5, py + 1, 6, 4);
          ctx.fillStyle = '#86efac';
          ctx.fillRect(px + 6, py + 2, 2, 2);
          break;
        }
        case 'books': {
          ctx.fillStyle = '#3f2e21';
          ctx.fillRect(px + 1, py - 3, pw - 2, ph + 3);
          ctx.fillStyle = '#271c14';
          ctx.fillRect(px + 3, py - 1, pw - 6, 5);
          ctx.fillRect(px + 3, py + 6, pw - 6, 5);
          const bookColors = ['#ef4444', '#38bdf8', '#fbbf24', '#34d399', '#c084fc', '#fb923c'];
          for (let bx = 4; bx < pw - 6; bx += 4) {
            ctx.fillStyle = bookColors[(bx + prop.tx) % bookColors.length];
            ctx.fillRect(px + bx, py - 1, 3, 5);
            ctx.fillStyle = bookColors[(bx + 3) % bookColors.length];
            ctx.fillRect(px + bx, py + 6, 3, 5);
          }
          break;
        }
        case 'coffee': {
          ctx.fillStyle = th.wallFront;
          ctx.fillRect(px + 1, py + 2, pw - 2, ph - 2);
          ctx.fillStyle = th.wallTop;
          ctx.fillRect(px + 1, py, pw - 2, 6);
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(px + 5, py + 2, 8, 5);
          ctx.fillStyle = '#f97316';
          ctx.fillRect(px + 7, py + 4, 4, 2);
          // Mug & rising steam
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(px + 18, py + 2, 4, 4);
          if (!prefersReduced) {
            const sy = Math.floor((t * 3) % 3);
            ctx.fillStyle = 'rgba(248, 250, 252, 0.55)';
            ctx.fillRect(px + 19, py - 1 - sy, 1, 2);
          }
          break;
        }
        case 'mading': {
          const bx = px + 1;
          const by = py - 7;
          const bw = pw - 2;
          const bh = ph + 5;
          const isHot = hoverBoardRef.current === 'mading' || nearBoardRef.current === 'mading';

          // Outer wooden frame + highlight on hover/proximity
          ctx.fillStyle = isHot ? th.accent : '#5c3114';
          ctx.fillRect(bx - (isHot ? 1 : 0), by - (isHot ? 1 : 0), bw + (isHot ? 2 : 0), bh + (isHot ? 2 : 0));
          ctx.fillStyle = '#78350f';
          ctx.fillRect(bx, by, bw, bh);
          // Warm corkboard inner surface
          ctx.fillStyle = '#c27b3a';
          ctx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
          ctx.fillStyle = '#a8652c';
          ctx.fillRect(bx + 2, by + bh - 4, bw - 4, 2);

          // Pinned colorful paper notes (reflects live mading post activity)
          const postCount = madingCountRef.current;
          const notes: Array<{dx: number; dy: number; w: number; h: number; bg: string; pin: string}> = [
            {dx: 4, dy: 4, w: 7, h: 6, bg: '#fef08a', pin: '#ef4444'},
            {dx: 13, dy: 3, w: 7, h: 7, bg: '#f8fafc', pin: '#38bdf8'},
            {dx: 21, dy: 5, w: 6, h: 6, bg: '#bfdbfe', pin: '#f59e0b'},
            {dx: 6, dy: 11, w: 8, h: 5, bg: '#bbf7d0', pin: '#ef4444'},
            {dx: 16, dy: 11, w: 9, h: 5, bg: '#fed7aa', pin: '#a855f7'},
          ];
          const visibleNotes = postCount > 0 ? notes.length : 3;
          for (let i = 0; i < visibleNotes; i++) {
            const n = notes[i];
            ctx.fillStyle = n.bg;
            ctx.fillRect(bx + n.dx, by + n.dy, n.w, n.h);
            ctx.fillStyle = 'rgba(15,23,42,0.28)';
            ctx.fillRect(bx + n.dx + 1, by + n.dy + 3, n.w - 2, 1);
            if (n.h >= 6) {
              ctx.fillRect(bx + n.dx + 1, by + n.dy + 4.5, Math.max(2, n.w - 4), 1);
            }
            ctx.fillStyle = n.pin;
            ctx.fillRect(bx + n.dx + Math.floor(n.w / 2), by + n.dy, 1, 1);
          }

          // Pulsing amber indicator when there are posts
          if (postCount > 0) {
            const pulse = prefersReduced ? true : Math.floor(t * 2.6) % 2 === 0;
            ctx.fillStyle = pulse ? '#fbbf24' : '#f59e0b';
            ctx.fillRect(bx + bw - 3, by - 1, 4, 4);
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(bx + bw - 2, by, 2, 2);
          }

          // Crisp sign label above board
          ctx.font = 'bold 5px "Silkscreen", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const tag = isHot ? 'MADING [E]' : 'MADING';
          const tw = Math.ceil(ctx.measureText(tag).width) + 5;
          ctx.fillStyle = isHot ? 'rgba(11,16,32,0.95)' : 'rgba(11,16,32,0.78)';
          ctx.fillRect(px + pw / 2 - tw / 2, by - 9, tw, 7);
          ctx.fillStyle = isHot ? '#fde047' : '#fbbf24';
          ctx.fillText(tag, px + pw / 2, by - 5.2);
          break;
        }
        case 'leaderboard_board': {
          const bx = px + 1;
          const by = py - 7;
          const bw = pw - 2;
          const bh = ph + 5;
          const isHot = hoverBoardRef.current === 'leaderboard' || nearBoardRef.current === 'leaderboard';

          // Sleek dark display bezel + highlight on hover/proximity
          ctx.fillStyle = isHot ? th.accent : '#475569';
          ctx.fillRect(bx - (isHot ? 1 : 0), by - (isHot ? 1 : 0), bw + (isHot ? 2 : 0), bh + (isHot ? 2 : 0));
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(bx, by, bw, bh);
          // Screen backdrop
          ctx.fillStyle = '#0b1220';
          ctx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);

          // Tiny pixel trophy icon at top-left
          ctx.fillStyle = '#facc15';
          ctx.fillRect(bx + 4, by + 4, 5, 3);
          ctx.fillRect(bx + 3, by + 4, 1, 2);
          ctx.fillRect(bx + 9, by + 4, 1, 2);
          ctx.fillRect(bx + 6, by + 7, 1, 2);
          ctx.fillRect(bx + 5, by + 9, 3, 1);

          // Top 3 leaderboard ranking bars (Gold, Silver, Bronze)
          const pulseIdx = prefersReduced ? -1 : Math.floor(t * 2) % 3;
          const bars = [
            {y: 4, w: 14, color: '#facc15'},
            {y: 8, w: 11, color: '#cbd5e1'},
            {y: 12, w: 8, color: '#fb923c'},
          ];
          bars.forEach((bar, idx) => {
            ctx.fillStyle = bar.color;
            ctx.fillRect(bx + 12, by + bar.y, bar.w, 2);
            if (idx === pulseIdx) {
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(bx + 12, by + bar.y, 3, 2);
            }
          });
          // Small rank dots at bottom-left
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(bx + 4, by + 12, 6, 1);
          ctx.fillStyle = '#34d399';
          ctx.fillRect(bx + 4, by + 14, 4, 1);

          // Crisp sign label above board
          ctx.font = 'bold 5px "Silkscreen", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const tag = isHot ? 'RANK [E]' : 'RANK';
          const tw = Math.ceil(ctx.measureText(tag).width) + 5;
          ctx.fillStyle = isHot ? 'rgba(11,16,32,0.95)' : 'rgba(11,16,32,0.78)';
          ctx.fillRect(px + pw / 2 - tw / 2, by - 9, tw, 7);
          ctx.fillStyle = isHot ? '#67e8f9' : '#38bdf8';
          ctx.fillText(tag, px + pw / 2, by - 5.2);
          break;
        }
      }
    }

    function drawAstronaut(
      ctx: CanvasRenderingContext2D,
      actor: Actor,
      palette: {suit: string; visor: string; trim: string},
      th: ThemeConfig,
      t: number,
      opts: {
        isPlayer?: boolean;
        isAnomaly?: boolean;
        isStaffShirt?: boolean;
        isAdminCoat?: boolean;
        isRemoteUser?: boolean;
        isMemberNpc?: boolean;
        pose?: PlayerPose;
        label?: string;
        highlight?: boolean;
      } = {},
    ) {
      const gx = Math.round(actor.x);
      const gy = Math.round(actor.y);
      const bob = actor.moving ? (Math.floor(actor.walkFrame) % 2 === 0 ? -1 : 0) : 0;

      // Ground contact shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.fillRect(gx - 5, gy + 3, 10, 3);

      const drawBody = (ox: number, oy: number, suitCol: string, visorCol: string, trimCol: string, alpha = 1) => {
        ctx.save();
        ctx.globalAlpha = alpha;
        const x = gx + ox;
        const y = gy + oy + bob;

        // Oxygen backpack tank
        ctx.fillStyle = '#64748b';
        if (actor.dir === 'up') {
          ctx.fillRect(x - 4, y - 7, 8, 6);
        } else if (actor.dir === 'left') {
          ctx.fillRect(x + 3, y - 7, 3, 6);
        } else if (actor.dir === 'right') {
          ctx.fillRect(x - 6, y - 7, 3, 6);
        }

        // Boots (animated walk stride)
        const stride = actor.moving ? (Math.floor(actor.walkFrame) % 2 === 0 ? 1 : -1) : 0;
        ctx.fillStyle = '#334155';
        ctx.fillRect(x - 4, y + 1 + Math.max(0, stride), 3, 3);
        ctx.fillRect(x + 1, y + 1 + Math.max(0, -stride), 3, 3);

        // Dark outline torso & suit body
        ctx.fillStyle = '#0b1020';
        ctx.fillRect(x - 5, y - 8, 10, 9);
        ctx.fillStyle = suitCol;
        ctx.fillRect(x - 4, y - 7, 8, 7);

        // Suit chest stripe / belt
        ctx.fillStyle = trimCol;
        ctx.fillRect(x - 4, y - 3, 8, 2);

        // Helmet outline
        ctx.fillStyle = '#0b1020';
        ctx.fillRect(x - 6, y - 16, 12, 9);
        ctx.fillStyle = suitCol;
        ctx.fillRect(x - 5, y - 15, 10, 7);

        // Helmet top shine
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - 3, y - 15, 4, 1);

        // Reflective visor
        if (actor.dir !== 'up') {
          ctx.fillStyle = '#0f172a';
          const vx = actor.dir === 'left' ? x - 5 : actor.dir === 'right' ? x - 1 : x - 4;
          const vw = actor.dir === 'down' ? 8 : 6;
          ctx.fillRect(vx, y - 13, vw, 4);
          ctx.fillStyle = visorCol;
          ctx.fillRect(vx + 1, y - 12, vw - 2, 2);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(vx + 1, y - 12, 1, 1);
        } else {
          // Back helmet vent detail
          ctx.fillStyle = trimCol;
          ctx.fillRect(x - 2, y - 12, 4, 2);
        }

        // Tiny antenna
        ctx.fillStyle = trimCol;
        ctx.fillRect(x + 4, y - 19, 1, 3);
        ctx.fillStyle = visorCol;
        ctx.fillRect(x + 4, y - 20, 1, 1);

        ctx.restore();
      };

      if (opts.isAnomaly) {
        const phase = anomalyPhaseRef.current;
        const intensity = prefersReduced ? 0.15 : th.glitchIntensity / 100;
        const glitchBurst =
          phase === 'calm'
            ? false
            : intensity > 0 && Math.sin(t * 7.3) > (phase === 'asking' ? 0.05 : 0.45 - intensity * 0.25);

        if (phase === 'calm') {
          // Soft warm stabilized aura
          ctx.fillStyle = 'rgba(245, 166, 35, 0.22)';
          ctx.fillRect(gx - 8, gy - 18, 16, 22);
          drawBody(0, 0, '#f1f5f9', th.accent, '#f5a623', 1);
        } else {
          // Subtle chromatic ghost offset layers
          if (glitchBurst) {
            const shift = Math.round((Math.sin(t * 53) * 3) * Math.max(0.4, intensity));
            drawBody(shift, 0, th.anomalyMain, th.anomalyMain, th.anomalyMain, 0.35 * intensity + 0.1);
            drawBody(-shift, 0, th.anomalyAlt, th.anomalyAlt, th.anomalyAlt, 0.28 * intensity + 0.08);
          }
          drawBody(
            glitchBurst ? Math.round(Math.sin(t * 91) * 1.4) : 0,
            0,
            palette.suit,
            glitchBurst ? th.anomalyAlt : th.anomalyMain,
            th.anomalyAlt,
            0.94,
          );
          // Occasional pixel tear scan strip
          if (glitchBurst && intensity > 0.2) {
            const tearY = gy - 14 + (Math.floor(t * 24) % 13);
            ctx.fillStyle = th.anomalyMain;
            ctx.fillRect(gx - 7, tearY, 14, 1);
            ctx.fillStyle = th.anomalyAlt;
            ctx.fillRect(gx - 4, tearY + 2, 9, 1);
          }
          // Overhead pixel alert bubble
          const bubbleBob = prefersReduced ? 0 : Math.round(Math.sin(t * 5) * 1);
          const bx = gx;
          const by = gy - 26 + bubbleBob;
          ctx.fillStyle = phase === 'asking' ? th.anomalyAlt : th.panel;
          ctx.fillRect(bx - 6, by - 6, 12, 9);
          ctx.strokeStyle = phase === 'asking' ? '#ffffff' : th.anomalyMain;
          ctx.lineWidth = 1;
          ctx.strokeRect(bx - 5.5, by - 5.5, 11, 8);
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 7px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(phase === 'asking' ? '!' : '?', bx, by - 1);
        }

        // Render station logo emblem directly on the Anomaly character (chest + floating holo crest)
        const logoImg = logoImgRef.current;
        if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
          const chestY = gy + bob - 6;
          // Crisp chest logo crest on the Anomaly suit
          ctx.save();
          ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
          ctx.fillRect(gx - 4, chestY - 2, 8, 8);
          ctx.strokeStyle = phase === 'calm' ? th.accent : th.anomalyMain;
          ctx.lineWidth = 1;
          ctx.strokeRect(gx - 4.5, chestY - 2.5, 9, 9);
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(logoImg, gx - 3.5, chestY - 1.5, 7, 7);
          ctx.restore();

          // Subtle floating logo projection above Anomaly helmet (glitches slightly when active)
          const crestBob = prefersReduced ? 0 : Math.round(Math.sin(t * 3.5) * 1.5);
          const glitchX = phase !== 'calm' && glitchBurst ? Math.round(Math.sin(t * 67) * 1.5) : 0;
          const cx = gx + 10 + glitchX;
          const cy = gy - 19 + crestBob;
          ctx.save();
          ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.fillRect(cx - 5, cy - 5, 10, 10);
          ctx.strokeStyle = phase === 'asking' ? th.anomalyAlt : th.anomalyMain;
          ctx.lineWidth = 1;
          ctx.strokeRect(cx - 5.5, cy - 5.5, 11, 11);
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(logoImg, cx - 4, cy - 4, 8, 8);
          ctx.restore();
        }
      } else {
        if (opts.highlight) {
          ctx.strokeStyle = th.accent;
          ctx.lineWidth = 1;
          ctx.strokeRect(gx - 7.5, gy - 17.5, 15, 22);
        }
        drawBody(0, 0, palette.suit, palette.visor, palette.trim, 1);

        // Helper to render the uploaded logo in red (or crisp red emblem fallback)
        const drawStaffRedLogo = (cx: number, cy: number, size: number, bgCol: string) => {
          const redLogo = redLogoCanvasRef.current;
          const rawLogo = logoImgRef.current;
          const half = size / 2;
          if (redLogo || rawLogo) {
            ctx.save();
            ctx.fillStyle = bgCol;
            ctx.fillRect(cx - half, cy - half, size, size);
            ctx.imageSmoothingEnabled = true;
            ctx.drawImage((redLogo || rawLogo)!, cx - half + 0.5, cy - half + 0.5, size - 1, size - 1);
            if (!redLogo) {
              ctx.strokeStyle = '#ef4444';
              ctx.lineWidth = 0.8;
              ctx.strokeRect(cx - half, cy - half, size, size);
            }
            ctx.restore();
          } else {
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(cx - half + 1, cy - half + 1, Math.max(2, size - 2), Math.max(2, size - 2));
            ctx.fillStyle = '#fca5a5';
            ctx.fillRect(cx - 1, cy - 1, 2, 1);
          }
        };

        // Atmin: black shirt with prominent red uploaded logo on front & back
        if (opts.isStaffShirt) {
          const torsoY = gy + bob - 7;
          // Crisp dark outline + solid black shirt
          ctx.fillStyle = '#09090b';
          ctx.fillRect(gx - 5, torsoY, 10, 9);
          ctx.fillStyle = '#141418';
          ctx.fillRect(gx - 4, torsoY, 8, 8);
          // Subtle charcoal hem so black shirt separates cleanly from boots
          ctx.fillStyle = '#27272a';
          ctx.fillRect(gx - 4, torsoY + 7, 8, 1);
          // Red uploaded logo centered on both front & back (larger on back)
          drawStaffRedLogo(gx, torsoY + 3.5, actor.dir === 'up' ? 7 : 6, '#09090b');
          // Red crest bar above black helmet for atmin
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(gx - 3, gy + bob - 18, 6, 1);
        } else if (opts.isAdminCoat) {
          // Admin: crisp white coat/shirt (baju putih) with prominent red uploaded logo on front & back
          const torsoY = gy + bob - 7;
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(gx - 5, torsoY, 10, 9);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(gx - 4, torsoY, 8, 8);
          if (actor.dir === 'up') {
            ctx.fillStyle = '#e2e8f0';
            ctx.fillRect(gx - 4, torsoY + 7, 8, 1);
            drawStaffRedLogo(gx, torsoY + 3.5, 7, '#ffffff');
          } else {
            ctx.fillStyle = '#e2e8f0';
            ctx.fillRect(gx - 4, torsoY + 7, 8, 1);
            drawStaffRedLogo(gx, torsoY + 3.5, 6, '#ffffff');
          }
          // Red crest bar above white helmet for admin
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(gx - 3, gy + bob - 18, 6, 1);
        }

        if (actor.id === 'sumangeq') {
          const badgeY = gy + bob - 19;
          ctx.fillStyle = '#0f766e';
          ctx.fillRect(gx - 5, badgeY - 4, 10, 7);
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 1;
          ctx.strokeRect(gx - 5.5, badgeY - 4.5, 11, 8);
          ctx.fillStyle = '#fef3c7';
          ctx.font = 'bold 6px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('q', gx, badgeY - 0.5);
        }

        if (opts.isRemoteUser) {
          // Green live presence dot above online player
          ctx.fillStyle = '#34d399';
          ctx.fillRect(gx - 1, gy + bob - 20, 2, 2);
          if (opts.pose === 'interact') {
            // Subtle animated interaction cue when remote user has a room/board open
            const pulse = Math.floor(t * 4) % 3;
            ctx.fillStyle = th.accent;
            for (let i = 0; i < 3; i++) {
              ctx.globalAlpha = i === pulse ? 1 : 0.35;
              ctx.fillRect(gx + 3 + i * 2, gy + bob - 21, 1, 1);
            }
            ctx.globalAlpha = 1;
          }
        } else if (opts.isMemberNpc) {
          // Subtle cyan/slate dot for registered-user roaming NPC
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(gx - 1, gy + bob - 20, 2, 2);
        }

        if (opts.isPlayer) {
          // Minimal golden downward marker above player
          const py = gy - 24 + (prefersReduced ? 0 : Math.round(Math.sin(t * 4) * 1));
          ctx.fillStyle = th.accent;
          ctx.fillRect(gx - 2, py, 5, 1);
          ctx.fillRect(gx - 1, py + 1, 3, 1);
          ctx.fillRect(gx, py + 2, 1, 1);
        }
      }

      // Crisp micro label when hovered, near, Anomaly, online user, or registered-member NPC
      if (
        opts.label &&
        (opts.highlight || opts.isAnomaly || opts.isRemoteUser || opts.isMemberNpc || (opts.isPlayer && (opts.isStaffShirt || opts.isAdminCoat)))
      ) {
        ctx.font = 'bold 6px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        const text = opts.isAnomaly && anomalyPhaseRef.current === 'searching'
          ? `${opts.label} ${formatClock(countdownRef.current)}`
          : opts.label;
        const tw = Math.ceil(ctx.measureText(text).width) + 6;
        const ly = opts.isAnomaly ? gy - 36 : gy - 29;
        ctx.fillStyle = opts.isMemberNpc ? 'rgba(11, 16, 32, 0.72)' : 'rgba(11, 16, 32, 0.88)';
        ctx.fillRect(gx - tw / 2, ly - 5, tw, 9);
        ctx.fillStyle = opts.isAnomaly
          ? anomalyPhaseRef.current === 'asking'
            ? th.anomalyAlt
            : th.anomalyMain
          : opts.isStaffShirt || opts.isAdminCoat
            ? '#f87171'
            : opts.isRemoteUser
              ? '#e2e8f0'
              : opts.isMemberNpc
                ? '#cbd5e1'
                : th.accent;
        ctx.fillText(text, gx, ly + 1.5);
      }
    }

    function updateNpc(actor: Actor, waypoints: Array<{x: number; y: number}>, dt: number, speedPx: number) {
      if (actor.pauseTimer > 0) {
        actor.pauseTimer -= dt;
        actor.moving = false;
        return;
      }
      const dx = actor.targetX - actor.x;
      const dy = actor.targetY - actor.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 2.2) {
        actor.moving = false;
        actor.pauseTimer = 1.4 + Math.random() * 2.2;
        if (actor.id === 'anomaly') {
          actor.patrolIndex = Math.floor(Math.random() * waypoints.length);
        } else {
          actor.patrolIndex = (actor.patrolIndex + 1) % waypoints.length;
        }
        actor.targetX = waypoints[actor.patrolIndex].x;
        actor.targetY = waypoints[actor.patrolIndex].y;
        return;
      }
      const step = Math.min(dist, speedPx * dt);
      const nx = actor.x + (dx / dist) * step;
      const ny = actor.y + (dy / dist) * step;
      if (isPointWalkable(nx, ny, 4)) {
        actor.x = nx;
        actor.y = ny;
        actor.moving = true;
        actor.walkFrame += dt * 7;
        actor.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      } else {
        // Pick a fresh waypoint if blocked
        actor.pauseTimer = 0.6;
        actor.patrolIndex = (actor.patrolIndex + 1) % waypoints.length;
        actor.targetX = waypoints[actor.patrolIndex].x;
        actor.targetY = waypoints[actor.patrolIndex].y;
      }
    }

    function tick(now: number) {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      const th = themeRef.current;
      const ct = contentRef.current;
      const player = playerRef.current;

      // 1. Move player via keyboard / touch D-pad / click-to-walk
      const keys = keysRef.current;
      const pad = virtualInputRef.current;
      let vx = 0;
      let vy = 0;
      if (keys['arrowleft'] || keys['a'] || pad.left) vx -= 1;
      if (keys['arrowright'] || keys['d'] || pad.right) vx += 1;
      if (keys['arrowup'] || keys['w'] || pad.up) vy -= 1;
      if (keys['arrowdown'] || keys['s'] || pad.down) vy += 1;

      const playerSpeed = 76;
      if (vx !== 0 || vy !== 0) {
        walkGoalRef.current = null;
        const mag = Math.hypot(vx, vy);
        const mx = (vx / mag) * playerSpeed * dt;
        const my = (vy / mag) * playerSpeed * dt;
        if (isPointWalkable(player.x + mx, player.y, 4.5)) player.x += mx;
        if (isPointWalkable(player.x, player.y + my, 4.5)) player.y += my;
        player.moving = true;
        player.walkFrame += dt * 10;
        player.dir = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'right' : 'left') : (vy > 0 ? 'down' : 'up');
      } else if (walkGoalRef.current) {
        const goal = walkGoalRef.current;
        const dx = goal.x - player.x;
        const dy = goal.y - player.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 4) {
          walkGoalRef.current = null;
          player.moving = false;
          if (goal.pendingRoom) {
            callbacksRef.current.onSelectRoom(goal.pendingRoom);
          }
        } else {
          const step = Math.min(dist, playerSpeed * dt);
          const mx = (dx / dist) * step;
          const my = (dy / dist) * step;
          const movedX = isPointWalkable(player.x + mx, player.y, 4.5);
          const movedY = isPointWalkable(player.x, player.y + my, 4.5);
          if (movedX) player.x += mx;
          if (movedY) player.y += my;
          if (!movedX && !movedY) {
            const pr = goal.pendingRoom;
            walkGoalRef.current = null;
            player.moving = false;
            if (pr) callbacksRef.current.onSelectRoom(pr);
          } else {
            player.moving = true;
            player.walkFrame += dt * 10;
            player.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
          }
        }
      } else {
        player.moving = false;
      }

      if (player.moving && now - lastStepAtRef.current > 240) {
        lastStepAtRef.current = now;
        callbacksRef.current.onStepSound();
      }

      // Real-time throttled presence broadcast (~85ms while moving + immediate stop/start/dir/pose change)
      if (callbacksRef.current.onPlayerMove) {
        const MOVE_SYNC_INTERVAL_MS = 85;
        const effectivePose: PlayerPose =
          playerPoseRef.current === 'interact' ? 'interact' : player.moving ? 'walk' : 'idle';
        const rx = Math.round(player.x * 10) / 10;
        const ry = Math.round(player.y * 10) / 10;
        const justStopped = wasMovingRef.current && !player.moving;
        const justStarted = !wasMovingRef.current && player.moving;
        const dirChanged = player.dir !== lastSentDirRef.current;
        const poseChanged = effectivePose !== lastSentPoseRef.current;
        const movedDist = Math.hypot(rx - lastSentPosRef.current.x, ry - lastSentPosRef.current.y);
        const shouldSendMoving =
          player.moving && movedDist >= 0.4 && now - lastMoveReportRef.current >= MOVE_SYNC_INTERVAL_MS;
        const shouldHeartbeat = now - lastMoveReportRef.current >= 15000;

        if (justStopped || justStarted || poseChanged || dirChanged || shouldSendMoving || shouldHeartbeat) {
          lastMoveReportRef.current = now;
          lastSentPosRef.current = {x: rx, y: ry};
          lastSentDirRef.current = player.dir;
          lastSentPoseRef.current = effectivePose;
          callbacksRef.current.onPlayerMove({
            x: rx,
            y: ry,
            z: ry,
            dir: player.dir,
            moving: player.moving,
            pose: effectivePose,
          });
        }
        wasMovingRef.current = player.moving;
      }

      // 2. Move 5 room specialist NPCs & 1 random Anomaly astronaut
      const npcBaseSpeed = 20 * th.npcSpeed;
      npcsRef.current.forEach((npc) => {
        const zone = ROOM_ZONES.find((z) => z.id === npc.id);
        if (zone) updateNpc(npc, zone.patrolPoints, dt, npcBaseSpeed);
      });
      // Anomaly moves slightly slower & pauses when actively asking
      if (anomalyPhaseRef.current === 'asking') {
        anomalyRef.current.moving = false;
      } else {
        updateNpc(anomalyRef.current, ANOMALY_WAYPOINTS, dt, 15 * th.npcSpeed);
      }

      // 3. Detect nearest interactable entity (NPC, Anomaly, or Mading/Leaderboard boards)
      let nearest: RoomId | null = null;
      let nearestBoard: 'mading' | 'leaderboard' | null = null;
      let bestDist = 26;
      const anomDist = Math.hypot(anomalyRef.current.x - player.x, anomalyRef.current.y - player.y);
      if (anomDist < bestDist) {
        bestDist = anomDist;
        nearest = 'anomaly';
      }
      for (const npc of npcsRef.current) {
        const d = Math.hypot(npc.x - player.x, npc.y - player.y);
        if (d < bestDist) {
          bestDist = d;
          nearest = npc.id as RoomId;
        }
      }
      for (const p of PROPS) {
        if (!p.action) continue;
        const cx = (p.tx + p.tw / 2) * TILE_SIZE;
        const cy = (p.ty + p.th) * TILE_SIZE + 2;
        const d = Math.hypot(cx - player.x, cy - player.y);
        if (d < 22 && d < bestDist) {
          bestDist = d;
          nearest = null;
          nearestBoard = p.action;
        }
      }
      if (nearest !== nearEntityRef.current) {
        nearEntityRef.current = nearest;
        callbacksRef.current.onNearEntityChange(nearest);
      }
      if (nearestBoard !== nearBoardRef.current) {
        nearBoardRef.current = nearestBoard;
        callbacksRef.current.onNearBoardChange?.(nearestBoard);
      }

      // 4. Draw logical pixel-art station onto offscreen buffer
      if (!offCtx) return;
      const ctx: CanvasRenderingContext2D = offCtx;
      ctx.imageSmoothingEnabled = false;

      // Space backdrop & twinkling pixel stars
      ctx.fillStyle = th.spaceBg;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      for (const s of STARS) {
        const tw = prefersReduced ? 0.7 : 0.35 + 0.65 * Math.abs(Math.sin(elapsed * s.speed + s.phase));
        ctx.fillStyle = `rgba(226, 232, 240, ${tw.toFixed(2)})`;
        ctx.fillRect(s.x, s.y, s.size, s.size);
      }

      // Helper for wall auto-tiling (connects vertical walls, horizontal walls, elbows & T-junctions cleanly)
      const isSolidWallTile = (tx: number, ty: number) => {
        if (tx < 0 || ty < 0 || tx >= MAP_COLS || ty >= MAP_ROWS) return false;
        const t = MAP_GRID[ty][tx];
        return t === 2 || t === 3;
      };

      // Tile map
      for (let ty = 0; ty < MAP_ROWS; ty++) {
        for (let tx = 0; tx < MAP_COLS; tx++) {
          const tile = MAP_GRID[ty][tx];
          const px = tx * TILE_SIZE;
          const py = ty * TILE_SIZE;
          if (tile === 0) continue;

          if (tile === 1 || tile === 4) {
            const alt = (tx + ty) % 2 === 0;
            ctx.fillStyle = tile === 4 ? th.wallFront : alt ? th.floorA : th.floorB;
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            // Crisp faint tile seam
            ctx.fillStyle = th.isLight ? 'rgba(15,23,42,0.05)' : 'rgba(255,255,255,0.035)';
            ctx.fillRect(px, py, TILE_SIZE, 1);
            ctx.fillRect(px, py, 1, TILE_SIZE);
            if (tile === 4) {
              ctx.fillStyle = th.accent;
              ctx.globalAlpha = 0.22;
              ctx.fillRect(px, py + 7, TILE_SIZE, 2);
              ctx.globalAlpha = 1;
            }
            // Subtle ambient drop shadow cast onto the floor below a south-facing wall
            if (isSolidWallTile(tx, ty - 1)) {
              ctx.fillStyle = th.isLight ? 'rgba(15,23,42,0.14)' : 'rgba(0,0,0,0.32)';
              ctx.fillRect(px, py, TILE_SIZE, 3);
            }
            // Subtle shadow cast from a vertical wall on the left edge
            if (isSolidWallTile(tx - 1, ty)) {
              ctx.fillStyle = th.isLight ? 'rgba(15,23,42,0.08)' : 'rgba(0,0,0,0.2)';
              ctx.fillRect(px, py, 2, TILE_SIZE);
            }
          } else if (tile === 2) {
            const wallN = isSolidWallTile(tx, ty - 1);
            const wallS = isSolidWallTile(tx, ty + 1);
            const wallW = isSolidWallTile(tx - 1, ty);
            const wallE = isSolidWallTile(tx + 1, ty);

            if (wallS) {
              // Continuing vertical wall column or top of a junction/corner — solid top cap all the way down
              ctx.fillStyle = th.wallTop;
              ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
              // Inner subtle vertical ridge for architectural depth
              ctx.fillStyle = th.isLight ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.05)';
              ctx.fillRect(px + 3, py, 1, TILE_SIZE);
              ctx.fillRect(px + TILE_SIZE - 4, py, 1, TILE_SIZE);
            } else {
              // South-facing wall / bottom end-cap of vertical wall / central display wall
              ctx.fillStyle = th.wallFront;
              ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
              ctx.fillStyle = th.wallTop;
              ctx.fillRect(px, py, TILE_SIZE, 8);
              // Crisp top-to-front bevel seam
              ctx.fillStyle = th.wallTrim;
              ctx.fillRect(px, py + 7, TILE_SIZE, 1);
              // Baseboard trim right where front facade meets floor
              ctx.fillStyle = th.isLight ? 'rgba(15,23,42,0.28)' : 'rgba(0,0,0,0.45)';
              ctx.fillRect(px, py + TILE_SIZE - 1, TILE_SIZE, 1);
              // Subtle vertical panel groove on front facade
              ctx.fillStyle = th.isLight ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.04)';
              ctx.fillRect(px, py + 8, 1, TILE_SIZE - 9);
            }

            // Connected outer edge trims (only drawn on exposed edges so corners & elbows fuse seamlessly!)
            ctx.fillStyle = th.wallTrim;
            if (!wallN) {
              ctx.fillRect(px, py, TILE_SIZE, 1);
            }
            if (!wallW) {
              ctx.fillRect(px, py, 1, wallS ? TILE_SIZE : 8);
              ctx.fillStyle = th.isLight ? 'rgba(15,23,42,0.24)' : 'rgba(0,0,0,0.38)';
              if (!wallS) ctx.fillRect(px, py + 8, 1, TILE_SIZE - 8);
              ctx.fillStyle = th.wallTrim;
            }
            if (!wallE) {
              ctx.fillRect(px + TILE_SIZE - 1, py, 1, wallS ? TILE_SIZE : 8);
              ctx.fillStyle = th.isLight ? 'rgba(15,23,42,0.24)' : 'rgba(0,0,0,0.38)';
              if (!wallS) ctx.fillRect(px + TILE_SIZE - 1, py + 8, 1, TILE_SIZE - 8);
              ctx.fillStyle = th.wallTrim;
            }
            // Crisp corner notch fill when turning into an elbow (diagonal interior corner)
            if (wallN && wallW && !isSolidWallTile(tx - 1, ty - 1)) {
              ctx.fillStyle = th.wallTrim;
              ctx.fillRect(px, py, 1, 1);
            }
            if (wallN && wallE && !isSolidWallTile(tx + 1, ty - 1)) {
              ctx.fillStyle = th.wallTrim;
              ctx.fillRect(px + TILE_SIZE - 1, py, 1, 1);
            }
            if (wallS && wallW && !isSolidWallTile(tx - 1, ty + 1)) {
              ctx.fillStyle = th.wallTrim;
              ctx.fillRect(px, py + TILE_SIZE - 1, 1, 1);
            }
            if (wallS && wallE && !isSolidWallTile(tx + 1, ty + 1)) {
              ctx.fillStyle = th.wallTrim;
              ctx.fillRect(px + TILE_SIZE - 1, py + TILE_SIZE - 1, 1, 1);
            }
          } else if (tile === 3) {
            // Cupola observation window frame with proper left/right jambs meeting adjacent walls
            const winW = MAP_GRID[ty][tx - 1] === 3;
            const winE = MAP_GRID[ty][tx + 1] === 3;
            ctx.fillStyle = th.spaceBg;
            ctx.fillRect(px, py + 2, TILE_SIZE, TILE_SIZE - 4);
            ctx.fillStyle = th.wallTrim;
            ctx.fillRect(px, py, TILE_SIZE, 2);
            ctx.fillRect(px, py + TILE_SIZE - 2, TILE_SIZE, 2);
            if (!winW) {
              ctx.fillRect(px, py, 2, TILE_SIZE);
            } else {
              // Subtle thin mullion between adjacent glass panes
              ctx.fillStyle = 'rgba(148,163,184,0.28)';
              ctx.fillRect(px, py + 2, 1, TILE_SIZE - 4);
              ctx.fillStyle = th.wallTrim;
            }
            if (!winE) {
              ctx.fillRect(px + TILE_SIZE - 2, py, 2, TILE_SIZE);
            }
          }
        }
      }

      // Draw pixel Earth inside the main cupola window
      ctx.save();
      ctx.beginPath();
      ctx.rect(11 * TILE_SIZE, 1 * TILE_SIZE + 2, 8 * TILE_SIZE, TILE_SIZE - 4);
      ctx.clip();
      drawPixelEarth(ctx, 15 * TILE_SIZE, 2.25 * TILE_SIZE, prefersReduced ? 0 : elapsed);
      ctx.restore();

      // Subtle room floor signage labels
      ctx.font = 'bold 6px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const zone of ROOM_ZONES) {
        const label = ct.rooms[zone.id].shortLabel.toUpperCase();
        const cx = (zone.tx + zone.tw / 2) * TILE_SIZE;
        const cy = (zone.ty + 0.65) * TILE_SIZE;
        const isCurrent = activeRoomRef.current === zone.id;
        ctx.fillStyle = isCurrent ? th.accent : th.isLight ? 'rgba(15,23,42,0.45)' : 'rgba(226,232,240,0.42)';
        ctx.fillText(label, cx, cy);
      }

      // Animated click-to-walk target marker
      if (walkGoalRef.current && !walkGoalRef.current.pendingRoom) {
        const g = walkGoalRef.current;
        const pulse = Math.floor(elapsed * 6) % 2 === 0;
        ctx.strokeStyle = th.accent;
        ctx.lineWidth = 1;
        ctx.strokeRect(g.x - (pulse ? 4 : 3), g.y - (pulse ? 4 : 3), pulse ? 8 : 6, pulse ? 8 : 6);
      }

      // Draw static props
      for (const prop of PROPS) {
        drawProp(ctx, prop, th, elapsed);
      }

      // Depth-sort all walking characters (Player + 5 NPCs + 1 Anomaly)
      const actors: Array<{y: number; draw: () => void}> = [];
      for (const npc of npcsRef.current) {
        const rId = npc.id as Exclude<RoomId, 'anomaly'>;
        actors.push({
          y: npc.y,
          draw: () =>
            drawAstronaut(ctx, npc, NPC_COLORS[rId], th, elapsed, {
              label: ct.rooms[rId].shortLabel,
              highlight: hoverEntityRef.current === rId || nearEntityRef.current === rId || activeRoomRef.current === rId,
            }),
        });
      }
      actors.push({
        y: anomalyRef.current.y,
        draw: () =>
          drawAstronaut(ctx, anomalyRef.current, NPC_COLORS.anomaly, th, elapsed, {
            isAnomaly: true,
            label: ct.anomalyName,
            highlight: hoverEntityRef.current === 'anomaly' || nearEntityRef.current === 'anomaly',
          }),
      });
      // Central DB online status map from /users/{uid} (`isOnline` + `lastSeenAt` heartbeat)
      const nowMs = Date.now();
      const onlineByDbMap = new Map<string, boolean>();
      for (const member of registeredUsersRef.current) {
        if (!member || !member.uid) continue;
        onlineByDbMap.set(member.uid, isUserDocOnline(member, nowMs));
      }

      // Remote online users (visible globally while online in /presence) with smooth exponential lerp
      const activeRemoteUids = new Set<string>();
      const lerpBlend = 1 - Math.exp(-12 * dt);
      for (const remote of onlineUsersRef.current) {
        if (!remote || remote.uid === currentUserUidRef.current) continue;
        if (remote.updatedAtMs && nowMs - remote.updatedAtMs > PRESENCE_TTL_MS) continue;
        if (onlineByDbMap.has(remote.uid) && !onlineByDbMap.get(remote.uid)) continue;
        activeRemoteUids.add(remote.uid);

        const targetX = remote.x;
        const targetY = typeof remote.z === 'number' && Number.isFinite(remote.z) ? remote.z : remote.y;
        const remotePose: PlayerPose = remote.pose || (remote.moving ? 'walk' : 'idle');

        let remoteActor = remoteActorsRef.current.get(remote.uid);
        if (!remoteActor) {
          remoteActor = {
            id: 'player',
            x: targetX,
            y: targetY,
            dir: remote.dir || 'down',
            walkFrame: 0,
            moving: remotePose === 'walk' || remote.moving,
            pose: remotePose,
            targetX,
            targetY,
            pauseTimer: 0,
            patrolIndex: 0,
          };
          remoteActorsRef.current.set(remote.uid, remoteActor);
        } else {
          remoteActor.targetX = targetX;
          remoteActor.targetY = targetY;
          remoteActor.pose = remotePose;
          const dx = remoteActor.targetX - remoteActor.x;
          const dy = remoteActor.targetY - remoteActor.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 60) {
            // Snap if jump is very large (e.g. teleport or first sync after tab background)
            remoteActor.x = remoteActor.targetX;
            remoteActor.y = remoteActor.targetY;
            remoteActor.moving = remotePose === 'walk' || remote.moving;
            remoteActor.dir = remote.dir || 'down';
          } else if (dist > 0.3) {
            remoteActor.x += dx * lerpBlend;
            remoteActor.y += dy * lerpBlend;
            remoteActor.moving = true;
            remoteActor.walkFrame += dt * 10;
            remoteActor.dir =
              Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
          } else {
            remoteActor.x = remoteActor.targetX;
            remoteActor.y = remoteActor.targetY;
            remoteActor.moving = remotePose === 'walk' || remote.moving;
            if (remoteActor.moving) remoteActor.walkFrame += dt * 8;
            remoteActor.dir = remote.dir || remoteActor.dir;
          }
        }

        const remotePal = getUniqueUserColor(remote.uid, remote.role);
        const actorSnapshot: Actor = {...remoteActor};
        const shortName = remote.displayName.slice(0, 12);
        const label =
          remote.role === 'atmin'
            ? `★ ${shortName}`
            : remote.role === 'admin'
              ? `◆ ${shortName}`
              : shortName;
        actors.push({
          y: actorSnapshot.y,
          draw: () =>
            drawAstronaut(ctx, actorSnapshot, remotePal, th, elapsed, {
              isRemoteUser: true,
              isStaffShirt: remotePal.isStaffShirt,
              isAdminCoat: remotePal.isAdminCoat,
              pose: actorSnapshot.pose,
              label,
            }),
        });
      }
      // Clean up disconnected / stale interpolated actors immediately
      for (const uid of Array.from(remoteActorsRef.current.keys())) {
        if (!activeRemoteUids.has(uid)) {
          remoteActorsRef.current.delete(uid);
        }
      }

      // Online users from central /users DB rendered as roaming NPCs (disappear immediately when offline)
      const activeMemberNpcUids = new Set<string>();
      const roamingWaypoints = [
        ...ANOMALY_WAYPOINTS,
        ...ROOM_ZONES.flatMap((z) => z.patrolPoints),
      ];
      let memberNpcCount = 0;
      for (const member of registeredUsersRef.current) {
        if (memberNpcCount >= 18) break;
        if (!member || !member.uid) continue;
        if (member.uid === currentUserUidRef.current) continue;
        if (!isUserDocOnline(member, nowMs)) continue;
        if (activeRemoteUids.has(member.uid)) continue;
        memberNpcCount += 1;
        activeMemberNpcUids.add(member.uid);

        let npcActor = memberNpcsRef.current.get(member.uid);
        if (!npcActor) {
          let seed = 0;
          for (let i = 0; i < member.uid.length; i++) {
            seed = (seed * 31 + member.uid.charCodeAt(i)) >>> 0;
          }
          const startIdx = seed % roamingWaypoints.length;
          const nextIdx = (startIdx + 1 + (seed % 3)) % roamingWaypoints.length;
          const startPt = roamingWaypoints[startIdx];
          const nextPt = roamingWaypoints[nextIdx];
          npcActor = {
            id: 'anomaly', // uses random waypoint selection inside updateNpc
            x: startPt.x,
            y: startPt.y,
            dir: 'down',
            walkFrame: 0,
            moving: true,
            targetX: nextPt.x,
            targetY: nextPt.y,
            pauseTimer: (seed % 5) * 0.45,
            patrolIndex: nextIdx,
          };
          memberNpcsRef.current.set(member.uid, npcActor);
        }
        updateNpc(npcActor, roamingWaypoints, dt, 18 * th.npcSpeed);

        const memberPal = getUniqueUserColor(member.uid, member.role);
        const actorSnap: Actor = {...npcActor};
        const shortName = (member.displayName || 'Kontributor').slice(0, 12);
        const label =
          member.role === 'atmin'
            ? `★ ${shortName}`
            : member.role === 'admin'
              ? `◆ ${shortName}`
              : shortName;
        actors.push({
          y: actorSnap.y,
          draw: () =>
            drawAstronaut(ctx, actorSnap, memberPal, th, elapsed, {
              isMemberNpc: true,
              isStaffShirt: memberPal.isStaffShirt,
              isAdminCoat: memberPal.isAdminCoat,
              label,
            }),
        });
      }
      for (const uid of Array.from(memberNpcsRef.current.keys())) {
        if (!activeMemberNpcUids.has(uid)) {
          memberNpcsRef.current.delete(uid);
        }
      }

      const myUid = currentUserUidRef.current || 'local-guest';
      const myRole = currentUserRoleRef.current || 'user';
      const myPal = myUid === 'local-guest'
        ? {...NPC_COLORS.player, isStaffShirt: false, isAdminCoat: false}
        : getUniqueUserColor(myUid, myRole);

      actors.push({
        y: player.y,
        draw: () =>
          drawAstronaut(ctx, player, myPal, th, elapsed, {
            isPlayer: true,
            isStaffShirt: myPal.isStaffShirt,
            isAdminCoat: myPal.isAdminCoat,
            label:
              myPal.isStaffShirt || myPal.isAdminCoat
                ? currentUserLabelRef.current?.slice(0, 12) || (myPal.isAdminCoat ? 'Admin' : 'Atmin')
                : undefined,
          }),
      });
      actors.sort((a, b) => a.y - b.y);
      for (const item of actors) {
        item.draw();
      }

      // 5. Blit crisp scaled buffer onto visible responsive canvas
      const viewCanvas = canvasRef.current;
      if (viewCanvas) {
        const rect = viewCanvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.max(1, Math.floor(rect.width * dpr));
        const targetH = Math.max(1, Math.floor(rect.height * dpr));
        if (viewCanvas.width !== targetW || viewCanvas.height !== targetH) {
          viewCanvas.width = targetW;
          viewCanvas.height = targetH;
        }
        viewSizeRef.current = {w: rect.width, h: rect.height};

        const vctx = viewCanvas.getContext('2d');
        if (vctx) {
          vctx.save();
          vctx.scale(dpr, dpr);
          vctx.imageSmoothingEnabled = false;
          vctx.fillStyle = th.spaceBg;
          vctx.fillRect(0, 0, rect.width, rect.height);

          // Adaptive responsive zoom: full station on desktop, smooth camera follow on mobile/tablet
          const fitScale = Math.min(rect.width / WORLD_W, rect.height / WORLD_H);
          const isCompact = rect.width < 900;
          const desiredScale = isCompact
            ? Math.max(fitScale * 1.55, Math.min(2.6, rect.width / 220))
            : Math.max(1.25, Math.min(3.1, fitScale));

          const cam = cameraRef.current;
          cam.scale = desiredScale;
          const desiredCamX = isCompact ? player.x : WORLD_W / 2;
          const desiredCamY = isCompact ? player.y : WORLD_H / 2;
          cam.x += (desiredCamX - cam.x) * Math.min(1, dt * 6);
          cam.y += (desiredCamY - cam.y) * Math.min(1, dt * 6);

          // Clamp camera softly inside world edges when zoomed
          const halfViewW = rect.width / (2 * cam.scale);
          const halfViewH = rect.height / (2 * cam.scale);
          if (WORLD_W > halfViewW * 2) {
            cam.x = Math.max(halfViewW, Math.min(WORLD_W - halfViewW, cam.x));
          } else {
            cam.x = WORLD_W / 2;
          }
          if (WORLD_H > halfViewH * 2) {
            cam.y = Math.max(halfViewH, Math.min(WORLD_H - halfViewH, cam.y));
          } else {
            cam.y = WORLD_H / 2;
          }

          const drawW = WORLD_W * cam.scale;
          const drawH = WORLD_H * cam.scale;
          const offsetX = Math.round(rect.width / 2 - cam.x * cam.scale);
          const offsetY = Math.round(rect.height / 2 - cam.y * cam.scale);

          vctx.drawImage(bufferRef.current!, 0, 0, WORLD_W, WORLD_H, offsetX, offsetY, drawW, drawH);
          vctx.restore();
        }
      }

      rafId = requestAnimationFrame(tick);
    }

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  function screenToWorld(clientX: number, clientY: number): {x: number; y: number} | null {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const cam = cameraRef.current;
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const wx = (sx - rect.width / 2) / cam.scale + cam.x;
    const wy = (sy - rect.height / 2) / cam.scale + cam.y;
    return {x: wx, y: wy};
  }

  function findEntityAt(wx: number, wy: number): RoomId | null {
    // Priority check Anomaly sprite
    const a = anomalyRef.current;
    if (Math.abs(wx - a.x) <= 13 && wy >= a.y - 28 && wy <= a.y + 8) {
      return 'anomaly';
    }
    // Check 5 room specialists
    for (const npc of npcsRef.current) {
      if (Math.abs(wx - npc.x) <= 13 && wy >= npc.y - 22 && wy <= npc.y + 8) {
        return npc.id as RoomId;
      }
    }
    // Check clickable props
    for (const p of PROPS) {
      if (!p.room) continue;
      const x0 = p.tx * TILE_SIZE;
      const y0 = p.ty * TILE_SIZE - 4;
      const x1 = (p.tx + p.tw) * TILE_SIZE;
      const y1 = (p.ty + p.th) * TILE_SIZE + 2;
      if (wx >= x0 && wx <= x1 && wy >= y0 && wy <= y1) {
        return p.room;
      }
    }
    return null;
  }

  function findBoardAt(wx: number, wy: number): 'mading' | 'leaderboard' | null {
    for (const p of PROPS) {
      if (!p.action) continue;
      const x0 = p.tx * TILE_SIZE;
      const y0 = p.ty * TILE_SIZE - 16; // includes board frame & top sign label
      const x1 = (p.tx + p.tw) * TILE_SIZE;
      const y1 = (p.ty + p.th) * TILE_SIZE + 2;
      if (wx >= x0 && wx <= x1 && wy >= y0 && wy <= y1) {
        return p.action;
      }
    }
    return null;
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const world = screenToWorld(e.clientX, e.clientY);
    if (!world) return;
    const board = findBoardAt(world.x, world.y);
    hoverBoardRef.current = board;
    hoverEntityRef.current = board ? null : findEntityAt(world.x, world.y);
  };

  function findOnlineUserAt(wx: number, wy: number): string | null {
    const nowMs = Date.now();
    const onlineByDbMap = new Map<string, boolean>();
    for (const member of registeredUsersRef.current) {
      if (!member || !member.uid) continue;
      onlineByDbMap.set(member.uid, isUserDocOnline(member, nowMs));
    }
    for (const remote of onlineUsersRef.current) {
      if (!remote || remote.uid === currentUserUidRef.current) continue;
      if (remote.updatedAtMs && nowMs - remote.updatedAtMs > PRESENCE_TTL_MS) continue;
      if (onlineByDbMap.has(remote.uid) && !onlineByDbMap.get(remote.uid)) continue;
      const actor = remoteActorsRef.current.get(remote.uid);
      const rx = actor ? actor.x : remote.x;
      const ry = actor ? actor.y : remote.y;
      if (Math.abs(wx - rx) <= 12 && wy >= ry - 24 && wy <= ry + 8) {
        return remote.uid;
      }
    }
    for (const [uid, actor] of memberNpcsRef.current.entries()) {
      if (Math.abs(wx - actor.x) <= 12 && wy >= actor.y - 24 && wy <= actor.y + 8) {
        return uid;
      }
    }
    return null;
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const world = screenToWorld(e.clientX, e.clientY);
    if (!world) return;
    const hitUser = findOnlineUserAt(world.x, world.y);
    if (hitUser && callbacksRef.current.onSelectOnlineUser) {
      callbacksRef.current.onSelectOnlineUser(hitUser);
      return;
    }
    const hitBoard = findBoardAt(world.x, world.y);
    if (hitBoard === 'mading' && callbacksRef.current.onOpenMading) {
      callbacksRef.current.onOpenMading();
      return;
    }
    if (hitBoard === 'leaderboard' && callbacksRef.current.onOpenLeaderboard) {
      callbacksRef.current.onOpenLeaderboard();
      return;
    }
    const hit = findEntityAt(world.x, world.y);
    if (hit) {
      callbacksRef.current.onSelectRoom(hit);
      return;
    }
    if (isPointWalkable(world.x, world.y, 4.5)) {
      walkGoalRef.current = {x: world.x, y: world.y};
    }
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      className="pixel-canvas block h-full w-full cursor-pointer touch-none"
      aria-label="Denah stasiun luar angkasa pixel OrbitWiki"
    />
  );
};
