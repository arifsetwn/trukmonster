import { toys } from "./funView";
import { sedan } from "./sedan";
import * as T from "three";
import { Kit, truck, stadium, pink, cyan, dark, plane, texture } from "./art";
import { Sim } from "./sim";
import { width, depth, items, ramps, carScale, crateScale } from "./yard";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export function view(sim: Sim) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(55, 1, 0.08, 145),
    renderer = new T.WebGLRenderer({ antialias: false, alpha: false });
  document.body.prepend(renderer.domElement);
  stadium(scene);
  const drawToys = toys(scene);
  const { body, wheels } = truck();
  scene.add(body, ...wheels);
  const shade = plane(
    5.8,
    7.4,
    texture(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 10, 64, 64, 64);
      g.addColorStop(0, "#090413fe");
      g.addColorStop(1, "#09041300");
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    }),
    0,
    0.025,
    0,
    -Math.PI / 2,
  );
  scene.add(shade);
  const stripes = texture(256, 256, (c) => {
    c.fillStyle = "#ea4b28";
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 16) {
      c.fillStyle = "#b83527";
      c.fillRect(0, i, 256, 3);
    }
    c.fillStyle = "#ffb322";
    c.fillRect(0, 0, 20, 256);
    c.fillRect(236, 0, 20, 256);
    for (let i = 0; i < 256; i += 64) {
      c.beginPath();
      c.moveTo(48, i + 44);
      c.lineTo(128, i + 12);
      c.lineTo(208, i + 44);
      c.lineWidth = 14;
      c.strokeStyle = "#fff2ad";
      c.stroke();
    }
  });
  const k = new Kit();
  const tops: T.BufferGeometry[] = [];
  for (const [x, z, w, l, h, direction] of ramps) {
    const a = direction * Math.atan2(h, l);
    k.box(
      0x292044,
      x,
      h / 2 - 1.99 * Math.cos(a),
      z - 2 * Math.sin(a),
      w,
      4,
      Math.hypot(h, l),
      a,
    );
    const top = new T.PlaneGeometry(w, Math.hypot(h, l));
    if (direction < 0) top.rotateZ(Math.PI);
    tops.push(top.rotateX(-Math.PI / 2 + a).translate(x, h / 2 + 0.03, z));
  }
  scene.add(
    new T.Mesh(
      mergeGeometries(tops),
      new T.MeshBasicMaterial({ map: stripes }),
    ),
  );
  scene.add(k.mesh());
  const cars = [sedan(0), sedan(1), sedan(2)];
  const objs = items.map(([x, z], i) => {
    if (i < cars.length) {
      const m = cars[i].mesh;
      m.scale.setScalar(carScale);
      m.position.set(x, 0, z);
      scene.add(m);
      return m;
    }
    const k = new Kit();
    k.box(0xff7b11, 0, 0.68, 0, 1.36, 1.36, 1.36);
    for (const y of [0.34, 1]) k.box(0xffdd97, 0, y, 0, 1.4, 0.16, 1.4);
    const m = k.mesh();
    m.scale.setScalar(crateScale);
    m.position.set(x, 0, z);
    scene.add(m);
    return m;
  });
  const trails = new T.InstancedMesh(
    new T.IcosahedronGeometry(0.18, 0),
    new T.MeshBasicMaterial({
      color: 0xffb283,
      transparent: true,
      opacity: 0.52,
    }),
    8,
  );
  const dust = Array.from({ length: 8 }, () => new T.Object3D());
  scene.add(trails);
  const dir = new T.Vector3(),
    dest = new T.Vector3(),
    aim = new T.Vector3();
  let height = 540,
    heading = new T.Vector3(0, 0, 1),
    snap = true;
  sim.onReset = () => {
    snap = true;
    dust.forEach((o) => o.scale.setScalar(0));
  };
  function resize(requested = height) {
    height = requested;
    const ratio = Math.min(
      (height * 16) / 9 / innerWidth,
      height / innerHeight,
    );
    renderer.setSize(
      Math.round(innerWidth * ratio),
      Math.round(innerHeight * ratio),
      false,
    );
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  resize();
  addEventListener("resize", () => resize());
  const previousRotation = new T.Quaternion(),
    currentRotation = new T.Quaternion();
  const wheelRotation = new T.Euler(0, 0, 0, "YXZ");
  function draw(lobby: boolean, delta: number, alpha = 1) {
    const b = sim.chassis,
      p = body.position;
    // Sample a single visual instant for the chassis, suspension, tires and camera.
    p.lerpVectors(b.previousPosition, b.position, alpha);
    drawToys(sim.fun, lobby);
    const size = lobby ? 1 : sim.fun.size;
    p.y += 1.2 * (size - 1);
    body.scale.setScalar(size);
    previousRotation.copy(b.previousQuaternion);
    currentRotation.copy(b.quaternion);
    body.quaternion.slerpQuaternions(previousRotation, currentRotation, alpha);
    wheels.forEach((m, i) => {
      const w = sim.car.wheelInfos[i],
        prev = sim.previousWheels[i];
      m.position.copy(w.chassisConnectionPointLocal);
      m.position.y -= T.MathUtils.lerp(prev.length, w.suspensionLength, alpha);
      m.scale.setScalar(size);
      m.position.multiplyScalar(size).applyQuaternion(body.quaternion).add(p);
      wheelRotation.x = T.MathUtils.lerp(prev.spin, w.rotation, alpha);
      wheelRotation.y = T.MathUtils.lerp(prev.steer, w.steering, alpha);
      m.quaternion.setFromEuler(wheelRotation).premultiply(body.quaternion);
    });
    objs.forEach((m, i) => {
      if (i < cars.length) cars[i].deform(sim.damage[i], delta);
      else m.scale.y = sim.broken.has(i) ? 0.14 : crateScale;
    });
    if (lobby) {
      for (const m of [body, ...wheels]) {
        m.position.x += 16;
        m.position.z -= 18;
      }
    }
    shade.scale.setScalar(size);
    shade.position.set(p.x, 0.025, p.z);
    shade.rotation.order = "YXZ";
    dir.set(0, 0, 1).applyQuaternion(body.quaternion);
    dir.y = 0;
    dir.normalize();
    shade.rotation.y = Math.atan2(dir.x, dir.z);
    if (lobby) {
      camera.fov = 38;
      const mobile = camera.aspect < 1;
      camera.position.set(9.4, 2.05, -1.8);
      const target = new T.Vector3(16, 1.35, 5);
      if (mobile) {
        camera.position.set(7, 3, -4);
        target.y = 0.7;
      } else
        target.addScaledVector(
          new T.Vector3(0.72, 0, -0.69),
          1.09 * camera.aspect,
        );
      camera.lookAt(target);
      snap = true;
    } else {
      heading.lerp(dir, snap ? 1 : 1 - Math.exp(-7 * delta)).normalize();
      dest.copy(p).addScaledVector(heading, 9.6 * Math.max(1, size * 0.94));
      dest.y = Math.max(5.2, p.y + 3.8 * Math.max(1, size));
      dest.x = T.MathUtils.clamp(dest.x, -width / 2 + 0.5, width / 2 - 0.5);
      dest.z = T.MathUtils.clamp(dest.z, -depth / 2 + 0.5, depth / 2 - 0.5);
      camera.position.lerp(dest, snap ? 1 : 1 - Math.exp(-12 * delta));
      aim.copy(p).addScaledVector(heading, -3.3);
      aim.y += 0.4;
      camera.lookAt(aim);
      camera.fov = T.MathUtils.lerp(
        camera.fov,
        sim.boost ? 63 : 56,
        snap ? 1 : 1 - Math.exp(-9 * delta),
      );
      snap = false;
    }
    camera.updateProjectionMatrix();
    let active = false;
    if (!lobby && height >= 540)
      dust.forEach((o, i) => {
        if (
          o.scale.x < 0.05 &&
          !lobby &&
          sim.speed > 4 &&
          sim.detector.air === 0 &&
          Math.random() < 0.15
        ) {
          o.position
            .set(i % 2 ? 1.3 : -1.3, -0.93, 2)
            .applyQuaternion(body.quaternion)
            .add(p);
          o.scale.setScalar(sim.boost ? 1.45 : 0.85);
        } else {
          o.position.y += delta;
          o.scale.multiplyScalar(Math.exp(-6 * delta));
        }
        if (o.scale.x > 0.05) active = true;
        o.updateMatrix();
        trails.setMatrixAt(i, o.matrix);
      });
    trails.visible = active;
    if (active) trails.instanceMatrix.needsUpdate = true;
    renderer.render(scene, camera);
  }
  return {
    draw,
    resize,
    renderer,
    get height() {
      return height;
    },
  };
}
