import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { combatState } from "../../../utils/inputStates";
import { getActiveWeaponCategory } from "./getActiveWeaponCategory";

type Beam = {
  start: THREE.Vector3;
  end: THREE.Vector3;
  life: number;
  maxLife: number;
};

const MAX_BEAMS = 6;
const BEAM_RANGE = 100;
const BEAM_LIFETIME = 0.22;
const Z_AXIS = new THREE.Vector3(0, 0, 1);

const RailgunVFX = () => {
  const { camera } = useThree();
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const beamsRef = useRef<Beam[]>([]);
  const dirRef = useRef(new THREE.Vector3());
  const segDirRef = useRef(new THREE.Vector3());
  const posRef = useRef(new THREE.Vector3());
  const quatRef = useRef(new THREE.Quaternion());
  const scaleRef = useRef(new THREE.Vector3());
  const matRef = useRef(new THREE.Matrix4());

  const { geo, mat } = useMemo(() => {
    return {
      geo: new THREE.BoxGeometry(0.032, 0.032, 1),
      mat: new THREE.MeshBasicMaterial({
        color: "#00e5ff",
        transparent: true,
        opacity: 0.95,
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
      if (getActiveWeaponCategory() !== "Railgun") return;
      camera.getWorldDirection(dirRef.current).normalize();
      const start = new THREE.Vector3();
      if (!combatState.getMuzzleWorldPos?.(start)) {
        start.copy(camera.position).addScaledVector(dirRef.current, 0.65);
      }
      const end = start.clone().addScaledVector(dirRef.current, BEAM_RANGE);
      beamsRef.current.push({
        start,
        end,
        life: BEAM_LIFETIME,
        maxLife: BEAM_LIFETIME,
      });
      if (beamsRef.current.length > MAX_BEAMS) beamsRef.current.shift();
    };

    window.addEventListener("weapon-fired", onFire);
    return () => window.removeEventListener("weapon-fired", onFire);
  }, [camera]);

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const beams = beamsRef.current;
    for (let i = beams.length - 1; i >= 0; i--) {
      beams[i].life -= delta;
      if (beams[i].life <= 0) beams.splice(i, 1);
    }

    mesh.count = beams.length;
    for (let i = 0; i < beams.length; i++) {
      const b = beams[i];
      combatState.getMuzzleWorldPos?.(b.start);
      camera.getWorldDirection(dirRef.current).normalize();
      b.end.copy(b.start).addScaledVector(dirRef.current, BEAM_RANGE);

      segDirRef.current.subVectors(b.end, b.start);
      const length = Math.max(0.05, segDirRef.current.length());
      segDirRef.current.divideScalar(length);

      const ratio = Math.max(0, b.life / b.maxLife);
      posRef.current
        .copy(b.start)
        .addScaledVector(segDirRef.current, length * 0.5);
      quatRef.current.setFromUnitVectors(Z_AXIS, segDirRef.current);
      scaleRef.current.set(ratio, ratio, length);
      matRef.current.compose(posRef.current, quatRef.current, scaleRef.current);
      mesh.setMatrixAt(i, matRef.current);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={meshRef} args={[geo, mat, MAX_BEAMS]} />;
};

export default RailgunVFX;
