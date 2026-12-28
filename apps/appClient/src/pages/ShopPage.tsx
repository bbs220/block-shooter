import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Lock } from "lucide-react";
import {
  COSMETICS_CATALOG,
  MAX_PLAYER_LEVEL,
  WEAPON_BLUEPRINTS,
  calculateLevelProgress,
  calculateTotalXp,
  type CosmeticRarity,
} from "@block-shooter/shared";
import AppShell from "../layout/AppShell";
import AccountGate from "../components/AccountGate";
import WeaponIcon from "../components/game/ui/WeaponIcon";

const apiBase = import.meta.env.PROD ? "" : "http://localhost:9208";

const rarityClass: Record<CosmeticRarity, string> = {
  common: "border-white/20 text-gray-300",
  rare: "border-blue-500/60 text-blue-300",
  epic: "border-yellow-500/60 text-yellow-300",
};

type WeaponSortMode = "alpha" | "status" | "rarity";

const RARITY_ORDER: Record<CosmeticRarity, number> = {
  common: 0,
  rare: 1,
  epic: 2,
};

const ShopPage = () => {
  const [playerLevel, setPlayerLevel] = useState(1);
  const [sortMode, setSortMode] = useState<WeaponSortMode>("rarity");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const handleSortClick = (mode: WeaponSortMode) => {
    if (sortMode === mode) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortMode(mode);
      setSortDir("asc");
    }
  };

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

  const sortedBlueprints = useMemo(() => {
    const dir = sortDir === "asc" ? 1 : -1;
    const list = [...WEAPON_BLUEPRINTS];
    if (sortMode === "status") {
      return list.sort((a, b) => {
        const aUnlocked = playerLevel >= a.unlockLevel ? 0 : 1;
        const bUnlocked = playerLevel >= b.unlockLevel ? 0 : 1;
        if (aUnlocked !== bUnlocked) return (aUnlocked - bUnlocked) * dir;
        return (a.unlockLevel - b.unlockLevel) * dir;
      });
    }
    if (sortMode === "rarity") {
      return list.sort((a, b) => {
        const diff = RARITY_ORDER[a.rarity] - RARITY_ORDER[b.rarity];
        if (diff !== 0) return diff * dir;
        return a.name.localeCompare(b.name) * dir;
      });
    }
    return list.sort((a, b) => a.name.localeCompare(b.name) * dir);
  }, [playerLevel, sortMode, sortDir]);

  return (
    <AppShell>
      <AccountGate feature="Shop">
        <div className="flex flex-col gap-8 font-mono">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-widest">
              Armory & Shop
            </h1>
            <p className="text-xs text-gray-400 mt-1">
              Unlock weapons, variant blueprints, and cosmetics up to Level{" "}
              {MAX_PLAYER_LEVEL}.
            </p>
          </div>

          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-black uppercase tracking-widest text-marathon-accent">
                Weapon Unlocks (Lvl 1-{MAX_PLAYER_LEVEL})
              </h2>
              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: "rarity", label: "Rarity" },
                    { id: "status", label: "Unlocked" },
                    { id: "alpha", label: "A-Z" },
                  ] as const
                ).map((opt) => {
                  const isActive = sortMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSortClick(opt.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest border-2 transition-colors cursor-pointer ${
                        isActive
                          ? "bg-marathon-accent text-black border-marathon-accent"
                          : "bg-black/60 text-gray-300 border-white/15 hover:border-white/50"
                      }`}
                    >
                      {opt.label}
                      {isActive &&
                        (sortDir === "asc" ? (
                          <ArrowUp className="w-3 h-3" />
                        ) : (
                          <ArrowDown className="w-3 h-3" />
                        ))}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {sortedBlueprints.map((bp) => {
                const unlocked = playerLevel >= bp.unlockLevel;
                return (
                  <div
                    key={bp.id}
                    className="bg-marathon-surface border-4 border-white/15 p-4 flex flex-col gap-2"
                  >
                    <WeaponIcon
                      category={bp.category}
                      className="w-20 h-9"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-black uppercase tracking-widest text-white">
                        {bp.name}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-black uppercase tracking-widest border ${rarityClass[bp.rarity]}`}
                      >
                        {bp.rarity}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] uppercase tracking-widest text-gray-400">
                      <span>{bp.category}</span>
                      <span
                        className={`flex items-center gap-1 tabular-nums ${
                          unlocked ? "text-marathon-accent font-black" : ""
                        }`}
                      >
                        {unlocked ? (
                          "Unlocked"
                        ) : (
                          <>
                            <Lock className="w-3 h-3" />
                            Lvl {bp.unlockLevel}
                          </>
                        )}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-xs font-black uppercase tracking-widest text-gray-300">
              Cosmetics
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {COSMETICS_CATALOG.map((item) => {
                const unlocked = playerLevel >= item.unlockLevel;
                return (
                  <div
                    key={item.id}
                    className="bg-marathon-surface border-4 border-white/15 p-4 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-black uppercase tracking-widest text-white">
                        {item.name}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-black uppercase tracking-widest border ${rarityClass[item.rarity]}`}
                      >
                        {item.rarity}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] uppercase tracking-widest text-gray-400">
                      <span>{item.category.replace("_", " ")}</span>
                      <span
                        className={`flex items-center gap-1 tabular-nums ${
                          unlocked ? "text-marathon-accent font-black" : ""
                        }`}
                      >
                        {unlocked ? (
                          "Unlocked"
                        ) : (
                          <>
                            <Lock className="w-3 h-3" />
                            Lvl {item.unlockLevel}
                          </>
                        )}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </AccountGate>
    </AppShell>
  );
};

export default ShopPage;
