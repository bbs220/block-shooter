import crypto from "crypto";
import {
  ROOM_LIMITS,
  type RoomRegion,
  type RoomSummary,
} from "@block-shooter/shared";

type RoomRecord = {
  code: string;
  name: string;
  isPrivate: boolean;
  mode: "tdm";
  mapId: "arena_01";
  region: RoomRegion;
  hostName: string;
  createdAt: number;
  members: Set<string>;
};

const DEFAULT_ROOM_CODE = "GLOBAL";
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const rooms = new Map<string, RoomRecord>();

// ensure default public matchmaking room always exists
rooms.set(DEFAULT_ROOM_CODE, {
  code: DEFAULT_ROOM_CODE,
  name: "Quick Play",
  isPrivate: false,
  mode: "tdm",
  mapId: "arena_01",
  region: "global",
  hostName: "System",
  createdAt: Date.now(),
  members: new Set<string>(),
});

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = "";
    const bytes = crypto.randomBytes(ROOM_LIMITS.CODE_LENGTH);
    for (let i = 0; i < ROOM_LIMITS.CODE_LENGTH; i++) {
      code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(3).toString("hex").toUpperCase();
}

function toSummary(room: RoomRecord): RoomSummary {
  return {
    code: room.code,
    name: room.name,
    isPrivate: room.isPrivate,
    mode: room.mode,
    mapId: room.mapId,
    region: room.region,
    playerCount: room.members.size,
    maxPlayers: ROOM_LIMITS.MAX_PLAYERS,
    hostName: room.hostName,
    createdAt: room.createdAt,
  };
}

export function listPublicRooms(): RoomSummary[] {
  return Array.from(rooms.values())
    .filter((room) => !room.isPrivate)
    .sort((a, b) => b.members.size - a.members.size || b.createdAt - a.createdAt)
    .map(toSummary);
}

export function getRoomSummary(code: string): RoomSummary | null {
  const room = rooms.get(code.trim().toUpperCase());
  return room ? toSummary(room) : null;
}

export function createRoom(input: {
  name: string;
  isPrivate: boolean;
  region: RoomRegion;
  hostName: string;
}): RoomSummary | null {
  if (rooms.size >= ROOM_LIMITS.MAX_ROOMS) {
    return null;
  }
  const code = generateRoomCode();
  const room: RoomRecord = {
    code,
    name: input.name,
    isPrivate: input.isPrivate,
    mode: "tdm",
    mapId: "arena_01",
    region: input.region,
    hostName: input.hostName,
    createdAt: Date.now(),
    members: new Set<string>(),
  };
  rooms.set(code, room);
  return toSummary(room);
}
