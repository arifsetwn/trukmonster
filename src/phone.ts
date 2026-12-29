import { io } from "socket.io-client";
import { root, el } from "./main";
import { stickInput } from "./rules";
import { createSound } from "./audio";
const socket = io(),
  player = createSound(),
  code = new URLSearchParams(location.search).get("room") || "";
root.className = "phone";
root.innerHTML = `<header><strong><i class="flag"></i> RAPTOR VOLT</strong><span id="link">Menghubungkan…</span></header>
<section id="pad" hidden>
<nav><button id="audio">Suara ON</button><button id="reset">Reset</button><button id="pause">Jeda</button></nav>
<div class="drive">
<div id="stick" aria-label="Joystick kemudi">
<span>MAJU</span><span>MUNDUR</span><i></i><i></i>
<div id="knob"><svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="3"><path d="M11 21 20 12 29 21M11 29 20 20 29 29"/></svg></div>
</div>
<div class="pedals"><button id="roar">Aum</button><button id="boost">Nitro</button><button id="brake">Rem</button><button id="gas">Gas</button></div>
</div>
<div class="remoteBottom"><button id="start">Mulai</button><p id="tips">Geser tuas untuk menyetir</p></div>
</section>`;
const stick = el("stick"),
  knob = el("knob");
let id = -1,
  seq = 0,
  phase = "",
  joined = false,
  ready = false,
  owner: number | null = null,
  x = 0,
  y = 0,
  cx = 0,
  cy = 0,
  radius = 1;
const held = new Map<number, string>();
function release() {
  owner = null;
  x = y = 0;
  stick.classList.remove("drag");
  knob.style.transform = "";
}
function clear() {
  held.clear();
  release();
  document.querySelectorAll(".held").forEach((b) => b.classList.remove("held"));
}
function action(key: string) {
  if (!socket.connected || id < 0) return;
  socket.timeout(2000).emit("action", { key, id }, (err: any, ok: boolean) => {
    if (err || !ok) {
      if (key === "ready") ready = false;
      el("link").textContent = "Periksa koneksi";
    }
  });
}
function offline(message: string) {
  clear();
  ready = joined = false;
  id = -1;
  el("pad").hidden = true;
  el("link").textContent = message;
  player.update(false, "pause", 0, false, false, false);
}
socket.on("connect", () =>
  socket.emit("join", { code, token: sessionStorage[code] }),
);
socket.on("joined", (token) => {
  sessionStorage[code] = token;
  joined = true;
});
socket.on("denied", () => offline("Ruang penuh atau kode salah"));
socket.on("closed", () => offline("Pindai QR baru di layar"));
socket.on("disconnect", () => offline("Menghubungkan ulang…"));
socket.on("fx", (d) => player.effect(d.type, d.value, d.len));
socket.on("state", (d) => {
  if (!joined) return;
  if (id !== d.id || phase !== d.phase) clear();
  id = d.id;
  phase = d.phase;
  if (!ready) {
    ready = true;
    action("ready");
    el("pad").hidden = false;
  }
  const driving = phase === "play" || phase === "practice";
  el("link").textContent = code + " · " + d.status;
  el("start").hidden = phase === "play" || phase === "count" || d.hostResume;
  el("start").textContent =
    phase === "pause"
      ? "Lanjutkan"
      : phase === "result"
        ? "Main lagi"
        : phase === "practice"
          ? "Mulai ronde"
          : "Mulai";
  el("tips").hidden = !el("start").hidden;
  el("tips").textContent = d.hostResume
    ? "Lanjutkan dari layar utama"
    : "Geser tuas untuk menyetir";
  const roar = el("roar") as HTMLButtonElement;
  roar.disabled = !!d.cooldown || !driving;
  roar.textContent = d.cooldown ? "Aum " + d.cooldown : "Aum";
  for (const key of ["pause", "reset"])
    (el(key) as HTMLButtonElement).disabled = !driving;
  player.update(d.phoneSound, phase, d.speed, d.gas, d.boost, d.mini);
  el("audio").textContent = !d.sound
    ? "Suara OFF"
    : d.phoneSound
      ? "Suara HP"
      : "Suara TV";
  el("audio").dataset.music = String(player.musicReady && player.active());
});
window.addEventListener("pointerdown", player.unlock);
window.addEventListener("touchend", player.unlock);
for (const key of ["reset", "pause", "start", "roar", "audio"])
  el(key).onclick = () => action(key === "audio" ? "sound" : key);
function move(e: PointerEvent) {
  if (owner !== e.pointerId) return;
  const dx = e.clientX - cx,
    dy = e.clientY - cy,
    r = Math.max(radius, Math.hypot(dx, dy));
  x = dx / r;
  y = dy / r;
  knob.style.transform = "translate(" + x * radius + "px," + y * radius + "px)";
}
stick.onpointerdown = (e) => {
  if (owner !== null) return;
  const b = stick.getBoundingClientRect();
  cx = b.left + b.width / 2;
  cy = b.top + b.height / 2;
  radius = b.width * 0.315;
  owner = e.pointerId;
  stick.setPointerCapture(owner);
  stick.classList.add("drag");
  move(e);
};
stick.onpointermove = move;
stick.onpointerup =
  stick.onpointercancel =
  stick.onlostpointercapture =
    (e) => {
      if (e.pointerId === owner) release();
    };
for (const key of ["gas", "brake", "boost"]) {
  const btn = el(key);
  btn.onpointerdown = (e) => {
    btn.setPointerCapture(e.pointerId);
    held.set(e.pointerId, key);
    btn.classList.add("held");
  };
  btn.onpointerup =
    btn.onpointercancel =
    btn.onlostpointercapture =
      (e) => {
        held.delete(e.pointerId);
        if (!Array.from(held.values()).includes(key))
          btn.classList.remove("held");
      };
}
window.onblur = window.onresize = document.onvisibilitychange = clear;
window.oncontextmenu = (e) => e.preventDefault();
setInterval(() => {
  if (!ready || !socket.connected || document.hidden) return;
  const keys = new Set(held.values()),
    input = stickInput(x, y);
  input.brake ||= keys.has("brake");
  input.gas = (input.gas || keys.has("gas")) && !input.brake;
  input.boost = keys.has("boost");
  socket.volatile.emit("input", { ...input, id, seq: seq++ });
}, 50);
