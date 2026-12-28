import * as THREE from "three";

export type ToneMappingMode = "neutral" | "aces" | "reinhard" | "cineon";

export type VideoSettings = {
  toneMapping: ToneMappingMode;
  renderScale: number;
};

export const TONE_MAPPING_OPTIONS: {
  id: ToneMappingMode;
  label: string;
  value: THREE.ToneMapping;
}[] = [
  { id: "neutral", label: "Neutral", value: THREE.NeutralToneMapping },
  { id: "aces", label: "ACES Filmic", value: THREE.ACESFilmicToneMapping },
  { id: "reinhard", label: "Reinhard", value: THREE.ReinhardToneMapping },
  { id: "cineon", label: "Cineon", value: THREE.CineonToneMapping },
];

export const DEFAULT_VIDEO_SETTINGS: VideoSettings = {
  toneMapping: "neutral",
  renderScale: 1.0,
};

const STORAGE_KEY = "block_shooter_video_settings";

export function loadVideoSettings(): VideoSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_VIDEO_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<VideoSettings>;
    const validTone = TONE_MAPPING_OPTIONS.some(
      (o) => o.id === parsed.toneMapping,
    );
    const scale =
      typeof parsed.renderScale === "number" &&
      parsed.renderScale >= 0.1 &&
      parsed.renderScale <= 1.0
        ? parsed.renderScale
        : DEFAULT_VIDEO_SETTINGS.renderScale;
    return {
      toneMapping: validTone
        ? (parsed.toneMapping as ToneMappingMode)
        : DEFAULT_VIDEO_SETTINGS.toneMapping,
      renderScale: scale,
    };
  } catch {
    return { ...DEFAULT_VIDEO_SETTINGS };
  }
}

export function saveVideoSettings(settings: VideoSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors in private browsing
  }
}

export function getThreeToneMapping(mode: ToneMappingMode): THREE.ToneMapping {
  return (
    TONE_MAPPING_OPTIONS.find((o) => o.id === mode)?.value ??
    THREE.ACESFilmicToneMapping
  );
}
