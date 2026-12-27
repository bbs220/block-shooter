import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { combatState } from "../../utils/inputStates";
import { useGameStore } from "../../stores/useGameStore";

type Tracer = {
  start: THREE.Vector3;
  end: THREE.Vector3;
  life: number;
  maxLife: number;
  baseOpacity: number;
};

type RemoteFlash = {
  pos: THREE.Vector3;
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
const TRACER_RANGE = 80;
const TRACER_LIFETIME = 0.08;
const FLASH_LIFETIME = 0.06;
const Z_AXIS = new THREE.Vector3(0, 0, 1);

const BulletTracers = () => {
  const { camera, scene } = useThree();
  const channel = useGameStore((state) => state.channel);
  const localId = useGameStore((state) => state.localId);

  const tracerMeshRef = useRef<THREE.InstancedMesh>(null);
  const flashMeshRef = useRef<THREE.InstancedMesh>(null);
  const tracersRef = useRef<Tracer[]>([]);
  const flashesRef = useRef<RemoteFlash[]>([]);

  const raycasterRef = useRef(new THREE.Raycaster());
  const dirRef = useRef(new THREE.Vector3());
  const segDirRef = useRef(new THREE.Vector3());
  const posRef = useRef(new THREE.Vector3());
  const quatRef = useRef(new THREE.Quaternion());
  const scaleRef = useRef(new THREE.Vector3());
  const matRef = useRef(new THREE.Matrix4());

  const { tracerGeo, tracerMat, flashGeo, flashMat } = useMemo(() => {
    const tGeo = new THREE.BoxGeometry(0.014, 0.014, 1);
    const tMat = new THREE.MeshBasicMaterial({
      color: "#fde68a",
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    });
    const fGeo = new THREE.SphereGeometry(0.14, 6, 6);
    const fMat = new THREE.MeshBasicMaterial({
      color: "#fde68a",
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    return {
      tracerGeo: tGeo,
      tracerMat: tMat,
      flashGeo: fGeo,
      flashMat: fMat,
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
    return () => {
      tracerGeo.dispose();
      tracerMat.dispose();
      flashGeo.dispose();
      flashMat.dispose();
    };
  }, [tracerGeo, tracerMat, flashGeo, flashMat]);

  useEffect(() => {
    const onFire = () => {
      camera.getWorldDirection(dirRef.current).normalize();
      raycasterRef.current.set(camera.position, dirRef.current);
      raycasterRef.current.near = 0.5;
      raycasterRef.current.far = TRACER_RANGE;

      const hits = raycasterRef.current
        .intersectObjects(scene.children, true)
        .filter(
          (h) =>
            h.object instanceof THREE.Mesh &&
            h.object.userData?.isMapSurface === true,
        );

      const end =
        hits.length > 0
          ? hits[0].point.clone()
          : camera.position.clone().addScaledVector(dirRef.current, TRACER_RANGE);

      // read exact world muzzle anchor exposed by weapon viewmodel
      const start = new THREE.Vector3();
      const gotMuzzle = combatState.getMuzzleWorldPos?.(start) ?? false;
      if (!gotMuzzle) {
        start.copy(camera.position).addScaledVector(dirRef.current, 0.65);
      }

      tracersRef.current.push({
        start,
        end,
        life: TRACER_LIFETIME,
        maxLife: TRACER_LIFETIME,
        baseOpacity: 1,
      });
      if (tracersRef.current.length > MAX_TRACERS) {
        tracersRef.current.shift();
      }
    };

    window.addEventListener("weapon-fired", onFire);
    return () => window.removeEventListener("weapon-fired", onFire);
  }, [camera, scene]);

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
        segDirRef.current.subVectors(t.end, t.start);
        const length = Math.max(0.05, segDirRef.current.length());
        segDirRef.current.divideScalar(length);

        const ratio = t.life / t.maxLife;
        const thickness = ratio * t.baseOpacity;

        posRef.current
          .copy(t.start)
          .addScaledVector(segDirRef.current, length * 0.5);
        quatRef.current.setFromUnitVectors(Z_AXIS, segDirRef.current);
        scaleRef.current.set(thickness, thickness, length);
        matRef.current.compose(posRef.current, quatRef.current, scaleRef.current);
        tMesh.setMatrixAt(i, matRef.current);
      }
      tMesh.instanceMatrix.needsUpdate = true;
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
    </>
  );
};

export default BulletTracers;
