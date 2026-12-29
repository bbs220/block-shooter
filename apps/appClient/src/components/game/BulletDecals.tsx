import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

type Decal = {
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
};

const MAX_DECALS = 30;
const DECAL_RANGE = 80;

const BulletDecals = () => {
  const { camera, scene } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const decalsRef = useRef<Decal[]>([]);
  const dirRef = useRef(new THREE.Vector3());
  const raycasterRef = useRef(new THREE.Raycaster());
  const defaultNormal = useRef(new THREE.Vector3(0, 0, 1));

  useEffect(() => {
    const onFire = () => {
      camera.getWorldDirection(dirRef.current).normalize();
      raycasterRef.current.set(camera.position, dirRef.current);
      raycasterRef.current.near = 0.5;
      raycasterRef.current.far = DECAL_RANGE;

      const hits = raycasterRef.current
        .intersectObjects(scene.children, true)
        .filter(
          (h) =>
            h.object instanceof THREE.Mesh &&
            h.object.userData?.isMapSurface === true,
        );

      if (hits.length === 0) return;
      const hit = hits[0];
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
    };

    window.addEventListener("weapon-fired", onFire);
    return () => window.removeEventListener("weapon-fired", onFire);
  }, [camera, scene]);

  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;
    const decals = decalsRef.current;

    while (group.children.length > decals.length) {
      const child = group.children[group.children.length - 1] as THREE.Mesh;
      child.geometry.dispose();
      (child.material as THREE.Material).dispose();
      group.remove(child);
    }

    for (let i = 0; i < decals.length; i++) {
      const d = decals[i];
      let mesh = group.children[i] as THREE.Mesh | undefined;
      if (!mesh) {
        const geo = new THREE.CircleGeometry(0.08, 8);
        const mat = new THREE.MeshBasicMaterial({
          color: "#0a0a0a",
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        });
        mesh = new THREE.Mesh(geo, mat);
        group.add(mesh);
      }
      mesh.position.copy(d.position);
      mesh.quaternion.copy(d.quaternion);
    }
  });

  return <group ref={groupRef} />;
};

export default BulletDecals;
