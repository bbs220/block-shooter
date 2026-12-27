import { isTeamMode } from "@block-shooter/shared";
import { useGameStore } from "../../../stores/useGameStore";

const RADAR_RADIUS_PX = 54;
const MAX_RANGE = 48;
const CLOSE_RANGE = 10;

const RadarUI = () => {
  const players = useGameStore((state) => state.players);
  const localId = useGameStore((state) => state.localId);
  const mode = useGameStore((state) => state.mode);
  const matchState = useGameStore((state) => state.matchState);

  if (matchState === "waiting" || !localId) return null;
  const me = players[localId];
  if (!me || me.isDead) return null;

  const teamBased = isTeamMode(mode);
  const sinY = Math.sin(me.yaw);
  const cosY = Math.cos(me.yaw);

  let enemyClose = false;
  const blips: { id: string; x: number; y: number; isEnemy: boolean }[] = [];

  for (const [id, other] of Object.entries(players)) {
    if (id === localId || other.isDead) continue;
    const isEnemy = !teamBased || other.team !== me.team;

    const dx = other.x - me.x;
    const dz = other.z - me.z;
    const dist = Math.hypot(dx, dz);
    if (dist > MAX_RANGE && !isEnemy) continue;

    if (isEnemy && dist <= CLOSE_RANGE) {
      enemyClose = true;
    }

    // project world delta into player facing frame
    const forward = -sinY * dx - cosY * dz;
    const right = cosY * dx - sinY * dz;
    const clamped = Math.min(dist, MAX_RANGE) / MAX_RANGE;
    const norm = dist > 0.001 ? 1 / dist : 0;

    blips.push({
      id,
      x: right * norm * clamped * (RADAR_RADIUS_PX - 8),
      y: -forward * norm * clamped * (RADAR_RADIUS_PX - 8),
      isEnemy,
    });
  }

  return (
    <div
      aria-label="Motion radar"
      className="absolute top-12 left-4 z-10 pointer-events-none select-none font-mono"
    >
      <div className="relative w-32 h-32 rounded-full bg-black/65 border-2 border-white/25 backdrop-blur-sm overflow-hidden shadow-xl">
        {/* inner and outer range rings */}
        <div className="absolute inset-4 rounded-full border border-white/10" />
        <div
          className={`absolute inset-9 rounded-full border transition-colors duration-150 ${
            enemyClose ? "border-red-500/80 bg-red-500/25" : "border-white/15"
          }`}
        />

        {/* forward facing cone lines */}
        <div className="absolute top-1/2 left-1/2 w-px h-16 bg-white/15 origin-top -translate-x-1/2 -rotate-145" />
        <div className="absolute top-1/2 left-1/2 w-px h-16 bg-white/15 origin-top -translate-x-1/2 rotate-145" />

        {/* center player marker */}
        <div className="absolute top-1/2 left-1/2 w-2.5 h-2.5 -translate-x-1/2 -translate-y-1/2 bg-marathon-accent border border-black" />

        {/* enemy and ally blips */}
        {blips.map((b) => (
          <div
            key={b.id}
            className={`absolute top-1/2 left-1/2 rounded-full -translate-x-1/2 -translate-y-1/2 ${
              b.isEnemy
                ? "w-2.5 h-2.5 bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.9)]"
                : "w-2 h-2 bg-blue-400/80"
            }`}
            style={{
              transform: `translate(calc(-50% + ${b.x}px), calc(-50% + ${b.y}px))`,
            }}
          />
        ))}
      </div>
    </div>
  );
};

export default RadarUI;
