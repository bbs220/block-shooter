export const CLIENT_ROUTES = [
  "/",
  "/play",
  "/lobbies",
  "/loadout",
  "/shop",
  "/social",
  "/range",
  "/settings",
  "/profile",
  "/career",
  "/leaderboards",
  "/privacy",
  "/terms",
] as const;

export const SETTINGS_LIMITS = {
  SENSITIVITY_MIN: 0.1,
  SENSITIVITY_MAX: 3.0,
  FOV_MIN: 60,
  FOV_MAX: 110,
  VOLUME_MIN: 0,
  VOLUME_MAX: 1,
  CALLSIGN_MIN: 2,
  CALLSIGN_MAX: 24,
} as const;

export type PlayerSettings = {
  sensitivity: number;
  fov: number;
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  showControls: boolean;
  crosshairColor: string;
};

export const DEFAULT_PLAYER_SETTINGS: PlayerSettings = {
  sensitivity: 1.0,
  fov: 75,
  masterVolume: 0.6,
  sfxVolume: 0.8,
  musicVolume: 0.5,
  showControls: true,
  crosshairColor: "#ffffff",
};

export type KeybindAction =
  | "forward"
  | "backward"
  | "left"
  | "right"
  | "sprint"
  | "jump"
  | "reload";

export type Keybinds = Record<KeybindAction, string>;

export const DEFAULT_KEYBINDS: Keybinds = {
  forward: "w",
  backward: "s",
  left: "a",
  right: "d",
  sprint: "shift",
  jump: " ",
  reload: "r",
};

export type PlayerProfileResponse = {
  callsign: string;
  isAnonymous: boolean;
  settings: PlayerSettings;
};
