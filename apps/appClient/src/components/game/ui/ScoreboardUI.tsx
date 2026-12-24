import { useEffect, useState } from "react";
import { GAME_MODES } from "@block-shooter/shared";
import { useGameStore } from "../../../stores/useGameStore";

const ScoreboardUI = () => {
  const players = useGameStore((state) => state.players);
  const localId = useGameStore((state) => state.localId);
  const matchState = useGameStore((state) => state.matchState);
  const mode = useGameStore((state) => state.mode);
  const isLocked = useGameStore((state) => state.isLocked);

  const [isHoldingTab, setIsHoldingTab] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Tab") {
        e.preventDefault();
        setIsHoldingTab(true);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === "Tab") {
        e.preventDefault();
        setIsHoldingTab(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  // show if actively playing and holding tab or if the match has officially ended
  const shouldShow = (isHoldingTab && isLocked) || matchState === "ended";
  if (!shouldShow) return null;

  // convert players map to array and separate by team
  const allPlayers = Object.entries(players).map(([id, data]) => ({
    id,
    ...data,
  }));

  // sort players by kills highest first
  const sortedAll = [...allPlayers].sort((a, b) => b.kills - a.kills);
  const isTeamBased = GAME_MODES[mode]?.teamBased ?? true;

  const redTeam = sortedAll.filter((p) => p.team === "red");
  const blueTeam = sortedAll.filter((p) => p.team === "blue");

  // helper to render team table
  const renderTeamTable = (
    teamName: string,
    teamPlayers: typeof allPlayers,
    borderColor: string,
    textColor: string,
  ) => {
    // calculate how many empty rows we need to reach exactly four slots
    const emptySlotsCount = Math.max(0, 4 - teamPlayers.length);
    const emptySlots = Array.from({ length: emptySlotsCount });

    return (
      <div className="w-full md:w-1/2 p-2">
        <div
          className={`bg-black/60 border-t-4 ${borderColor} backdrop-blur-md overflow-hidden`}
        >
          <h3
            className={`text-center font-black tracking-widest uppercase py-2 ${textColor}`}
          >
            {teamName} Team
          </h3>

          <table className="w-full text-sm text-left text-white">
            <caption className="sr-only">{teamName} Team Scoreboard</caption>
            <thead className="bg-white/10 uppercase text-xs text-neutral-300">
              <tr>
                <th scope="col" className="px-4 py-2 w-1/2">
                  player
                </th>
                <th scope="col" className="px-4 py-2 text-center">
                  k
                </th>
                <th scope="col" className="px-4 py-2 text-center">
                  d
                </th>
                <th scope="col" className="px-4 py-2 text-center">
                  k/d
                </th>
              </tr>
            </thead>
            <tbody>
              {/* render active players */}
              {teamPlayers.map((p) => {
                const kd = (p.kills / Math.max(1, p.deaths)).toFixed(2);
                const isMe = p.id === localId;

                return (
                  <tr
                    key={p.id}
                    className={`border-b border-white/5 last:border-0 h-11 ${
                      isMe ? "bg-white/10 font-bold" : ""
                    }`}
                  >
                    <th
                      scope="row"
                      className="px-4 py-2 flex items-center gap-2 font-normal text-left"
                    >
                      <div
                        className="w-3 h-3 rounded-full shadow-sm"
                        style={{ backgroundColor: p.color }}
                      />
                      {p.name} {isMe && "(You)"}
                    </th>
                    <td className="px-4 py-2 text-center">{p.kills}</td>
                    <td className="px-4 py-2 text-center text-neutral-400">
                      {p.deaths}
                    </td>
                    <td className="px-4 py-2 text-center text-neutral-400">
                      {kd}
                    </td>
                  </tr>
                );
              })}
              {/* render empty waiting slots to maintain fixed ui height */}
              {emptySlots.map((_, index) => (
                <tr
                  key={`empty-${index}`}
                  className="border-b border-white/5 last:border-0 h-11"
                >
                  <td
                    colSpan={4}
                    className="px-4 py-2 text-center text-neutral-600 italic"
                  >
                    waiting for player
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center p-8 pointer-events-none">
      <div className="w-full max-w-4xl flex flex-col md:flex-row gap-4 bg-black/40 p-4 backdrop-blur-sm shadow-2xl">
        {isTeamBased ? (
          <>
            {renderTeamTable("Red", redTeam, "border-red-500", "text-red-500")}
            {renderTeamTable("Blue", blueTeam, "border-blue-500", "text-blue-500")}
          </>
        ) : (
          <div className="w-full p-2">
            <div className="bg-black/60 border-t-4 border-white backdrop-blur-md overflow-hidden">
              <h3 className="text-center font-black tracking-widest uppercase py-2 text-white">
                {GAME_MODES[mode]?.name || "Free For All"}
              </h3>
              <ul className="divide-y divide-white/10 text-sm text-white font-mono">
                {sortedAll.map((player, index) => {
                  const isMe = player.id === localId;
                  return (
                    <li
                      key={player.id}
                      className={`flex items-center justify-between px-4 py-2.5 ${
                        isMe ? "bg-white/15 font-black" : ""
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-6 text-neutral-400 tabular-nums">
                          #{index + 1}
                        </span>
                        <span className="truncate">{player.name}</span>
                        {isMe && (
                          <span className="text-[10px] uppercase tracking-widest bg-white text-black px-1.5 py-0.5 font-black">
                            You
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-6 tabular-nums text-xs">
                        <span className="text-white font-bold">
                          {player.kills} K
                        </span>
                        <span className="text-neutral-400">
                          {player.deaths} D
                        </span>
                        <span className="text-neutral-400 w-12 text-right">
                          {player.ping ?? 0}ms
                        </span>
                      </div>
                    </li>
                  );
                })}
                {sortedAll.length === 0 && (
                  <li className="px-4 py-6 text-center text-neutral-500 italic">
                    waiting for players
                  </li>
                )}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ScoreboardUI;
