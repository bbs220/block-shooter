import { create } from "zustand";
import type { Socket } from "socket.io-client";

// specific types for strictness
export type WeaponType = "assaultRifle" | "pistol" | "burstRifle";
export type TeamType = "red" | "blue" | "none";
export type MatchState = "waiting" | "playing" | "ended";
export type GameMode = "tdm";
export type ConnectionStatus = "stable" | "disconnecting" | "disconnected";

export type PlayerState = {
  // identity
  name: string;
  color: string;
  team: TeamType;

  // transform
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;

  // combat stats
  health: number;
  isDead: boolean;
  kills: number;
  deaths: number;

  // weapon state
  currentWeapon: WeaponType;
  ammo?: number;
  isReloading?: boolean;
};

export type SelfState = {
  ammo: number;
  isReloading: boolean;
  currentWeapon: WeaponType;
  lastProcessedSeq: number;
};

export type SnapshotSample = {
  t: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
};

const MAX_BUFFER_MS = 1000;
const remoteSnapshots = new Map<string, SnapshotSample[]>();

// shortest angular delta between two radian angles
function lerpAngle(a: number, b: number, t: number) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

// push latest server snapshot into per player interpolation buffers
export function pushRemoteSnapshots(
  players: Record<string, PlayerState>,
  nowMs: number,
) {
  const cutoff = nowMs - MAX_BUFFER_MS;

  for (const id of remoteSnapshots.keys()) {
    if (!players[id] || players[id].isDead) {
      remoteSnapshots.delete(id);
    }
  }

  for (const [id, p] of Object.entries(players)) {
    if (p.isDead) continue;
    let buffer = remoteSnapshots.get(id);
    if (!buffer) {
      buffer = [];
      remoteSnapshots.set(id, buffer);
    }
    buffer.push({
      t: nowMs,
      x: p.x,
      y: p.y,
      z: p.z,
      yaw: p.yaw,
      pitch: p.pitch,
    });
    while (buffer.length > 0 && buffer[0].t < cutoff) {
      buffer.shift();
    }
  }
}

// sample interpolated transform for a remote player at render time
export function sampleRemoteTransform(id: string, renderTimeMs: number) {
  const buffer = remoteSnapshots.get(id);
  if (!buffer || buffer.length === 0) return null;
  if (renderTimeMs <= buffer[0].t) return buffer[0];
  const last = buffer[buffer.length - 1];
  if (renderTimeMs >= last.t) return last;

  for (let i = 0; i < buffer.length - 1; i++) {
    const a = buffer[i];
    const b = buffer[i + 1];
    if (renderTimeMs >= a.t && renderTimeMs <= b.t) {
      const span = b.t - a.t;
      const alpha = span > 0 ? (renderTimeMs - a.t) / span : 0;
      return {
        t: renderTimeMs,
        x: a.x + (b.x - a.x) * alpha,
        y: a.y + (b.y - a.y) * alpha,
        z: a.z + (b.z - a.z) * alpha,
        yaw: lerpAngle(a.yaw, b.yaw, alpha),
        pitch: a.pitch + (b.pitch - a.pitch) * alpha,
      };
    }
  }
  return last;
}

export type KillEvent = {
  id: string;
  shooter: string;
  target: string;
  weapon: string;
  shooterTeam: TeamType;
  targetTeam: TeamType;
  timestamp: number;
};

export type GameStore = {
  // network and identity
  localId: string | null;
  channel: Socket | null;
  isConnected: boolean;
  ping: number;
  connectionStatus: ConnectionStatus;

  // global match state
  mode: GameMode;
  matchState: MatchState;
  timeRemaining: number;
  teamScores: { red: number; blue: number };

  // players dictionary
  players: Record<string, PlayerState>;
  selfState: SelfState;

  // actions
  setLocalId: (id: string) => void;
  setChannel: (channel: Socket) => void;
  setIsConnected: (connected: boolean) => void;
  setPing: (ping: number) => void;
  setPlayers: (players: Record<string, PlayerState>) => void;
  setSelfState: (selfState: SelfState) => void;

  // generic updater for match info
  updateMatchData: (data: Partial<GameStore>) => void;

  // pseudo pause state
  isLocked: boolean;
  setLocked: (locked: boolean) => void;

  // for kill feed in ui
  killFeed: KillEvent[];
  addKillEvent: (event: KillEvent) => void;
  removeOldKills: () => void;
  clearKillFeed: () => void;

  // dynamic crosshair
  crosshairSpread: number;
  setCrosshairSpread: (spread: number) => void;
};

export const useGameStore = create<GameStore>((set) => ({
  localId: null,
  channel: null,
  isConnected: false,
  ping: 0,
  connectionStatus: "disconnected",

  // default match state
  mode: "tdm",
  matchState: "waiting",
  timeRemaining: 240, // 4 minutes in seconds
  teamScores: { red: 0, blue: 0 },

  players: {},
  selfState: {
    ammo: 30,
    isReloading: false,
    currentWeapon: "assaultRifle",
    lastProcessedSeq: 0,
  },

  // setters
  setLocalId: (id) => set({ localId: id }),
  setChannel: (channel) => set({ channel }),

  // automatically compute status when connection changes
  setIsConnected: (connected) =>
    set((state) => {
      let status: ConnectionStatus = "stable";
      if (!connected) {
        status = "disconnected";
      } else if (state.ping > 150) {
        status = "disconnecting";
      }
      return { isConnected: connected, connectionStatus: status };
    }),

  // automatically compute status when ping changes
  setPing: (ping) =>
    set((state) => {
      let status: ConnectionStatus = "stable";
      if (!state.isConnected) {
        status = "disconnected";
      } else if (ping > 150) {
        status = "disconnecting";
      }
      return { ping, connectionStatus: status };
    }),

  setPlayers: (players) =>
    set((state) => {
      if (state.localId && players[state.localId]) {
        players[state.localId] = {
          ...players[state.localId],
          ammo: state.selfState.ammo,
          isReloading: state.selfState.isReloading,
        };
      }
      return { players };
    }),
  setSelfState: (selfState) =>
    set((state) => {
      if (state.localId && state.players[state.localId]) {
        return {
          selfState,
          players: {
            ...state.players,
            [state.localId]: {
              ...state.players[state.localId],
              ammo: selfState.ammo,
              isReloading: selfState.isReloading,
              currentWeapon: selfState.currentWeapon,
            },
          },
        };
      }
      return { selfState };
    }),
  updateMatchData: (data) => set((state) => ({ ...state, ...data })),

  isLocked: false,
  setLocked: (locked) => set({ isLocked: locked }),

  killFeed: [],

  addKillEvent: (event) =>
    set((state) => {
      if (state.killFeed.some((k) => k.id === event.id)) {
        return state;
      }
      return { killFeed: [...state.killFeed, event] };
    }),

  removeOldKills: () =>
    set((state) => {
      const now = Date.now();
      // keep messages that are less than five seconds old
      return {
        killFeed: state.killFeed.filter((k) => now - k.timestamp < 5000),
      };
    }),

  clearKillFeed: () => set({ killFeed: [] }),

  crosshairSpread: 0,
  setCrosshairSpread: (spread) => set({ crosshairSpread: spread }),
}));
