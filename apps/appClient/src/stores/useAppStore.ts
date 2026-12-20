import { create } from "zustand";
import {
  DEFAULT_PLAYER_SETTINGS,
  type PlayerSettings,
} from "@block-shooter/shared";

const SETTINGS_STORAGE_KEY = "block_shooter_settings_v1";

function loadLocalSettings(): PlayerSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PLAYER_SETTINGS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_PLAYER_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_PLAYER_SETTINGS };
  }
}

function saveLocalSettings(settings: PlayerSettings) {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

const initialSettings = loadLocalSettings();

type typeAppStore = {
  // tracks the active environment
  appVersion: number;
  activePage: "welcome" | "ingame" | "settings";
  setActivePage: (page: "welcome" | "ingame" | "settings") => void;

  // sidebar state
  isSidebarOpen: boolean;
  toggleSidebar: () => void;

  // persistent player settings
  settings: PlayerSettings;
  setSettings: (settings: PlayerSettings) => void;

  // controls state kept in sync with settings
  showControls: boolean;
  setShowControls: (isOpen: boolean) => void;
};

export const useAppStore = create<typeAppStore>((set) => ({
  appVersion: 0.1,
  activePage: "welcome",
  setActivePage: (page) => set({ activePage: page }),

  // default to closed
  isSidebarOpen: false,
  toggleSidebar: () =>
    set((state) => ({ isSidebarOpen: !state.isSidebarOpen })),

  settings: initialSettings,
  setSettings: (settings) => {
    saveLocalSettings(settings);
    set({ settings, showControls: settings.showControls });
  },

  // controls visibility
  showControls: initialSettings.showControls,
  setShowControls: (isShowing) =>
    set((state) => {
      const nextSettings = { ...state.settings, showControls: isShowing };
      saveLocalSettings(nextSettings);
      return { showControls: isShowing, settings: nextSettings };
    }),
}));
