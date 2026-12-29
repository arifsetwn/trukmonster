import * as T from "three";
import { gifts, stars, pins, type Fun } from "./fun";
import { texture } from "./art";

export function toys(scene: T.Scene) {
  const matrix = new T.Object3D();
  function batch(geo: T.BufferGeometry, mat: T.Material, count: number) {
    const mesh = new T.InstancedMesh(geo, mat, count);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(mesh);
    return mesh;
  }
  const question = texture(128, 128, (c) => {
    c.fillStyle = "#ffaf10";
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = "#7611ba";
    c.fillRect(6, 6, 116, 116);
    c.font = "bold 110px Arial";
    c.textAlign = "center";
    c.fillStyle = "#fff97e";
    c.fillText("?", 64, 104);
    for (const x of [15, 113])
      for (const y of [15, 113]) c.fillRect(x - 3, y - 3, 6, 6);
  });
  const boxes = batch(
    new T.BoxGeometry(2.4, 2.4, 2.4),
    new T.MeshBasicMaterial({ map: question }),
    gifts.length,
  );
  const shape = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5,
      r = i % 2 ? 0.46 : 0.99;
    const x = Math.sin(a) * r,
      y = Math.cos(a) * r;
    if (i) shape.lineTo(x, y);
    else shape.moveTo(x, y);
  }
  shape.closePath();
  const starGeo = new T.ExtrudeGeometry(shape, {
    depth: 0.23,
    bevelSegments: 1,
    bevelSize: 0.06,
    bevelThickness: 0.07,
  });
  const coins = batch(
    starGeo,
    new T.MeshLambertMaterial({ color: 0xffb700, emissive: 0xa55000 }),
    stars.length,
  );
  const profile = [
    [0, 0],
    [0.65, 0],
    [0.9, 0.65],
    [0.93, 1.25],
    [0.64, 2.1],
    [0.4, 2.65],
    [0.4, 2.94],
    [0.46, 3.2],
    [0.62, 3.53],
    [0.61, 3.91],
    [0.4, 4.21],
    [0, 4.35],
  ];
  const pinGeo = new T.LatheGeometry(
    profile.map(([x, y]) => new T.Vector2(x, y)),
    10,
  );
  const pos = pinGeo.attributes.position,
    colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++)
    new T.Color(
      pos.getY(i) > 2.5 && pos.getY(i) < 3.25 ? 0xff003e : 0xfff7dc,
    ).toArray(colors, i * 3);
  pinGeo.setAttribute("color", new T.BufferAttribute(colors, 3));
  const rack = batch(
    pinGeo,
    new T.MeshLambertMaterial({ vertexColors: true }),
    pins.length,
  );
  const wave = new T.Mesh(
    new T.RingGeometry(0.91, 1, 40),
    new T.MeshBasicMaterial({
      color: 0x00ffff,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  wave.rotation.x = -Math.PI / 2;
  scene.add(wave);
  function put(mesh: T.InstancedMesh) {
    matrix.updateMatrix();
    mesh.setMatrixAt(mesh.count++, matrix.matrix);
  }
  return (f: Fun, lobby: boolean) => {
    boxes.visible = coins.visible = rack.visible = !lobby;
    wave.visible = false;
    if (lobby) return;
    const t = f.age;
    boxes.count = coins.count = rack.count = 0;
    matrix.rotation.set(0, t * 0.95, 0);
    gifts.forEach(([x, z], i) => {
      if (f.boxes.has(i)) return;
      matrix.position.set(x, 1.65 + 0.25 * Math.sin(t * 3 + i), z);
      put(boxes);
    });
    stars.forEach(([x, z], i) => {
      if (f.collected.has(i)) return;
      matrix.rotation.y = t * 2 + i;
      matrix.position.set(x, 1.7 + 0.23 * Math.sin(t * 4 + i), z);
      put(coins);
    });
    pins.forEach(([x, z], i) => {
      const hit = f.fallen.get(i);
      const u =
        hit === undefined ? 0 : T.MathUtils.clamp((t - hit) * 1.45, 0, 1);
      const side = (x - 13) * 0.52 + (i % 2 ? 1 : -1);
      matrix.position.set(
        x + side * u,
        4 * u * (1 - u) * 2.4 + 0.84 * u,
        z + f.direction * u * (3 + (i % 3)),
      );
      matrix.rotation.set(
        f.direction * u * Math.PI * 0.5,
        side * u * 0.28,
        0,
        "YXZ",
      );
      put(rack);
    });
    boxes.instanceMatrix.needsUpdate =
      coins.instanceMatrix.needsUpdate =
      rack.instanceMatrix.needsUpdate =
        true;
    const age = t - f.pulse;
    if (f.pulse >= 0 && age < 0.6) {
      wave.visible = true;
      wave.position.set(f.origin[0], 0.35, f.origin[1]);
      wave.scale.setScalar(1 + age * 24);
      wave.material.opacity = 1 - age / 0.6;
    }
  };
}
