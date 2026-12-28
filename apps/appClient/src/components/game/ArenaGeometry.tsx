import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { DEFAULT_CAPTURE_POINTS, MAPS } from "@block-shooter/shared";
import { useGameStore } from "../../stores/useGameStore";
import arenaVert from "../../shaders/arena.vert.glsl?raw";
import arenaFrag from "../../shaders/arena.frag.glsl?raw";

const DEFAULT_MAP_ID = "courtyard";

type MapPalette = {
  floorBase: string;
  wallBase: string;
  grid: string;
  accent: string;
};

const MAP_PALETTES: Record<string, MapPalette> = {
  courtyard: {
    floorBase: "#141418",
    wallBase: "#202026",
    grid: "#4a4a55",
    accent: "#d4ff00",
  },
  crossfire: {
    floorBase: "#10161d",
    wallBase: "#1b2430",
    grid: "#455a73",
    accent: "#00e5ff",
  },
  stacks: {
    floorBase: "#1a1412",
    wallBase: "#29201c",
    grid: "#614e45",
    accent: "#ff6b35",
  },
  monolith: {
    floorBase: "#15121b",
    wallBase: "#221d2b",
    grid: "#534866",
    accent: "#c084fc",
  },
};

type ArenaGeometryProps = {
  mapId?: string;
};

const ArenaGeometry = ({ mapId }: ArenaGeometryProps = {}) => {
  const mode = useGameStore((s) => s.mode);
  const queryMapId = new URLSearchParams(window.location.search).get("map");
  const resolvedMapId =
    mapId || (queryMapId && MAPS[queryMapId] ? queryMapId : DEFAULT_MAP_ID);
  const currentMap = MAPS[resolvedMapId] || MAPS[DEFAULT_MAP_ID];
  const palette = MAP_PALETTES[resolvedMapId] || MAP_PALETTES.courtyard;

  const { floorMat, wallMat } = useMemo(() => {
    const fMat = new THREE.ShaderMaterial({
      vertexShader: arenaVert,
      fragmentShader: arenaFrag,
      uniforms: {
        uBaseColor: { value: new THREE.Color(palette.floorBase) },
        uGridColor: { value: new THREE.Color(palette.grid) },
        uAccentColor: { value: new THREE.Color(palette.accent) },
        uGridScale: { value: 2.0 },
        uIsFloor: { value: 1.0 },
      },
    });
    const wMat = new THREE.ShaderMaterial({
      vertexShader: arenaVert,
      fragmentShader: arenaFrag,
      uniforms: {
        uBaseColor: { value: new THREE.Color(palette.wallBase) },
        uGridColor: { value: new THREE.Color(palette.grid) },
        uAccentColor: { value: new THREE.Color(palette.accent) },
        uGridScale: { value: 2.0 },
        uIsFloor: { value: 0.0 },
      },
    });
    return { floorMat: fMat, wallMat: wMat };
  }, [palette]);

  useEffect(() => {
    return () => {
      floorMat.dispose();
      wallMat.dispose();
    };
  }, [floorMat, wallMat]);

  return (
    <group>
      <mesh
        position={[currentMap.floor.x, currentMap.floor.y, currentMap.floor.z]}
        material={floorMat}
        receiveShadow
        userData={{ isMapSurface: true }}
      >
        <boxGeometry
          args={[
            currentMap.floor.width,
            currentMap.floor.thickness,
            currentMap.floor.depth,
          ]}
        />
      </mesh>

      {currentMap.walls.map((wall) => (
        <mesh
          key={wall.name}
          position={[wall.x, wall.y, wall.z]}
          material={wallMat}
          receiveShadow
          castShadow
          userData={{ isMapSurface: true }}
        >
          <boxGeometry args={[wall.width, wall.height, wall.depth]} />
        </mesh>
      ))}

      {mode === "ctp" &&
        DEFAULT_CAPTURE_POINTS.map((pt) => (
          <mesh
            key={pt.id}
            position={[pt.x, 0.04, pt.z]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <ringGeometry args={[pt.radius - 0.3, pt.radius, 32]} />
            <meshBasicMaterial color={palette.accent} transparent opacity={0.7} />
          </mesh>
        ))}
    </group>
  );
};

export default ArenaGeometry;
