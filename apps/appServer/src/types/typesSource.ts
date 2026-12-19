import RAPIER from "@dimforge/rapier3d-compat";

export type PositionSample = {
  t: number;
  x: number;
  y: number;
  z: number;
};

export type ServerPlayerState = {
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
  currentWeapon: "assaultRifle" | "pistol" | "burstRifle";
  ammo: number;
  magazines: {
    assaultRifle: number;
    pistol: number;
    burstRifle: number;
  };
  isReloading: boolean;
  lastShotTime: number;
  reloadTimer: NodeJS.Timeout | null;
  respawnTimer: NodeJS.Timeout | null;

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
