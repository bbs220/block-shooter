import { useEffect } from "react";
import { Outlet } from "react-router";
import { Toaster } from "react-hot-toast";
import { useSession } from "./lib/authClient";
import { useAppStore } from "./stores/useAppStore";
import DevDebugPane from "./components/DevDebugPane";

const apiBase = import.meta.env.PROD ? "" : "http://localhost:9208";

function App() {
  const { data: session } = useSession();
  const setSettings = useAppStore((state) => state.setSettings);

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
      {!import.meta.env.PROD && <DevDebugPane />}
    </>
  );
}

export default App;
