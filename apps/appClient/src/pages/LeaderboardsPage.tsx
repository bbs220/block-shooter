import { useEffect, useState } from "react";
import {
  calculateLevelProgress,
  calculateTotalXp,
  type LeaderboardResponse,
} from "@block-shooter/shared";
import HubLayout from "../layout/HubLayout";
import AccountGate from "../components/AccountGate";
import { useSession } from "../lib/authClient";

const apiBase = import.meta.env.PROD ? "" : "http://localhost:9208";

const LeaderboardsPage = () => {
  const { data: session } = useSession();
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const user = session?.user;
  const isGuest = Boolean(
    user &&
      "isAnonymous" in user &&
      (user as { isAnonymous?: boolean }).isAnonymous,
  );

  useEffect(() => {
    if (!user?.id || isGuest) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError("");
    fetch(`${apiBase}/api/leaderboards?limit=50`, { credentials: "include" })
      .then((res) => {
        if (!res.ok) throw new Error("failed");
        return res.json() as Promise<LeaderboardResponse>;
      })
      .then((body) => {
        if (!cancelled) setData(body);
      })
      .catch(() => {
        if (!cancelled) setError("Failed to load leaderboards");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const currentUserId = session?.user?.id;

  return (
    <HubLayout>
      <AccountGate feature="Leaderboards">
      <div className="flex flex-col gap-6 font-mono">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-widest">
            Leaderboards
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Top players ranked by lifetime kills and wins.
          </p>
        </div>

        {error ? (
          <div
            role="alert"
            className="bg-black/40 border-4 border-red-500/40 p-6 text-sm text-red-400 font-bold"
          >
            {error}
          </div>
        ) : (
          <section className="bg-black/40 border-4 border-white/15 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/5 text-gray-400 uppercase tracking-widest border-b-2 border-white/15">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    #
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Player
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Lvl
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Kills
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Deaths
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    K/D
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Wins
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Acc
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Matches
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 tabular-nums">
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="h-11">
                      <td colSpan={9} className="px-4 py-2">
                        <div className="h-4 w-full bg-white/5" />
                      </td>
                    </tr>
                  ))
                ) : data && data.entries.length > 0 ? (
                  data.entries.map((entry) => {
                    const kd = (
                      entry.kills / Math.max(1, entry.deaths)
                    ).toFixed(2);
                    const acc =
                      entry.shotsFired > 0
                        ? `${Math.round((entry.shotsHit / entry.shotsFired) * 100)}%`
                        : "0%";
                    const lvl = calculateLevelProgress(
                      calculateTotalXp(entry),
                    ).level;
                    const isMe = entry.userId === currentUserId;
                    return (
                      <tr
                        key={entry.userId}
                        className={`h-11 ${isMe ? "bg-white/10" : ""}`}
                      >
                        <td className="px-4 py-2.5 font-black text-gray-300">
                          {entry.rank}
                        </td>
                        <td className="px-4 py-2.5 font-bold text-white">
                          <span>{entry.callsign}</span>
                          {entry.isAnonymous && (
                            <span className="ml-2 text-[10px] uppercase tracking-widest text-gray-400">
                              Guest
                            </span>
                          )}
                          {isMe && (
                            <span className="ml-2 text-[10px] uppercase tracking-widest text-green-400">
                              You
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right text-gray-300">
                          {lvl}
                        </td>
                        <td className="px-4 py-2.5 text-right font-bold text-white">
                          {entry.kills}
                        </td>
                        <td className="px-4 py-2.5 text-right text-gray-300">
                          {entry.deaths}
                        </td>
                        <td className="px-4 py-2.5 text-right">{kd}</td>
                        <td className="px-4 py-2.5 text-right text-gray-300">
                          {entry.wins}
                        </td>
                        <td className="px-4 py-2.5 text-right text-gray-300">
                          {acc}
                        </td>
                        <td className="px-4 py-2.5 text-right text-gray-400">
                          {entry.matchesPlayed}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td
                      colSpan={9}
                      className="px-4 py-8 text-center text-gray-500 uppercase tracking-widest"
                    >
                      No ranked players yet
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </section>
        )}
      </div>
      </AccountGate>
    </HubLayout>
  );
};

export default LeaderboardsPage;
