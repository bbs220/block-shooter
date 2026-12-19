import type { WeaponId } from "./weapons.js";

export type TeamType = "red" | "blue" | "none";
export type MatchState = "waiting" | "playing" | "ended";
export type GameMode = "tdm";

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
  currentWeapon: WeaponId;
  ammo?: number;
  isReloading?: boolean;
};

export type SelfState = {
  ammo: number;
  isReloading: boolean;
  currentWeapon: WeaponId;
  lastProcessedSeq: number;
};

export type KillEvent = {
  id: string;
  shooter: string;
  target: string;
  weapon: string;
  shooterTeam: TeamType;
  targetTeam: TeamType;
  timestamp: number;
};
