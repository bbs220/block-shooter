import type { WeaponId } from "./weapons.js";

export type TeamType = "red" | "blue" | "none";

export type CapturePointId = "A" | "B" | "C";

export type CapturePointState = {
  id: CapturePointId;
  x: number;
  z: number;
  radius: number;
  owner: TeamType | "neutral";
  progress: number;
};

export const DEFAULT_CAPTURE_POINTS: CapturePointState[] = [
  { id: "A", x: -16, z: 0, radius: 4, owner: "neutral", progress: 0 },
  { id: "B", x: 0, z: 0, radius: 4, owner: "neutral", progress: 0 },
  { id: "C", x: 16, z: 0, radius: 4, owner: "neutral", progress: 0 },
];
export type MatchState = "waiting" | "playing" | "ended";
export const GAME_MODE_IDS = ["tdm", "ffa", "ctp", "gun_game"] as const;
export type GameMode = (typeof GAME_MODE_IDS)[number];

export type GameModeMeta = {
  id: GameMode;
  name: string;
  scoreLimit: number;
  teamBased: boolean;
};

export const GAME_MODES: Record<GameMode, GameModeMeta> = {
  tdm: {
    id: "tdm",
    name: "Team Deathmatch",
    scoreLimit: 30,
    teamBased: true,
  },
  ffa: {
    id: "ffa",
    name: "Free For All",
    scoreLimit: 20,
    teamBased: false,
  },
  ctp: {
    id: "ctp",
    name: "Capture the Point",
    scoreLimit: 100,
    teamBased: true,
  },
  gun_game: {
    id: "gun_game",
    name: "Gun Game",
    scoreLimit: 10,
    teamBased: false,
  },
};

export const isTeamMode = (mode: GameMode): boolean =>
  GAME_MODES[mode]?.teamBased ?? true;

export const isSoloMode = (mode: GameMode): boolean => !isTeamMode(mode);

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
  blueprintId?: string;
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
