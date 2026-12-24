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
  { id: "burstRifle", name: "PULSE-3", category: "Burst Rifle", unlockLevel: 5 },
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
  weaponSkin: string;
  visor: string;
  callingCard: string;
};

export const DEFAULT_LOADOUT: PlayerLoadout = {
  primary: "assaultRifle",
  secondary: "pistol",
  weaponSkin: "skin_matte",
  visor: "visor_white",
  callingCard: "card_rookie",
};
