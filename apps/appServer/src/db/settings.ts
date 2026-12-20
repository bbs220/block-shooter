import pg from "pg";
import {
  DEFAULT_PLAYER_SETTINGS,
  type PlayerSettings,
} from "@block-shooter/shared";
import { pool } from "./pool.js";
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
        show_controls BOOLEAN NOT NULL DEFAULT ${DEFAULT_PLAYER_SETTINGS.showControls},
        crosshair_color TEXT NOT NULL DEFAULT '${DEFAULT_PLAYER_SETTINGS.crosshairColor}',
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
  } finally {
    await migrationPool.end();
  }
}

type PlayerSettingsRow = {
  sensitivity: number;
  fov: number;
  master_volume: number;
  show_controls: boolean;
  crosshair_color: string;
};

// load persisted settings for a user or return defaults
export async function getPlayerSettings(
  userId: string,
): Promise<PlayerSettings> {
  if (!pool) return { ...DEFAULT_PLAYER_SETTINGS };

  const result = await pool.query<PlayerSettingsRow>(
    `SELECT sensitivity, fov, master_volume, show_controls, crosshair_color
     FROM player_settings
     WHERE user_id = $1`,
    [userId],
  );

  const row = result.rows[0];
  if (!row) return { ...DEFAULT_PLAYER_SETTINGS };

  return {
    sensitivity: Number(row.sensitivity),
    fov: Number(row.fov),
    masterVolume: Number(row.master_volume),
    showControls: Boolean(row.show_controls),
    crosshairColor: row.crosshair_color,
  };
}

// upsert validated settings for a user
export async function upsertPlayerSettings(
  userId: string,
  settings: PlayerSettings,
): Promise<PlayerSettings> {
  if (!pool) return settings;

  await pool.query(
    `INSERT INTO player_settings (
       user_id, sensitivity, fov, master_volume, show_controls, crosshair_color, updated_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, NOW())
     ON CONFLICT (user_id) DO UPDATE SET
       sensitivity = EXCLUDED.sensitivity,
       fov = EXCLUDED.fov,
       master_volume = EXCLUDED.master_volume,
       show_controls = EXCLUDED.show_controls,
       crosshair_color = EXCLUDED.crosshair_color,
       updated_at = NOW()`,
    [
      userId,
      settings.sensitivity,
      settings.fov,
      settings.masterVolume,
      settings.showControls,
      settings.crosshairColor,
    ],
  );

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
