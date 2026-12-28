import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  Crosshair,
  Gamepad2,
  Monitor,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Volume2,
} from "lucide-react";
import {
  DEFAULT_KEYBINDS,
  DEFAULT_PLAYER_SETTINGS,
  SETTINGS_LIMITS,
  type KeybindAction,
  type Keybinds,
  type PlayerSettings,
} from "@block-shooter/shared";
import {
  formatKeyLabel,
  loadKeybinds,
  saveKeybinds,
} from "../utils/keybinds";
import {
  DEFAULT_VIDEO_SETTINGS,
  TONE_MAPPING_OPTIONS,
  loadVideoSettings,
  saveVideoSettings,
  type VideoSettings,
} from "../utils/videoSettings";
import AppShell from "../layout/AppShell";
import { useAppStore } from "../stores/useAppStore";
import { useSession } from "../lib/authClient";

const apiBase = import.meta.env.PROD ? "" : "http://localhost:9208";

const CROSSHAIR_PRESETS = [
  "#ffffff",
  "#d4ff00",
  "#22c55e",
  "#06b6d4",
  "#facc15",
  "#ef4444",
];

type SettingsCategory = "controls" | "video" | "audio" | "hud";

const CATEGORIES: {
  id: SettingsCategory;
  label: string;
  desc: string;
  icon: ReactNode;
}[] = [
  {
    id: "controls",
    label: "Controls",
    desc: "Identity & aiming",
    icon: <Gamepad2 className="w-4 h-4 shrink-0" />,
  },
  {
    id: "video",
    label: "Video",
    desc: "Field of view",
    icon: <Monitor className="w-4 h-4 shrink-0" />,
  },
  {
    id: "audio",
    label: "Audio",
    desc: "Master, SFX & music",
    icon: <Volume2 className="w-4 h-4 shrink-0" />,
  },
  {
    id: "hud",
    label: "HUD",
    desc: "Crosshair & hints",
    icon: <Crosshair className="w-4 h-4 shrink-0" />,
  },
];

const KEYBIND_ROWS: { action: KeybindAction; label: string }[] = [
  { action: "forward", label: "Move Forward" },
  { action: "backward", label: "Move Backward" },
  { action: "left", label: "Move Left" },
  { action: "right", label: "Move Right" },
  { action: "sprint", label: "Sprint" },
  { action: "jump", label: "Jump" },
  { action: "reload", label: "Reload" },
];

type RangeSliderProps = {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  displayValue: string;
  onChange: (value: number) => void;
};

const RangeSlider = ({
  id,
  label,
  value,
  min,
  max,
  step,
  displayValue,
  onChange,
}: RangeSliderProps) => {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-4">
        <label
          htmlFor={id}
          className="text-xs font-black uppercase tracking-widest text-gray-300"
        >
          {label}
        </label>
        <span className="min-w-16 text-right px-2 py-0.5 bg-black/70 border border-white/20 text-xs font-black tabular-nums text-marathon-accent">
          {displayValue}
        </span>
      </div>
      <div className="relative h-5 flex items-center">
        <div className="w-full h-2 bg-white/10 border border-white/20 overflow-hidden">
          <div
            className="h-full bg-marathon-accent transition-[width] duration-75"
            style={{ width: `${pct}%` }}
          />
        </div>
        <div
          aria-hidden="true"
          className="absolute w-3.5 h-5 bg-white border-2 border-black pointer-events-none -translate-x-1/2"
          style={{ left: `${pct}%` }}
        />
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
      </div>
    </div>
  );
};

const SettingsPage = () => {
  const { settings, setSettings, setActivePage } = useAppStore();
  const { data: session, refetch } = useSession();

  const [category, setCategory] = useState<SettingsCategory>("controls");
  const [keybinds, setKeybinds] = useState<Keybinds>(() => loadKeybinds());
  const [video, setVideo] = useState<VideoSettings>(() => loadVideoSettings());
  const [showChat, setShowChat] = useState<boolean>(() => {
    try {
      return localStorage.getItem("block_shooter_show_chat") !== "false";
    } catch {
      return true;
    }
  });
  const [rebinding, setRebinding] = useState<KeybindAction | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!rebinding) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      if (e.key === "Escape") {
        setRebinding(null);
        return;
      }
      const nextKey = e.key.toLowerCase();
      setKeybinds((prev) => {
        const updated = { ...prev, [rebinding]: nextKey };
        saveKeybinds(updated);
        return updated;
      });
      setRebinding(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [rebinding]);

  // animate settings controls cleanly when switching category tabs
  useGSAP(
    () => {
      if (!panelRef.current) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          panelRef.current!.children,
          { opacity: 0, x: 10 },
          {
            opacity: 1,
            x: 0,
            duration: 0.2,
            stagger: 0.035,
            ease: "power3.out",
            clearProps: "transform",
          },
        );
      });
      return () => mm.revert();
    },
    { scope: panelRef, dependencies: [category] },
  );
  const [callsign, setCallsign] = useState(session?.user?.name || "");
  const [draft, setDraft] = useState<PlayerSettings>(settings);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setActivePage("settings");
  }, [setActivePage]);

  useEffect(() => {
    const id = requestAnimationFrame(() => setDraft(settings));
    return () => cancelAnimationFrame(id);
  }, [settings]);

  useEffect(() => {
    if (!session?.user?.name) return;
    const nextName = session.user.name;
    const id = requestAnimationFrame(() => setCallsign(nextName));
    return () => cancelAnimationFrame(id);
  }, [session?.user?.name]);

  const user = session?.user;
  const activeMeta =
    CATEGORIES.find((c) => c.id === category) || CATEGORIES[0];

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setStatus("");
    setError("");
    setSaving(true);

    setSettings(draft);

    if (!user) {
      setStatus("Saved locally on this device");
      setSaving(false);
      return;
    }

    try {
      const res = await fetch(`${apiBase}/api/settings`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          callsign: callsign.trim() || undefined,
          settings: draft,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error || "Failed to save settings");
        return;
      }

      const data = await res.json();
      setSettings(data.settings);
      if (data.callsign !== user.name) {
        await refetch();
      }
      setStatus("Saved to your account");
    } catch {
      setError("Network error while saving settings");
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    setDraft({ ...DEFAULT_PLAYER_SETTINGS });
    setKeybinds({ ...DEFAULT_KEYBINDS });
    saveKeybinds({ ...DEFAULT_KEYBINDS });
    setVideo({ ...DEFAULT_VIDEO_SETTINGS });
    saveVideoSettings({ ...DEFAULT_VIDEO_SETTINGS });
    setShowChat(true);
    try {
      localStorage.setItem("block_shooter_show_chat", "true");
    } catch {
      // ignore storage errors
    }
    setRebinding(null);
    setStatus("");
    setError("");
  };

  return (
    <AppShell>
      <div className="max-w-4xl flex flex-col gap-6 font-mono">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-white/15 pb-4">
          <div>
            <h1 className="flex items-center gap-3 text-2xl sm:text-3xl font-black uppercase tracking-widest">
              <SlidersHorizontal className="w-6 h-6 text-marathon-accent" />
              Settings
            </h1>
            <p className="text-xs text-gray-400 mt-1">
              {user
                ? "Synced to your account across devices."
                : "Stored locally on this browser. Sign in to sync across devices."}
            </p>
          </div>
          <span className="text-[10px] font-black uppercase tracking-widest text-marathon-accent border border-marathon-accent/40 px-2.5 py-1">
            {activeMeta.label}
          </span>
        </div>

        <form
          onSubmit={handleSave}
          className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-4"
        >
          <nav
            aria-label="Settings categories"
            className="flex md:flex-col gap-2 overflow-x-auto md:overflow-visible"
          >
            {CATEGORIES.map((cat) => {
              const isActive = cat.id === category;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`shrink-0 text-left px-4 py-3 border-2 transition-colors cursor-pointer ${
                    isActive
                      ? "bg-marathon-accent text-black border-marathon-accent"
                      : "bg-black/50 text-gray-200 border-white/15 hover:border-white/50 hover:bg-white/5"
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest">
                    {cat.icon}
                    {cat.label}
                  </div>
                  <div
                    className={`text-[10px] uppercase tracking-wider mt-0.5 ${
                      isActive ? "text-black/75" : "text-gray-400"
                    }`}
                  >
                    {cat.desc}
                  </div>
                </button>
              );
            })}
          </nav>

          <div className="bg-black/50 border-4 border-white/15 p-6 flex flex-col justify-between gap-8 min-h-80">
            <div ref={panelRef} className="flex flex-col gap-6">
              {category === "controls" && (
                <>
                  {user && (
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="settings-callsign"
                        className="text-xs font-black uppercase tracking-widest text-gray-300"
                      >
                        Callsign
                      </label>
                      <input
                        id="settings-callsign"
                        type="text"
                        minLength={SETTINGS_LIMITS.CALLSIGN_MIN}
                        maxLength={SETTINGS_LIMITS.CALLSIGN_MAX}
                        value={callsign}
                        onChange={(e) => setCallsign(e.target.value)}
                        className="px-3 py-2.5 bg-black/70 border-2 border-white/20 text-white text-sm focus:border-marathon-accent focus:outline-none"
                      />
                    </div>
                  )}
                  <RangeSlider
                    id="settings-sensitivity"
                    label="Mouse Sensitivity"
                    value={draft.sensitivity}
                    min={SETTINGS_LIMITS.SENSITIVITY_MIN}
                    max={SETTINGS_LIMITS.SENSITIVITY_MAX}
                    step={0.05}
                    displayValue={`${draft.sensitivity.toFixed(2)}x`}
                    onChange={(sensitivity) =>
                      setDraft((prev) => ({ ...prev, sensitivity }))
                    }
                  />
                  <div className="flex flex-col gap-2 pt-4 border-t border-white/10">
                    <span className="text-xs font-black uppercase tracking-widest text-gray-300">
                      Keybindings
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {KEYBIND_ROWS.map((row) => {
                        const isActive = rebinding === row.action;
                        return (
                          <button
                            key={row.action}
                            type="button"
                            onClick={() =>
                              setRebinding(isActive ? null : row.action)
                            }
                            className={`flex items-center justify-between px-3 py-2 border-2 text-xs font-black uppercase tracking-widest transition-colors cursor-pointer ${
                              isActive
                                ? "bg-marathon-accent text-black border-marathon-accent"
                                : "bg-black/60 text-gray-200 border-white/15 hover:border-white/50"
                            }`}
                          >
                            <span>{row.label}</span>
                            <span
                              className={`px-2 py-0.5 text-[10px] tabular-nums border ${
                                isActive
                                  ? "bg-black text-marathon-accent border-black"
                                  : "bg-black/80 text-marathon-accent border-white/20"
                              }`}
                            >
                              {isActive
                                ? "Press key..."
                                : formatKeyLabel(keybinds[row.action])}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {category === "video" && (
                <>
                  <RangeSlider
                    id="settings-fov"
                    label="Field of View"
                    value={draft.fov}
                    min={SETTINGS_LIMITS.FOV_MIN}
                    max={SETTINGS_LIMITS.FOV_MAX}
                    step={1}
                    displayValue={`${draft.fov}\u00b0`}
                    onChange={(fov) => setDraft((prev) => ({ ...prev, fov }))}
                  />
                  <RangeSlider
                    id="settings-render-scale"
                    label="Render Scale"
                    value={video.renderScale}
                    min={0.1}
                    max={1.0}
                    step={0.05}
                    displayValue={`${Math.round(video.renderScale * 100)}%`}
                    onChange={(renderScale) => {
                      const next = { ...video, renderScale };
                      setVideo(next);
                      saveVideoSettings(next);
                    }}
                  />
                  <div className="flex flex-col gap-2">
                    <span className="text-xs font-black uppercase tracking-widest text-gray-300">
                      Tone Mapping
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {TONE_MAPPING_OPTIONS.map((opt) => {
                        const isActive = video.toneMapping === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              const next = { ...video, toneMapping: opt.id };
                              setVideo(next);
                              saveVideoSettings(next);
                            }}
                            className={`px-3 py-2 border-2 text-xs font-black uppercase tracking-widest transition-colors cursor-pointer ${
                              isActive
                                ? "bg-marathon-accent text-black border-marathon-accent"
                                : "bg-black/60 text-gray-200 border-white/15 hover:border-white/50"
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {category === "audio" && (
                <>
                  <RangeSlider
                    id="settings-volume"
                    label="Master Volume"
                    value={draft.masterVolume}
                    min={SETTINGS_LIMITS.VOLUME_MIN}
                    max={SETTINGS_LIMITS.VOLUME_MAX}
                    step={0.05}
                    displayValue={
                      draft.masterVolume === 0
                        ? "MUTED"
                        : `${Math.round(draft.masterVolume * 100)}%`
                    }
                    onChange={(masterVolume) =>
                      setDraft((prev) => ({ ...prev, masterVolume }))
                    }
                  />
                  <RangeSlider
                    id="settings-sfx-volume"
                    label="SFX Volume"
                    value={draft.sfxVolume}
                    min={SETTINGS_LIMITS.VOLUME_MIN}
                    max={SETTINGS_LIMITS.VOLUME_MAX}
                    step={0.05}
                    displayValue={
                      draft.sfxVolume === 0
                        ? "MUTED"
                        : `${Math.round(draft.sfxVolume * 100)}%`
                    }
                    onChange={(sfxVolume) =>
                      setDraft((prev) => ({ ...prev, sfxVolume }))
                    }
                  />
                  <RangeSlider
                    id="settings-music-volume"
                    label="Music Volume"
                    value={draft.musicVolume}
                    min={SETTINGS_LIMITS.VOLUME_MIN}
                    max={SETTINGS_LIMITS.VOLUME_MAX}
                    step={0.05}
                    displayValue={
                      draft.musicVolume === 0
                        ? "MUTED"
                        : `${Math.round(draft.musicVolume * 100)}%`
                    }
                    onChange={(musicVolume) =>
                      setDraft((prev) => ({ ...prev, musicVolume }))
                    }
                  />
                </>
              )}

              {category === "hud" && (
                <>
                  <div className="flex flex-col gap-3">
                    <span className="text-xs font-black uppercase tracking-widest text-gray-300">
                      Crosshair Color
                    </span>
                    <div className="flex flex-wrap items-center gap-2.5">
                      {CROSSHAIR_PRESETS.map((color) => (
                        <button
                          key={color}
                          type="button"
                          aria-label={`Set crosshair color ${color}`}
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              crosshairColor: color,
                            }))
                          }
                          className={`w-8 h-8 border-2 cursor-pointer transition-transform ${
                            draft.crosshairColor.toLowerCase() === color
                              ? "border-marathon-accent scale-110"
                              : "border-white/25 hover:border-white"
                          }`}
                          style={{ backgroundColor: color }}
                        />
                      ))}
                      <input
                        type="color"
                        aria-label="Custom crosshair color"
                        value={draft.crosshairColor}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            crosshairColor: e.target.value,
                          }))
                        }
                        className="w-9 h-8 bg-black border-2 border-white/25 cursor-pointer"
                      />
                    </div>
                  </div>

                  <label
                    htmlFor="settings-show-controls"
                    className="flex items-center justify-between gap-4 px-4 py-3 bg-black/60 border-2 border-white/15 cursor-pointer hover:border-white/40 transition-colors"
                  >
                    <span className="text-xs font-black uppercase tracking-widest text-gray-200">
                      Show controls hint in match
                    </span>
                    <input
                      id="settings-show-controls"
                      type="checkbox"
                      checked={draft.showControls}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          showControls: e.target.checked,
                        }))
                      }
                      className="sr-only"
                    />
                    <span
                      aria-hidden="true"
                      className={`px-2.5 py-1 text-[10px] font-black uppercase tracking-widest border ${
                        draft.showControls
                          ? "bg-marathon-accent text-black border-marathon-accent"
                          : "bg-black text-gray-400 border-white/20"
                      }`}
                    >
                      {draft.showControls ? "On" : "Off"}
                    </span>
                  </label>

                  <label
                    htmlFor="settings-show-chat"
                    className="flex items-center justify-between gap-4 px-4 py-3 bg-black/60 border-2 border-white/15 cursor-pointer hover:border-white/40 transition-colors"
                  >
                    <span className="text-xs font-black uppercase tracking-widest text-gray-200">
                      Show chat in match
                    </span>
                    <input
                      id="settings-show-chat"
                      type="checkbox"
                      checked={showChat}
                      onChange={(e) => {
                        const next = e.target.checked;
                        setShowChat(next);
                        try {
                          localStorage.setItem(
                            "block_shooter_show_chat",
                            String(next),
                          );
                        } catch {
                          // ignore storage errors
                        }
                      }}
                      className="sr-only"
                    />
                    <span
                      aria-hidden="true"
                      className={`px-2.5 py-1 text-[10px] font-black uppercase tracking-widest border ${
                        showChat
                          ? "bg-marathon-accent text-black border-marathon-accent"
                          : "bg-black text-gray-400 border-white/20"
                      }`}
                    >
                      {showChat ? "On" : "Off"}
                    </span>
                  </label>
                </>
              )}
            </div>

            <div className="flex flex-col gap-3 pt-4 border-t-2 border-white/10">
              <div className="min-h-4 text-xs font-bold">
                {error ? (
                  <span role="alert" className="text-red-400">
                    {error}
                  </span>
                ) : status ? (
                  <span className="text-emerald-400">{status}</span>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-6 py-2.5 bg-white text-black font-black uppercase tracking-widest text-xs hover:bg-gray-200 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? "Saving..." : "Save Settings"}
                </button>
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="inline-flex items-center gap-2 px-4 py-2.5 border-2 border-white/20 text-gray-300 hover:text-white hover:border-white font-black uppercase tracking-widest text-xs transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Defaults
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </AppShell>
  );
};

export default SettingsPage;
