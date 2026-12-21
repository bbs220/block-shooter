import { useEffect, useRef, useState, Suspense } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerspectiveCamera, PointerLockControls } from "@react-three/drei";
import * as THREE from "three";
import useSound from "use-sound";
import {
  GRAVITY,
  MAPS,
  PHYSICS_CONFIG,
  PLAYER_CONFIG,
  WEAPONS,
  type WeaponId,
} from "@block-shooter/shared";
import ArenaGeometry from "../components/game/ArenaGeometry";
import SkyBox from "../components/game/SkyBox";
import { CanvasErrorBoundary } from "../components/game/CanvasErrorBoundary";
import { useAppStore } from "../stores/useAppStore";
import { soundBank } from "../utils/assetPaths";

const GROUND_Y = PLAYER_CONFIG.HALF_HEIGHT + PLAYER_CONFIG.RADIUS;
const EYE_Y = PLAYER_CONFIG.EYE_LEVEL_OFFSET;
const SPAWN_Z = 28;
const MAX_BOUND_X = MAPS.arena_01.floor.width / 2 - 1.5;
const MAX_BOUND_Z = MAPS.arena_01.floor.depth / 2 - 1.5;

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
  onShoot: (weaponId: WeaponId) => void;
  onReload: (weaponId: WeaponId) => void;
};

const RangeScene = ({
  isLocked,
  setLocked,
  stats,
  setStats,
  resetCounter,
  onHit,
  onKill,
  onShoot,
  onReload,
}: RangeSceneProps) => {
  const { camera } = useThree();
  const sensitivity = useAppStore((s) => s.settings.sensitivity);
  const baseFov = useAppStore((s) => s.settings.fov);

  const keysRef = useRef({
    forward: false,
    backward: false,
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
  const statsRef = useRef(stats);
  statsRef.current = stats;

  const targetMeshesRef = useRef<Record<string, THREE.Mesh | null>>({});
  const targetHpRef = useRef<Record<string, number>>({});
  const targetRespawnRef = useRef<Record<string, number>>({});
  const targetPhaseRef = useRef(0);
  const raycasterRef = useRef(new THREE.Raycaster());
  const frontVecRef = useRef(new THREE.Vector3());
  const sideVecRef = useRef(new THREE.Vector3());
  const moveDirRef = useRef(new THREE.Vector3());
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
      onReload(weaponId);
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
      if (k === "w") keysRef.current.forward = true;
      if (k === "s") keysRef.current.backward = true;
      if (k === "a") keysRef.current.left = true;
      if (k === "d") keysRef.current.right = true;
      if (k === "shift") keysRef.current.sprint = true;
      if (k === " " && posYRef.current <= GROUND_Y + 0.05) {
        velYRef.current = PHYSICS_CONFIG.JUMP_FORCE;
      }
      if (k === "r") startReload(statsRef.current.weaponId);
      if (k === "1" || k === "2" || k === "3") {
        const next: WeaponId =
          k === "1" ? "assaultRifle" : k === "2" ? "pistol" : "burstRifle";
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
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "w") keysRef.current.forward = false;
      if (k === "s") keysRef.current.backward = false;
      if (k === "a") keysRef.current.left = false;
      if (k === "d") keysRef.current.right = false;
      if (k === "shift") keysRef.current.sprint = false;
    };

    const onMouseDown = (e: MouseEvent) => {
      if (!isLocked) return;
      if (e.button === 0) shootingRef.current = true;
      if (e.button === 2) aimingRef.current = true;
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        shootingRef.current = false;
        triggerReadyRef.current = true;
      }
      if (e.button === 2) aimingRef.current = false;
    };

    const onContext = (e: MouseEvent) => e.preventDefault();

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("contextmenu", onContext);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("contextmenu", onContext);
      if (reloadTimerRef.current) clearTimeout(reloadTimerRef.current);
    };
  }, [isLocked, onReload, setStats]);

  const fireShot = () => {
    const s = statsRef.current;
    const weapon = WEAPONS[s.weaponId];
    onShoot(s.weaponId);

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
        onKill();
      } else {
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
      onReload(s.weaponId);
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

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.05);
    const now = performance.now();

    // update fov smoothly
    const cam = camera as THREE.PerspectiveCamera;
    const targetFov = aimingRef.current ? baseFov / 1.5 : baseFov;
    cam.fov = THREE.MathUtils.lerp(cam.fov, targetFov, 1 - Math.exp(-10 * dt));
    cam.updateProjectionMatrix();

    // movement
    const fwd =
      (keysRef.current.forward ? 1 : 0) - (keysRef.current.backward ? 1 : 0);
    const left =
      (keysRef.current.left ? 1 : 0) - (keysRef.current.right ? 1 : 0);
    if (fwd !== 0 || left !== 0) {
      const speed =
        (keysRef.current.sprint
          ? PHYSICS_CONFIG.SPRINT_SPEED
          : PHYSICS_CONFIG.WALK_SPEED) * dt;
      cam.getWorldDirection(frontVecRef.current);
      frontVecRef.current.y = 0;
      frontVecRef.current.normalize();
      sideVecRef.current.crossVectors(cam.up, frontVecRef.current).normalize();
      moveDirRef.current
        .set(0, 0, 0)
        .addScaledVector(frontVecRef.current, fwd)
        .addScaledVector(sideVecRef.current, left)
        .normalize()
        .multiplyScalar(speed);
      cam.position.x = THREE.MathUtils.clamp(
        cam.position.x + moveDirRef.current.x,
        -MAX_BOUND_X,
        MAX_BOUND_X,
      );
      cam.position.z = THREE.MathUtils.clamp(
        cam.position.z + moveDirRef.current.z,
        -MAX_BOUND_Z,
        MAX_BOUND_Z,
      );
    }

    // vertical physics
    velYRef.current += GRAVITY.y * dt;
    posYRef.current += velYRef.current * dt;
    if (posYRef.current <= GROUND_Y) {
      posYRef.current = GROUND_Y;
      velYRef.current = 0;
    }
    cam.position.y = posYRef.current + EYE_Y;

    // animate and respawn targets
    targetPhaseRef.current += dt;
    for (const t of TARGET_DEFS) {
      const mesh = targetMeshesRef.current[t.id];
      if (!mesh) continue;
      if (!mesh.visible && targetRespawnRef.current[t.id] <= now) {
        targetHpRef.current[t.id] = 100;
        mesh.visible = true;
      }
      if (t.speed > 0 && t.rangeX > 0) {
        const freq = t.speed / t.rangeX;
        mesh.position.x = t.baseX + Math.sin(targetPhaseRef.current * freq) * t.rangeX;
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
      <ArenaGeometry />
      <ambientLight intensity={0.6} />
      <directionalLight position={[10, 20, 10]} intensity={1.2} />

      {TARGET_DEFS.map((t) => (
        <mesh
          key={t.id}
          ref={(el) => {
            targetMeshesRef.current[t.id] = el;
          }}
          position={[t.baseX, t.baseY, t.baseZ]}
          userData={{ targetId: t.id }}
          castShadow
        >
          <boxGeometry args={[1.1, 2.2, 0.35]} />
          <meshStandardMaterial color={t.color} />
        </mesh>
      ))}

      <PointerLockControls
        selector="#range-play-button"
        pointerSpeed={sensitivity}
        onLock={() => setLocked(true)}
        onUnlock={() => {
          setLocked(false);
          keysRef.current = {
            forward: false,
            backward: false,
            left: false,
            right: false,
            sprint: false,
          };
          shootingRef.current = false;
          aimingRef.current = false;
          burstLeftRef.current = 0;
        }}
      />
    </>
  );
};

const RangePage = () => {
  const masterVolume = useAppStore((s) => s.settings.masterVolume);
  const crosshairColor = useAppStore((s) => s.settings.crosshairColor);
  const [isLocked, setLocked] = useState(false);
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

  const [playHit] = useSound(soundBank.hit, { volume: masterVolume });
  const [playKill] = useSound(soundBank.kill, {
    volume: Math.min(1, masterVolume * 1.25),
  });
  const [playArFire] = useSound(soundBank.assaultRifleFire, { volume: masterVolume });
  const [playPistolFire] = useSound(soundBank.pistolFire, { volume: masterVolume });
  const [playBurstFire] = useSound(soundBank.burstRifleFire, { volume: masterVolume });
  const [playArReload] = useSound(soundBank.assaultRifleReload, { volume: masterVolume });
  const [playPistolReload] = useSound(soundBank.pistolReload, { volume: masterVolume });
  const [playBurstReload] = useSound(soundBank.burstRifleReload, { volume: masterVolume });

  const handleShoot = (weaponId: WeaponId) => {
    if (weaponId === "pistol") playPistolFire();
    else if (weaponId === "burstRifle") playBurstFire();
    else playArFire();
  };

  const handleReload = (weaponId: WeaponId) => {
    if (weaponId === "pistol") playPistolReload();
    else if (weaponId === "burstRifle") playBurstReload();
    else playArReload();
  };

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
  const weapon = WEAPONS[stats.weaponId];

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

      <div className="absolute bottom-4 right-4 z-30 bg-black/60 border-r-4 border-white px-4 py-3 text-right pointer-events-none tabular-nums">
        <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">
          [1/2/3] {weapon.name}
        </div>
        <div className="text-2xl font-black">
          {stats.isReloading ? "RELOADING" : `${String(stats.ammo).padStart(2, "0")} / ${String(weapon.magSize).padStart(2, "0")}`}
        </div>
      </div>

      {isLocked && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-40">
          <div className="relative flex items-center justify-center">
            <span className="absolute w-3 h-0.5 -translate-x-2.5" style={{ backgroundColor: crosshairColor }} />
            <span className="absolute w-3 h-0.5 translate-x-2.5" style={{ backgroundColor: crosshairColor }} />
            <span className="absolute h-3 w-0.5 -translate-y-2.5" style={{ backgroundColor: crosshairColor }} />
            <span className="absolute h-3 w-0.5 translate-y-2.5" style={{ backgroundColor: crosshairColor }} />
            <span className="absolute w-1 h-1" style={{ backgroundColor: crosshairColor }} />
          </div>
        </div>
      )}

      {!isLocked && (
        <div className="absolute inset-0 z-40 flex items-center justify-center pointer-events-none">
          <button
            id="range-play-button"
            type="button"
            className="pointer-events-auto px-12 py-5 bg-white text-black hover:bg-gray-200 font-black text-xl uppercase tracking-widest cursor-pointer transition-colors"
          >
            Enter Range
          </button>
        </div>
      )}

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
              onShoot={handleShoot}
              onReload={handleReload}
            />
          </Suspense>
        </Canvas>
      </CanvasErrorBoundary>
    </main>
  );
};

export default RangePage;
