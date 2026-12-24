import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import {
  DEFAULT_PLAYER_SETTINGS,
  SETTINGS_LIMITS,
  type PlayerSettings,
} from "@block-shooter/shared";
import HubLayout from "../layout/HubLayout";
import { useAppStore } from "../stores/useAppStore";
import { signOut, useSession } from "../lib/authClient";

const apiBase = import.meta.env.PROD ? "" : "http://localhost:9208";

const CROSSHAIR_PRESETS = [
  "#ffffff",
  "#22c55e",
  "#06b6d4",
  "#facc15",
  "#ef4444",
];

const SettingsPage = () => {
  const { settings, setSettings, setActivePage } = useAppStore();
  const { data: session, refetch } = useSession();
  const navigate = useNavigate();

  const [callsign, setCallsign] = useState(session?.user?.name || "");
  const [draft, setDraft] = useState<PlayerSettings>(settings);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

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

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setStatus("");
    setError("");
    setSaving(true);

    // always persist locally for instant feedback and guest fallback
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
    setStatus("");
    setError("");
  };

  const handleDeleteAccount = async () => {
    setError("");
    setSaving(true);
    try {
      const res = await fetch(`${apiBase}/api/account`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) {
        setError("Failed to delete account");
        return;
      }
      await signOut();
      navigate("/");
    } catch {
      setError("Network error while deleting account");
    } finally {
      setSaving(false);
    }
  };

  return (
    <HubLayout>
      <div className="max-w-2xl flex flex-col gap-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-widest">
            Settings
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            {user
              ? "Synced to your account across devices."
              : "Stored locally on this browser. Sign in to sync across devices."}
          </p>
        </div>

        <form
          onSubmit={handleSave}
          className="bg-black/40 border-4 border-white/15 p-6 flex flex-col gap-6"
        >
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
                className="w-full max-w-xs px-3 py-2 bg-black/60 border-2 border-white/20 text-white text-base focus:border-white focus:outline-none"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="flex flex-col gap-2">
              <div className="flex justify-between text-xs font-black uppercase tracking-widest">
                <label htmlFor="settings-sens" className="text-gray-300">
                  Mouse Sensitivity
                </label>
                <span className="tabular-nums text-white">
                  {draft.sensitivity.toFixed(2)}
                </span>
              </div>
              <input
                id="settings-sens"
                type="range"
                min={SETTINGS_LIMITS.SENSITIVITY_MIN}
                max={SETTINGS_LIMITS.SENSITIVITY_MAX}
                step={0.05}
                value={draft.sensitivity}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    sensitivity: Number(e.target.value),
                  }))
                }
                className="accent-white cursor-pointer"
              />
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex justify-between text-xs font-black uppercase tracking-widest">
                <label htmlFor="settings-fov" className="text-gray-300">
                  Field of View
                </label>
                <span className="tabular-nums text-white">{draft.fov}</span>
              </div>
              <input
                id="settings-fov"
                type="range"
                min={SETTINGS_LIMITS.FOV_MIN}
                max={SETTINGS_LIMITS.FOV_MAX}
                step={1}
                value={draft.fov}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    fov: Number(e.target.value),
                  }))
                }
                className="accent-white cursor-pointer"
              />
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex justify-between text-xs font-black uppercase tracking-widest">
                <label htmlFor="settings-volume" className="text-gray-300">
                  Master Volume
                </label>
                <span className="tabular-nums text-white">
                  {Math.round(draft.masterVolume * 100)}%
                </span>
              </div>
              <input
                id="settings-volume"
                type="range"
                min={SETTINGS_LIMITS.VOLUME_MIN}
                max={SETTINGS_LIMITS.VOLUME_MAX}
                step={0.05}
                value={draft.masterVolume}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    masterVolume: Number(e.target.value),
                  }))
                }
                className="accent-white cursor-pointer"
              />
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-black uppercase tracking-widest text-gray-300">
                Crosshair Color
              </span>
              <div className="flex items-center gap-2">
                {CROSSHAIR_PRESETS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    aria-label={`Set crosshair color ${color}`}
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, crosshairColor: color }))
                    }
                    className={`w-7 h-7 border-2 cursor-pointer transition-transform ${
                      draft.crosshairColor.toLowerCase() === color
                        ? "border-white scale-110"
                        : "border-white/20"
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
                  className="w-8 h-7 bg-transparent border border-white/20 cursor-pointer"
                />
              </div>
            </div>
          </div>

          <label className="flex items-center gap-3 cursor-pointer w-fit">
            <input
              type="checkbox"
              checked={draft.showControls}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  showControls: e.target.checked,
                }))
              }
              className="w-4 h-4 accent-white cursor-pointer"
            />
            <span className="text-xs font-black uppercase tracking-widest text-gray-300">
              Show controls hint in match
            </span>
          </label>

          <div className="min-h-4 text-xs font-bold">
            {error ? (
              <span role="alert" className="text-red-400">
                {error}
              </span>
            ) : status ? (
              <span className="text-green-400">{status}</span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t-2 border-white/10">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 bg-white text-black font-black uppercase tracking-widest text-xs hover:bg-gray-200 transition-colors cursor-pointer disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Settings"}
            </button>
            <button
              type="button"
              onClick={handleResetDefaults}
              className="px-4 py-2.5 border-2 border-white/20 text-gray-300 hover:text-white hover:border-white font-black uppercase tracking-widest text-xs transition-colors cursor-pointer"
            >
              Reset Defaults
            </button>
          </div>
        </form>

        {user && (
          <section className="bg-black/40 border-4 border-red-500/30 p-6 flex flex-col gap-3">
            <h2 className="text-sm font-black uppercase tracking-widest text-red-400">
              Danger Zone
            </h2>
            <p className="text-xs text-gray-400">
              Permanently deletes your account, active sessions, and saved settings.
            </p>
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="w-fit px-4 py-2 border-2 border-red-500/50 text-red-300 hover:bg-red-500/20 text-xs font-black uppercase tracking-widest cursor-pointer transition-colors"
              >
                Delete Account
              </button>
            ) : (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleDeleteAccount}
                  className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-black uppercase tracking-widest cursor-pointer disabled:opacity-50"
                >
                  Confirm Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-4 py-2 border border-white/20 text-gray-300 hover:text-white text-xs font-black uppercase tracking-widest cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </section>
        )}
      </div>
    </HubLayout>
  );
};

export default SettingsPage;
