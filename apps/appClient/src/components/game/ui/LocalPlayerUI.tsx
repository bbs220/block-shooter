import { useEffect, useRef, useState } from "react";
import { useGameStore } from "../../../stores/useGameStore";
import { WEAPON_BLUEPRINTS, WEAPONS } from "@block-shooter/shared";
import { loadLocalLoadout } from "../../../utils/loadout";
import WeaponIcon from "./WeaponIcon";

const LocalPlayerUI = () => {
  const players = useGameStore((state) => state.players);
  const localId = useGameStore((state) => state.localId);

  const me = localId ? players[localId] : null;
  const isDead = me?.isDead ?? false;
  const currentHealth = me ? Math.max(0, me.health) : 100;
  const prevHealthRef = useRef<number>(currentHealth);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [damageFlash, setDamageFlash] = useState(false);
  const [healFlash, setHealFlash] = useState(false);

  useEffect(() => {
    const prev = prevHealthRef.current;
    prevHealthRef.current = currentHealth;

    if (flashTimerRef.current) {
      clearTimeout(flashTimerRef.current);
      flashTimerRef.current = null;
    }

    if (isDead || currentHealth >= 100) {
      const reset = setTimeout(() => {
        setDamageFlash(false);
        setHealFlash(false);
      }, 0);
      return () => clearTimeout(reset);
    }

    if (currentHealth < prev - 0.5) {
      const start = setTimeout(() => {
        setDamageFlash(true);
        setHealFlash(false);
      }, 0);
      flashTimerRef.current = setTimeout(() => setDamageFlash(false), 320);
      return () => clearTimeout(start);
    }

    if (currentHealth > prev + 0.1) {
      const start = setTimeout(() => {
        setHealFlash(true);
        setDamageFlash(false);
      }, 0);
      flashTimerRef.current = setTimeout(() => setHealFlash(false), 450);
      return () => clearTimeout(start);
    }
  }, [currentHealth, isDead]);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, []);

  if (!me) return null;

  const displayHealth = currentHealth;
  const maxHealth = 100;
  const healthSegments = 10;
  const isLowHealth = displayHealth <= 30;
  const showRed = !me.isDead && (damageFlash || isLowHealth);
  const showGreen = !me.isDead && !damageFlash && healFlash;

  const saved = loadLocalLoadout();
  const activeLoadout = [{ id: saved.primary }, { id: saved.secondary }];
  const activeSlot = activeLoadout.find((w) => w.id === me.currentWeapon);
  const sortedLoadout = activeSlot
    ? [activeSlot, ...activeLoadout.filter((w) => w.id !== activeSlot.id)]
    : activeLoadout;

  return (
    <div className="absolute inset-0 pointer-events-none p-4 flex flex-col justify-end z-10">
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none transition-opacity duration-200 z-20"
        style={{
          opacity: showRed ? 1 : 0,
          boxShadow: damageFlash
            ? "inset 0 0 120px rgba(239, 68, 68, 0.58)"
            : "inset 0 0 90px rgba(239, 68, 68, 0.35)",
        }}
      />
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none transition-opacity duration-300 z-20"
        style={{
          opacity: showGreen ? 1 : 0,
          boxShadow: "inset 0 0 100px rgba(34, 197, 94, 0.38)",
        }}
      />
      {me.isDead && (
        <div className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-black/70 backdrop-blur-sm font-mono pointer-events-none">
          <div className="border-4 border-red-500/70 bg-black/80 px-10 py-6 text-center flex flex-col gap-2">
            <span className="text-3xl font-black uppercase tracking-[0.25em] text-red-500">
              Eliminated
            </span>
            <span className="text-xs font-bold uppercase tracking-widest text-gray-300">
              Respawning...
            </span>
          </div>
        </div>
      )}
      <div className="flex justify-between items-end w-full">
        <div className="flex flex-col gap-2">
          <div className="flex gap-1 border-4 border-white/20">
            {Array.from({ length: healthSegments }).map((_, i) => {
              const isActive = i * (maxHealth / healthSegments) < displayHealth;

              return (
                <div
                  key={i}
                  className={`h-5 w-6 border-b-4 border-black/40 transition-colors duration-200 ${
                    !isActive
                      ? "bg-white/10"
                      : isLowHealth
                        ? "bg-red-500"
                        : showGreen
                          ? "bg-emerald-400"
                          : "bg-white"
                  }`}
                />
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <span
              className="w-3 h-3 rounded-full border-[1.5px] border-black"
              style={{ backgroundColor: me.color }}
            />
            <span className="text-xl font-black text-white tracking-wide [text-shadow:-1px_-1px_0_#000,1px_-1px_0_#000,-1px_1px_0_#000,1px_1px_0_#000]">
              {me.name}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end gap-1">
          {sortedLoadout.map((wpn, index) => {
            const isActive = index === 0;
            const isReloadingActiveWeapon = isActive && me.isReloading;

            return (
              <div
                key={index}
                className={`flex items-center justify-between px-4 bg-black/40 border-r-4 transition-all duration-300 ease-out w-64 backdrop-blur-sm ${
                  isActive
                    ? "h-20 border-white opacity-100"
                    : "h-12 border-transparent opacity-60"
                }`}
              >
                <div
                  key={wpn.id}
                  className="flex items-center justify-between w-full h-full"
                >
                  <div className="flex flex-col items-start justify-center h-full">
                    <span
                      className={`font-mono uppercase font-black tracking-wider ${
                        isActive
                          ? "text-sm text-gray-300"
                          : "text-xs text-gray-400"
                      }`}
                    >
                      {WEAPON_BLUEPRINTS.find(
                        (b) =>
                          b.id ===
                          (wpn.id === saved.primary
                            ? saved.primaryBlueprint
                            : saved.secondaryBlueprint),
                      )?.name ?? WEAPONS[wpn.id as keyof typeof WEAPONS].name}
                    </span>

                    {isActive && (
                      <div
                        className={`flex items-baseline gap-1 text-white transition-opacity duration-200 ${
                          isReloadingActiveWeapon
                            ? "opacity-30 animate-pulse"
                            : "opacity-100"
                        }`}
                      >
                        <span className="text-3xl font-black tabular-nums tracking-tighter leading-none mt-1">
                          {String(me.ammo ?? 0).padStart(2, "0")}
                        </span>
                        <span className="text-sm font-bold text-gray-400 tabular-nums">
                          /{" "}
                          {String(
                            WEAPONS[wpn.id as keyof typeof WEAPONS].magSize,
                          ).padStart(2, "0")}
                        </span>
                      </div>
                    )}
                  </div>

                  <WeaponIcon
                    category={
                      wpn.id === saved.primary
                        ? WEAPON_BLUEPRINTS.find(
                            (b) => b.id === saved.primaryBlueprint,
                          )?.category
                        : undefined
                    }
                    weaponId={wpn.id}
                    className={`transition-all duration-300 ${
                      isActive ? "w-20 h-10" : "w-14 h-7 opacity-80"
                    }`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default LocalPlayerUI;
