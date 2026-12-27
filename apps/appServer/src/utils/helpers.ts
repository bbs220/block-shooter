import { MAPS, PLAYER_CONFIG, type MapWall } from "@block-shooter/shared";

// helper to generate a random hex color
export const getRandomColor = () =>
  "#" +
  Math.floor(Math.random() * 16777215)
    .toString(16)
    .padStart(6, "0");

// helper for readable names
const adjectives = ["swift", "bold", "brave", "calm", "quick"];
const nouns = ["scout", "soldier", "sniper", "tank", "pilot"];

export const getRandomName = () =>
  `${adjectives[Math.floor(Math.random() * adjectives.length)]}-${nouns[Math.floor(Math.random() * nouns.length)]}-${Math.floor(Math.random() * 100)}`;

// check if a spawn coordinate is clear of all map wall boxes in xz
function isClearOfWalls(x: number, z: number, walls: MapWall[]) {
  const pad = PLAYER_CONFIG.RADIUS + 0.6;
  return walls.every((w) => {
    const minX = w.x - w.width / 2 - pad;
    const maxX = w.x + w.width / 2 + pad;
    const minZ = w.z - w.depth / 2 - pad;
    const maxZ = w.z + w.depth / 2 + pad;
    return x < minX || x > maxX || z < minZ || z > maxZ;
  });
}

// build safe spawn coordinates scaled to the active map bounds
function getMapSpawns(team?: "red" | "blue", mapId?: string) {
  const map = (mapId && MAPS[mapId]) || MAPS["courtyard"];
  const hx = Math.max(10, map.floor.width / 2 - 4);
  const hz = Math.max(10, map.floor.depth / 2 - 4);
  const rx = -hx * 0.72;
  const bx = hx * 0.72;
  const zOffsets = [-hz * 0.55, -hz * 0.18, hz * 0.18, hz * 0.55];

  const red = zOffsets
    .map((z) => ({ x: rx, z }))
    .filter((s) => isClearOfWalls(s.x, s.z, map.walls));
  const blue = zOffsets
    .map((z) => ({ x: bx, z }))
    .filter((s) => isClearOfWalls(s.x, s.z, map.walls));

  const fallbackRed = [{ x: -hx * 0.9, z: 0 }];
  const fallbackBlue = [{ x: hx * 0.9, z: 0 }];
  const safeRed = red.length > 0 ? red : fallbackRed;
  const safeBlue = blue.length > 0 ? blue : fallbackBlue;

  return team === "red"
    ? safeRed
    : team === "blue"
      ? safeBlue
      : [...safeRed, ...safeBlue];
}

// helper function to grab a safe random spawn avoiding occupied positions
export function getRandomSpawn(
  team?: "red" | "blue",
  occupied: Array<{ x: number; z: number }> = [],
  mapId?: string,
) {
  const spawns = getMapSpawns(team, mapId);
  if (occupied.length === 0) {
    return spawns[Math.floor(Math.random() * spawns.length)];
  }

  const minClearanceSq = 4 * 4;
  const free = spawns.filter((s) =>
    occupied.every((o) => {
      const dx = s.x - o.x;
      const dz = s.z - o.z;
      return dx * dx + dz * dz >= minClearanceSq;
    }),
  );

  if (free.length > 0) {
    return free[Math.floor(Math.random() * free.length)];
  }

  const map = (mapId && MAPS[mapId]) || MAPS["courtyard"];
  const hx = map.floor.width / 2 - 2;
  const hz = map.floor.depth / 2 - 2;

  // fallback to the spawn farthest from the nearest living player or bot
  let bestSpawn = spawns[0];
  let bestMinDistSq = -1;
  for (const s of spawns) {
    let nearestSq = Infinity;
    for (const o of occupied) {
      const dx = s.x - o.x;
      const dz = s.z - o.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < nearestSq) nearestSq = dSq;
    }
    if (nearestSq > bestMinDistSq) {
      bestMinDistSq = nearestSq;
      bestSpawn = s;
    }
  }

  // if still overlapping someone, nudge to the first clear ring offset
  const minOverlapSq = 2.2 * 2.2;
  const isOverlapping = occupied.some((o) => {
    const dx = bestSpawn.x - o.x;
    const dz = bestSpawn.z - o.z;
    return dx * dx + dz * dz < minOverlapSq;
  });
  if (!isOverlapping) return bestSpawn;

  for (const r of [2.8, 4.2, 5.6]) {
    for (let i = 0; i < 8; i++) {
      const angle = (Math.PI * 2 * i) / 8;
      const cx = Math.max(-hx, Math.min(hx, bestSpawn.x + Math.cos(angle) * r));
      const cz = Math.max(-hz, Math.min(hz, bestSpawn.z + Math.sin(angle) * r));
      if (!isClearOfWalls(cx, cz, map.walls)) continue;
      const clearOfPlayers = occupied.every((o) => {
        const dx = cx - o.x;
        const dz = cz - o.z;
        return dx * dx + dz * dz >= minOverlapSq;
      });
      if (clearOfPlayers) return { x: cx, z: cz };
    }
  }

  return bestSpawn;
}
