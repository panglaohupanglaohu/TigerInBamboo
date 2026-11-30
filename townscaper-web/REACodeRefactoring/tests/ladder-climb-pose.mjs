// r57 F 组：src/terraceladder.js 缺口——「攀爬动作」（781957658597269506）。
// climbPose 四拍三点接触步态，在真实导航图的可用跨层梯（climbChannels = ladderChannels ∩ 端点接触）上逐帧核对：
// ① 抓/踩着的肢体正好落在横档线段 / 下层台面 / 上层台沿上（误差 < 1e-9）；② 任一时刻至多一肢在动（≥3 点接触），
// 挪动顺序 右手→左脚→左手→右脚 循环；③ 每肢沿梯只升不降，脚从下层台面起步、全程每肢都挪过；
// ④ 髋→脚 ≤ 腿长、肩→手 ≤ 臂长（够得着）；挪动的那只离开梯面（lift），落点 rung 下标合法；
// ⑤ 坐标有限、World 只读；参数校验；⑥ 能力 world.ladder-climb + 工厂 ladderclimb 实跑 + 实验页。
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const THREE = await import('three');
const { World } = await import('../src/core/world.js');
const { buildQuadGrid, buildMixedGrid } = await import('../src/core/grid.js');
const { decorateCells } = await import('../src/core/spatial.js');
const { generateTerrain } = await import('../src/terrain/generate.js');
const { shapeTerrain } = await import('../src/terrain/shape.js');
const { ladderProfile } = await import('../src/core/ladder-profile.js');
const { climbPose, gripError, reachRatio, poseSegments, LIMBS, ladderFrame } = await import('../src/core/ladder-climb-pose.js');
const { CAPS, climbChannels } = await import('../src/capabilities/r57-partial.js');
const L = 0.5, summary = {};

function audit(profile, steps = 600) {
  let prev = null, maxErr = 0, maxReach = 0, moves = { rightHand: 0, leftFoot: 0, leftHand: 0, rightFoot: 0 };
  const order = [], F = ladderFrame(profile);
  for (let i = 0; i <= steps; i++) {
    const p = climbPose(profile, i / steps);
    assert.ok(p.moving.length <= 1, '至多一肢在动');
    assert.ok(p.planted >= 3, '三点接触');
    maxErr = Math.max(maxErr, gripError(profile, p)); maxReach = Math.max(maxReach, reachRatio(p));
    for (const [name, Lm] of Object.entries(p.limbs)) {
      assert.ok([Lm.pos.x, Lm.pos.y, Lm.pos.z].every(Number.isFinite));
      if (Lm.grip === 'rung') assert.ok(Lm.rung >= 0 && Lm.rung < profile.rungs.length);
      if (Lm.moving) { const off = (Lm.pos.x - profile.foot.x) * F.away.x + (Lm.pos.y - profile.foot.y) * F.away.y + (Lm.pos.z - profile.foot.z) * F.away.z; assert.ok(off >= -1e-9, '挪动的肢体不穿到梯子靠墙一侧'); }
      if (prev) assert.ok(Lm.along >= prev.limbs[name].along - 1e-9, `${name} 只升不降`);
      if (Lm.moving && !(prev?.limbs[name].moving)) { moves[name]++; order.push({ name, d: p.d, cycle: p.cycle }); }
    }
    if (i === 0) { assert.equal(p.limbs.leftFoot.grip, 'ground'); assert.equal(p.limbs.rightFoot.grip, 'ground'); }
    prev = p;
  }
  for (let j = 1; j < order.length; j++) assert.notEqual(order[j].name, order[j - 1].name, '同一肢不连挪两次');
  // 中段（四肢都不受梯脚/梯顶夹限）严格按 右手→左脚→左手→右脚 循环
  const mid = order.filter((e) => e.d >= e.cycle && e.d <= profile.length - 0.48 - e.cycle);
  for (let j = 1; j < mid.length; j++) assert.equal(mid[j].name, LIMBS[(LIMBS.indexOf(mid[j - 1].name) + 1) % 4], '四拍顺序');
  assert.ok(Object.values(moves).every((n) => n >= 1), '每肢都挪过');
  assert.ok(maxErr < 1e-9, '落点在横档/台面/台沿上 ' + maxErr);
  assert.ok(maxReach <= 1, '够得着 ' + maxReach);
  assert.ok(prev.onTop && prev.limbs.leftFoot.grip === 'lip' && prev.limbs.rightFoot.grip === 'lip', '爬完时两脚都踩上台沿');
  assert.ok(prev.limbs.leftHand.rung === profile.rungs.length - 1 && prev.limbs.rightHand.rung === profile.rungs.length - 1, '双手抓最上一根横档');
  return { moves: order.length, cyclic: mid.length, maxReach: +maxReach.toFixed(3) };
}

// 合成梯：单层、两层、斜放
for (const [name, foot, lip] of [['1层', { x: 0, y: 0, z: 0 }, { x: 0.2, y: 0.5, z: 0 }], ['2层', { x: 0, y: 0.5, z: 0 }, { x: 0.15, y: 1.5, z: 0.1 }], ['陡', { x: 1, y: 0, z: 1 }, { x: 1.02, y: 0.5, z: 1.03 }]]) {
  summary[name] = audit(ladderProfile(foot, lip, { side: { x: 0, y: 0, z: 1 } }));
}
// 真实岛：可用跨层梯（端点接触通过）
for (const [kind, grid] of [['quad', () => buildQuadGrid({ radius: 12, hexSize: 1 })], ['mixed', () => buildMixedGrid({ radius: 14, hexSize: 0.7 })]]) {
  const w = new World(decorateCells(grid())); generateTerrain(w, { seed: 7 });
  const shape = shapeTerrain(w), v0 = w.version, solid0 = w.solid.slice();
  const chans = climbChannels(w, { at: (p, k) => shape.at(p, k), L });
  assert.ok(chans.length >= 3, kind + ' 有可用梯 ' + chans.length);
  let moves = 0, thin = 0;
  for (const ch of chans) { moves += audit(ch.profile, 240).moves; if (ch.contact.thinPlatform) thin++; }
  assert.equal(w.version, v0); assert.deepEqual(w.solid, solid0, '只读');
  summary[kind] = { ladders: chans.length, moves, thin };
}
assert.throws(() => climbPose(ladderProfile({ x: 0, y: 0, z: 0 }, { x: 0.2, y: 0.5, z: 0 }), 1.2), RangeError);
assert.throws(() => climbPose(ladderProfile({ x: 0, y: 0, z: 0 }, { x: 0.2, y: 0.5, z: 0 }), 0.5, { stride: 0 }), RangeError);
assert.equal(poseSegments(climbPose(ladderProfile({ x: 0, y: 0, z: 0 }, { x: 0.2, y: 0.5, z: 0 }), 0.3)).length, 6);

// ⑥ 能力 + 工厂 + 页面
const cap = CAPS.find((c) => c.meta.id === 'world.ladder-climb');
assert.ok(cap && cap.meta.layer3d === 'ladderclimb');
const { FACTORIES } = await import('../src/capabilities/r57-partial-layers.js');
const world = new World(decorateCells(buildQuadGrid({ radius: 12, hexSize: 1 }))); generateTerrain(world, { seed: 7 });
assert.ok(cap.match(world).length > 0);
const scene = new THREE.Scene(), layer = FACTORIES.ladderclimb({ scene, world, levelHeight: L });
layer.refresh(world);
assert.ok(layer.count > 0, '工厂放出攀爬者');
const before = layer.climbers[0].pose.d; layer.update(0.5); assert.ok(layer.climbers[0].pose.d !== before, 'update 推进动作');
const segs = []; scene.traverse((o) => { if (o.isLineSegments) segs.push(o); });
assert.equal(segs.length, layer.count + 1, '每个攀爬者一组火柴人线段 + 一组木梯');
layer.dispose(); let left = 0; scene.traverse((o) => { if (o.isLineSegments) left++; }); assert.equal(left, 0);
// 游戏副本（没有 World 方法）→ 安全地画 0 个
const l2 = FACTORIES.ladderclimb({ scene, world, levelHeight: L }); l2.refresh({ solid: world.solid, grid: world.grid }); assert.equal(l2.count, 0); l2.dispose();
const html = readFileSync(join(root, 'ladder-climb.html'), 'utf8');
assert.ok(html.includes('pipeline.html') && html.includes('climbPose') && html.includes('climbChannels'));
console.log('ladder-climb-pose ok', summary);
