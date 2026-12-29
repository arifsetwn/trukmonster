import test from "node:test";
import assert from "node:assert/strict";
import { Sim, dt } from "../src/sim.ts";
import { Score, Detector, stickInput, empty } from "../src/rules.ts";
function run(s, n, input = {}) {
  for (let i = 0; i < n; i++) {
    s.time += dt;
    s.step({ ...empty(), ...input });
  }
}
test("combo 4 detik, duplikat, batas waktu", () => {
  const s = new Score();
  for (const [n, t] of [
    ["Destruction", 0],
    ["Big Air", 4],
    ["Perfect Landing", 8],
  ])
    s.award(n, "a", t);
  assert.equal(s.total, 1400);
  assert.equal(s.award("Big Air", "a", 9), 0);
  assert.equal(s.award("Big Air", "b", 120), 0);
  assert.equal(s.award("Big Air", "b", 12.01), 300);
});
test("ramp utama, skor dan retry", () => {
  const s = new Sim();
  run(s, 235, { gas: true });
  assert.equal(s.score.total, 800);
  s.reset();
  assert.equal(s.score.total, 800);
  assert.equal(s.score.chain, 0);
  s.restart();
  assert.equal(s.time, 0);
  assert.equal(s.score.total, 0);
  assert.equal(s.score.nitro, 50);
});
test("rem mengalahkan gas dan nitro, mundur setelah ditahan", () => {
  const s = new Sim();
  run(s, 28, { gas: true, brake: true, boost: true });
  assert.ok(s.speed < 0.1);
  run(s, 75, { gas: true, brake: true, boost: true });
  assert.ok(s.chassis.position.z > 23.5);
  assert.equal(s.score.nitro, 50);
});
test("arah kemudi, deadzone dan saturasi", () => {
  assert.deepEqual(stickInput(0.1, 0.1), empty());
  assert.equal(stickInput(0.7, -0.7).gas, true);
  assert.equal(stickInput(0, 1).brake, true);
  assert.equal(stickInput(-1, 0).x, -1);
  const s = new Sim();
  run(s, 110, { gas: true, x: 1 });
  assert.ok(s.chassis.position.x > 1);
});
test("nitro dan batas combo", () => {
  const s = new Sim();
  run(s, 65, { gas: true, boost: true });
  assert.ok(s.score.nitro < 30);
  for (let i = 0; i < 8; i++) s.score.award("Destruction", String(i), i);
  assert.equal(s.score.nitro, 100);
  assert.equal(s.score.total, 1500);
});
test("drift dan donut eksklusif", () => {
  const d = new Detector(),
    events = [];
  for (let i = 0; i < 250; i++)
    d.tick(dt, 4, 1, 6, 28, 2, false, 0, (n) => events.push(n));
  for (let i = 0; i < 20; i++)
    d.tick(dt, 4, 1, 0, 0, 0, false, 0, (n) => events.push(n));
  assert.deepEqual(events, ["Donut"]);
});
test("objek hancur sekali, kembali saat retry", () => {
  const s = new Sim();
  s.chassis.position.x = -10;
  run(s, 100, { gas: true });
  assert.equal(s.score.counts.Destruction, 1);
  s.restart();
  assert.equal(s.broken.size, 0);
  assert.ok(s.world.bodies.includes(s.objects[0]));
});
test("atraksi drift dan donut bisa dicapai lewat kendali pemain", () => {
  const s = new Sim();
  run(s, 75, { gas: true });
  run(s, 90, { gas: true, x: 1 });
  run(s, 35, { gas: true });
  assert.equal(s.score.counts.Drift, 1);
  s.restart();
  s.chassis.position.x = 17;
  run(s, 260, { gas: true, x: 1 });
  assert.equal(s.score.counts.Donut, 1);
});

import { Pacing } from "../src/pacing.ts";
test("render 25/30 FPS pada refresh 50/60/120 Hz, browser lambat tidak melewatkan frame", () => {
  for (const [hz, target] of [
    [50, 25],
    [60, 30],
    [120, 30],
    [30, 30],
    [20, 20],
  ]) {
    const p = new Pacing();
    let frames = 0;
    for (let i = 0; i < 6 * hz; i++)
      if (p.take((i * 1000) / hz, 1000 / hz) && i >= hz) frames++;
    assert.ok(
      Math.abs(frames - target * 5) <= 1,
      hz + "Hz: " + frames + " frame / 5s",
    );
  }
});
test("kedua as melipat tiga sedan, skor sekali per sedan, retry memulihkan", () => {
  const s = new Sim(),
    hits = [];
  s.onCrush = (stage) => hits.push(stage);
  s.chassis.position.x = -10;
  run(s, 150, { gas: true });
  assert.deepEqual(hits, [1, 2, 1, 2, 1, 2]);
  assert.equal(s.score.counts.Destruction, 3);
  assert.equal(s.score.total, 300);
  s.restart();
  assert.deepEqual([...s.damage], [0, 0, 0]);
  s.chassis.position.x = -10;
  run(s, 90, { gas: true });
  assert.equal(s.damage[0], 1);
});
test("sedan tidak penyok saat truk melintas di udara", () => {
  const s = new Sim();
  s.chassis.position.set(-10, 6, 13);
  s.chassis.velocity.z = -10;
  run(s, 25, { gas: true });
  assert.deepEqual([...s.damage], [0, 0, 0]);
});
test("59.94 Hz dengan variasi waktu tidak menghasilkan frame pendek disusul frame panjang", () => {
  const p = new Pacing();
  let now = 0;
  for (let i = 0; i < 1200; i++) {
    const delta = 1000 / 59.94 + Math.sin(i * 0.71) * 1.3;
    now += delta;
    const previous = p.last;
    if (p.take(now, delta) && i > 0)
      assert.ok(now - previous > 30 && now - previous < 36);
  }
});
test("reset menyamakan posisi visual dan fisika tanpa meluncur melintasi arena", () => {
  const s = new Sim();
  run(s, 100, { gas: true, x: 1 });
  s.reset();
  assert.deepEqual(s.chassis.previousPosition, s.chassis.position);
  assert.deepEqual(s.chassis.previousQuaternion, s.chassis.quaternion);
  assert.ok(s.previousWheels.every((p) => p.spin === 0 && p.steer === 0));
});
import { ramps, width, depth } from "../src/yard.ts";
test("keenam ramp dapat dicapai dari jalur lurus dan menghasilkan lompatan", () => {
  assert.equal(ramps.length, 6);
  for (const [x, z, w, l, h, d] of ramps) {
    const s = new Sim();
    assert.ok(
      Math.abs(x) + w / 2 < width / 2 && Math.abs(z) + l / 2 < depth / 2,
    );
    s.chassis.position.set(x, 1.3, z + d * 24);
    if (d < 0) s.chassis.quaternion.setFromEuler(0, Math.PI, 0);
    run(s, 300, { gas: true });
    assert.equal(s.score.counts["Big Air"], 1, "ramp " + x + "," + z);
  }
});
import { gifts, powers, pins } from "../src/fun.ts";
test("Auman hanya menghancurkan peti di sekitar dan perlu isi ulang", () => {
  const s = new Sim();
  s.chassis.position.set(35, 1.3, -29);
  assert.ok(s.roar());
  assert.equal(s.broken.size, 3);
  assert.equal(s.roar(), false);
  s.fun.tick(6);
  assert.ok(s.roar());
  assert.equal(s.score.counts.Destruction, 3);
  s.restart();
  assert.equal(s.fun.cooldown, 0);
});
test("mystery box hanya sekali, 7 detik dan bersih saat retry", () => {
  const s = new Sim();
  s.chassis.position.set(gifts[0][0], 1.3, gifts[0][1]);
  run(s, 1, {});
  assert.ok(powers.includes(s.fun.power));
  run(s, 425, {});
  assert.equal(s.fun.power, null);
  assert.equal(s.fun.boxes.size, 1);
  s.restart();
  assert.equal(s.fun.boxes.size, 0);
});
test("jalur bowling lurus menghasilkan strike satu kali", () => {
  const s = new Sim();
  s.chassis.position.x = 13;
  run(s, 140, { gas: true });
  assert.equal(s.fun.fallen.size, pins.length);
  assert.equal(s.score.counts.Pin, 10);
  assert.equal(s.score.counts.Strike, 1);
  assert.equal(s.fun.title(s.score), "Raja Strike");
  s.restart();
  assert.equal(s.fun.fallen.size, 0);
});
test("enam kekuatan memberi efek dan kembali normal", () => {
  for (const power of powers) {
    const s = new Sim();
    s.fun.power = power;
    s.fun.remaining = 7;
    if (power === "Dino Raksasa") assert.ok(s.fun.size > 1);
    if (power === "Dino Mini") assert.ok(s.fun.size < 1);
    if (power === "Gravitasi Bulan") {
      s.chassis.position.y = 8;
      s.step();
      assert.ok(s.chassis.velocity.y > -0.15);
    }
    if (power === "Ban Mantul") {
      run(s, 16, {});
      assert.ok(s.chassis.position.y > 1.9);
    }
    if (power === "Nitro Bebas") {
      s.score.nitro = 0;
      run(s, 40, { gas: true });
      assert.ok(s.boost);
      assert.equal(s.score.nitro, 0);
    }
    if (power === "Magnet Bintang") {
      run(s, 2, {});
      assert.ok(s.score.counts.Bintang >= 2);
    }
    s.fun.tick(8);
    assert.equal(s.fun.size, 1);
    assert.equal(s.fun.power, null);
  }
});
import { Quality } from "../src/quality.ts";
test("Auto naik setelah stabil, turun saat melambat, menunggu sebelum mencoba ulang", () => {
  const q = new Quality();
  assert.equal(q.height, 540);
  for (let i = 0; i < 5; i++) q.sample(25, 40, 0);
  assert.equal(q.height, 540);
  q.sample(25, 40, 0);
  assert.equal(q.height, 720);
  q.sample(21, 62, 0);
  assert.equal(q.height, 720);
  q.sample(21, 62, 0);
  assert.equal(q.height, 540);
  for (let i = 0; i < 11; i++) q.sample(30, 34, 0);
  assert.equal(q.height, 540);
  q.sample(30, 34, 0);
  assert.equal(q.height, 720);
});
test("Auto merespons macet berat, pulih dari 432p dan menghormati pilihan manual", () => {
  const q = new Quality();
  q.sample(15, 85, 3);
  assert.equal(q.height, 432);
  for (let i = 0; i < 12; i++) q.sample(30, 35, 0);
  assert.equal(q.height, 540);
  q.cycle();
  for (let i = 0; i < 15; i++) q.sample(12, 90, 5);
  assert.equal(q.label, "720p");
  q.cycle();
  q.cycle();
  q.cycle();
  assert.equal(q.label, "Auto 540p");
});
