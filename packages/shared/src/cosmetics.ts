import type { WeaponId } from "./weapons.js";

export type CosmeticCategory = "weapon_skin" | "visor" | "calling_card";
export type CosmeticRarity = "common" | "rare" | "epic";

export type CosmeticItem = {
  id: string;
  name: string;
  category: CosmeticCategory;
  rarity: CosmeticRarity;
  unlockLevel: number;
  colorHex: string;
};

export type UnlockableWeapon = {
  id: WeaponId;
  name: string;
  category: string;
  unlockLevel: number;
};

export const UNLOCKABLE_WEAPONS: UnlockableWeapon[] = [
  { id: "assaultRifle", name: "KILN-4", category: "Assault Rifle", unlockLevel: 1 },
  { id: "pistol", name: "SLAB-9", category: "Pistol", unlockLevel: 1 },
];

export type WeaponBlueprint = {
  id: string;
  name: string;
  category: string;
  modelKey: string;
  unlockLevel: number;
  rarity: CosmeticRarity;
};

export const MAX_PLAYER_LEVEL = 100;

export const WEAPON_BLUEPRINTS: WeaponBlueprint[] = [
  { id: "bp_ar_00", name: "KILN-4", category: "Assault Rifle", modelKey: "assault_rifle_00", unlockLevel: 1, rarity: "common" },
  { id: "bp_pistol_00", name: "SLAB-9", category: "Pistol", modelKey: "pistol_00", unlockLevel: 1, rarity: "common" },
  { id: "bp_smg_00", name: "VEX-0", category: "SMG", modelKey: "smg_00", unlockLevel: 3, rarity: "common" },
  { id: "bp_burst_00", name: "PULSE-3", category: "Burst Rifle", modelKey: "burst_rifle_00", unlockLevel: 5, rarity: "rare" },
  { id: "bp_shotgun_00", name: "BREACH-8", category: "Shotgun", modelKey: "shotgun_00", unlockLevel: 10, rarity: "rare" },
  { id: "bp_sniper_00", name: "LANCE-9", category: "Sniper", modelKey: "sniper_00", unlockLevel: 14, rarity: "rare" },
  { id: "bp_fusion_00", name: "ARC-5", category: "Fusion Rifle", modelKey: "fusion_rifle_00", unlockLevel: 18, rarity: "epic" },
  { id: "bp_railgun_00", name: "RAIL-01", category: "Railgun", modelKey: "railgun_00", unlockLevel: 22, rarity: "epic" },
  { id: "bp_flame_00", name: "PYRE-01", category: "Flamethrower", modelKey: "flamethrower_00", unlockLevel: 25, rarity: "epic" },
  { id: "bp_pistol_01", name: "SLAB-9 TAC", category: "Pistol", modelKey: "pistol_01", unlockLevel: 30, rarity: "common" },
  { id: "bp_ar_01", name: "KILN-4 MK2", category: "Assault Rifle", modelKey: "assault_rifle_01", unlockLevel: 38, rarity: "rare" },
  { id: "bp_burst_01", name: "PULSE-3 MK2", category: "Burst Rifle", modelKey: "burst_rifle_01", unlockLevel: 46, rarity: "rare" },
  { id: "bp_pistol_02", name: "SLAB-9 OPS", category: "Pistol", modelKey: "pistol_02", unlockLevel: 54, rarity: "rare" },
  { id: "bp_pistol_03", name: "SLAB-9 HVY", category: "Pistol", modelKey: "pistol_03", unlockLevel: 65, rarity: "rare" },
  { id: "bp_burst_02", name: "PULSE-3 PRO", category: "Burst Rifle", modelKey: "burst_rifle_02", unlockLevel: 76, rarity: "epic" },
  { id: "bp_pistol_04", name: "SLAB-9 PRO", category: "Pistol", modelKey: "pistol_04", unlockLevel: 88, rarity: "epic" },
  { id: "bp_ar_02", name: "KILN-4 APEX", category: "Assault Rifle", modelKey: "assault_rifle_02", unlockLevel: 100, rarity: "epic" },
];

export const COSMETICS_CATALOG: CosmeticItem[] = [
  { id: "skin_matte", name: "Factory Matte", category: "weapon_skin", rarity: "common", unlockLevel: 1, colorHex: "#262626" },
  { id: "skin_crimson", name: "Crimson Slate", category: "weapon_skin", rarity: "rare", unlockLevel: 3, colorHex: "#ef4444" },
  { id: "skin_cobalt", name: "Cobalt Grid", category: "weapon_skin", rarity: "rare", unlockLevel: 4, colorHex: "#3b82f6" },
  { id: "skin_gold", name: "Monolith Gold", category: "weapon_skin", rarity: "epic", unlockLevel: 10, colorHex: "#eab308" },
  { id: "visor_white", name: "Standard White", category: "visor", rarity: "common", unlockLevel: 1, colorHex: "#f5f5f5" },
  { id: "visor_amber", name: "Signal Amber", category: "visor", rarity: "rare", unlockLevel: 2, colorHex: "#f59e0b" },
  { id: "visor_cyan", name: "Pulse Cyan", category: "visor", rarity: "epic", unlockLevel: 8, colorHex: "#06b6d4" },
  { id: "card_rookie", name: "Unit Zero", category: "calling_card", rarity: "common", unlockLevel: 1, colorHex: "#404040" },
  { id: "card_breaker", name: "Grid Breaker", category: "calling_card", rarity: "rare", unlockLevel: 6, colorHex: "#dc2626" },
  { id: "card_apex", name: "Apex Operator", category: "calling_card", rarity: "epic", unlockLevel: 12, colorHex: "#2563eb" },
];

export type PlayerLoadout = {
  primary: WeaponId;
  secondary: WeaponId;
  primaryBlueprint?: string;
  secondaryBlueprint?: string;
  weaponSkin: string;
  visor: string;
  callingCard: string;
};

export const DEFAULT_LOADOUT: PlayerLoadout = {
  primary: "assaultRifle",
  secondary: "pistol",
  primaryBlueprint: "bp_ar_00",
  secondaryBlueprint: "bp_pistol_00",
  weaponSkin: "skin_matte",
  visor: "visor_white",
  callingCard: "card_rookie",
};
