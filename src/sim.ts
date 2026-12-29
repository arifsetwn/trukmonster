import { Fun, gifts, stars, pins } from "./fun.ts";
import { World, Body, Box, Vec3, RaycastVehicle } from "cannon-es";
import { Score, Detector, empty, type points } from "./rules.ts";
import { width, depth, ramps, items, carScale, crateScale } from "./yard.ts";
export const dt = 1 / 60;
export class Sim {
  private localVelocity = new Vec3();
  private spin = new Vec3();
  private offset = new Vec3();
  private vertical = new Vec3(0, 1, 0);
  private axis = new Vec3();
  private contacts() {
    let count = 0;
    for (const w of this.car.wheelInfos) if (w.raycastResult.body) count++;
    return count;
  }
  readonly previousWheels = Array.from({ length: 4 }, () => ({
    length: 0,
    spin: 0,
    steer: 0,
  }));
  private saveWheelPose() {
    for (let i = 0; i < 4; i++) {
      const w = this.car.wheelInfos[i],
        pose = this.previousWheels[i];
      pose.length = w.suspensionLength;
      pose.spin = w.rotation;
      pose.steer = w.steering;
    }
  }
  world = new World({ gravity: new Vec3(0, -12, 0) });
  chassis = new Body({ mass: 1150, angularDamping: 0.65, linearDamping: 0.09 });
  car = new RaycastVehicle({
    chassisBody: this.chassis,
    indexRightAxis: 0,
    indexUpAxis: 1,
    indexForwardAxis: 2,
  });
  objects: Body[] = [];
  broken = new Set<number>();
  damage = new Uint8Array(3);
  private axles = new Uint8Array(3);
  onCrush = (stage: number) => {};
  detector = new Detector();
  score = new Score();
  time = 0;
  speed = 0;
  reverse = 0;
  stuck = 0;
  cool = 0;
  steer = 0;
  boost = false;
  serial = 0;
  onAward = (name: string, n: number) => {};
  onReset = () => {};
  constructor() {
    const solid = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      a = 0,
    ) => {
      const b = new Body({
        shape: new Box(new Vec3(w / 2, h / 2, d / 2)),
        position: new Vec3(x, y, z),
      });
      b.quaternion.setFromEuler(a, 0, 0);
      this.world.addBody(b);
      return b;
    };
    solid(0, -1, 0, width, 2, depth);
    for (const s of [-1, 1]) {
      solid((width / 2 + 1) * s, 1, 0, 2, 4, depth);
      solid(0, 1, s * (depth / 2 + 1), width, 4, 2);
    }
    for (const [x, z, w, l, h, direction] of ramps) {
      const a = direction * Math.atan2(h, l);
      solid(
        x,
        h / 2 - 1.99 * Math.cos(a),
        z - 2 * Math.sin(a),
        w,
        4,
        Math.hypot(h, l),
        a,
      );
    }
    this.objects = items.map(([x, z], i) => {
      // Low crushable surface lets the suspension ride up instead of blocking the chassis.
      const b =
        i < 3
          ? solid(x, 0.18, z, 4.55 * carScale, 0.36, 1.9 * carScale)
          : solid(
              x,
              0.6 * crateScale,
              z,
              1.4 * crateScale,
              1.2 * crateScale,
              1.4 * crateScale,
            );
      b.collisionResponse = false;
      return b;
    });
    this.chassis.addShape(
      new Box(new Vec3(1.08, 0.5, 2.25)),
      new Vec3(0, 0.5, 0),
    );
    this.chassis.addShape(
      new Box(new Vec3(0.88, 0.35, 0.94)),
      new Vec3(0, 1.24, 0),
    );
    for (const z of [-1.49, 1.49])
      for (const x of [-1.32, 1.32])
        this.car.addWheel({
          radius: 0.85,
          chassisConnectionPointLocal: new Vec3(x, 0.18, z),
          directionLocal: new Vec3(0, -1, 0),
          axleLocal: new Vec3(1, 0, 0),
          suspensionRestLength: 0.6,
          suspensionStiffness: 42,
          dampingRelaxation: 3.4,
          dampingCompression: 4.4,
          maxSuspensionTravel: 0.4,
          rollInfluence: 0.06,
          frictionSlip: 3,
        });
    this.car.addToWorld(this.world);
    this.reset();
  }
  reset() {
    const b = this.chassis;
    b.position.set(0, 1.3, 23);
    b.quaternion.set(0, 0, 0, 1);
    b.previousPosition.copy(b.position);
    b.previousQuaternion.copy(b.quaternion);
    b.velocity.setZero();
    b.angularVelocity.setZero();
    b.force.setZero();
    b.torque.setZero();
    b.aabbNeedsUpdate = true;
    this.stuck = this.reverse = this.steer = this.speed = 0;
    this.cool = 2;
    this.detector = new Detector();
    this.score.chain = 0;
    this.boost = false;
    for (const [i, w] of this.car.wheelInfos.entries()) {
      w.rotation = w.deltaRotation = w.steering = 0;
      w.suspensionLength = 0.58;
      this.car.updateWheelTransform(i);
    }
    this.saveWheelPose();
    this.onReset();
  }
  fun = new Fun();
  onGift = (label: string) => {};
  private award = (name: keyof typeof points) => {
    const n = this.score.award(name, String(this.serial++), this.time);
    if (n) this.onAward(name, n);
  };
  private destroy(i: number) {
    if (this.broken.has(i)) return;
    this.world.removeBody(this.objects[i]);
    this.broken.add(i);
    this.award("Destruction");
  }
  roar() {
    const f = this.fun,
      p = this.chassis.position;
    if (f.cooldown > 0 || this.time >= 120) return false;
    f.cooldown = 6;
    f.pulse = f.age;
    f.origin = [p.x, p.z];
    for (let i = 3; i < this.objects.length; i++) {
      const q = this.objects[i].position;
      if (Math.hypot(q.x - p.x, q.z - p.z) <= 15) this.destroy(i);
    }
    return true;
  }
  private pickups() {
    const f = this.fun,
      { x, y, z } = this.chassis.position;
    if (y > 3.6) return;
    for (let i = 0; i < gifts.length && !f.power; i++) {
      const q = gifts[i];
      if (Math.hypot(q[0] - x, q[1] - z) < 2.65 * f.size) {
        const label = f.open(i);
        if (label) this.onGift(label);
      }
    }
    for (let i = 0; i < stars.length; i++) {
      const q = stars[i];
      if (
        !f.collected.has(i) &&
        Math.hypot(q[0] - x, q[1] - z) <
          (f.power === "Magnet Bintang" ? 16 : 2.1 * f.size)
      ) {
        f.collected.add(i);
        this.award("Bintang");
      }
    }
    if (this.speed < 1.5) return;
    for (let i = 0; i < pins.length; i++) {
      const q = pins[i];
      if (f.fallen.has(i) || Math.hypot(q[0] - x, q[1] - z) > 2.65 * f.size)
        continue;
      const strike = i === 0 && this.speed >= 8 && !f.fallen.size;
      f.direction = this.chassis.velocity.z > 0 ? 1 : -1;
      for (let j = 0; j < pins.length; j++) {
        const next = pins[j];
        if (
          f.fallen.has(j) ||
          (!strike && Math.hypot(q[0] - next[0], q[1] - next[1]) > 3)
        )
          continue;
        f.fallen.set(j, f.age + Math.abs(next[1] - q[1]) * 0.04);
        this.award("Pin");
      }
      if (strike) this.award("Strike");
    }
  }
  restart() {
    this.fun = new Fun();
    for (const i of this.broken) this.world.addBody(this.objects[i]);
    this.broken.clear();
    this.damage.fill(0);
    this.axles.fill(0);
    this.time = this.serial = 0;
    this.score = new Score();
    this.reset();
    this.cool = 0;
  }
  step(input = empty()) {
    if (this.time >= 120) return;
    const b = this.chassis,
      v = b.velocity,
      p = b.position,
      local = b.vectorToLocalFrame(v, this.localVelocity),
      forward = -local.z,
      up = b.vectorToWorldFrame(this.vertical, this.axis).y;
    const wheels = this.car.wheelInfos,
      contact = this.contacts();
    const grounded = contact >= 2;
    const fun = this.fun;
    fun.tick(dt);
    const unlimited = fun.power === "Nitro Bebas";
    if (fun.power === "Gravitasi Bulan" && !contact) v.y += 7 * dt;
    if (fun.power === "Ban Mantul" && grounded && fun.bounce <= 0 && up > 0.6) {
      v.y = 6;
      fun.bounce = 1.15;
    }
    this.cool -= dt;
    this.reverse = input.brake && forward < 1 ? this.reverse + dt : 0;
    this.boost =
      grounded &&
      input.gas &&
      (input.boost || unlimited) &&
      !input.brake &&
      (unlimited || this.score.nitro > 0);
    if (this.boost && !unlimited)
      this.score.nitro = Math.max(0, this.score.nitro - 25 * dt);
    const slide =
      grounded &&
      input.gas &&
      !input.brake &&
      !this.boost &&
      Math.abs(input.x) > 0.75 &&
      up > 0.8 &&
      forward > 2;
    const tight = slide && p.x > 11 && this.speed < 8;
    const limit = tight ? 6.7 : (this.boost ? 85 : 65) / 3.6;
    const force = input.brake
      ? this.reverse >= 0.5 && forward > -4.16
        ? -1900
        : 0
      : input.gas && forward < limit
        ? this.boost
          ? 5100
          : 3200
        : 0;
    this.steer +=
      (-input.x * (0.49 - 0.28 * Math.min(1, Math.abs(forward) / 18)) -
        this.steer) *
      0.18;
    this.saveWheelPose();
    wheels.forEach((w, i) => {
      w.frictionSlip =
        i > 1 && Math.abs(input.x) > 0.55 && Math.abs(forward) > 5
          ? p.x > 10
            ? 0.7
            : 1.28
          : 3.6;
      this.car.applyEngineForce(force, i);
      this.car.setBrake(
        input.brake && this.reverse < 0.5
          ? 48
          : !input.gas && !input.brake
            ? 5
            : 0,
        i,
      );
      this.car.setSteeringValue(i < 2 ? this.steer : 0, i);
    });
    if (grounded && Math.abs(input.x) > 0.65 && forward > 2 && p.x > 10) {
      b.angularVelocity.y += (-input.x * 1.9 - b.angularVelocity.y) * 0.08;
    }
    if (!contact && p.y > 2 && input.boost)
      b.angularVelocity.x += input.brake ? -0.16 : 0.16;
    const before = this.speed;
    this.world.step(dt);
    this.speed = Math.hypot(v.x, v.z);
    // Keep full-lock circles controllable in the low-grip bowl.
    if (slide && (tight || this.speed > 8)) {
      const yaw = tight ? 2.18 : 1.45;
      b.angularVelocity.y += (-input.x * yaw - b.angularVelocity.y) * 0.65;
      const slip = input.x * (tight ? 0.36 : 0.57);
      const target = b.vectorToWorldFrame(
        new Vec3(-Math.sin(slip) * this.speed, 0, -Math.cos(slip) * this.speed),
      );
      v.x += (target.x - v.x) * 0.52;
      v.z += (target.z - v.z) * 0.52;
      const retention = Math.max(
        1,
        Math.min(
          1.38,
          (tight ? this.speed : Math.min(13, before + 0.025)) /
            Math.hypot(v.x, v.z),
        ),
      );
      v.x *= retention;
      v.z *= retention;
      this.speed = Math.hypot(v.x, v.z);
    }
    if (this.speed > limit) {
      const ratio = Math.max(limit / this.speed, 0.99);
      v.x *= ratio;
      v.z *= ratio;
    }
    this.score.peak = Math.max(this.score.peak, this.speed * 3.6);
    if (this.time - this.score.last > 4) this.score.chain = 0;
    this.pickups();
    this.objects.forEach((obj, i) => {
      if (i < this.damage.length) {
        if (this.damage[i] === 2 || this.speed < 4 || up < 0.25) return;
        let mask = 0;
        for (let j = 0; j < wheels.length; j++) {
          const at = wheels[j].worldTransform.position;
          if (
            at.y < 1.85 &&
            Math.abs(at.x - obj.position.x) <
              2.52 * carScale + 0.6 * (fun.size - 1) &&
            Math.abs(at.z - obj.position.z) < 1.11 * carScale
          )
            mask |= j < 2 ? 1 : 2;
        }
        if (!mask) return;
        const next = this.axles[i] | mask;
        if (next === this.axles[i]) return;
        this.axles[i] = next;
        this.damage[i] = next === 3 ? 2 : 1;
        this.onCrush(this.damage[i]);
        if (this.broken.has(i)) return;
      } else {
        if (this.broken.has(i) || this.speed < 4 || p.y > 2.15) return;
        const d = b.pointToLocalFrame(obj.position, this.offset);
        if (
          Math.abs(d.x) >= 1.1 * fun.size + 0.7 * crateScale ||
          Math.abs(d.z) >= 2.2 * fun.size + 0.7 * crateScale
        )
          return;
      }
      this.destroy(i);
    });
    const spin = b.vectorToLocalFrame(b.angularVelocity, this.spin),
      landed = this.contacts();
    this.detector.tick(
      dt,
      landed,
      up,
      this.speed,
      (Math.atan2(Math.abs(local.x), -local.z) * 180) / Math.PI,
      spin.y,
      landed === 2 &&
        !!wheels[2].raycastResult.body &&
        !!wheels[3].raycastResult.body,
      spin.x,
      this.award,
    );
    if (up < 0 && this.stuck === 0) fun.rolls++;
    this.stuck =
      up < 0 || (input.gas && !input.brake && this.speed < 0.4)
        ? this.stuck + dt
        : 0;
    if (
      this.stuck > 2 ||
      Math.abs(p.x) > width / 2 ||
      Math.abs(p.z) > depth / 2 ||
      p.y < 0
    )
      this.reset();
  }
}
