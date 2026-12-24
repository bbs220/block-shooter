import { describe, expect, it } from "vitest";
import request from "supertest";
import { expressApp } from "./expressApp.js";

describe("express api", () => {
  it("lists public rooms including GLOBAL", async () => {
    const res = await request(expressApp).get("/api/rooms");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.rooms)).toBe(true);
    expect(res.body.rooms.some((r: { code: string }) => r.code === "GLOBAL")).toBe(
      true,
    );
  });

  it("creates and retrieves a custom room", async () => {
    const createRes = await request(expressApp)
      .post("/api/rooms")
      .send({
        name: "Test Scrim",
        isPrivate: false,
        region: "global",
        mode: "ffa",
        mapId: "courtyard",
      });
    expect(createRes.status).toBe(201);
    const code = createRes.body.room.code;
    expect(code).toHaveLength(6);

    const getRes = await request(expressApp).get(`/api/rooms/${code}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.room.name).toBe("Test Scrim");
    expect(getRes.body.room.mode).toBe("ffa");
  });

  it("rejects invalid room payload", async () => {
    const res = await request(expressApp)
      .post("/api/rooms")
      .send({
        name: "X",
        isPrivate: false,
        region: "global",
        mode: "tdm",
        mapId: "nonexistent_map",
      });
    expect(res.status).toBe(400);
  });

  it("returns 404 for unknown room code", async () => {
    const res = await request(expressApp).get("/api/rooms/ZZZZZZ");
    expect(res.status).toBe(404);
  });
});
