import express from "express";
import http from "node:http";
import { networkInterfaces } from "node:os";
import { randomInt, randomUUID } from "node:crypto";
import { Server } from "socket.io";
const app = express(),
  server = http.createServer(app),
  io = new Server(server, { maxHttpBufferSize: 4096 }),
  rooms = new Map();
const port = Number(process.env.PORT || 5173);
const ip = Object.values(networkInterfaces())
  .flat()
  .find((i) => i.family === "IPv4" && !i.internal)?.address;
app.get("/health", (_, res) => res.send("ok"));
if (process.argv.includes("--dev")) {
  const vite = await import("vite");
  app.use(
    (
      await vite.createServer({
        server: { middlewareMode: true, hmr: { server } },
      })
    ).middlewares,
  );
} else {
  app.use(express.static("dist"));
  app.get(["/game", "/controller", "/benchmark"], (_, res) =>
    res.sendFile(process.cwd() + "/dist/index.html"),
  );
}
io.on("connection", (s) => {
  let r,
    limit = 0,
    time = Date.now(),
    seq = -1;
  s.use((_, next) => {
    if (Date.now() - time >= 1000) {
      limit = 0;
      time = Date.now();
    }
    if (++limit <= 60) next();
  });
  s.on("create", () => {
    if (r) return;
    let code;
    do code = String(randomInt(100000, 1000000));
    while (rooms.has(code));
    r = { host: s, code };
    rooms.set(code, r);
    s.emit("room", { code, ip });
  });
  s.on("join", (data) => {
    if (r || !data) return;
    const a = rooms.get(data.code);
    if (
      !a ||
      a.phone ||
      (a.token && a.token !== data.token && Date.now() - a.left < 15000)
    )
      return s.emit("denied");
    r = a;
    r.phone = s;
    r.token = randomUUID();
    s.emit("joined", r.token);
    r.host.emit("phone", true);
  });
  s.on("state", (d) => {
    if (r?.host === s && Number.isSafeInteger(d?.id)) {
      r.id = d.id;
      r.phone?.emit("state", d);
    }
  });
  s.on("fx", (d) => {
    if (r?.host === s && ["tone", "crush", "roar"].includes(d?.type))
      r.phone?.volatile.emit("fx", d);
  });
  s.on("input", (d) => {
    if (
      r?.phone !== s ||
      !d ||
      d.id !== r.id ||
      !Number.isSafeInteger(d.seq) ||
      d.seq <= seq ||
      !Number.isFinite(d.x) ||
      Math.abs(d.x) > 1 ||
      ![d.gas, d.brake, d.boost].every((v) => typeof v === "boolean")
    )
      return;
    seq = d.seq;
    r.host.volatile.emit("input", d);
  });
  s.on("action", (d, ack) => {
    if (
      r?.phone !== s ||
      !d ||
      d.id !== r.id ||
      !["start", "reset", "pause", "ready", "roar", "sound"].includes(d.key) ||
      typeof ack !== "function"
    )
      return;
    r.host.timeout(1500).emit("action", d, (err) => ack(!err));
  });
  s.on("pingTime", (fn) => {
    if (typeof fn === "function") fn();
  });
  s.on("disconnect", () => {
    if (!r) return;
    if (r.host === s) {
      rooms.delete(r.code);
      r.phone?.emit("closed");
    } else if (r.phone === s) {
      r.phone = null;
      r.left = Date.now();
      r.host.emit("phone", false);
    }
  });
});
server.listen(port, "0.0.0.0", () =>
  console.log("http://localhost:" + port, "LAN http://" + ip + ":" + port),
);
