import {
  boolean,
  integer,
  pgTable,
  real,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { DEFAULT_PLAYER_SETTINGS } from "@block-shooter/shared";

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
