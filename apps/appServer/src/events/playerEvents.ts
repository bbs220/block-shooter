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
  WEAPONS,
  PHYSICS_CONFIG,
  PLAYER_CONFIG,
  WINNING_RULES,
} from "@block-shooter/shared";

const MAX_PLAYERS = 8;

const playerInputSchema = z.object({
  forward: z.boolean(),
  backward: z.boolean(),
  left: z.boolean(),
  right: z.boolean(),
  sprint: z.boolean(),
  yaw: z.number().finite(),
  pitch: z
    .number()
    .finite()
    .min(-Math.PI / 2)
    .max(Math.PI / 2),
});

const shootSchema = z.object({
  yaw: z.number().finite(),
  pitch: z
    .number()
    .finite()
    .min(-Math.PI / 2)
    .max(Math.PI / 2),
});

const weaponIdSchema = z.enum(["assaultRifle", "pistol", "burstRifle"]);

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

    const speed = player.input.sprint
      ? PHYSICS_CONFIG.SPRINT_SPEED
      : PHYSICS_CONFIG.WALK_SPEED;

    const vx = len > 0 ? (moveX / len) * speed : 0;
    const vz = len > 0 ? (moveZ / len) * speed : 0;

    player.body.setLinvel({ x: vx, y: currentVel.y, z: vz }, true);
  });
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
      };

      // Refill ammo on respawn
      const weapon = WEAPONS[p.currentWeapon];
      if (weapon) {
        p.ammo = weapon.magSize;
        p.magazines[p.currentWeapon] = weapon.magSize;
      }

      const newSpawn = getRandomSpawn(p.team);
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

  const playerName = getRandomName();
  let redCount = 0;
  let blueCount = 0;

  players.forEach((p) => {
    if (p.team === "red") redCount++;
    if (p.team === "blue") blueCount++;
  });

  const assignedTeam = redCount <= blueCount ? "red" : "blue";
  const spawnPoint = getRandomSpawn(assignedTeam);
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
    input: {
      forward: false,
      backward: false,
      left: false,
      right: false,
      sprint: false,
    },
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
  };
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

  const weapon = WEAPONS[player.currentWeapon];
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

  const weapon = WEAPONS[shooter.currentWeapon];
  const range = weapon.range ?? 100;
  const now = Date.now();

  if (now - shooter.lastShotTime < weapon.fireRate - 10) return;
  if (shooter.ammo <= 0) return;

  shooter.magazines[shooter.currentWeapon] -= 1;
  shooter.ammo = shooter.magazines[shooter.currentWeapon];
  shooter.lastShotTime = now;

  // origin: exactly at the shooter's camera level
  const origin = {
    x: shooter.x,
    y: shooter.y + PLAYER_CONFIG.EYE_LEVEL_OFFSET,
    z: shooter.z,
  };
  const direction = directionFromAngles(shooter.yaw, shooter.pitch);
  const ray = new RAPIER.Ray(origin, direction);

  const hit = world.castRay(
    ray,
    range,
    true,
    undefined,
    undefined,
    undefined,
    shooter.body,
  );

  if (hit && hit.collider) {
    const hitId = hit.collider.parent()?.userData?.id;

    if (hitId && hitId !== id) {
      const hitPlayer = players.get(hitId);

      if (hitPlayer && !hitPlayer.isDead) {
        // prevent friendly fire
        if (shooter.team === hitPlayer.team) return;

        hitPlayer.health -= weapon.damage;

        logger.info(
          `${shooter.name} hit ${hitPlayer.name} with ${weapon.name}! hp: ${hitPlayer.health}`,
        );

        io.to(id).emit("hit_confirm", { shooterId: id });

        if (hitPlayer.health <= 0) {
          hitPlayer.isDead = true;
          shooter.kills += 1;
          hitPlayer.deaths += 1;

          if (matchData.mode === "tdm") {
            matchData.teamScores[shooter.team] += 1;
          }

          const scoreLimit = WINNING_RULES.tdmScoreLimit;
          if (matchData.teamScores[shooter.team] >= scoreLimit) {
            logger.info(
              `mercy Rule: team ${shooter.team.toUpperCase()} hit ${scoreLimit} kills!`,
            );
            matchData.timeRemaining = 0; // instantly triggers the match reset loop in index.ts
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
