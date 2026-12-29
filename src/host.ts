import { Quality } from "./quality.ts";
import { Pacing } from "./pacing.ts";
import { io } from "socket.io-client";
import QRCode from "qrcode";
import { root, el } from "./main";
import { Sim, dt } from "./sim";
import { empty } from "./rules";
import { view } from "./view";
const quality = new Quality();
const sim = new Sim(),
  screen3 = view(sim),
  socket = io(),
  bench = location.pathname === "/benchmark";
let pendingResume = 0,
  dirty = true;
addEventListener("resize", () => (dirty = true));
let phase = "lobby",
  previous = "",
  phone = false,
  ready = false,
  remote = false,
  round = 0,
  lastInput = 0,
  keys = new Set<string>(),
  input = empty(),
  clock = 0,
  best = 0,
  count = 3,
  toastUntil = 0,
  pausedFor = "",
  sound = true,
  context: AudioContext | undefined;
let engine: OscillatorNode | undefined, volume: GainNode | undefined;
const labels: Record<string, string> = {
  lobby: "Lobi",
  practice: "Latihan",
  play: "Bermain",
  count: "Bersiap",
  pause: "Jeda",
  result: "Hasil",
};
const button = (key: string, label: string) =>
  `<button id="${key}">${label}</button>`;
root.innerHTML = `<section id="home">
<div class="brand"><i class="flag"></i> THUNDER YARD</div>
<div class="options">${button("audio", "Suara ON")}${button("quality", quality.label)}</div>
<div class="menu"><h1>Monster<br><strong>Stunt</strong><br><em>Arena</em></h1>
<p>Freestyle &nbsp; / &nbsp; 120 detik</p>
${button("play", "Mulai Main")}${button("learn", "Latihan")}
<div class="connect"><canvas id="qr"></canvas><div><b id="connection">Hubungkan HP</b><small id="hint">Pindai QR untuk menyetir</small><span id="code"></span></div></div></div>
<div class="model"><i></i> Raptor Volt</div>
<footer><b>W A S D</b> Kemudi &nbsp; <b>Spasi</b> Aum &nbsp; <b>Shift</b> Nitro &nbsp; <b>R</b> Reset &nbsp; <b>Esc</b> Jeda</footer></section>
<section hidden id="hud"><div id="score"></div><div id="time"></div>${button("stop", "Jeda")}<div id="toast"></div><div id="speed"></div><div id="nitro">NITRO <div><i></i></div></div><div id="bonus"></div><div id="lesson"></div></section>
<section id="dialog" hidden></section><pre id="debug" hidden></pre>`;
const dialog = el("dialog");
function tone(hz: number, len = 0.14) {
  if (!context || !sound) return;
  const a = context.createOscillator(),
    g = context.createGain();
  a.frequency.value = hz;
  a.type = "triangle";
  g.gain.setValueAtTime(0.12, context.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + len);
  a.connect(g).connect(context.destination);
  a.start();
  a.stop(context.currentTime + len);
}
function audio() {
  if (sound && window.AudioContext) {
    context ??= new AudioContext();
    context.resume().catch(() => {});
    if (!engine) {
      engine = context.createOscillator();
      volume = context.createGain();
      engine.type = "sawtooth";
      volume.gain.value = 0;
      engine.connect(volume).connect(context.destination);
      engine.start();
    }
  }
}
window.addEventListener("pointerdown", audio);
el("audio").onclick = () => {
  sound = !sound;
  el("audio").textContent = sound ? "Suara ON" : "Suara OFF";
  if (sound) {
    audio();
    tone(540);
  }
};
el("quality").onclick = () => {
  quality.cycle();
  el("quality").textContent = quality.label;
  dirty = true;
};
function status() {
  el("connection").textContent = ready
    ? "HP siap"
    : phone
      ? "HP terhubung"
      : "Hubungkan HP";
  el("hint").textContent = ready
    ? "Tekan Mulai di HP atau TV"
    : phone
      ? "Pilih kontrol di HP"
      : "Pindai QR untuk menyetir";
}
function state() {
  if (socket.connected)
    socket.emit("state", {
      phase,
      id: round,
      status: labels[phase],
      hostResume: phase === "pause" && pausedFor !== "Jeda",
      score: sim.score.total,
      speed: sim.speed,
      nitro: sim.score.nitro,
      remaining: 120 - sim.time,
      cooldown: Math.ceil(sim.fun.cooldown),
    });
}
socket.on("connect", () => socket.emit("create"));
socket.on("room", ({ ip, code }) => {
  const url = new URL("/controller", location.origin);
  if (["localhost", "127.0.0.1", "0.0.0.0"].includes(url.hostname) && ip)
    url.hostname = ip;
  url.searchParams.set("room", code);
  QRCode.toCanvas(el("qr"), url.href, { width: 240, margin: 3 });
  el("code").textContent = code;
  state();
});
function connection(on: boolean) {
  phone = on;
  ready = false;
  input = empty();
  status();
  if (remote) {
    sim.score.chain = 0;
    pause("Koneksi HP terputus");
  }
  state();
}
socket.on("phone", connection);
socket.on("disconnect", () => {
  connection(false);
  el("code").textContent = "Offline";
  (el("qr") as HTMLCanvasElement).width = 0;
});
socket.on("input", (d) => {
  if (ready && round === d.id) {
    lastInput = performance.now();
    if (phase === "pause" && pendingResume > lastInput) {
      resume();
      return;
    }
    if (remote && driving()) input = d;
  }
});
socket.on("action", (d, ack) => {
  ack();
  if (d.id !== round || bench) return;
  if (d.key === "ready") {
    ready = true;
    lastInput = performance.now();
    status();
    if (phase === "pause")
      el("reason").textContent = pausedFor =
        "HP siap. Lanjutkan dari layar utama.";
    return;
  }
  if (d.key === "calibrate") {
    ready = false;
    status();
    if (remote) pause("Kalibrasi ulang HP");
    return;
  }
  if (!ready) return;
  if (d.key === "start" && ["lobby", "result"].includes(phase)) start(false);
  else if (remote) {
    if (d.key === "start" && phase === "pause" && pausedFor === "Jeda")
      resume();
    if (d.key === "start" && phase === "practice") start(false);
    if (d.key === "reset") reset();
    if (d.key === "roar") roar();
    if (d.key === "pause") pause("Jeda");
  }
});
setInterval(state, 150);
function driving() {
  return phase === "play" || phase === "practice";
}
function focus() {
  (dialog.hidden ? el("play") : dialog.querySelector("button"))?.focus({
    preventScroll: true,
  });
}
function change(next: string) {
  dirty = true;
  pendingResume = 0;
  if (phase !== "count" || next !== "play") keys.clear();
  phase = next;
  input = empty();
  clock = 0;
  toastUntil = 0;
  el("home").hidden = phase !== "lobby";
  el("hud").hidden = !driving();
  el("lesson").hidden = phase !== "practice";
  dialog.hidden = driving() || phase === "lobby";
  dialog.innerHTML = "";
  state();
}
function start(practice: boolean) {
  remote = ready;
  sim.restart();
  round++;
  change(practice ? "practice" : "count");
  count = 3;
  tone(440);
  if (practice)
    el("lesson").innerHTML =
      "Tahan gas ke ramp pertama. Belok kiri atau kanan, rem untuk berhenti. R untuk reset. " +
      button("go", "Mulai ronde");
  if (practice) el("go").onclick = () => start(false);
  else el("lesson").innerHTML = "";
}
function reset() {
  if (driving() && sim.cool <= 0) {
    sim.reset();
    toast("Kembali ke start");
  }
}
function resume() {
  if (document.hidden) return;
  if (remote && ready && performance.now() - lastInput > 250) {
    pendingResume = performance.now() + 1500;
    el("reason").textContent = "Menunggu sinyal HP…";
    return;
  }
  if (remote && !ready) {
    el("reason").textContent = "Tunggu HP siap atau gunakan keyboard.";
    return;
  }
  change(previous);
}
function pause(why: string) {
  if (!driving() && phase !== "count") return;
  previous = phase;
  pausedFor = why;
  change("pause");
  dialog.innerHTML = `<h2>Jeda</h2><p id="reason">${why}</p>${button("resume", "Lanjutkan")}${remote ? button("keyboard", "Pakai keyboard") : ""}${button("quit", "Akhiri ronde")}`;
  el("resume").onclick = resume;
  if (remote)
    el("keyboard").onclick = () => {
      remote = false;
      resume();
    };
  el("quit").onclick = () => (previous === "practice" ? home() : finish());
  focus();
}
function home() {
  remote = false;
  sim.restart();
  change("lobby");
  focus();
}
function finish() {
  if (phase === "result") return;
  change("result");
  const s = sim.score;
  best = Math.max(best, s.total);
  tone(880, 0.65);
  dialog.innerHTML = `<p class="titlePrize">${sim.fun.title(s)}</p><p>Skor akhir</p><h2>${s.total.toLocaleString("id-ID")}</h2><p>Rekor sesi ${best} · Combo terbaik ${s.best} · ${Math.round(s.peak)} km/jam</p>
 <p>${
   Object.entries(s.counts)
     .map(([n, v]) => n + " ×" + v)
     .join(" · ") || "Belum ada atraksi"
 }</p>${button("retry", "Main lagi")}${button("back", "Kembali ke lobi")}`;
  el("retry").onclick = () => start(false);
  el("back").onclick = home;
  focus();
}
function toast(t: string) {
  el("toast").textContent = t;
  toastUntil = performance.now() + 1450;
}
let crunch: AudioBuffer | undefined;
sim.onCrush = (stage) => {
  if (!sound || !context) return;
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
  noise.connect(filter).connect(level).connect(ctx.destination);
  noise.start();
  tone(stage === 1 ? 112 : 69, 0.2);
};
sim.onGift = (label) => {
  toast(label + "!");
  tone(990, 0.4);
};
function roar() {
  if (!driving() || !sim.roar()) return;
  toast("RAAAWR!");
  if (!context || !sound) return;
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
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(t + 0.86);
  }
}
sim.onAward = (name, n) => {
  if (name === "Pin" && sim.fun.fallen.size > 1) return;
  if (phase === "practice") {
    toast(name);
    return;
  }
  toast(name + " +" + n + "   ×" + Math.min(5, sim.score.chain));
  tone(380 + sim.score.chain * 80);
};
el("play").onclick = () => start(false);
el("learn").onclick = () => start(true);
el("stop").onclick = () => pause("Jeda");
const keyboard = empty();
function controls() {
  if (remote) return input;
  keyboard.x =
    Number(keys.has("d") || keys.has("arrowright")) -
    Number(keys.has("a") || keys.has("arrowleft"));
  keyboard.gas = keys.has("w") || keys.has("arrowup");
  keyboard.brake = keys.has("s") || keys.has("arrowdown");
  keyboard.boost = keys.has("shift");
  return keyboard;
}
window.onkeydown = (e) => {
  const key = e.key.toLowerCase();
  if (!e.repeat) audio();
  if (key === "f2") {
    el("debug").hidden = !el("debug").hidden;
    e.preventDefault();
  }
  if (key === "escape" || key === "backspace" || e.keyCode === 10009) {
    e.preventDefault();
    if (!e.repeat)
      phase === "pause"
        ? resume()
        : phase === "result"
          ? home()
          : pause("Jeda");
    return;
  }
  if (driving() || phase === "count") {
    if (key === "enter" && phase === "practice") start(false);
    if (!remote) {
      keys.add(key);
      if (key === " " && !e.repeat) roar();
      if (key === "r" && !e.repeat) reset();
    }
    e.preventDefault();
    return;
  }
  if (key.startsWith("arrow")) {
    e.preventDefault();
    const buttons = Array.from(document.querySelectorAll("button")).filter(
      (b) => b.offsetWidth,
    );
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    buttons[
      (i +
        (key === "arrowup" || key === "arrowleft" ? -1 : 1) +
        buttons.length) %
        buttons.length
    ]?.focus();
  }
};
window.onkeyup = (e) => keys.delete(e.key.toLowerCase());
window.onblur = () => {
  keys.clear();
  input = empty();
};
document.onvisibilitychange = () => {
  if (document.hidden) {
    pause("Layar tidak aktif");
    if (volume) volume.gain.value = 0;
  }
  last = performance.now();
};
screen3.renderer.domElement.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  pause("Grafis terputus");
  dialog.hidden = false;
  dialog.innerHTML =
    "<h2>Grafis terputus</h2>" + button("reload", "Muat ulang");
  el("reload").onclick = () => location.reload();
});
const pacing = new Pacing();
const nitroBar = el("nitro").querySelector("i")!;
const formatter = new Intl.NumberFormat("id-ID");
function update(node: HTMLElement, value: string) {
  if (node.textContent !== value) node.textContent = value;
}
function hud(now: number) {
  const f = sim.fun;
  update(
    el("bonus"),
    (f.power ? f.power + " " + Math.ceil(f.remaining) + " dtk  ·  " : "") +
      (f.cooldown > 0 ? "Aum " + Math.ceil(f.cooldown) + " dtk" : "Aum siap"),
  );
  const t = Math.ceil(120 - sim.time),
    s = sim.score;
  update(
    el("score"),
    phase === "practice"
      ? "Latihan"
      : formatter.format(s.total) +
          (s.chain > 1 ? " ×" + Math.min(5, s.chain) : ""),
  );
  update(
    el("time"),
    phase === "practice"
      ? ""
      : Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0"),
  );
  update(el("speed"), Math.round(sim.speed * 3.6) + " km/jam");
  const width = Math.round(s.nitro) + "%";
  if (nitroBar.style.width !== width) nitroBar.style.width = width;
  if (el("toast").hidden !== now > toastUntil)
    el("toast").hidden = now > toastUntil;
}
let last = performance.now(),
  windowStart = last,
  frames: number[] = [],
  rtt = 0,
  physics = 0;
const reports: any[] = [];
setInterval(() => {
  if (socket.connected) {
    const t = performance.now();
    socket.timeout(1500).emit("pingTime", (err: any) => {
      if (!err) rtt = Math.round(performance.now() - t);
    });
  }
}, 1500);
function measure(now: number, ms: number) {
  frames.push(ms);
  if (now - windowStart < 5000) return;
  frames.sort((a, b) => a - b);
  const fps = (frames.length * 1000) / (now - windowStart),
    r = screen3.renderer;
  const report = {
    profile: quality.label,
    fps: +fps.toFixed(1),
    p95: Math.round(frames[Math.floor(frames.length * 0.95)]),
    p99: Math.round(frames[Math.floor(frames.length * 0.99)]),
    long: frames.filter((n) => n > 250).length,
    ...r.info.memory,
    calls: r.info.render.calls,
    triangles: r.info.render.triangles,
    bodies: sim.world.bodies.length,
    physicsMs: +physics.toFixed(2),
    rtt,
    buffer: r.domElement.width + "×" + r.domElement.height,
  };
  if (bench) reports.push(report);
  if (reports.length > 500) reports.shift();
  el("debug").textContent = Object.entries(report)
    .map(([k, v]) => k + " " + v)
    .join("\n");
  if (driving() && quality.auto) quality.sample(fps, report.p95, report.long);
  frames.length = 0;
  windowStart = now;
}
function frame(now: number) {
  const elapsed = Math.max(0, (now - last) / 1000);
  last = now;
  if (document.hidden) {
    requestAnimationFrame(frame);
    return;
  }
  if (remote && now - lastInput > 250) {
    input = { ...empty(), brake: now - lastInput < 650 };
    if (now - lastInput >= 1500 && (driving() || phase === "count")) {
      sim.score.chain = 0;
      pause("Sinyal HP terputus");
    }
  }
  if (phase === "count") {
    const old = Math.ceil(count);
    count -= elapsed;
    update(dialog, String(Math.ceil(count)));
    if (Math.ceil(count) !== old) tone(count <= 0 ? 890 : 440);
    if (count <= 0) change("play");
  } else if (driving()) {
    if (phase === "play") sim.time = Math.min(120, sim.time + elapsed);
    if (sim.time >= 120) finish();
    else {
      clock = Math.min(clock + elapsed, 4 * dt);
      const t = performance.now();
      const activeInput = controls();
      while (clock >= dt) {
        sim.step(activeInput);
        clock -= dt;
      }
      physics = performance.now() - t;
    }
  }
  const sinceDraw = now - pacing.last;
  const render =
    (dirty || driving() || bench) && pacing.take(now, elapsed * 1000, dirty);
  if (render && volume && context && engine && context.state === "running") {
    volume.gain.setTargetAtTime(
      sound && driving() ? (controls().gas ? 0.026 : 0.012) : 0,
      context.currentTime,
      0.05,
    );
    engine.frequency.setTargetAtTime(
      (sim.fun.power === "Dino Mini" ? 105 : 37) +
        sim.speed * 3 +
        (sim.boost ? 22 : 0),
      context.currentTime,
      0.08,
    );
  }
  if (render) {
    // Resizing clears WebGL. Apply the decision immediately before drawing.
    if (screen3.height !== quality.height) {
      screen3.resize(quality.height);
      el("quality").textContent = quality.label;
    }
    if (driving()) hud(now);
    const interval = dirty ? elapsed * 1000 : sinceDraw;
    screen3.draw(
      phase === "lobby",
      interval / 1000,
      driving() ? clock / dt : 1,
    );
    if (dirty) {
      frames.length = 0;
      windowStart = now;
    } else measure(now, interval);
    dirty = false;
  } else if (!driving() && !bench) {
    frames.length = 0;
    windowStart = now;
  }
  requestAnimationFrame(frame);
}
focus();
if (bench) {
  el("debug").hidden = false;
  el("home").hidden = true;
  dialog.hidden = false;
  dialog.className = "benchmark";
  dialog.innerHTML =
    "<h2>WebGL 2 OK</h2><p>" +
    screen3.renderer.getContext().getParameter(7938) +
    "</p>" +
    button("test", "Uji arena");
  root.insertAdjacentHTML("beforeend", button("export", "Ekspor JSON"));
  el("test").onclick = () => {
    start(false);
    remote = false;
    keys.clear();
    dialog.className = "";
  };
  el("export").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify({ ua: navigator.userAgent, reports })]),
    );
    a.download = "benchmark.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };
}
requestAnimationFrame(frame);
