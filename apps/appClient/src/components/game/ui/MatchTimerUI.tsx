import { GAME_MODES, GUN_GAME_ORDER, MAPS, isTeamMode } from "@block-shooter/shared";
import { useGameStore } from "../../../stores/useGameStore";

const MatchTimerUI = () => {
  const matchState = useGameStore((state) => state.matchState);
  const timeRemaining = useGameStore((state) => state.timeRemaining);
  const mode = useGameStore((state) => state.mode);
  const mapId = useGameStore((state) => state.mapId);
  const teamScores = useGameStore((state) => state.teamScores);
  const localId = useGameStore((state) => state.localId);
  const players = useGameStore((state) => state.players);
  const me = localId ? players[localId] : null;

  // format seconds into mm:ss
  const formatTime = (totalSeconds: number) => {
    const m = Math.floor(totalSeconds / 60)
      .toString()
      .padStart(2, "0");
    const s = (totalSeconds % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  // hide the UI completely if we are just sitting in the empty lobby
  if (matchState === "waiting") return null;

  const modeMeta = GAME_MODES[mode];
  const modeName = modeMeta?.name || mode;
  const mapName = mapId ? MAPS[mapId]?.name || mapId : "";
  const isTeamBased = isTeamMode(mode);

  return (
    <div className="absolute top-0 left-1/2 -translate-x-1/2 p-2 z-10 pointer-events-none drop-shadow-xl flex flex-col items-center">
      {/* Top Badge: Game Mode */}
      <div className="bg-black/60 backdrop-blur-md px-6 py-1 border-4 border-white/20 border-b-0 shadow-inner">
        <span className="text-neutral-300 text-xs font-black tracking-[0.2em] uppercase">
          {mapName ? `${modeName} · ${mapName}` : modeName}
        </span>
      </div>

      {/* Main Bar: Scores & Timer */}
      <div className="flex items-center bg-black/80 backdrop-blur-md border-4 border-white/20 overflow-hidden shadow-2xl">
        {isTeamBased && (
          <div className="bg-blue-600/20 px-6 py-2 flex items-center justify-center min-w-20 border-r border-blue-500/30">
            <span className="text-blue-400 font-black text-2xl tabular-nums">
              {teamScores.blue}
            </span>
          </div>
        )}

        {/* Timer */}
        <div className="px-6 py-2 flex flex-col items-center justify-center min-w-30">
          <span
            className={`font-mono font-bold text-3xl tabular-nums leading-none ${
              timeRemaining <= 30 ? "text-red-500 animate-pulse" : "text-white"
            }`}
          >
            {formatTime(timeRemaining)}
          </span>
          {mode === "gun_game" && me && (
            <span className="text-[10px] font-black uppercase tracking-widest text-marathon-accent mt-1 tabular-nums">
              Tier {Math.min(GUN_GAME_ORDER.length, me.kills + 1)} /{" "}
              {GUN_GAME_ORDER.length}
            </span>
          )}
          {mode === "ffa" && me && (
            <span className="text-[10px] font-black uppercase tracking-widest text-marathon-accent mt-1 tabular-nums">
              {me.kills} / {GAME_MODES.ffa.scoreLimit}
            </span>
          )}
        </div>

        {isTeamBased && (
          <div className="bg-red-600/20 px-6 py-2 flex items-center justify-center min-w-20 border-l border-red-500/30">
            <span className="text-red-400 font-black text-2xl tabular-nums">
              {teamScores.red}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

export default MatchTimerUI;
