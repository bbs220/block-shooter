import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { combatState } from "../../../utils/inputStates";
import { getActiveWeaponCategory } from "./getActiveWeaponCategory";

type Pulse = {
  start: THREE.Vector3;
  end: THREE.Vector3;
  life: number;
  maxLife: number;
};

type Spark = {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
};

const MAX_PULSES = 8;
const MAX_SPARKS = 32;
const PULSE_RANGE = 70;
const PULSE_LIFETIME = 0.14;
const Z_AXIS = new THREE.Vector3(0, 0, 1);

const FusionRifleVFX = () => {
  const { camera } = useThree();
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const sparkMeshRef = useRef<THREE.InstancedMesh>(null);
  const pulsesRef = useRef<Pulse[]>([]);
  const sparksRef = useRef<Spark[]>([]);
  const dirRef = useRef(new THREE.Vector3());
  const segDirRef = useRef(new THREE.Vector3());
  const posRef = useRef(new THREE.Vector3());
  const quatRef = useRef(new THREE.Quaternion());
  const scaleRef = useRef(new THREE.Vector3());
  const matRef = useRef(new THREE.Matrix4());

  const { geo, mat, sparkGeo, sparkMat } = useMemo(() => {
    return {
      geo: new THREE.BoxGeometry(0.028, 0.028, 1),
      mat: new THREE.MeshBasicMaterial({
        color: "#d4ff00",
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      }),
      sparkGeo: new THREE.OctahedronGeometry(0.032, 0),
      sparkMat: new THREE.MeshBasicMaterial({
        color: "#f4ff8a",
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
    if (sparkMeshRef.current) {
      sparkMeshRef.current.raycast = () => {};
      sparkMeshRef.current.frustumCulled = false;
      sparkMeshRef.current.count = 0;
    }
    return () => {
      geo.dispose();
      mat.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
    };
  }, [geo, mat, sparkGeo, sparkMat]);

  useEffect(() => {
    const onFire = () => {
      if (getActiveWeaponCategory() !== "Fusion Rifle") return;
      camera.getWorldDirection(dirRef.current).normalize();
      const start = new THREE.Vector3();
      if (!combatState.getMuzzleWorldPos?.(start)) {
        start.copy(camera.position).addScaledVector(dirRef.current, 0.65);
      }
      const end = start.clone().addScaledVector(dirRef.current, PULSE_RANGE);
      pulsesRef.current.push({
        start,
        end,
        life: PULSE_LIFETIME,
        maxLife: PULSE_LIFETIME,
      });
      if (pulsesRef.current.length > MAX_PULSES) pulsesRef.current.shift();

      for (let i = 0; i < 6; i++) {
        sparksRef.current.push({
          pos: start.clone(),
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 5,
            (Math.random() - 0.5) * 5,
            (Math.random() - 0.5) * 5,
          ),
          life: 0.14 + Math.random() * 0.1,
          maxLife: 0.24,
        });
        if (sparksRef.current.length > MAX_SPARKS) sparksRef.current.shift();
      }
    };

    window.addEventListener("weapon-fired", onFire);
    return () => window.removeEventListener("weapon-fired", onFire);
  }, [camera]);

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const pulses = pulsesRef.current;
    for (let i = pulses.length - 1; i >= 0; i--) {
      pulses[i].life -= delta;
      if (pulses[i].life <= 0) pulses.splice(i, 1);
    }

    mesh.count = pulses.length;
    for (let i = 0; i < pulses.length; i++) {
      const p = pulses[i];
      combatState.getMuzzleWorldPos?.(p.start);
      camera.getWorldDirection(dirRef.current).normalize();
      p.end.copy(p.start).addScaledVector(dirRef.current, PULSE_RANGE);

      segDirRef.current.subVectors(p.end, p.start);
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

    const sMesh = sparkMeshRef.current;
    if (sMesh) {
      const sparks = sparksRef.current;
      for (let i = sparks.length - 1; i >= 0; i--) {
        sparks[i].life -= delta;
        if (sparks[i].life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        sparks[i].pos.addScaledVector(sparks[i].vel, delta);
      }
      sMesh.count = sparks.length;
      quatRef.current.identity();
      for (let i = 0; i < sparks.length; i++) {
        const sp = sparks[i];
        const r = Math.max(0, sp.life / sp.maxLife);
        scaleRef.current.set(r, r, r);
        matRef.current.compose(sp.pos, quatRef.current, scaleRef.current);
        sMesh.setMatrixAt(i, matRef.current);
      }
      sMesh.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <>
      <instancedMesh ref={meshRef} args={[geo, mat, MAX_PULSES]} />
      <instancedMesh ref={sparkMeshRef} args={[sparkGeo, sparkMat, MAX_SPARKS]} />
    </>
  );
};

export default FusionRifleVFX;
