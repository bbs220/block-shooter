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

const MAX_TRACERS = 16;
const TRACER_RANGE = 80;
const TRACER_LIFETIME = 0.08;

const BulletTracers = () => {
  const { camera, scene } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const tracersRef = useRef<Tracer[]>([]);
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
      });
      if (tracersRef.current.length > MAX_TRACERS) {
        tracersRef.current.shift();
      }
    };

    window.addEventListener("weapon-fired", onFire);
    return () => window.removeEventListener("weapon-fired", onFire);
  }, [camera, scene]);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;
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
          opacity: 0.9,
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
        (t.life / t.maxLife) * 0.9;
    }
  });

  return <group ref={groupRef} />;
};

export default BulletTracers;
