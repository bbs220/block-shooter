import { useEffect, useRef, useState, Suspense } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Clone, PerspectiveCamera, PointerLockControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import useSound from "use-sound";
import {
  GRAVITY,
  PHYSICS_CONFIG,
  PLAYER_CONFIG,
  WEAPONS,
  type WeaponId,
} from "@block-shooter/shared";
import { RotateCw } from "lucide-react";
import ArenaGeometry from "../components/game/ArenaGeometry";
import BulletTracers from "../components/game/BulletTracers";
import SkyBox from "../components/game/SkyBox";
import WeaponViewModel from "../components/game/WeaponViewModel";
import AccountGate from "../components/AccountGate";
import { CanvasErrorBoundary } from "../components/game/CanvasErrorBoundary";
import { useSession } from "../lib/authClient";
import { useAppStore } from "../stores/useAppStore";
import { useGameStore } from "../stores/useGameStore";
import { iconBank, modelsBank, soundBank } from "../utils/assetPaths";
import { combatState } from "../utils/inputStates";

const GROUND_Y = PLAYER_CONFIG.HALF_HEIGHT + PLAYER_CONFIG.RADIUS;
const EYE_Y = PLAYER_CONFIG.EYE_LEVEL_OFFSET;
const SPAWN_Z = 28;
const BAY_HALF_WIDTH = 6;
const BAY_RAIL_Z = SPAWN_Z - 1.6;

const LOADOUT: { id: WeaponId }[] = [
  { id: "assaultRifle" },
  { id: "pistol" },
];

const getWeaponIcon = (weaponKey: WeaponId) => {
  if (weaponKey === "burstRifle") return iconBank.burstRifle;
  if (weaponKey === "pistol") return iconBank.pistol;
  return iconBank.assaultRifle;
};

type RangeTargetDef = {
  id: string;
  label: string;
  baseX: number;
  baseY: number;
  baseZ: number;
  color: string;
  speed: number;
  rangeX: number;
};

const TARGET_DEFS: RangeTargetDef[] = [
  { id: "t-10", label: "10M", baseX: -6, baseY: 1.5, baseZ: SPAWN_Z - 10, color: "#ef4444", speed: 0, rangeX: 0 },
  { id: "t-25", label: "25M", baseX: 0, baseY: 1.5, baseZ: SPAWN_Z - 25, color: "#ef4444", speed: 0, rangeX: 0 },
  { id: "t-45", label: "45M", baseX: 6, baseY: 1.5, baseZ: SPAWN_Z - 45, color: "#ef4444", speed: 0, rangeX: 0 },
  { id: "t-65", label: "65M", baseX: -3, baseY: 1.5, baseZ: SPAWN_Z - 65, color: "#ef4444", speed: 0, rangeX: 0 },
  { id: "m-walk", label: "WALK", baseX: 0, baseY: 1.4, baseZ: SPAWN_Z - 18, color: "#3b82f6", speed: PHYSICS_CONFIG.WALK_SPEED, rangeX: 8 },
  { id: "m-sprint", label: "SPRINT", baseX: 0, baseY: 1.4, baseZ: SPAWN_Z - 35, color: "#3b82f6", speed: PHYSICS_CONFIG.SPRINT_SPEED, rangeX: 12 },
];

type RangeStats = {
  shots: number;
  hits: number;
  elims: number;
  damage: number;
  ammo: number;
  weaponId: WeaponId;
  isReloading: boolean;
};

type RangeSceneProps = {
  isLocked: boolean;
  setLocked: (locked: boolean) => void;
  stats: RangeStats;
  setStats: React.Dispatch<React.SetStateAction<RangeStats>>;
  resetCounter: number;
  onHit: () => void;
  onKill: () => void;
};

const RangeScene = ({
  isLocked,
  setLocked,
  stats,
  setStats,
  resetCounter,
  onHit,
  onKill,
}: RangeSceneProps) => {
  const { camera } = useThree();
  const { scene: robotScene } = useGLTF(modelsBank.robot);
  const sensitivity = useAppStore((s) => s.settings.sensitivity);
  const baseFov = useAppStore((s) => s.settings.fov);

  const keysRef = useRef({
    left: false,
    right: false,
    sprint: false,
  });
  const aimingRef = useRef(false);
  const shootingRef = useRef(false);
  const triggerReadyRef = useRef(true);
  const burstLeftRef = useRef(0);
  const lastShotRef = useRef(0);
  const velYRef = useRef(0);
  const posYRef = useRef(GROUND_Y);
  const initializedRef = useRef(false);
  const reloadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const weaponMountRef = useRef<THREE.Group>(null);
  const statsRef = useRef(stats);
  useEffect(() => {
    statsRef.current = stats;
  }, [stats]);

  const targetMeshesRef = useRef<Record<string, THREE.Mesh | null>>({});
  const targetGroupsRef = useRef<Record<string, THREE.Group | null>>({});
  const targetBarRefs = useRef<Record<string, THREE.Mesh | null>>({});
  const targetHpRef = useRef<Record<string, number>>({});
  const targetRespawnRef = useRef<Record<string, number>>({});
  const targetPhaseRef = useRef(0);
  const raycasterRef = useRef(new THREE.Raycaster());
  const shootDirRef = useRef(new THREE.Vector3());

  useEffect(() => {
    for (const t of TARGET_DEFS) {
      targetHpRef.current[t.id] = 100;
      targetRespawnRef.current[t.id] = 0;
    }
  }, [resetCounter]);

  useEffect(() => {
    if (!initializedRef.current) {
      camera.position.set(0, GROUND_Y + EYE_Y, SPAWN_Z);
      camera.rotation.set(0, 0, 0);
      initializedRef.current = true;
    }
  }, [camera]);

  useEffect(() => {
    const startReload = (weaponId: WeaponId) => {
      if (statsRef.current.isReloading) return;
      const weapon = WEAPONS[weaponId];
      if (statsRef.current.ammo >= weapon.magSize) return;
      setStats((prev) => ({ ...prev, isReloading: true }));
      if (reloadTimerRef.current) clearTimeout(reloadTimerRef.current);
      reloadTimerRef.current = setTimeout(() => {
        reloadTimerRef.current = null;
        setStats((prev) => ({
          ...prev,
          ammo: WEAPONS[prev.weaponId].magSize,
          isReloading: false,
        }));
      }, weapon.reloadTime);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (!isLocked || e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === "a") keysRef.current.left = true;
      if (k === "d") keysRef.current.right = true;
      if (k === "shift") keysRef.current.sprint = true;
      if (k === " " && posYRef.current <= GROUND_Y + 0.05) {
        velYRef.current = PHYSICS_CONFIG.JUMP_FORCE;
      }
      if (k === "r") startReload(statsRef.current.weaponId);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "a") keysRef.current.left = false;
      if (k === "d") keysRef.current.right = false;
      if (k === "shift") keysRef.current.sprint = false;
    };

    const onMouseDown = (e: MouseEvent) => {
      if (!isLocked) return;
      if (e.button === 0) shootingRef.current = true;
      if (e.button === 2) {
        aimingRef.current = true;
        combatState.isAiming = true;
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        shootingRef.current = false;
        triggerReadyRef.current = true;
      }
      if (e.button === 2) {
        aimingRef.current = false;
        combatState.isAiming = false;
      }
    };

    const onContext = (e: MouseEvent) => e.preventDefault();

    const onWheel = (e: WheelEvent) => {
      if (!isLocked || e.deltaY === 0) return;
      const next: WeaponId = e.deltaY < 0 ? "assaultRifle" : "pistol";
      if (statsRef.current.weaponId === next) return;
      if (reloadTimerRef.current) {
        clearTimeout(reloadTimerRef.current);
        reloadTimerRef.current = null;
      }
      burstLeftRef.current = 0;
      setStats((prev) => ({
        ...prev,
        weaponId: next,
        ammo: WEAPONS[next].magSize,
        isReloading: false,
      }));
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("contextmenu", onContext);
    window.addEventListener("wheel", onWheel, { passive: true });

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("contextmenu", onContext);
      window.removeEventListener("wheel", onWheel);
      combatState.isAiming = false;
      if (reloadTimerRef.current) clearTimeout(reloadTimerRef.current);
    };
  }, [isLocked, setStats]);

  const fireShot = () => {
    const s = statsRef.current;
    const weapon = WEAPONS[s.weaponId];
    window.dispatchEvent(new CustomEvent("weapon-fired"));

    camera.getWorldDirection(shootDirRef.current);
    raycasterRef.current.set(camera.position, shootDirRef.current);
    raycasterRef.current.far = weapon.range;

    const liveMeshes = TARGET_DEFS.map((t) => targetMeshesRef.current[t.id]).filter(
      (m): m is THREE.Mesh => Boolean(m && m.visible),
    );
    const hits = raycasterRef.current.intersectObjects(liveMeshes, false);

    let gotHit = false;
    let gotKill = false;
    let dmg = 0;

    if (hits.length > 0) {
      const targetId = hits[0].object.userData.targetId as string;
      const hp = (targetHpRef.current[targetId] ?? 100) - weapon.damage;
      targetHpRef.current[targetId] = Math.max(0, hp);
      gotHit = true;
      dmg = weapon.damage;
      if (hp <= 0) {
        gotKill = true;
        targetRespawnRef.current[targetId] = performance.now() + 1500;
        const mesh = targetMeshesRef.current[targetId];
        if (mesh) mesh.visible = false;
        const grp = targetGroupsRef.current[targetId];
        if (grp) grp.visible = false;
        onKill();
      } else {
        const bar = targetBarRefs.current[targetId];
        if (bar) {
          const pct = Math.max(0.01, hp / 100);
          bar.scale.x = pct;
          bar.position.x = -0.55 * (1 - pct);
        }
        onHit();
      }
    }

    const nextAmmo = Math.max(0, s.ammo - 1);
    setStats((prev) => ({
      ...prev,
      shots: prev.shots + 1,
      hits: prev.hits + (gotHit ? 1 : 0),
      elims: prev.elims + (gotKill ? 1 : 0),
      damage: prev.damage + dmg,
      ammo: nextAmmo,
    }));

    if (nextAmmo === 0 && !s.isReloading) {
      setStats((prev) => ({ ...prev, isReloading: true }));
      if (reloadTimerRef.current) clearTimeout(reloadTimerRef.current);
      reloadTimerRef.current = setTimeout(() => {
        reloadTimerRef.current = null;
        setStats((prev) => ({
          ...prev,
          ammo: WEAPONS[prev.weaponId].magSize,
          isReloading: false,
        }));
      }, weapon.reloadTime);
    }
  };

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const now = performance.now();

    // update fov smoothly
    const cam = state.camera as THREE.PerspectiveCamera;
    const targetFov = aimingRef.current ? baseFov / 1.5 : baseFov;
    cam.fov = THREE.MathUtils.lerp(cam.fov, targetFov, 1 - Math.exp(-10 * dt));
    cam.updateProjectionMatrix();

    // restrict movement to horizontal strafe inside the firing bay
    const strafe =
      (keysRef.current.right ? 1 : 0) - (keysRef.current.left ? 1 : 0);
    if (strafe !== 0) {
      const speed =
        (keysRef.current.sprint
          ? PHYSICS_CONFIG.SPRINT_SPEED
          : PHYSICS_CONFIG.WALK_SPEED) * dt;
      cam.position.x = THREE.MathUtils.clamp(
        cam.position.x + strafe * speed,
        -BAY_HALF_WIDTH,
        BAY_HALF_WIDTH,
      );
    }
    cam.position.z = SPAWN_Z;

    // vertical physics
    velYRef.current += GRAVITY.y * dt;
    posYRef.current += velYRef.current * dt;
    if (posYRef.current <= GROUND_Y) {
      posYRef.current = GROUND_Y;
      velYRef.current = 0;
    }
    cam.position.y = posYRef.current + EYE_Y;

    // keep weapon viewmodel locked to camera
    if (weaponMountRef.current) {
      weaponMountRef.current.position.copy(cam.position);
      weaponMountRef.current.quaternion.copy(cam.quaternion);
      weaponMountRef.current.updateMatrixWorld(true);
    }

    // animate and respawn targets
    targetPhaseRef.current += dt;
    for (const t of TARGET_DEFS) {
      const mesh = targetMeshesRef.current[t.id];
      const grp = targetGroupsRef.current[t.id];
      if (!mesh) continue;
      if (!mesh.visible && targetRespawnRef.current[t.id] <= now) {
        targetHpRef.current[t.id] = 100;
        mesh.visible = true;
        if (grp) grp.visible = true;
        const bar = targetBarRefs.current[t.id];
        if (bar) {
          bar.scale.x = 1;
          bar.position.x = 0;
        }
      }
      if (t.speed > 0 && t.rangeX > 0) {
        const freq = t.speed / t.rangeX;
        const nextX = t.baseX + Math.sin(targetPhaseRef.current * freq) * t.rangeX;
        mesh.position.x = nextX;
        if (grp) grp.position.x = nextX;
      }
    }

    // firing logic
    const s = statsRef.current;
    if (isLocked && !s.isReloading && s.ammo > 0) {
      const weapon = WEAPONS[s.weaponId];
      if (burstLeftRef.current > 0) {
        if (now - lastShotRef.current >= weapon.fireRate) {
          fireShot();
          lastShotRef.current = now;
          burstLeftRef.current -= 1;
        }
      } else if (shootingRef.current) {
        if (
          now - lastShotRef.current >= weapon.fireRate &&
          (weapon.mode === "auto" || triggerReadyRef.current)
        ) {
          fireShot();
          lastShotRef.current = now;
          if (weapon.mode === "burst") {
            burstLeftRef.current = Math.min(3, s.ammo) - 1;
          }
          if (weapon.mode !== "auto") {
            triggerReadyRef.current = false;
          }
        }
      }
    }
  });

  return (
    <>
      <PerspectiveCamera makeDefault fov={baseFov} />
      <SkyBox />
      <ArenaGeometry mapId="arena_01" />
      <BulletTracers />
      <ambientLight intensity={0.6} />
      <directionalLight position={[10, 20, 10]} intensity={1.2} />

      {/* firing bay counter rail */}
      <mesh position={[0, 0.55, BAY_RAIL_Z]} castShadow receiveShadow>
        <boxGeometry args={[BAY_HALF_WIDTH * 2 + 2, 1.1, 0.6]} />
        <meshStandardMaterial color="#262626" />
      </mesh>

      <group ref={weaponMountRef}>
        <WeaponViewModel
          weaponIdOverride={stats.weaponId}
          isReloadingOverride={stats.isReloading}
        />
      </group>

      {TARGET_DEFS.map((t) => (
        <group key={t.id}>
          <mesh
            ref={(el) => {
              targetMeshesRef.current[t.id] = el;
            }}
            position={[t.baseX, t.baseY, t.baseZ]}
            userData={{ targetId: t.id }}
          >
            <boxGeometry args={[1.1, 2.2, 0.7]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
          <group
            ref={(el) => {
              targetGroupsRef.current[t.id] = el;
            }}
            position={[t.baseX, t.baseY - 1.5, t.baseZ]}
          >
            <Clone object={robotScene} scale={0.55} />
            <mesh position={[0, 2.85, 0]}>
              <planeGeometry args={[1.2, 0.14]} />
              <meshBasicMaterial color="#0b0b0d" />
            </mesh>
            <mesh
              ref={(el) => {
                targetBarRefs.current[t.id] = el;
              }}
              position={[0, 2.85, 0.01]}
            >
              <planeGeometry args={[1.1, 0.09]} />
              <meshBasicMaterial color={t.color} />
            </mesh>
          </group>
        </group>
      ))}

      <PointerLockControls
        selector="#range-play-button"
        pointerSpeed={sensitivity}
        onLock={() => setLocked(true)}
        onUnlock={() => {
          setLocked(false);
          keysRef.current = {
            left: false,
            right: false,
            sprint: false,
          };
          shootingRef.current = false;
          aimingRef.current = false;
          combatState.isAiming = false;
          burstLeftRef.current = 0;
        }}
      />
    </>
  );
};

const RangePage = () => {
  const { data: session } = useSession();
  const user = session?.user;
  const isGuest = Boolean(
    user &&
      "isAnonymous" in user &&
      (user as { isAnonymous?: boolean }).isAnonymous,
  );
  const masterVolume = useAppStore((s) => s.settings.masterVolume);
  const crosshairColor = useAppStore((s) => s.settings.crosshairColor);
  const [isLocked, setLockedState] = useState(false);
  const setStoreLocked = useGameStore((s) => s.setLocked);
  const setLocked = (locked: boolean) => {
    setLockedState(locked);
    setStoreLocked(locked);
  };
  useEffect(() => {
    return () => {
      setStoreLocked(false);
    };
  }, [setStoreLocked]);
  const [isCooldown, setIsCooldown] = useState(false);
  const cooldownTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [resetCounter, setResetCounter] = useState(0);
  const [stats, setStats] = useState<RangeStats>({
    shots: 0,
    hits: 0,
    elims: 0,
    damage: 0,
    ammo: WEAPONS.assaultRifle.magSize,
    weaponId: "assaultRifle",
    isReloading: false,
  });

  const [playClick] = useSound(soundBank.click, { volume: 0.5 });
  const [playHit] = useSound(soundBank.hit, { volume: masterVolume });
  const [playKill] = useSound(soundBank.kill, {
    volume: Math.min(1, masterVolume * 1.25),
  });

  // apply chromium timeout restriction when pointer unlocks
  useEffect(() => {
    const handleLockChange = () => {
      if (!document.pointerLockElement) {
        setIsCooldown(true);
        if (cooldownTimerRef.current) {
          clearTimeout(cooldownTimerRef.current);
        }
        cooldownTimerRef.current = setTimeout(() => {
          setIsCooldown(false);
          cooldownTimerRef.current = null;
        }, 1200);
      }
    };

    document.addEventListener("pointerlockchange", handleLockChange);
    return () => {
      document.removeEventListener("pointerlockchange", handleLockChange);
      if (cooldownTimerRef.current) {
        clearTimeout(cooldownTimerRef.current);
        cooldownTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "x") {
        setResetCounter((c) => c + 1);
        setStats((prev) => ({
          ...prev,
          shots: 0,
          hits: 0,
          elims: 0,
          damage: 0,
          ammo: WEAPONS[prev.weaponId].magSize,
          isReloading: false,
        }));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const acc =
    stats.shots > 0 ? `${Math.round((stats.hits / stats.shots) * 100)}%` : "0%";
  const sortedLoadout = [
    LOADOUT.find((w) => w.id === stats.weaponId) || LOADOUT[0],
    ...LOADOUT.filter((w) => w.id !== stats.weaponId),
  ];

  if (!user || isGuest) {
    return (
      <AccountGate feature="Firing Range" withLayout>
        <div />
      </AccountGate>
    );
  }

  return (
    <main id="main-content" className="relative w-full h-dvh overflow-hidden bg-black font-mono text-white">
      <h1 className="sr-only">Block Shooter Firing Range</h1>

      <div className="absolute top-4 right-4 z-30 bg-black/60 border-2 border-white/20 p-3 text-xs flex flex-col gap-1 min-w-44 pointer-events-none tabular-nums">
        <div className="text-[10px] font-black uppercase tracking-widest text-gray-400 border-b border-white/10 pb-1 mb-1">
          Firing Range
        </div>
        <div className="flex justify-between"><span className="text-gray-400">Hits / Shots</span><span>{stats.hits} / {stats.shots}</span></div>
        <div className="flex justify-between"><span className="text-gray-400">Accuracy</span><span>{acc}</span></div>
        <div className="flex justify-between"><span className="text-gray-400">Targets Down</span><span>{stats.elims}</span></div>
        <div className="flex justify-between"><span className="text-gray-400">Damage</span><span>{stats.damage}</span></div>
        <div className="text-[10px] text-gray-500 pt-1">Press X to reset</div>
      </div>

      {/* match style weapon loadout hud */}
      <div className="absolute bottom-4 right-4 z-30 flex flex-col items-end gap-1 pointer-events-none">
        {sortedLoadout.map((wpn, index) => {
          const isActive = index === 0;
          const isReloadingActive = isActive && stats.isReloading;
          const wInfo = WEAPONS[wpn.id];

          return (
            <div
              key={wpn.id}
              className={`flex items-center justify-between px-4 bg-black/40 border-r-4 transition-all duration-300 ease-out w-64 backdrop-blur-sm ${
                isActive
                  ? "h-20 border-white opacity-100"
                  : "h-12 border-transparent opacity-60"
              }`}
            >
              <div className="flex items-center justify-between w-full h-full">
                <div className="flex flex-col items-start justify-center h-full">
                  <span
                    className={`font-mono uppercase font-black tracking-wider ${
                      isActive
                        ? "text-sm text-gray-300"
                        : "text-xs text-gray-400"
                    }`}
                  >
                    {wInfo.name}
                  </span>

                  {isActive && (
                    <div
                      className={`flex items-baseline gap-1 text-white transition-opacity duration-200 ${
                        isReloadingActive
                          ? "opacity-30 animate-pulse"
                          : "opacity-100"
                      }`}
                    >
                      <span className="text-3xl font-black tabular-nums tracking-tighter leading-none mt-1">
                        {String(stats.ammo).padStart(2, "0")}
                      </span>
                      <span className="text-sm font-bold text-gray-400 tabular-nums">
                        / {String(wInfo.magSize).padStart(2, "0")}
                      </span>
                    </div>
                  )}
                </div>

                <img
                  src={getWeaponIcon(wpn.id)}
                  alt={wInfo.name}
                  className={`object-contain transition-all duration-300 ${
                    isActive ? "h-10" : "h-6 opacity-80"
                  }`}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* range controls bar */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 font-mono text-[10px] sm:text-xs pointer-events-none bg-black/40 px-6 py-2 backdrop-blur-md border-2 border-white/10 whitespace-nowrap uppercase tracking-widest z-10">
        <div className="flex gap-3 items-center text-gray-400 font-black">
          <span><span className="text-white">A / D</span> Strafe Bay</span>
          <span className="w-1 h-1 bg-white/20" />
          <span><span className="text-white">L-Click</span> Fire</span>
          <span className="w-1 h-1 bg-white/20" />
          <span><span className="text-white">R-Click</span> Aim</span>
          <span className="w-1 h-1 bg-white/20" />
          <span><span className="text-white">R</span> Reload</span>
          <span className="w-1 h-1 bg-white/20" />
          <span><span className="text-white">Scroll</span> Weapons</span>
        </div>
      </div>

      {isLocked && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-40">
          <div
            className={`relative flex items-center justify-center transition-opacity duration-200 ${
              stats.isReloading ? "opacity-0" : "opacity-100"
            }`}
          >
            <span className="absolute w-3 h-0.5 -translate-x-2.5" style={{ backgroundColor: crosshairColor }} />
            <span className="absolute w-3 h-0.5 translate-x-2.5" style={{ backgroundColor: crosshairColor }} />
            <span className="absolute h-3 w-0.5 -translate-y-2.5" style={{ backgroundColor: crosshairColor }} />
            <span className="absolute h-3 w-0.5 translate-y-2.5" style={{ backgroundColor: crosshairColor }} />
            <span className="absolute w-1 h-1" style={{ backgroundColor: crosshairColor }} />
          </div>
          {stats.isReloading && (
            <RotateCw
              size={24}
              strokeWidth={2.5}
              className="text-white animate-spin"
              style={{ animationDuration: "1s" }}
            />
          )}
        </div>
      )}

      <div
        className={`absolute inset-0 flex items-center justify-center z-40 pointer-events-none transition-opacity duration-300 ${
          isLocked ? "opacity-0" : "opacity-100"
        }`}
      >
        <button
          id="range-play-button"
          type="button"
          onClick={(e) => {
            if (e.detail > 0) playClick();
            e.currentTarget.blur();
          }}
          disabled={isCooldown}
          className={`flex items-center justify-center gap-4 px-16 py-6 bg-black/20 border-4 border-white/20 font-mono font-black text-2xl tracking-[0.2em] uppercase backdrop-blur-sm transition-all duration-300 shadow-2xl group ${
            isLocked
              ? "pointer-events-none"
              : isCooldown
                ? "pointer-events-auto cursor-not-allowed opacity-50 text-gray-500"
                : "pointer-events-auto cursor-pointer text-gray-300 hover:bg-white hover:text-black hover:border-white"
          }`}
        >
          <span>{isCooldown ? "Cooldown" : "Enter Range"}</span>
          <span
            className={`text-3xl transition-transform duration-300 ${
              isCooldown ? "" : "group-hover:scale-125"
            }`}
          >
            🎯
          </span>
        </button>
      </div>

      <CanvasErrorBoundary>
        <Canvas shadows="variance" style={{ backgroundColor: "black" }}>
          <color attach="background" args={["black"]} />
          <Suspense fallback={null}>
            <RangeScene
              isLocked={isLocked}
              setLocked={setLocked}
              stats={stats}
              setStats={setStats}
              resetCounter={resetCounter}
              onHit={() => playHit()}
              onKill={() => playKill()}
            />
          </Suspense>
        </Canvas>
      </CanvasErrorBoundary>
    </main>
  );
};

export default RangePage;
