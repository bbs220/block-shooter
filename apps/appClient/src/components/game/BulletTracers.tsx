import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { combatState } from "../../utils/inputStates";

type Tracer = {
  start: THREE.Vector3;
  end: THREE.Vector3;
  life: number;
  maxLife: number;
};

type Decal = {
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
};

const MAX_TRACERS = 16;
const MAX_DECALS = 30;
const TRACER_LIFE = 0.08;
const TRACER_RANGE = 80;

const BulletTracers = () => {
  const { camera, scene } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const decalGroupRef = useRef<THREE.Group>(null);
  const tracersRef = useRef<Tracer[]>([]);
  const decalsRef = useRef<Decal[]>([]);
  const dirRef = useRef(new THREE.Vector3());
  const rightRef = useRef(new THREE.Vector3());
  const upRef = useRef(new THREE.Vector3());
  const raycasterRef = useRef(new THREE.Raycaster());
  const defaultNormal = useRef(new THREE.Vector3(0, 0, 1));

  useEffect(() => {
    const onFire = () => {
      camera.getWorldDirection(dirRef.current).normalize();
      rightRef.current.crossVectors(dirRef.current, camera.up).normalize();
      upRef.current.crossVectors(rightRef.current, dirRef.current).normalize();

      // refresh camera matrix before reading live muzzle world position
      camera.updateMatrixWorld(true);
      const muzzlePos = { x: 0, y: 0, z: 0 };
      const hasMuzzle = combatState.getMuzzleWorldPos?.(muzzlePos) ?? false;

      // start tracer at exact weapon muzzle world position when available
      const start = hasMuzzle
        ? new THREE.Vector3(muzzlePos.x, muzzlePos.y, muzzlePos.z)
        : camera.position
            .clone()
            .addScaledVector(dirRef.current, 0.75)
            .addScaledVector(rightRef.current, combatState.isAiming ? 0 : 0.16)
            .addScaledVector(upRef.current, combatState.isAiming ? -0.05 : -0.08);

      raycasterRef.current.set(camera.position, dirRef.current);
      raycasterRef.current.near = 0.5;
      raycasterRef.current.far = TRACER_RANGE;

      const hits = raycasterRef.current
        .intersectObjects(scene.children, true)
        .filter((h) => h.object instanceof THREE.Mesh && h.object.receiveShadow);

      let end = camera.position
        .clone()
        .addScaledVector(dirRef.current, TRACER_RANGE);

      if (hits.length > 0) {
        const hit = hits[0];
        end = hit.point.clone();

        const normal = hit.face?.normal
          ? hit.face.normal
              .clone()
              .transformDirection(hit.object.matrixWorld)
              .normalize()
          : dirRef.current.clone().negate();

        const quat = new THREE.Quaternion().setFromUnitVectors(
          defaultNormal.current,
          normal,
        );
        const pos = hit.point.clone().addScaledVector(normal, 0.02);

        decalsRef.current.push({ position: pos, quaternion: quat });
        if (decalsRef.current.length > MAX_DECALS) {
          decalsRef.current.shift();
        }
      }

      tracersRef.current.push({
        start,
        end,
        life: TRACER_LIFE,
        maxLife: TRACER_LIFE,
      });
      if (tracersRef.current.length > MAX_TRACERS) {
        tracersRef.current.shift();
      }
    };

    window.addEventListener("weapon-fired", onFire);
    return () => window.removeEventListener("weapon-fired", onFire);
  }, [camera, scene]);

  useFrame((_state, delta) => {
    const group = groupRef.current;
    if (group) {
      const dt = Math.min(delta, 0.05);
      const active = tracersRef.current;
      for (let i = active.length - 1; i >= 0; i--) {
        active[i].life -= dt;
        if (active[i].life <= 0) {
          active.splice(i, 1);
        }
      }

      while (group.children.length > active.length) {
        const child = group.children[group.children.length - 1] as THREE.Line;
        child.geometry.dispose();
        (child.material as THREE.Material).dispose();
        group.remove(child);
      }

      const liveMuzzle = { x: 0, y: 0, z: 0 };
      const hasLiveMuzzle = combatState.getMuzzleWorldPos?.(liveMuzzle) ?? false;

      for (let i = 0; i < active.length; i++) {
        const tracer = active[i];
        if (hasLiveMuzzle) {
          tracer.start.set(liveMuzzle.x, liveMuzzle.y, liveMuzzle.z);
        }
        const opacity = Math.max(0, tracer.life / tracer.maxLife);
        let line = group.children[i] as THREE.Line | undefined;
        if (!line) {
          const geo = new THREE.BufferGeometry().setFromPoints([
            tracer.start,
            tracer.end,
          ]);
          const mat = new THREE.LineBasicMaterial({
            color: "#fef08a",
            transparent: true,
            opacity,
          });
          line = new THREE.Line(geo, mat);
          group.add(line);
        } else {
          line.geometry.setFromPoints([tracer.start, tracer.end]);
          const mat = line.material as THREE.LineBasicMaterial;
          mat.opacity = opacity;
        }
      }
    }

    const decalGroup = decalGroupRef.current;
    if (decalGroup) {
      const decals = decalsRef.current;
      while (decalGroup.children.length > decals.length) {
        const child = decalGroup.children[
          decalGroup.children.length - 1
        ] as THREE.Mesh;
        child.geometry.dispose();
        (child.material as THREE.Material).dispose();
        decalGroup.remove(child);
      }

      for (let i = 0; i < decals.length; i++) {
        const d = decals[i];
        let mesh = decalGroup.children[i] as THREE.Mesh | undefined;
        if (!mesh) {
          const geo = new THREE.CircleGeometry(0.08, 8);
          const mat = new THREE.MeshBasicMaterial({
            color: "#0a0a0a",
            transparent: true,
            opacity: 0.85,
            depthWrite: false,
          });
          mesh = new THREE.Mesh(geo, mat);
          decalGroup.add(mesh);
        }
        mesh.position.copy(d.position);
        mesh.quaternion.copy(d.quaternion);
      }
    }
  });

  return (
    <>
      <group ref={groupRef} />
      <group ref={decalGroupRef} />
    </>
  );
};

export default BulletTracers;
