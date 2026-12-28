import RAPIER from "@dimforge/rapier3d-compat";
import type { WeaponId } from "@block-shooter/shared";

export type PositionSample = {
  t: number;
  x: number;
  y: number;
  z: number;
};

export type WeaponMatchStats = {
  kills: number;
  shotsFired: number;
  shotsHit: number;
  damageDealt: number;
};

export type ServerPlayerState = {
  userId: string | null;
  name: string;
  color: string;
  team: "red" | "blue";

  // position and rotation
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;

  // player status
  health: number;
  isDead: boolean;
  kills: number;
  deaths: number;
  body: RAPIER.RigidBody;

  // combat & weapons
  currentWeapon: WeaponId;
  blueprintId?: string;
  ammo: number;
  magazines: {
    assaultRifle: number;
    pistol: number;
    burstRifle: number;
  };
  isReloading: boolean;
  lastShotTime: number;
  lastDamageTime?: number;
  reloadTimer: NodeJS.Timeout | null;
  respawnTimer: NodeJS.Timeout | null;

  // match career stat counters
  matchJoinedAt: number;
  matchShotsFired: number;
  matchShotsHit: number;
  matchDamageDealt: number;
  matchWeaponStats: Record<WeaponId, WeaponMatchStats>;

  // authoritative movement intent
  input: {
    forward: boolean;
    backward: boolean;
    left: boolean;
    right: boolean;
    sprint: boolean;
    aiming: boolean;
  };
  lastProcessedSeq: number;

  // lag compensation and server measured latency
  rttMs: number;
  positionHistory: PositionSample[];
};
