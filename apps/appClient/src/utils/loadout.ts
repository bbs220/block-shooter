import { DEFAULT_LOADOUT, type PlayerLoadout } from "@block-shooter/shared";

export const LOADOUT_STORAGE_KEY = "block_shooter_loadout";

export function loadLocalLoadout(): PlayerLoadout {
  try {
    const raw = localStorage.getItem(LOADOUT_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_LOADOUT };
    return {
      ...DEFAULT_LOADOUT,
      ...(JSON.parse(raw) as Partial<PlayerLoadout>),
    };
  } catch {
    return { ...DEFAULT_LOADOUT };
  }
}

export function clearLocalLoadout(): void {
  try {
    localStorage.removeItem(LOADOUT_STORAGE_KEY);
  } catch {
    // ignore storage errors in private browsing
  }
}
