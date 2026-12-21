import pg from "pg";
import { envValid } from "../utils/envValid.js";

const { Pool } = pg;

// upgrade legacy sslmode aliases to verify full to silence pg warning
function normalizeConnectionString(raw: string): string {
  try {
    const parsed = new URL(raw);
    const sslMode = parsed.searchParams.get("sslmode");
    if (sslMode === "require" || sslMode === "prefer" || sslMode === "verify-ca") {
      parsed.searchParams.set("sslmode", "verify-full");
    }
    return parsed.toString();
  } catch {
    return raw;
  }
}

const connectionString = envValid.NEON_DB_KEY
  ? normalizeConnectionString(envValid.NEON_DB_KEY)
  : null;

// shared pooled postgres connection for long running express and socket server
export const pool = connectionString
  ? new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
      ssl: connectionString.includes("localhost")
        ? undefined
        : { rejectUnauthorized: true },
    })
  : null;

// verify database connectivity without exposing credentials
export async function checkDbConnection(): Promise<boolean> {
  if (!pool) return false;
  await pool.query("SELECT 1");
  return true;
}

// close postgres pool cleanly during graceful shutdown
export async function closeDbPool(): Promise<void> {
  if (!pool) return;
  await pool.end();
}
