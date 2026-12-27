export const GRAVITY = { x: 0, y: -30, z: 0 }; // heavier downforce

export const PHYSICS_CONFIG = {
  JUMP_FORCE: 12.0, // clears low cover without hopping full walls
  WALK_SPEED: 7.0,
  SPRINT_SPEED: 12.0,
};

export const PLAYER_CONFIG = {
  RADIUS: 0.5,
  HALF_HEIGHT: 0.5, // rapier measures from center to the start of the curved cap. (Total height = 2.0 units)
  EYE_LEVEL_OFFSET: 0.5, // distance from the center of the body up to the camera/shooter raycast
};

export const WINNING_RULES = {
  tdmScoreLimit: 30,
};
