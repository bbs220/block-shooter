import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { combatState } from "../../../utils/inputStates";
import { getActiveWeaponCategory } from "./getActiveWeaponCategory";

type Pellet = {
  start: THREE.Vector3;
  offset: THREE.Vector3;
  life: number;
  maxLife: number;
};

const MAX_PELLETS = 24;
const PELLET_RANGE = 26;
const PELLET_LIFETIME = 0.09;
const Z_AXIS = new THREE.Vector3(0, 0, 1);

const ShotgunVFX = () => {
  const { camera } = useThree();
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const pelletsRef = useRef<Pellet[]>([]);
  const dirRef = useRef(new THREE.Vector3());
  const endRef = useRef(new THREE.Vector3());
  const segDirRef = useRef(new THREE.Vector3());
  const posRef = useRef(new THREE.Vector3());
  const quatRef = useRef(new THREE.Quaternion());
  const scaleRef = useRef(new THREE.Vector3());
  const matRef = useRef(new THREE.Matrix4());

  const { geo, mat } = useMemo(() => {
    return {
      geo: new THREE.BoxGeometry(0.018, 0.018, 1),
      mat: new THREE.MeshBasicMaterial({
        color: "#fed7aa",
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    };
  }, []);

  useEffect(() => {
    if (meshRef.current) {
      meshRef.current.raycast = () => {};
      meshRef.current.frustumCulled = false;
      meshRef.current.count = 0;
    }
    return () => {
      geo.dispose();
      mat.dispose();
    };
  }, [geo, mat]);

  useEffect(() => {
    const onFire = () => {
      if (getActiveWeaponCategory() !== "Shotgun") return;
      camera.getWorldDirection(dirRef.current).normalize();
      const start = new THREE.Vector3();
      if (!combatState.getMuzzleWorldPos?.(start)) {
        start.copy(camera.position).addScaledVector(dirRef.current, 0.65);
      }

      for (let i = 0; i < 6; i++) {
        const offset = new THREE.Vector3(
          (Math.random() - 0.5) * 2.2,
          (Math.random() - 0.5) * 2.2,
          (Math.random() - 0.5) * 2.2,
        );
        pelletsRef.current.push({
          start: start.clone(),
          offset,
          life: PELLET_LIFETIME,
          maxLife: PELLET_LIFETIME,
        });
        if (pelletsRef.current.length > MAX_PELLETS) pelletsRef.current.shift();
      }
    };

    window.addEventListener("weapon-fired", onFire);
    return () => window.removeEventListener("weapon-fired", onFire);
  }, [camera]);

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const pellets = pelletsRef.current;
    for (let i = pellets.length - 1; i >= 0; i--) {
      pellets[i].life -= delta;
      if (pellets[i].life <= 0) pellets.splice(i, 1);
    }

    mesh.count = pellets.length;
    for (let i = 0; i < pellets.length; i++) {
      const p = pellets[i];
      combatState.getMuzzleWorldPos?.(p.start);
      camera.getWorldDirection(dirRef.current).normalize();
      endRef.current
        .copy(p.start)
        .addScaledVector(dirRef.current, PELLET_RANGE)
        .add(p.offset);

      segDirRef.current.subVectors(endRef.current, p.start);
      const length = Math.max(0.05, segDirRef.current.length());
      segDirRef.current.divideScalar(length);

      const ratio = Math.max(0, p.life / p.maxLife);
      posRef.current
        .copy(p.start)
        .addScaledVector(segDirRef.current, length * 0.5);
      quatRef.current.setFromUnitVectors(Z_AXIS, segDirRef.current);
      scaleRef.current.set(ratio, ratio, length);
      matRef.current.compose(posRef.current, quatRef.current, scaleRef.current);
      mesh.setMatrixAt(i, matRef.current);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={meshRef} args={[geo, mat, MAX_PELLETS]} />;
};

export default ShotgunVFX;
