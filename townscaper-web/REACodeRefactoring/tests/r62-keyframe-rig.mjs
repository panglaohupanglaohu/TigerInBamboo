// 第 62 批 · combatfx 动作美术自创版（core/anim-clips.js + core/keyframe-rig.js）的逻辑验收。
import assert from 'node:assert/strict';
import { ANIM_CLIPS, CHANNELS, DEAD_POSE, FULL_BODY, sampleAnim, footCycle, KeyframeRigDriver, rigMatrices, mat, RIG, weaponOf } from '../src/core/keyframe-rig.js';
import { CombatPoseDriver } from '../src/core/combat-poses.js';
import { beginSweep } from '../src/core/melee-sweep.js';

const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;

// 1) 片段数据：全部通道合法、循环片段首尾相等、挥砍 contact 落在 k=.5、倒地末键 = 尸体姿
const names = Object.keys(ANIM_CLIPS);
assert.ok(names.length >= 14, 'clips ' + names.length);
for (const n of names) {
  const a = sampleAnim(n, 0), b = sampleAnim(n, ANIM_CLIPS[n].loop ? .999999 : 1);
  for (const c of CHANNELS) assert.ok(Number.isFinite(a[c]) && Number.isFinite(b[c]), n + c);
  if (ANIM_CLIPS[n].loop) for (const c of CHANNELS) assert.ok(near(a[c], b[c], 1e-4), `loop seam ${n}.${c} ${a[c]} ${b[c]}`);
}
const contact = sampleAnim('slash', .5);
assert.equal(contact.key, 'contact'); assert.ok(near(contact.rSwing, 1.35) && near(contact.lean, .22));
const end = sampleAnim('death', 1);
for (const c of CHANNELS) assert.ok(near(end[c], DEAD_POSE[c]), 'death end = DEAD_POSE ' + c);
// 键间无跳变：1/2000 步长的相邻采样差有界（back 过冲也连续）
for (const n of names) for (let i = 1; i <= 2000; i++) {
  const a = sampleAnim(n, (i - 1) / 2000), b = sampleAnim(n, i / 2000);
  for (const c of CHANNELS) assert.ok(Math.abs(a[c] - b[c]) < .02, `jump ${n}.${c} @${i}`);
}
assert.throws(() => sampleAnim('nope', 0), RangeError);
assert.throws(() => sampleAnim('idle', NaN), RangeError);

// 2) 步态：支撑段对地零打滑；摆动段抬脚；两脚相差半周期
for (const phi of [0, .1, .3, .49]) { const f = footCycle(phi, .05, .02); assert.ok(f.stance && f.y === 0); }
assert.ok(footCycle(.75, .05, .02).y > .019);
const drv = new KeyframeRigDriver(), u = { uid: 3, x: 0, z: 0, face: 0, hp: 5 };
let slip = 0, lifts = 0, prev = null;
for (let f = 0; f < 240; f++) {
  u.z += .9 / 60;   // 直线走 0.9/s（守军步速）
  const r = drv.step([u], 1 / 60).get(u);
  if (f > 90 && prev) {
    // 右脚世界 z = 身体 z + 局部 z（朝 +z）；两帧都在支撑段时应不动
    const zNow = u.z + RIG.footRestZ + r.ch.rFz, zPrev = prev.z;
    if (r.ch.rFy === 0 && prev.y === 0) slip = Math.max(slip, Math.abs(zNow - zPrev));
    if (r.ch.rFy > .01) lifts++;
  }
  prev = { z: u.z + RIG.footRestZ + r.ch.rFz, y: r.ch.rFy };
}
assert.ok(slip < 2e-3, 'stance slip ' + slip);
assert.ok(drv.stats.maxSlip < 1e-9, 'driver slip ' + drv.stats.maxSlip);
assert.ok(lifts > 10, 'feet lift ' + lifts);
assert.equal(drv.stats.clips.run > 0 || drv.stats.clips.walk > 0, true);

// 3) 正向运动学：静止姿态盾 = 躯干；举臂 π 手在肩上方；左手 +x
const rest = { ...Object.fromEntries(CHANNELS.map((c) => [c, 0])), lSwing: RIG.restSwing, lSpread: RIG.restSpread };
const M = rigMatrices(rest);
M.shield.forEach((v, i) => assert.ok(near(v, mat.id()[i], 1e-12), 'rest shield = torso'));
const up = rigMatrices({ ...rest, rSwing: Math.PI, rSpread: 0 });
const hand = mat.apply(up.armR, [0, -RIG.armLength, 0]);
assert.ok(hand[1] > RIG.shoulderR[1] + .05 && hand[0] < 0, 'arm up ' + hand);
const fwd = rigMatrices({ ...rest, rSwing: Math.PI / 2 });
assert.ok(mat.apply(fwd.armR, [0, -RIG.armLength, 0])[2] > .05, 'swing forward = +z');
const block = rigMatrices(sampleAnim('block', .5));
assert.ok(mat.apply(block.shield, [0, .07, .05])[1] > .085, 'shield raised while blocking');
assert.equal(weaponOf({ squad: { archer: true } }), 'bow'); assert.equal(weaponOf({ squad: { pike: true } }), 'none'); assert.equal(weaponOf({ kind: 'big' }), 'axe');

// 4) 与判定时钟同步：挥砍片段 k = 扫掠进度；受击 / 举盾 / 倒地 / 尸体；换片段 crossfade 不跳
const poses = new CombatPoseDriver(), rig = new KeyframeRigDriver();
const a = { uid: 1, x: 0, z: 0, face: 0, hp: 10 }, foe = { uid: 2, x: 0, z: .2, face: Math.PI, hp: 10 };
const seq = [];
let t = 0;
const tick = (fn) => { fn?.(); const P = poses.step([a, foe], 1 / 60); const R = rig.step([a, foe], 1 / 60, { poses: P, t }); t += 1 / 60; seq.push(R.get(a)); return R; };
for (let i = 0; i < 10; i++) tick();
a.sweep = beginSweep(a, 0, { reach: .3, arc: Math.PI * .8, duration: .24, side: 1 });
let sawContact = false;
for (let i = 0; i < 16; i++) {
  const R = tick(() => { a.sweep.age = Math.min(a.sweep.duration, a.sweep.age + 1 / 60); a.sweep.angle = a.sweep.a0 + (a.sweep.a1 - a.sweep.a0) * (a.sweep.age / a.sweep.duration); });
  const r = R.get(a); assert.equal(r.clip, 'slash');
  if (Math.abs(r.k - .5) < .04) sawContact = true;
}
assert.ok(sawContact);
a.sweep = null;
for (let i = 0; i < 10; i++) tick();
tick(() => { a.hp -= 1; });
assert.equal(seq.at(-1).clip, 'hit');
for (let i = 0; i < 30; i++) tick();
tick(() => { a.dead = true; a.corpseRot = 1; });
assert.equal(seq.at(-1).clip, 'death');
for (let i = 0; i < 40; i++) tick();
assert.equal(seq.at(-1).clip, 'dead');
for (const c of CHANNELS) assert.ok(near(seq.at(-1).ch[c], DEAD_POSE[c], 1e-9), 'corpse limbs = DEAD_POSE ' + c);
// crossfade：换片段那一帧与上一帧的差不超过该片段自身最快一帧的变化（不跳到目标姿态）
for (let i = 1; i < seq.length; i++) for (const c of ['lean', 'lSwing', 'rSwing', 'nod']) assert.ok(Math.abs(seq[i].ch[c] - seq[i - 1].ch[c]) < .9, `frame ${i} ${c}`);
assert.ok(rig.stats.fades >= 4, 'fades ' + rig.stats.fades);

// 5) 弓手：放箭事件 → shoot；冷却快到 → aim（拉弦量随冷却单调）
const archer = { uid: 7, x: 0, z: 0, face: 0, hp: 5, squad: { archer: true }, cd: 0 }, rb = new KeyframeRigDriver();
archer.shotAt = 1; let r = rb.step([archer], 1 / 60, { t: 1 }).get(archer);
r = rb.step([archer], 1 / 60, { t: 1.02 }).get(archer); assert.equal(r.clip, 'shoot'); assert.equal(r.weapon, 'bow');
for (let i = 0; i < 30; i++) r = rb.step([archer], 1 / 60, { t: 1.1 + i / 60 }).get(archer);
let lastDraw = -1;
for (const cd of [.5, .3, .1, .02]) { archer.cd = cd; r = rb.step([archer], 1 / 60, { t: 2 }).get(archer); assert.equal(r.clip, 'aim'); }
for (const cd of [.5, .3, .1, .02]) { archer.cd = cd; const s = sampleAnim('aim', 1 - cd / .6); assert.ok(s.draw >= lastDraw); lastDraw = s.draw; }
// 全身片段名单
for (const n of ['death', 'stun', 'fall', 'drown', 'climb']) assert.ok(FULL_BODY.has(n));


// 6) 真实 Battle：骨架缺省开、纯显示（同种子开/关逐位一致）、矩阵有限、多种片段上场、部件与身体同计数
const { makeIsland, Battle, THREE } = await import('./fixtures/g5-battle.mjs');
const rnd0 = Math.random;
function seedR(s) { Math.random = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }
const battleRun = (kind, on) => {
  seedR(7919); const { world, view } = makeIsland(kind, 7); if (!on) view.animRig = false;
  const b = new Battle(view); b.start(world); b.nextWave = 0;
  assert.equal(b.animRig, on);
  const seen = new Set(); let maxRig = 0; const M = new THREE.Matrix4();
  for (let f = 0; f < 900; f++) {
    b.update(1 / 30);
    if (!on) { assert.equal(b.g3.stats.rigged || 0, 0); continue; }
    for (const r of b.g3.lastRig.values()) seen.add(r.clip);
    maxRig = Math.max(maxRig, b.g3.stats.rigged);
    if (f % 60 === 0) for (const mm of [b.mBody, b.mHead, ...b.rigParts]) { assert.equal(mm.count, b.mBody.count); for (let i = 0; i < mm.count; i++) { mm.getMatrixAt(i, M); assert.ok(M.elements.every(Number.isFinite), 'finite'); } }
  }
  const sig = b.units.map((u) => `${u.x.toFixed(9)},${u.z.toFixed(9)},${u.hp},${u.dead ? 1 : 0}`).join('|');
  b.stop(); return { sig, seen: [...seen].sort(), maxRig };
};
const battle = {};
for (const kind of ['quad', 'mixed']) {
  battleRun(kind, false);   // 夹具进程内首局有惰性缓存分叉（旧问题，off/off 也不同），先预热
  const on = battleRun(kind, true), off = battleRun(kind, false);
  assert.equal(on.sig, off.sig, kind + ' 纯显示');
  assert.ok(on.maxRig > 0 && on.seen.length >= 3, kind + ' clips ' + on.seen);
  battle[kind] = { clips: on.seen, maxRig: on.maxRig };
}
Math.random = rnd0;

// 7) 外部头部通道（u.headRoll / headYaw）在骨架下仍生效：只转头、躯干不动
{ const ch0 = sampleAnim('idle', 0), a = rigMatrices(ch0), h = rigMatrices(ch0, { headRoll: .4, headYaw: .2 });
  assert.deepEqual(h.torso, a.torso); assert.ok(Math.abs(h.head[0] - a.head[0]) > .05 || Math.abs(h.head[1] - a.head[1]) > .05, 'headRoll 叠加'); }

console.log('PASS r62-keyframe-rig', JSON.stringify({ battle, clips: names.length, slip: +slip.toExponential(2), fades: rig.stats.fades, lifts }));
