import { useEffect, useRef } from "react";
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
const FLASH_GEO = new THREE.SphereGeometry(0.14, 6, 6);

const BulletTracers = () => {
  const { camera, scene } = useThree();
  const channel = useGameStore((state) => state.channel);
  const localId = useGameStore((state) => state.localId);

  const groupRef = useRef<THREE.Group>(null);
  const flashGroupRef = useRef<THREE.Group>(null);
  const tracersRef = useRef<Tracer[]>([]);
  const flashesRef = useRef<RemoteFlash[]>([]);
  const raycasterRef = useRef(new THREE.Raycaster());
  const dirRef = useRef(new THREE.Vector3());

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
        baseOpacity: 0.9,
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
        baseOpacity: 0.45,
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
    const group = groupRef.current;
    if (group) {
      const tracers = tracersRef.current;
      for (let i = tracers.length - 1; i >= 0; i--) {
        tracers[i].life -= delta;
        if (tracers[i].life <= 0) {
          tracers.splice(i, 1);
        }
      }

      while (group.children.length > tracers.length) {
        const child = group.children[group.children.length - 1] as THREE.Line;
        child.geometry.dispose();
        (child.material as THREE.Material).dispose();
        group.remove(child);
      }

      for (let i = 0; i < tracers.length; i++) {
        const t = tracers[i];
        let line = group.children[i] as THREE.Line | undefined;
        if (!line) {
          const geo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(),
            new THREE.Vector3(),
          ]);
          const mat = new THREE.LineBasicMaterial({
            color: "#fde68a",
            transparent: true,
            opacity: t.baseOpacity,
            depthWrite: false,
          });
          line = new THREE.Line(geo, mat);
          line.frustumCulled = false;
          line.raycast = () => {};
          group.add(line);
        }

        const posAttr = line.geometry.getAttribute(
          "position",
        ) as THREE.BufferAttribute;
        posAttr.setXYZ(0, t.start.x, t.start.y, t.start.z);
        posAttr.setXYZ(1, t.end.x, t.end.y, t.end.z);
        posAttr.needsUpdate = true;

        (line.material as THREE.LineBasicMaterial).opacity =
          (t.life / t.maxLife) * t.baseOpacity;
      }
    }

    const flashGroup = flashGroupRef.current;
    if (flashGroup) {
      const flashes = flashesRef.current;
      for (let i = flashes.length - 1; i >= 0; i--) {
        flashes[i].life -= delta;
        if (flashes[i].life <= 0) {
          flashes.splice(i, 1);
        }
      }

      while (flashGroup.children.length > flashes.length) {
        const child = flashGroup.children[
          flashGroup.children.length - 1
        ] as THREE.Mesh;
        (child.material as THREE.Material).dispose();
        flashGroup.remove(child);
      }

      for (let i = 0; i < flashes.length; i++) {
        const f = flashes[i];
        let mesh = flashGroup.children[i] as THREE.Mesh | undefined;
        if (!mesh) {
          const mat = new THREE.MeshBasicMaterial({
            color: "#fde68a",
            transparent: true,
            opacity: 0.9,
            depthWrite: false,
          });
          mesh = new THREE.Mesh(FLASH_GEO, mat);
          mesh.raycast = () => {};
          flashGroup.add(mesh);
        }
        const ratio = f.life / f.maxLife;
        mesh.position.copy(f.pos);
        mesh.scale.setScalar(0.6 + ratio * 0.8);
        (mesh.material as THREE.MeshBasicMaterial).opacity = ratio * 0.9;
      }
    }
  });

  return (
    <>
      <group ref={groupRef} />
      <group ref={flashGroupRef} />
    </>
  );
};

export default BulletTracers;
