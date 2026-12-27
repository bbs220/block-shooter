import { useEffect, useRef } from "react";
import useSound from "use-sound";
import { useGameStore } from "../../stores/useGameStore";
import { useAppStore } from "../../stores/useAppStore";
import { soundBank } from "../../utils/assetPaths";

const SoundManager = () => {
  const channel = useGameStore((state) => state.channel);
  const localId = useGameStore((state) => state.localId);
  const masterVolume = useAppStore((state) => state.settings.masterVolume);
  const sfxVolume = useAppStore((state) => state.settings.sfxVolume);
  const effectiveSfx = masterVolume * sfxVolume;

  const [playHit] = useSound(soundBank.hit, { volume: effectiveSfx });
  const [playKill] = useSound(soundBank.kill, {
    volume: Math.min(1, effectiveSfx * 1.25),
  });

  const playRefs = useRef({ hit: playHit, kill: playKill });

  useEffect(() => {
    playRefs.current = { hit: playHit, kill: playKill };
  }, [playHit, playKill]);

  useEffect(() => {
    if (!channel || !localId) return;

    const onHitConfirm = (data: { shooterId: string }) => {
      if (data.shooterId === localId) {
        playRefs.current.hit();
      }
    };

    const onKillFeed = (data: { shooterId: string }) => {
      if (data.shooterId === localId) {
        playRefs.current.kill();
      }
    };

    channel.on("hit_confirm", onHitConfirm);
    channel.on("kill_feed", onKillFeed);

    return () => {
      channel.off("hit_confirm", onHitConfirm);
      channel.off("kill_feed", onKillFeed);
    };
  }, [channel, localId]);

  return null;
};

export default SoundManager;
