import * as T from "three";
import { palette, vertices, index } from "./assets/yard-car.json";

// Polyfork Boxy Sedan 70s, merged and re-indexed for this arena.
// Millimetres, in arena orientation. Only update the position buffer during impact.
const tires = 0x2a2d35;
const paint = [
  [0xf44129, 0xff8a35],
  [0x225ec9, 0x4faeff],
  [0xffa000, 0xffda39],
];
const base = new Float32Array((vertices.length / 4) * 3);
for (let i = 0; i < vertices.length / 4; i++) {
  for (let j = 0; j < 3; j++) base[3 * i + j] = vertices[4 * i + j] / 1000;
}
const mat = new T.MeshLambertMaterial({
  vertexColors: true,
  flatShading: true,
  side: T.DoubleSide,
});
const triangles = new T.Uint16BufferAttribute(index, 1);
export function sedan(id: number) {
  const g = new T.BufferGeometry(),
    positions = new T.BufferAttribute(base.slice(), 3).setUsage(
      T.DynamicDrawUsage,
    );
  const colors = new Float32Array(base.length);
  const paletteRGB = palette.map(
    (c) =>
      new T.Color(
        c === 0xaa44cc
          ? paint[id][0]
          : c === 0x11cc99
            ? paint[id][1]
            : c === 0xcc00ee
              ? 0xfff0ca
              : c === 0x1a1f26
                ? 0x15283e
                : c,
      ),
  );
  for (let i = 0; i < positions.count; i++)
    paletteRGB[vertices[i * 4 + 3]].toArray(colors, 3 * i);
  g.setIndex(triangles);
  g.setAttribute("position", positions);
  g.setAttribute("color", new T.BufferAttribute(colors, 3));
  g.computeBoundingSphere();
  g.boundingSphere!.radius += 0.4;
  const mesh = new T.Mesh(g, mat);
  let amount = 0;
  function deform(stage: number, delta: number) {
    const target = stage === 2 ? 1 : stage === 1 ? 0.57 : 0;
    if (target === amount) return;
    amount = stage === 0 ? 0 : Math.min(target, amount + delta * 6);
    for (let i = 0; i < positions.count; i++) {
      const x = base[i * 3],
        y = base[i * 3 + 1],
        z = base[i * 3 + 2];
      const fold = Math.max(0, y - 0.29),
        edge = Math.max(0, Math.abs(x) - 1.6);
      const crease = 0.06 * Math.sin(x * 11 + z * 3) * Math.min(1, fold * 4);
      const wheel = palette[vertices[i * 4 + 3]] === tires;
      const flattened = Math.min(y, 0.29) + fold * 0.1 + edge * 0.36 + crease;
      positions.setXYZ(
        i,
        x * (1 - 0.045 * amount),
        y + (flattened - y) * amount,
        z * (1 + amount * (wheel ? 0.18 : 0.09)),
      );
    }
    positions.needsUpdate = true;
  }
  return { mesh, deform };
}
