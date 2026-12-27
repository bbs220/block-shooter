import { MAPS, isTeamMode } from "@block-shooter/shared";
import { useGameStore } from "../../../stores/useGameStore";

type MapVoteUIProps = {
  options: [string, string];
  counts: Record<string, number>;
  timeRemaining: number;
  selectedMapId: string | null;
  onVote: (mapId: string) => void;
};

const MapVoteUI = ({
  options,
  counts,
  timeRemaining,
  selectedMapId,
  onVote,
}: MapVoteUIProps) => {
  const players = useGameStore((state) => state.players);
  const mode = useGameStore((state) => state.mode);
  const teamScores = useGameStore((state) => state.teamScores);
  const teamBased = isTeamMode(mode);

  let winnerLabel = "";
  let winnerSub = "";
  let winnerColor = "border-white/30 text-white";
  if (teamBased) {
    if (teamScores.blue > teamScores.red) {
      winnerLabel = "Blue Team Wins";
      winnerSub = `${teamScores.blue} - ${teamScores.red}`;
      winnerColor = "border-blue-500 text-blue-400";
    } else if (teamScores.red > teamScores.blue) {
      winnerLabel = "Red Team Wins";
      winnerSub = `${teamScores.red} - ${teamScores.blue}`;
      winnerColor = "border-red-500 text-red-400";
    } else {
      winnerLabel = "Draw";
      winnerSub = `${teamScores.blue} - ${teamScores.red}`;
      winnerColor = "border-marathon-accent text-marathon-accent";
    }
  } else {
    const sorted = Object.values(players).sort((a, b) => b.kills - a.kills);
    const top = sorted[0];
    if (top) {
      winnerLabel = `${top.name} Wins`;
      winnerSub = `${top.kills} kills`;
      winnerColor = "border-marathon-accent text-marathon-accent";
    }
  }

  return (
    <div
      role="region"
      aria-label="Map voting"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/80 backdrop-blur-sm p-6 font-mono text-white"
    >
      {winnerLabel && (
        <div
          className={`w-full max-w-xl mb-6 bg-black/80 border-4 ${winnerColor} px-6 py-4 flex items-center justify-between shadow-2xl`}
        >
          <span className="text-xl sm:text-2xl font-black uppercase tracking-[0.2em]">
            {winnerLabel}
          </span>
          {winnerSub && (
            <span className="text-xs font-black uppercase tracking-widest text-white tabular-nums">
              {winnerSub}
            </span>
          )}
        </div>
      )}
      <div className="text-center mb-6">
        <p className="text-[10px] font-black uppercase tracking-[0.35em] text-gray-400">
          Next Match
        </p>
        <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-widest mt-1">
          Vote For Map
        </h2>
        <p className="text-xs text-gray-300 mt-1 tabular-nums">
          {Math.max(0, Math.ceil(timeRemaining))}s remaining
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-xl">
        {options.map((mapId) => {
          const map = MAPS[mapId];
          const votes = counts[mapId] ?? 0;
          const isSelected = selectedMapId === mapId;

          return (
            <button
              key={mapId}
              type="button"
              onClick={() => onVote(mapId)}
              aria-pressed={isSelected}
              className={`flex flex-col items-start gap-2 p-6 border-4 text-left transition-colors cursor-pointer ${
                isSelected
                  ? "border-white bg-white/15"
                  : "border-white/20 bg-black/60 hover:border-white/60 hover:bg-white/5"
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-lg font-black uppercase tracking-widest text-white">
                  {map?.name || mapId}
                </span>
                <span className="px-2 py-0.5 text-[10px] font-black uppercase tracking-widest bg-white text-black tabular-nums">
                  {votes} {votes === 1 ? "Vote" : "Votes"}
                </span>
              </div>
              {map && (
                <span className="text-xs text-gray-400 tabular-nums">
                  {map.floor.width}m × {map.floor.depth}m
                </span>
              )}
              <span className="mt-2 text-[10px] font-black uppercase tracking-widest text-gray-300">
                {isSelected ? "Selected" : "Click To Vote"}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default MapVoteUI;
