import pg from "pg";
import { eq } from "drizzle-orm";
import {
  DEFAULT_PLAYER_SETTINGS,
  type PlayerSettings,
} from "@block-shooter/shared";
import { pool } from "./pool.js";
import { db } from "./drizzle.js";
import { playerSettings } from "./schema.js";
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

// create player_settings table idempotently over a direct connection
export async function runSettingsMigrations(): Promise<void> {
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
      CREATE TABLE IF NOT EXISTS player_settings (
        user_id TEXT PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
        sensitivity REAL NOT NULL DEFAULT ${DEFAULT_PLAYER_SETTINGS.sensitivity},
        fov INTEGER NOT NULL DEFAULT ${DEFAULT_PLAYER_SETTINGS.fov},
        master_volume REAL NOT NULL DEFAULT ${DEFAULT_PLAYER_SETTINGS.masterVolume},
        sfx_volume REAL NOT NULL DEFAULT ${DEFAULT_PLAYER_SETTINGS.sfxVolume},
        music_volume REAL NOT NULL DEFAULT ${DEFAULT_PLAYER_SETTINGS.musicVolume},
        show_controls BOOLEAN NOT NULL DEFAULT ${DEFAULT_PLAYER_SETTINGS.showControls},
        crosshair_color TEXT NOT NULL DEFAULT '${DEFAULT_PLAYER_SETTINGS.crosshairColor}',
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
  } finally {
    await migrationPool.end();
  }
}

// load persisted settings for a user or return defaults
export async function getPlayerSettings(
  userId: string,
): Promise<PlayerSettings> {
  if (!db) return { ...DEFAULT_PLAYER_SETTINGS };

  const [row] = await db
    .select({
      sensitivity: playerSettings.sensitivity,
      fov: playerSettings.fov,
      masterVolume: playerSettings.masterVolume,
      sfxVolume: playerSettings.sfxVolume,
      musicVolume: playerSettings.musicVolume,
      showControls: playerSettings.showControls,
      crosshairColor: playerSettings.crosshairColor,
    })
    .from(playerSettings)
    .where(eq(playerSettings.userId, userId))
    .limit(1);

  if (!row) return { ...DEFAULT_PLAYER_SETTINGS };
  return row;
}

// upsert validated settings for a user
export async function upsertPlayerSettings(
  userId: string,
  settings: PlayerSettings,
): Promise<PlayerSettings> {
  if (!db) return settings;

  await db
    .insert(playerSettings)
    .values({
      userId,
      sensitivity: settings.sensitivity,
      fov: settings.fov,
      masterVolume: settings.masterVolume,
      sfxVolume: settings.sfxVolume,
      musicVolume: settings.musicVolume,
      showControls: settings.showControls,
      crosshairColor: settings.crosshairColor,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: playerSettings.userId,
      set: {
        sensitivity: settings.sensitivity,
        fov: settings.fov,
        masterVolume: settings.masterVolume,
      sfxVolume: settings.sfxVolume,
      musicVolume: settings.musicVolume,
        showControls: settings.showControls,
        crosshairColor: settings.crosshairColor,
        updatedAt: new Date(),
      },
    });

  return settings;
}

// update user display callsign
export async function updatePlayerCallsign(
  userId: string,
  callsign: string,
): Promise<void> {
  if (!pool) return;
  await pool.query(
    `UPDATE "user" SET name = $1, "updatedAt" = NOW() WHERE id = $2`,
    [callsign, userId],
  );
}
