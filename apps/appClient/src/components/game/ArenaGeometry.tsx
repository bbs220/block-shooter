import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { DEFAULT_CAPTURE_POINTS, MAPS } from "@block-shooter/shared";
import { useGameStore } from "../../stores/useGameStore";
import arenaVert from "../../shaders/arena.vert.glsl?raw";
import courtyardFrag from "../../shaders/courtyard.frag.glsl?raw";
import crossfireFrag from "../../shaders/crossfire.frag.glsl?raw";
import stacksFrag from "../../shaders/stacks.frag.glsl?raw";
import monolithFrag from "../../shaders/monolith.frag.glsl?raw";

const MAP_SHADERS: Record<string, string> = {
  courtyard: courtyardFrag,
  crossfire: crossfireFrag,
  stacks: stacksFrag,
  monolith: monolithFrag,
};

const DEFAULT_MAP_ID = "courtyard";

type MapPalette = {
  floorBase: string;
  wallBase: string;
  grid: string;
  accent: string;
  pattern: number;
  motifShift: [number, number];
  motifScale: number;
};

const MAP_PALETTES: Record<string, MapPalette> = {
  courtyard: {
    floorBase: "#666a70",
    wallBase: "#8a8e94",
    grid: "#3d4147",
    accent: "#d4ff00",
    pattern: 0,
    motifShift: [0.0, 0.0],
    motifScale: 1.0,
  },
  crossfire: {
    floorBase: "#4f6272",
    wallBase: "#6b8194",
    grid: "#3c4c5a",
    accent: "#00d4ff",
    pattern: 1,
    motifShift: [1.4, 0.35],
    motifScale: 0.78,
  },
  stacks: {
    floorBase: "#6e5a4d",
    wallBase: "#8c7363",
    grid: "#524136",
    accent: "#ff6b35",
    pattern: 2,
    motifShift: [2.8, 0.75],
    motifScale: 1.25,
  },
  monolith: {
    floorBase: "#5c576b",
    wallBase: "#7a738c",
    grid: "#454052",
    accent: "#c084fc",
    pattern: 3,
    motifShift: [4.2, 1.05],
    motifScale: 0.9,
  },
};

type ArenaGeometryProps = {
  mapId?: string;
};

const ArenaGeometry = ({ mapId }: ArenaGeometryProps = {}) => {
  const mode = useGameStore((s) => s.mode);
  const storeMapId = useGameStore((s) => s.mapId);
  const queryMapId = new URLSearchParams(window.location.search).get("map");
  const resolvedMapId =
    mapId ||
    (storeMapId && MAPS[storeMapId] ? storeMapId : null) ||
    (queryMapId && MAPS[queryMapId] ? queryMapId : DEFAULT_MAP_ID);
  const currentMap = MAPS[resolvedMapId] || MAPS[DEFAULT_MAP_ID];
  const palette = MAP_PALETTES[resolvedMapId] || MAP_PALETTES.courtyard;

  const { floorMat, wallMat, coverMat } = useMemo(() => {
    const fragmentShader = MAP_SHADERS[resolvedMapId] || courtyardFrag;
    const fMat = new THREE.ShaderMaterial({
      vertexShader: arenaVert,
      fragmentShader,
      uniforms: {
        uBaseColor: { value: new THREE.Color(palette.floorBase) },
        uGridColor: { value: new THREE.Color(palette.grid) },
        uAccentColor: { value: new THREE.Color(palette.accent) },
        uGridScale: { value: 2.0 },
        uIsFloor: { value: 1.0 },
        uIsCover: { value: 0.0 },
        uMotifShift: { value: new THREE.Vector2(...palette.motifShift) },
        uMotifScale: { value: palette.motifScale },
      },
    });
    const wMat = new THREE.ShaderMaterial({
      vertexShader: arenaVert,
      fragmentShader,
      uniforms: {
        uBaseColor: { value: new THREE.Color(palette.wallBase) },
        uGridColor: { value: new THREE.Color(palette.grid) },
        uAccentColor: { value: new THREE.Color(palette.accent) },
        uGridScale: { value: 2.0 },
        uIsFloor: { value: 0.0 },
        uIsCover: { value: 0.0 },
        uMotifShift: { value: new THREE.Vector2(...palette.motifShift) },
        uMotifScale: { value: palette.motifScale },
      },
    });
    const cMat = new THREE.ShaderMaterial({
      vertexShader: arenaVert,
      fragmentShader,
      uniforms: {
        uBaseColor: { value: new THREE.Color(palette.wallBase) },
        uGridColor: { value: new THREE.Color(palette.grid) },
        uAccentColor: { value: new THREE.Color(palette.accent) },
        uGridScale: { value: 2.0 },
        uIsFloor: { value: 0.0 },
        uIsCover: { value: 1.0 },
        uMotifShift: { value: new THREE.Vector2(...palette.motifShift) },
        uMotifScale: { value: palette.motifScale },
      },
    });
    return { floorMat: fMat, wallMat: wMat, coverMat: cMat };
  }, [palette, resolvedMapId]);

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
