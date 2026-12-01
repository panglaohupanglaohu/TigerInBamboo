// 第 58 批 nav 组：combatfx 旧缺口「原作动作美术（版权资产）不可得」的最佳仓库内近似（REACode src/combatfx.js；
// 1022573208590057472「basic meat and potato melee combat」、984813819280191488 stun、903647529203634176 矛）。
// 锁住：
// ① 挥砍关键帧与扫掠判定同一时钟：逐帧 slashPose.bladeYaw === stepSweep 的 sweep.angle；windup/contact/follow 在 k=0/.5/1，
//    contact 时刃正对出手方向、躯干扭转为 0；刃迹 = 最近 .35 归一化时长的刃角，单调、尾端 = 当前刃角、被墙卡住不越过 blockedAt；
// ② 突刺伸出量与 spear-thrust 的碰撞长度同比例；举盾 / 受击关键帧时序（raise .25、hold .7；recoil .2）；
// ③ 真实双网格 Battle：combatPoses 缺省关（无姿态、无刃迹）；开后（meleeFx 关 → 只画不判挥砍，meleeFx 开 → 用真扫掠）
//    姿态真写进身体实例矩阵、刃迹有面片，且纯显示：同种子同帧数单位位置 / 血量与关时逐位一致。
import assert from 'node:assert/strict';
import { beginSweep, stepSweep } from '../src/core/melee-sweep.js';
import { beginSpearThrust, stepSpearThrust } from '../src/core/spear-thrust.js';
import { POSE_CLIPS, sampleClip, slashPose, sweepAngleAt, thrustPose, smooth, CombatPoseDriver } from '../src/core/combat-poses.js';
const report = {};

// ①
for (const side of [1, -1]) {
  const u = { x: 0, z: 0, y: 0 }, dir = .7, sw = beginSweep(u, dir, { arc: Math.PI * .8, duration: .24, side });
  let maxErr = 0, frames = 0, prevTrail = null, keySeq = [];
  while (!sw.done) {
    stepSweep(sw, [], 1 / 60); frames++;
    const P = slashPose(sw), k = sw.age / sw.duration;
    maxErr = Math.max(maxErr, Math.abs(P.bladeYaw - sw.angle), Math.abs(sweepAngleAt(sw, k) - sw.angle));
    assert.ok(Math.abs(P.twist - POSE_CLIPS.slash.twistGain * (sw.angle - dir)) < 1e-12, '躯干扭转跟刃');
    assert.equal(P.trail.at(-1).yaw, sw.angle);
    for (let i = 1; i < P.trail.length; i++) assert.ok(side * (P.trail[i].yaw - P.trail[i - 1].yaw) >= -1e-12, '刃迹单调');
    assert.ok(Math.abs(P.trail[0].yaw - sweepAngleAt(sw, Math.max(0, k - POSE_CLIPS.slash.trailSpan))) < 1e-12, '刃迹尾端 = k − trailSpan');
    if (keySeq.at(-1) !== P.key) keySeq.push(P.key);
  }
  assert.ok(maxErr < 1e-12, `刃角与扫掠角逐帧一致 ${maxErr}`);
  assert.deepEqual(keySeq, ['windup', 'contact', 'follow'], `关键帧顺序 ${keySeq}`);
  assert.ok(Math.abs(sweepAngleAt(sw, .5) - dir) < 1e-12, 'contact：刃正对出手方向');
  assert.equal(sweepAngleAt(sw, 0), sw.a0); assert.equal(sweepAngleAt(sw, 1), sw.a1);
  const w = slashPose({ ...sw, age: 0, angle: sw.a0 });
  assert.ok(Math.sign(w.twist) === -side && w.raise > .8 && w.key === 'windup', 'windup：刃举高、躯干反拧');
  const c = slashPose({ ...sw, age: sw.duration / 2, angle: sweepAngleAt(sw, .5) });
  assert.ok(Math.abs(c.twist) < 1e-12 && Math.abs(c.raise) < 1e-12 && c.key === 'contact' && c.lean > .19, 'contact：刃水平、前倾最大');
  report['frames' + side] = frames;
}
// 被墙卡住：刃迹不越过 blockedAt
{
  const u = { x: 0, z: 0, y: 0 }, sw = beginSweep(u, 0, { side: 1 }); let n = 0;
  while (!sw.done) stepSweep(sw, [], 1 / 60, { clear: (a, b) => Math.atan2(b.x - a.x, b.z - a.z) < -.2 || ++n < 0 });
  assert.ok(sw.blockedAt != null);
  const P = slashPose({ ...sw, age: sw.duration });
  assert.ok(P.trail.every((t) => t.yaw <= sw.blockedAt + 1e-12), '刃迹停在墙上');
  report.blockedAt = +sw.blockedAt.toFixed(3);
}

// ②
{
  const sp = { x: 0, z: 0 }, th = beginSpearThrust(sp, { x: 1, z: 0 }), ext = [];
  while (!th.done) { stepSpearThrust(th, [], 1 / 60); const P = thrustPose(th); ext.push(P.extend); assert.ok(Math.abs(P.extend * th.length - th.length * th.age / th.duration) < 1e-12); }
  assert.equal(ext.at(-1), 1); assert.equal(thrustPose(th).key, 'extend');
  assert.ok(thrustPose(null, { remaining: .06, duration: .12 }).extend === .5);
  report.thrustFrames = ext.length;
}
assert.equal(sampleClip(POSE_CLIPS.hit, .2).key, 'recoil'); assert.equal(sampleClip(POSE_CLIPS.hit, .2).lean, -.38);
assert.ok(sampleClip(POSE_CLIPS.hit, .1).lean < 0 && sampleClip(POSE_CLIPS.hit, .1).lean > -.38);
assert.equal(sampleClip(POSE_CLIPS.block, .25).key, 'raise'); assert.equal(sampleClip(POSE_CLIPS.block, .5).lift, .05); assert.equal(sampleClip(POSE_CLIPS.block, 1).lift, 0);
assert.equal(smooth(.5), .5);
assert.throws(() => sampleClip(POSE_CLIPS.hit, NaN), RangeError);
{
  const d = new CombatPoseDriver(), u = { hp: 3, x: 0, z: 0, y: 0, face: 0 };
  assert.equal(d.step([u], 1 / 60).size, 0);
  u.hp = 2; let n = 0; while (d.step([u], 1 / 60).get(u)?.clip === 'hit') n++;
  assert.ok(Math.abs(n / 60 - POSE_CLIPS.hit.duration) < 2 / 60, `受击 ${n} 帧`);
  u.shieldReadyAt = 1; n = 0; while (d.step([u], 1 / 60).get(u)?.clip === 'block') n++;
  assert.ok(Math.abs(n / 60 - POSE_CLIPS.block.duration) < 2 / 60, `举盾 ${n} 帧`);
}

// 第 59 批：倒地 / 僵直关键帧
{
  const D = POSE_CLIPS.death; assert.equal(sampleClip(D, 0).topple, 0); assert.equal(sampleClip(D, 1).topple, 1, '倒地末端 = 尸体姿');
  const peak = Math.max(...Array.from({ length: 101 }, (_, i) => sampleClip(D, i / 100).topple)); assert.ok(peak > 1.03 && peak < 1.1, `回弹过冲 ${peak}`);
  const drv = new CombatPoseDriver(), u = { uid: 1, x: 0, z: 0, y: 0, hp: 3, face: 0, stunRemaining: 0 }, seen = [];
  drv.step([u], 1 / 30); u.stunRemaining = .5; u.hp = 3;
  for (let f = 0; f < 12; f++) { const P = drv.step([u], 1 / 30).get(u); seen.push(P?.clip); u.stunRemaining = Math.max(0, u.stunRemaining - 1 / 30); }
  assert.ok(seen.every((c) => c === 'stun'), `僵直姿态 ${seen}`);
  u.dead = true; u.hp = 0; u.corpseRot = 1; const toppled = [];
  for (let f = 0; f < 20; f++) { const P = drv.step([u], 1 / 30).get(u); toppled.push(P ? +P.topple.toFixed(3) : null); }
  assert.ok(toppled[0] === 0 && toppled.includes(1) && toppled.at(-1) === null && drv.stats.death === 1, `倒地只播一次 ${toppled}`);
  const boat = { uid: 2, x: 0, z: 0, y: 0, hp: 3, face: 0 }; drv.step([boat], 1 / 30); boat.dead = true; boat.onBoat = {};
  assert.equal(drv.step([boat], 1 / 30).size, 0, '船上尸体交给锚点路径'); report.deathFrames = toppled.filter((x) => x != null).length;
}

// ③ 真实双网格 Battle
const { makeIsland, Battle, THREE } = await import('./fixtures/g5-battle.mjs');
function seed(s) { Math.random = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }
const rnd0 = Math.random;
const run = (kind, poses, meleeFx) => {
  seed(7919); const { world, view } = makeIsland(kind, 7); if (poses) view.combatPoses = true; view.animRig = false;   // 第 62 批骨架另测（r62-keyframe-rig）
  const b = new Battle(view); b.start(world); b.nextWave = 0; if (meleeFx) b.g3.set('meleeFx', true);
  assert.equal(b.combatPoses, poses, '缺省关');
  const clips = { slash: 0, thrust: 0, block: 0, hit: 0, recover: 0, death: 0, stun: 0 }; let deathChecked = 0; let maxPosed = 0, trailQuads = 0, matrixChecked = 0, sweepChecked = 0;
  const M = new THREE.Matrix4(), P3 = new THREE.Vector3(), Q = new THREE.Quaternion(), S3 = new THREE.Vector3(), E = new THREE.Euler();
  for (let f = 0; f < 1500; f++) {
    b.update(1 / 30);
    if (!poses) { assert.equal(b.g3.stats.posed, 0); assert.equal(b.g3.trail.geometry.drawRange.count, 0); continue; }
    maxPosed = Math.max(maxPosed, b.g3.lastPoses.size); trailQuads += b.g3.stats.trailQuads;
    let i = 0; const idx = new Map(); for (const u of b.units) { if (i >= 260) break; if (u.dead && b.view.goreOff) continue; idx.set(u, i++); }
    for (const [u, P] of b.g3.lastPoses) {
      clips[P.clip]++;
      if (u.sweep && P.clip === 'slash') { assert.equal(P.bladeYaw, u.sweep.angle, '真扫掠：刃角 = 判定角'); sweepChecked++; }
      if (u.climb || !idx.has(u)) continue;
      b.mBody.getMatrixAt(idx.get(u), M); M.decompose(P3, Q, S3); E.setFromQuaternion(Q, 'YXZ');
      if (P.clip === 'death') {
        // 倒地：身体四元数 = slerp(站姿, 尸体姿, topple)；topple=1 时与 battle 的尸体朝向一致（交接无跳变）
        const qs = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, u.face ?? 0, 0, 'YXZ')), qc = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, u.corpseRot ?? 0, 0));
        assert.ok(Math.abs(Math.abs(Q.dot(qs.clone().slerp(qc, P.topple))) - 1) < 1e-6, '倒地姿 = 站姿→尸体姿 slerp');
        deathChecked++; continue;
      }
      assert.ok(Math.abs(E.x - P.lean) < 1e-4 && Math.abs(E.z - P.roll) < 1e-4, `身体实例矩阵带姿态 lean ${E.x} vs ${P.lean}`); matrixChecked++;
    }
  }
  const alive = b.units.map((u) => [u.uid, +u.x.toFixed(9), +u.z.toFixed(9), u.hp, !!u.dead]);
  return { alive, clips, maxPosed, trailQuads, matrixChecked, sweepChecked, deathChecked, stats: b.g3.poses.stats };
};
let sweepTotal = 0;
// 进程内首局有模块级惰性缓存（与本组无关）会让第一局与后续局分叉：先各热身一局再比较
for (const kind of ['quad', 'mixed']) {
  run(kind, false, false);
  const off = run(kind, false, false), on = run(kind, true, false);
  assert.deepEqual(on.alive, off.alive, `${kind}: 纯显示，不改战局`);
  assert.ok(on.clips.slash > 0 && on.clips.hit > 10 && on.trailQuads > 0 && on.matrixChecked > 50, `${kind}: ${JSON.stringify(on.clips)} trail ${on.trailQuads}`);
  assert.ok(on.stats.visualSlash > 0, 'meleeFx 关：只画不判挥砍');
  assert.ok(on.clips.death > 0 && on.deathChecked > 0 && on.stats.death > 0 && on.clips.stun > 0, `${kind}: 第 59 批倒地 / 僵直动作 ${JSON.stringify(on.clips)}`);
  const fx = run(kind, true, true), fxOff = run(kind, false, true);
  assert.deepEqual(fx.alive, fxOff.alive, `${kind}: meleeFx 下同样纯显示`);
  assert.ok(fx.stats.visualSlash === 0, 'meleeFx 开：不再补只画挥砍'); sweepTotal += fx.sweepChecked;
  report[kind] = { deathChecked: on.deathChecked, clips: on.clips, trailQuads: on.trailQuads, maxPosed: on.maxPosed, visualSlash: on.stats.visualSlash, fx: { clips: fx.clips, sweepChecked: fx.sweepChecked } };
}
assert.ok(sweepTotal > 0, `真扫掠姿态逐帧刃角 = 判定角 ${sweepTotal}`); report.sweepChecked = sweepTotal;
Math.random = rnd0;
console.log(JSON.stringify(report));
console.log('r58-combat-poses: ok');
