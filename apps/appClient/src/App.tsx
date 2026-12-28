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

  // global delegated click and hover sounds for hub ui elements
  useEffect(() => {
    if (isCanvasRoute) return;
    const clickAudio = new Audio(soundBank.click);
    clickAudio.preload = "auto";
    let lastHoverAt = 0;
    let lastHovered: Element | null = null;

    const getInteractive = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return null;
      const el = target.closest("button, a, [role='button']");
      if (!el) return null;
      if (el.matches(":disabled, [aria-disabled='true']")) return null;
      return el;
    };

    const playUi = (scale: number) => {
      const { masterVolume: m, sfxVolume: s } = useAppStore.getState().settings;
      const vol = Math.max(0, Math.min(1, m * s * scale));
      if (vol <= 0) return;
      clickAudio.volume = vol;
      clickAudio.currentTime = 0;
      clickAudio.play().catch(() => {
        // ignore autoplay blocks before first gesture
      });
    };

    const onPointerDown = (e: PointerEvent) => {
      if (getInteractive(e.target)) playUi(0.7);
    };

    const onPointerOver = (e: PointerEvent) => {
      const el = getInteractive(e.target);
      if (!el || el === lastHovered) return;
      lastHovered = el;
      const now = performance.now();
      if (now - lastHoverAt < 60) return;
      lastHoverAt = now;
      playUi(0.22);
    };

    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointerover", onPointerOver);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerover", onPointerOver);
    };
  }, [isCanvasRoute]);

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
