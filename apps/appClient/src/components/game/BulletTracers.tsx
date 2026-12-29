import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { BLUEPRINT_STATS, WEAPONS } from "@block-shooter/shared";
import { combatState } from "../../utils/inputStates";
import { loadLocalLoadout } from "../../utils/loadout";
import { useGameStore } from "../../stores/useGameStore";

type TracerStyle = {
  color: string;
  range: number;
  lifetime: number;
  thickness: number;
};

const CATEGORY_TRACER_STYLE: Record<string, TracerStyle> = {
  Shotgun: { color: "#fed7aa", range: 28, lifetime: 0.09, thickness: 1.6 },
  Sniper: { color: "#ffffff", range: 95, lifetime: 0.16, thickness: 1.8 },
  Railgun: { color: "#00e5ff", range: 100, lifetime: 0.18, thickness: 2.2 },
  "Fusion Rifle": { color: "#d4ff00", range: 70, lifetime: 0.14, thickness: 2.0 },
  Flamethrower: { color: "#ff6b35", range: 16, lifetime: 0.12, thickness: 3.2 },
};

const DEFAULT_TRACER_STYLE: TracerStyle = {
  color: "#fde68a",
  range: 80,
  lifetime: 0.08,
  thickness: 1.0,
};

type Tracer = {
  start: THREE.Vector3;
  end: THREE.Vector3;
  life: number;
  maxLife: number;
  baseOpacity: number;
  isLocal: boolean;
  range: number;
  thickness: number;
  color: string;
};

type RemoteFlash = {
  pos: THREE.Vector3;
  life: number;
  maxLife: number;
};

type FlameParticle = {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
};

type PlayerShotPayload = {
  shooterId: string;
  start: { x: number; y: number; z: number };
  end: { x: number; y: number; z: number };
};

const MAX_TRACERS = 24;
const MAX_FLASHES = 12;
const MAX_FLAMES = 48;
const TRACER_RANGE = 80;
const TRACER_LIFETIME = 0.08;
const FLASH_LIFETIME = 0.06;
const Z_AXIS = new THREE.Vector3(0, 0, 1);

const BulletTracers = () => {
  const { camera } = useThree();
  const channel = useGameStore((state) => state.channel);
  const localId = useGameStore((state) => state.localId);

  const tracerMeshRef = useRef<THREE.InstancedMesh>(null);
  const flashMeshRef = useRef<THREE.InstancedMesh>(null);
  const flameMeshRef = useRef<THREE.InstancedMesh>(null);
  const tracersRef = useRef<Tracer[]>([]);
  const flashesRef = useRef<RemoteFlash[]>([]);
  const flamesRef = useRef<FlameParticle[]>([]);

  const dirRef = useRef(new THREE.Vector3());
  const segDirRef = useRef(new THREE.Vector3());
  const posRef = useRef(new THREE.Vector3());
  const quatRef = useRef(new THREE.Quaternion());
  const scaleRef = useRef(new THREE.Vector3());
  const matRef = useRef(new THREE.Matrix4());
  const colorRef = useRef(new THREE.Color());

  const { tracerGeo, tracerMat, flashGeo, flashMat, flameGeo, flameMat } =
    useMemo(() => {
      const tGeo = new THREE.BoxGeometry(0.014, 0.014, 1);
      const tMat = new THREE.MeshBasicMaterial({
        color: "#ffffff",
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
      });
      const fGeo = new THREE.SphereGeometry(0.14, 6, 6);
      const fMat = new THREE.MeshBasicMaterial({
        color: "#fde68a",
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      const flGeo = new THREE.IcosahedronGeometry(0.12, 0);
      const flMat = new THREE.MeshBasicMaterial({
        color: "#ff6b35",
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      return {
        tracerGeo: tGeo,
        tracerMat: tMat,
        flashGeo: fGeo,
        flashMat: fMat,
        flameGeo: flGeo,
        flameMat: flMat,
      };
    }, []);

  useEffect(() => {
    if (tracerMeshRef.current) {
      tracerMeshRef.current.raycast = () => {};
      tracerMeshRef.current.frustumCulled = false;
      tracerMeshRef.current.count = 0;
    }
    if (flashMeshRef.current) {
      flashMeshRef.current.raycast = () => {};
      flashMeshRef.current.frustumCulled = false;
      flashMeshRef.current.count = 0;
    }
    if (flameMeshRef.current) {
      flameMeshRef.current.raycast = () => {};
      flameMeshRef.current.frustumCulled = false;
      flameMeshRef.current.count = 0;
    }
    return () => {
      tracerGeo.dispose();
      tracerMat.dispose();
      flashGeo.dispose();
      flashMat.dispose();
      flameGeo.dispose();
      flameMat.dispose();
    };
  }, [tracerGeo, tracerMat, flashGeo, flashMat, flameGeo, flameMat]);

  useEffect(() => {
    const onFire = () => {
      camera.getWorldDirection(dirRef.current).normalize();

      // read exact world muzzle anchor exposed by weapon viewmodel
      const start = new THREE.Vector3();
      const gotMuzzle = combatState.getMuzzleWorldPos?.(start) ?? false;
      if (!gotMuzzle) {
        start.copy(camera.position).addScaledVector(dirRef.current, 0.65);
      }

      // resolve class specific visual style without raycasting
      const state = useGameStore.getState();
      const me = state.localId ? state.players[state.localId] : null;
      const saved = loadLocalLoadout();
      const bpId =
        me?.currentWeapon === "pistol"
          ? saved.secondaryBlueprint
          : (saved.primaryBlueprint ?? me?.blueprintId);
      const weapon =
        (bpId && BLUEPRINT_STATS[bpId]) ||
        (me?.currentWeapon ? WEAPONS[me.currentWeapon] : WEAPONS.assaultRifle);
      const style =
        CATEGORY_TRACER_STYLE[weapon.category] || DEFAULT_TRACER_STYLE;

      // dedicated vfx components handle these categories
      if (
        weapon.category === "Flamethrower" ||
        weapon.category === "Railgun" ||
        weapon.category === "Fusion Rifle" ||
        weapon.category === "Shotgun"
      ) {
        return;
      }

      // shoot a crisp straight visual line along aim direction
      const end = start.clone().addScaledVector(dirRef.current, style.range);

      tracersRef.current.push({
        start,
        end,
        life: style.lifetime,
        maxLife: style.lifetime,
        baseOpacity: 1,
        isLocal: true,
        range: style.range,
        thickness: style.thickness,
        color: style.color,
      });
      if (tracersRef.current.length > MAX_TRACERS) {
        tracersRef.current.shift();
      }
    };

    window.addEventListener("weapon-fired", onFire);
    return () => window.removeEventListener("weapon-fired", onFire);
  }, [camera]);

  useEffect(() => {
    if (!channel) return;
    const onRemoteShot = (data: PlayerShotPayload) => {
      if (!data || data.shooterId === localId) return;
      const start = new THREE.Vector3(data.start.x, data.start.y, data.start.z);
      const end = new THREE.Vector3(data.end.x, data.end.y, data.end.z);

      tracersRef.current.push({
        start,
        end,
        life: TRACER_LIFETIME,
        maxLife: TRACER_LIFETIME,
        baseOpacity: 0.65,
        isLocal: false,
        range: TRACER_RANGE,
        thickness: 1.0,
        color: "#fde68a",
      });
      if (tracersRef.current.length > MAX_TRACERS) {
        tracersRef.current.shift();
      }

      flashesRef.current.push({
        pos: start.clone(),
        life: FLASH_LIFETIME,
        maxLife: FLASH_LIFETIME,
      });
      if (flashesRef.current.length > MAX_FLASHES) {
        flashesRef.current.shift();
      }
    };

    channel.on("player_shot", onRemoteShot);
    return () => {
      channel.off("player_shot", onRemoteShot);
    };
  }, [channel, localId]);

  useFrame((_, delta) => {
    const tMesh = tracerMeshRef.current;
    if (tMesh) {
      const tracers = tracersRef.current;
      for (let i = tracers.length - 1; i >= 0; i--) {
        tracers[i].life -= delta;
        if (tracers[i].life <= 0) {
          tracers.splice(i, 1);
        }
      }

      tMesh.count = tracers.length;
      for (let i = 0; i < tracers.length; i++) {
        const t = tracers[i];
        // keep local tracer locked straight out from the live muzzle anchor
        if (t.isLocal) {
          combatState.getMuzzleWorldPos?.(t.start);
          camera.getWorldDirection(dirRef.current).normalize();
          t.end.copy(t.start).addScaledVector(dirRef.current, t.range);
        }
        segDirRef.current.subVectors(t.end, t.start);
        const length = Math.max(0.05, segDirRef.current.length());
        segDirRef.current.divideScalar(length);

        const ratio = t.life / t.maxLife;
        const thickness = ratio * t.baseOpacity * t.thickness;

        posRef.current
          .copy(t.start)
          .addScaledVector(segDirRef.current, length * 0.5);
        quatRef.current.setFromUnitVectors(Z_AXIS, segDirRef.current);
        scaleRef.current.set(thickness, thickness, length);
        matRef.current.compose(posRef.current, quatRef.current, scaleRef.current);
        tMesh.setMatrixAt(i, matRef.current);
        colorRef.current.set(t.color);
        tMesh.setColorAt(i, colorRef.current);
      }
      tMesh.instanceMatrix.needsUpdate = true;
      if (tMesh.instanceColor) tMesh.instanceColor.needsUpdate = true;
    }

    const fMesh = flashMeshRef.current;
    if (fMesh) {
      const flashes = flashesRef.current;
      for (let i = flashes.length - 1; i >= 0; i--) {
        flashes[i].life -= delta;
        if (flashes[i].life <= 0) {
          flashes.splice(i, 1);
        }
      }

      fMesh.count = flashes.length;
      quatRef.current.identity();
      for (let i = 0; i < flashes.length; i++) {
        const f = flashes[i];
        const ratio = f.life / f.maxLife;
        const s = 0.5 + ratio * 0.8;
        scaleRef.current.set(s, s, s);
        matRef.current.compose(f.pos, quatRef.current, scaleRef.current);
        fMesh.setMatrixAt(i, matRef.current);
      }
      fMesh.instanceMatrix.needsUpdate = true;
    }

    const flMesh = flameMeshRef.current;
    if (flMesh) {
      const flames = flamesRef.current;
      for (let i = flames.length - 1; i >= 0; i--) {
        flames[i].life -= delta;
        if (flames[i].life <= 0) {
          flames.splice(i, 1);
          continue;
        }
        flames[i].pos.addScaledVector(flames[i].vel, delta);
      }

      flMesh.count = flames.length;
      quatRef.current.identity();
      for (let i = 0; i < flames.length; i++) {
        const fl = flames[i];
        const ratio = Math.max(0, fl.life / fl.maxLife);
        const s = 0.6 + (1 - ratio) * 2.2;
        scaleRef.current.set(s, s, s);
        matRef.current.compose(fl.pos, quatRef.current, scaleRef.current);
        flMesh.setMatrixAt(i, matRef.current);
      }
      flMesh.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <>
      <instancedMesh
        ref={tracerMeshRef}
        args={[tracerGeo, tracerMat, MAX_TRACERS]}
      />
      <instancedMesh
        ref={flashMeshRef}
        args={[flashGeo, flashMat, MAX_FLASHES]}
      />
      <instancedMesh
        ref={flameMeshRef}
        args={[flameGeo, flameMat, MAX_FLAMES]}
      />
    </>
  );
};

export default BulletTracers;
