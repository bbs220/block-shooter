import { useEffect, useState, useRef } from "react";
import { BLUEPRINT_STATS, WEAPONS } from "@block-shooter/shared";
import { useGameStore } from "../../../stores/useGameStore";
import { useAppStore } from "../../../stores/useAppStore";
import { loadLocalLoadout } from "../../../utils/loadout";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { RotateCw } from "lucide-react";

const CrosshairUI = () => {
  const spread = useGameStore((state) => state.crosshairSpread);
  const isLocked = useGameStore((state) => state.isLocked);
  const matchState = useGameStore((state) => state.matchState);
  const crosshairColor = useAppStore((state) => state.settings.crosshairColor);

  const localId = useGameStore((state) => state.localId);
  const players = useGameStore((state) => state.players);
  const me = localId ? players[localId] : null;
  const isReloading = me?.isReloading || false;

  const saved = loadLocalLoadout();
  const activeBpId =
    me?.currentWeapon === "pistol"
      ? saved.secondaryBlueprint
      : (saved.primaryBlueprint ?? me?.blueprintId);
  const activeWeapon =
    (activeBpId && BLUEPRINT_STATS[activeBpId]) ||
    (me?.currentWeapon ? WEAPONS[me.currentWeapon] : WEAPONS.assaultRifle);
  const category = activeWeapon.category;
  const reloadDurationMs = activeWeapon.reloadTime;

  const [isHoldingTab, setIsHoldingTab] = useState(false);
  const [chargePct, setChargePct] = useState(0);

  useEffect(() => {
    const onCharge = (e: Event) => {
      const val = (e as CustomEvent<number>).detail ?? 0;
      setChargePct(Math.max(0, Math.min(1, val)));
    };
    window.addEventListener("weapon-charge", onCharge);
    return () => window.removeEventListener("weapon-charge", onCharge);
  }, []);

  const topRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  const crosshairGroupRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Tab") setIsHoldingTab(true);
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === "Tab") setIsHoldingTab(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  useGSAP(() => {
    const baseOffset = category === "SMG" ? 6 : 8;
    const currentOffset = baseOffset + spread;
    const config = {
      duration: 0.15,
      ease: "power2.out",
      overwrite: "auto" as const,
    };
    if (topRef.current) gsap.to(topRef.current, { y: -currentOffset, ...config });
    if (bottomRef.current)
      gsap.to(bottomRef.current, { y: currentOffset, ...config });
    if (leftRef.current)
      gsap.to(leftRef.current, { x: -currentOffset, ...config });
    if (rightRef.current)
      gsap.to(rightRef.current, { x: currentOffset, ...config });
  }, [spread, category]);

  useGSAP(() => {
    if (!crosshairGroupRef.current) return;
    gsap.to(crosshairGroupRef.current, {
      opacity: isReloading ? 0 : 1,
      duration: 0.2,
      ease: "power2.inOut",
    });
  }, [isReloading]);

  if (!isLocked || matchState === "ended" || isHoldingTab || me?.isDead)
    return null;

  return (
    <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-50">
      <div
        key={category}
        ref={crosshairGroupRef}
        className="absolute inset-0 flex items-center justify-center"
      >
        {category === "Shotgun" ? (
          <div
            className="w-14 h-14 rounded-full border-2 shadow-[0_0_3px_rgba(0,0,0,0.8)]"
            style={{
              borderColor: crosshairColor,
              transform: `scale(${1 + spread * 0.015})`,
            }}
          />
        ) : category === "Sniper" || category === "Railgun" ? (
          <>
            <div
              className="w-16 h-px shadow-[0_0_2px_rgba(0,0,0,0.8)]"
              style={{ backgroundColor: crosshairColor }}
            />
            <div
              className="absolute w-px h-16 shadow-[0_0_2px_rgba(0,0,0,0.8)]"
              style={{ backgroundColor: crosshairColor }}
            />
          </>
        ) : category === "Fusion Rifle" ? (
          <div
            className="w-6 h-6 border-2 rotate-45 shadow-[0_0_2px_rgba(0,0,0,0.8)]"
            style={{ borderColor: crosshairColor }}
          />
        ) : category === "Flamethrower" ? (
          <div
            className="w-10 h-6 border-x-2 border-b-2 rounded-b-full shadow-[0_0_2px_rgba(0,0,0,0.8)]"
            style={{ borderColor: crosshairColor }}
          />
        ) : category === "Pistol" ? (
          <>
            <div
              ref={leftRef}
              className="absolute w-2.5 h-0.5 shadow-[0_0_2px_rgba(0,0,0,0.8)]"
              style={{ backgroundColor: crosshairColor }}
            />
            <div
              ref={rightRef}
              className="absolute w-2.5 h-0.5 shadow-[0_0_2px_rgba(0,0,0,0.8)]"
              style={{ backgroundColor: crosshairColor }}
            />
          </>
        ) : category === "Burst Rifle" ? (
          <>
            <div
              ref={bottomRef}
              className="absolute w-0.5 h-3 shadow-[0_0_2px_rgba(0,0,0,0.8)]"
              style={{ backgroundColor: crosshairColor }}
            />
            <div
              ref={leftRef}
              className="absolute w-3 h-0.5 shadow-[0_0_2px_rgba(0,0,0,0.8)]"
              style={{ backgroundColor: crosshairColor }}
            />
            <div
              ref={rightRef}
              className="absolute w-3 h-0.5 shadow-[0_0_2px_rgba(0,0,0,0.8)]"
              style={{ backgroundColor: crosshairColor }}
            />
          </>
        ) : (
          <>
            <div
              ref={topRef}
              className="absolute w-1 h-3 rounded-sm shadow-[0_0_2px_rgba(0,0,0,0.8)]"
              style={{ backgroundColor: crosshairColor }}
            />
            <div
              ref={bottomRef}
              className="absolute w-1 h-3 rounded-sm shadow-[0_0_2px_rgba(0,0,0,0.8)]"
              style={{ backgroundColor: crosshairColor }}
            />
            <div
              ref={leftRef}
              className="absolute w-3 h-1 rounded-sm shadow-[0_0_2px_rgba(0,0,0,0.8)]"
              style={{ backgroundColor: crosshairColor }}
            />
            <div
              ref={rightRef}
              className="absolute w-3 h-1 rounded-sm shadow-[0_0_2px_rgba(0,0,0,0.8)]"
              style={{ backgroundColor: crosshairColor }}
            />
          </>
        )}
      </div>

      {/* center dot */}
      <div
        className="absolute w-1 h-1 rounded-full shadow-[0_0_2px_rgba(0,0,0,0.8)]"
        style={{ backgroundColor: crosshairColor }}
      />

      {/* charge bar for fusion rifle and railgun */}
      {(category === "Fusion Rifle" || category === "Railgun") &&
        chargePct > 0 && (
          <div className="absolute translate-y-8 w-16 h-1 bg-black/70 border border-white/30 overflow-hidden">
            <div
              className="h-full"
              style={{
                width: `${Math.round(chargePct * 100)}%`,
                backgroundColor:
                  category === "Railgun" ? "#00e5ff" : "#d4ff00",
              }}
            />
          </div>
        )}

      {/* reload spinner synced to active weapon reloadTime */}
      <div
        className={`absolute transition-opacity duration-200 ease-in-out ${
          isReloading ? "opacity-100" : "opacity-0"
        }`}
      >
        <RotateCw
          size={24}
          strokeWidth={2.5}
          className={`text-white drop-shadow-[0_0_3px_rgba(0,0,0,0.8)] ${
            isReloading ? "animate-spin" : ""
          }`}
          style={{ animationDuration: `${reloadDurationMs}ms` }}
        />
      </div>
    </div>
  );
};

export default CrosshairUI;
