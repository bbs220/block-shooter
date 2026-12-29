import { useEffect, useState } from "react";
import {
  COSMETICS_CATALOG,
  DEFAULT_LOADOUT,
  UNLOCKABLE_WEAPONS,
  WEAPON_BLUEPRINTS,
  calculateLevelProgress,
  calculateTotalXp,
  type PlayerLoadout,
} from "@block-shooter/shared";
import AppShell from "../layout/AppShell";
import AccountGate from "../components/AccountGate";
import WeaponIcon from "../components/game/ui/WeaponIcon";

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
        if (cancelled || !data?.summary) return;
        const xp = calculateTotalXp(data.summary);
        setPlayerLevel(calculateLevelProgress(xp).level);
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
    fetch(`${apiBase}/api/loadout`, {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(loadout),
    }).catch(() => {
      // keep localStorage fallback on network error or guest session
    });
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
                {
                  label: "Slot 01 // Primary",
                  id: loadout.primary,
                  blueprintId: loadout.primaryBlueprint ?? "bp_ar_00",
                },
                {
                  label: "Slot 02 // Secondary",
                  id: loadout.secondary,
                  blueprintId: loadout.secondaryBlueprint ?? "bp_pistol_00",
                },
              ].map((slot) => {
                const bp = WEAPON_BLUEPRINTS.find(
                  (b) => b.id === slot.blueprintId,
                );
                const fallback = UNLOCKABLE_WEAPONS.find(
                  (w) => w.id === slot.id,
                );
                const displayName = bp?.name ?? fallback?.name ?? slot.id;
                const displayCategory =
                  bp?.category ?? fallback?.category ?? "Weapon";
                return (
                  <div
                    key={slot.label}
                    className="p-4 border-2 border-marathon-accent/60 bg-white/10 flex items-center justify-between gap-3"
                  >
                    <div className="flex flex-col gap-1">
                      <span className="text-[10px] font-black uppercase tracking-widest text-marathon-accent">
                        {slot.label}
                      </span>
                      <span className="text-base font-black uppercase tracking-widest text-white">
                        {displayName}
                      </span>
                      <span className="text-[10px] uppercase tracking-widest text-gray-400">
                        {displayCategory}
                      </span>
                    </div>
                    <WeaponIcon
                      category={displayCategory}
                      weaponId={slot.id}
                      className="w-20 h-9 shrink-0"
                    />
                  </div>
                );
              })}
            </div>

            <div className="pt-4 border-t border-white/10 flex flex-col gap-3">
              <h3 className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                Unlocked Primary Weapons (Click To Swap Slot 01)
              </h3>
              <div className="flex overflow-x-auto gap-3 pb-2">
                {WEAPON_BLUEPRINTS.filter(
                  (bp) =>
                    bp.category !== "Pistol" && playerLevel >= bp.unlockLevel,
                ).map((bp) => {
                  const weaponId =
                    bp.id === "bp_burst_00" || bp.category === "Burst Rifle"
                      ? "burstRifle"
                      : "assaultRifle";
                  const equipped =
                    (loadout.primaryBlueprint ?? "bp_ar_00") === bp.id;
                  return (
                    <button
                      key={bp.id}
                      type="button"
                      onClick={() =>
                        setLoadout((prev) => ({
                          ...prev,
                          primary: weaponId,
                          primaryBlueprint: bp.id,
                        }))
                      }
                      className={`shrink-0 w-44 p-3.5 border-2 text-left flex flex-col gap-1.5 transition-colors cursor-pointer ${
                        equipped
                          ? "border-marathon-accent bg-white/15"
                          : "border-white/20 bg-black/40 hover:border-marathon-accent/70"
                      }`}
                    >
                      <WeaponIcon
                        category={bp.category}
                        className="w-16 h-7"
                      />
                      <span className="text-sm font-black uppercase tracking-widest text-white">
                        {bp.name}
                      </span>
                      <span className="text-[10px] uppercase tracking-widest text-gray-400">
                        {bp.category}
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-widest text-marathon-accent">
                        {equipped ? "Equipped" : "Swap In"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-white/10 flex flex-col gap-3">
              <h3 className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                Unlocked Secondary Weapons (Click To Swap Slot 02)
              </h3>
              <div className="flex overflow-x-auto gap-3 pb-2">
                {WEAPON_BLUEPRINTS.filter(
                  (bp) =>
                    bp.category === "Pistol" && playerLevel >= bp.unlockLevel,
                ).map((bp) => {
                  const equipped =
                    (loadout.secondaryBlueprint ?? "bp_pistol_00") === bp.id;
                  return (
                    <button
                      key={bp.id}
                      type="button"
                      onClick={() =>
                        setLoadout((prev) => ({
                          ...prev,
                          secondary: "pistol",
                          secondaryBlueprint: bp.id,
                        }))
                      }
                      className={`shrink-0 w-44 p-3.5 border-2 text-left flex flex-col gap-1.5 transition-colors cursor-pointer ${
                        equipped
                          ? "border-marathon-accent bg-white/15"
                          : "border-white/20 bg-black/40 hover:border-marathon-accent/70"
                      }`}
                    >
                      <WeaponIcon category={bp.category} className="w-16 h-7" />
                      <span className="text-sm font-black uppercase tracking-widest text-white">
                        {bp.name}
                      </span>
                      <span className="text-[10px] uppercase tracking-widest text-gray-400">
                        {bp.category}
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-widest text-marathon-accent">
                        {equipped ? "Equipped" : "Swap In"}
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
