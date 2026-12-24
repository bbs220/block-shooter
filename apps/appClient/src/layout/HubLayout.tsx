import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import {
  BarChart3,
  Crosshair,
  Eye,
  EyeOff,
  Globe,
  LogIn,
  LogOut,
  Package,
  Settings,
  ShoppingBag,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { signIn, signOut, signUp, useSession } from "../lib/authClient";

type HubLayoutProps = {
  children: ReactNode;
};

type AuthMode = "signin" | "signup";

const HubLayout = ({ children }: HubLayoutProps) => {
  const { data: session, isPending } = useSession();
  const location = useLocation();
  const navigate = useNavigate();

  const [authOpen, setAuthOpen] = useState(false);
  const [mode, setMode] = useState<AuthMode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const isHome = location.pathname === "/";
  const user = session?.user;
  const isGuest = Boolean(
    user &&
      "isAnonymous" in user &&
      (user as { isAnonymous?: boolean }).isAnonymous,
  );

  const handleSignOut = async () => {
    await signOut();
    if (!isHome) navigate("/");
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (mode === "signup") {
        const res = await signUp.email({
          name: name.trim(),
          email: email.trim(),
          password,
        });
        if (res.error) {
          setError(res.error.message || "Sign up failed");
          return;
        }
      } else {
        const res = await signIn.email({
          email: email.trim(),
          password,
        });
        if (res.error) {
          setError(res.error.message || "Sign in failed");
          return;
        }
      }
      setAuthOpen(false);
      setPassword("");
    } catch {
      setError("Authentication request failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh flex flex-col bg-neutral-900 text-white font-mono relative">
      <header className="relative z-20 w-full border-b-2 border-white/10 bg-black/50 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link
              to="/"
              aria-label="Block Shooter Home"
              className="flex items-center justify-center w-8 h-8 shrink-0 text-white hover:text-gray-300 transition-colors"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                className="w-6 h-6"
              >
                <rect x="4" y="4" width="16" height="16" />
                <line x1="12" y1="0" x2="12" y2="7" />
                <line x1="12" y1="17" x2="12" y2="24" />
                <line x1="0" y1="12" x2="7" y2="12" />
                <line x1="17" y1="12" x2="24" y2="12" />
                <rect x="10.5" y="10.5" width="3" height="3" fill="currentColor" stroke="none" />
              </svg>
            </Link>

            <nav aria-label="Main" className="flex items-center gap-2">
              <Link
                to="/lobbies"
                className={`flex items-center gap-2 px-3 py-1.5 text-xs font-black uppercase tracking-widest border-b-2 transition-colors ${
                  location.pathname === "/lobbies"
                    ? "border-white text-white bg-white/10"
                    : "border-transparent text-gray-300 hover:text-white hover:bg-white/5"
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                Lobbies
              </Link>
              {user && !isGuest && (
                <>
                  <Link
                    to="/career"
                    className={`flex items-center gap-2 px-3 py-1.5 text-xs font-black uppercase tracking-widest border-b-2 transition-colors ${
                      location.pathname === "/career"
                        ? "border-white text-white bg-white/10"
                        : "border-transparent text-gray-300 hover:text-white hover:bg-white/5"
                    }`}
                  >
                    <BarChart3 className="w-3.5 h-3.5" />
                    Career
                  </Link>
                  <Link
                    to="/leaderboards"
                    className={`flex items-center gap-2 px-3 py-1.5 text-xs font-black uppercase tracking-widest border-b-2 transition-colors ${
                      location.pathname === "/leaderboards"
                        ? "border-white text-white bg-white/10"
                        : "border-transparent text-gray-300 hover:text-white hover:bg-white/5"
                    }`}
                  >
                    <Trophy className="w-3.5 h-3.5" />
                    Leaderboards
                  </Link>
                  <Link
                    to="/range"
                    className="flex items-center gap-2 px-3 py-1.5 text-xs font-black uppercase tracking-widest border-b-2 border-transparent text-gray-300 hover:text-white hover:bg-white/5 transition-colors"
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    Range
                  </Link>
                  <Link
                    to="/loadout"
                    className={`flex items-center gap-2 px-3 py-1.5 text-xs font-black uppercase tracking-widest border-b-2 transition-colors ${
                      location.pathname === "/loadout"
                        ? "border-white text-white bg-white/10"
                        : "border-transparent text-gray-300 hover:text-white hover:bg-white/5"
                    }`}
                  >
                    <Package className="w-3.5 h-3.5" />
                    Loadout
                  </Link>
                  <Link
                    to="/shop"
                    className={`flex items-center gap-2 px-3 py-1.5 text-xs font-black uppercase tracking-widest border-b-2 transition-colors ${
                      location.pathname === "/shop"
                        ? "border-white text-white bg-white/10"
                        : "border-transparent text-gray-300 hover:text-white hover:bg-white/5"
                    }`}
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    Shop
                  </Link>
                  <Link
                    to="/social"
                    className={`flex items-center gap-2 px-3 py-1.5 text-xs font-black uppercase tracking-widest border-b-2 transition-colors ${
                      location.pathname === "/social"
                        ? "border-white text-white bg-white/10"
                        : "border-transparent text-gray-300 hover:text-white hover:bg-white/5"
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    Social
                  </Link>
                </>
              )}
              <Link
                to="/settings"
                className={`flex items-center gap-2 px-3 py-1.5 text-xs font-black uppercase tracking-widest border-b-2 transition-colors ${
                  location.pathname === "/settings"
                    ? "border-white text-white bg-white/10"
                    : "border-transparent text-gray-300 hover:text-white hover:bg-white/5"
                }`}
              >
                <Settings className="w-3.5 h-3.5" />
                Settings
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2 min-w-28 justify-end">
            {isPending ? (
              <span className="h-7 w-24 bg-white/5 border border-white/10" />
            ) : user ? (
              <>
                <div className="hidden sm:flex items-center gap-2 px-3 py-1 bg-white/5 border border-white/15 text-xs">
                  <span className="font-bold truncate max-w-36">
                    {user.name}
                  </span>
                  <span className="text-[10px] uppercase tracking-widest text-gray-400">
                    {isGuest ? "Guest" : "Account"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex items-center gap-1.5 px-3 py-1.5 border border-white/15 text-xs font-black uppercase tracking-widest text-gray-300 hover:text-red-300 hover:border-red-400/60 hover:bg-red-500/10 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setAuthOpen(true);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-white/25 bg-white/5 hover:bg-white hover:text-black text-xs font-black uppercase tracking-widest text-white transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className={`relative z-10 flex-1 flex flex-col w-full ${
          isHome ? "" : "max-w-5xl mx-auto px-4 py-8"
        }`}
      >
        {children}
      </main>

      {authOpen && !user && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setAuthOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Account sign in"
            className="w-full max-w-sm h-120 bg-neutral-900 border-4 border-white/20 p-6 shadow-2xl flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black uppercase tracking-widest">
                {mode === "signup" ? "Create Account" : "Sign In"}
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setAuthOpen(false)}
                className="p-1 text-gray-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 border-2 border-white/15">
              <button
                type="button"
                onClick={() => {
                  setMode("signin");
                  setError("");
                }}
                className={`py-2 text-xs font-black uppercase tracking-widest cursor-pointer transition-colors ${
                  mode === "signin"
                    ? "bg-white text-black"
                    : "bg-black/40 text-gray-400 hover:text-white"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setError("");
                }}
                className={`py-2 text-xs font-black uppercase tracking-widest cursor-pointer transition-colors ${
                  mode === "signup"
                    ? "bg-white text-black"
                    : "bg-black/40 text-gray-400 hover:text-white"
                }`}
              >
                Sign Up
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex flex-col flex-1 gap-3"
            >
              {mode === "signup" && (
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="modal-auth-name"
                    className="text-[10px] font-black uppercase tracking-widest text-gray-400"
                  >
                    Callsign
                  </label>
                  <input
                    id="modal-auth-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={24}
                    autoComplete="username"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 bg-black/60 border-2 border-white/20 text-white text-base focus:border-white focus:outline-none"
                  />
                </div>
              )}

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="modal-auth-email"
                  className="text-[10px] font-black uppercase tracking-widest text-gray-400"
                >
                  Email
                </label>
                <input
                  id="modal-auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 bg-black/60 border-2 border-white/20 text-white text-base focus:border-white focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="modal-auth-password"
                  className="text-[10px] font-black uppercase tracking-widest text-gray-400"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="modal-auth-password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    autoComplete={
                      mode === "signup" ? "new-password" : "current-password"
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3 py-2 pr-10 bg-black/60 border-2 border-white/20 text-white text-base focus:border-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    aria-pressed={showPassword}
                    className="absolute inset-y-0 right-0 px-3 flex items-center text-gray-400 hover:text-white cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <p role="alert" className="min-h-4 text-xs font-bold text-red-400">
                {error}
              </p>

              <button
                type="submit"
                disabled={busy}
                className="mt-auto w-full py-3 bg-white text-black hover:bg-gray-200 font-black uppercase tracking-widest text-sm transition-colors cursor-pointer disabled:opacity-50"
              >
                {busy
                  ? "Working..."
                  : mode === "signup"
                    ? "Create Account"
                    : "Sign In"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default HubLayout;
