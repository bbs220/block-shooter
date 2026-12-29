import { eq } from "drizzle-orm";
import { DEFAULT_LOADOUT, type PlayerLoadout } from "@block-shooter/shared";
import { db } from "./drizzle.js";
import { playerLoadouts } from "./schema.js";

// load persisted loadout for an authenticated user or return defaults
export async function getPlayerLoadout(userId: string): Promise<PlayerLoadout> {
  if (!db) return { ...DEFAULT_LOADOUT };

  const [row] = await db
    .select({
      primary: playerLoadouts.primaryWeapon,
      secondary: playerLoadouts.secondaryWeapon,
      weaponSkin: playerLoadouts.weaponSkin,
      visor: playerLoadouts.visor,
      callingCard: playerLoadouts.callingCard,
    })
    .from(playerLoadouts)
    .where(eq(playerLoadouts.userId, userId))
    .limit(1);

  if (!row) return { ...DEFAULT_LOADOUT };
  return {
    ...DEFAULT_LOADOUT,
    primary: row.primary as PlayerLoadout["primary"],
    secondary: row.secondary as PlayerLoadout["secondary"],
    weaponSkin: row.weaponSkin,
    visor: row.visor,
    callingCard: row.callingCard,
  };
}

// upsert validated loadout for an authenticated user
export async function upsertPlayerLoadout(
  userId: string,
  loadout: PlayerLoadout,
): Promise<PlayerLoadout> {
  if (!db) return loadout;

  await db
    .insert(playerLoadouts)
    .values({
      userId,
      primaryWeapon: loadout.primary,
      secondaryWeapon: loadout.secondary,
      weaponSkin: loadout.weaponSkin,
      visor: loadout.visor,
      callingCard: loadout.callingCard,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: playerLoadouts.userId,
      set: {
        primaryWeapon: loadout.primary,
        secondaryWeapon: loadout.secondary,
        weaponSkin: loadout.weaponSkin,
        visor: loadout.visor,
        callingCard: loadout.callingCard,
        updatedAt: new Date(),
      },
    });

  return loadout;
}
