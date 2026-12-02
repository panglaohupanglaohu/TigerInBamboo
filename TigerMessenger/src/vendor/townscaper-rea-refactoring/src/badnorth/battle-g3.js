/**
 * 第 55 批 G3：导航 / 战斗组的 Battle 扩展（全部默认关；URL 参数或 battle.g3.set(name, on) 打开）。
 *   finePortals    格内精细门户 + 形变侧壁（cheesenav / holenav / voxelnav，world/fine-portals.js）
 *   continuousFlow 面内连续流向 + 鞍点守卫（flowfield，world/navmesh-flow.js guardedFlowAt）
 *   standards      竖旗横杆 + 金饰盾纹（squadbanner，badnorth/squad-standard.js），替换 Bezier 飘带旗
 *   meleeFx        旋转武器扫掠 + 盾推力 + 3D 接触遮挡（combatfx，core/melee-sweep.js）
 *   ladders        梯子模式：寻路避开薄悬平台 + 攀爬动画（terraceladder）；view 打开 woodladders 时自动跟随
 *   shadowFit      影子贴合形变后的实际地面（blobshadow；射线采样渲染网格拟合平面）
 *   commands       俏皮指令条 + 单一 Move 目标 + 地面标记（uikit，core/playful-layout.js）
 * battle.js 只有几处一行挂钩（构造 / start / stop / #draw 之后 / 近战出手 / 扫掠推进 / 下令），其余都在这里。
 */
import * as THREE from 'three';
import { buildStandardMesh, orientStandard, ShieldFaces } from './squad-standard.js';
import { beginSweep, stepSweep, shieldBlock } from '../core/melee-sweep.js';
import { CombatPoseDriver } from '../core/combat-poses.js';
import { KeyframeRigDriver, rigMatrices } from '../core/keyframe-rig.js';
import { DROWN_SINK_SEC } from '../core/knockoff-water.js';
import { layoutList, colorFor, hueFor, GLYPHS } from '../core/playful-layout.js';

/** 武器局部缩放（大个子的斧：更宽更长）。 */
/** three 建对象时用 Math.random 生成 uuid：骨架网格在私有随机源里建，不推移全局随机流（种子化战局与第 62 批之前逐位相同）。 */
let rigSeed = 0x2f6b1;
function withPrivateRandom(fn) {
  const g = Math.random; let s = rigSeed; Math.random = () => { s = (Math.imul(s, 48271) + 1) >>> 0; return s / 4294967296; };
  try { return fn(); } finally { rigSeed = s; Math.random = g; }
}
const mat4Scale = (m, sx, sy) => { const o = m.slice(); for (let r = 0; r < 3; r++) { o[r] *= sx; o[4 + r] *= sy; } return o; };

export const G3_FLAGS = ['finePortals', 'continuousFlow', 'standards', 'meleeFx', 'ladders', 'shadowFit', 'commands'];
const COMMANDS = [{ key: 'move', label: '移动', glyph: 'wand' }, { key: 'hold', label: '原地坚守', glyph: 'grid' }, { key: 'retreat', label: '退回小屋', glyph: 'hammer' }];

export class BattleG3 {
  constructor(battle) {
    this.b = battle; this.on = Object.fromEntries(G3_FLAGS.map((k) => [k, false]));
    // continuousFlow 自第 115 轮起是主战斗的默认（battle.js 构造 BattleNavigation 时传 true）：
    // 这里继承 nav 的现值 —— g3 在 battle 构造期就建好（那时还没有 navigation），所以缺省按 true，
    // 否则 G3 一 start() 就把默认冲成 false（旧行为）。URL `?continuousFlow=0` 可强制关。
    this.on.continuousFlow = battle.navigation ? !!battle.navigation.continuousFlow : true;
    const q = new URLSearchParams(globalThis.location?.search ?? '');
    for (const k of G3_FLAGS) if (q.get(k) === '1') this.on[k] = true;
    if (q.get('continuousFlow') === '0') this.on.continuousFlow = false;
    this.group = new THREE.Group(); battle.group.add(this.group);
    this.shieldFaces = new ShieldFaces(260); this.group.add(this.shieldFaces.group);
    this.standards = new Map(); this.markers = new Map();
    // 扫掠的刃：一条细长板，跟着 sweep.angle 转（每个挥砍中的单位一片）
    this.blades = new THREE.InstancedMesh(new THREE.BoxGeometry(.012, .008, 1).translate(0, 0, .5), new THREE.MeshBasicMaterial({ color: '#f4efe6' }), 260);
    this.blades.count = 0; this.blades.frustumCulled = false; this.group.add(this.blades);
    // 第 58 批 nav · combatPoses（battle.combatPoses，opt-in）：程序化动作关键帧 + 刃迹拖尾（加色带，内 .4·reach → 刃尖，尾端淡出）
    this.poses = new CombatPoseDriver(); this.lastPoses = new Map();
    const tg = new THREE.BufferGeometry(), TV = 64 * 8 * 6;
    tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TV * 3), 3)); tg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TV * 3), 3)); tg.setDrawRange(0, 0);
    this.trail = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    this.trail.frustumCulled = false; this.trail.renderOrder = 5; this.group.add(this.trail);
    // 第 62 批 animRig（battle.animRig，默认开；?animRig=0 关）：原创骨骼关键帧（core/anim-clips.js）——双臂 / 双脚 / 手中剑斧 / 弓
    //   六个实例批与 battle 身体同下标（未上骨架的槽位写零矩阵），UnitBatchLod 用同一保留掩码压实（battle.rigParts）
    this.rig = new KeyframeRigDriver(); this.lastRig = new Map();
    this.rigMeshes = withPrivateRandom(() => {
      const rm = (geo, color, tint = false) => {
        const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: tint ? 0xffffff : color, roughness: .85, flatShading: true }), 260);
        if (tint) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(260 * 3), 3);
        m.count = 0; m.frustumCulled = false; m.castShadow = true; this.group.add(m); return m;
      };
      const armGeo = new THREE.BoxGeometry(.017, .058, .017).translate(0, -.029, 0), footGeo = new THREE.BoxGeometry(.02, .012, .034).translate(0, .006, 0);
      const blade = new THREE.BoxGeometry(.008, .078, .005).translate(0, -.045, 0);
      // 弓：半个圆环，握把在手心，弓梢弯回射手一侧（臂局部 −y = 手指向，+z = 臂前摆时的上方）
      const bowGeo = new THREE.TorusGeometry(.045, .0035, 4, 12, Math.PI).applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1)).translate(0, .045, 0);
      return { armL: rm(armGeo, 0, true), armR: rm(armGeo.clone(), 0, true), footL: rm(footGeo, '#3b3129'), footR: rm(footGeo.clone(), '#3b3129'), weapon: rm(blade, '#dcd8cf'), bow: rm(bowGeo, '#8a5a32') };
    });
    battle.rigParts = Object.values(this.rigMeshes);
    this.stats = { sweeps: 0, sweepHits: 0, multiHits: 0, sweepBlockedByWall: 0, shieldBlocks: 0, shieldPushes: 0, climbing: 0, maxClimbing: 0, commands: 0, markers: 0, thinLadders: 0, fitted: 0, posed: 0, trailQuads: 0, rigged: 0, rigClips: {} };
    this.panel = null;
  }
  set(name, value) {
    if (!G3_FLAGS.includes(name)) throw new RangeError('unknown G3 flag ' + name);
    this.on[name] = !!value; this.#apply(); return this.on[name];
  }
  start() { this.poses.reset(); this.rig.reset(); this.stats = { ...this.stats, sweeps: 0, sweepHits: 0, multiHits: 0, sweepBlockedByWall: 0, shieldBlocks: 0, shieldPushes: 0, commands: 0 }; this.#apply(); }
  stop() {
    for (const s of this.standards.values()) this.group.remove(s); this.standards.clear();
    for (const m of this.markers.values()) this.group.remove(m); this.markers.clear();
    this.shieldFaces.clear(); this.blades.count = 0; this.panel?.remove(); this.panel = null;
    this.poses.reset(); this.lastPoses = new Map(); this.trail.geometry.setDrawRange(0, 0);
    this.rig.reset(); this.lastRig = new Map(); this.#rigClear();
  }
  #apply() {
    const b = this.b, nav = b.navigation; if (!nav) return;
    nav.finePortals = this.on.finePortals; nav.continuousFlow = this.on.continuousFlow;
    const ladders = this.on.ladders || !!b.view.navLayer?.woodLadders;
    nav.ladderMode = ladders; nav.avoidThinLadders = ladders;
    if (b.unitShadows) { b.unitShadows.groundSampler = this.on.shadowFit ? this.#sampler() : null; if (this.on.shadowFit) b.unitShadows.enabled = true; }
    for (const u of b.units ?? []) u.hasShield = this.#shielded(u);
    for (const sq of b.squads ?? []) { const cloth = sq.flag?.userData?.cloth; if (sq.flag) sq.flag.visible = !this.on.standards; if (cloth) cloth.visible = !this.on.standards; }
    if (!this.on.standards) { for (const s of this.standards.values()) s.visible = false; this.shieldFaces.clear(); }
    if (!this.on.commands) { this.panel?.remove(); this.panel = null; for (const m of this.markers.values()) m.visible = false; }
  }

  /* ---------------------------------------------------------------- combatfx */
  /** 有盾：守军步兵（非弓非矛）+ 小个维京人；大个子双手斧没有盾。 */
  #shielded(u) { return this.on.meleeFx && !u.dead && (u.team === 1 ? !(u.bodyScale > 1.2 || u.kind === 'big') : !u.squad?.archer && !u.squad?.pike); }
  /** 近战出手。返回 true = 已由扫掠 / 盾接管（battle 不再直接 #hit）。 */
  melee(u, foe, alive) {
    if ((this.b.combatPoses || this.b.animRig) && !this.on.meleeFx) this.poses.noteMelee(u, foe, { big: u.kind === 'big' || u.bodyScale > 1.2 });   // 只画不判的挥砍
    if (!this.on.meleeFx) return false;
    const big = u.kind === 'big' || u.bodyScale > 1.2, infantry = u.team === 0 && !u.squad?.archer && !u.squad?.pike;
    if (big || infantry) {
      u.sweep = beginSweep(u, Math.atan2(foe.x - u.x, foe.z - u.z), { reach: big ? .42 : .3, arc: big ? Math.PI * 1.1 : Math.PI * .8, duration: big ? .34 : .24, side: (u.uid & 1) ? 1 : -1 });
      this.stats.sweeps++; return true;
    }
    return this.#struck(foe, u);
  }
  /** 扫掠推进一帧（battle 的 alive 循环里调用，挥砍中不走动）。 */
  stepSweep(u, alive, dt) {
    const b = this.b, sw = u.sweep;
    const hits = stepSweep(sw, alive, dt, { canHit: (v) => v.team !== u.team && !v.onBoat && !v.fall, clear: (a, c) => b.navigation.clearSegment(a, c, { step: .03 }), band: b.L * .6 });
    for (const v of hits) { this.stats.sweepHits++; this.#struck(v, u); }
    if (hits.length > 1) this.stats.multiHits++;
    u.face = sw.angle;
    if (sw.done) { if (sw.blockedAt !== null) this.stats.sweepBlockedByWall++; u.sweep = null; }
  }
  /** 一次打击落到 v 身上：先看盾；挡住 = 不掉血，攻击者被推开（可能被推下崖）。没挡住交回 battle.applyHit。 */
  #struck(v, by) {
    const b = this.b; v.hasShield = this.#shielded(v);
    const blk = shieldBlock(v, by, { now: b.t });
    if (!blk) { b.applyHit(v, by); return true; }
    this.stats.shieldBlocks++;
    v.face = Math.atan2(by.x - v.x, by.z - v.z);
    const nx = blk.nx, nz = blk.nz, tx = by.x + nx * blk.push, tz = by.z + nz * blk.push, plan = b.navigation.plan(by, b.navigation.unitNode(by)?.cell, by.navFloor);
    // 盾推力：攻击者沿推开方向退一步；脚下是 ≥2 层落差 → 走落崖那条路（与 battle #hit 同判据）
    const floor = by.navFloor ?? Math.round(by.y / b.L), below = b.navigation.supportBelow(tx, tz, by.y) / b.L;
    if (below <= floor - 2 || !b.navigation.index.cellAt(tx, tz)) by.fall = { vx: nx * 1.0, vz: nz * 1.0, vy: .2, from: floor };
    else if (!b.navigation.move(by, tx, tz, plan ? { ...plan, next: plan.from } : null)) { /* 背后是墙：推不动 */ } else this.stats.shieldPushes++;
    by.stunRemaining = Math.max(by.stunRemaining ?? 0, .35); by.sweep = null; by.thrust = null;
    return true;
  }

  /* ---------------------------------------------------------------- blobshadow */
  #sampler() {
    const b = this.b, ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), o = new THREE.Vector3(), cache = new Map();
    return (u, base, top) => {
      const surfaces = [b.view.mesh, b.view.navLayer?.stairs].filter((m) => m?.geometry?.attributes?.position);
      if (!surfaces.length) return null;
      const key = u.uid, prev = cache.get(key);
      if (prev && Math.hypot(prev.x - u.x, prev.z - u.z) < .015 && prev.version === b.world.version) return prev.fit;
      // 5 点射线：脚下 + 前后左右 r，取最接近期望高度（base..top）的那一层面——形变后的崖边 / 台阶在这里才是真的
      const r = .1 * (u.bodyScale ?? 1), pts = [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]], hitPts = [];
      for (const [dx, dz] of pts) {
        o.set(u.x + dx, top + .6, u.z + dz); ray.set(o, down); ray.far = 3;
        const hits = ray.intersectObjects(surfaces, false).filter((h) => h.point.y >= base - .3 && h.point.y <= top + .05);
        if (!hits.length) continue;
        const want = u.y, best = hits.reduce((a, h) => Math.abs(h.point.y - want) < Math.abs(a.point.y - want) ? h : a);
        hitPts.push([u.x + dx, best.point.y, u.z + dz]);
      }
      let fit = null;
      if (hitPts.length >= 3) {
        // 最小二乘平面 y = a·x + c·z + d（以单位为原点）
        let sxx = 0, sxz = 0, szz = 0, sx = 0, sz = 0, sy = 0, sxy = 0, szy = 0; const n = hitPts.length;
        for (const [x, y, z] of hitPts) { const X = x - u.x, Z = z - u.z; sxx += X * X; sxz += X * Z; szz += Z * Z; sx += X; sz += Z; sy += y; sxy += X * y; szy += Z * y; }
        const M = [[sxx, sxz, sx], [sxz, szz, sz], [sx, sz, n]], v = [sxy, szy, sy], det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
        const D = det(M);
        if (Math.abs(D) > 1e-12) {
          const col = (k) => M.map((row, i) => row.map((x, j) => j === k ? v[i] : x)), a = det(col(0)) / D, c = det(col(1)) / D, d = det(col(2)) / D;
          const slope = Math.hypot(a, c), deg = Math.atan(slope) * 180 / Math.PI;
          fit = { groundAt: (x, z) => Math.max(base - .02, Math.min(top + .02, a * (x - u.x) + c * (z - u.z) + d)), groundY: d, slope: slope > .05 ? { x: a / slope, z: c / slope, deg } : null, samples: n };
        }
      }
      cache.set(key, { x: u.x, z: u.z, version: b.world.version, fit }); if (fit) this.stats.fitted++;
      return fit;
    };
  }

  /* ---------------------------------------------------------------- 每帧（#draw 之后、LOD 之前） */
  afterDraw(dt) {
    const b = this.b; if (!b.running) return;
    const ladders = this.on.ladders || !!b.view.navLayer?.woodLadders;
    if (ladders !== b.navigation.ladderMode) this.#apply();
    this.#climbPose(ladders);
    this.#blades();
    this.#poses(dt);
    if (this.on.standards) this.#drawStandards();
    if (this.on.commands) this.#commands();
  }
  /** 身体矩阵与 battle #draw 一致：位置 (x,y,z)，绕 Y 转 face，缩放 bodyScale。 */
  bodyMatrix(u) { return new THREE.Matrix4().compose(new THREE.Vector3(u.x, u.y, u.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, u.face ?? 0, 0)), new THREE.Vector3().setScalar(u.bodyScale ?? 1)); }
  /** #draw 的实例顺序（与 battle 同一过滤），用于在 LOD 压实前改写个别实例。 */
  #instanceIndex() { const out = new Map(); let n = 0; for (const u of this.b.units) { if (n >= 260) break; if (u.drown && u.drown.t > DROWN_SINK_SEC) continue; if (u.dead && this.b.view.goreOff && !u.drown) continue; out.set(u, n++); } return out; }
  #climbPose(on) {
    const b = this.b, nav = b.navigation; let climbing = 0;
    if (!on) { this.stats.climbing = 0; return; }
    const idx = this.#instanceIndex(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
    for (const u of b.units) {
      if (u.dead || u.onBoat || u.fall) { u.climb = null; continue; }
      const node = nav.unitNode(u), st = node && nav.stairAt(u.x, u.z, node);
      if (!st?.ladder) { u.climb = null; continue; }
      const L = st.ladder; u.climb = L; climbing++;
      const i = idx.get(u); if (i === undefined || b.spriteBatch.enabled) continue;
      // 面朝墙、身体前倾贴梯、按横档左右交替摆（手脚交替），脚高已由 footHeight 量化到横档
      const yaw = Math.atan2(L.wallX, L.wallZ), sway = Math.sin(L.progress * Math.PI * 2 * 6) * .22, bs = u.bodyScale ?? 1;
      e.set(-.18, yaw, sway, 'YXZ'); q.setFromEuler(e);
      m.compose(p.set(u.x - L.wallX * .02, u.y, u.z - L.wallZ * .02), q, s.setScalar(bs));
      for (const mesh of [b.mBody, b.mHead, b.mShield]) mesh.setMatrixAt(i, m);
      u.face = yaw;
    }
    for (const mesh of [b.mBody, b.mHead, b.mShield]) mesh.instanceMatrix.needsUpdate = true;
    this.stats.climbing = climbing; this.stats.maxClimbing = Math.max(this.stats.maxClimbing, climbing);
  }
  #blades() {
    let n = 0; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
    if (this.on.meleeFx && !this.b.combatPoses && !this.b.animRig) for (const u of this.b.units) {
      if (!u.sweep || u.dead || n >= 260) continue;
      const bs = u.bodyScale ?? 1; e.set(0, u.sweep.angle, 0); q.setFromEuler(e);
      m.compose(p.set(u.x, u.y + .1 * bs, u.z), q, s.set(bs, bs, u.sweep.reach)); this.blades.setMatrixAt(n++, m);
    }
    this.blades.count = n; this.blades.instanceMatrix.needsUpdate = true;
  }
  /** 第 58 批 combatPoses：按 CombatPoseDriver 的姿态改写身体 / 头 / 盾实例矩阵（同 #climbPose 的 LOD 前改写），画刃与刃迹。 */
  #poses(dt) {
    const b = this.b, geo = this.trail.geometry; geo.setDrawRange(0, 0);
    const rigOn = !!b.animRig;
    if (!b.combatPoses && !rigOn) { this.stats.posed = 0; this.stats.rigged = 0; this.#rigClear(); return; }
    const poses = this.lastPoses = this.poses.step(b.units, dt);
    this.stats.posed = poses.size; this.stats.trailQuads = 0;
    if (b.spriteBatch.enabled) { this.#rigClear(); return; }
    if (rigOn) this.#rig(poses, dt); else { this.#rigClear(); this.stats.rigged = 0; }
    if (!b.combatPoses) { this.blades.count = 0; return; }
    const idx = this.#instanceIndex(), vo = b.view.visualOffset ? (x, z) => b.view.visualOffset(x, z) : () => 0;
    const m = new THREE.Matrix4(), sm = new THREE.Matrix4(), tr = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
    const P3 = geo.attributes.position.array, C3 = geo.attributes.color.array, maxV = P3.length / 3;
    let nb = 0, nv = 0;
    const put = (x, y, z, c) => { P3[nv * 3] = x; P3[nv * 3 + 1] = y; P3[nv * 3 + 2] = z; C3[nv * 3] = .96 * c; C3[nv * 3 + 1] = .94 * c; C3[nv * 3 + 2] = .9 * c; nv++; };
    for (const [u, P] of poses) {
      const i = idx.get(u); if (i === undefined || u.climb) continue;
      const bs = u.bodyScale ?? 1, y0 = u.y + vo(u.x, u.z), yaw = (P.clip === 'slash' ? P.dir : u.face ?? 0) + P.twist;
      if (rigOn) {   // 骨架已写身体 / 头 / 盾、手里有剑：这里只补刃迹
        if (P.clip !== 'slash') continue;
      } else if (P.clip === 'death') {
        // 第 59 批：站姿（YXZ 偏航 = face）→ 尸体姿（battle 同式 XYZ (π/2, corpseRot, 0)）四元数 slerp，topple>1 = 回弹过冲；
        // 末端 = 尸体矩阵，倒地播完 battle 接管无跳变
        e.set(0, u.face ?? 0, 0, 'YXZ'); q.setFromEuler(e); this._qCorpse ??= new THREE.Quaternion();
        this._qCorpse.setFromEuler(e.set(Math.PI / 2, u.corpseRot ?? 0, 0, 'XYZ')); q.slerp(this._qCorpse, P.topple);
        m.compose(p.set(u.x, y0 + .05 * bs * Math.min(1, P.topple) - P.crouch * bs, u.z), q, s.setScalar(bs));
        b.mBody.setMatrixAt(i, m); b.mHead.setMatrixAt(i, m); b.mShield.setMatrixAt(i, m); continue;
      } else {
        e.set(P.lean, yaw, P.roll, 'YXZ'); q.setFromEuler(e);
        m.compose(p.set(u.x, y0 - P.crouch * bs, u.z), q, s.setScalar(bs));
        b.mBody.setMatrixAt(i, m); b.mHead.setMatrixAt(i, m);
        b.mShield.setMatrixAt(i, sm.copy(m).multiply(tr.makeTranslation(0, P.lift, P.fwd)));
        if (P.clip !== 'slash') continue;
      }
      const hy = y0 + .1 * bs, dirOf = (yw, r) => [Math.sin(yw) * Math.cos(r), Math.sin(r), Math.cos(yw) * Math.cos(r)];
      if (nb < 260 && !rigOn) { e.set(-P.raise, P.bladeYaw, 0, 'YXZ'); q.setFromEuler(e); m.compose(p.set(u.x, hy, u.z), q, s.set(bs, bs, P.reach)); this.blades.setMatrixAt(nb++, m); }
      for (let k = 0; k + 1 < P.trail.length && nv + 6 <= maxV; k++) {
        const A = P.trail[k], B = P.trail[k + 1], da = dirOf(A.yaw, A.raise), db = dirOf(B.yaw, B.raise), r0 = .4 * P.reach, r1 = P.reach;
        const a0 = [u.x + da[0] * r0, hy + da[1] * r0, u.z + da[2] * r0], a1 = [u.x + da[0] * r1, hy + da[1] * r1, u.z + da[2] * r1];
        const b0 = [u.x + db[0] * r0, hy + db[1] * r0, u.z + db[2] * r0], b1 = [u.x + db[0] * r1, hy + db[1] * r1, u.z + db[2] * r1];
        put(...a0, A.fade * .25); put(...a1, A.fade * .8); put(...b1, B.fade * .8); put(...a0, A.fade * .25); put(...b1, B.fade * .8); put(...b0, B.fade * .25);
        this.stats.trailQuads++;
      }
    }
    for (const mesh of [b.mBody, b.mHead, b.mShield]) mesh.instanceMatrix.needsUpdate = true;
    this.blades.count = nb; this.blades.instanceMatrix.needsUpdate = true;
    geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true; geo.setDrawRange(0, nv); if (nv) geo.computeBoundingSphere();
  }
  #rigClear() { for (const mm of Object.values(this.rigMeshes)) { mm.count = 0; mm.instanceMatrix.needsUpdate = true; } }
  /**
   * 第 62 批 animRig：每个单位的底矩阵 ×（骨架局部矩阵）。底矩阵：
   *   倒地片段 = 站姿 → 尸体姿 slerp（同第 59 批）；尸体 / 溺水 / 被打飞 / 爬梯 / 僵直 = battle 已写的身体矩阵（躺倒、下沉、翻滚、贴梯、晃动）；
   *   其余 = 站立底座（挥砍时朝出手方向，躯干再随刃扭转 P.twist）。
   */
  #rig(poses, dt) {
    const b = this.b, idx = this.#instanceIndex(), n = b.mBody.count, R = this.rigMeshes, vo = b.view.visualOffset ? (x, z) => b.view.visualOffset(x, z) : () => 0;
    const units = []; for (const u of b.units) if (idx.has(u)) units.push(u);
    const out = this.lastRig = this.rig.step(units, dt, { poses, t: b.t ?? 0 });
    const parts = Object.values(R);
    for (const mm of parts) { mm.count = n; mm.instanceMatrix.array.fill(0, 0, n * 16); }
    const base = new THREE.Matrix4(), loc = new THREE.Matrix4(), w = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
    const put = (mesh, i, arr) => { if (arr) mesh.setMatrixAt(i, w.multiplyMatrices(base, loc.fromArray(arr))); };
    const clips = {}; let rigged = 0;
    for (const [u, r] of out) {
      const i = idx.get(u); if (i === undefined || i >= n) continue;
      const P = r.pose, bs = u.bodyScale ?? 1; let extraTwist = 0;
      if (P?.clip === 'death' && !u.drown) {
        e.set(0, u.face ?? 0, 0, 'YXZ'); q.setFromEuler(e); this._qCorpse ??= new THREE.Quaternion();
        this._qCorpse.setFromEuler(e.set(Math.PI / 2, u.corpseRot ?? 0, 0, 'XYZ')); q.slerp(this._qCorpse, P.topple);
        base.compose(p.set(u.x, u.y + vo(u.x, u.z) + .05 * bs * Math.min(1, P.topple), u.z), q, s.setScalar(bs));
      } else if (u.dead || u.drown || u.fall || u.climb || P?.clip === 'stun') b.mBody.getMatrixAt(i, base);
      else {
        const slash = P?.clip === 'slash'; extraTwist = slash ? P.twist : 0;
        e.set(0, slash ? P.dir : u.face ?? 0, 0, 'YXZ'); q.setFromEuler(e);
        base.compose(p.set(u.x, u.y + vo(u.x, u.z), u.z), q, s.setScalar(bs));
      }
      const lag = b.headLag && u.stunRemaining > 0 ? Math.sin((b.t ?? 0) * 28 - 0.9) * 0.10 : 0;
      const M = rigMatrices(r.ch, { extraTwist, weapon: r.weapon, headYaw: u.headYaw || 0, headRoll: (u.headRoll || 0) + lag });
      put(b.mBody, i, M.torso); put(b.mHead, i, M.head); put(b.mShield, i, r.weapon === 'bow' ? M.torso : M.shield);
      put(R.armL, i, M.armL); put(R.armR, i, M.armR); put(R.footL, i, M.footL); put(R.footR, i, M.footR);
      if (r.weapon === 'bow') put(R.bow, i, M.hand);
      else if (M.hand) put(R.weapon, i, r.weapon === 'axe' ? [...mat4Scale(M.hand, 1.6, 1.25)] : M.hand);
      if (b.mBody.instanceColor) { b.mBody.getColorAt(i, col); R.armL.setColorAt(i, col); R.armR.setColorAt(i, col); }
      rigged++; clips[r.clip] = (clips[r.clip] ?? 0) + 1;
    }
    for (const mm of [...parts, b.mBody, b.mHead, b.mShield]) { mm.instanceMatrix.needsUpdate = true; if (mm.instanceColor) mm.instanceColor.needsUpdate = true; }
    this.stats.rigged = rigged; this.stats.rigClips = clips;
  }
  #drawStandards() {
    const b = this.b, cam = b.view.camera, defenders = [];
    for (const sq of b.squads) {
      let g = this.standards.get(sq); if (!g) { g = buildStandardMesh(sq.id); this.standards.set(sq, g); this.group.add(g); }
      g.visible = sq.alive; if (sq.flag) sq.flag.visible = false; if (sq.flag?.userData?.cloth) sq.flag.userData.cloth.visible = false;
      if (!sq.alive) continue;
      const a = sq.members.filter((u) => !u.dead); if (!a.length) continue;
      const x = a.reduce((s, u) => s + u.x, 0) / a.length, z = a.reduce((s, u) => s + u.z, 0) / a.length, y = a.reduce((s, u) => s + u.y, 0) / a.length;
      g.position.set(x, y, z); g.updateMatrixWorld();
      const face = Math.atan2(a.reduce((s, u) => s + Math.sin(u.face ?? 0), 0), a.reduce((s, u) => s + Math.cos(u.face ?? 0), 0));
      g.userData.billboard = orientStandard(g, cam, { baseYaw: face, t: b.t });
      for (const u of a) if (!u.onBoat && !u.fall && !b.spriteBatch.enabled) defenders.push(u);
    }
    this.shieldFaces.update(defenders, (u) => this.bodyMatrix(u));
  }

  /* ---------------------------------------------------------------- uikit */
  #ensurePanel() {
    if (this.panel || typeof document === 'undefined' || !document.body?.appendChild) return this.panel;
    const el = document.createElement('div'); el.className = 'g3-commands';
    el.style.cssText = 'position:fixed;left:112px;top:50%;transform:translateY(-50%);z-index:6;pointer-events:auto;display:none;font:600 14px/1 system-ui,-apple-system,"PingFang SC",sans-serif';
    const L = layoutList(COMMANDS.map((c) => c.key), { size: 46, gap: 10, seed: 23, maxRot: 2.2, maxDx: 3, maxDy: 2 });
    L.items.forEach((it, i) => {
      const c = COMMANDS[i], col = colorFor(i, COMMANDS.length), btn = document.createElement('button');
      if (btn.dataset) btn.dataset.command = c.key; btn.title = c.label;
      btn.style.cssText = `position:absolute;left:${it.x}px;top:${it.y - L.items[0].y}px;width:${it.w + 82}px;height:${it.h}px;transform:translate(${it.dx}px,${it.dy}px) rotate(${it.rot}deg);background:${col.fill};border:3px solid ${col.edge};border-radius:10px;box-shadow:3px 3px 0 ${col.edge};color:#fff;display:flex;align-items:center;gap:8px;padding:0 10px;cursor:pointer`;
      btn.innerHTML = `<svg width="22" height="22" viewBox="0 0 24 24" style="transform:rotate(${it.iconRot}deg)"><path d="${GLYPHS[c.glyph]}" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>${c.label}</span>`;
      btn.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); ev.preventDefault(); this.command(c.key); });
      el.appendChild(btn);
    });
    el.style.height = (L.items.at(-1).y - L.items[0].y + 46) + 'px'; if (el.dataset) { el.dataset.overlaps = L.overlaps; el.dataset.maxRot = L.maxRotDeg.toFixed(2); }
    document.body.appendChild(el); this.panel = el; this.layout = L; return el;
  }
  #commands() {
    const b = this.b, el = this.#ensurePanel(); if (el) el.style.display = b.selected ? 'block' : 'none';
    // 地面标记：每队最多一个（单一 Move 目标），到了就收起
    let shown = 0;
    for (const sq of b.squads) {
      const mk = this.markers.get(sq); if (!mk) continue;
      const a = sq.members.filter((u) => !u.dead), arrived = a.length && a.every((u) => Math.hypot(u.x - mk.position.x, u.z - mk.position.z) < .55);
      if (!sq.alive || arrived && (mk.userData.age += b._dt ?? 0) > 1.2) mk.visible = false;
      if (mk.visible) { shown++; mk.rotation.y += (b._dt ?? 0) * .6; mk.children[1].position.y = .18 + Math.sin(b.t * 4) * .02; }
    }
    this.stats.markers = shown;
  }
  /** 下令（battle onPointer 下达 Move 之后调用，或指令条按钮）。单一目标：同队旧标记直接挪走，不叠第二个。 */
  onMove(sq, picked) {
    if (!this.on.commands || !sq || !picked) return;
    let mk = this.markers.get(sq);
    if (!mk) {
      mk = new THREE.Group();
      // 指令条同一套色相（hueFor），方形倾斜环 = 俏皮的地面标记
      const ring = new THREE.Mesh(new THREE.RingGeometry(.16, .22, 4, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(hueFor(sq.id % 3, 3) / 360, .55, .5), depthTest: false, transparent: true, opacity: .9 }));
      const pin = new THREE.Mesh(new THREE.ConeGeometry(.05, .14, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false }));
      ring.renderOrder = pin.renderOrder = 31; mk.add(ring, pin); this.group.add(mk); this.markers.set(sq, mk);
    }
    mk.position.set(picked.cell.cx, picked.floor * this.b.L + .03, picked.cell.cz); mk.rotation.set(0, .785 + (sq.id * .21), 0);
    mk.visible = true; mk.userData = { goal: picked.cell.id, floor: picked.floor, age: 0 };
    this.stats.commands++;
  }
  /** 指令条：move = 进入「点地面」状态（已选中即可）；hold = 原地坚守；retreat = 回最近的小屋门口。 */
  command(key) {
    const b = this.b, sq = b.selected; if (!sq) return false;
    const lead = sq.members.find((u) => !u.dead && !u.onBoat); if (!lead) return false;
    if (key === 'move') { b.hudMessage?.('点地面选目标'); return true; }
    let cell = null, floor = null;
    if (key === 'hold') { const n = b.navigation.unitNode(lead); if (n) { cell = n.cell; floor = n.floor; } }
    if (key === 'retreat') {
      let best = null; for (const h of b.houses) { if (h.lost || !h.door) continue; const p = b.navigation.plan(lead, h.door, b.world.top(h.door)); if (p && (!best || p.distance < best.d)) best = { d: p.distance, cell: h.door }; }
      if (best) { cell = best.cell; floor = b.world.top(best.cell); }
    }
    if (!cell) return false;
    sq.goal = cell; sq.goalFloor = floor; this.onMove(sq, { cell, floor });
    b.selected = null; b.scale = 1; this.stats.commands++;
    return true;
  }
}
