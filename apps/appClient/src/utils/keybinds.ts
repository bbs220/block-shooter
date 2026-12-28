import { DEFAULT_KEYBINDS, type Keybinds } from "@block-shooter/shared";

const STORAGE_KEY = "block_shooter_keybinds";

export function loadKeybinds(): Keybinds {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_KEYBINDS };
    const parsed = JSON.parse(raw) as Partial<Keybinds>;
    return {
      ...DEFAULT_KEYBINDS,
      ...Object.fromEntries(
        Object.entries(parsed).filter(([, v]) => typeof v === "string" && v.length > 0),
      ),
    } as Keybinds;
  } catch {
    return { ...DEFAULT_KEYBINDS };
  }
}

export function saveKeybinds(keybinds: Keybinds): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(keybinds));
  } catch {
    // ignore storage errors in private browsing
  }
}

export function formatKeyLabel(key: string): string {
  if (key === " ") return "SPACE";
  return key.toUpperCase();
}
