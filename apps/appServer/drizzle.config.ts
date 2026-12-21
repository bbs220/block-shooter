import "dotenv/config";
import process from "node:process";
import { defineConfig } from "drizzle-kit";

// strip neon pooler suffix so drizzle kit runs migrations over direct connection
function getDirectUrl(): string {
  const raw = process.env.NEON_DB_KEY || "";
  if (!raw) return raw;
  try {
    const parsed = new URL(raw);
    parsed.hostname = parsed.hostname.replace("-pooler", "");
    return parsed.toString();
  } catch {
    return raw;
  }
}

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: getDirectUrl(),
  },
});
