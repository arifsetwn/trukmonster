// One Web Audio graph per device. Only the selected output is audible.
export function createSound() {
  let context: AudioContext | undefined,
    master: GainNode | undefined,
    music: GainNode | undefined,
    engine: OscillatorNode | undefined,
    volume: GainNode | undefined;
  let enabled = false,
    phase = "lobby",
    loaded = false;
  function active() {
    return enabled && !document.hidden && context?.state === "running";
  }
  function sync() {
    if (!context || !master || !music) return;
    const t = context.currentTime;
    master.gain.setTargetAtTime(enabled && !document.hidden ? 1 : 0, t, 0.015);
    music.gain.setTargetAtTime(
      phase === "pause"
        ? 0
        : phase === "play" || phase === "practice"
          ? 0.35
          : 0.24,
      t,
      0.09,
    );
  }
  document.addEventListener("visibilitychange", sync);
  function unlock() {
    if (!window.AudioContext) return;
    if (!context) {
      const ctx = (context = new AudioContext());
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      const bed = (music = ctx.createGain());
      bed.connect(master);
      volume = ctx.createGain();
      volume.gain.value = 0;
      volume.connect(master);
      engine = ctx.createOscillator();
      engine.type = "sawtooth";
      engine.connect(volume);
      engine.start();
      ctx.onstatechange = sync;
      sync();
      fetch("/raptor-rally.mp3")
        .then((r) => r.arrayBuffer())
        .then((data) => ctx.decodeAudioData(data))
        .then((buffer) => {
          const loop = ctx.createBufferSource();
          loop.buffer = buffer;
          loop.loop = true;
          loop.connect(bed);
          loop.start();
          loaded = true;
        })
        .catch(() => console.warn("Musik tidak dapat dimuat"));
    }
    if (context.state !== "running") context.resume().catch(() => {});
  }
  function update(
    on: boolean,
    next: string,
    speed: number,
    gas: boolean,
    boost: boolean,
    mini: boolean,
  ) {
    if (on !== enabled || phase !== next) {
      enabled = on;
      phase = next;
      sync();
    }
    if (!context || !engine || !volume || !active()) return;
    const driving = phase === "play" || phase === "practice";
    volume.gain.setTargetAtTime(
      driving ? (gas ? 0.036 : 0.017) : 0,
      context.currentTime,
      0.05,
    );
    engine.frequency.setTargetAtTime(
      (mini ? 105 : 37) + speed * 3 + (boost ? 22 : 0),
      context.currentTime,
      0.08,
    );
  }
  function tone(hz: number, len = 0.14) {
    if (!context || !active()) return;
    const a = context.createOscillator(),
      g = context.createGain();
    a.frequency.value = hz;
    a.type = "triangle";
    g.gain.setValueAtTime(0.12, context.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + len);
    a.connect(g).connect(master!);
    a.start();
    a.stop(context.currentTime + len);
  }
  let crunch: AudioBuffer | undefined;
  function crush(stage: number) {
    if (!active() || !context) return;
    const ctx = context;
    if (!crunch) {
      crunch = ctx.createBuffer(
        1,
        Math.floor(ctx.sampleRate * 0.26),
        ctx.sampleRate,
      );
      const samples = crunch.getChannelData(0);
      for (let i = 0; i < samples.length; i++)
        samples[i] =
          (Math.random() * 2 - 1) *
          Math.exp((-5 * i) / samples.length) *
          (0.45 + 0.55 * Math.cos(i * 0.0017));
    }
    const noise = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      level = ctx.createGain();
    noise.buffer = crunch;
    filter.frequency.value = stage === 1 ? 2300 : 950;
    level.gain.value = 0.45;
    noise.connect(filter).connect(level).connect(master!);
    noise.start();
    tone(stage === 1 ? 112 : 69, 0.2);
  }
  function roar() {
    if (!context || !active()) return;
    const ctx = context,
      t = ctx.currentTime;
    for (const hz of [146, 77]) {
      const osc = ctx.createOscillator(),
        gain = ctx.createGain(),
        filter = ctx.createBiquadFilter();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(hz, t);
      osc.frequency.exponentialRampToValueAtTime(hz * 1.5, t + 0.14);
      osc.frequency.exponentialRampToValueAtTime(hz * 0.37, t + 0.82);
      filter.frequency.value = 530;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
      osc.connect(filter).connect(gain).connect(master!);
      osc.start();
      osc.stop(t + 0.86);
    }
  }

  function effect(type: string, value: number, len: number) {
    if (!active()) return;
    if (type === "roar") roar();
    if (type === "crush") crush(value);
    if (type === "tone" && Number.isFinite(value) && Number.isFinite(len))
      tone(
        Math.min(2500, Math.max(40, value)),
        Math.min(1, Math.max(0.03, len)),
      );
  }
  return {
    unlock,
    update,
    effect,
    active,
    get running() {
      return context?.state === "running";
    },
    get musicReady() {
      return loaded;
    },
  };
}
