import type { GameMode } from "./gameTypes.js";

export const ROOM_REGIONS = ["global", "na", "eu", "asia"] as const;
export type RoomRegion = (typeof ROOM_REGIONS)[number];

export const ROOM_LIMITS = {
  MAX_PLAYERS: 8,
  MAX_BOTS: 7,
  CODE_LENGTH: 6,
  MAX_ROOMS: 32,
  NAME_MIN: 2,
  NAME_MAX: 32,
} as const;

export type RoomSummary = {
  code: string;
  name: string;
  isPrivate: boolean;
  mode: GameMode;
  mapId: string;
  region: RoomRegion;
  bots: number;
  playerCount: number;
  maxPlayers: number;
  hostName: string;
  createdAt: number;
};

export type CreateRoomRequest = {
  name: string;
  isPrivate: boolean;
  region: RoomRegion;
  mapId: string;
  mode: GameMode;
  bots: number;
};
