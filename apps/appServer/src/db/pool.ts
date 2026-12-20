import pg from "pg";
import { envValid } from "../utils/envValid.js";

const { Pool } = pg;

// shared pooled postgres connection for long running express and socket server
export const pool = envValid.NEON_DB_KEY
  ? new Pool({
      connectionString: envValid.NEON_DB_KEY,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
      ssl: envValid.NEON_DB_KEY.includes("localhost")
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
