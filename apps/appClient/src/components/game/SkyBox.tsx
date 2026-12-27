import { Environment } from "@react-three/drei";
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

  // tie one skybox cubemap to each map
  const mapIdx = Math.max(
    0,
    (PROD_MAP_IDS as readonly string[]).indexOf(mapId || PROD_MAP_IDS[0]),
  );
  const activeSkyMap = envTextures[mapIdx % envTextures.length];

  return <Environment map={activeSkyMap} background />;
};

export default SkyBox;
