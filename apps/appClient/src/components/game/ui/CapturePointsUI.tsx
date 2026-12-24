import { DEFAULT_CAPTURE_POINTS, type CapturePointState } from "@block-shooter/shared";
import { useGameStore } from "../../../stores/useGameStore";

type CapturePointsUIProps = {
  points?: CapturePointState[];
};

const CapturePointsUI = ({ points }: CapturePointsUIProps = {}) => {
  const mode = useGameStore((state) => state.mode);
  const matchState = useGameStore((state) => state.matchState);
  const livePoints = useGameStore((state) => state.capturePoints);
  const activePoints = points ?? livePoints ?? DEFAULT_CAPTURE_POINTS;

  if (mode !== "ctp" || matchState === "waiting") return null;

  return (
    <div
      role="region"
      aria-label="Capture points"
      className="fixed top-24 left-1/2 -translate-x-1/2 z-10 flex items-center gap-3 pointer-events-none font-mono"
    >
      {activePoints.map((pt) => {
        const bgClass =
          pt.owner === "red"
            ? "bg-red-600/70 border-red-400"
            : pt.owner === "blue"
              ? "bg-blue-600/70 border-blue-400"
              : "bg-black/60 border-white/30";
        const barClass =
          pt.owner === "red"
            ? "bg-red-400"
            : pt.owner === "blue"
              ? "bg-blue-400"
              : "bg-white";

        return (
          <div
            key={pt.id}
            className={`w-14 flex flex-col items-center border-2 backdrop-blur-sm ${bgClass}`}
          >
            <span className="text-sm font-black text-white leading-none py-1">
              {pt.id}
            </span>
            <div className="w-full h-1.5 bg-black/60">
              <div
                className={`h-full transition-all duration-150 ${barClass}`}
                style={{ width: `${Math.max(0, Math.min(100, pt.progress))}%` }}
              />
            </div>
            <span className="text-[10px] font-bold text-gray-200 tabular-nums py-0.5">
              {Math.round(pt.progress)}%
            </span>
          </div>
        );
      })}
    </div>
  );
};

export default CapturePointsUI;
