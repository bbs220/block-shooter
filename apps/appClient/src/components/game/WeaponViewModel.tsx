import { useEffect, useRef } from "react";
import { Clone, useGLTF } from "@react-three/drei";
import { Group, MathUtils, Mesh, Object3D, Vector3 } from "three";
import { useFrame } from "@react-three/fiber";
import { useGameStore } from "../../stores/useGameStore";
import { useAppStore } from "../../stores/useAppStore";
import { modelsBank, weaponModelsBank } from "../../utils/assetPaths";
import {
  COSMETICS_CATALOG,
  WEAPON_BLUEPRINTS,
  type WeaponId,
} from "@block-shooter/shared";
import { loadLocalLoadout } from "../../utils/loadout";
import {
  playProceduralReloadSound,
  playProceduralWeaponSound,
} from "../../utils/proceduralAudio";
import { combatState } from "../../utils/inputStates";
import {
  useEquipAnimation,
  useIdleSway,
  useMouseSway,
  useRecoil,
  useMagazineReload,
  useStrafeSway,
} from "../../hooks/useWeaponAnimations";
import MuzzleFlash from "./MuzzleFlash";

// define weapon transform properties
type WeaponTransform = {
  posX: number;
  posY: number;
  posZ: number;
  adsX: number;
  adsY: number;
  adsZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  scale: number;
};

// map weapon identifiers to transform data
const WEAPON_TRANSFORMS: Record<WeaponId, WeaponTransform> = {
  assaultRifle: {
    posX: 0.2903,
    posY: -0.1304,
    posZ: -0.5467,
    adsX: 0.0003,
    adsY: -0.1604,
    adsZ: -0.4267,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
    scale: 0.16,
  },
  pistol: {
    posX: 0.2898,
    posY: -0.1069,
    posZ: -0.5154,
    adsX: -0.0002,
    adsY: -0.1369,
    adsZ: -0.3954,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
    scale: 0.16,
  },
  burstRifle: {
    posX: 0.2897,
    posY: -0.1076,
    posZ: -0.5123,
    adsX: -0.0003,
    adsY: -0.1376,
    adsZ: -0.3923,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
    scale: 0.16,
  },
};

// map weapon categories to tuned viewmodel transform data
const CATEGORY_TRANSFORMS: Record<string, WeaponTransform> = {
  "Assault Rifle": WEAPON_TRANSFORMS.assaultRifle,
  "Burst Rifle": WEAPON_TRANSFORMS.burstRifle,
  Pistol: WEAPON_TRANSFORMS.pistol,
  SMG: { ...WEAPON_TRANSFORMS.assaultRifle, posZ: -0.49, adsZ: -0.38, scale: 0.15 },
  Shotgun: { ...WEAPON_TRANSFORMS.assaultRifle, posY: -0.14, posZ: -0.56, scale: 0.17 },
  Sniper: { ...WEAPON_TRANSFORMS.burstRifle, posZ: -0.58, adsZ: -0.46, scale: 0.165 },
  "Fusion Rifle": { ...WEAPON_TRANSFORMS.burstRifle, posY: -0.12, posZ: -0.54, scale: 0.165 },
  Railgun: { ...WEAPON_TRANSFORMS.burstRifle, posY: -0.12, posZ: -0.6, scale: 0.17 },
  Flamethrower: { ...WEAPON_TRANSFORMS.assaultRifle, posY: -0.15, posZ: -0.55, scale: 0.17 },
};

// map weapon identifiers to muzzle flash coordinates
const MUZZLE_FLASH_POS: Record<WeaponId, [number, number, number]> = {
  assaultRifle: [-0.0014, 0.3375, -1.367],
  burstRifle: [-0.0028, 0.1038, -1.5371],
  pistol: [0, 0.2902, -0.6094],
};

// map weapon categories to muzzle flash anchor coordinates
const CATEGORY_MUZZLE_POS: Record<string, [number, number, number]> = {
  "Assault Rifle": MUZZLE_FLASH_POS.assaultRifle,
  "Burst Rifle": MUZZLE_FLASH_POS.burstRifle,
  Pistol: MUZZLE_FLASH_POS.pistol,
  SMG: [0, 0.3, -1.05],
  Shotgun: [0, 0.32, -1.35],
  Sniper: [0, 0.2, -1.85],
  "Fusion Rifle": [0, 0.22, -1.45],
  Railgun: [0, 0.22, -1.9],
  Flamethrower: [0, 0.28, -1.55],
};

type WeaponViewModelProps = {
  weaponIdOverride?: WeaponId;
  isReloadingOverride?: boolean;
};

export default function WeaponViewModel({
  weaponIdOverride,
  isReloadingOverride,
}: WeaponViewModelProps = {}) {
  // reference to the main group holding the weapon
  const groupRef = useRef<Group>(null);
  // reference to the cloned scene
  const cloneRef = useRef<Group>(null);
  // reference to the exact muzzle barrel anchor
  const muzzleAnchorRef = useRef<Group>(null);
  const muzzleWorldVec = useRef(new Vector3());

  // fetch local player state from game store
  const localId = useGameStore((state) => state.localId);
  const players = useGameStore((state) => state.players);
  const me = localId ? players[localId] : null;
  // determine current weapon and reload status
  const currentWeapon =
    weaponIdOverride || (me?.currentWeapon as WeaponId) || "assaultRifle";
  const isReloading = isReloadingOverride ?? (me?.isReloading || false);

  // load the specific weapon or blueprint model matching the active slot
  const savedLoadout = loadLocalLoadout();
  const slotBlueprintId =
    currentWeapon === "pistol"
      ? savedLoadout.secondaryBlueprint
      : savedLoadout.primaryBlueprint ?? me?.blueprintId;
  const activeBlueprint = slotBlueprintId
    ? WEAPON_BLUEPRINTS.find((bp) => bp.id === slotBlueprintId)
    : undefined;
  const activeTransform =
    (activeBlueprint && CATEGORY_TRANSFORMS[activeBlueprint.category]) ||
    WEAPON_TRANSFORMS[currentWeapon] ||
    WEAPON_TRANSFORMS.assaultRifle;
  const activeMuzzlePos =
    (activeBlueprint && CATEGORY_MUZZLE_POS[activeBlueprint.category]) ||
    MUZZLE_FLASH_POS[currentWeapon] ||
    MUZZLE_FLASH_POS.assaultRifle;
  const modelUrl =
    (activeBlueprint && weaponModelsBank[activeBlueprint.modelKey]) ||
    modelsBank[currentWeapon] ||
    modelsBank.assaultRifle;
  const { scene } = useGLTF(modelUrl);

  // references for animating the weapon magazine
  const magNodeRef = useRef<Object3D | null>(null);
  const originalMagPos = useRef(new Vector3());

  // initialize local player volume settings
  const masterVolume = useAppStore((state) => state.settings.masterVolume);
  const sfxVolume = useAppStore((state) => state.settings.sfxVolume);
  const gunVolume = masterVolume * sfxVolume;

  // expose live muzzle world position reader for zero lag tracers
  useEffect(() => {
    const reader = (out: { x: number; y: number; z: number }) => {
      if (!muzzleAnchorRef.current) return false;
      muzzleAnchorRef.current.updateWorldMatrix(true, false);
      muzzleAnchorRef.current.getWorldPosition(muzzleWorldVec.current);
      out.x = muzzleWorldVec.current.x;
      out.y = muzzleWorldVec.current.y;
      out.z = muzzleWorldVec.current.z;
      return true;
    };
    combatState.getMuzzleWorldPos = reader;
    return () => {
      if (combatState.getMuzzleWorldPos === reader) {
        combatState.getMuzzleWorldPos = null;
      }
    };
  }, []);

  // trigger procedural shoot sound on global fire event
  useEffect(() => {
    const onShoot = () => {
      const cat = activeBlueprint?.category ?? "Assault Rifle";
      playProceduralWeaponSound(cat, gunVolume);
    };

    window.addEventListener("weapon-fired", onShoot);
    return () => window.removeEventListener("weapon-fired", onShoot);
  }, [activeBlueprint?.category, gunVolume]);

  // trigger procedural reload sound when reloading state updates
  useEffect(() => {
    if (isReloading) {
      playProceduralReloadSound(gunVolume);
    }
  }, [isReloading, gunVolume]);

  // find and store the magazine mesh for reload animations
  useEffect(() => {
    let found: Object3D | null = null;

    if (cloneRef.current) {
      cloneRef.current.traverse((child) => {
        if (child.name.toLowerCase().includes("mag")) {
          found = child;
        }
      });
    }

    magNodeRef.current = found;

    if (found) {
      originalMagPos.current.copy((found as Object3D).position);
    }
  }, [currentWeapon, scene]);

  // read transforms directly from static config based on current weapon
  const { posX, posY, posZ, adsX, adsY, adsZ, rotX, rotY, rotZ, scale } =
    activeTransform;

  // initialize animation hooks
  const getEquipOffset = useEquipAnimation(currentWeapon);
  const getStrafeRoll = useStrafeSway(combatState.isAiming);
  const getMouseSway = useMouseSway(combatState.isAiming);
  const getIdleSway = useIdleSway(combatState.isAiming);
  const getRecoil = useRecoil();
  const getMagDrop = useMagazineReload(isReloading);

  // run procedural animations every frame
  useFrame((_state, delta) => {
    if (!groupRef.current) return;

    // determine target position based on aim state
    const targetX = combatState.isAiming ? adsX : posX;
    const targetY = combatState.isAiming ? adsY : posY;
    const targetZ = combatState.isAiming ? adsZ : posZ;

    // fetch current animation offsets
    const equipOffset = getEquipOffset();
    const strafeRoll = getStrafeRoll();
    const mouseSway = getMouseSway();
    const idleSway = getIdleSway(delta);
    const recoil = getRecoil();
    const magOffset = getMagDrop(delta);

    // apply animation to the clone magazine
    if (magNodeRef.current) {
      magNodeRef.current.position.y = originalMagPos.current.y + magOffset;
    }

    // apply final blended positions and rotations with delta damping
    const posAlpha = 1 - Math.exp(-10 * delta);
    groupRef.current.position.set(
      MathUtils.lerp(
        groupRef.current.position.x,
        targetX + mouseSway * 0.5 + idleSway.x,
        posAlpha,
      ),
      MathUtils.lerp(
        groupRef.current.position.y,
        targetY + equipOffset + idleSway.y + recoil.y,
        posAlpha,
      ),
      MathUtils.lerp(groupRef.current.position.z, targetZ + recoil.z, posAlpha),
    );

    groupRef.current.rotation.set(
      rotX - recoil.rotX,
      rotY - mouseSway,
      rotZ + strafeRoll + mouseSway * 0.5,
    );
  });

  // keep viewmodel meshes in a high render order and apply equipped skin tint
  useEffect(() => {
    if (!cloneRef.current) return;
    const saved = loadLocalLoadout();
    const skin = COSMETICS_CATALOG.find(
      (c) => c.id === saved.weaponSkin && c.category === "weapon_skin",
    );
    const tint =
      skin && skin.id !== "skin_matte" ? skin.colorHex : undefined;

    cloneRef.current.traverse((child) => {
      if (child instanceof Mesh) {
        child.renderOrder = 100;
        if (tint && child.material && "color" in child.material) {
          const cloned = child.material.clone();
          cloned.color.set(tint);
          child.material = cloned;
        }
      }
    });
  }, [currentWeapon, scene]);

  return (
    <group ref={groupRef} scale={[scale, scale, scale]}>
      {/* clear depth buffer right before drawing the viewmodel to prevent wall clipping */}
      <mesh
        renderOrder={99}
        frustumCulled={false}
        onBeforeRender={(renderer) => {
          renderer.clearDepth();
        }}
      >
        <planeGeometry args={[0, 0]} />
        <meshBasicMaterial depthWrite={false} depthTest={false} colorWrite={false} />
      </mesh>
      {/* render the cloned weapon model */}
      <Clone ref={cloneRef} object={scene} />
      {/* position the muzzle flash dynamically based on equipped weapon */}
      <group ref={muzzleAnchorRef} position={activeMuzzlePos} />
      {activeBlueprint?.category !== "Flamethrower" &&
        activeBlueprint?.category !== "Railgun" &&
        activeBlueprint?.category !== "Fusion Rifle" && (
          <MuzzleFlash position={activeMuzzlePos} />
        )}
    </group>
  );
}

Object.values(modelsBank).forEach((path) => useGLTF.preload(path));
