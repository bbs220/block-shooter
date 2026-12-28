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

const MAP_SKY_COLORS: Record<string, string> = {
  courtyard: "#26262e",
  crossfire: "#202e3d",
  stacks: "#30241e",
  monolith: "#261e33",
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
  const skyColor = MAP_SKY_COLORS[activeKey] || MAP_SKY_COLORS.courtyard;

  return (
    <>
      <color attach="background" args={[skyColor]} />
      <fog attach="fog" args={[skyColor, 32, 110]} />
      <Environment map={activeSkyMap} />
    </>
  );
};

export default SkyBox;
