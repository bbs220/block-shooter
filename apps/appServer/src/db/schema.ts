import {
  boolean,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import {
  DEFAULT_LOADOUT,
  DEFAULT_PLAYER_SETTINGS,
} from "@block-shooter/shared";

// persistent player loadout and equipped cosmetics
export const playerLoadouts = pgTable("player_loadouts", {
  userId: text("user_id").primaryKey(),
  primaryWeapon: text("primary_weapon")
    .notNull()
    .default(DEFAULT_LOADOUT.primary),
  secondaryWeapon: text("secondary_weapon")
    .notNull()
    .default(DEFAULT_LOADOUT.secondary),
  weaponSkin: text("weapon_skin").notNull().default(DEFAULT_LOADOUT.weaponSkin),
  visor: text("visor").notNull().default(DEFAULT_LOADOUT.visor),
  callingCard: text("calling_card")
    .notNull()
    .default(DEFAULT_LOADOUT.callingCard),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// persistent player friends and blocked lists
export const playerSocial = pgTable("player_social", {
  userId: text("user_id").primaryKey(),
  friends: jsonb("friends").$type<string[]>().notNull().default([]),
  blocked: jsonb("blocked").$type<string[]>().notNull().default([]),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// player settings table referencing better auth user id
export const playerSettings = pgTable("player_settings", {
  userId: text("user_id").primaryKey(),
  sensitivity: real("sensitivity")
    .notNull()
    .default(DEFAULT_PLAYER_SETTINGS.sensitivity),
  fov: integer("fov").notNull().default(DEFAULT_PLAYER_SETTINGS.fov),
  masterVolume: real("master_volume")
    .notNull()
    .default(DEFAULT_PLAYER_SETTINGS.masterVolume),
  sfxVolume: real("sfx_volume")
    .notNull()
    .default(DEFAULT_PLAYER_SETTINGS.sfxVolume),
  musicVolume: real("music_volume")
    .notNull()
    .default(DEFAULT_PLAYER_SETTINGS.musicVolume),
  showControls: boolean("show_controls")
    .notNull()
    .default(DEFAULT_PLAYER_SETTINGS.showControls),
  crosshairColor: text("crosshair_color")
    .notNull()
    .default(DEFAULT_PLAYER_SETTINGS.crosshairColor),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// lifetime career stats per authenticated player
export const playerStats = pgTable("player_stats", {
  userId: text("user_id").primaryKey(),
  kills: integer("kills").notNull().default(0),
  elims: integer("elims").notNull().default(0),
  deaths: integer("deaths").notNull().default(0),
  wins: integer("wins").notNull().default(0),
  losses: integer("losses").notNull().default(0),
  matchesPlayed: integer("matches_played").notNull().default(0),
  shotsFired: integer("shots_fired").notNull().default(0),
  shotsHit: integer("shots_hit").notNull().default(0),
  damageDealt: integer("damage_dealt").notNull().default(0),
  playtimeSeconds: integer("playtime_seconds").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// lifetime per weapon stats per authenticated player
export const weaponStats = pgTable(
  "weapon_stats",
  {
    userId: text("user_id").notNull(),
    weaponId: text("weapon_id").notNull(),
    kills: integer("kills").notNull().default(0),
    shotsFired: integer("shots_fired").notNull().default(0),
    shotsHit: integer("shots_hit").notNull().default(0),
    damageDealt: integer("damage_dealt").notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.userId, table.weaponId] })],
);

// completed match summary record
export const matches = pgTable("matches", {
  id: text("id").primaryKey(),
  mode: text("mode").notNull(),
  redScore: integer("red_score").notNull().default(0),
  blueScore: integer("blue_score").notNull().default(0),
  winnerTeam: text("winner_team").notNull(),
  durationSeconds: integer("duration_seconds").notNull().default(0),
  endedAt: timestamp("ended_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// per player participation and outcome for each completed match
export const matchParticipants = pgTable(
  "match_participants",
  {
    matchId: text("match_id").notNull(),
    userId: text("user_id").notNull(),
    team: text("team").notNull(),
    kills: integer("kills").notNull().default(0),
    deaths: integer("deaths").notNull().default(0),
    damageDealt: integer("damage_dealt").notNull().default(0),
    shotsFired: integer("shots_fired").notNull().default(0),
    shotsHit: integer("shots_hit").notNull().default(0),
    won: boolean("won").notNull().default(false),
  },
  (table) => [primaryKey({ columns: [table.matchId, table.userId] })],
);
