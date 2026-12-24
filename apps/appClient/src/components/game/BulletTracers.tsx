import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

type Tracer = {
  id: number;
  start: THREE.Vector3;
  end: THREE.Vector3;
  life: number;
  maxLife: number;
};

const MAX_TRACERS = 16;
const TRACER_LIFE = 0.08;
const TRACER_RANGE = 60;

const BulletTracers = () => {
  const { camera } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const tracersRef = useRef<Tracer[]>([]);
  const nextIdRef = useRef(0);
  const dirRef = useRef(new THREE.Vector3());
  const rightRef = useRef(new THREE.Vector3());

  useEffect(() => {
    const onFire = () => {
      camera.getWorldDirection(dirRef.current).normalize();
      rightRef.current
        .crossVectors(dirRef.current, camera.up)
        .normalize();

      const start = camera.position
        .clone()
        .addScaledVector(dirRef.current, 0.8)
        .addScaledVector(rightRef.current, 0.18)
        .add(new THREE.Vector3(0, -0.08, 0));
      const end = camera.position
        .clone()
        .addScaledVector(dirRef.current, TRACER_RANGE);

      tracersRef.current.push({
        id: nextIdRef.current++,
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
  }, [camera]);

  useFrame((_state, delta) => {
    const group = groupRef.current;
    if (!group) return;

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

    for (let i = 0; i < active.length; i++) {
      const tracer = active[i];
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
  });

  return <group ref={groupRef} />;
};

export default BulletTracers;
