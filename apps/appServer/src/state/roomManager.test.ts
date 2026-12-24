import { describe, expect, it } from "vitest";
import { ROOM_LIMITS } from "@block-shooter/shared";
import {
  createRoom,
  getRoomSummary,
  joinRoom,
  leaveRoom,
  listPublicRooms,
} from "./roomManager.js";

describe("roomManager", () => {
  it("always keeps GLOBAL room available", () => {
    const rooms = listPublicRooms();
    expect(rooms.some((r) => r.code === "GLOBAL")).toBe(true);
  });

  it("enforces max players per room and auto-deletes empty custom rooms", () => {
    const room = createRoom({
      name: "Unit Test Room",
      isPrivate: false,
      region: "global",
      mapId: "courtyard",
      mode: "tdm",
      hostName: "Tester",
    });
    expect(room).not.toBeNull();
    if (!room) return;

    for (let i = 0; i < ROOM_LIMITS.MAX_PLAYERS; i++) {
      expect(joinRoom(room.code, `sock-${i}`)).toBe(true);
    }
    expect(joinRoom(room.code, "sock-overflow")).toBe(false);

    for (let i = 0; i < ROOM_LIMITS.MAX_PLAYERS; i++) {
      leaveRoom(`sock-${i}`);
    }
    expect(getRoomSummary(room.code)).toBeNull();
  });
});
