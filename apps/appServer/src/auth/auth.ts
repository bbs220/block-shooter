import { betterAuth } from "better-auth";
import { anonymous } from "better-auth/plugins";
import { getMigrations } from "better-auth/db/migration";
import crypto from "crypto";
import pg from "pg";
import { pool } from "../db/pool.js";
import { envValid } from "../utils/envValid.js";
import { getRandomName } from "../utils/helpers.js";

const isProd = envValid.NODE_ENV === "production";

const baseURL =
  envValid.BETTER_AUTH_URL ||
  (isProd
    ? "https://project-block-shooter.onrender.com"
    : `http://localhost:${envValid.PORT}`);

// use configured secret or ephemeral fallback in development only
const authSecret =
  envValid.BETTER_AUTH_SECRET ||
  (isProd ? undefined : crypto.randomBytes(32).toString("hex"));

const extraOrigins = envValid.CORS_ORIGIN
  ? envValid.CORS_ORIGIN.split(",").map((origin) => origin.trim())
  : [];

const trustedOrigins = Array.from(
  new Set([
    baseURL,
    ...(!isProd ? ["http://localhost:5173"] : []),
    ...extraOrigins,
  ]),
);

// derive direct unpooled neon url for schema migrations
function getDirectConnectionString(): string | null {
  if (!envValid.NEON_DB_KEY) return null;
  try {
    const parsed = new URL(envValid.NEON_DB_KEY);
    parsed.hostname = parsed.hostname.replace("-pooler", "");
    const sslMode = parsed.searchParams.get("sslmode");
    if (sslMode === "require" || sslMode === "prefer" || sslMode === "verify-ca") {
      parsed.searchParams.set("sslmode", "verify-full");
    }
    return parsed.toString();
  } catch {
    return envValid.NEON_DB_KEY;
  }
}

// better auth instance backed by shared neon postgres pool
export const auth = pool
  ? betterAuth({
      database: pool,
      secret: authSecret,
      baseURL,
      trustedOrigins,
      advanced: {
        ipAddress: {
          ipAddressHeaders: ["x-forwarded-for", "cf-connecting-ip"],
        },
      },
      emailAndPassword: {
        enabled: true,
      },
      plugins: [
        anonymous({
          generateName: () => getRandomName(),
        }),
      ],
    })
  : null;

// run idempotent better auth schema migrations over a direct connection
export async function runAuthMigrations(): Promise<void> {
  if (!auth) return;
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
    const { runMigrations } = await getMigrations({
      ...auth.options,
      database: migrationPool,
    });
    await runMigrations();
  } finally {
    await migrationPool.end();
  }
}

// delete anonymous guest users inactive for the specified number of days
export async function cleanupInactiveAnonymousUsers(
  inactiveDays: number = 7,
): Promise<number> {
  if (!pool) return 0;

  const result = await pool.query(
    `DELETE FROM "user" u
     WHERE u."isAnonymous" = TRUE
       AND COALESCE(
         (SELECT MAX(s."updatedAt") FROM "session" s WHERE s."userId" = u.id),
         u."updatedAt"
       ) < NOW() - ($1::int * INTERVAL '1 day')`,
    [inactiveDays],
  );

  return result.rowCount ?? 0;
}
