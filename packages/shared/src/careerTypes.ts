import type { GameMode, TeamType } from "./gameTypes.js";
import type { WeaponId } from "./weapons.js";

export type CareerSummary = {
  kills: number;
  elims?: number;
  deaths: number;
  wins: number;
  losses: number;
  matchesPlayed: number;
  shotsFired: number;
  shotsHit: number;
  damageDealt: number;
  playtimeSeconds: number;
};

export type WeaponCareerStat = {
  weaponId: WeaponId;
  kills: number;
  shotsFired: number;
  shotsHit: number;
  damageDealt: number;
};

export type MatchHistoryItem = {
  matchId: string;
  mode: GameMode;
  team: TeamType;
  redScore: number;
  blueScore: number;
  winnerTeam: TeamType;
  kills: number;
  elims?: number;
  deaths: number;
  damageDealt: number;
  shotsFired: number;
  shotsHit: number;
  won: boolean;
  durationSeconds: number;
  endedAt: string;
};

export type CareerResponse = {
  summary: CareerSummary;
  weapons: WeaponCareerStat[];
  recentMatches: MatchHistoryItem[];
};

export type LeaderboardEntry = {
  rank: number;
  userId: string;
  callsign: string;
  isAnonymous: boolean;
  kills: number;
  elims?: number;
  deaths: number;
  wins: number;
  losses: number;
  matchesPlayed: number;
  shotsFired: number;
  shotsHit: number;
  damageDealt: number;
  playtimeSeconds: number;
};

export type LeaderboardResponse = {
  entries: LeaderboardEntry[];
  updatedAt: string;
};
