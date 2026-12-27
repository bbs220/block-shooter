// explicit types
export type MapWall = {
  name: string;
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  depth: number;
};

export type MapData = {
  name: string;
  floor: {
    width: number;
    depth: number;
    thickness: number;
    x: number;
    y: number;
    z: number;
  };
  walls: MapWall[];
};

// reusable factory function that generates perfect X/Y/Z math for ANY size box arena!
export function createBoxArena(
  name: string,
  floorWidth: number,
  floorDepth: number,
  floorThick: number,
  wallHeight: number,
  wallThick: number,
): MapData {
  const halfHeight = wallHeight / 2;

  return {
    name,
    floor: {
      width: floorWidth,
      depth: floorDepth,
      thickness: floorThick,
      x: 0,
      y: -floorThick / 2,
      z: 0,
    },
    walls: [
      {
        name: "north",
        x: 0,
        y: halfHeight,
        z: -floorDepth / 2,
        width: floorWidth,
        height: wallHeight,
        depth: wallThick,
      },
      {
        name: "south",
        x: 0,
        y: halfHeight,
        z: floorDepth / 2,
        width: floorWidth,
        height: wallHeight,
        depth: wallThick,
      },
      {
        name: "east",
        x: floorWidth / 2,
        y: halfHeight,
        z: 0,
        width: wallThick,
        height: wallHeight,
        depth: floorDepth,
      },
      {
        name: "west",
        x: -floorWidth / 2,
        y: halfHeight,
        z: 0,
        width: wallThick,
        height: wallHeight,
        depth: floorDepth,
      },
    ],
  };
}

export const PROD_MAP_IDS = [
  "courtyard",
  "crossfire",
  "stacks",
  "monolith",
] as const;

export type ProdMapId = (typeof PROD_MAP_IDS)[number];

export function pickVoteMaps(isProd: boolean): [string, string] {
  const pool: string[] = isProd
    ? [...PROD_MAP_IDS]
    : ["arena_01", ...PROD_MAP_IDS];
  const firstIdx = Math.floor(Math.random() * pool.length);
  const first = pool.splice(firstIdx, 1)[0];
  const second = pool[Math.floor(Math.random() * pool.length)] || first;
  return [first, second];
}

// return the highest walkable wall top beneath the player circle
export function getFloorHeightAt(
  x: number,
  z: number,
  radius: number,
  walls: MapWall[],
  currentFeetY: number,
): number {
  let floorY = 0;
  for (const wall of walls) {
    const wallTopY = wall.y + wall.height / 2;
    if (wallTopY <= floorY || wallTopY > currentFeetY + 0.25) continue;

    const minX = wall.x - wall.width / 2;
    const maxX = wall.x + wall.width / 2;
    const minZ = wall.z - wall.depth / 2;
    const maxZ = wall.z + wall.depth / 2;
    const closestX = Math.max(minX, Math.min(x, maxX));
    const closestZ = Math.max(minZ, Math.min(z, maxZ));
    const dx = x - closestX;
    const dz = z - closestZ;
    if (dx * dx + dz * dz < radius * radius) {
      floorY = wallTopY;
    }
  }
  return floorY;
}

// push player circle out of any overlapping map wall box in xz
export function resolveHorizontalWallCollisions(
  x: number,
  z: number,
  radius: number,
  walls: MapWall[],
  playerBottomY: number,
  playerTopY: number,
): { x: number; z: number } {
  let outX = x;
  let outZ = z;

  for (const wall of walls) {
    const wallBottomY = wall.y - wall.height / 2;
    const wallTopY = wall.y + wall.height / 2;
    if (playerTopY <= wallBottomY || playerBottomY >= wallTopY - 0.05) continue;

    const minX = wall.x - wall.width / 2;
    const maxX = wall.x + wall.width / 2;
    const minZ = wall.z - wall.depth / 2;
    const maxZ = wall.z + wall.depth / 2;

    const closestX = Math.max(minX, Math.min(outX, maxX));
    const closestZ = Math.max(minZ, Math.min(outZ, maxZ));
    const dx = outX - closestX;
    const dz = outZ - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq >= radius * radius) continue;

    if (distSq > 0.000001) {
      const dist = Math.sqrt(distSq);
      const overlap = radius - dist;
      outX += (dx / dist) * overlap;
      outZ += (dz / dist) * overlap;
    } else {
      const pushLeft = outX - minX;
      const pushRight = maxX - outX;
      const pushBack = outZ - minZ;
      const pushFront = maxZ - outZ;
      const minPush = Math.min(pushLeft, pushRight, pushBack, pushFront);
      if (minPush === pushLeft) outX = minX - radius;
      else if (minPush === pushRight) outX = maxX + radius;
      else if (minPush === pushBack) outZ = minZ - radius;
      else outZ = maxZ + radius;
    }
  }

  return { x: outX, z: outZ };
}

// scale floor and horizontal wall dimensions while preserving heights
function scaleMapXZ(map: MapData, factor: number): MapData {
  return {
    ...map,
    floor: {
      ...map.floor,
      width: map.floor.width * factor,
      depth: map.floor.depth * factor,
    },
    walls: map.walls.map((w) => {
      const isNS = w.name === "north" || w.name === "south";
      const isEW = w.name === "east" || w.name === "west";
      return {
        ...w,
        x: w.x * factor,
        z: w.z * factor,
        width: isEW ? w.width : w.width * factor,
        depth: isNS ? w.depth : w.depth * factor,
      };
    }),
  };
}

export const MAPS: Record<string, MapData> = {
  // dev only test bucket arena
  arena_01: createBoxArena("Test Map", 100, 100, 1, 10, 1),

  // classic symmetrical three lane arena with split central monolith
  courtyard: scaleMapXZ((() => {
    const base = createBoxArena("Sunbreak", 56, 40, 1, 10, 1);
    const cover: MapWall[] = [
      // split center monolith blocks spawn to spawn sightlines
      { name: "mid_north", x: 0, y: 1.8, z: -6, width: 6, height: 3.6, depth: 2 },
      { name: "mid_south", x: 0, y: 1.8, z: 6, width: 6, height: 3.6, depth: 2 },
      // low waist high cover between monolith halves
      { name: "mid_low_w", x: -7, y: 0.65, z: 0, width: 2, height: 1.3, depth: 4 },
      { name: "mid_low_e", x: 7, y: 0.65, z: 0, width: 2, height: 1.3, depth: 4 },
      // lane dividers with wide cut through arches
      { name: "lane_nw", x: -14, y: 2, z: -10, width: 10, height: 4, depth: 2 },
      { name: "lane_ne", x: 14, y: 2, z: -10, width: 10, height: 4, depth: 2 },
      { name: "lane_sw", x: -14, y: 2, z: 10, width: 10, height: 4, depth: 2 },
      { name: "lane_se", x: 14, y: 2, z: 10, width: 10, height: 4, depth: 2 },
      // spawn shields to prevent direct spawn trapping
      { name: "spawn_w", x: -20, y: 1.5, z: 0, width: 2, height: 3, depth: 8 },
      { name: "spawn_e", x: 20, y: 1.5, z: 0, width: 2, height: 3, depth: 8 },
    ];
    return { ...base, walls: [...base.walls, ...cover] };
  })(), 2),

  // diamond loop arena with hollow central square
  crossfire: scaleMapXZ((() => {
    const base = createBoxArena("Switchyard", 48, 48, 1, 10, 1);
    const cover: MapWall[] = [
      // hollow central square corners leaving four wide doorways
      { name: "core_nw", x: -6, y: 2, z: -6, width: 4, height: 4, depth: 4 },
      { name: "core_ne", x: 6, y: 2, z: -6, width: 4, height: 4, depth: 4 },
      { name: "core_sw", x: -6, y: 2, z: 6, width: 4, height: 4, depth: 4 },
      { name: "core_se", x: 6, y: 2, z: 6, width: 4, height: 4, depth: 4 },
      // outer loop diagonal cover blocks
      { name: "outer_n", x: 0, y: 1.4, z: -15, width: 8, height: 2.8, depth: 2 },
      { name: "outer_s", x: 0, y: 1.4, z: 15, width: 8, height: 2.8, depth: 2 },
      { name: "outer_w", x: -15, y: 1.4, z: 0, width: 2, height: 2.8, depth: 8 },
      { name: "outer_e", x: 15, y: 1.4, z: 0, width: 2, height: 2.8, depth: 8 },
      // corner flank pillars
      { name: "corner_nw", x: -16, y: 1.8, z: -16, width: 3, height: 3.6, depth: 3 },
      { name: "corner_ne", x: 16, y: 1.8, z: -16, width: 3, height: 3.6, depth: 3 },
      { name: "corner_sw", x: -16, y: 1.8, z: 16, width: 3, height: 3.6, depth: 3 },
      { name: "corner_se", x: 16, y: 1.8, z: 16, width: 3, height: 3.6, depth: 3 },
    ];
    return { ...base, walls: [...base.walls, ...cover] };
  })(), 2),

  // tight close quarters staggered container grid
  stacks: scaleMapXZ((() => {
    const base = createBoxArena("Depot", 42, 36, 1, 10, 1);
    const cover: MapWall[] = [
      { name: "stack_1", x: -12, y: 1.6, z: -9, width: 6, height: 3.2, depth: 2.6 },
      { name: "stack_2", x: 0, y: 1.6, z: -11, width: 6, height: 3.2, depth: 2.6 },
      { name: "stack_3", x: 12, y: 1.6, z: -9, width: 6, height: 3.2, depth: 2.6 },
      { name: "stack_4", x: -7, y: 1.6, z: -1, width: 2.6, height: 3.2, depth: 6 },
      { name: "stack_5", x: 7, y: 1.6, z: 1, width: 2.6, height: 3.2, depth: 6 },
      { name: "stack_6", x: -12, y: 1.6, z: 9, width: 6, height: 3.2, depth: 2.6 },
      { name: "stack_7", x: 0, y: 1.6, z: 11, width: 6, height: 3.2, depth: 2.6 },
      { name: "stack_8", x: 12, y: 1.6, z: 9, width: 6, height: 3.2, depth: 2.6 },
      // low central crate for quick vaulting and peeks
      { name: "center_crate", x: 0, y: 0.65, z: 0, width: 3, height: 1.3, depth: 3 },
    ];
    return { ...base, walls: [...base.walls, ...cover] };
  })(), 2),

  // symmetrical arena with raised central platform and stepped access
  monolith: scaleMapXZ((() => {
    const base = createBoxArena("Citadel", 54, 42, 1, 10, 1);
    const cover: MapWall[] = [
      // raised central platform
      { name: "plat_core", x: 0, y: 0.9, z: 0, width: 12, height: 1.8, depth: 10 },
      // west steps up to platform
      { name: "step_w1", x: -7.5, y: 0.3, z: 0, width: 3, height: 0.6, depth: 4 },
      { name: "step_w2", x: -6.5, y: 0.6, z: 0, width: 1.5, height: 1.2, depth: 4 },
      // east steps up to platform
      { name: "step_e1", x: 7.5, y: 0.3, z: 0, width: 3, height: 0.6, depth: 4 },
      { name: "step_e2", x: 6.5, y: 0.6, z: 0, width: 1.5, height: 1.2, depth: 4 },
      // wide spaced waist high cover on platform
      { name: "plat_cover_n", x: 0, y: 2.35, z: -4.2, width: 4, height: 1.1, depth: 0.8 },
      { name: "plat_cover_s", x: 0, y: 2.35, z: 4.2, width: 4, height: 1.1, depth: 0.8 },
      // flank lane cover
      { name: "flank_nw", x: -16, y: 1.6, z: -11, width: 6, height: 3.2, depth: 2 },
      { name: "flank_ne", x: 16, y: 1.6, z: -11, width: 6, height: 3.2, depth: 2 },
      { name: "flank_sw", x: -16, y: 1.6, z: 11, width: 6, height: 3.2, depth: 2 },
      { name: "flank_se", x: 16, y: 1.6, z: 11, width: 6, height: 3.2, depth: 2 },
    ];
    return { ...base, walls: [...base.walls, ...cover] };
  })(), 2),
};
