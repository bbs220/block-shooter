import { Server, Socket } from "socket.io";
import RAPIER from "@dimforge/rapier3d-compat";
import crypto from "crypto";
import { z } from "zod";
import {
  getRandomName,
  getRandomSpawn,
} from "../utils/helpers.js";
import { matchData, players } from "../state/gameState.js";
import { logger } from "../utils/logger.js";
import { world } from "../index.js";
import {
  BLUEPRINT_STATS,
  GAME_MODES,
  GUN_GAME_ORDER,
  WEAPONS,
  PHYSICS_CONFIG,
  PLAYER_CONFIG,
  WINNING_RULES,
  isTeamMode,
} from "@block-shooter/shared";

const MAX_PLAYERS = 8;

const playerInputSchema = z.object({
  forward: z.boolean(),
  backward: z.boolean(),
  left: z.boolean(),
  right: z.boolean(),
  sprint: z.boolean(),
  aiming: z.boolean().optional(),
  yaw: z.number().finite(),
  pitch: z
    .number()
    .finite()
    .min(-Math.PI / 2)
    .max(Math.PI / 2),
  seq: z.number().int().nonnegative().optional(),
});

const shootSchema = z.object({
  yaw: z.number().finite(),
  pitch: z
    .number()
    .finite()
    .min(-Math.PI / 2)
    .max(Math.PI / 2),
});

const weaponIdSchema = z.enum(["assaultRifle", "pistol"]);

// compute unit forward vector matching threejs yxz euler order
function directionFromAngles(yaw: number, pitch: number) {
  const cosPitch = Math.cos(pitch);
  return {
    x: -Math.sin(yaw) * cosPitch,
    y: Math.sin(pitch),
    z: -Math.cos(yaw) * cosPitch,
  };
}

// apply authoritative horizontal movement velocity for all players
export function applyPlayerMovement() {
  players.forEach((player) => {
    if (!player.body) return;
    const currentVel = player.body.linvel();

    if (player.isDead || matchData.matchState === "ended") {
      player.body.setLinvel({ x: 0, y: currentVel.y, z: 0 }, true);
      return;
    }

    const forwardInput =
      (player.input.forward ? 1 : 0) - (player.input.backward ? 1 : 0);
    const leftInput =
      (player.input.left ? 1 : 0) - (player.input.right ? 1 : 0);

    if (forwardInput === 0 && leftInput === 0) {
      player.body.setLinvel({ x: 0, y: currentVel.y, z: 0 }, true);
      return;
    }

    const sinYaw = Math.sin(player.yaw);
    const cosYaw = Math.cos(player.yaw);

    // forward and left horizontal basis vectors derived from yaw
    const moveX = -sinYaw * forwardInput - cosYaw * leftInput;
    const moveZ = -cosYaw * forwardInput + sinYaw * leftInput;
    const len = Math.hypot(moveX, moveZ);

    const weapon = WEAPONS[player.currentWeapon] || WEAPONS.assaultRifle;
    const aimPenalty = player.input.aiming ? weapon.aimPenalty : 1.0;

    const baseSpeed = player.input.sprint
      ? PHYSICS_CONFIG.SPRINT_SPEED
      : PHYSICS_CONFIG.WALK_SPEED;
    const speed = baseSpeed * weapon.moveSpeedMultiplier * aimPenalty;

    const vx = len > 0 ? (moveX / len) * speed : 0;
    const vz = len > 0 ? (moveZ / len) * speed : 0;

    player.body.setLinvel({ x: vx, y: currentVel.y, z: vz }, true);
  });
}

const MAX_HISTORY_MS = 500;
const MAX_REWIND_MS = 200;

// record player position snapshot for hitscan lag compensation
export function recordPositionHistory(now: number) {
  const cutoff = now - MAX_HISTORY_MS;
  players.forEach((player) => {
    if (player.isDead) {
      player.positionHistory.length = 0;
      return;
    }
    player.positionHistory.push({
      t: now,
      x: player.x,
      y: player.y,
      z: player.z,
    });
    while (
      player.positionHistory.length > 0 &&
      player.positionHistory[0].t < cutoff
    ) {
      player.positionHistory.shift();
    }
  });
}

// interpolate a players historical position at target timestamp
function samplePlayerHistory(
  history: { t: number; x: number; y: number; z: number }[],
  targetTime: number,
) {
  if (history.length === 0) return null;
  if (targetTime <= history[0].t) return history[0];
  const last = history[history.length - 1];
  if (targetTime >= last.t) return last;

  for (let i = 0; i < history.length - 1; i++) {
    const a = history[i];
    const b = history[i + 1];
    if (targetTime >= a.t && targetTime <= b.t) {
      const span = b.t - a.t;
      const alpha = span > 0 ? (targetTime - a.t) / span : 0;
      return {
        x: a.x + (b.x - a.x) * alpha,
        y: a.y + (b.y - a.y) * alpha,
        z: a.z + (b.z - a.z) * alpha,
      };
    }
  }
  return last;
}

// --- UTILS ---

export function isPlayerOnGround(playerBody: RAPIER.RigidBody): boolean {
  const position = playerBody.translation();

  // start ray slightly inside bottom cap and exclude player body
  const rayOrigin = {
    x: position.x,
    y: position.y - (PLAYER_CONFIG.HALF_HEIGHT + PLAYER_CONFIG.RADIUS) + 0.05,
    z: position.z,
  };
  const rayDirection = { x: 0, y: -1.0, z: 0 };
  const ray = new RAPIER.Ray(rayOrigin, rayDirection);

  const hit = world.castRay(
    ray,
    0.15,
    true,
    undefined,
    undefined,
    undefined,
    playerBody,
  );
  return hit !== null;
}

export function scheduleRespawn(id: string, delayMs: number = 3000) {
  const target = players.get(id);
  if (!target) return;

  if (target.reloadTimer) {
    clearTimeout(target.reloadTimer);
    target.reloadTimer = null;
    target.isReloading = false;
  }

  if (target.respawnTimer) {
    clearTimeout(target.respawnTimer);
    target.respawnTimer = null;
  }

  target.respawnTimer = setTimeout(() => {
    const p = players.get(id);
    if (p) {
      p.respawnTimer = null;
      p.health = 100;
      p.isDead = false;
      p.input = {
        forward: false,
        backward: false,
        left: false,
        right: false,
        sprint: false,
        aiming: false,
      };

      // Refill ammo on respawn
      const weapon = WEAPONS[p.currentWeapon];
      if (weapon) {
        p.ammo = weapon.magSize;
        p.magazines[p.currentWeapon] = weapon.magSize;
      }

      const occupied = Array.from(players.values()).filter(
        (pl) => pl !== p && !pl.isDead,
      );
      const newSpawn = getRandomSpawn(p.team, occupied, matchData.mapId);
      p.x = newSpawn.x;
      p.y = 10.0;
      p.z = newSpawn.z;

      p.body.setTranslation(
        { x: newSpawn.x, y: 10.0, z: newSpawn.z },
        true, // wake up physics body
      );
      p.body.setLinvel({ x: 0, y: 0, z: 0 }, true);

      logger.info(`${p.name} respawned!`);
    }
  }, delayMs);
}

// --- EVENT HANDLERS ---

export function handleConnection(socket: Socket) {
  if (!socket.id) return;

  if (players.size >= MAX_PLAYERS) {
    logger.warn(`server full rejecting connection ${socket.id}`);
    socket.emit("server_full", { maxPlayers: MAX_PLAYERS });
    socket.disconnect(true);
    return;
  }

  const authUser = socket.data?.user as
    | { id: string; name?: string | null; isAnonymous?: boolean | null }
    | null
    | undefined;
  const rawName = authUser?.name?.trim();
  const isGenericAnon =
    Boolean(authUser?.isAnonymous) && rawName?.toLowerCase() === "anonymous";
  const playerName =
    rawName && !isGenericAnon ? rawName : getRandomName();
  let redCount = 0;
  let blueCount = 0;

  players.forEach((p) => {
    if (p.team === "red") redCount++;
    if (p.team === "blue") blueCount++;
  });

  const assignedTeam = blueCount <= redCount ? "blue" : "red";
  const occupied = Array.from(players.values()).filter((pl) => !pl.isDead);
  const spawnPoint = getRandomSpawn(assignedTeam, occupied, matchData.mapId);
  const teamColor = assignedTeam === "red" ? "#ef4444" : "#3b82f6";

  const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
    .setTranslation(spawnPoint.x, 10.0, spawnPoint.z)
    .lockRotations();

  const body = world.createRigidBody(bodyDesc);
  body.userData = { id: socket.id };

  const colliderDesc = RAPIER.ColliderDesc.capsule(
    PLAYER_CONFIG.HALF_HEIGHT,
    PLAYER_CONFIG.RADIUS,
  );
  world.createCollider(colliderDesc, body);

  players.set(socket.id, {
    userId: authUser?.id ?? null,
    name: playerName,
    color: teamColor,
    team: assignedTeam,
    x: spawnPoint.x,
    y: 10.0,
    z: spawnPoint.z,
    yaw: 0,
    pitch: 0,
    health: 100,
    isDead: false,
    kills: 0,
    deaths: 0,
    currentWeapon: "assaultRifle",
    ammo: WEAPONS["assaultRifle"].magSize,
    magazines: {
      assaultRifle: WEAPONS["assaultRifle"].magSize,
      pistol: WEAPONS["pistol"].magSize,
      burstRifle: WEAPONS["burstRifle"].magSize,
    },
    isReloading: false,
    lastShotTime: 0,
    reloadTimer: null,
    respawnTimer: null,
    matchJoinedAt: Date.now(),
    matchShotsFired: 0,
    matchShotsHit: 0,
    matchDamageDealt: 0,
    matchWeaponStats: {
      assaultRifle: { kills: 0, shotsFired: 0, shotsHit: 0, damageDealt: 0 },
      pistol: { kills: 0, shotsFired: 0, shotsHit: 0, damageDealt: 0 },
      burstRifle: { kills: 0, shotsFired: 0, shotsHit: 0, damageDealt: 0 },
    },
    input: {
      forward: false,
      backward: false,
      left: false,
      right: false,
      sprint: false,
      aiming: false,
    },
    lastProcessedSeq: 0,
    rttMs: 0,
    positionHistory: [],
    body: body,
  });

  logger.info(
    `user connected: ${playerName} (${socket.id}) joined team ${assignedTeam}`,
  );
}

export function handlePlayerInput(id: string, rawData: unknown) {
  const player = players.get(id);
  if (!player || player.isDead) return;

  const parsed = playerInputSchema.safeParse(rawData);
  if (!parsed.success) return;

  player.yaw = parsed.data.yaw;
  player.pitch = parsed.data.pitch;
  player.input = {
    forward: parsed.data.forward,
    backward: parsed.data.backward,
    left: parsed.data.left,
    right: parsed.data.right,
    sprint: parsed.data.sprint,
    aiming: parsed.data.aiming ?? false,
  };
  if (parsed.data.seq !== undefined && parsed.data.seq > player.lastProcessedSeq) {
    player.lastProcessedSeq = parsed.data.seq;
  }
}

export function handleJump(id: string) {
  const player = players.get(id);

  if (player && !player.isDead) {
    if (isPlayerOnGround(player.body)) {
      const vel = player.body.linvel();
      player.body.setLinvel(
        { x: vel.x, y: PHYSICS_CONFIG.JUMP_FORCE, z: vel.z },
        true,
      );
    }
  }
}

export function handleSwitchWeapon(id: string, rawWeaponId: unknown) {
  if (matchData.mode === "gun_game") return;
  const player = players.get(id);
  if (!player || player.isDead) return;

  const parsed = weaponIdSchema.safeParse(rawWeaponId);
  if (!parsed.success) return;

  const weaponId = parsed.data;

  if (player.isReloading) {
    player.isReloading = false;
    if (player.reloadTimer) {
      clearTimeout(player.reloadTimer);
      player.reloadTimer = null;
    }
  }

  player.currentWeapon = weaponId;
  player.ammo = player.magazines[weaponId];
}

export function handleReload(id: string) {
  const player = players.get(id);
  if (!player || player.isDead || player.isReloading) return;

  const weapon =
    (player.blueprintId && BLUEPRINT_STATS[player.blueprintId]) ||
    WEAPONS[player.currentWeapon];
  if (player.ammo === weapon.magSize) return;

  player.isReloading = true;

  player.reloadTimer = setTimeout(() => {
    if (players.has(id)) {
      const p = players.get(id)!;
      p.magazines[p.currentWeapon] = weapon.magSize;
      p.ammo = weapon.magSize;
      p.isReloading = false;
      p.reloadTimer = null;
    }
  }, weapon.reloadTime);
}

export function handleShoot(id: string, rawData: unknown, io: Server) {
  if (matchData.matchState !== "playing") return;

  const shooter = players.get(id);
  if (!shooter || shooter.isDead || shooter.isReloading) return;

  const parsed = shootSchema.safeParse(rawData);
  if (!parsed.success) return;

  shooter.yaw = parsed.data.yaw;
  shooter.pitch = parsed.data.pitch;

  const weapon =
    (shooter.blueprintId && BLUEPRINT_STATS[shooter.blueprintId]) ||
    WEAPONS[shooter.currentWeapon];
  const range = weapon.range ?? 100;
  const now = Date.now();

  if (now - shooter.lastShotTime < weapon.fireRate - 10) return;
  if (shooter.ammo <= 0) return;

  shooter.magazines[shooter.currentWeapon] -= 1;
  shooter.ammo = shooter.magazines[shooter.currentWeapon];
  shooter.lastShotTime = now;
  shooter.matchShotsFired += 1;
  shooter.matchWeaponStats[shooter.currentWeapon].shotsFired += 1;

  // origin: exactly at the shooter's camera level
  const origin = {
    x: shooter.x,
    y: shooter.y + PLAYER_CONFIG.EYE_LEVEL_OFFSET,
    z: shooter.z,
  };
  const direction = directionFromAngles(shooter.yaw, shooter.pitch);
  const ray = new RAPIER.Ray(origin, direction);

  // rewind other living players briefly based on server measured latency
  const rewindMs = Math.min(MAX_REWIND_MS, Math.max(0, shooter.rttMs / 2));
  const savedPositions: {
    body: RAPIER.RigidBody;
    pos: { x: number; y: number; z: number };
  }[] = [];

  let hit: RAPIER.RayColliderHit | null = null;
  try {
    if (rewindMs > 10) {
      const targetTime = now - rewindMs;
      players.forEach((other, otherId) => {
        if (otherId === id || other.isDead || !other.body) return;
        const sampled = samplePlayerHistory(other.positionHistory, targetTime);
        if (!sampled) return;
        const current = other.body.translation();
        savedPositions.push({
          body: other.body,
          pos: { x: current.x, y: current.y, z: current.z },
        });
        other.body.setTranslation(
          { x: sampled.x, y: sampled.y, z: sampled.z },
          false,
        );
      });
      if (savedPositions.length > 0) {
        world.propagateModifiedBodyPositionsToColliders();
      }
    }

    const teamBased = isTeamMode(matchData.mode);
    hit = world.castRay(
      ray,
      range,
      true,
      undefined,
      undefined,
      undefined,
      shooter.body,
      (collider: RAPIER.Collider) => {
        if (!teamBased) return true;
        const targetId = collider.parent()?.userData?.id;
        if (!targetId || targetId === id) return true;
        const target = players.get(targetId);
        return !(target && target.team === shooter.team);
      },
    );
  } finally {
    if (savedPositions.length > 0) {
      for (const entry of savedPositions) {
        entry.body.setTranslation(entry.pos, false);
      }
      world.propagateModifiedBodyPositionsToColliders();
    }
  }

  const pelletCount = weapon.category === "Shotgun" ? 6 : 1;
  const spreadRad =
    weapon.category === "Shotgun"
      ? 0.055
      : weapon.category === "Flamethrower"
        ? 0.07
        : 0;
  const perPelletDamage =
    pelletCount > 1 ? Math.round(weapon.damage / pelletCount) : weapon.damage;

  const castPellet = (pelletYaw: number, pelletPitch: number) => {
    const teamBased = isTeamMode(matchData.mode);
    const pDir = directionFromAngles(pelletYaw, pelletPitch);
    const pRay = new RAPIER.Ray(origin, pDir);
    const pHit = world.castRay(
      pRay,
      range,
      true,
      undefined,
      undefined,
      undefined,
      shooter.body,
      (collider: RAPIER.Collider) => {
        if (!teamBased) return true;
        const targetId = collider.parent()?.userData?.id;
        if (!targetId || targetId === id) return true;
        const target = players.get(targetId);
        return !(target && target.team === shooter.team);
      },
    );
    const pDist = pHit ? Math.min(range, pHit.timeOfImpact) : range;
    io.emit("player_shot", {
      shooterId: id,
      start: {
        x: Math.round((origin.x + pDir.x * 0.6) * 100) / 100,
        y: Math.round((origin.y + pDir.y * 0.6 - 0.12) * 100) / 100,
        z: Math.round((origin.z + pDir.z * 0.6) * 100) / 100,
      },
      end: {
        x: Math.round((origin.x + pDir.x * pDist) * 100) / 100,
        y: Math.round((origin.y + pDir.y * pDist) * 100) / 100,
        z: Math.round((origin.z + pDir.z * pDist) * 100) / 100,
      },
    });
    return pHit;
  };

  if (pelletCount > 1) {
    let bestHit = hit;
    for (let i = 1; i < pelletCount; i++) {
      const pHit = castPellet(
        shooter.yaw + (Math.random() - 0.5) * 2 * spreadRad,
        shooter.pitch + (Math.random() - 0.5) * 2 * spreadRad,
      );
      if (pHit && pHit.collider) {
        const pHitId = pHit.collider.parent()?.userData?.id;
        const pTarget = pHitId && pHitId !== id ? players.get(pHitId) : null;
        if (pTarget && !pTarget.isDead && pTarget.team !== shooter.team) {
          pTarget.health -= perPelletDamage;
          pTarget.lastDamageTime = Date.now();
          shooter.matchShotsHit += 1;
          shooter.matchDamageDealt += perPelletDamage;
          bestHit = pHit;
        }
      }
    }
    hit = bestHit;
  } else if (spreadRad > 0) {
    hit = castPellet(
      shooter.yaw + (Math.random() - 0.5) * 2 * spreadRad,
      shooter.pitch + (Math.random() - 0.5) * 2 * spreadRad,
    );
  } else {
    const hitDist = hit ? Math.min(range, hit.timeOfImpact) : range;
    io.emit("player_shot", {
      shooterId: id,
      start: {
        x: Math.round((origin.x + direction.x * 0.6) * 100) / 100,
        y: Math.round((origin.y + direction.y * 0.6 - 0.12) * 100) / 100,
        z: Math.round((origin.z + direction.z * 0.6) * 100) / 100,
      },
      end: {
        x: Math.round((origin.x + direction.x * hitDist) * 100) / 100,
        y: Math.round((origin.y + direction.y * hitDist) * 100) / 100,
        z: Math.round((origin.z + direction.z * hitDist) * 100) / 100,
      },
    });
  }

  if (hit && hit.collider) {
    const hitId = hit.collider.parent()?.userData?.id;

    if (hitId && hitId !== id) {
      const hitPlayer = players.get(hitId);

      if (hitPlayer && !hitPlayer.isDead) {
        // prevent friendly fire
        if (shooter.team === hitPlayer.team) return;

        hitPlayer.health -= weapon.damage;
        hitPlayer.lastDamageTime = Date.now();
        shooter.matchShotsHit += 1;
        shooter.matchDamageDealt += weapon.damage;
        shooter.matchWeaponStats[shooter.currentWeapon].shotsHit += 1;
        shooter.matchWeaponStats[shooter.currentWeapon].damageDealt +=
          weapon.damage;

        logger.info(
          `${shooter.name} hit ${hitPlayer.name} with ${weapon.name}! hp: ${hitPlayer.health}`,
        );

        io.to(id).emit("hit_confirm", { shooterId: id });

        if (hitPlayer.health <= 0) {
          hitPlayer.isDead = true;
          shooter.kills += 1;
          shooter.matchWeaponStats[shooter.currentWeapon].kills += 1;
          hitPlayer.deaths += 1;

          if (matchData.mode === "tdm") {
            matchData.teamScores[shooter.team] += 1;
            const scoreLimit = WINNING_RULES.tdmScoreLimit;
            if (matchData.teamScores[shooter.team] >= scoreLimit) {
              logger.info(
                `mercy Rule: team ${shooter.team.toUpperCase()} hit ${scoreLimit} kills!`,
              );
              matchData.timeRemaining = 0; // instantly triggers the match reset loop in index.ts
            }
          } else if (matchData.mode === "gun_game") {
            const nextTier = Math.min(
              GUN_GAME_ORDER.length - 1,
              shooter.kills,
            );
            const nextWeapon = GUN_GAME_ORDER[nextTier];
            shooter.currentWeapon = nextWeapon;
            shooter.ammo = WEAPONS[nextWeapon].magSize;
            shooter.isReloading = false;
            if (shooter.kills >= GUN_GAME_ORDER.length) {
              matchData.timeRemaining = 0;
            }
          } else if (
            matchData.mode === "ffa" &&
            shooter.kills >= GAME_MODES.ffa.scoreLimit
          ) {
            matchData.timeRemaining = 0;
          }

          logger.info(
            `${shooter.name} killed ${hitPlayer.name} with ${weapon.name}!`,
          );

          io.emit("kill_feed", {
            id: crypto.randomUUID(),
            shooter: shooter.name,
            shooterId: id,
            target: hitPlayer.name,
            weapon: weapon.name,
            shooterTeam: shooter.team,
            targetTeam: hitPlayer.team,
          });

          // CLEAN RESPawn Logic
          scheduleRespawn(hitId, 3000);
        }
      }
    }
  }

  if (shooter.ammo === 0) {
    handleReload(id);
  }
}

export function handleDisconnect(id: string, reason: string) {
  const player = players.get(id);
  if (player) {
    logger.info(`user disconnected: ${player.name} (${reason})`);
    if (player.reloadTimer) {
      clearTimeout(player.reloadTimer);
      player.reloadTimer = null;
    }
    if (player.respawnTimer) {
      clearTimeout(player.respawnTimer);
      player.respawnTimer = null;
    }
    if (player.body) {
      world.removeRigidBody(player.body);
    }
  }
  players.delete(id);
}
