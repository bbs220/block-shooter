import { Link, useNavigate } from "react-router";
import { Eye, EyeOff, LogOut, Monitor, UserRoundPlus } from "lucide-react";
import useSound from "use-sound";
import { soundBank } from "../utils/assetPaths";
import { useAppStore } from "../stores/useAppStore";
import {
  authClient,
  signIn,
  signOut,
  signUp,
  useSession,
} from "../lib/authClient";
import { useEffect, useState, type FormEvent } from "react";

type AuthMode = "signin" | "signup";

const WelcomePage = () => {
  const [playClick] = useSound(soundBank.click, { volume: 0.5 });
  const { appVersion, setActivePage } = useAppStore();
  const { data: session, isPending } = useSession();
  const navigate = useNavigate();

  const [mode, setMode] = useState<AuthMode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setActivePage("welcome");
  }, [setActivePage]);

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
      playClick();
    } catch {
      setError("Authentication request failed");
    } finally {
      setBusy(false);
    }
  };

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

  const handleSignOut = async () => {
    setError("");
    setBusy(true);
    try {
      await signOut();
      playClick();
    } finally {
      setBusy(false);
    }
  };

  const user = session?.user;
  const isGuest = Boolean(
    user &&
    "isAnonymous" in user &&
    (user as { isAnonymous?: boolean }).isAnonymous,
  );

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-white focus:text-black focus:font-bold focus:shadow-lg focus:outline-none"
      >
        Skip to main content
      </a>
      <main
        id="main-content"
        className="relative flex flex-col items-center justify-center min-h-dvh bg-neutral-900 text-white font-mono p-4"
      >
        <div
          className={`w-full ${
            user ? "max-w-sm md:max-w-md" : "max-w-sm md:max-w-3xl"
          } p-6 md:p-8 bg-black/40 border-4 border-white/20 shadow-2xl`}
        >
          <div
            className={`grid gap-6 md:gap-8 items-center ${
              user ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2"
            }`}
          >
            <div className="flex flex-col items-center">
              <h1 className="text-4xl md:text-5xl font-black text-white tracking-widest uppercase [text-shadow:-2px_-2px_0_#000,2px_-2px_0_#000,-2px_2px_0_#000,2px_2px_0_#000] mb-2 text-center leading-tight">
                BLOCK
                <br />
                SHOOTER
              </h1>

              <p className="text-gray-300 font-black uppercase tracking-widest text-xs md:text-sm mb-6 text-center">
                8-Player Arena FPS
              </p>

              {isPending ? (
                <p className="w-full py-4 text-center text-xs uppercase tracking-widest text-gray-400">
                  Checking session...
                </p>
              ) : user ? (
                <div className="w-full flex flex-col gap-3">
                  <div className="w-full px-4 py-3 bg-white/5 border-2 border-white/10 flex items-center justify-between">
                    <span className="text-sm font-black truncate">
                      {user.name}
                    </span>
                    <span className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 bg-white/10 text-gray-300">
                      {isGuest ? "Guest" : "Account"}
                    </span>
                  </div>

                  <Link
                    to="/play"
                    viewTransition
                    onClick={() => playClick()}
                    className="w-full py-4 flex items-center justify-center gap-3 bg-black/60 border-l-4 border-transparent hover:border-white hover:bg-white/10 text-gray-200 hover:text-white text-lg md:text-xl font-black tracking-widest uppercase transition-all duration-300 ease-out cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                  >
                    <UserRoundPlus className="w-6 h-6 text-gray-400 group-hover:text-white transition-colors" />
                    Join Match
                  </Link>

                  <Link
                    to="/settings"
                    onClick={() => playClick()}
                    className="w-full py-2.5 flex items-center justify-center gap-2 border-2 border-white/15 hover:border-white hover:bg-white/10 text-xs font-black uppercase tracking-widest text-gray-300 hover:text-white transition-colors"
                  >
                    Settings
                  </Link>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSignOut}
                    className="w-full py-2.5 flex items-center justify-center gap-2 border-2 border-white/15 hover:border-red-400/70 hover:bg-red-500/10 text-xs font-black uppercase tracking-widest text-gray-300 hover:text-red-300 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign Out
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGuestPlay}
                  className="w-full py-4 flex items-center justify-center gap-3 bg-white text-black hover:bg-gray-200 text-base md:text-lg font-black tracking-widest uppercase transition-colors cursor-pointer disabled:opacity-50"
                >
                  <UserRoundPlus className="w-5 h-5" />
                  Play as Guest
                </button>
              )}

              <div className="mt-6 flex flex-col items-center gap-1.5 w-full border-t-2 border-white/10 pt-4">
                <div className="flex items-center gap-2 text-gray-300 select-none">
                  <Monitor className="w-4 h-4 animate-pulse opacity-75" />
                  <span className="text-[10px] md:text-xs font-black tracking-wider">
                    Desktop Only{" | "}
                    <span className="text-gray-400">v{appVersion}.alpha</span>
                  </span>
                </div>

                <p className="text-[10px] text-gray-400 uppercase tracking-widest font-bold select-none">
                  Server dictates Game Mode
                </p>
              </div>
            </div>

            {!user && (
              <div className="w-full flex flex-col gap-3 md:border-l-2 md:border-white/10 md:pl-8 min-h-102.5">
                {isPending ? (
                  <div className="flex-1 flex items-center justify-center text-xs uppercase tracking-widest text-gray-400">
                    Checking session...
                  </div>
                ) : (
                  <>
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
                        htmlFor="auth-name"
                        className="text-[10px] font-black uppercase tracking-widest text-gray-400"
                      >
                        Callsign
                      </label>
                      <input
                        id="auth-name"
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
                      htmlFor="auth-email"
                      className="text-[10px] font-black uppercase tracking-widest text-gray-400"
                    >
                      Email
                    </label>
                    <input
                      id="auth-email"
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
                      htmlFor="auth-password"
                      className="text-[10px] font-black uppercase tracking-widest text-gray-400"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="auth-password"
                        type={showPassword ? "text" : "password"}
                        required
                        minLength={8}
                        autoComplete={
                          mode === "signup"
                            ? "new-password"
                            : "current-password"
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

                  <p
                    role="alert"
                    className="min-h-4 text-xs font-bold text-red-400"
                  >
                    {error}
                  </p>

                  <button
                    type="submit"
                    disabled={busy}
                    className="mt-auto w-full py-3 bg-black/60 border-2 border-white/20 hover:border-white hover:bg-white/10 text-gray-200 hover:text-white font-black uppercase tracking-widest text-sm transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {busy
                      ? "Working..."
                      : mode === "signup"
                        ? "Create Account"
                        : "Sign In"}
                  </button>
                </form>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        <footer className="absolute bottom-6 left-1/2 -translate-x-1/2 text-white text-[10px] font-black tracking-[0.2em] whitespace-nowrap">
          Made by{" "}
          <a
            href="https://github.com/bbs220/block-shooter"
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors duration-200 underline underline-offset-4 decoration-white/20 hover:decoration-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            bbs220
          </a>
        </footer>
      </main>
    </>
  );
};

export default WelcomePage;
