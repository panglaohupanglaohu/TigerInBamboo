// Interactive Engine · 鸟鱼执行器：溪鱼群（游弋/受惊/跃水/繁殖/老去）与锦鸡族群（孵雏/成长/夜栖/老去）。
import * as THREE from "../../assets/vendor/three/three.module.js";
import { streamCurve, streamQuery, groundHeight } from "../environment.js";
import { BirdAgent, BIRD_STATE as BS, randomPheasantSpot, randomPheasantPerchSpot } from "../bird.js";
import { TIMING, CAPS } from "./manifest.js";

const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const span = () => TIMING.ecologyCycle * (0.85 + Math.random() * 0.3);
const ADULT_AT = 0.3;                       // 长到一生的三成即成体
const T_MIN = 0.1, T_MAX = 0.9;             // 鱼的活动河段（曲线参数）
const CURVE_LEN = streamCurve.getLength();
const up = new THREE.Vector3(0, 1, 0), _tan = new THREE.Vector3(), _side = new THREE.Vector3(), _p = new THREE.Vector3();

// 宽水缓流的潭：鱼的偏好去处
const POOLS = [];
for (let i = 0; i <= 60; i++) {
  const t = T_MIN + ((T_MAX - T_MIN) * i) / 60, p = streamCurve.getPoint(t);
  if (streamQuery(p.x, p.z).halfW > 1.45) POOLS.push(t);
}

const KOI = [
  { body: 0xd9472b, belly: 0xf3ead8, fin: 0xe8825f, name: "朱鲤" },
  { body: 0x2b2f36, belly: 0x8d8a80, fin: 0x4a4f58, name: "墨鲤" },
  { body: 0xe3a23a, belly: 0xf6edd6, fin: 0xf0c069, name: "金鲤" },
];

function buildFish(look) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: look.body, roughness: 0.45, metalness: 0.1 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: look.belly, roughness: 0.5 });
  const finMat = new THREE.MeshStandardMaterial({ color: look.fin, roughness: 0.6, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
  // 身：纺锤体（头钝尾收），+Z 为头
  const bodyGeo = new THREE.SphereGeometry(0.5, 20, 12);
  const pos = bodyGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i), k = z > 0 ? 1 - z * 0.25 : 1 + z * 1.15; // 尾柄收细
    pos.setXYZ(i, pos.getX(i) * Math.max(k, 0.16), pos.getY(i) * Math.max(k, 0.2), z);
  }
  bodyGeo.computeVertexNormals();
  const body = new THREE.Mesh(bodyGeo, bodyMat); body.scale.set(0.15, 0.2, 0.62); body.castShadow = true;
  const belly = new THREE.Mesh(bodyGeo, bellyMat); belly.scale.set(0.135, 0.15, 0.56); belly.position.y = -0.03;
  // 尾：分叉扇尾，绕 Y 摆动
  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0); tailShape.lineTo(-0.2, 0.13); tailShape.lineTo(-0.13, 0); tailShape.lineTo(-0.2, -0.13); tailShape.closePath();
  const tail = new THREE.Mesh(new THREE.ShapeGeometry(tailShape), finMat);
  tail.rotation.y = Math.PI / 2; // 形状 -X → 世界 -Z（身后）
  const tailPivot = new THREE.Group(); tailPivot.position.set(0, 0, -0.27); tailPivot.add(tail);
  // 背鳍 + 胸鳍
  const dorsalShape = new THREE.Shape();
  dorsalShape.moveTo(-0.13, 0); dorsalShape.quadraticCurveTo(-0.02, 0.1, 0.1, 0); dorsalShape.closePath();
  const dorsal = new THREE.Mesh(new THREE.ShapeGeometry(dorsalShape), finMat);
  dorsal.rotation.y = -Math.PI / 2; dorsal.position.set(0, 0.085, -0.02);
  const fins = [];
  for (const s of [-1, 1]) {
    const f = new THREE.Mesh(new THREE.CircleGeometry(0.07, 8, 0, Math.PI), finMat);
    f.position.set(s * 0.07, -0.03, 0.1); f.rotation.set(-0.5, s * 0.6, s * 1.9);
    fins.push(f); g.add(f);
  }
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), new THREE.MeshStandardMaterial({ color: 0x11100e, roughness: 0.2 }));
    eye.position.set(s * 0.045, 0.028, 0.19); g.add(eye);
  }
  g.add(body, belly, tailPivot, dorsal);
  return { group: g, tailPivot, fins, mats: [bodyMat, bellyMat, finMat] };
}

/** 一尾溪鱼。对虎而言与锦鸡同构（pos/state/_takeOff/_carriedBy/_dropAt），可被猎。 */
export class Fish {
  constructor(scene, env, { t = 0.5, lat = 0, look = KOI[0], age = 0, name = "溪鱼" } = {}) {
    this.scene = scene; this.env = env; this.kind = "fish";
    this.look = look;
    this.opts = { name, flightArc: 0.75 };
    const built = buildFish(look);
    this.group = built.group; this.tailPivot = built.tailPivot; this.fins = built.fins; this._mats = built.mats;
    this.t = t; this.lat = lat; this.dir = Math.random() < 0.5 ? 1 : -1;
    this.pos = new THREE.Vector3(); this._prev = new THREE.Vector3();
    this.state = "游弋"; this.stateLabel = "游弋";
    this.life = { age, span: span(), f: 0 };
    this.speed = 0.35; this._goal = t; this._goalLat = lat; this._think = 0; this._leapCd = 8 + Math.random() * 20;
    this._flight = null; this._startle = 0; this.carried = false; this.dead = false; this._dropped = 0;
    this.phase = Math.random() * 10;
    this._place(); this._prev.copy(this.pos);
    this.group.position.copy(this.pos);
    scene.add(this.group);
  }
  get adult() { return this.life.f >= ADULT_AT; }
  get sizeK() { return lerp(0.34, 1, clamp(this.life.f / ADULT_AT, 0, 1)); }

  _place() {
    streamCurve.getPoint(this.t, _p); streamCurve.getTangent(this.t, _tan);
    _side.crossVectors(up, _tan).normalize();
    const q = streamQuery(_p.x, _p.z);
    const reach = Math.max(q.halfW * 0.62 - 0.1, 0.1);
    let x = _p.x + _side.x * this.lat * reach, z = _p.z + _side.z * this.lat * reach;
    // 绕石：落进石圈则沿侧向推出
    for (const r of this.env.streamRocks ?? []) {
      const dx = x - r.x, dz = z - r.z, d = Math.hypot(dx, dz), need = r.r + 0.22;
      if (d < need) { const k = (need - d) / Math.max(d, 1e-3); x += dx * k; z += dz * k; this._goalLat = clamp(this._goalLat + Math.sign(this.lat || 1) * 0.4, -1, 1); }
    }
    this.pos.set(x, q.elev - 0.12 - 0.078 * this.sizeK, z); // 只露一线背脊与背鳍
  }

  update(dtReal, time, ctx) {
    if (this.state === "被获") {
      if (this.carried) return;
      this._dropped -= dtReal;
      this.group.rotation.z = Math.sin(time * 14) * 0.25 * Math.max(this._dropped / 1.6, 0); // 离水扑腾
      if (this._dropped <= 0) { this.group.visible = false; this.dead = true; }
      return;
    }
    if (this.state === "老去") {
      this._fade -= dtReal;
      const k = Math.max(this._fade / 3, 0);
      this.group.position.y -= dtReal * 0.05; this.group.rotation.z = (1 - k) * 1.4; // 翻肚下沉
      for (const m of this._mats) { m.transparent = true; m.opacity = k; }
      if (this._fade <= 0) this.dead = true;
      return;
    }
    const s = this.sizeK;
    this.group.scale.setScalar(s);
    if (this._flight) { this._leap(dtReal, time); return; }

    // —— 感知：虎近则受惊，沿流疾窜离开 ——
    const tp = ctx.tigerPos;
    if (tp && Math.hypot(tp.x - this.pos.x, tp.z - this.pos.z) < 4.2 && this._startle <= 0) {
      this._startle = 1.6;
      const qt = streamQuery(tp.x, tp.z).t;
      this._goal = clamp(this.t + (this.t >= qt ? 1 : -1) * 0.07, T_MIN, T_MAX);
      this.env.spawnFootRipple(this.pos.x, this.pos.z, 0.7);
    }
    this._startle -= dtReal;
    // —— 决定去处：偏爱潭；夜里缓、雨天活跃 ——
    this._think -= dtReal;
    if (this._think <= 0 && this._startle <= 0) {
      this._think = 5 + Math.random() * 9;
      const pool = POOLS.length && Math.random() < 0.75 ? POOLS[(Math.random() * POOLS.length) | 0] : T_MIN + Math.random() * (T_MAX - T_MIN);
      const roam = ctx.night ? 0.03 : 0.12;
      this._goal = clamp(ctx.night ? this.t + (Math.random() - 0.5) * roam : lerp(this.t, pool, 0.6) + (Math.random() - 0.5) * roam, T_MIN, T_MAX);
      this._goalLat = (Math.random() * 2 - 1) * 0.9;
    }
    const want = this._startle > 0 ? 1.9 : ctx.night ? 0.14 : ctx.rain ? 0.5 : 0.34;
    const dT = this._goal - this.t;
    const cruise = Math.abs(dT) < 0.004 ? 0.05 : want;
    this.speed += (cruise * (0.6 + 0.4 * s) - this.speed) * Math.min(dtReal * 2.5, 1);
    if (Math.abs(dT) > 0.002) this.dir = Math.sign(dT);
    this.t = clamp(this.t + this.dir * (this.speed / CURVE_LEN) * dtReal, T_MIN, T_MAX);
    this.lat += (this._goalLat - this.lat) * Math.min(dtReal * 0.5, 1);
    this._prev.copy(this.pos);
    this._place();
    // 朝向 = 位移方向（平滑），尾随速摆
    const vx = this.pos.x - this._prev.x, vz = this.pos.z - this._prev.z;
    if (vx * vx + vz * vz > 1e-8) {
      const yaw = Math.atan2(vx, vz);
      let d = ((yaw - this.group.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      this.group.rotation.y += d * Math.min(dtReal * 5, 1);
    }
    const wag = Math.sin(time * (5 + this.speed * 9) + this.phase);
    this.tailPivot.rotation.y = wag * (0.35 + this.speed * 0.25);
    this.group.rotation.z = wag * 0.05; this.group.rotation.x = 0;
    for (const [i, f] of this.fins.entries()) f.rotation.x = -0.5 + Math.sin(time * 3 + this.phase + i) * 0.25;
    this.group.position.copy(this.pos);
    this.group.position.y += Math.sin(time * 1.1 + this.phase) * 0.012;
    // 跃水：雨天、晨昏更频
    this._leapCd -= dtReal * (ctx.rain ? 2.2 : ctx.twilight ? 1.6 : ctx.night ? 0.2 : 1);
    if (this._leapCd <= 0 && this.adult) {
      this._leapCd = 14 + Math.random() * 26;
      const to = this._pointAt(clamp(this.t + this.dir * 0.012, T_MIN, T_MAX));
      this._takeOff(to, "跃水");
    }
    this.stateLabel = this._startle > 0 ? "惊窜" : ctx.night ? "潜息" : "游弋";
  }

  _pointAt(t) {
    const p = streamCurve.getPoint(t);
    return new THREE.Vector3(p.x, streamQuery(p.x, p.z).elev - 0.14, p.z);
  }

  // —— 与锦鸡同构的被猎接口 ——
  _escapeTarget(tigerPos) {
    const qt = streamQuery(tigerPos.x, tigerPos.z).t;
    return this._pointAt(clamp(this.t + (this.t >= qt ? 1 : -1) * 0.022, T_MIN, T_MAX));
  }
  _takeOff(target, state) {
    this.state = state === "跃水" ? "跃水" : "惊跃";
    this.stateLabel = this.state;
    const dist = this.pos.distanceTo(target);
    this._flight = { from: this.pos.clone(), to: target.clone(), t: 0, dur: clamp(dist / 2.6, 0.75, 1.5) };
    this.env.spawnFootRipple(this.pos.x, this.pos.z, 1.1);
  }
  _leap(dtReal, time) {
    const f = this._flight;
    f.t += dtReal / f.dur;
    const t = Math.min(f.t, 1);
    this.pos.lerpVectors(f.from, f.to, t);
    this.pos.y = lerp(f.from.y, f.to.y, t) + Math.sin(t * Math.PI) * this.opts.flightArc * this.sizeK;
    this.group.position.copy(this.pos);
    this.group.rotation.y = Math.atan2(f.to.x - f.from.x, f.to.z - f.from.z);
    this.group.rotation.x = -Math.cos(t * Math.PI) * 0.95; // 出水昂首、入水俯冲
    this.tailPivot.rotation.y = Math.sin(time * 34) * 0.7;
    if (f.t >= 1) {
      this._flight = null; this.state = "游弋"; this.group.rotation.x = 0;
      this.env.spawnFootRipple(this.pos.x, this.pos.z, 1.2);
      const q = streamQuery(this.pos.x, this.pos.z);
      this.t = clamp(q.t, T_MIN, T_MAX); this._goal = this.t; this._think = 2;
    }
  }
  _caught() { this.state = "被获"; this.stateLabel = "被获"; this._flight = null; this._dropped = 1.2; }
  _carriedBy(bone) {
    this.state = "被获"; this.stateLabel = "被获"; this.carried = true; this._flight = null;
    bone.add(this.group);
    this.group.position.set(0, -0.06, 0.32); this.group.rotation.set(0.2, 1.5, 0.4);
    this.group.scale.setScalar(1.25 * this.sizeK); this.group.visible = true;
  }
  _dropAt(scene, worldPos) {
    scene.add(this.group);
    this.group.position.copy(worldPos).y += 0.05;
    this.group.rotation.set(0, Math.random() * 6, 1.5); this.group.scale.setScalar(1.25 * this.sizeK);
    this.pos.copy(worldPos); this.carried = false; this._dropped = 1.6;
  }
  retire() { this.state = "老去"; this.stateLabel = "老去"; this._fade = 3; this._flight = null; }
  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    for (const m of this._mats) m.dispose();
  }
}

export class FishSchool {
  constructor(scene, env, log) {
    this.scene = scene; this.env = env; this.log = log;
    this.fish = [];
    this.cap = CAPS.fish;
    this.K = CAPS.fish;   // 环境容纳量（由引擎按芦苇与水量每秒更新）
    this.stats = { born: 0, died: 0, caught: 0, immigrated: 0 };
    this._breedCd = 0;
    // 开场：一对成鱼，落在场景中央的宽潭
    const pool = POOLS.reduce((a, b) => (Math.abs(b - 0.5) < Math.abs(a - 0.5) ? b : a), POOLS[0] ?? 0.5);
    this._add({ t: pool, lat: -0.4, look: KOI[0], f: 0.34 });
    this._add({ t: pool + 0.012, lat: 0.4, look: KOI[1], f: 0.4 });
  }
  _add({ t, lat, look, f = 0 }) {
    const fish = new Fish(this.scene, this.env, { t, lat, look });
    fish.life.age = f * fish.life.span; fish.life.f = f;
    this.fish.push(fish);
    return fish;
  }
  get adults() { return this.fish.filter((f) => f.adult && f.state !== "被获" && f.state !== "老去"); }
  get alive() { return this.fish.filter((f) => f.state !== "被获" && f.state !== "老去"); }

  /** 可否繁殖及原因（规则裁决用） */
  canBreed() {
    if (this.adults.length < 2) return "成鱼不足一对";
    if (this.alive.length >= this.cap) return `已达族群上限 ${this.cap}`;
    if (this.alive.length >= this.K) return `已到环境容纳量 ${this.K}（芦苇不够养更多鱼）`;
    if (this._breedCd > 0) return `产后休养中（余 ${Math.ceil(this._breedCd)} 秒）`;
    return null;
  }
  breed() {
    const why = this.canBreed();
    if (why) return { ok: false, why };
    const ad = this.adults;
    const a = ad[(Math.random() * ad.length) | 0];
    const b = ad.filter((x) => x !== a).sort((p, q) => Math.abs(p.t - a.t) - Math.abs(q.t - a.t))[0];
    const n = Math.min(1 + ((Math.random() * 3) | 0), Math.min(this.cap, this.K) - this.alive.length);
    for (let i = 0; i < n; i++) {
      const look = Math.random() < 0.2 ? KOI[2] : Math.random() < 0.5 ? a.look : b.look;
      this._add({ t: clamp(a.t + (Math.random() - 0.5) * 0.02, T_MIN, T_MAX), lat: (Math.random() * 2 - 1) * 0.7, look, f: 0 });
    }
    this.env.spawnFootRipple(a.pos.x, a.pos.z, 1.0);
    this._breedCd = TIMING.ecologyCycle * 0.15;
    this.stats.born += n;
    return { ok: true, n, where: a.pos.clone() };
  }
  /** 族群断绝（不足一对成鱼且无幼鱼可继）→ 自上游迁入 */
  immigrateIfNeeded() {
    if (this.alive.length >= 2) return 0;
    const need = 2 - this.alive.length;
    for (let i = 0; i < need; i++) this._add({ t: T_MIN + 0.02 * i, lat: i ? 0.3 : -0.3, look: KOI[(Math.random() * 3) | 0], f: 0.32 });
    this.stats.immigrated += need;
    return need;
  }
  /** 可猎者：须留足一对成鱼保种 */
  huntable() { const ad = this.adults; return ad.length >= 3 ? ad : []; }

  update(dtWorld, dtReal, time, ctx) {
    this._breedCd -= dtWorld;
    for (let i = this.fish.length - 1; i >= 0; i--) {
      const f = this.fish[i];
      if (f.state !== "被获" && f.state !== "老去") {
        f.life.age += dtWorld * (this.alive.length > this.K && f.adult ? 2 : 1); // 超过容纳量：成鱼衰老加倍
        f.life.f = f.life.age / f.life.span;
        if (f.life.f >= 1) { f.retire(); this.stats.died++; this.log?.("fauna", `一尾${f.look.name}老去，沉入潭底`); }
      }
      const was = f.state;
      f.update(dtReal, time, ctx);
      if (f.dead) {
        if (was === "被获") this.stats.caught++;
        f.dispose(); this.fish.splice(i, 1);
      }
    }
  }
  census() {
    const alive = this.alive;
    return { total: alive.length, adult: alive.filter((f) => f.adult).length, fry: alive.filter((f) => !f.adult).length, cap: this.cap, K: this.K, ...this.stats };
  }
}

/** 锦鸡族群：接管 main.js 的 pheasants 数组（就地增删） */
export class PheasantFlock {
  constructor(scene, config, birds, log) {
    this.scene = scene; this.config = config; this.birds = birds; this.log = log;
    this.cap = CAPS.pheasant;
    this.K = CAPS.pheasant; // 环境容纳量（由引擎按成竹数量每秒更新）
    this.stats = { born: 0, died: 0, caught: 0, immigrated: 0 };
    this._broodCd = TIMING.ecologyCycle * 0.1;
    for (const b of birds) this._adopt(b, 0.32 + Math.random() * 0.45);
    this._night = false;
  }
  _adopt(b, f) {
    const s = span();
    b.life = { age: f * s, span: s, f };
    b.mortal = true;
    b.kind = "pheasant";
  }
  get alive() { return this.birds.filter((b) => !b.dead && b.state !== BS.CAUGHT && !b.life?.leaving); }
  get adults() { return this.alive.filter((b) => b.life.f >= ADULT_AT); }

  canBrood() {
    if (this.adults.length < 2) return "成鸡不足一对";
    if (this.alive.length >= this.cap) return `已达族群上限 ${this.cap}`;
    if (this.alive.length >= this.K) return `已到环境容纳量 ${this.K}（成竹不够养更多锦鸡）`;
    if (this._broodCd > 0) return `育雏间歇中（余 ${Math.ceil(this._broodCd)} 秒）`;
    if (this._night) return "夜栖中不孵雏";
    return null;
  }
  brood() {
    const why = this.canBrood();
    if (why) return { ok: false, why };
    const ad = this.adults, hen = ad[(Math.random() * ad.length) | 0];
    const n = Math.min(1 + ((Math.random() * 3) | 0), Math.min(this.cap, this.K) - this.alive.length);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = 0.6 + Math.random() * 0.8;
      const fx = hen.forageSpot.x + Math.cos(a) * r, fz = hen.forageSpot.z + Math.sin(a) * r;
      const chick = new BirdAgent(this.scene, this.config, { name: "锦鸡", forage: [fx, fz], perch: [hen.perchSpot.x + Math.cos(a), hen.perchSpot.z + Math.sin(a)], sizeK: 0.4 });
      chick.pos.set(hen.pos.x + Math.cos(a) * 0.5, hen.pos.y, hen.pos.z + Math.sin(a) * 0.5);
      this._adopt(chick, 0);
      this.birds.push(chick);
    }
    this._broodCd = TIMING.ecologyCycle * 0.15;
    this.stats.born += n;
    return { ok: true, n, where: hen.pos.clone() };
  }
  immigrateIfNeeded(tigerPos) {
    // 族群未绝但已无鸡可猎（须留一对保种，成鸡不足三只即断档）：林外的成年锦鸡飞来占位，
    // 否则虎捕过两三只以后就再也等不到猎物。每次决策至多迁入一只。
    // 只看硬上限而不看容纳量：雏鸡会长成并占满容纳量，那段时间成鸡不足，虎仍需有成年猎物。
    const refill = this.alive.length >= 2 && this.huntable().length === 0 && this.alive.length < this.cap;
    if (this.alive.length >= 2 && !refill) return 0;
    const need = refill ? 1 : 2 - this.alive.length;
    for (let i = 0; i < need; i++) {
      const spot = randomPheasantSpot({ avoid: tigerPos, minStreamDistance: 8 });
      const perch = randomPheasantPerchSpot(spot, { minStreamDistance: 8 });
      const b = new BirdAgent(this.scene, this.config, { forage: [spot.x, spot.z], perch: [perch.x, perch.z] });
      this._adopt(b, 0.32);
      this.birds.push(b);
    }
    this.stats.immigrated += need;
    return need;
  }
  /** 可猎者：须留一对成鸡保种 */
  huntable() { const ad = this.adults; return ad.length >= 3 ? ad : []; }

  update(dtWorld, dtReal, time, ctx) {
    this._broodCd -= dtWorld;
    this._night = ctx.night;
    for (let i = this.birds.length - 1; i >= 0; i--) {
      const b = this.birds[i], L = b.life;
      if (b.dead) {
        if (!L.leaving) { this.stats.caught++; }
        b.group.removeFromParent(); this.birds.splice(i, 1);
        continue;
      }
      if (b.state === BS.CAUGHT) continue;
      if (L.leaving) { // 老去：飞向林外，落定即离场
        if (!b._flight) { b.dead = true; this.stats.died++; }
        continue;
      }
      L.age += dtWorld * (this.alive.length > this.K && L.f >= ADULT_AT ? 2 : 1); L.f = L.age / L.span;
      const k = lerp(0.4, 1, clamp(L.f / ADULT_AT, 0, 1));
      if (Math.abs(k - b.sizeK) > 0.004) { b.sizeK = k; b.group.scale.setScalar(k); }
      if (L.f >= 1) {
        L.leaving = true;
        const a = Math.random() * Math.PI * 2;
        b._takeOff(new THREE.Vector3(Math.cos(a) * 52, 0, Math.sin(a) * 52), BS.FLEE);
        this.log?.("fauna", "一只老锦鸡振翅飞向林外，不再回来");
        continue;
      }
      // 夜栖：入夜飞上栖处，天亮前不下来
      if (ctx.night) {
        if (b.state === BS.FORAGE || b.state === BS.DRINK || b.state === BS.DRINKING) b._takeOff(b.perchSpot, BS.FLEE);
        else if (b.state === BS.PERCH) b._perchLeft = Math.max(b._perchLeft, 3);
      }
    }
  }
  census() {
    const alive = this.alive;
    return { total: alive.length, adult: alive.filter((b) => b.life.f >= ADULT_AT).length, chick: alive.filter((b) => b.life.f < ADULT_AT).length, cap: this.cap, K: this.K, ...this.stats };
  }
}
