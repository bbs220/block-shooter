import { ServerPlayerState } from "../types/typesSource.js";
import {
  DEFAULT_CAPTURE_POINTS,
  type GameMode,
  type PlayerState,
} from "@block-shooter/shared";

// central authoritative state
export const players = new Map<string, ServerPlayerState>();

// global match state matching your client interface
export const matchData = {
  mode: "tdm" as GameMode,
  mapId: "courtyard",
  matchState: "waiting", // for mvp waiting then playing
  timeRemaining: 240,
  teamScores: { red: 0, blue: 0 },
  capturePoints: DEFAULT_CAPTURE_POINTS.map((p) => ({ ...p })),
  mapVote: {
    active: false,
    options: ["courtyard", "crossfire"] as [string, string],
    counts: {} as Record<string, number>,
    timeRemaining: 0,
  },
};

// helper to serialize public state without private combat fields
export const getFullState = () => {
  const safePlayers: Record<string, PlayerState> = {};

  players.forEach((player, id) => {
    // omit private fields timers body and internal networking buffers
    const {
      userId,
      reloadTimer,
      respawnTimer,
      body,
      input,
      magazines,
      lastShotTime,
      ammo,
      isReloading,
      lastProcessedSeq,
      rttMs,
      positionHistory,
      matchJoinedAt,
      matchShotsFired,
      matchShotsHit,
      matchDamageDealt,
      matchWeaponStats,
      ...publicPlayerData
    } = player;
    // round transforms to shrink websocket json payload size
    safePlayers[id] = {
      ...publicPlayerData,
      x: Math.round(publicPlayerData.x * 100) / 100,
      y: Math.round(publicPlayerData.y * 100) / 100,
      z: Math.round(publicPlayerData.z * 100) / 100,
      yaw: Math.round(publicPlayerData.yaw * 1000) / 1000,
      pitch: Math.round(publicPlayerData.pitch * 1000) / 1000,
    };
  });

  // omit unused mode payloads to reduce socket packet size
  const { capturePoints, mapVote, ...coreMatchData } = matchData;
  return {
    t: Date.now(),
    players: safePlayers,
    ...coreMatchData,
    ...(matchData.mode === "ctp" ? { capturePoints } : {}),
    ...(mapVote.active ? { mapVote } : {}),
  };
};

// helper to serialize private state meant only for the owning socket
export const getSelfState = (id: string) => {
  const player = players.get(id);
  if (!player) return null;

  return {
    ammo: player.ammo,
    isReloading: player.isReloading,
    currentWeapon: player.currentWeapon,
    lastProcessedSeq: player.lastProcessedSeq,
  };
};
