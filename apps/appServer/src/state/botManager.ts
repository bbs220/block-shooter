import RAPIER from "@dimforge/rapier3d-compat";
import { PLAYER_CONFIG, WEAPONS, isSoloMode, isTeamMode } from "@block-shooter/shared";
import { players, matchData } from "./gameState.js";
import { getRandomSpawn } from "../utils/helpers.js";
import type { ServerPlayerState } from "../types/typesSource.js";

type BotMeta = {
  id: string;
  lastX: number;
  lastZ: number;
  stuckTicks: number;
  strafeDir: 1 | -1;
  strafeTimer: number;
  fireCooldown: number;
};

const botMetas = new Map<string, BotMeta>();
const BOT_NAMES = [
  "UNIT-01",
  "UNIT-02",
  "UNIT-03",
  "UNIT-04",
  "UNIT-05",
  "UNIT-06",
  "UNIT-07",
];

// create a smart bot player backed by a rapier rigidbody
export function spawnBot(world: RAPIER.World, index: number): string {
  const id = `bot-${index}`;
  if (players.has(id)) return id;

  const team: "red" | "blue" = isSoloMode(matchData.mode)
    ? "red"
    : index % 2 === 1
      ? "red"
      : "blue";
  const occupied = Array.from(players.values()).filter((pl) => !pl.isDead);
  const spawn = getRandomSpawn(
    isSoloMode(matchData.mode) ? undefined : team,
    occupied,
    matchData.mapId,
  );
  const spawnY = PLAYER_CONFIG.HALF_HEIGHT + PLAYER_CONFIG.RADIUS + 0.5;

  const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
    .setTranslation(spawn.x, spawnY, spawn.z)
    .lockRotations();
  const body = world.createRigidBody(bodyDesc);
  body.userData = { id };
  const colliderDesc = RAPIER.ColliderDesc.capsule(
    PLAYER_CONFIG.HALF_HEIGHT,
    PLAYER_CONFIG.RADIUS,
  );
  world.createCollider(colliderDesc, body);

  const botPlayer: ServerPlayerState = {
    userId: null,
    name: BOT_NAMES[(index - 1) % BOT_NAMES.length],
    color: team === "red" ? "#ef4444" : "#3b82f6",
    team,
    x: spawn.x,
    y: spawnY,
    z: spawn.z,
    yaw: 0,
    pitch: 0,
    health: 100,
    isDead: false,
    kills: 0,
    deaths: 0,
    currentWeapon: "assaultRifle",
    ammo: WEAPONS.assaultRifle.magSize,
    isReloading: false,
    body,
    input: {
      forward: false,
      backward: false,
      left: false,
      right: false,
      sprint: false,
      aiming: false,
    },
    magazines: {
      assaultRifle: WEAPONS.assaultRifle.magSize,
      pistol: WEAPONS.pistol.magSize,
      burstRifle: WEAPONS.burstRifle.magSize,
    },
    lastShotTime: 0,
    reloadTimer: null,
    respawnTimer: null,
    lastProcessedSeq: 0,
    rttMs: 0,
    positionHistory: [],
    matchJoinedAt: Date.now(),
    matchShotsFired: 0,
    matchShotsHit: 0,
    matchDamageDealt: 0,
    matchWeaponStats: {
      assaultRifle: { kills: 0, shotsFired: 0, shotsHit: 0, damageDealt: 0 },
      pistol: { kills: 0, shotsFired: 0, shotsHit: 0, damageDealt: 0 },
      burstRifle: { kills: 0, shotsFired: 0, shotsHit: 0, damageDealt: 0 },
    },
  };

  players.set(id, botPlayer);
  botMetas.set(id, {
    id,
    lastX: spawn.x,
    lastZ: spawn.z,
    stuckTicks: 0,
    strafeDir: Math.random() > 0.5 ? 1 : -1,
    strafeTimer: 0,
    fireCooldown: 0,
  });
  return id;
}

// remove all active bots and clean up their physics bodies
export function clearBots(world: RAPIER.World): void {
  for (const id of botMetas.keys()) {
    const p = players.get(id);
    if (p?.body) {
      world.removeRigidBody(p.body);
    }
    if (p?.reloadTimer) clearTimeout(p.reloadTimer);
    if (p?.respawnTimer) clearTimeout(p.respawnTimer);
    players.delete(id);
  }
  botMetas.clear();
}

// step steering and stuck avoidance for all bots
export function updateBots(
  dt: number,
  onShoot: (botId: string, aim: { yaw: number; pitch: number }) => void,
  onReload?: (botId: string) => void,
): void {
  if (matchData.matchState !== "playing") return;

  for (const meta of botMetas.values()) {
    const bot = players.get(meta.id);
    if (!bot || bot.isDead || !bot.body) continue;

    // find nearest living enemy
    let target: ServerPlayerState | null = null;
    let bestDist = Infinity;
    for (const [otherId, other] of players.entries()) {
      if (otherId === meta.id || other.isDead) continue;
      if (isTeamMode(matchData.mode)) {
        if (other.team === bot.team) continue;
      }
      const d = Math.hypot(other.x - bot.x, other.z - bot.z);
      if (d < bestDist) {
        bestDist = d;
        target = other;
      }
    }

    // half of bots prioritize unowned capture points in ctp mode
    const botIndex = Number(meta.id.split("-")[1] || 0);
    let objective: { x: number; z: number; radius: number } | null = null;
    if (matchData.mode === "ctp" && botIndex % 2 === 0) {
      let bestObjDist = Infinity;
      for (const pt of matchData.capturePoints) {
        if (pt.owner === bot.team) continue;
        const d = Math.hypot(pt.x - bot.x, pt.z - bot.z);
        if (d < bestObjDist) {
          bestObjDist = d;
          objective = pt;
        }
      }
    }

    if (!target && !objective) {
      bot.input.forward = false;
      bot.input.left = false;
      bot.input.right = false;
      continue;
    }

    const moveTarget = objective ?? target!;
    const dx = moveTarget.x - bot.x;
    const dz = moveTarget.z - bot.z;
    const moveDist = Math.hypot(dx, dz);

    if (target) {
      const tdx = target.x - bot.x;
      const tdy = target.y - bot.y;
      const tdz = target.z - bot.z;
      const horiz = Math.max(0.01, Math.hypot(tdx, tdz));
      bot.yaw = Math.atan2(-tdx, -tdz);
      bot.pitch = Math.atan2(tdy, horiz);
    } else {
      bot.yaw = Math.atan2(-dx, -dz);
      bot.pitch = 0;
    }

    // detect getting stuck against cover blocks and steer around
    const moved = Math.hypot(bot.x - meta.lastX, bot.z - meta.lastZ);
    meta.lastX = bot.x;
    meta.lastZ = bot.z;
    if (moved < 0.02) {
      meta.stuckTicks += 1;
      if (meta.stuckTicks > 20) {
        meta.strafeDir = meta.strafeDir === 1 ? -1 : 1;
        meta.stuckTicks = 0;
        const vel = bot.body.linvel();
        if (Math.abs(vel.y) < 0.1) {
          bot.body.setLinvel({ x: vel.x, y: 7.5, z: vel.z }, true);
        }
      }
    } else {
      meta.stuckTicks = 0;
    }

    meta.strafeTimer -= dt;
    if (meta.strafeTimer <= 0) {
      meta.strafeTimer = 1.2 + Math.random() * 1.5;
      meta.strafeDir = Math.random() > 0.5 ? 1 : -1;
    }

    bot.input.forward = objective ? moveDist > objective.radius * 0.6 : bestDist > 6;
    bot.input.left = meta.strafeDir === -1;
    bot.input.right = meta.strafeDir === 1;

    // auto reload when bot magazine is empty
    if (bot.ammo <= 0 && !bot.isReloading) {
      onReload?.(meta.id);
    }

    // periodic shooting with slight accuracy spread
    meta.fireCooldown -= dt;
    if (target && meta.fireCooldown <= 0 && bestDist < 45 && !bot.isReloading) {
      meta.fireCooldown = 0.55 + Math.random() * 0.4;
      const spread = 0.08;
      onShoot(meta.id, {
        yaw: bot.yaw + (Math.random() - 0.5) * spread,
        pitch: bot.pitch + (Math.random() - 0.5) * spread,
      });
    }
  }
}
