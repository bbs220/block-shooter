import type { ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { LogOut, Play, Settings } from "lucide-react";
import { signOut, useSession } from "../lib/authClient";

type HubLayoutProps = {
  children: ReactNode;
};

const NAV_ITEMS = [
  { to: "/play", label: "Play", icon: Play },
  { to: "/settings", label: "Settings", icon: Settings },
];

const HubLayout = ({ children }: HubLayoutProps) => {
  const { data: session } = useSession();
  const location = useLocation();
  const navigate = useNavigate();

  const user = session?.user;
  const isGuest = Boolean(
    user &&
      "isAnonymous" in user &&
      (user as { isAnonymous?: boolean }).isAnonymous,
  );

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  return (
    <div className="min-h-dvh flex flex-col bg-neutral-900 text-white font-mono">
      <header className="w-full border-b-4 border-white/15 bg-black/50 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link
              to="/"
              className="text-sm sm:text-base font-black tracking-widest uppercase hover:text-gray-300 transition-colors"
            >
              Block Shooter
            </Link>

            <nav aria-label="Main" className="flex items-center gap-2">
              {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
                const active = location.pathname === to;
                return (
                  <Link
                    key={to}
                    to={to}
                    className={`flex items-center gap-2 px-3 py-1.5 text-xs font-black uppercase tracking-widest border-b-2 transition-colors ${
                      active
                        ? "border-white text-white bg-white/10"
                        : "border-transparent text-gray-400 hover:text-white hover:bg-white/5"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {user && (
            <div className="flex items-center gap-3">
              <div className="hidden sm:flex items-center gap-2 px-3 py-1 bg-white/5 border border-white/15 text-xs">
                <span className="font-bold truncate max-w-36">{user.name}</span>
                <span className="text-[10px] uppercase tracking-widest text-gray-400">
                  {isGuest ? "Guest" : "Account"}
                </span>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                aria-label="Sign out"
                className="p-2 border border-white/15 text-gray-300 hover:text-red-300 hover:border-red-400/60 hover:bg-red-500/10 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </header>

      <main
        id="main-content"
        className="flex-1 w-full max-w-5xl mx-auto px-4 py-8"
      >
        {children}
      </main>
    </div>
  );
};

export default HubLayout;
