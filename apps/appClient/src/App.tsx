import { useEffect, useRef } from "react";
import { Outlet, useLocation } from "react-router";
import { Toaster } from "react-hot-toast";
import { useSession } from "./lib/authClient";
import { useAppStore } from "./stores/useAppStore";
import { soundBank } from "./utils/assetPaths";

const apiBase = import.meta.env.PROD ? "" : "http://localhost:9208";

function App() {
  const { data: session } = useSession();
  const location = useLocation();
  const setSettings = useAppStore((state) => state.setSettings);
  const masterVolume = useAppStore((state) => state.settings.masterVolume);
  const musicVolume = useAppStore((state) => state.settings.musicVolume);
  const hubAudioRef = useRef<HTMLAudioElement | null>(null);
  const isCanvasRoute =
    location.pathname.startsWith("/play") ||
    location.pathname.startsWith("/range");

  // persist hub music across route changes and pause only on canvas routes
  useEffect(() => {
    if (!hubAudioRef.current) {
      const audio = new Audio(soundBank.hubMusic);
      audio.loop = true;
      hubAudioRef.current = audio;
    }
    const audio = hubAudioRef.current;
    audio.volume = Math.max(0, Math.min(1, masterVolume * musicVolume));

    if (isCanvasRoute) {
      audio.pause();
      return;
    }

    const tryPlay = () => {
      audio.play().catch(() => {
        // wait for first user gesture if autoplay is blocked
      });
    };
    tryPlay();
    window.addEventListener("pointerdown", tryPlay, { once: true });
    window.addEventListener("keydown", tryPlay, { once: true });
    return () => {
      window.removeEventListener("pointerdown", tryPlay);
      window.removeEventListener("keydown", tryPlay);
    };
  }, [isCanvasRoute, masterVolume, musicVolume]);

  // hydrate persisted settings once a user or guest session is active
  useEffect(() => {
    if (!session?.user?.id) return;
    let cancelled = false;
    fetch(`${apiBase}/api/settings`, { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.settings) {
          setSettings(data.settings);
        }
      })
      .catch(() => {
        // keep local settings fallback on network error
      });
    return () => {
      cancelled = true;
    };
  }, [session?.user?.id, setSettings]);

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-white focus:text-black focus:font-bold focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-black"
      >
        Skip to main content
      </a>
      <div className="font-inter overflow-x-hidden h-full w-full">
        <Outlet />
      </div>
      <Toaster position="bottom-right" />
    </>
  );
}

export default App;
