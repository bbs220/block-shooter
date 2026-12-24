import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  BarChart3,
  Crosshair,
  Globe,
  Map,
  Monitor,
  Palette,
  Play,
  Settings,
  ShieldCheck,
  Trophy,
  UserCheck,
  Users,
} from "lucide-react";
import useSound from "use-sound";
import { soundBank } from "../utils/assetPaths";
import { useAppStore } from "../stores/useAppStore";
import { authClient, useSession } from "../lib/authClient";
import HubLayout from "../layout/HubLayout";

// themed inline svg background for hero section
const HeroBackground = () => (
  <svg
    aria-hidden="true"
    className="pointer-events-none fixed inset-0 w-full h-full opacity-35"
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 1440 900"
    preserveAspectRatio="xMidYMid slice"
  >
    <defs>
      <pattern
        id="arena-grid"
        width="64"
        height="64"
        patternUnits="userSpaceOnUse"
      >
        <path
          d="M 64 0 L 0 0 0 64"
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="1"
        />
      </pattern>
      <radialGradient id="red-glow" cx="15%" cy="30%" r="45%">
        <stop offset="0%" stopColor="#ef4444" stopOpacity="0.28" />
        <stop offset="100%" stopColor="#171717" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="blue-glow" cx="85%" cy="70%" r="45%">
        <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.28" />
        <stop offset="100%" stopColor="#171717" stopOpacity="0" />
      </radialGradient>
    </defs>
    <rect width="1440" height="900" fill="url(#arena-grid)" />
    <rect width="1440" height="900" fill="url(#red-glow)" />
    <rect width="1440" height="900" fill="url(#blue-glow)" />
    <g
      stroke="rgba(255,255,255,0.14)"
      strokeWidth="1.5"
      fill="none"
      transform="translate(720 450)"
    >
      <circle r="220" strokeDasharray="8 12" />
      <circle r="340" strokeOpacity="0.5" />
      <line x1="-420" y1="0" x2="-260" y2="0" />
      <line x1="260" y1="0" x2="420" y2="0" />
      <line x1="0" y1="-390" x2="0" y2="-260" />
      <line x1="0" y1="260" x2="0" y2="390" />
    </g>
    <g fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.15)">
      <polygon points="180,680 260,640 340,680 260,720" />
      <polygon points="180,680 260,720 260,800 180,760" />
      <polygon points="260,720 340,680 340,760 260,800" />
      <polygon points="1100,200 1170,165 1240,200 1170,235" />
      <polygon points="1100,200 1170,235 1170,305 1100,270" />
      <polygon points="1170,235 1240,200 1240,270 1170,305" />
    </g>
  </svg>
);

type FeatureItem = {
  title: string;
  desc: string;
  status: "LIVE" | "SOON";
  icon: typeof Play;
};

const LIVE_FEATURES: FeatureItem[] = [
  {
    title: "Accounts & Guest Play",
    desc: "Jump in immediately as a guest or create a free account to unlock Career, Leaderboards, and Range.",
    status: "LIVE",
    icon: UserCheck,
  },
  {
    title: "Server-Authoritative Combat",
    desc: "WebSocket arena multiplayer with client prediction, lag compensation, and anti-cheat validation.",
    status: "LIVE",
    icon: ShieldCheck,
  },
  {
    title: "Career & XP Progression",
    desc: "Track lifetime kills, K/D, weapon accuracy, match history, XP levels, and combat milestones.",
    status: "LIVE",
    icon: BarChart3,
  },
  {
    title: "Global Leaderboards",
    desc: "Climb the live rankings ordered by lifetime eliminations, wins, and accuracy.",
    status: "LIVE",
    icon: Trophy,
  },
  {
    title: "Firing Range",
    desc: "Test weapons in a horizontal shooting bay against static and moving targets with live hit stats.",
    status: "LIVE",
    icon: Crosshair,
  },
  {
    title: "New Maps & Game Modes",
    desc: "4 competitive arenas with shared cover collision plus Team Deathmatch, Free For All, Capture the Point, and Gun Game.",
    status: "LIVE",
    icon: Map,
  },
  {
    title: "Lobbies & Custom Rooms",
    desc: "Browse public rooms, join with a 6-character code, or host private and public custom lobbies.",
    status: "LIVE",
    icon: Globe,
  },
  {
    title: "Weapon Unlocks & Cosmetics",
    desc: "Equip primary/secondary loadouts, preview skins, visors, and calling cards on /loadout and /shop.",
    status: "LIVE",
    icon: Palette,
  },
  {
    title: "Social & Presence",
    desc: "Overwatch-style Team/Match chat (T / Tab), friends list, block list, and player reporting.",
    status: "LIVE",
    icon: Users,
  },
  {
    title: "Persistent Settings",
    desc: "Sync your callsign, sensitivity, FOV, volume, and crosshair color across every session.",
    status: "LIVE",
    icon: Settings,
  },
];

const ROADMAP_FEATURES: FeatureItem[] = [];

const WelcomePage = () => {
  const [playClick] = useSound(soundBank.click, { volume: 0.5 });
  const { appVersion, setActivePage } = useAppStore();
  const { data: session, isPending } = useSession();
  const navigate = useNavigate();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setActivePage("welcome");
  }, [setActivePage]);

  const handleGuestPlay = async () => {
    setError("");
    setBusy(true);
    try {
      const res = await authClient.signIn.anonymous();
      if (res.error) {
        setError(res.error.message || "Guest login failed");
        return;
      }
      playClick();
      navigate("/play", { viewTransition: true });
    } catch {
      setError("Guest login failed");
    } finally {
      setBusy(false);
    }
  };

  const user = session?.user;

  return (
    <HubLayout>
      <HeroBackground />

      <section className="relative z-10 min-h-[calc(100dvh-3.5rem)] flex flex-col items-center justify-center px-4 py-12 text-center">
        <p className="text-xs sm:text-sm font-black uppercase tracking-[0.35em] text-marathon-accent mb-4">
          8-Player Arena FPS
        </p>

        <h1 className="text-5xl sm:text-7xl md:text-8xl font-black text-white tracking-widest uppercase [text-shadow:-4px_-4px_0_#000,4px_-4px_0_#000,-4px_4px_0_#000,4px_4px_0_#000] leading-none mb-8">
          BLOCK
          <br />
          SHOOTER
        </h1>

        <div className="min-h-16 flex flex-col items-center justify-center gap-3">
          {isPending ? (
            <span className="h-14 w-56 bg-white/10 border-2 border-white/15" />
          ) : user ? (
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/play"
                viewTransition
                onClick={() => playClick()}
                className="inline-flex items-center justify-center gap-3 px-10 py-4 bg-marathon-accent text-black hover:bg-marathon-accent-hover text-lg font-black tracking-widest uppercase transition-colors shadow-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marathon-accent focus-visible:ring-offset-2 focus-visible:ring-offset-marathon-bg"
              >
                <Play className="w-5 h-5 fill-current" />
                Join Match
              </Link>
              {!(
                "isAnonymous" in user &&
                (user as { isAnonymous?: boolean }).isAnonymous
              ) && (
                <Link
                  to="/range"
                  onClick={() => playClick()}
                  className="inline-flex items-center justify-center gap-2 px-6 py-4 bg-black/60 border-2 border-white/20 text-gray-200 hover:border-white hover:bg-white/10 text-sm font-black tracking-widest uppercase transition-colors"
                >
                  <Crosshair className="w-4 h-4" />
                  Range
                </Link>
              )}
            </div>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={handleGuestPlay}
              className="inline-flex items-center justify-center gap-3 px-10 py-4 bg-marathon-accent text-black hover:bg-marathon-accent-hover text-lg font-black tracking-widest uppercase transition-colors shadow-2xl cursor-pointer disabled:opacity-50"
            >
              <Play className="w-5 h-5 fill-current" />
              {busy ? "Starting..." : "Play as Guest"}
            </button>
          )}

          {error && (
            <p role="alert" className="text-xs font-bold text-red-400">
              {error}
            </p>
          )}
        </div>

        <div className="mt-10 flex items-center gap-2 text-gray-300 select-none text-[11px] font-black tracking-wider">
          <Monitor className="w-4 h-4 opacity-75" />
          <span>Desktop Only</span>
          <span className="text-gray-500">|</span>
          <span className="text-gray-400">v{appVersion}.alpha</span>
        </div>
      </section>

      <section className="relative z-10 max-w-6xl mx-auto w-full px-4 py-16 border-t-2 border-white/10">
        <div className="mb-8">
          <p className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">
            Active Build
          </p>
          <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-widest text-white mt-1">
            Game Features
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {LIVE_FEATURES.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="bg-black/50 border-2 border-white/15 p-5 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between">
                  <Icon className="w-5 h-5 text-white" />
                  <span className="px-2 py-0.5 text-[10px] font-black uppercase tracking-widest bg-marathon-accent text-black">
                    {item.status}
                  </span>
                </div>
                <h3 className="text-sm font-black uppercase tracking-widest text-white">
                  {item.title}
                </h3>
                <p className="text-xs text-gray-400 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {ROADMAP_FEATURES.length > 0 && (
      <section className="relative z-10 max-w-6xl mx-auto w-full px-4 py-16 border-t-2 border-white/10">
        <div className="mb-8">
          <p className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">
            Upcoming Phases
          </p>
          <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-widest text-white mt-1">
            On The Roadmap
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {ROADMAP_FEATURES.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="bg-black/40 border-2 border-white/10 p-5 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between">
                  <Icon className="w-5 h-5 text-gray-400" />
                  <span className="px-2 py-0.5 text-[10px] font-black uppercase tracking-widest border border-white/25 text-gray-300">
                    {item.status}
                  </span>
                </div>
                <h3 className="text-sm font-black uppercase tracking-widest text-gray-200">
                  {item.title}
                </h3>
                <p className="text-xs text-gray-500 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>
      )}

      <footer className="relative z-10 border-t-2 border-white/10 py-6 text-center text-white/80 text-[10px] font-black tracking-[0.2em] whitespace-nowrap">
        Made by{" "}
        <a
          href="https://github.com/bbs220/block-shooter"
          target="_blank"
          rel="noopener noreferrer"
          className="transition-colors duration-200 underline underline-offset-4 decoration-white/25 hover:decoration-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          bbs220
        </a>
      </footer>
    </HubLayout>
  );
};

export default WelcomePage;
