import { describe, expect, it } from "vitest";
import {
  COSMETICS_CATALOG,
  UNLOCKABLE_WEAPONS,
  calculateLevelProgress,
  calculateTotalXp,
  evaluateMilestones,
  pickVoteMaps,
  resolveHorizontalWallCollisions,
  MAPS,
} from "./index.js";

describe("progression & unlocks", () => {
  it("calculates total XP and level progress deterministically", () => {
    const xp = calculateTotalXp({
      kills: 10,
      deaths: 2,
      wins: 2,
      losses: 1,
      matchesPlayed: 3,
      shotsFired: 100,
      shotsHit: 40,
      damageDealt: 1000,
      playtimeSeconds: 600,
    });
    expect(xp).toBeGreaterThan(0);

    const progress = calculateLevelProgress(xp);
    expect(progress.level).toBeGreaterThanOrEqual(1);
    expect(progress.progressPct).toBeGreaterThanOrEqual(0);
    expect(progress.progressPct).toBeLessThanOrEqual(100);
  });

  it("evaluates milestones against career summary", () => {
    const milestones = evaluateMilestones(
      {
        kills: 0,
        deaths: 0,
        wins: 0,
        losses: 0,
        matchesPlayed: 0,
        shotsFired: 0,
        shotsHit: 0,
        damageDealt: 0,
        playtimeSeconds: 0,
      },
      [],
    );
    expect(milestones.length).toBeGreaterThan(0);
    expect(milestones.every((m) => !m.unlocked)).toBe(true);
  });

  it("locks PULSE-3 and higher-tier cosmetics behind levels", () => {
    const pulse = UNLOCKABLE_WEAPONS.find((w) => w.id === "burstRifle");
    expect(pulse).toBeDefined();
    expect(pulse?.unlockLevel).toBeGreaterThan(1);

    const starterItems = COSMETICS_CATALOG.filter((c) => c.unlockLevel <= 1);
    const lockedItems = COSMETICS_CATALOG.filter((c) => c.unlockLevel > 1);
    expect(starterItems.length).toBeGreaterThan(0);
    expect(lockedItems.length).toBeGreaterThan(0);
  });
});

describe("maps & voting", () => {
  it("picks two distinct prod maps in production mode", () => {
    const [a, b] = pickVoteMaps(true);
    expect(a).not.toBe(b);
    expect(a).not.toBe("arena_01");
    expect(b).not.toBe("arena_01");
  });

  it("pushes player out of overlapping cover walls", () => {
    const wall = MAPS.courtyard.walls.find((w) => w.name === "mid_north");
    expect(wall).toBeDefined();
    if (!wall) return;

    const resolved = resolveHorizontalWallCollisions(
      wall.x,
      wall.z,
      0.5,
      MAPS.courtyard.walls,
      0,
      1.7,
    );
    expect(resolved.x !== wall.x || resolved.z !== wall.z).toBe(true);
  });
});
