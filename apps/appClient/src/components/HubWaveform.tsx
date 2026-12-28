import { useRef } from "react";
import { Volume2, VolumeX } from "lucide-react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useAppStore } from "../stores/useAppStore";

const BAR_COUNT = 16;
const BASE_HEIGHTS = [
  0.35, 0.72, 0.48, 0.9, 0.55, 0.3, 0.82, 0.64, 0.42, 0.95, 0.5, 0.76, 0.38,
  0.85, 0.6, 0.45,
];

const HubWaveform = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const settings = useAppStore((s) => s.settings);
  const setSettings = useAppStore((s) => s.setSettings);
  const isMuted = settings.musicVolume <= 0 || settings.masterVolume <= 0;

  useGSAP(
    () => {
      if (!containerRef.current || isMuted) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const bars = containerRef.current!.querySelectorAll("[data-wave-bar]");
        bars.forEach((bar, i) => {
          gsap.to(bar, {
            scaleY: 0.25 + ((i * 7) % 10) * 0.08,
            duration: 0.55 + (i % 4) * 0.18,
            repeat: -1,
            yoyo: true,
            ease: "sine.inOut",
            delay: (i % 5) * 0.09,
          });
        });
      });
      return () => mm.revert();
    },
    { scope: containerRef, dependencies: [isMuted] },
  );

  const toggleMute = () => {
    setSettings({
      ...settings,
      musicVolume: isMuted ? 0.25 : 0,
    });
  };

  return (
    <div
      ref={containerRef}
      className="mt-10 flex items-center gap-4 border border-white/15 bg-black/50 px-4 py-2.5 backdrop-blur-sm font-mono select-none"
    >
      <button
        type="button"
        onClick={toggleMute}
        aria-label={isMuted ? "Unmute hub music" : "Mute hub music"}
        className="text-gray-400 hover:text-marathon-accent transition-colors cursor-pointer shrink-0"
      >
        {isMuted ? (
          <VolumeX className="w-4 h-4" />
        ) : (
          <Volume2 className="w-4 h-4 text-marathon-accent" />
        )}
      </button>

      <div className="flex items-end gap-1.5 h-8">
        {BASE_HEIGHTS.slice(0, BAR_COUNT).map((h, i) => (
          <div key={i} className="flex flex-col items-center gap-1">
            <div
              data-wave-bar
              className={`w-1 origin-bottom transition-colors ${
                isMuted ? "bg-white/20" : "bg-marathon-accent/80"
              }`}
              style={{
                height: `${Math.round(h * 22)}px`,
                transform: isMuted ? "scaleY(0.25)" : undefined,
              }}
            />
            <span className="text-[7px] leading-none tabular-nums text-gray-500">
              {String(i + 1).padStart(2, "0")}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default HubWaveform;
