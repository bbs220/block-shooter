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
  pattern: number;
};

const MAP_PALETTES: Record<string, MapPalette> = {
  courtyard: {
    floorBase: "#2e2e36",
    wallBase: "#3f3f4a",
    grid: "#6e6e7d",
    accent: "#d4ff00",
    pattern: 0,
  },
  crossfire: {
    floorBase: "#283545",
    wallBase: "#38495e",
    grid: "#5f7d9c",
    accent: "#00e5ff",
    pattern: 1,
  },
  stacks: {
    floorBase: "#3b2f28",
    wallBase: "#4f3e35",
    grid: "#826658",
    accent: "#ff6b35",
    pattern: 2,
  },
  monolith: {
    floorBase: "#302840",
    wallBase: "#423657",
    grid: "#735f96",
    accent: "#c084fc",
    pattern: 3,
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

  const { floorMat, wallMat, coverMat } = useMemo(() => {
    const fMat = new THREE.ShaderMaterial({
      vertexShader: arenaVert,
      fragmentShader: arenaFrag,
      uniforms: {
        uBaseColor: { value: new THREE.Color(palette.floorBase) },
        uGridColor: { value: new THREE.Color(palette.grid) },
        uAccentColor: { value: new THREE.Color(palette.accent) },
        uGridScale: { value: 2.0 },
        uIsFloor: { value: 1.0 },
        uIsCover: { value: 0.0 },
        uPattern: { value: palette.pattern },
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
        uIsCover: { value: 0.0 },
        uPattern: { value: palette.pattern },
      },
    });
    const cMat = new THREE.ShaderMaterial({
      vertexShader: arenaVert,
      fragmentShader: arenaFrag,
      uniforms: {
        uBaseColor: { value: new THREE.Color(palette.wallBase) },
        uGridColor: { value: new THREE.Color(palette.grid) },
        uAccentColor: { value: new THREE.Color(palette.accent) },
        uGridScale: { value: 2.0 },
        uIsFloor: { value: 0.0 },
        uIsCover: { value: 1.0 },
        uPattern: { value: palette.pattern },
      },
    });
    return { floorMat: fMat, wallMat: wMat, coverMat: cMat };
  }, [palette]);

  useEffect(() => {
    return () => {
      floorMat.dispose();
      wallMat.dispose();
      coverMat.dispose();
    };
  }, [floorMat, wallMat, coverMat]);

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

      {currentMap.walls.map((wall) => {
        const isPerimeter =
          wall.name === "north" ||
          wall.name === "south" ||
          wall.name === "east" ||
          wall.name === "west";
        return (
          <mesh
            key={wall.name}
            position={[wall.x, wall.y, wall.z]}
            material={isPerimeter ? wallMat : coverMat}
            receiveShadow
            castShadow
            userData={{ isMapSurface: true }}
          >
            <boxGeometry args={[wall.width, wall.height, wall.depth]} />
          </mesh>
        );
      })}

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
