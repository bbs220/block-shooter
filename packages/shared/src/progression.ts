import type { CareerSummary, WeaponCareerStat } from "./careerTypes.js";
import { MAX_PLAYER_LEVEL } from "./cosmetics.js";

export const XP_RULES = {
  kill: 50,
  elim: 25,
  win: 250,
  matchPlayed: 100,
  hit: 2,
} as const;

export type LevelProgress = {
  level: number;
  totalXp: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
};

export type MilestoneProgress = {
  id: string;
  label: string;
  current: number;
  target: number;
  unlocked: boolean;
};

// compute total career xp deterministically from authoritative stats
export function calculateTotalXp(summary: CareerSummary): number {
  return (
    summary.kills * XP_RULES.kill +
    (summary.elims ?? 0) * XP_RULES.elim +
    summary.wins * XP_RULES.win +
    summary.matchesPlayed * XP_RULES.matchPlayed +
    summary.shotsHit * XP_RULES.hit
  );
}

// compute current level and progress toward next level
export function calculateLevelProgress(totalXp: number): LevelProgress {
  let level = 1;
  let remaining = Math.max(0, Math.floor(totalXp));
  let required = 500 * level;

  while (level < MAX_PLAYER_LEVEL && remaining >= required) {
    remaining -= required;
    level += 1;
    required = 500 * level;
  }

  return {
    level,
    totalXp: Math.max(0, Math.floor(totalXp)),
    currentLevelXp: level >= MAX_PLAYER_LEVEL ? required : remaining,
    nextLevelXp: required,
    progressPct:
      level >= MAX_PLAYER_LEVEL
        ? 100
        : Math.min(100, Math.round((remaining / required) * 100)),
  };
}

// evaluate milestone unlocks from lifetime and weapon stats
export function evaluateMilestones(
  summary: CareerSummary,
  weapons: WeaponCareerStat[],
): MilestoneProgress[] {
  const weaponKills = (id: string) =>
    weapons.find((w) => w.weaponId === id)?.kills ?? 0;

  const defs = [
    { id: "first_blood", label: "First Blood (Kills)", current: summary.kills, target: 1 },
    { id: "sharpshooter", label: "Sharpshooter (Hits)", current: summary.shotsHit, target: 100 },
    { id: "veteran", label: "Veteran (Matches)", current: summary.matchesPlayed, target: 10 },
    { id: "champion", label: "Champion (Wins)", current: summary.wins, target: 5 },
    { id: "ar_master", label: "Rifle Specialist (AR Kills)", current: weaponKills("assaultRifle"), target: 25 },
    { id: "pistol_master", label: "Gunslinger (Pistol Kills)", current: weaponKills("pistol"), target: 15 },
    { id: "burst_master", label: "Tactical Expert (Burst Kills)", current: weaponKills("burstRifle"), target: 20 },
  ];

  return defs.map((d) => ({
    ...d,
    current: Math.min(d.current, d.target),
    unlocked: d.current >= d.target,
  }));
}
