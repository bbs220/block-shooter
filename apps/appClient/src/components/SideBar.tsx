import { Keyboard, LogOut } from "lucide-react";
import { Link } from "react-router";
import { useAppStore } from "../stores/useAppStore";
import { useGameStore } from "../stores/useGameStore";

const SideBar = () => {
  const { showControls, setShowControls, appVersion } = useAppStore();
  const isLocked = useGameStore((state) => state.isLocked);
  const matchState = useGameStore((state) => state.matchState);

  if (isLocked || matchState === "ended") {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Pause menu"
      className="fixed bottom-16 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center gap-2 font-mono pointer-events-auto"
    >
      <div className="flex items-center gap-2 bg-black/70 border-2 border-white/20 p-2 backdrop-blur-sm">
        <button
          type="button"
          onClick={() => setShowControls(!showControls)}
          role="switch"
          aria-checked={showControls}
          aria-label="Toggle game controls display"
          className={`flex items-center gap-2 px-4 py-2 border-2 text-xs font-black uppercase tracking-widest transition-colors cursor-pointer ${
            showControls
              ? "border-white bg-white/10 text-white"
              : "border-white/20 bg-black/40 text-gray-400 hover:border-white hover:text-white"
          }`}
        >
          <Keyboard size={16} />
          <span>Controls: {showControls ? "On" : "Off"}</span>
        </button>

        <Link
          to="/"
          className="flex items-center gap-2 px-4 py-2 border-2 border-red-500/50 bg-red-500/10 hover:bg-red-500/20 hover:border-red-500 text-red-300 text-xs font-black uppercase tracking-widest transition-colors"
        >
          <LogOut size={16} />
          <span>Leave</span>
        </Link>
      </div>

      <span className="text-[10px] text-gray-500 tracking-[0.2em] select-none">
        {`v${appVersion}.alpha`}
      </span>
    </div>
  );
};

export default SideBar;
