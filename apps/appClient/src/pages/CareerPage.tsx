import { useEffect, useState } from "react";
import { WEAPONS, type CareerResponse } from "@block-shooter/shared";
import HubLayout from "../layout/HubLayout";
import { useSession } from "../lib/authClient";

const apiBase = import.meta.env.PROD ? "" : "http://localhost:9208";

function formatPct(hits: number, shots: number): string {
  if (shots <= 0) return "0%";
  return `${Math.round((hits / shots) * 100)}%`;
}

function formatPlaytime(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

const CareerPage = () => {
  const { data: session, isPending } = useSession();
  const [career, setCareer] = useState<CareerResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const user = session?.user;

  useEffect(() => {
    if (!user?.id) {
      setCareer(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError("");

    fetch(`${apiBase}/api/career`, { credentials: "include" })
      .then((res) => {
        if (!res.ok) throw new Error("failed to load career");
        return res.json() as Promise<CareerResponse>;
      })
      .then((data) => {
        if (!cancelled) setCareer(data);
      })
      .catch(() => {
        if (!cancelled) setError("Failed to load career stats");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const summary = career?.summary;
  const kd = summary
    ? (summary.kills / Math.max(1, summary.deaths)).toFixed(2)
    : "0.00";
  const winRate = summary
    ? formatPct(summary.wins, summary.matchesPlayed)
    : "0%";
  const accuracy = summary
    ? formatPct(summary.shotsHit, summary.shotsFired)
    : "0%";

  return (
    <HubLayout>
      <div className="flex flex-col gap-6 font-mono">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-widest">
            Career
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Lifetime stats, weapon mastery, and recent matches.
          </p>
        </div>

        {isPending || loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="h-24 bg-black/40 border-4 border-white/15"
              />
            ))}
          </div>
        ) : !user ? (
          <div className="bg-black/40 border-4 border-white/15 p-8 text-center">
            <p className="text-sm uppercase tracking-widest text-gray-300 font-bold">
              Sign in from the top-right corner to view your career stats.
            </p>
          </div>
        ) : error ? (
          <div
            role="alert"
            className="bg-black/40 border-4 border-red-500/40 p-6 text-sm text-red-400 font-bold"
          >
            {error}
          </div>
        ) : (
          <>
            <section
              aria-label="Lifetime stats"
              className="grid grid-cols-2 sm:grid-cols-4 gap-4"
            >
              {[
                { label: "K/D Ratio", value: kd },
                { label: "Kills", value: summary?.kills ?? 0 },
                { label: "Deaths", value: summary?.deaths ?? 0 },
                { label: "Win Rate", value: winRate },
                { label: "Accuracy", value: accuracy },
                { label: "Matches", value: summary?.matchesPlayed ?? 0 },
                { label: "Damage", value: summary?.damageDealt ?? 0 },
                {
                  label: "Playtime",
                  value: formatPlaytime(summary?.playtimeSeconds ?? 0),
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="bg-black/40 border-4 border-white/15 p-4 flex flex-col justify-between h-24"
                >
                  <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                    {stat.label}
                  </span>
                  <span className="text-2xl font-black tabular-nums text-white">
                    {stat.value}
                  </span>
                </div>
              ))}
            </section>

            <section className="bg-black/40 border-4 border-white/15 overflow-x-auto">
              <h2 className="px-4 py-3 border-b-2 border-white/15 text-xs font-black uppercase tracking-widest text-gray-300">
                Weapon Breakdown
              </h2>
              <table className="w-full text-left text-xs">
                <thead className="bg-white/5 text-gray-400 uppercase tracking-widest">
                  <tr>
                    <th scope="col" className="px-4 py-2.5">
                      Weapon
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      Kills
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      Shots
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      Hits
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      Accuracy
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      Damage
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 tabular-nums">
                  {career && career.weapons.length > 0 ? (
                    career.weapons.map((w) => (
                      <tr key={w.weaponId}>
                        <td className="px-4 py-2.5 font-bold text-white">
                          {WEAPONS[w.weaponId]?.name ?? w.weaponId}
                        </td>
                        <td className="px-4 py-2.5 text-right">{w.kills}</td>
                        <td className="px-4 py-2.5 text-right text-gray-300">
                          {w.shotsFired}
                        </td>
                        <td className="px-4 py-2.5 text-right text-gray-300">
                          {w.shotsHit}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          {formatPct(w.shotsHit, w.shotsFired)}
                        </td>
                        <td className="px-4 py-2.5 text-right text-gray-300">
                          {w.damageDealt}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-6 text-center text-gray-500 uppercase tracking-widest"
                      >
                        No completed matches yet
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </section>

            <section className="bg-black/40 border-4 border-white/15 overflow-x-auto">
              <h2 className="px-4 py-3 border-b-2 border-white/15 text-xs font-black uppercase tracking-widest text-gray-300">
                Recent Matches
              </h2>
              <table className="w-full text-left text-xs">
                <thead className="bg-white/5 text-gray-400 uppercase tracking-widest">
                  <tr>
                    <th scope="col" className="px-4 py-2.5">
                      Result
                    </th>
                    <th scope="col" className="px-4 py-2.5">
                      Team
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      Score
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      K / D
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      Accuracy
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      Damage
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      Date
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 tabular-nums">
                  {career && career.recentMatches.length > 0 ? (
                    career.recentMatches.map((m) => {
                      const isDraw = m.winnerTeam === "none";
                      const resultLabel = isDraw
                        ? "DRAW"
                        : m.won
                          ? "WIN"
                          : "LOSS";
                      const resultColor = isDraw
                        ? "text-gray-300"
                        : m.won
                          ? "text-green-400"
                          : "text-red-400";
                      const teamColor =
                        m.team === "red" ? "text-red-400" : "text-blue-400";
                      return (
                        <tr key={m.matchId}>
                          <td className={`px-4 py-2.5 font-black ${resultColor}`}>
                            {resultLabel}
                          </td>
                          <td
                            className={`px-4 py-2.5 uppercase font-bold ${teamColor}`}
                          >
                            {m.team}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <span className="text-red-400">{m.redScore}</span>
                            {" - "}
                            <span className="text-blue-400">{m.blueScore}</span>
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            {m.kills} / {m.deaths}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            {formatPct(m.shotsHit, m.shotsFired)}
                          </td>
                          <td className="px-4 py-2.5 text-right text-gray-300">
                            {m.damageDealt}
                          </td>
                          <td className="px-4 py-2.5 text-right text-gray-400">
                            {new Date(m.endedAt).toLocaleDateString()}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-6 text-center text-gray-500 uppercase tracking-widest"
                      >
                        No match history yet
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </section>
          </>
        )}
      </div>
    </HubLayout>
  );
};

export default CareerPage;
