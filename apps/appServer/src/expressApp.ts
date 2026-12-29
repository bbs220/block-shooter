import express, { Request, Response, NextFunction } from "express";
import path from "path";
import { fileURLToPath } from "url";
import compression from "compression";
import { fromNodeHeaders, toNodeHandler } from "better-auth/node";
import { z } from "zod";
import {
  CLIENT_ROUTES,
  DEFAULT_PLAYER_SETTINGS,
  GAME_MODE_IDS,
  MAPS,
  PROD_MAP_IDS,
  ROOM_LIMITS,
  ROOM_REGIONS,
  SETTINGS_LIMITS,
} from "@block-shooter/shared";
import { auth } from "./auth/auth.js";
import { checkDbConnection, pool } from "./db/pool.js";
import {
  getPlayerSettings,
  updatePlayerCallsign,
  upsertPlayerSettings,
} from "./db/settings.js";
import { getLeaderboard, getPlayerCareer } from "./db/career.js";
import { getPlayerLoadout, upsertPlayerLoadout } from "./db/loadout.js";
import {
  createRoom,
  getRoomSummary,
  listPublicRooms,
} from "./state/roomManager.js";
import { envValid } from "./utils/envValid.js";

const updateSettingsSchema = z.object({
  callsign: z
    .string()
    .trim()
    .min(SETTINGS_LIMITS.CALLSIGN_MIN)
    .max(SETTINGS_LIMITS.CALLSIGN_MAX)
    .optional(),
  settings: z.object({
    sensitivity: z
      .number()
      .finite()
      .min(SETTINGS_LIMITS.SENSITIVITY_MIN)
      .max(SETTINGS_LIMITS.SENSITIVITY_MAX),
    fov: z
      .number()
      .int()
      .min(SETTINGS_LIMITS.FOV_MIN)
      .max(SETTINGS_LIMITS.FOV_MAX),
    masterVolume: z
      .number()
      .finite()
      .min(SETTINGS_LIMITS.VOLUME_MIN)
      .max(SETTINGS_LIMITS.VOLUME_MAX),
    sfxVolume: z
      .number()
      .finite()
      .min(SETTINGS_LIMITS.VOLUME_MIN)
      .max(SETTINGS_LIMITS.VOLUME_MAX)
      .default(DEFAULT_PLAYER_SETTINGS.sfxVolume),
    musicVolume: z
      .number()
      .finite()
      .min(SETTINGS_LIMITS.VOLUME_MIN)
      .max(SETTINGS_LIMITS.VOLUME_MAX)
      .default(DEFAULT_PLAYER_SETTINGS.musicVolume),
    showControls: z.boolean(),
    crosshairColor: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/),
  }),
});

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const expressApp = express();

expressApp.use(compression());

// Security and discovery headers middleware
expressApp.use((req: Request, res: Response, next: NextFunction) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
  res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' 'unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: https: blob:; media-src 'self' data: https: blob:; connect-src 'self' blob: data: ws: wss: https:; worker-src 'self' blob:; child-src 'self' blob:; frame-ancestors 'self'; upgrade-insecure-requests;",
  );
  res.setHeader("X-Robots-Tag", "index, follow");
  res.setHeader(
    "Link",
    '</llms.txt>; rel="help", </sitemap.xml>; rel="sitemap"',
  );
  next();
});

// allow credentialed auth requests from local vite dev server
if (envValid.NODE_ENV !== "production") {
  expressApp.use("/api", (req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (origin === "http://localhost:5173") {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Access-Control-Allow-Credentials", "true");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
      if (req.method === "OPTIONS") {
        res.status(204).end();
        return;
      }
    }
    next();
  });
}

// mount better auth before json body parsing so raw bodies remain intact
if (auth) {
  expressApp.all("/api/auth/{*splat}", toNodeHandler(auth));
}

// return active authenticated or anonymous session
expressApp.get("/api/me", async (req: Request, res: Response) => {
  if (!auth) {
    res.status(503).json({ error: "auth unavailable" });
    return;
  }

  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session) {
      res.status(401).json({ user: null, session: null });
      return;
    }

    res.status(200).json(session);
  } catch {
    res.status(500).json({ error: "failed to read session" });
  }
});

// delete authenticated account and cascade sessions and credentials
expressApp.delete("/api/account", async (req: Request, res: Response) => {
  if (!auth || !pool) {
    res.status(503).json({ error: "auth unavailable" });
    return;
  }

  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session?.user?.id) {
      res.status(401).json({ error: "unauthorized" });
      return;
    }

    await pool.query('DELETE FROM "user" WHERE id = $1', [session.user.id]);
    res.status(200).json({ ok: true });
  } catch {
    res.status(500).json({ error: "failed to delete account" });
  }
});

// load authenticated player profile and persisted settings
expressApp.get("/api/settings", async (req: Request, res: Response) => {
  if (!auth) {
    res.status(503).json({ error: "auth unavailable" });
    return;
  }

  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });
    if (!session?.user?.id) {
      res.status(401).json({ error: "unauthorized" });
      return;
    }

    const settings = await getPlayerSettings(session.user.id);
    const isAnonymous = Boolean(
      "isAnonymous" in session.user &&
        (session.user as { isAnonymous?: boolean }).isAnonymous,
    );
    res.status(200).json({
      callsign: session.user.name,
      isAnonymous,
      settings,
    });
  } catch {
    res.status(500).json({ error: "failed to load settings" });
  }
});

// persist validated player settings and optional callsign
expressApp.put(
  "/api/settings",
  express.json(),
  async (req: Request, res: Response) => {
    if (!auth) {
      res.status(503).json({ error: "auth unavailable" });
      return;
    }

    try {
      const session = await auth.api.getSession({
        headers: fromNodeHeaders(req.headers),
      });
      if (!session?.user?.id) {
        res.status(401).json({ error: "unauthorized" });
        return;
      }

      const parsed = updateSettingsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "invalid settings payload" });
        return;
      }

      const saved = await upsertPlayerSettings(
        session.user.id,
        parsed.data.settings,
      );

      let callsign = session.user.name;
      if (parsed.data.callsign && parsed.data.callsign !== session.user.name) {
        await updatePlayerCallsign(session.user.id, parsed.data.callsign);
        callsign = parsed.data.callsign;
      }

      const isAnonymous = Boolean(
        "isAnonymous" in session.user &&
          (session.user as { isAnonymous?: boolean }).isAnonymous,
      );

      res.status(200).json({
        callsign,
        isAnonymous,
        settings: saved,
      });
    } catch {
      res.status(500).json({ error: "failed to save settings" });
    }
  },
);

// check whether a better auth user is an anonymous guest
const isAnonymousUser = (user: unknown): boolean =>
  Boolean(
    user &&
      typeof user === "object" &&
      "isAnonymous" in user &&
      (user as { isAnonymous?: boolean }).isAnonymous,
  );

// load authenticated player career stats weapon breakdown and match history
const loadoutBodySchema = z.object({
  primary: z.enum(["assaultRifle", "pistol", "burstRifle"]).default("assaultRifle"),
  secondary: z.enum(["assaultRifle", "pistol", "burstRifle"]).default("pistol"),
  primaryBlueprint: z.string().nullish(),
  secondaryBlueprint: z.string().nullish(),
  weaponSkin: z.string().min(1).max(64).default("skin_matte"),
  visor: z.string().min(1).max(64).default("visor_white"),
  callingCard: z.string().min(1).max(64).default("card_rookie"),
});

expressApp.get("/api/loadout", async (req: Request, res: Response) => {
  if (!auth) {
    res.status(503).json({ error: "auth unavailable" });
    return;
  }
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });
    if (!session?.user?.id) {
      res.status(401).json({ error: "unauthorized" });
      return;
    }
    if (isAnonymousUser(session.user)) {
      res.status(403).json({ error: "account required" });
      return;
    }
    const loadout = await getPlayerLoadout(session.user.id);
    res.status(200).json({ loadout });
  } catch {
    res.status(500).json({ error: "failed to load loadout" });
  }
});

expressApp.put("/api/loadout", async (req: Request, res: Response) => {
  if (!auth) {
    res.status(503).json({ error: "auth unavailable" });
    return;
  }
  const parsed = loadoutBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "invalid loadout payload" });
    return;
  }
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });
    if (!session?.user?.id) {
      res.status(401).json({ error: "unauthorized" });
      return;
    }
    if (isAnonymousUser(session.user)) {
      res.status(403).json({ error: "account required" });
      return;
    }
    const saved = await upsertPlayerLoadout(session.user.id, {
      ...parsed.data,
      primaryBlueprint: parsed.data.primaryBlueprint ?? undefined,
      secondaryBlueprint: parsed.data.secondaryBlueprint ?? undefined,
    });
    res.status(200).json({ loadout: saved });
  } catch {
    res.status(500).json({ error: "failed to save loadout" });
  }
});

expressApp.get("/api/career", async (req: Request, res: Response) => {
  if (!auth) {
    res.status(503).json({ error: "auth unavailable" });
    return;
  }

  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });
    if (!session?.user?.id) {
      res.status(401).json({ error: "unauthorized" });
      return;
    }
    if (isAnonymousUser(session.user)) {
      res.status(403).json({ error: "account required" });
      return;
    }

    const career = await getPlayerCareer(session.user.id);
    res.status(200).json(career);
  } catch {
    res.status(500).json({ error: "failed to load career stats" });
  }
});

// global leaderboard ordered by kills and wins restricted to real accounts
expressApp.get("/api/leaderboards", async (req: Request, res: Response) => {
  if (!auth) {
    res.status(503).json({ error: "auth unavailable" });
    return;
  }

  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });
    if (!session?.user?.id) {
      res.status(401).json({ error: "unauthorized" });
      return;
    }
    if (isAnonymousUser(session.user)) {
      res.status(403).json({ error: "account required" });
      return;
    }

    const rawLimit = Number(req.query.limit);
    const limit = Number.isFinite(rawLimit) ? rawLimit : 50;
    const data = await getLeaderboard(limit);
    res.status(200).json(data);
  } catch {
    res.status(500).json({ error: "failed to load leaderboards" });
  }
});

// public lobby room list
expressApp.get("/api/rooms", (_req: Request, res: Response) => {
  res.status(200).json({ rooms: listPublicRooms() });
});

// look up a room by code
expressApp.get("/api/rooms/:code", (req: Request, res: Response) => {
  const room = getRoomSummary(String(req.params.code || ""));
  if (!room) {
    res.status(404).json({ error: "room not found" });
    return;
  }
  res.status(200).json({ room });
});

const allowedMapIds =
  envValid.NODE_ENV === "production"
    ? (PROD_MAP_IDS as readonly string[])
    : Object.keys(MAPS);

const createRoomSchema = z.object({
  name: z.string().trim().min(ROOM_LIMITS.NAME_MIN).max(ROOM_LIMITS.NAME_MAX),
  isPrivate: z.boolean(),
  region: z.enum(ROOM_REGIONS),
  mode: z.enum(GAME_MODE_IDS).default("tdm"),
  bots: z.number().int().min(0).max(ROOM_LIMITS.MAX_BOTS).default(0),
  mapId: z
    .string()
    .refine((id) => allowedMapIds.includes(id), {
      message: "invalid map id",
    })
    .default("courtyard"),
});

// create a custom public or private room
expressApp.post(
  "/api/rooms",
  express.json(),
  async (req: Request, res: Response) => {
    const parsed = createRoomSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "invalid room payload" });
      return;
    }

    let hostName = "Host";
    if (auth) {
      try {
        const session = await auth.api.getSession({
          headers: fromNodeHeaders(req.headers),
        });
        if (session?.user?.name) hostName = session.user.name;
      } catch {
        hostName = "Host";
      }
    }

    const room = createRoom({
      name: parsed.data.name,
      isPrivate: parsed.data.isPrivate,
      region: parsed.data.region,
      mapId: parsed.data.mapId,
      mode: parsed.data.mode,
      bots: parsed.data.bots,
      hostName,
    });
    if (!room) {
      res.status(429).json({ error: "room limit reached" });
      return;
    }

    res.status(201).json({ room });
  },
);

// health endpoint verifying live postgres connectivity
expressApp.get("/api/health", async (_req: Request, res: Response) => {
  try {
    const dbConnected = await checkDbConnection();
    res.status(dbConnected ? 200 : 503).json({
      ok: dbConnected,
      db: dbConnected ? "connected" : "unconfigured",
    });
  } catch {
    res.status(503).json({
      ok: false,
      db: "error",
    });
  }
});

// only serve the static client files when running in production.
// in development, the Vite dev server handles the frontend.
if (process.env.NODE_ENV === "production") {
  // serve the actual game
  const clientDistPath = path.join(__dirname, "../../appClient/dist");

  expressApp.use(
    express.static(clientDistPath, {
      setHeaders: (res: Response, filePath: string) => {
        if (filePath.endsWith(".html")) {
          res.setHeader("Cache-Control", "no-cache");
        } else if (
          filePath.includes(path.sep + "assets" + path.sep) ||
          filePath.includes("/assets/")
        ) {
          res.setHeader(
            "Cache-Control",
            "public, max-age=31536000, immutable",
          );
        }
      },
    }),
  );

  // Valid client SPA routes that return 200 OK
  const validClientRoutes = new Set<string>(CLIENT_ROUTES);

  // Catch-all route for SPA routing with correct HTTP status codes to prevent soft 404s
  expressApp.get("/{*splat}", (req: Request, res: Response) => {
    if (validClientRoutes.has(req.path)) {
      res.status(200).sendFile(path.join(clientDistPath, "index.html"));
    } else {
      res.status(404).sendFile(path.join(clientDistPath, "index.html"));
    }
  });
} else {
  // catch anyone opening localhost:9208 in their browser in development
  expressApp.get("/", (req: Request, res: Response) => {
    // redirect to the vite dev server
    res.redirect("http://localhost:5173");
  });
}

// 500 Internal Server Error handler
expressApp.use(
  (err: Error, req: Request, res: Response, _next: NextFunction) => {
    res.status(500).send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>500 - Internal Server Error</title>
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body { font-family: monospace; background: #171717; color: white; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; margin: 0; }
    h1 { font-size: 3rem; margin-bottom: 0.5rem; color: #ef4444; }
    p { color: #a3a3a3; }
    a { color: white; text-decoration: underline; margin-top: 1rem; }
  </style>
</head>
<body>
  <h1>500</h1>
  <p>Internal Server Error</p>
  <a href="/">Return to Home</a>
</body>
</html>`);
  },
);
