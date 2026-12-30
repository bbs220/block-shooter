import pg from "pg";
import crypto from "crypto";
import { desc, eq, sql } from "drizzle-orm";
import type {
  CareerResponse,
  GameMode,
  LeaderboardEntry,
  LeaderboardResponse,
  TeamType,
  WeaponId,
} from "@block-shooter/shared";
import { db } from "./drizzle.js";
import { pool } from "./pool.js";
import { matches, matchParticipants, playerStats, weaponStats } from "./schema.js";
import { envValid } from "../utils/envValid.js";

// derive direct unpooled neon url for schema migrations
function getDirectConnectionString(): string | null {
  if (!envValid.NEON_DB_KEY) return null;
  try {
    const parsed = new URL(envValid.NEON_DB_KEY);
    parsed.hostname = parsed.hostname.replace("-pooler", "");
    return parsed.toString();
  } catch {
    return envValid.NEON_DB_KEY;
  }
}

// create career and match history tables idempotently over direct connection
export async function runCareerMigrations(): Promise<void> {
  const directUrl = getDirectConnectionString();
  if (!directUrl) return;

  const migrationPool = new pg.Pool({
    connectionString: directUrl,
    max: 1,
    ssl: directUrl.includes("localhost")
      ? undefined
      : { rejectUnauthorized: true },
  });

  try {
    await migrationPool.query(`
      CREATE TABLE IF NOT EXISTS player_stats (
        user_id TEXT PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
        kills INTEGER NOT NULL DEFAULT 0,
        elims INTEGER NOT NULL DEFAULT 0,
        deaths INTEGER NOT NULL DEFAULT 0,
        wins INTEGER NOT NULL DEFAULT 0,
        losses INTEGER NOT NULL DEFAULT 0,
        matches_played INTEGER NOT NULL DEFAULT 0,
        shots_fired INTEGER NOT NULL DEFAULT 0,
        shots_hit INTEGER NOT NULL DEFAULT 0,
        damage_dealt INTEGER NOT NULL DEFAULT 0,
        playtime_seconds INTEGER NOT NULL DEFAULT 0,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS weapon_stats (
        user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
        weapon_id TEXT NOT NULL,
        kills INTEGER NOT NULL DEFAULT 0,
        shots_fired INTEGER NOT NULL DEFAULT 0,
        shots_hit INTEGER NOT NULL DEFAULT 0,
        damage_dealt INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (user_id, weapon_id)
      );

      CREATE TABLE IF NOT EXISTS matches (
        id TEXT PRIMARY KEY,
        mode TEXT NOT NULL,
        red_score INTEGER NOT NULL DEFAULT 0,
        blue_score INTEGER NOT NULL DEFAULT 0,
        winner_team TEXT NOT NULL,
        duration_seconds INTEGER NOT NULL DEFAULT 0,
        ended_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS match_participants (
        match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
        team TEXT NOT NULL,
        kills INTEGER NOT NULL DEFAULT 0,
        deaths INTEGER NOT NULL DEFAULT 0,
        damage_dealt INTEGER NOT NULL DEFAULT 0,
        shots_fired INTEGER NOT NULL DEFAULT 0,
        shots_hit INTEGER NOT NULL DEFAULT 0,
        won BOOLEAN NOT NULL DEFAULT FALSE,
        PRIMARY KEY (match_id, user_id)
      );

      CREATE INDEX IF NOT EXISTS idx_match_participants_user
        ON match_participants (user_id);
    `);
  } finally {
    await migrationPool.end();
  }
}

export type WeaponMatchDelta = {
  kills: number;
  shotsFired: number;
  shotsHit: number;
  damageDealt: number;
};

export type MatchParticipantFlush = {
  userId: string;
  team: "red" | "blue";
  kills: number;
  elims?: number;
  deaths: number;
  shotsFired: number;
  shotsHit: number;
  damageDealt: number;
  playtimeSeconds: number;
  weaponDeltas: Record<WeaponId, WeaponMatchDelta>;
};

export type MatchFlushPayload = {
  mode: string;
  redScore: number;
  blueScore: number;
  winnerTeam: TeamType;
  durationSeconds: number;
  participants: MatchParticipantFlush[];
};

// persist match summary and aggregate career stats atomically
export async function recordMatchResults(
  payload: MatchFlushPayload,
): Promise<void> {
  if (!db || payload.participants.length === 0) return;

  const matchId = crypto.randomUUID();
  const endedAt = new Date();

  await db.transaction(async (tx) => {
    await tx.insert(matches).values({
      id: matchId,
      mode: payload.mode,
      redScore: payload.redScore,
      blueScore: payload.blueScore,
      winnerTeam: payload.winnerTeam,
      durationSeconds: Math.max(0, Math.round(payload.durationSeconds)),
      endedAt,
    });

    for (const p of payload.participants) {
      const won =
        payload.winnerTeam !== "none" && p.team === payload.winnerTeam;
      const lost =
        payload.winnerTeam !== "none" && p.team !== payload.winnerTeam;

      await tx.insert(matchParticipants).values({
        matchId,
        userId: p.userId,
        team: p.team,
        kills: p.kills,
        deaths: p.deaths,
        damageDealt: p.damageDealt,
        shotsFired: p.shotsFired,
        shotsHit: p.shotsHit,
        won,
      });

      const elims = p.elims ?? 0;
      await tx
        .insert(playerStats)
        .values({
          userId: p.userId,
          kills: p.kills,
          elims,
          deaths: p.deaths,
          wins: won ? 1 : 0,
          losses: lost ? 1 : 0,
          matchesPlayed: 1,
          shotsFired: p.shotsFired,
          shotsHit: p.shotsHit,
          damageDealt: p.damageDealt,
          playtimeSeconds: Math.max(0, Math.round(p.playtimeSeconds)),
          updatedAt: endedAt,
        })
        .onConflictDoUpdate({
          target: playerStats.userId,
          set: {
            kills: sql`${playerStats.kills} + ${p.kills}`,
            elims: sql`${playerStats.elims} + ${elims}`,
            deaths: sql`${playerStats.deaths} + ${p.deaths}`,
            wins: sql`${playerStats.wins} + ${won ? 1 : 0}`,
            losses: sql`${playerStats.losses} + ${lost ? 1 : 0}`,
            matchesPlayed: sql`${playerStats.matchesPlayed} + 1`,
            shotsFired: sql`${playerStats.shotsFired} + ${p.shotsFired}`,
            shotsHit: sql`${playerStats.shotsHit} + ${p.shotsHit}`,
            damageDealt: sql`${playerStats.damageDealt} + ${p.damageDealt}`,
            playtimeSeconds: sql`${playerStats.playtimeSeconds} + ${Math.max(0, Math.round(p.playtimeSeconds))}`,
            updatedAt: endedAt,
          },
        });

      const weaponIds: WeaponId[] = ["assaultRifle", "pistol", "burstRifle"];
      for (const weaponId of weaponIds) {
        const w = p.weaponDeltas[weaponId];
        if (
          !w ||
          (w.kills === 0 &&
            w.shotsFired === 0 &&
            w.shotsHit === 0 &&
            w.damageDealt === 0)
        ) {
          continue;
        }

        await tx
          .insert(weaponStats)
          .values({
            userId: p.userId,
            weaponId,
            kills: w.kills,
            shotsFired: w.shotsFired,
            shotsHit: w.shotsHit,
            damageDealt: w.damageDealt,
          })
          .onConflictDoUpdate({
            target: [weaponStats.userId, weaponStats.weaponId],
            set: {
              kills: sql`${weaponStats.kills} + ${w.kills}`,
              shotsFired: sql`${weaponStats.shotsFired} + ${w.shotsFired}`,
              shotsHit: sql`${weaponStats.shotsHit} + ${w.shotsHit}`,
              damageDealt: sql`${weaponStats.damageDealt} + ${w.damageDealt}`,
            },
          });
      }
    }
  });
}

// load lifetime career summary weapon breakdown and recent twenty matches
export async function getPlayerCareer(userId: string): Promise<CareerResponse> {
  const emptySummary = {
    kills: 0,
    elims: 0,
    deaths: 0,
    wins: 0,
    losses: 0,
    matchesPlayed: 0,
    shotsFired: 0,
    shotsHit: 0,
    damageDealt: 0,
    playtimeSeconds: 0,
  };

  if (!db) {
    return { summary: emptySummary, weapons: [], recentMatches: [] };
  }

  const [summaryRow] = await db
    .select({
      kills: playerStats.kills,
      elims: playerStats.elims,
      deaths: playerStats.deaths,
      wins: playerStats.wins,
      losses: playerStats.losses,
      matchesPlayed: playerStats.matchesPlayed,
      shotsFired: playerStats.shotsFired,
      shotsHit: playerStats.shotsHit,
      damageDealt: playerStats.damageDealt,
      playtimeSeconds: playerStats.playtimeSeconds,
    })
    .from(playerStats)
    .where(eq(playerStats.userId, userId))
    .limit(1);

  const weaponRows = await db
    .select({
      weaponId: weaponStats.weaponId,
      kills: weaponStats.kills,
      shotsFired: weaponStats.shotsFired,
      shotsHit: weaponStats.shotsHit,
      damageDealt: weaponStats.damageDealt,
    })
    .from(weaponStats)
    .where(eq(weaponStats.userId, userId))
    .orderBy(desc(weaponStats.kills));

  const recentRows = await db
    .select({
      matchId: matches.id,
      mode: matches.mode,
      team: matchParticipants.team,
      redScore: matches.redScore,
      blueScore: matches.blueScore,
      winnerTeam: matches.winnerTeam,
      kills: matchParticipants.kills,
      deaths: matchParticipants.deaths,
      damageDealt: matchParticipants.damageDealt,
      shotsFired: matchParticipants.shotsFired,
      shotsHit: matchParticipants.shotsHit,
      won: matchParticipants.won,
      durationSeconds: matches.durationSeconds,
      endedAt: matches.endedAt,
    })
    .from(matchParticipants)
    .innerJoin(matches, eq(matchParticipants.matchId, matches.id))
    .where(eq(matchParticipants.userId, userId))
    .orderBy(desc(matches.endedAt))
    .limit(20);

  return {
    summary: summaryRow ?? emptySummary,
    weapons: weaponRows.map((row) => ({
      ...row,
      weaponId: row.weaponId as WeaponId,
    })),
    recentMatches: recentRows.map((row) => ({
      ...row,
      mode: row.mode as GameMode,
      team: row.team as TeamType,
      winnerTeam: row.winnerTeam as TeamType,
      endedAt: row.endedAt.toISOString(),
    })),
  };
}

let leaderboardCache: {
  expiresAt: number;
  limit: number;
  data: LeaderboardResponse;
} | null = null;

// load top players ordered by kills with thirty second in memory cache
export async function getLeaderboard(
  limit: number = 50,
): Promise<LeaderboardResponse> {
  const safeLimit = Math.min(100, Math.max(1, Math.floor(limit)));
  const now = Date.now();

  if (
    leaderboardCache &&
    leaderboardCache.expiresAt > now &&
    leaderboardCache.limit >= safeLimit
  ) {
    return {
      ...leaderboardCache.data,
      entries: leaderboardCache.data.entries.slice(0, safeLimit),
    };
  }

  if (!pool) {
    return { entries: [], updatedAt: new Date().toISOString() };
  }

  const result = await pool.query<{
    user_id: string;
    name: string;
    is_anonymous: boolean;
    kills: number;
    deaths: number;
    wins: number;
    losses: number;
    matches_played: number;
    shots_fired: number;
    shots_hit: number;
    damage_dealt: number;
    playtime_seconds: number;
  }>(
    `SELECT
       ps.user_id,
       u.name,
       COALESCE(u."isAnonymous", FALSE) AS is_anonymous,
       ps.kills,
       ps.deaths,
       ps.wins,
       ps.losses,
       ps.matches_played,
       ps.shots_fired,
       ps.shots_hit,
       ps.damage_dealt,
       ps.playtime_seconds
     FROM player_stats ps
     INNER JOIN "user" u ON u.id = ps.user_id
     WHERE ps.matches_played > 0
     ORDER BY ps.kills DESC, ps.wins DESC, ps.deaths ASC
     LIMIT $1`,
    [safeLimit],
  );

  const entries: LeaderboardEntry[] = result.rows.map((row, idx) => ({
    rank: idx + 1,
    userId: row.user_id,
    callsign: row.name,
    isAnonymous: Boolean(row.is_anonymous),
    kills: Number(row.kills),
    deaths: Number(row.deaths),
    wins: Number(row.wins),
    losses: Number(row.losses),
    matchesPlayed: Number(row.matches_played),
    shotsFired: Number(row.shots_fired),
    shotsHit: Number(row.shots_hit),
    damageDealt: Number(row.damage_dealt),
    playtimeSeconds: Number(row.playtime_seconds),
  }));

  const data: LeaderboardResponse = {
    entries,
    updatedAt: new Date().toISOString(),
  };

  leaderboardCache = {
    expiresAt: now + 30_000,
    limit: safeLimit,
    data,
  };

  return data;
}
