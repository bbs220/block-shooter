import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { combatState } from "../../../utils/inputStates";
import { getActiveWeaponCategory } from "./getActiveWeaponCategory";

type FlameParticle = {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
};

const MAX_FLAMES = 48;

const FlamethrowerVFX = () => {
  const { camera } = useThree();
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const flamesRef = useRef<FlameParticle[]>([]);
  const dirRef = useRef(new THREE.Vector3());
  const quatRef = useRef(new THREE.Quaternion());
  const scaleRef = useRef(new THREE.Vector3());
  const matRef = useRef(new THREE.Matrix4());

  const { geo, mat } = useMemo(() => {
    return {
      geo: new THREE.IcosahedronGeometry(0.12, 0),
      mat: new THREE.MeshBasicMaterial({
        color: "#ff6b35",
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
      if (getActiveWeaponCategory() !== "Flamethrower") return;
      camera.getWorldDirection(dirRef.current).normalize();
      const start = new THREE.Vector3();
      if (!combatState.getMuzzleWorldPos?.(start)) {
        start.copy(camera.position).addScaledVector(dirRef.current, 0.65);
      }

      for (let i = 0; i < 6; i++) {
        const vel = dirRef.current
          .clone()
          .multiplyScalar(18 + Math.random() * 10);
        vel.x += (Math.random() - 0.5) * 4.5;
        vel.y += (Math.random() - 0.5) * 4.5;
        vel.z += (Math.random() - 0.5) * 4.5;
        flamesRef.current.push({
          pos: start.clone(),
          vel,
          life: 0.28 + Math.random() * 0.12,
          maxLife: 0.36,
        });
        if (flamesRef.current.length > MAX_FLAMES) flamesRef.current.shift();
      }
    };

    window.addEventListener("weapon-fired", onFire);
    return () => window.removeEventListener("weapon-fired", onFire);
  }, [camera]);

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const flames = flamesRef.current;
    for (let i = flames.length - 1; i >= 0; i--) {
      flames[i].life -= delta;
      if (flames[i].life <= 0) {
        flames.splice(i, 1);
        continue;
      }
      flames[i].pos.addScaledVector(flames[i].vel, delta);
    }

    mesh.count = flames.length;
    quatRef.current.identity();
    for (let i = 0; i < flames.length; i++) {
      const fl = flames[i];
      const ratio = Math.max(0, fl.life / fl.maxLife);
      const s = 0.6 + (1 - ratio) * 2.2;
      scaleRef.current.set(s, s, s);
      matRef.current.compose(fl.pos, quatRef.current, scaleRef.current);
      mesh.setMatrixAt(i, matRef.current);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={meshRef} args={[geo, mat, MAX_FLAMES]} />;
};

export default FlamethrowerVFX;
