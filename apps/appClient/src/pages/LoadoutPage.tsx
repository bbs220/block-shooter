import { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import {
  COSMETICS_CATALOG,
  DEFAULT_LOADOUT,
  UNLOCKABLE_WEAPONS,
  type PlayerLoadout,
} from "@block-shooter/shared";
import AppShell from "../layout/AppShell";
import AccountGate from "../components/AccountGate";

const apiBase = import.meta.env.PROD ? "" : "http://localhost:9208";
const STORAGE_KEY = "block_shooter_loadout";

function loadLocalLoadout(): PlayerLoadout {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_LOADOUT;
    return { ...DEFAULT_LOADOUT, ...(JSON.parse(raw) as Partial<PlayerLoadout>) };
  } catch {
    return DEFAULT_LOADOUT;
  }
}

const LoadoutPage = () => {
  const [loadout, setLoadout] = useState<PlayerLoadout>(loadLocalLoadout);
  const [playerLevel, setPlayerLevel] = useState(1);

  useEffect(() => {
    let cancelled = false;
    fetch(`${apiBase}/api/career`, { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const lvl =
          typeof data.level === "number"
            ? data.level
            : typeof data.progression?.level === "number"
              ? data.progression.level
              : 1;
        setPlayerLevel(lvl);
      })
      .catch(() => {
        // keep default level fallback
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(loadout));
    } catch {
      // ignore storage quota errors
    }
  }, [loadout]);

  const skins = COSMETICS_CATALOG.filter((c) => c.category === "weapon_skin");
  const visors = COSMETICS_CATALOG.filter((c) => c.category === "visor");
  const cards = COSMETICS_CATALOG.filter((c) => c.category === "calling_card");

  return (
    <AppShell>
      <AccountGate feature="Loadout">
        <div className="flex flex-col gap-6 font-mono">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-widest">
              Loadout
            </h1>
            <p className="text-xs text-gray-400 mt-1">
              Equip your weapons and unlocked cosmetics. Saved locally for now.
            </p>
          </div>

          <section className="bg-black/40 border-4 border-white/15 p-5 flex flex-col gap-5">
            <h2 className="text-xs font-black uppercase tracking-widest text-gray-300">
              Active Loadout (2 Slots)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { label: "Slot 01 // Primary", id: loadout.primary },
                { label: "Slot 02 // Secondary", id: loadout.secondary },
              ].map((slot) => {
                const weapon = UNLOCKABLE_WEAPONS.find((w) => w.id === slot.id);
                return (
                  <div
                    key={slot.label}
                    className="p-4 border-2 border-marathon-accent/60 bg-white/10 flex flex-col gap-1"
                  >
                    <span className="text-[10px] font-black uppercase tracking-widest text-marathon-accent">
                      {slot.label}
                    </span>
                    <span className="text-base font-black uppercase tracking-widest text-white">
                      {weapon?.name ?? slot.id}
                    </span>
                    <span className="text-[10px] uppercase tracking-widest text-gray-400">
                      {weapon?.category ?? "Weapon"}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="pt-4 border-t border-white/10 flex flex-col gap-3">
              <h3 className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                Swap Primary Weapon
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {UNLOCKABLE_WEAPONS.filter((w) => w.id !== "pistol").map((w) => {
                  const unlocked = playerLevel >= w.unlockLevel;
                  const equipped = loadout.primary === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() =>
                        setLoadout((prev) => ({ ...prev, primary: w.id }))
                      }
                      className={`p-3.5 border-2 text-left flex flex-col gap-1.5 transition-colors ${
                        equipped
                          ? "border-marathon-accent bg-white/15"
                          : unlocked
                            ? "border-white/20 bg-black/40 hover:border-white/60 cursor-pointer"
                            : "border-white/10 bg-black/30 opacity-50 cursor-not-allowed"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-black uppercase tracking-widest">
                          {w.name}
                        </span>
                        {!unlocked && (
                          <Lock className="w-3.5 h-3.5 text-gray-400" />
                        )}
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-widest text-gray-300">
                        {equipped
                          ? "Equipped in Slot 01"
                          : unlocked
                            ? "Equip to Slot 01"
                            : `Locked // Unlocks Lvl ${w.unlockLevel}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { title: "Weapon Skin", key: "weaponSkin" as const, items: skins },
              { title: "Visor Color", key: "visor" as const, items: visors },
              { title: "Calling Card", key: "callingCard" as const, items: cards },
            ].map((group) => (
              <div
                key={group.key}
                className="bg-black/40 border-4 border-white/15 p-5 flex flex-col gap-3"
              >
                <h2 className="text-xs font-black uppercase tracking-widest text-gray-300">
                  {group.title}
                </h2>
                <div className="flex flex-col gap-2">
                  {group.items.map((item) => {
                    const unlocked = playerLevel >= item.unlockLevel;
                    const active = loadout[group.key] === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() =>
                          setLoadout((prev) => ({
                            ...prev,
                            [group.key]: item.id,
                          }))
                        }
                        className={`flex items-center justify-between px-3 py-2 border-2 text-xs transition-colors ${
                          active
                            ? "border-white bg-white/15 text-white"
                            : unlocked
                              ? "border-white/15 bg-black/40 text-gray-300 hover:border-white/50 cursor-pointer"
                              : "border-white/10 bg-black/30 text-gray-500 opacity-50 cursor-not-allowed"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 border border-white/30"
                            style={{ backgroundColor: item.colorHex }}
                          />
                          {item.name}
                        </span>
                        {!unlocked && (
                          <span className="text-[10px] tabular-nums">
                            Lvl {item.unlockLevel}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </section>
        </div>
      </AccountGate>
    </AppShell>
  );
};

export default LoadoutPage;
