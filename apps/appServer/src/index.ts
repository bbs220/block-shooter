import "dotenv/config";
import { logger } from "./utils/logger.js";
import { Server } from "socket.io";
import RAPIER from "@dimforge/rapier3d-compat";
import http from "http";
import crypto from "crypto";
import { expressApp } from "./expressApp.js";
import {
  getFullState,
  getSelfState,
  matchData,
  players,
} from "./state/gameState.js";
import { joinRoom, leaveRoom, getRoomSummary } from "./state/roomManager.js";
import { clearBots, spawnBot, updateBots } from "./state/botManager.js";
import {
  applyPlayerMovement,
  handleConnection,
  handleDisconnect,
  handlePlayerInput,
  handleShoot,
  handleSwitchWeapon,
  handleReload,
  handleJump,
  recordPositionHistory,
  scheduleRespawn,
} from "./events/playerEvents.js";
import { getRandomSpawn } from "./utils/helpers.js";
import { envValid } from "./utils/envValid.js";
import { checkDbConnection, closeDbPool } from "./db/pool.js";
import {
  auth,
  cleanupInactiveAnonymousUsers,
  runAuthMigrations,
} from "./auth/auth.js";
import { runSettingsMigrations } from "./db/settings.js";
import { recordMatchResults, runCareerMigrations } from "./db/career.js";
import { fromNodeHeaders } from "better-auth/node";
import {
  BLUEPRINT_STATS,
  GAME_MODE_IDS,
  GRAVITY,
  MAPS,
  WEAPONS,
  filterChatMessage,
  pickVoteMaps,
} from "@block-shooter/shared";

const PORT = Number(envValid.PORT) || 9208;

// export world so playerevents can import it
export let world: RAPIER.World;

const deathZoneY = -50.0;
let currentMap = MAPS["courtyard"];
let arenaBody: RAPIER.RigidBody | null = null;

// calculate the maximum safe x and z bounds outside the loop to save cpu.
// subtract 1.5 meters from the edge to account for the wall thickness + player radius.
let maxBoundX = currentMap.floor.width / 2 - 1.5;
let maxBoundZ = currentMap.floor.depth / 2 - 1.5;

// rebuild fixed arena floor and wall colliders for the requested map
function loadMapColliders(mapId: string) {
  const nextMap = MAPS[mapId] || MAPS["courtyard"];
  if (arenaBody) {
    world.removeRigidBody(arenaBody);
    arenaBody = null;
  }

  const bodyDesc = RAPIER.RigidBodyDesc.fixed();
  const body = world.createRigidBody(bodyDesc);

  const floorDesc = RAPIER.ColliderDesc.cuboid(
    nextMap.floor.width / 2,
    nextMap.floor.thickness / 2,
    nextMap.floor.depth / 2,
  ).setTranslation(nextMap.floor.x, nextMap.floor.y, nextMap.floor.z);
  world.createCollider(floorDesc, body);

  nextMap.walls.forEach((wall) => {
    const wallDesc = RAPIER.ColliderDesc.cuboid(
      wall.width / 2,
      wall.height / 2,
      wall.depth / 2,
    ).setTranslation(wall.x, wall.y, wall.z);
    world.createCollider(wallDesc, body);
  });

  arenaBody = body;
  currentMap = nextMap;
  maxBoundX = nextMap.floor.width / 2 - 1.5;
  maxBoundZ = nextMap.floor.depth / 2 - 1.5;
  matchData.mapId = MAPS[mapId] ? mapId : "courtyard";
  logger.info(`loaded physical map colliders: ${nextMap.name}`);
}

async function startServer() {
  // verify neon postgres connectivity and ensure auth tables exist
  try {
    const dbOk = await checkDbConnection();
    if (dbOk) {
      logger.info("database connection verified");
      await runAuthMigrations();
      logger.info("auth schema ready");
      await runSettingsMigrations();
      logger.info("settings schema ready");
      await runCareerMigrations();
      logger.info("career schema ready");
      const purged = await cleanupInactiveAnonymousUsers(7);
      if (purged > 0) {
        logger.info(`purged ${purged} inactive anonymous users`);
      }
      if (envValid.NODE_ENV === "production" && !envValid.BETTER_AUTH_SECRET) {
        logger.warn("BETTER_AUTH_SECRET is not set in production");
      }
    } else {
      logger.warn("database url not configured running without persistence");
    }
  } catch (err) {
    logger.error({ err }, "failed to connect to database on startup");
  }

  // wait for webassembly to compile and load
  await RAPIER.init();

  // initialize world before allowing any connections
  world = new RAPIER.World(GRAVITY);
  logger.info("physics world initialized");

  // load initial arena colliders into rapier world
  loadMapColliders(matchData.mapId);

  // setup unified http and socket server
  const expressServer = http.createServer(expressApp);

  const corsOrigin = envValid.CORS_ORIGIN
    ? envValid.CORS_ORIGIN.split(",").map((origin) => origin.trim())
    : envValid.NODE_ENV === "production"
      ? false
      : "http://localhost:5173";

  const io = new Server(expressServer, {
    transports: ["websocket"],
    perMessageDeflate: false,
    cors: {
      origin: corsOrigin,
      credentials: true,
      methods: ["GET", "POST"],
    },
  });

  // attach verified better auth user onto socket handshake when present
  io.use(async (socket, next) => {
    if (!auth) {
      socket.data.user = null;
      next();
      return;
    }

    try {
      const session = await auth.api.getSession({
        headers: fromNodeHeaders(socket.request.headers),
      });
      socket.data.user = session?.user ?? null;
    } catch {
      socket.data.user = null;
    }
    next();
  });

  // listen on the http server instead of direct io listen
  expressServer.listen(PORT, () => {
    logger.info(`🚀 server is live`);
  });

  let isShuttingDown = false;
  let fixedLoopTimer: NodeJS.Timeout | null = null;
  let matchLoopInterval: NodeJS.Timeout | null = null;
  let matchResetTimer: NodeJS.Timeout | null = null;
  let cleanupInterval: NodeJS.Timeout | null = null;
  const activeRttIntervals = new Set<NodeJS.Timeout>();

  // unified teardown sequence
  const gracefulShutdown = (signal: string) => {
    if (isShuttingDown) return;
    isShuttingDown = true;

    if (fixedLoopTimer) {
      clearTimeout(fixedLoopTimer);
      fixedLoopTimer = null;
    }
    if (matchLoopInterval) {
      clearInterval(matchLoopInterval);
      matchLoopInterval = null;
    }
    if (matchResetTimer) {
      clearTimeout(matchResetTimer);
      matchResetTimer = null;
    }
    if (cleanupInterval) {
      clearInterval(cleanupInterval);
      cleanupInterval = null;
    }
    activeRttIntervals.forEach((interval) => clearInterval(interval));
    activeRttIntervals.clear();

    // drop all socket connections
    io.close();

    // close database pool cleanly
    void closeDbPool();

    // forcefully severe all lingering http keep-alive connections
    expressServer.closeAllConnections();

    // attempt graceful express shutdown
    expressServer.close(() => {
      if (signal === "SIGUSR2") {
        process.kill(process.pid, "SIGUSR2");
      } else {
        process.exit(0);
      }
    });

    // absolute failsafe timeout if the server refuses to die
    setTimeout(() => {
      if (signal === "SIGUSR2") {
        process.kill(process.pid, "SIGUSR2");
      } else {
        process.exit(1);
      }
    }, 1500).unref();
  };

  // handle terminal interrupt
  process.once("SIGTERM", () => gracefulShutdown("SIGTERM"));

  // handle terminal stop
  process.once("SIGINT", () => gracefulShutdown("SIGINT"));

  // handle nodemon restart signal
  process.once("SIGUSR2", () => gracefulShutdown("SIGUSR2"));

  // lightweight per socket fixed window rate limiter
  const createRateLimiter = (maxEvents: number, windowMs: number) => {
    let count = 0;
    let resetAt = Date.now() + windowMs;
    return () => {
      const now = Date.now();
      if (now >= resetAt) {
        count = 0;
        resetAt = now + windowMs;
      }
      if (count >= maxEvents) return false;
      count += 1;
      return true;
    };
  };

  const mapVotes = new Map<string, string>();

  const recomputeMapVoteCounts = () => {
    const counts: Record<string, number> = {};
    for (const option of matchData.mapVote.options) {
      counts[option] = 0;
    }
    for (const voted of mapVotes.values()) {
      if (voted in counts) counts[voted] += 1;
    }
    matchData.mapVote.counts = counts;
  };

  io.on("connection", (socket) => {
    if (!socket.id) return;

    const rawRoom =
      typeof socket.handshake.query.room === "string"
        ? socket.handshake.query.room.trim().toUpperCase()
        : "GLOBAL";
    const roomCode = joinRoom(rawRoom, socket.id) ? rawRoom : "GLOBAL";
    if (roomCode === "GLOBAL" && rawRoom !== "GLOBAL") {
      joinRoom("GLOBAL", socket.id);
    }
    void socket.join(roomCode);

    const roomInfo = getRoomSummary(roomCode);
    if (roomInfo) {
      matchData.mode = roomInfo.mode;
      if (roomInfo.mapId && roomInfo.mapId !== matchData.mapId) {
        loadMapColliders(roomInfo.mapId);
      }
      if (roomInfo.bots > 0) {
        for (let i = 1; i <= roomInfo.bots; i++) {
          spawnBot(world, i);
        }
      }
    }

    if (envValid.NODE_ENV !== "production") {
      const requestedMode =
        typeof socket.handshake.query.mode === "string"
          ? socket.handshake.query.mode.trim()
          : "";
      if ((GAME_MODE_IDS as readonly string[]).includes(requestedMode)) {
        matchData.mode = requestedMode as (typeof GAME_MODE_IDS)[number];
      }
    }

    const allowInput = createRateLimiter(60, 1000);
    const allowJump = createRateLimiter(10, 1000);
    const allowShoot = createRateLimiter(20, 1000);
    const allowSwitch = createRateLimiter(10, 1000);
    const allowReload = createRateLimiter(5, 1000);
    const allowPing = createRateLimiter(5, 1000);
    const allowChat = createRateLimiter(3, 5000);
    const allowReport = createRateLimiter(2, 60000);

    handleConnection(socket);

    socket.on("playerInput", (data: unknown) => {
      if (!allowInput()) return;
      handlePlayerInput(socket.id, data);
    });

    socket.on("jump", () => {
      if (!allowJump()) return;
      handleJump(socket.id);
    });

    socket.on("shoot", (data: unknown) => {
      if (!allowShoot()) return;
      handleShoot(socket.id, data, io);
    });

    socket.on("switchWeapon", (weaponId: unknown) => {
      if (!allowSwitch()) return;
      handleSwitchWeapon(socket.id, weaponId);
    });

    socket.on("equipBlueprint", (bpId: unknown) => {
      if (typeof bpId !== "string") return;
      const stats = BLUEPRINT_STATS[bpId];
      if (!stats) return;
      const p = players.get(socket.id);
      if (!p) return;
      p.blueprintId = bpId;
      p.currentWeapon = stats.id;
      p.ammo = stats.magSize;
      p.magazines[stats.id] = stats.magSize;
    });

    socket.on("reload", () => {
      if (!allowReload()) return;
      handleReload(socket.id);
    });

    socket.on("voteMap", (mapId: unknown) => {
      if (typeof mapId !== "string") return;
      if (!matchData.mapVote.active) return;
      if (!matchData.mapVote.options.includes(mapId)) return;
      mapVotes.set(socket.id, mapId);
      recomputeMapVoteCounts();
    });

    socket.on("chat_message", (payload: unknown) => {
      if (!allowChat()) return;
      const rawText =
        typeof payload === "string"
          ? payload
          : payload && typeof payload === "object" && "text" in payload
            ? (payload as { text?: unknown }).text
            : null;
      const rawChannel =
        payload && typeof payload === "object" && "channel" in payload
          ? (payload as { channel?: unknown }).channel
          : "match";
      if (typeof rawText !== "string") return;
      const text = filterChatMessage(rawText);
      if (!text) return;
      const sender = players.get(socket.id);
      const chatChannel: "team" | "match" =
        rawChannel === "team" && sender?.team
          ? "team"
          : "match";

      const msg = {
        id: crypto.randomUUID(),
        senderId: socket.id,
        senderName: sender?.name || "Player",
        text,
        channel: chatChannel,
        timestamp: Date.now(),
      };

      if (chatChannel === "team" && sender) {
        players.forEach((p, targetId) => {
          if (p.team === sender.team) {
            io.to(targetId).emit("chat_message", msg);
          }
        });
      } else {
        io.to(roomCode).emit("chat_message", msg);
      }
    });

    socket.on("report_player", (payload: unknown) => {
      if (!allowReport() || !payload || typeof payload !== "object") return;
      const { targetName, reason } = payload as {
        targetName?: unknown;
        reason?: unknown;
      };
      if (typeof targetName !== "string" || typeof reason !== "string") return;
      logger.warn(
        { reporter: socket.id, targetName, reason },
        "player report submitted",
      );
    });

    socket.on("ping", (callback?: () => void) => {
      if (!allowPing()) return;
      if (typeof callback === "function") {
        callback();
      }
    });

    // server measured rtt ping for cheat resistant lag compensation
    const rttInterval = setInterval(() => {
      const p = players.get(socket.id);
      if (!p || !socket.connected) return;
      const sentAt = Date.now();
      socket.emit("rtt_ping", () => {
        const latest = players.get(socket.id);
        if (latest) {
          latest.rttMs = Math.min(400, Math.max(0, Date.now() - sentAt));
        }
      });
    }, 2000);
    rttInterval.unref();
    activeRttIntervals.add(rttInterval);

    socket.on("disconnect", (reason) => {
      clearInterval(rttInterval);
      activeRttIntervals.delete(rttInterval);
      lastSelfStateJson.delete(socket.id);
      leaveRoom(socket.id);
      handleDisconnect(socket.id, reason);
      const hasHuman = Array.from(players.keys()).some(
        (id) => !id.startsWith("bot-"),
      );
      if (!hasHuman) {
        clearBots(world);
      }
    });

    socket.on("error", (err) => {
      logger.error(`channel error for ${socket.id}: ${err}`);
    });
  });

  const physicsHz = 60;
  const fixedDtMs = 1000 / physicsHz;
  const broadcastEveryTicks = 2;
  const maxAccumulatorMs = 100;

  let lastFrameNs = process.hrtime.bigint();
  let accumulatorMs = 0;
  let tickCount = 0;

  const lastSelfStateJson = new Map<string, string>();

  function stepSimulation() {
    // regenerate health for living players out of combat
    const nowMs = Date.now();
    const regenDt = fixedDtMs / 1000;
    players.forEach((p) => {
      if (p.isDead || p.health >= 100) return;
      if (nowMs - (p.lastDamageTime ?? 0) >= 4000) {
        p.health = Math.min(100, p.health + 20 * regenDt);
      }
    });

    // step smart bots before applying authoritative movement
    updateBots(
      fixedDtMs / 1000,
      (botId, aim) => {
        handleShoot(botId, aim, io);
      },
      (botId) => {
        handleReload(botId);
      },
    );

    // apply authoritative player movement intents before stepping physics
    applyPlayerMovement();

    // step the physics simulation forward
    world.step();

    // the 'id' as the second parameter in the forEach
    players.forEach((p, id) => {
      if (!p.isDead && p.body) {
        const pos = p.body.translation();

        // death zone check aka falling below map
        if (pos.y < deathZoneY) {
          logger.warn(`player fell out of bounds: ${p.name}, respawing...`);

          p.health = 0;
          p.isDead = true;
          p.deaths += 1;

          io.emit("kill_feed", {
            id: crypto.randomUUID(),
            shooter: "Environment",
            target: p.name,
            weapon: "Gravity",
            shooterTeam: "none",
            targetTeam: p.team,
          });

          scheduleRespawn(id, 1000);
        } else {
          // hard boundary check aka anti tunneling / map escapes
          let isOutOfBounds = false;
          let safeX = pos.x;
          let safeZ = pos.z;

          if (pos.x > maxBoundX) {
            safeX = maxBoundX;
            isOutOfBounds = true;
          } else if (pos.x < -maxBoundX) {
            safeX = -maxBoundX;
            isOutOfBounds = true;
          }

          if (pos.z > maxBoundZ) {
            safeZ = maxBoundZ;
            isOutOfBounds = true;
          } else if (pos.z < -maxBoundZ) {
            safeZ = -maxBoundZ;
            isOutOfBounds = true;
          }

          // if they broke the limits, rubber-band them back inside and kill their velocity
          if (isOutOfBounds) {
            p.body.setTranslation({ x: safeX, y: pos.y, z: safeZ }, true);
            p.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
            logger.warn(`player ${p.name} clamped inside arena bounds.`);

            // overwrite our local pos variable for the rest of the tick
            pos.x = safeX;
            pos.z = safeZ;
          }
        }

        // now trust the physics engine as the ultimate source of truth
        p.x = pos.x;
        p.y = pos.y;
        p.z = pos.z;
      }
    });

    recordPositionHistory(Date.now());
    tickCount += 1;

    // broadcast public snapshot and private self state at twenty hz
    if (tickCount % broadcastEveryTicks === 0) {
      io.emit("state", getFullState());
      players.forEach((_p, id) => {
        if (id.startsWith("bot-")) return;
        const selfState = getSelfState(id);
        if (!selfState) return;
        const serialized = JSON.stringify(selfState);
        if (lastSelfStateJson.get(id) === serialized) return;
        lastSelfStateJson.set(id, serialized);
        io.to(id).emit("self_state", selfState);
      });
    }
  }

  function runFixedLoop() {
    const nowNs = process.hrtime.bigint();
    const elapsedMs = Number(nowNs - lastFrameNs) / 1e6;
    lastFrameNs = nowNs;

    accumulatorMs = Math.min(maxAccumulatorMs, accumulatorMs + elapsedMs);

    while (accumulatorMs >= fixedDtMs) {
      stepSimulation();
      accumulatorMs -= fixedDtMs;
    }

    if (isShuttingDown) return;
    const delayMs = Math.max(1, fixedDtMs - accumulatorMs);
    fixedLoopTimer = setTimeout(runFixedLoop, delayMs);
    fixedLoopTimer.unref();
  }

  fixedLoopTimer = setTimeout(runFixedLoop, fixedDtMs);
  fixedLoopTimer.unref();

  // daily cleanup for inactive anonymous guest accounts
  cleanupInterval = setInterval(
    () => {
      cleanupInactiveAnonymousUsers(7)
        .then((purged) => {
          if (purged > 0) {
            logger.info(`purged ${purged} inactive anonymous users`);
          }
        })
        .catch((err) => {
          logger.error({ err }, "failed to cleanup inactive anonymous users");
        });
    },
    24 * 60 * 60 * 1000,
  );
  cleanupInterval.unref();

  // the 1hz slow loop for the match timer
  matchLoopInterval = setInterval(() => {
    const playerCount = players.size;

    // if the server is completely empty, reset and wait.
    if (playerCount === 0) {
      if (matchResetTimer) {
        clearTimeout(matchResetTimer);
        matchResetTimer = null;
      }
      if (matchData.matchState !== "waiting") {
        matchData.matchState = "waiting";
        matchData.timeRemaining = 240;
        matchData.teamScores = { red: 0, blue: 0 };
        logger.info("server empty, match reset to waiting state.");
      }
      return; // stop here, don't tick the clock down!
    }

    // if players are here and we are waiting, start the match!
    if (matchData.matchState === "waiting" && playerCount > 0) {
      matchData.matchState = "playing";
      logger.info("players detected, starting match!");
    }

    if (matchData.matchState === "ended") {
      matchData.mapVote.timeRemaining = Math.max(
        0,
        matchData.mapVote.timeRemaining - 1,
      );
      // fail safe force reset if the vote countdown reaches zero
      if (!matchData.mapVote.active || matchData.mapVote.timeRemaining === 0) {
        if (matchResetTimer) {
          clearTimeout(matchResetTimer);
          matchResetTimer = null;
        }
        const [optA, optB] = matchData.mapVote.options;
        const votesA = matchData.mapVote.counts[optA] ?? 0;
        const votesB = matchData.mapVote.counts[optB] ?? 0;
        const winnerMapId = votesB > votesA ? optB : optA;
        try {
          loadMapColliders(winnerMapId);
        } catch (err) {
          logger.error({ err, winnerMapId }, "failed to load winning map");
        }
        matchData.mapVote.active = false;
        matchData.mapVote.timeRemaining = 0;
        mapVotes.clear();
        matchData.matchState = players.size > 0 ? "playing" : "waiting";
        matchData.timeRemaining = 240;
        matchData.teamScores = { red: 0, blue: 0 };
        players.forEach((p) => {
          p.health = 100;
          p.isDead = false;
          p.kills = 0;
          p.deaths = 0;
          p.matchJoinedAt = Date.now();
          p.matchShotsFired = 0;
          p.matchShotsHit = 0;
          p.matchDamageDealt = 0;
          p.matchWeaponStats = {
            assaultRifle: { kills: 0, shotsFired: 0, shotsHit: 0, damageDealt: 0 },
            pistol: { kills: 0, shotsFired: 0, shotsHit: 0, damageDealt: 0 },
            burstRifle: { kills: 0, shotsFired: 0, shotsHit: 0, damageDealt: 0 },
          };
        });
        io.emit("match_reset");
      }
    }

    // tick the clock down if we are actively playing
    if (matchData.matchState === "playing") {
      matchData.timeRemaining -= 1;
      // clamp
      if (matchData.timeRemaining < 0) matchData.timeRemaining = 0;

      // update capture point ownership and award team points in ctp mode
      if (matchData.mode === "ctp") {
        for (const pt of matchData.capturePoints) {
          let redCount = 0;
          let blueCount = 0;
          players.forEach((p) => {
            if (p.isDead) return;
            const dist = Math.hypot(p.x - pt.x, p.z - pt.z);
            if (dist > pt.radius) return;
            if (p.team === "red") redCount += 1;
            else if (p.team === "blue") blueCount += 1;
          });

          if (redCount > blueCount) {
            if (pt.owner === "red") {
              pt.progress = Math.min(100, pt.progress + 20);
            } else {
              pt.progress = Math.max(0, pt.progress - 25);
              if (pt.progress === 0) pt.owner = "red";
            }
          } else if (blueCount > redCount) {
            if (pt.owner === "blue") {
              pt.progress = Math.min(100, pt.progress + 20);
            } else {
              pt.progress = Math.max(0, pt.progress - 25);
              if (pt.progress === 0) pt.owner = "blue";
            }
          }

          if (pt.progress >= 100 && pt.owner === "red") {
            matchData.teamScores.red += 1;
          } else if (pt.progress >= 100 && pt.owner === "blue") {
            matchData.teamScores.blue += 1;
          }
        }
      }

      if (matchData.timeRemaining <= 0) {
        matchData.matchState = "ended";
        logger.info("match has ended!");

        // start end of match two card map vote
        const voteOptions = pickVoteMaps(envValid.NODE_ENV === "production");
        mapVotes.clear();
        matchData.mapVote = {
          active: true,
          options: voteOptions,
          counts: { [voteOptions[0]]: 0, [voteOptions[1]]: 0 },
          timeRemaining: 10,
        };

        // flush completed match stats atomically for authenticated players
        const nowMs = Date.now();
        const winnerTeam =
          matchData.mode === "ffa" || matchData.mode === "gun_game"
            ? (Array.from(players.values()).sort((a, b) => b.kills - a.kills)[0]
                ?.team ?? "none")
            : matchData.teamScores.red > matchData.teamScores.blue
              ? "red"
              : matchData.teamScores.blue > matchData.teamScores.red
                ? "blue"
                : "none";
        const participants = Array.from(players.values())
          .filter((p) => Boolean(p.userId))
          .map((p) => ({
            userId: p.userId as string,
            team: p.team,
            kills: p.kills,
            deaths: p.deaths,
            shotsFired: p.matchShotsFired,
            shotsHit: p.matchShotsHit,
            damageDealt: p.matchDamageDealt,
            playtimeSeconds: Math.max(
              0,
              Math.round((nowMs - p.matchJoinedAt) / 1000),
            ),
            weaponDeltas: {
              assaultRifle: { ...p.matchWeaponStats.assaultRifle },
              pistol: { ...p.matchWeaponStats.pistol },
              burstRifle: { ...p.matchWeaponStats.burstRifle },
            },
          }));
        const durationSeconds = 240;

        if (participants.length > 0) {
          recordMatchResults({
            mode: matchData.mode,
            redScore: matchData.teamScores.red,
            blueScore: matchData.teamScores.blue,
            winnerTeam,
            durationSeconds,
            participants,
          }).catch((err) => {
            logger.error({ err }, "failed to persist match career stats");
          });
        }

        // wait for map vote window then restart on winning map
        if (matchResetTimer) {
          clearTimeout(matchResetTimer);
        }
        matchResetTimer = setTimeout(() => {
          matchResetTimer = null;
          // pick map with most votes defaulting to first option
          const [optA, optB] = matchData.mapVote.options;
          const votesA = matchData.mapVote.counts[optA] ?? 0;
          const votesB = matchData.mapVote.counts[optB] ?? 0;
          const winnerMapId = votesB > votesA ? optB : optA;
          loadMapColliders(winnerMapId);
          matchData.mapVote.active = false;
          matchData.mapVote.timeRemaining = 0;
          mapVotes.clear();
          // double check if everyone left during the scoreboard screen
          matchData.matchState = players.size > 0 ? "playing" : "waiting";
          matchData.timeRemaining = 240;
          matchData.teamScores = { red: 0, blue: 0 };

          const modes: (typeof GAME_MODE_IDS)[number][] = [...GAME_MODE_IDS];
          matchData.mode = modes[Math.floor(Math.random() * modes.length)];
          logger.info(
            `server selected new mode: ${matchData.mode.toUpperCase()}`,
          );

          // reset all players' stats and health for the new match
          players.forEach((p) => {
            if (p.reloadTimer) {
              clearTimeout(p.reloadTimer);
              p.reloadTimer = null;
            }
            if (p.respawnTimer) {
              clearTimeout(p.respawnTimer);
              p.respawnTimer = null;
            }
            p.kills = 0;
            p.deaths = 0;
            p.health = 100;
            p.isDead = false;
            p.isReloading = false;
            p.matchJoinedAt = Date.now();
            p.matchShotsFired = 0;
            p.matchShotsHit = 0;
            p.matchDamageDealt = 0;
            p.matchWeaponStats = {
              assaultRifle: {
                kills: 0,
                shotsFired: 0,
                shotsHit: 0,
                damageDealt: 0,
              },
              pistol: { kills: 0, shotsFired: 0, shotsHit: 0, damageDealt: 0 },
              burstRifle: {
                kills: 0,
                shotsFired: 0,
                shotsHit: 0,
                damageDealt: 0,
              },
            };
            p.input = {
              forward: false,
              backward: false,
              left: false,
              right: false,
              sprint: false,
              aiming: false,
            };
            p.magazines = {
              assaultRifle: WEAPONS.assaultRifle.magSize,
              pistol: WEAPONS.pistol.magSize,
              burstRifle: WEAPONS.burstRifle.magSize,
            };
            p.ammo = p.magazines[p.currentWeapon];

            // teleport everyone back to a proper team spawn point
            const occupied = Array.from(players.values()).filter(
            (pl) => pl !== p && !pl.isDead,
          );
          const newSpawn = getRandomSpawn(p.team, occupied, matchData.mapId);
            p.x = newSpawn.x;
            p.y = 10.0;
            p.z = newSpawn.z;
            p.body.setTranslation(
              {
                x: newSpawn.x,
                y: 10.0, // drop them from the sky again!
                z: newSpawn.z,
              },
              true,
            ); // 'true' wakes the body up if it went to sleep
            p.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
          });

          io.emit("match_reset");
          logger.info("new match started!");
        }, 10000);
      }
    }
  }, 1000);
}

// boot the server
startServer();
