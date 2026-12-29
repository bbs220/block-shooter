import { BLUEPRINT_STATS, WEAPONS } from "@block-shooter/shared";
import { useGameStore } from "../../../stores/useGameStore";
import { loadLocalLoadout } from "../../../utils/loadout";

export function getActiveWeaponCategory(): string {
  const state = useGameStore.getState();
  const me = state.localId ? state.players[state.localId] : null;
  const saved = loadLocalLoadout();
  const bpId =
    me?.currentWeapon === "pistol"
      ? saved.secondaryBlueprint
      : (saved.primaryBlueprint ?? me?.blueprintId);
  const weapon =
    (bpId && BLUEPRINT_STATS[bpId]) ||
    (me?.currentWeapon ? WEAPONS[me.currentWeapon] : WEAPONS.assaultRifle);
  return weapon.category;
}
