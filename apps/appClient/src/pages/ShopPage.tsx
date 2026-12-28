import { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import {
  COSMETICS_CATALOG,
  MAX_PLAYER_LEVEL,
  WEAPON_BLUEPRINTS,
  type CosmeticRarity,
} from "@block-shooter/shared";
import AppShell from "../layout/AppShell";
import AccountGate from "../components/AccountGate";

const apiBase = import.meta.env.PROD ? "" : "http://localhost:9208";

const rarityClass: Record<CosmeticRarity, string> = {
  common: "border-white/20 text-gray-300",
  rare: "border-blue-500/60 text-blue-300",
  epic: "border-yellow-500/60 text-yellow-300",
};

const ShopPage = () => {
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
            <h2 className="text-xs font-black uppercase tracking-widest text-marathon-accent">
              Weapon Unlocks (Lvl 1-{MAX_PLAYER_LEVEL})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {WEAPON_BLUEPRINTS.map((bp) => {
                const starter = playerLevel >= bp.unlockLevel;
                return (
                  <div
                    key={bp.id}
                    className="bg-marathon-surface border-4 border-white/15 p-4 flex flex-col gap-2"
                  >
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
                          starter ? "text-marathon-accent font-black" : ""
                        }`}
                      >
                        {starter ? (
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
                const starter = item.unlockLevel <= 1;
                return (
                  <div
                    key={item.id}
                    className="bg-black/40 border-4 border-white/15 p-5 flex flex-col gap-3"
                  >
                    <div
                      className="w-full h-20 border-2 border-white/15"
                      style={{ backgroundColor: item.colorHex }}
                    />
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
                          starter ? "text-marathon-accent font-black" : ""
                        }`}
                      >
                        {starter ? (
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
