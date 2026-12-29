import { io } from "socket.io-client";
import { root, el } from "./main";
import { tilt, empty } from "./rules";
const socket = io(),
  code = new URLSearchParams(location.search).get("room") || "";
root.className = "phone";
root.innerHTML = `<header>RAPTOR VOLT <span id="link">Menghubungkan…</span></header>
<section id="setup"><h2>Setir HP</h2><p id="info">Pegang HP seperti setir, lalu pilih kontrol.</p>
<button id="sensor">Aktifkan sensor</button><button id="touch">Pakai tombol</button>
<label><input id="invert" type="checkbox"> Balik arah</label>
<label>Sensitivitas <input type="range" id="sens" min=".7" max="1.5" step=".1" value="1"></label></section>
<section id="pad" hidden><nav><button id="roar">Aum</button><button id="reset">Reset</button><button id="pause">Jeda</button><button id="recenter">Kalibrasi</button></nav>
<div id="meter"><i></i></div>
<div class="drive"><button id="left">Kiri</button><button id="right">Kanan</button><button id="brake">Rem</button><button id="boost">Nitro</button><button id="gas">Gas</button></div>
<button id="start">Mulai</button></section>`;
let id = -1,
  seq = 0,
  phase = "",
  ready = false,
  sensor = false,
  last = 0,
  neutral = 0,
  roll = 0,
  axis = 0,
  gen = 0;
const held = new Map<number, string>();
function clear() {
  held.clear();
  axis = 0;
  document.querySelectorAll(".held").forEach((b) => b.classList.remove("held"));
}
function action(key: string) {
  if (socket.connected && id >= 0)
    socket
      .timeout(2000)
      .emit("action", { key, id }, (err: any, ok: boolean) => {
        if (err || !ok) el("link").textContent = "Periksa koneksi";
      });
}
function setup(msg: string) {
  gen++;
  clear();
  ready = sensor = false;
  el("setup").hidden = false;
  el("pad").hidden = true;
  el("info").textContent = msg;
}
socket.on("connect", () =>
  socket.emit("join", { code, token: sessionStorage[code] }),
);
socket.on("joined", (token) => {
  sessionStorage[code] = token;
  el("link").textContent = "Terhubung";
  setup("Pilih cara menyetir.");
});
socket.on(
  "denied",
  () => (el("link").textContent = "Ruang penuh atau kode salah"),
);
socket.on("closed", () => {
  setup("Pindai QR baru di layar.");
  el("link").textContent = "Ruang ditutup";
});
socket.on("disconnect", () => {
  id = -1;
  setup("Menunggu koneksi…");
  el("link").textContent = "Terputus";
});
socket.on("state", (d) => {
  if (id !== d.id || phase !== d.phase) clear();
  id = d.id;
  phase = d.phase;
  el("link").textContent = code + " · " + d.status;
  el("start").hidden = ["play", "count"].includes(phase) || d.hostResume;
  el("start").textContent =
    phase === "pause"
      ? "Lanjutkan"
      : phase === "result"
        ? "Main lagi"
        : phase === "practice"
          ? "Mulai ronde"
          : "Mulai";
  const roar = el("roar") as HTMLButtonElement;
  roar.disabled = !!d.cooldown || !["play", "practice"].includes(phase);
  roar.textContent = d.cooldown ? "Aum " + d.cooldown : "Aum";
  (el("pause") as HTMLButtonElement).disabled = !["play", "practice"].includes(
    phase,
  );
});
function enable(use: boolean) {
  if (id < 0) return;
  sensor = use;
  ready = true;
  el("setup").hidden = true;
  el("pad").hidden = false;
  action("ready");
}
el("touch").onclick = () => {
  gen++;
  enable(false);
};
const angles: number[] = [];
window.addEventListener("deviceorientation", (e) => {
  if (e.gamma == null || e.beta == null) return;
  const angle =
    ((screen.orientation?.angle ?? Number((window as any).orientation || 0)) *
      Math.PI) /
    180;
  const b = (e.beta * Math.PI) / 180,
    g = (e.gamma * Math.PI) / 180;
  const a =
    (Math.atan2(
      Math.sin(g) * Math.cos(b) * Math.cos(angle) +
        Math.sin(b) * Math.sin(angle),
      Math.sin(b) * Math.cos(angle) -
        Math.sin(g) * Math.cos(b) * Math.sin(angle),
    ) *
      180) /
    Math.PI;
  const delta = (v: number) => ((v + 540) % 360) - 180;
  const now = performance.now();
  roll = a;
  if (!sensor) angles.push(a);
  if (angles.length > 40) angles.shift();
  const raw = tilt(delta(roll - neutral), Math.abs(axis) > 0.01);
  axis += (raw - axis) * (1 - Math.exp(-(now - last) / 45));
  last = now;
});
el("sensor").onclick = async () => {
  const current = ++gen;
  try {
    const api = (window as any).DeviceOrientationEvent;
    if (
      !isSecureContext ||
      !api ||
      (api.requestPermission && (await api.requestPermission()) !== "granted")
    )
      throw Error();
    angles.length = 0;
    el("info").textContent = "Tahan HP tetap lurus…";
    await new Promise((r) => setTimeout(r, 400));
    if (gen !== current) return;
    if (!angles.length) throw Error();
    neutral =
      (Math.atan2(
        angles.reduce((n, a) => n + Math.sin((a * Math.PI) / 180), 0),
        angles.reduce((n, a) => n + Math.cos((a * Math.PI) / 180), 0),
      ) *
        180) /
      Math.PI;
    axis = 0;
    enable(true);
  } catch {
    setup("Sensor memerlukan HTTPS dan izin HP. Pilih tombol untuk bermain.");
  }
};
function calibrate() {
  action("calibrate");
  setup("Posisikan HP lurus dan pilih kontrol kembali.");
}
screen.orientation?.addEventListener("change", () => {
  if (sensor) calibrate();
});
el("recenter").onclick = calibrate;
for (const key of ["reset", "pause", "start", "roar"])
  el(key).onclick = () => action(key);
for (const key of ["left", "right", "gas", "brake", "boost"]) {
  const button = el(key);
  button.onpointerdown = (e) => {
    button.setPointerCapture(e.pointerId);
    held.set(e.pointerId, key);
    button.classList.add("held");
  };
  button.onlostpointercapture =
    button.onpointercancel =
    button.onpointerup =
      (e) => {
        held.delete(e.pointerId);
        button.classList.remove("held");
      };
}
window.onblur = clear;
document.onvisibilitychange = clear;
window.oncontextmenu = (e) => e.preventDefault();
setInterval(() => {
  if (!ready || !socket.connected || document.hidden) return;
  if (sensor && performance.now() - last > 750) return calibrate();
  const input = empty(),
    keys = new Set(held.values());
  input.x =
    Number(keys.has("right")) - Number(keys.has("left")) || (sensor ? axis : 0);
  input.x =
    Math.max(
      -1,
      Math.min(1, input.x * +(el("sens") as HTMLInputElement).value),
    ) * ((el("invert") as HTMLInputElement).checked ? -1 : 1);
  for (const k of ["gas", "brake", "boost"] as const) input[k] = keys.has(k);
  el("meter").firstElementChild!.setAttribute(
    "style",
    "left:" + (50 + 46 * input.x) + "%",
  );
  socket.volatile.emit("input", { ...input, id, seq: seq++ });
}, 50);
