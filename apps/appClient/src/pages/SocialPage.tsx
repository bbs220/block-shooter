import { useEffect, useState, type FormEvent } from "react";
import { ShieldAlert, UserMinus, UserPlus, Users } from "lucide-react";
import type { ReportReason } from "@block-shooter/shared";
import HubLayout from "../layout/HubLayout";
import AccountGate from "../components/AccountGate";

const FRIENDS_KEY = "block_shooter_friends";
const BLOCKED_KEY = "block_shooter_blocked";

function readList(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

const SocialPage = () => {
  const [friends, setFriends] = useState<string[]>(() => readList(FRIENDS_KEY));
  const [blocked, setBlocked] = useState<string[]>(() => readList(BLOCKED_KEY));
  const [friendName, setFriendName] = useState("");
  const [blockName, setBlockName] = useState("");
  const [reportTarget, setReportTarget] = useState("");
  const [reportReason, setReportReason] = useState<ReportReason>("cheating");
  const [reportStatus, setReportStatus] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(FRIENDS_KEY, JSON.stringify(friends));
    } catch {
      // ignore storage errors
    }
  }, [friends]);

  useEffect(() => {
    try {
      localStorage.setItem(BLOCKED_KEY, JSON.stringify(blocked));
    } catch {
      // ignore storage errors
    }
  }, [blocked]);

  const handleAddFriend = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = friendName.trim();
    if (!cleaned || friends.includes(cleaned)) return;
    setFriends((prev) => [...prev, cleaned]);
    setFriendName("");
  };

  const handleAddBlocked = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = blockName.trim();
    if (!cleaned || blocked.includes(cleaned)) return;
    setBlocked((prev) => [...prev, cleaned]);
    setBlockName("");
  };

  const handleReport = (e: FormEvent) => {
    e.preventDefault();
    const target = reportTarget.trim();
    if (!target) return;
    setReportStatus(`Report submitted for ${target} (${reportReason}).`);
    setReportTarget("");
  };

  return (
    <HubLayout>
      <AccountGate feature="Social">
        <div className="flex flex-col gap-6 font-mono">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-widest">
              Social
            </h1>
            <p className="text-xs text-gray-400 mt-1">
              Manage friends, blocked players, and moderation reports.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="bg-black/40 border-4 border-white/15 p-5 flex flex-col gap-4">
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-gray-300">
                <Users className="w-4 h-4" />
                Friends ({friends.length})
              </div>
              <form onSubmit={handleAddFriend} className="flex gap-2">
                <label htmlFor="social-add-friend" className="sr-only">
                  Friend callsign
                </label>
                <input
                  id="social-add-friend"
                  type="text"
                  value={friendName}
                  onChange={(e) => setFriendName(e.target.value)}
                  placeholder="Add by callsign..."
                  className="flex-1 px-3 py-2 bg-black/60 border-2 border-white/20 text-white text-xs focus:border-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-3 py-2 bg-white text-black hover:bg-gray-200 text-xs font-black uppercase tracking-widest cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Add
                </button>
              </form>
              <ul className="divide-y divide-white/10 text-xs">
                {friends.length === 0 ? (
                  <li className="py-4 text-gray-500">No friends added yet.</li>
                ) : (
                  friends.map((name) => (
                    <li
                      key={name}
                      className="flex items-center justify-between py-2"
                    >
                      <span className="flex items-center gap-2 text-gray-200">
                        <span className="w-2 h-2 bg-gray-500" />
                        {name}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setFriends((prev) => prev.filter((f) => f !== name))
                        }
                        aria-label={`Remove ${name}`}
                        className="text-gray-400 hover:text-red-400 cursor-pointer"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))
                )}
              </ul>
            </section>

            <section className="bg-black/40 border-4 border-white/15 p-5 flex flex-col gap-4">
              <div className="text-xs font-black uppercase tracking-widest text-gray-300">
                Blocked ({blocked.length})
              </div>
              <form onSubmit={handleAddBlocked} className="flex gap-2">
                <label htmlFor="social-block-player" className="sr-only">
                  Block callsign
                </label>
                <input
                  id="social-block-player"
                  type="text"
                  value={blockName}
                  onChange={(e) => setBlockName(e.target.value)}
                  placeholder="Block by callsign..."
                  className="flex-1 px-3 py-2 bg-black/60 border-2 border-white/20 text-white text-xs focus:border-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-3 py-2 bg-black/60 border-2 border-red-500/50 text-red-300 hover:bg-red-500/20 text-xs font-black uppercase tracking-widest cursor-pointer"
                >
                  Block
                </button>
              </form>
              <ul className="divide-y divide-white/10 text-xs">
                {blocked.length === 0 ? (
                  <li className="py-4 text-gray-500">No blocked players.</li>
                ) : (
                  blocked.map((name) => (
                    <li
                      key={name}
                      className="flex items-center justify-between py-2"
                    >
                      <span className="text-gray-300">{name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setBlocked((prev) => prev.filter((b) => b !== name))
                        }
                        className="text-[10px] uppercase tracking-widest text-gray-400 hover:text-white cursor-pointer"
                      >
                        Unblock
                      </button>
                    </li>
                  ))
                )}
              </ul>
            </section>
          </div>

          <section className="bg-black/40 border-4 border-white/15 p-5 flex flex-col gap-3">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-gray-300">
              <ShieldAlert className="w-4 h-4 text-red-400" />
              Report Player
            </div>
            <form
              onSubmit={handleReport}
              className="grid grid-cols-1 sm:grid-cols-3 gap-3"
            >
              <label htmlFor="social-report-target" className="sr-only">
                Target callsign
              </label>
              <input
                id="social-report-target"
                type="text"
                required
                value={reportTarget}
                onChange={(e) => setReportTarget(e.target.value)}
                placeholder="Player callsign"
                className="px-3 py-2 bg-black/60 border-2 border-white/20 text-white text-xs focus:border-white focus:outline-none"
              />
              <label htmlFor="social-report-reason" className="sr-only">
                Report reason
              </label>
              <select
                id="social-report-reason"
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value as ReportReason)}
                className="px-3 py-2 bg-black/60 border-2 border-white/20 text-white text-xs uppercase tracking-widest focus:border-white focus:outline-none"
              >
                <option value="cheating">Cheating</option>
                <option value="harassment">Harassment</option>
                <option value="spam">Spam</option>
                <option value="other">Other</option>
              </select>
              <button
                type="submit"
                className="px-4 py-2 border-2 border-red-500/50 bg-red-500/10 hover:bg-red-500/20 text-red-300 text-xs font-black uppercase tracking-widest cursor-pointer"
              >
                Submit Report
              </button>
            </form>
            <p className="min-h-4 text-xs text-gray-300">{reportStatus}</p>
          </section>
        </div>
      </AccountGate>
    </HubLayout>
  );
};

export default SocialPage;
