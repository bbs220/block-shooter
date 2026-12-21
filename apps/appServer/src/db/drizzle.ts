import { drizzle } from "drizzle-orm/node-postgres";
import { pool } from "./pool.js";
import * as schema from "./schema.js";

// shared typed drizzle client backed by the existing neon pg pool
export const db = pool ? drizzle(pool, { schema }) : null;
