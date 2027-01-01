// Interactive Engine · 草木执行器：竹与芦苇的生命周期（生于规则、长于光水、老于时、凋于风）。
import * as THREE from "../../assets/vendor/three/three.module.js";
import { distToStream, streamQuery, streamCurve, groundHeight } from "../environment.js";
import { TIMING, BAMBOO_STAGES, REED_STAGES, CAPS } from "./manifest.js";

const stageOf = (stages, f) => stages.find((s) => f < s.until) ?? stages[stages.length - 1];
const span = () => TIMING.ecologyCycle * (0.85 + Math.random() * 0.3);
const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const OLD_STALK = new THREE.Color(1.55, 1.3, 0.55), OLD_LEAF = new THREE.Color(0xa8974a), DEAD_LEAF = new THREE.Color(0x8a7046);
const REED_DRY = new THREE.Color(0xd8cfae), REED_NEW = new THREE.Color(0x8fae5a);
const WHITE = new THREE.Color(1, 1, 1);

let _shootGeo = null, _shootMat = null, _shootTipMat = null;
function makeShoot() {
  // 笋：紫褐箨壳的尖锥，尖端一点嫩黄
  _shootGeo ??= new THREE.ConeGeometry(0.075, 0.42, 7).translate(0, 0.21, 0);
  _shootMat ??= new THREE.MeshStandardMaterial({ color: 0x6a4a34, roughness: 0.9 });
  _shootTipMat ??= new THREE.MeshStandardMaterial({ color: 0xcdbb6a, roughness: 0.8 });
  const g = new THREE.Group();
  const body = new THREE.Mesh(_shootGeo, _shootMat); body.castShadow = true;
  const tip = new THREE.Mesh(_shootGeo, _shootTipMat); tip.scale.set(0.42, 0.34, 0.42); tip.position.y = 0.3;
  g.add(body, tip);
  return g;
}

export class Flora {
  constructor(scene, grove, plants, atmosphere, env, log) {
    this.scene = scene; this.grove = grove; this.plants = plants; this.atmo = atmosphere; this.env = env; this.log = log;
    this.bambooCap = grove.bamboos.length;
    this.reedCap = plants.reedClumps.length + CAPS.reedExtra;
    this._queue = [];       // 待出的笋（分帧生成，避免卡顿）
    this._queueCd = 0;
    this.stats = { born: 0, died: 0, eaten: 0, reedBorn: 0, reedDied: 0 };
    // 开场：现有竹与芦苇分布在成熟期各龄，使更替在 15 分钟内错落发生
    for (const b of grove.bamboos) this._adopt(b, 0.12 + Math.random() * 0.78);
    for (const c of plants.reedClumps) this._adoptReed(c, 0.1 + Math.random() * 0.78);
  }

  _adopt(b, f) {
    const s = span();
    b.life = { age: f * s, span: s, stage: stageOf(BAMBOO_STAGES, f).id, f };
    b._mask = b.body.collisionFilterMask;
    this._applyBamboo(b);
  }
  _adoptReed(c, f) {
    const s = span();
    c.life = { age: f * s, span: s, stage: stageOf(REED_STAGES, f).id, f };
    this._applyReed(c, 0);
  }

  // ---------------- 竹 ----------------
  /** 合法出笋点：成竹地下鞭 1.2–3.5m 内、离水 ≥2.3m、与邻竹 ≥1m、不压石 */
  _sproutSpot(zone) {
    const mature = this.grove.bamboos.filter((b) => b.life && (b.life.stage === "mature" || b.life.stage === "old") && !b.small);
    // 成竹尽殁时：幼竹的鞭根仍可出笋；全林皆空则由地下宿根在旧址附近复萌
    if (!mature.length) mature.push(...this.grove.bamboos.filter((b) => b.life && b.life.stage !== "shoot"));
    if (!mature.length) mature.push({ x: (Math.random() - 0.5) * 50, z: (Math.random() - 0.5) * 50, segH: 1.1, radius: 0.11 });
    const inZone = (b) => {
      const d = distToStream(b.x, b.z);
      return zone === "bank" ? d < 9 : zone === "grove" ? d >= 9 : zone === "north" ? b.z < 0 : zone === "south" ? b.z >= 0 : true;
    };
    const pool = mature.filter(inZone);
    const cands = pool.length ? pool : mature;
    for (let tries = 0; tries < 24; tries++) {
      const p = cands[(Math.random() * cands.length) | 0];
      const a = Math.random() * Math.PI * 2, d = 1.2 + Math.random() * 2.3;
      const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
      if (Math.abs(x) > 40 || Math.abs(z) > 40 || distToStream(x, z) < 2.3) continue;
      if (this.grove.bamboos.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < 1)) continue;
      if (this._queue.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < 1)) continue;
      if ((this.env.rockObstacles ?? []).some((r) => Math.hypot(r.x - x, r.z - z) < r.r + 0.5)) continue;
      return { x, z, parent: p };
    }
    return null;
  }

  /** 此刻最多可批准的出笋数（规则配额） */
  sproutQuota() {
    const alive = this.grove.bamboos.length + this._queue.length;
    const deficit = Math.max(0, this.bambooCap - alive);
    const base = this.atmo.kind === "rain" ? 16 : this.atmo.kind === "snow" ? 8 : 12; // 雨后春笋
    return Math.min(deficit, this.atmo.isNight ? Math.ceil(base * 0.6) : base);
  }
  /** 保林线：竹不足上限九成时，规则层至少补上缺口的六成（地下鞭根自会出笋） */
  floorSprouts() {
    const alive = this.grove.bamboos.length + this._queue.length;
    if (alive >= this.bambooCap * 0.9) return 0;
    return Math.min(this.sproutQuota(), Math.ceil((this.bambooCap - alive) * 0.6));
  }
  floorReeds() { return this.plants.reedClumps.length < this.reedCap * 0.75 ? this.reedQuota() : 0; }

  requestSprouts(n, zone = "any") {
    n = Math.min(Math.max(0, Math.round(n) || 0), this.sproutQuota());
    let ok = 0;
    for (let i = 0; i < n; i++) {
      const s = this._sproutSpot(zone);
      if (!s) continue;
      this._queue.push(s); ok++;
    }
    return ok;
  }

  _spawnQueued() {
    const s = this._queue.shift();
    if (!s) return;
    const small = Math.random() < 0.22;
    const b = this.grove.sprout(s.x, s.z, small ? { small: true, height: (2 + Math.random()) * s.parent.segH, radius: s.parent.radius / 4 } : {});
    b._mask = b.body.collisionFilterMask;
    const sp = span();
    b.life = { age: 0, span: sp, stage: "shoot", f: 0 };
    this._applyBamboo(b);
    this.stats.born++;
  }

  _ownMaterials(b) {
    if (b._own) return;
    b._own = true;
    b.stalk.material = b.stalk.material.clone();
    b.leafMesh.material = b.leafMesh.material.clone();
    b._leafBase = b.leafMesh.material.color.clone();
  }

  _applyBamboo(b) {
    const L = b.life, f = L.f = L.age / L.span;
    const st = stageOf(BAMBOO_STAGES, f).id;
    L.stage = st;
    const g = b.group;
    if (st === "shoot" || (st === "young" && f < 0.16)) {
      b.shoot ??= (() => { const m = makeShoot(); m.position.set(b.x, b.baseY - 0.02, b.z); m.rotation.y = Math.random() * 6; this.scene.add(m); return m; })();
      const k = st === "shoot" ? ease(f / 0.08) : 1;
      const fade = st === "young" ? 1 - ease((f - 0.08) / 0.08) : 1; // 箨壳脱落
      b.shoot.scale.set((0.5 + 0.9 * k) * (b.small ? 0.6 : 1) * (0.4 + 0.6 * fade), (0.12 + 0.95 * k) * (b.small ? 0.6 : 1), (0.5 + 0.9 * k) * (b.small ? 0.6 : 1) * (0.4 + 0.6 * fade));
      b.shoot.visible = fade > 0.05;
    } else if (b.shoot) { this.scene.remove(b.shoot); b.shoot = null; }

    if (st === "shoot") { g.visible = false; g.scale.set(0.3, 0.02, 0.3); b.body.collisionFilterMask = 0; return; }
    g.visible = true;
    if (st === "young") {
      const k = ease((f - 0.08) / 0.22);
      g.scale.set(lerp(0.4, 1, k), lerp(0.05, 1, k), lerp(0.4, 1, k));
      b.body.collisionFilterMask = k > 0.5 ? b._mask : 0; // 半大以上才挡虎
      return;
    }
    b.body.collisionFilterMask = b._mask;
    if (st === "mature") { g.scale.setScalar(1); return; }
    // 老竹渐黄 → 凋零：叶落、竿枯、收缩
    this._ownMaterials(b);
    const o = ease((f - 0.74) / 0.18);
    b.stalk.material.color.copy(WHITE).lerp(OLD_STALK, o);
    b.leafMesh.material.color.copy(b._leafBase).lerp(OLD_LEAF, o);
    if (st === "old") { g.scale.setScalar(1); return; }
    const w = ease((f - 0.92) / 0.08);
    b.leafMesh.material.color.copy(OLD_LEAF).lerp(DEAD_LEAF, w);
    b.leafMesh.material.opacity = 0.95 * (1 - w);
    b.leafMesh.scale.setScalar(1 - 0.35 * w);
    if (b.snowMesh) b.snowMesh.visible = false;
    b.stalk.material.transparent = true; b.stalk.material.opacity = 1 - 0.85 * ease((w - 0.5) * 2);
    b.twigMesh.visible = w < 0.6;
    g.scale.set(1, 1 - 0.3 * w, 1);
    if (w > 0.5) b.body.collisionFilterMask = 0;
  }

  /** 母亲可啃食的竹：笋、幼竹、嫩小竹；须在其家域内 */
  edibleNear(pos, radius) {
    let best = null, bd = radius;
    for (const b of this.grove.bamboos) {
      const L = b.life;
      if (!L || L.eaten) continue;
      const tender = L.stage === "shoot" && L.f > 0.03 || L.stage === "young" || (b.small && L.stage === "mature");
      if (!tender) continue;
      const d = Math.hypot(b.x - pos.x, b.z - pos.z);
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }
  consume(b) {
    if (!b.life || b.life.eaten) return;
    b.life.eaten = 1.6; // 秒：被啃尽的收缩动画
    this.stats.eaten++;
  }

  _dispose(b) {
    if (b.shoot) { this.scene.remove(b.shoot); b.shoot = null; }
    if (b._own) { b.stalk.material.dispose(); b.leafMesh.material.dispose(); }
    this.grove.remove(b);
  }

  // ---------------- 芦苇 ----------------
  reedQuota() { return Math.min(2, Math.max(0, this.reedCap - this.plants.reedClumps.length)); }

  requestReeds(n) {
    n = Math.min(Math.max(0, Math.round(n) || 0), this.reedQuota());
    let ok = 0;
    const up = new THREE.Vector3(0, 1, 0), tan = new THREE.Vector3(), side = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      for (let tries = 0; tries < 30; tries++) {
        const t = 0.08 + Math.random() * 0.84;
        const p = streamCurve.getPointAt(t), q = streamQuery(p.x, p.z);
        if (q.halfW < 1.4) continue; // 只生在宽水岸边
        streamCurve.getTangentAt(t, tan); side.crossVectors(up, tan).normalize();
        const sg = Math.random() < 0.5 ? -1 : 1, off = q.halfW + 0.5 + Math.random() * 0.8;
        const x = p.x + side.x * sg * off, z = p.z + side.z * sg * off;
        if (streamQuery(x, z).d < q.halfW + 0.3 || Math.abs(z) > 40) continue;
        if (this.plants.reedClumps.some((c) => Math.hypot(c.x - x, c.z - z) < 1.3)) continue;
        const c = this.plants.spawnReedClump(x, z);
        const s = span();
        c.life = { age: 0, span: s, stage: "sprout", f: 0 };
        this._applyReed(c, 0);
        this.stats.reedBorn++; ok++;
        break;
      }
    }
    return ok;
  }

  _applyReed(c, time) {
    const L = c.life, f = L.f = L.age / L.span, g = c.group;
    L.stage = stageOf(REED_STAGES, f).id;
    const grow = f < 0.45 ? lerp(0.08, 1, ease(f / 0.45)) : 1;
    const fall = f > 0.92 ? ease((f - 0.92) / 0.08) : 0;
    g.scale.set(lerp(0.5, 1, Math.min(grow * 1.4, 1)), grow * (1 - 0.55 * fall), lerp(0.5, 1, Math.min(grow * 1.4, 1)));
    if (c.plume) c.plume.visible = f > 0.42 && fall < 0.6;
    const wind = this.atmo.cur.wind;
    g.rotation.z = Math.sin(time * 1.3 + c.phase) * wind * 0.07 + fall * 0.5;
    g.rotation.x = Math.cos(time * 0.9 + c.phase) * wind * 0.04;
    const young = f < 0.3, dry = f > 0.75;
    if ((young || dry) && !c._own) {
      c._own = true;
      for (const m of [c.stem, c.leaf]) if (m) { m.material = m.material.clone(); m.userData.base = m.material.color.clone(); }
    }
    if (c._own) {
      for (const m of [c.stem, c.leaf]) {
        if (!m) continue;
        const base = m.userData.base;
        if (young) m.material.color.copy(REED_NEW).lerp(base, ease(f / 0.3));
        else if (dry) m.material.color.copy(base).lerp(REED_DRY, ease((f - 0.75) / 0.17));
        else m.material.color.copy(base);
      }
    }
  }

  // ---------------- 每帧 ----------------
  update(dtWorld, dtReal, time) {
    const atmo = this.atmo;
    // 生长（笋/幼竹）受光与水分调制；成熟后按时老去；老竹遇大风加速凋零
    const growK = 1.3 * atmo.light * atmo.moisture;
    const oldK = 1 + Math.max(0, atmo.cur.wind - 0.5) * 1.2;
    const legacySnow = this.grove.config.bamboo?.snowLoad === false;
    for (let i = this.grove.bamboos.length - 1; i >= 0; i--) {
      const b = this.grove.bamboos[i], L = b.life;
      if (!L) continue;
      if (L.eaten) {
        L.eaten -= dtReal;
        const k = Math.max(L.eaten / 1.6, 0);
        b.group.scale.multiplyScalar(0.9 + 0.1 * k * k); if (b.shoot) b.shoot.scale.multiplyScalar(0.92);
        if (L.eaten <= 0) this._dispose(b);
        continue;
      }
      const growing = L.stage === "shoot" || L.stage === "young";
      L.age += dtWorld * (growing ? growK : L.stage === "mature" ? 1 : oldK);
      if (L.age >= L.span) { this._dispose(b); this.stats.died++; continue; }
      if (growing || L.stage !== "mature" || (L.age / L.span) >= 0.74) this._applyBamboo(b);
      else L.f = L.age / L.span;
      if (legacySnow) {
        for (const mesh of b.segSnows) mesh.visible = L.stage !== "wither" && atmo.snowCover > 0.25;
      }
    }
    this._queueCd -= dtReal;
    if (this._queue.length && this._queueCd <= 0) { this._queueCd = 0.45; this._spawnQueued(); }

    const reedK = atmo.light * atmo.moisture * 1.25;
    for (let i = this.plants.reedClumps.length - 1; i >= 0; i--) {
      const c = this.plants.reedClumps[i], L = c.life;
      if (!L) continue;
      L.age += dtWorld * (L.f < 0.45 ? reedK : 1);
      if (L.age >= L.span) {
        if (c._own) for (const m of [c.stem, c.leaf]) m?.material.dispose();
        this.plants.removeReedClump(c); this.stats.reedDied++; continue;
      }
      this._applyReed(c, time);
    }
  }

  census() {
    const bamboo = Object.fromEntries(BAMBOO_STAGES.map((s) => [s.id, 0]));
    for (const b of this.grove.bamboos) if (b.life) bamboo[b.life.stage]++;
    const reed = Object.fromEntries(REED_STAGES.map((s) => [s.id, 0]));
    for (const c of this.plants.reedClumps) if (c.life) reed[c.life.stage]++;
    return {
      bamboo, bambooTotal: this.grove.bamboos.length, bambooCap: this.bambooCap, pendingShoots: this._queue.length,
      reed, reedTotal: this.plants.reedClumps.length, reedCap: this.reedCap, snowCover: +(this.grove.config.bamboo?.snowLoad === false ? this.atmo.snowCover : this.grove.snowMean).toFixed(2),
    };
  }
}
