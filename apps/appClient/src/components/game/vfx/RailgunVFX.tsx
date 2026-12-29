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

type Spark = {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
};

const MAX_BEAMS = 6;
const MAX_SPARKS = 36;
const BEAM_RANGE = 100;
const BEAM_LIFETIME = 0.22;
const Z_AXIS = new THREE.Vector3(0, 0, 1);

const RailgunVFX = () => {
  const { camera } = useThree();
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const sparkMeshRef = useRef<THREE.InstancedMesh>(null);
  const beamsRef = useRef<Beam[]>([]);
  const sparksRef = useRef<Spark[]>([]);
  const dirRef = useRef(new THREE.Vector3());
  const segDirRef = useRef(new THREE.Vector3());
  const posRef = useRef(new THREE.Vector3());
  const quatRef = useRef(new THREE.Quaternion());
  const scaleRef = useRef(new THREE.Vector3());
  const matRef = useRef(new THREE.Matrix4());

  const { geo, mat, sparkGeo, sparkMat } = useMemo(() => {
    return {
      geo: new THREE.BoxGeometry(0.032, 0.032, 1),
      mat: new THREE.MeshBasicMaterial({
        color: "#00e5ff",
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      }),
      sparkGeo: new THREE.OctahedronGeometry(0.035, 0),
      sparkMat: new THREE.MeshBasicMaterial({
        color: "#a5f3fc",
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

      for (let i = 0; i < 8; i++) {
        sparksRef.current.push({
          pos: start.clone(),
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 6,
            (Math.random() - 0.5) * 6,
            (Math.random() - 0.5) * 6,
          ),
          life: 0.16 + Math.random() * 0.12,
          maxLife: 0.28,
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
      <instancedMesh ref={meshRef} args={[geo, mat, MAX_BEAMS]} />
      <instancedMesh ref={sparkMeshRef} args={[sparkGeo, sparkMat, MAX_SPARKS]} />
    </>
  );
};

export default RailgunVFX;
