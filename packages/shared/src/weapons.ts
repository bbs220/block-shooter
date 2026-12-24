export type WeaponId = "assaultRifle" | "pistol" | "burstRifle";
export type WeaponSlot = "primary" | "secondary";
export type FireMode = "auto" | "semi" | "single" | "burst";

export const WEAPON_CATEGORIES = [
  "Assault Rifle",
  "Burst Rifle",
  "Flamethrower",
  "Fusion Rifle",
  "Pistol",
  "Railgun",
  "Shotgun",
  "SMG",
  "Sniper",
] as const;

export type WeaponCategory = (typeof WEAPON_CATEGORIES)[number];

export type WeaponStats = {
  id: WeaponId;
  name: string;
  category: WeaponCategory;
  slot: WeaponSlot;
  damage: number;
  fireRate: number;
  magSize: number;
  reloadTime: number;
  range: number;
  mode: FireMode;
  moveSpeedMultiplier: number;
  recoil: number;
  aimPenalty: number;
};

export const GUN_GAME_ORDER: WeaponId[] = [
  "assaultRifle",
  "burstRifle",
  "pistol",
];

export const WEAPONS: Record<WeaponId, WeaponStats> = {
  assaultRifle: {
    id: "assaultRifle",
    name: "KILN-4",
    category: "Assault Rifle",
    slot: "primary",
    damage: 25,
    fireRate: 120,
    magSize: 30,
    reloadTime: 2000,
    range: 150,
    mode: "auto",
    moveSpeedMultiplier: 0.95,
    recoil: 1.0,
    aimPenalty: 0.85,
  },
  pistol: {
    id: "pistol",
    name: "SLAB-9",
    category: "Pistol",
    slot: "secondary",
    damage: 40,
    fireRate: 400,
    magSize: 12,
    reloadTime: 1200,
    range: 75,
    mode: "semi",
    moveSpeedMultiplier: 1.0,
    recoil: 1.4,
    aimPenalty: 0.95,
  },
  burstRifle: {
    id: "burstRifle",
    name: "PULSE-3",
    category: "Burst Rifle",
    slot: "primary",
    damage: 30,
    fireRate: 100,
    magSize: 24,
    reloadTime: 2200,
    range: 180,
    mode: "burst",
    moveSpeedMultiplier: 0.9,
    recoil: 0.8,
    aimPenalty: 0.6,
  },
};
