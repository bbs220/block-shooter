import { LogOut } from "lucide-react";
import { Link } from "react-router";
import { useAppStore } from "../stores/useAppStore";
import { useGameStore } from "../stores/useGameStore";

const PauseMenu = () => {
  const appVersion = useAppStore((state) => state.appVersion);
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
        <Link
          to="/"
          className="flex items-center gap-2 px-5 py-2 border-2 border-red-500/50 bg-red-500/10 hover:bg-red-500/20 hover:border-red-500 text-red-300 text-xs font-black uppercase tracking-widest transition-colors"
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

export default PauseMenu;
