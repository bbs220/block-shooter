let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume();
  }
  return audioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = ctx.sampleRate * 0.5;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

// play distinct procedural weapon sound by category returning true if handled
export function playProceduralWeaponSound(
  category: string,
  volume: number,
): boolean {
  if (volume <= 0) return false;
  const ctx = getCtx();
  if (!ctx) return false;
  const now = ctx.currentTime;
  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(Math.min(1, volume), now);
  masterGain.connect(ctx.destination);

  if (category === "Assault Rifle") {
    // punchy mid range crack with subtle body thump
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.09);
    filter.Q.value = 0.9;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.75, now);
    nGain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
    src.connect(filter).connect(nGain).connect(masterGain);
    src.start(now);
    src.stop(now + 0.11);

    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.07);
    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(0.45, now);
    oGain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
    osc.connect(oGain).connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
    return true;
  }

  if (category === "Burst Rifle") {
    // crisp tight metallic pulse crack
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1900, now);
    filter.frequency.exponentialRampToValueAtTime(520, now + 0.085);
    filter.Q.value = 1.4;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.7, now);
    nGain.gain.exponentialRampToValueAtTime(0.01, now + 0.09);
    src.connect(filter).connect(nGain).connect(masterGain);
    src.start(now);
    src.stop(now + 0.1);
    return true;
  }

  if (category === "Pistol") {
    // sharp crisp sidearm snap
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.setValueAtTime(750, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.7, now);
    nGain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
    src.connect(filter).connect(nGain).connect(masterGain);
    src.start(now);
    src.stop(now + 0.09);

    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(70, now + 0.06);
    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(0.4, now);
    oGain.gain.exponentialRampToValueAtTime(0.01, now + 0.07);
    osc.connect(oGain).connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
    return true;
  }

  if (category === "Shotgun") {
    // heavy low pass noise blast plus sub bass drop
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.24);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.9, now);
    nGain.gain.exponentialRampToValueAtTime(0.01, now + 0.26);
    src.connect(filter).connect(nGain).connect(masterGain);
    src.start(now);
    src.stop(now + 0.27);

    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(35, now + 0.16);
    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(0.75, now);
    oGain.gain.exponentialRampToValueAtTime(0.01, now + 0.18);
    osc.connect(oGain).connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.19);
    return true;
  }

  if (category === "Sniper") {
    // sharp crack transient with long filtered tail
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + 0.36);
    filter.Q.value = 1.2;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(1.0, now);
    nGain.gain.exponentialRampToValueAtTime(0.01, now + 0.38);
    src.connect(filter).connect(nGain).connect(masterGain);
    src.start(now);
    src.stop(now + 0.4);
    return true;
  }

  if (category === "Railgun") {
    // high to low sci fi zap sweep with metallic crunch
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.28);
    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(0.55, now);
    oGain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
    osc.connect(oGain).connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.31);

    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.setValueAtTime(1800, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.5, now);
    nGain.gain.exponentialRampToValueAtTime(0.01, now + 0.14);
    src.connect(filter).connect(nGain).connect(masterGain);
    src.start(now);
    src.stop(now + 0.15);
    return true;
  }

  if (category === "Fusion Rifle") {
    // bright energy pulse burst
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.18);
    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(0.65, now);
    oGain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
    osc.connect(oGain).connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.21);
    return true;
  }

  if (category === "SMG") {
    // tight snappy high pass pop
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.setValueAtTime(950, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.55, now);
    nGain.gain.exponentialRampToValueAtTime(0.01, now + 0.065);
    src.connect(filter).connect(nGain).connect(masterGain);
    src.start(now);
    src.stop(now + 0.07);
    return true;
  }

  if (category === "Flamethrower") {
    // soft band pass white noise whoosh
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(420, now);
    filter.Q.value = 0.7;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.38, now);
    nGain.gain.exponentialRampToValueAtTime(0.01, now + 0.18);
    src.connect(filter).connect(nGain).connect(masterGain);
    src.start(now);
    src.stop(now + 0.19);
    return true;
  }

  return false;
}

// play mechanical procedural reload click clack
export function playProceduralReloadSound(volume: number): void {
  if (volume <= 0) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(Math.min(1, volume * 0.7), now);
  masterGain.connect(ctx.destination);

  const clicks = [
    { offset: 0.0, freq: 680, dur: 0.04 },
    { offset: 0.14, freq: 420, dur: 0.05 },
    { offset: 0.34, freq: 920, dur: 0.045 },
  ];
  for (const c of clicks) {
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(c.freq, now + c.offset);
    filter.Q.value = 3.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.6, now + c.offset);
    g.gain.exponentialRampToValueAtTime(0.01, now + c.offset + c.dur);
    src.connect(filter).connect(g).connect(masterGain);
    src.start(now + c.offset);
    src.stop(now + c.offset + c.dur + 0.01);
  }
}
