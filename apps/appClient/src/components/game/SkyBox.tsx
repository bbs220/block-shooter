import { Sky } from "@react-three/drei";
import { PROD_MAP_IDS } from "@block-shooter/shared";
import { useGameStore } from "../../stores/useGameStore";

const MAP_SKY_CONFIG: Record<
  string,
  {
    sun: [number, number, number];
    turbidity: number;
    rayleigh: number;
    hemi: string;
  }
> = {
  courtyard: { sun: [35, 65, 25], turbidity: 10, rayleigh: 0.9, hemi: "#dce2e8" },
  crossfire: { sun: [90, 45, 20], turbidity: 6, rayleigh: 2.0, hemi: "#dceeff" },
  stacks: { sun: [-80, 22, 40], turbidity: 8, rayleigh: 3.0, hemi: "#ffe2c2" },
  monolith: { sun: [-30, 14, -70], turbidity: 10, rayleigh: 2.5, hemi: "#d8ccf0" },
};

const SkyBox = () => {
  const mapId = useGameStore((state) => state.mapId);
  const activeKey = mapId || PROD_MAP_IDS[0];
  const sky = MAP_SKY_CONFIG[activeKey] || MAP_SKY_CONFIG.courtyard;

  return (
    <>
      <Sky
        distance={450}
        sunPosition={sky.sun}
        turbidity={sky.turbidity}
        rayleigh={sky.rayleigh}
      />
      <hemisphereLight args={[sky.hemi, "#3f3f4a", 0.95]} />
    </>
  );
};

export default SkyBox;
