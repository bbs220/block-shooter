import { Environment, Sky } from "@react-three/drei";
import { useLoader } from "@react-three/fiber";
import { useMemo } from "react";
import * as THREE from "three";
import { PROD_MAP_IDS } from "@block-shooter/shared";
import { skyboxBank } from "../../utils/assetPaths";
import { useGameStore } from "../../stores/useGameStore";

// pre extract global cubemap url arrays to prevent react from recreating them
const skyboxUrlArrays = Object.values(skyboxBank).map((skybox) => [
  skybox.px,
  skybox.nx,
  skybox.py,
  skybox.ny,
  skybox.pz,
  skybox.nz,
]);

const MAP_SKY_CONFIG: Record<
  string,
  { sun: [number, number, number]; turbidity: number; rayleigh: number; hemi: string }
> = {
  courtyard: { sun: [35, 65, 25], turbidity: 10, rayleigh: 0.9, hemi: "#dce2e8" },
  crossfire: { sun: [90, 45, 20], turbidity: 6, rayleigh: 2.0, hemi: "#dceeff" },
  stacks: { sun: [-80, 22, 40], turbidity: 8, rayleigh: 3.0, hemi: "#ffe2c2" },
  monolith: { sun: [-30, 14, -70], turbidity: 10, rayleigh: 2.5, hemi: "#d8ccf0" },
};

const SkyBox = () => {
  const mapId = useGameStore((state) => state.mapId);
  // auto load and cache all skybox cubemaps simultaneously using the native threejs loader
  const envTextures = useLoader(THREE.CubeTextureLoader, skyboxUrlArrays);

  // strictly apply correct color space to all loaded textures
  useMemo(() => {
    envTextures.forEach((tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
    });
  }, [envTextures]);

  // tie one skybox cubemap to each map for invisible ibl lighting
  const activeKey = mapId || PROD_MAP_IDS[0];
  const mapIdx = Math.max(
    0,
    (PROD_MAP_IDS as readonly string[]).indexOf(activeKey),
  );
  const activeSkyMap = envTextures[mapIdx % envTextures.length];
  const sky = MAP_SKY_CONFIG[activeKey] || MAP_SKY_CONFIG.courtyard;

  return (
    <>
      <Sky
        distance={450}
        sunPosition={sky.sun}
        turbidity={sky.turbidity}
        rayleigh={sky.rayleigh}
      />
      <hemisphereLight args={[sky.hemi, "#3f3f4a", 0.9]} />
      <Environment map={activeSkyMap} />
    </>
  );
};

export default SkyBox;
