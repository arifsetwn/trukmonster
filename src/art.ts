import { width, depth } from "./yard";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export const pink = 0xff0962,
  cyan = 0x00ffff,
  dark = 0x141127,
  steel = 0x746888;
const material = new T.MeshLambertMaterial({
  vertexColors: true,
});
export class Kit {
  parts: T.BufferGeometry[] = [];
  add(
    g: T.BufferGeometry,
    c: number,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    g.deleteAttribute("uv");
    const color = new T.Color(c),
      a = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) color.toArray(a, i);
    g.setAttribute("color", new T.BufferAttribute(a, 3));
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
    this.parts.push(g);
  }
  box(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    this.add(new T.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz);
  }
  rod(c: number, a: number[], b: number[], r: number) {
    const p = new T.Vector3(...a),
      q = new T.Vector3(...b),
      m = p.clone().lerp(q, 0.5);
    const g = new T.CylinderGeometry(r, r, p.distanceTo(q), 7);
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        q.sub(p).normalize(),
      ),
    );
    this.add(g, c, m.x, m.y, m.z);
  }
  mesh() {
    const merged = mergeGeometries(this.parts);
    this.parts.length = 0;
    return new T.Mesh(merged, material);
  }
}
export function texture(
  w: number,
  h: number,
  paint: (c: CanvasRenderingContext2D) => void,
) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  paint(el.getContext("2d")!);
  const t = new T.CanvasTexture(el);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 1;
  return t;
}
export function plane(
  w: number,
  h: number,
  map: T.Texture,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
) {
  const p = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
  p.position.set(x, y, z);
  p.rotation.set(rx, ry, 0, "YXZ");
  return p;
}
export function truck() {
  const k = new Kit(),
    b = k.box.bind(k);
  const mint = 0x06edbc,
    jade = 0x009b90,
    ocean = 0x036681,
    orange = 0xff6821,
    bone = 0xffefbe,
    ink = 0x090d26;
  // Cross sections along the spine: z, centre height, half width, half height.
  function shell(color: number, rows: number[][]) {
    const v: number[] = [],
      faces: number[] = [];
    const sides = 12;
    rows.forEach(([z, y, w, h], j) => {
      for (let i = 0; i < sides; i++) {
        const a = (i * Math.PI * 2) / sides;
        const curve = (n: number) => Math.sign(n) * Math.abs(n) ** 0.72;
        v.push(w * curve(Math.cos(a)), y + h * curve(Math.sin(a)), z);
        const p = j * sides + i,
          q = j * sides + ((i + 1) % sides);
        if (j) faces.push(p - sides, q - sides, p, p, q - sides, q);
      }
    });
    const end = v.length / 3 - sides;
    for (let i = 1; i < sides - 1; i++)
      faces.push(0, i + 1, i, end, end + i, end + i + 1);
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    geo.setIndex(faces);
    geo.computeVertexNormals();
    k.add(geo, color, 0, 0, 0);
  }
  function spike(
    color: number,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    tilt: number,
  ) {
    k.add(new T.ConeGeometry(r, h, 7), color, x, y, z, tilt);
  }
  b(ink, 0, 0.02, 0, 1.65, 0.29, 4.45);
  b(ocean, 0, 0.17, 2.23, 2.03, 0.24, 0.23);
  b(ink, 0, 0.4, 2.17, 1.75, 0.33, 0.25);
  shell(jade, [
    [-1.15, 0.78, 0.9, 0.5],
    [-0.36, 1.07, 1.11, 0.69],
    [0.45, 1.03, 1.08, 0.59],
    [1.42, 0.89, 0.95, 0.44],
    [2.1, 0.85, 0.61, 0.34],
    [2.52, 1.13, 0.34, 0.29],
    [2.81, 1.64, 0.19, 0.23],
    [2.96, 2.04, 0.025, 0.03],
  ]);
  shell(ink, [
    [-2.72, 0.66, 0.78, 0.25],
    [-2.3, 0.66, 1.01, 0.32],
    [-1, 0.66, 1, 0.33],
  ]);
  shell(ocean, [
    [-2.8, 0.38, 0.72, 0.13],
    [-2.54, 0.34, 0.99, 0.18],
    [-1.07, 0.44, 1.04, 0.24],
  ]);
  shell(mint, [
    [-2.88, 1.04, 0.71, 0.15],
    [-2.63, 1.11, 1.03, 0.32],
    [-2.1, 1.15, 1.1, 0.37],
    [-1.68, 1.28, 1.04, 0.48],
    [-1.17, 1.38, 1.13, 0.64],
    [-0.65, 1.36, 1.07, 0.59],
    [-0.17, 1.2, 0.95, 0.49],
  ]);
  for (let i = -3; i <= 3; i++)
    spike(
      bone,
      i * 0.235,
      0.78,
      -2.842 + 0.022 * Math.abs(i),
      0.125,
      Math.abs(i) === 2 ? 0.55 : 0.35,
      Math.PI - 0.12,
    );
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++)
      spike(
        bone,
        s * 1.006,
        0.69,
        -2.34 + i * 0.235,
        0.128,
        i === 1 ? 0.54 : 0.39,
        Math.PI + 0.13,
      );
    k.add(
      new T.SphereGeometry(0.135, 8, 5).scale(1.4, 0.45, 1),
      ocean,
      s * 0.49,
      1.365,
      -2.61,
      0.25,
    );
    // Mask, amber iris and slanted brow.
    k.add(
      new T.SphereGeometry(1, 10, 6).scale(0.16, 0.255, 0.52),
      ink,
      s * 1.045,
      1.443,
      -1.47,
      -0.26,
      s * 0.28,
    );
    k.add(
      new T.SphereGeometry(1, 10, 6).scale(0.095, 0.134, 0.295),
      0xffb617,
      s * 1.16,
      1.45,
      -1.53,
      -0.26,
      s * 0.28,
    );
    k.add(new T.SphereGeometry(0.044, 6, 4), 0xffffff, s * 1.241, 1.51, -1.65);
    b(ink, s * 1.245, 1.44, -1.56, 0.033, 0.229, 0.07, -0.19, s * 0.26);
    k.rod(jade, [s * 0.92, 1.55, -1.97], [s * 1.15, 1.85, -0.96], 0.132);
    for (let i = 0; i < 3; i++)
      k.rod(
        orange,
        [s * 1.048, 1.42 - i * 0.045, -0.66 + i * 0.39],
        [s * 1.133, 1.01 - i * 0.04, -0.42 + i * 0.39],
        0.066,
      );
    k.rod(mint, [s * 0.95, 0.96, -0.56], [s * 1.21, 0.54, -0.21], 0.195);
    k.rod(jade, [s * 1.21, 0.54, -0.21], [s * 1.27, 0.31, -0.58], 0.135);
    for (let i = 0; i < 2; i++)
      spike(bone, s * (1.21 + 0.13 * i), 0.23, -0.67, 0.077, 0.26, -2.3);
    b(0xff2044, s * 0.73, 0.45, 2.305, 0.39, 0.135, 0.04);
    k.rod(mint, [s * 0.82, 0.16, -1.3], [s * 0.82, 0.16, 1.4], 0.072);
    for (const z of [-1.49, 1.49]) {
      k.rod(steel, [0, -0.28, z], [s * 1.3, -0.28, z], 0.11);
      for (const d of [-1, 1]) {
        k.rod(ink, [s * 0.76, 0.7, z + d * 0.35], [s * 1.17, -0.35, z], 0.11);
        k.rod(
          orange,
          [s * 0.84, 0.52, z + d * 0.29],
          [s * 1.05, 0.03, z + d * 0.13],
          0.115,
        );
      }
    }
  }
  for (const [z, y, h] of [
    [-0.9, 1.98, 0.45],
    [-0.4, 1.81, 0.52],
    [0.13, 1.66, 0.59],
    [0.64, 1.52, 0.54],
    [1.13, 1.36, 0.49],
    [1.59, 1.25, 0.4],
    [2, 1.16, 0.34],
    [2.35, 1.3, 0.28],
  ]) {
    spike(orange, 0, y + h * 0.28, z, 0.22, h, 0.48);
  }
  const body = k.mesh();
  const wheel = new Kit();
  function disc(color: number, r: number, l: number, x: number) {
    wheel.add(
      new T.CylinderGeometry(r, r, l, 24),
      color,
      x,
      0,
      0,
      0,
      0,
      Math.PI / 2,
    );
  }
  disc(0x100f1d, 0.794, 0.84, 0);
  for (const s of [-1, 1]) {
    disc(0x232034, 0.71, 0.05, 0.422 * s);
    disc(0x080813, 0.61, 0.065, 0.44 * s);
    disc(mint, 0.472, 0.07, 0.45 * s);
    disc(ocean, 0.365, 0.08, 0.46 * s);
    disc(jade, 0.165, 0.1, 0.48 * s);
    for (let i = 0; i < 20; i++) {
      const a = (i * Math.PI) / 10;
      wheel.add(
        new T.BoxGeometry(0.48, 0.13, 0.16).rotateY(s * 0.36),
        i % 2 ? 0x242134 : 0x1b192b,
        s * 0.21,
        0.79 * Math.cos(a),
        0.79 * Math.sin(a),

        a,
        0,
        0,
      );
      if (i % 2 === 0)
        wheel.box(
          cyan,
          0.5 * s,
          0.421 * Math.cos(a),
          0.421 * Math.sin(a),
          0.03,
          0.041,
          0.052,
          a,
        );
    }
  }
  const tire = wheel.mesh();
  return { body, wheels: Array.from({ length: 4 }, () => tire.clone()) };
}
export function stadium(scene: T.Scene) {
  scene.background = texture(16, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 512);
    ["#170c44", "#6531aa", "#f05b98", "#ffad70", "#412949"].forEach((v, i) =>
      g.addColorStop(i * 0.25, v),
    );
    c.fillStyle = g;
    c.fillRect(0, 0, 16, 512);
  });
  scene.fog = new T.FogExp2(0x994780, 0.006);
  scene.add(new T.HemisphereLight(0xffedff, 0xb78dd9, 2));
  const sun = new T.DirectionalLight(0xffede4, 2.35);
  sun.position.set(-8, 12, -5);
  scene.add(sun);
  const rim = new T.DirectionalLight(0x68edff, 2);
  rim.position.set(4, 3, 6);
  scene.add(rim);
  const floor = texture(512, 512, (c) => {
    c.scale(0.5, 0.5);
    c.fillStyle = "#402b49";
    c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 21000; i++) {
      c.fillStyle = i % 2 ? "#e5a5961e" : "#0e091827";
      c.fillRect(Math.random() * 1024, Math.random() * 1024, 5, 2);
    }
    c.strokeStyle = "#ffbe8780";
    c.lineWidth = 3;
    c.strokeRect(23, 23, 978, 978);
    for (const x of [447, 577]) {
      c.fillStyle = "#ffdf9766";
      for (let y = 560; y < 970; y += 38) c.fillRect(x, y, 4, 22);
    }
    for (let i = 0; i < 24; i++) {
      c.strokeStyle = i % 3 ? "#170f2244" : "#00ffff77";
      c.lineWidth = 4;
      c.beginPath();
      c.arc(772, 656, 60 + i * 3, i, 4 + i);
      c.stroke();
    }
  });
  const ground = plane(width, depth, floor, 0, 0, 0, -Math.PI / 2);
  ground.material.transparent = false;
  ground.material.depthWrite = true;
  scene.add(ground);
  const sign = texture(1024, 128, (c) => {
    c.fillStyle = "#130b2c";
    c.fillRect(0, 0, 1024, 128);
    for (let i = 0; i < 32; i++) {
      c.fillStyle = i % 2 ? "#ff006e" : "#00ffff";
      c.fillRect(32 * i, 0, 32, 6);
    }
    c.font = "italic 900 85px Arial";
    c.fillStyle = "white";
    c.textAlign = "center";
    c.fillText("THUNDER YARD", 512, 99);
    for (const x of [20, 840])
      for (let j = 0; j < 5; j++)
        for (let l = 0; l < 3; l++)
          if ((j + l) % 2 === 0) c.fillRect(x + j * 32, 20 + l * 30, 32, 30);
  });
  const crowd = texture(1024, 128, (c) => {
    c.fillStyle = "#201431";
    c.fillRect(0, 0, 1024, 128);
    for (let i = 0; i < 3800; i++) {
      c.fillStyle = ["#623e80", "#bd5698", "#474088", "#ffbd9d", "#2d7798"][
        i % 5
      ];
      c.fillRect(Math.random() * 1024, Math.random() * 128, 4, 5);
    }
  });
  for (const map of [sign, crowd]) {
    map.wrapS = T.RepeatWrapping;
    map.repeat.x = 5;
  }
  // A single strip per stand replaces the individual floodlight meshes and sprites.
  const lights = texture(512, 256, (c) => {
    c.scale(2, 1);
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.25, "#a7eeffaa");
    g.addColorStop(1, "#749bff00");
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = "#ffffff";
    for (let x = -3; x <= 3; x++)
      for (let y = -1; y <= 1; y++)
        c.fillRect(124 + x * 11, 121 + y * 19, 8, 13);
  });
  lights.wrapS = T.RepeatWrapping;
  lights.repeat.x = 5;
  for (let i = 0; i < 4; i++) {
    const group = new T.Group(),
      k = new Kit(),
      w = i % 2 ? depth : width,
      z = -(i % 2 ? width : depth) / 2;
    group.rotation.y = (Math.PI * i) / 2;
    scene.add(group);
    k.box(dark, 0, 0.97, z - 0.3, w, 2, 0.6);
    k.box(pink, 0, 2, z, w, 0.13, 0.22);
    k.box(cyan, 0, 6, z - 4, w, 0.16, 0.25);
    const glow = plane(w, 7, lights, 0, 12, z - 4.65);
    glow.material.blending = T.AdditiveBlending;
    group.add(glow);
    for (const strip of [
      plane(w, 1.68, sign, 0, 1, z + 0.02),
      plane(w, 5.75, crowd, 0, 4, z - 2, -0.78),
    ]) {
      strip.material.transparent = false;
      strip.material.depthWrite = true;
      group.add(strip);
    }
    for (let j = 0; j < 5; j++) {
      const x = (w * (j - 2)) / 5;
      k.box(dark, x, 6, z - 5, 0.3, 12, 0.3);
      k.box(dark, x, 11.9, z - 5, 4.4, 2, 0.45);
      for (let l = 0; l < 4; l++) {
        const h = 6 + Math.random() * 13;
        k.box(0x3a255b, x + l * 4, h / 2, z - 19, 4, h, 6);
      }
    }
    group.add(k.mesh());
  }
}
