import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useAppStore } from "../stores/useAppStore";

const BASE_HEIGHTS = [
  0.35, 0.72, 0.48, 0.9, 0.55, 0.3, 0.82, 0.64, 0.42, 0.95, 0.5, 0.76, 0.38,
  0.85, 0.6, 0.45, 0.68, 0.4, 0.88, 0.52, 0.34, 0.78, 0.62, 0.46,
];

const HubWaveform = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const musicVolume = useAppStore((s) => s.settings.musicVolume);
  const masterVolume = useAppStore((s) => s.settings.masterVolume);
  const isMuted = musicVolume <= 0 || masterVolume <= 0;

  useGSAP(
    () => {
      if (!containerRef.current || isMuted) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const bars = containerRef.current!.querySelectorAll("[data-wave-bar]");
        bars.forEach((bar, i) => {
          gsap.to(bar, {
            scaleY: 0.2 + ((i * 7) % 10) * 0.085,
            duration: 0.6 + (i % 4) * 0.18,
            repeat: -1,
            yoyo: true,
            ease: "sine.inOut",
            delay: (i % 6) * 0.08,
          });
        });
      });
      return () => mm.revert();
    },
    { scope: containerRef, dependencies: [isMuted] },
  );

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none select-none flex items-end justify-center gap-2 sm:gap-3 h-40 opacity-35 font-mono"
    >
      {BASE_HEIGHTS.map((h, i) => (
        <div key={i} className="flex flex-col items-center gap-2">
          <div
            data-wave-bar
            className={`w-1.5 sm:w-2 origin-bottom transition-colors ${
              isMuted ? "bg-white/20" : "bg-marathon-accent"
            }`}
            style={{
              height: `${Math.round(h * 120)}px`,
              transform: isMuted ? "scaleY(0.15)" : undefined,
            }}
          />
          <span className="text-[9px] leading-none tabular-nums text-white/40">
            {String(i + 1).padStart(2, "0")}
          </span>
        </div>
      ))}
    </div>
  );
};

export default HubWaveform;
