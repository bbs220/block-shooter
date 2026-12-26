import { useLoader } from "@react-three/fiber";
import { TextureLoader, RepeatWrapping, Texture } from "three";
import { useMemo } from "react";
import { gridTextures } from "../../utils/assetPaths";
import { DEFAULT_CAPTURE_POINTS, MAPS } from "@block-shooter/shared";
import { useGameStore } from "../../stores/useGameStore";

const DEFAULT_MAP_ID = "courtyard";

type ArenaGeometryProps = {
  mapId?: string;
};

const ArenaGeometry = ({ mapId }: ArenaGeometryProps = {}) => {
  const mode = useGameStore((s) => s.mode);
  const [greenTexture, darkTexture] = useLoader(TextureLoader, [
    gridTextures.green2,
    gridTextures.dark2,
  ]);

  const queryMapId = new URLSearchParams(window.location.search).get("map");
  const resolvedMapId = mapId || (queryMapId && MAPS[queryMapId] ? queryMapId : DEFAULT_MAP_ID);
  const currentMap = MAPS[resolvedMapId] || MAPS[DEFAULT_MAP_ID];

  // helper function to easily clone, wrap, and scale textures
  const setupTexture = (tex: Texture, repeatX: number, repeatY: number) => {
    const cloned = tex.clone();
    cloned.wrapS = cloned.wrapT = RepeatWrapping;
    cloned.anisotropy = 16;
    cloned.repeat.set(repeatX, repeatY);
    cloned.needsUpdate = true;
    return cloned;
  };

  const floorMap = useMemo(
    () =>
      setupTexture(
        greenTexture,
        currentMap.floor.width / 2,
        currentMap.floor.depth / 2,
      ),
    [greenTexture, currentMap.floor.width, currentMap.floor.depth],
  );

  const nsWallMap = useMemo(
    () =>
      setupTexture(
        darkTexture,
        currentMap.floor.width / 2,
        currentMap.walls[0].height / 2,
      ),
    [darkTexture, currentMap.floor.width, currentMap.walls],
  );

  const ewWallMap = useMemo(
    () =>
      setupTexture(
        darkTexture,
        currentMap.floor.depth / 2,
        currentMap.walls[2].height / 2,
      ),
    [darkTexture, currentMap.floor.depth, currentMap.walls],
  );

  return (
    <group>
      <mesh
        position={[currentMap.floor.x, currentMap.floor.y, currentMap.floor.z]}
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
        <meshStandardMaterial map={floorMap} />
      </mesh>

      {currentMap.walls.map((wall) => {
        const isNorthSouth = wall.name === "north" || wall.name === "south";
        const isPerimeter =
          wall.name === "north" ||
          wall.name === "south" ||
          wall.name === "east" ||
          wall.name === "west";
        return (
          <mesh
            key={wall.name}
            position={[wall.x, wall.y, wall.z]}
            receiveShadow
            castShadow
            userData={{ isMapSurface: true }}
          >
            <boxGeometry args={[wall.width, wall.height, wall.depth]} />
            {isPerimeter ? (
              <meshStandardMaterial map={isNorthSouth ? nsWallMap : ewWallMap} />
            ) : (
              <meshStandardMaterial color="#2a2a2e" roughness={0.85} metalness={0.1} />
            )}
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
            <meshBasicMaterial color="#ffffff" transparent opacity={0.65} />
          </mesh>
        ))}
    </group>
  );
};

export default ArenaGeometry;
