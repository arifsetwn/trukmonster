import "@fontsource/orbitron/latin-900.css";
import "@fontsource/space-mono/latin-700.css";
import "./style.css";
export const root = document.querySelector("main")!;
export const el = (id: string) => document.getElementById(id)!;
if (location.pathname === "/controller") import("./phone");
else
  import("./host").catch((e) => {
    root.textContent =
      "Game gagal dimuat. Coba browser laptop melalui HDMI. " + e.message;
  });
