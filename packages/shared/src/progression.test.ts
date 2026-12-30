import { describe, expect, it } from "vitest";
import {
  BLUEPRINT_STATS,
  COSMETICS_CATALOG,
  DEFAULT_LOADOUT,
  MAX_PLAYER_LEVEL,
  UNLOCKABLE_WEAPONS,
  WEAPON_BLUEPRINTS,
  calculateLevelProgress,
  calculateTotalXp,
  evaluateMilestones,
  isSoloMode,
  isTeamMode,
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

  it("caps level progress at MAX_PLAYER_LEVEL and handles zero XP", () => {
    const zero = calculateLevelProgress(0);
    expect(zero.level).toBe(1);
    expect(zero.progressPct).toBe(0);

    const maxed = calculateLevelProgress(999_999_999);
    expect(maxed.level).toBe(MAX_PLAYER_LEVEL);
    expect(maxed.progressPct).toBe(100);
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

  it("locks PULSE-3 at level 5 in WEAPON_BLUEPRINTS and removes it from UNLOCKABLE_WEAPONS", () => {
    const pulseInUnlockable = UNLOCKABLE_WEAPONS.find(
      (w) => w.id === "burstRifle",
    );
    expect(pulseInUnlockable).toBeUndefined();

    const pulseBp = WEAPON_BLUEPRINTS.find((bp) => bp.id === "bp_burst_00");
    expect(pulseBp).toBeDefined();
    expect(pulseBp?.name).toBe("PULSE-3");
    expect(pulseBp?.unlockLevel).toBe(5);

    const starterItems = COSMETICS_CATALOG.filter((c) => c.unlockLevel <= 1);
    const lockedItems = COSMETICS_CATALOG.filter((c) => c.unlockLevel > 1);
    expect(starterItems.length).toBeGreaterThan(0);
    expect(lockedItems.length).toBeGreaterThan(0);
  });

  it("gives every blueprint unique tiered stats and valid defaults", () => {
    for (const bp of WEAPON_BLUEPRINTS) {
      const stats = BLUEPRINT_STATS[bp.id];
      expect(stats).toBeDefined();
      expect(stats.damage).toBeGreaterThan(0);
      expect(stats.fireRate).toBeGreaterThan(0);
      expect(stats.magSize).toBeGreaterThan(0);
    }

    expect(BLUEPRINT_STATS.bp_ar_02.damage).toBeGreaterThan(
      BLUEPRINT_STATS.bp_ar_00.damage,
    );
    expect(BLUEPRINT_STATS.bp_burst_02.damage).toBeGreaterThan(
      BLUEPRINT_STATS.bp_burst_00.damage,
    );
    expect(DEFAULT_LOADOUT.primary).toBe("assaultRifle");
    expect(DEFAULT_LOADOUT.secondary).toBe("pistol");
    expect(DEFAULT_LOADOUT.primaryBlueprint).toBe("bp_ar_00");
    expect(DEFAULT_LOADOUT.secondaryBlueprint).toBe("bp_pistol_00");
  });

  it("classifies team and solo modes accurately", () => {
    expect(isTeamMode("tdm")).toBe(true);
    expect(isTeamMode("ctp")).toBe(true);
    expect(isSoloMode("ffa")).toBe(true);
    expect(isSoloMode("gun_game")).toBe(true);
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
