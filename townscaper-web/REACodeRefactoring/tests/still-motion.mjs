// r65「先静后动」规则：笔记拆层 / 代码归层 / 能力定相 / 静前动后排序 / 动态能力的静态前置。
import assert from 'node:assert/strict';
import { splitNote, classifyText, classifyCode, capabilityPhase, orderStillFirst, stillPrereqs } from '../src/core/still-motion.js';

// 笔记：静、动各自带归类依据；没依据的不编造，进「未归类」并区分过程记录
const n = splitNote('岛形是一圈悬崖和台地，屋顶是红瓦；海浪沿岸线一层层推上来，云在山顶飘动。第 12 轮测试 r57-build.mjs 通过；很好看');
assert.equal(n.phase, 'both');
assert.ok(n.still.some((x) => /屋顶/.test(x.text) && x.by.includes('屋顶')), '屋顶 → 静 / building');
assert.ok(n.motion.some((x) => /云/.test(x.text) && x.by.includes('云')), '云飘 → 动 / sky');
assert.ok(n.unsorted.some((x) => x.kind === 'log' && /测试/.test(x.text)), '过程记录不归类');
assert.ok(n.unsorted.some((x) => x.kind === 'nobasis' && x.text === '很好看'), '无依据的不编造');
assert.ok(n.motion.some((x) => /海浪/.test(x.text) && !x.both) && !n.still.some((x) => /海浪/.test(x.text)), '命中数相等时主语（海浪）定相');
assert.equal(splitNote('').phase, null);
assert.equal(classifyText('灯塔立在悬崖上').phase, 'still');
assert.equal(classifyText('浪花').phase, 'motion');

// 代码：几何纯静、时间驱动纯动、两边都有足量信号 = 混合
const still = 'const g = new THREE.BufferGeometry(); g.setAttribute("position", a); g.setIndex(idx); for (const c of grid.cells) place(c); mat = new THREE.MeshStandardMaterial(); g.computeVertexNormals();';
const motion = 'function update(dt) { for (const p of particles) { p.velocity.y -= gravity * dt; } requestAnimationFrame(loop); mat.uniforms.uTime.value = performance.now(); }';
assert.equal(classifyCode(still).phase, 'still');
assert.equal(classifyCode(motion).phase, 'motion');
assert.equal(classifyCode(still + '\n' + motion).phase, 'mixed');
assert.equal(classifyCode('export const A = 1; // uTime dt velocity').phase, 'none', '注释不计信号');

// 能力：文字优先，主语在前的一边定相；没有文字依据再看代码；最后默认静
assert.equal(capabilityPhase({ name: '屋顶坡度' }).phase, 'still');
assert.equal(capabilityPhase({ name: '岸浪往返' }).phase, 'motion');
assert.equal(capabilityPhase({ name: '浪拍悬崖' }).by, 'text-first');
assert.equal(capabilityPhase({ name: '浪拍悬崖' }).phase, 'motion');
assert.equal(capabilityPhase({ name: 'xyz' }, classifyCode(motion)).phase, 'motion');
assert.equal(capabilityPhase({ name: 'xyz' }).by, 'default');

// 排序：稳定分区，静前动后
const list = [{ id: 'a', p: 'motion' }, { id: 'b', p: 'still' }, { id: 'c', p: 'motion' }, { id: 'd', p: 'still' }];
assert.deepEqual(orderStillFirst(list, (x) => x.p).map((x) => x.id), ['b', 'd', 'a', 'c']);

// 前置：同线静态能力；线内没有就退到前置线；都没有 = 孤儿（列出，不编造）
const caps = [
  { id: 'shore', line: 'water', phase: 'still' }, { id: 'waves', line: 'water', phase: 'motion' },
  { id: 'army', line: 'battle', phase: 'motion' }, { id: 'ghost', line: 'void', phase: 'motion' },
  { id: 'fort', line: 'walls', phase: 'still' }, { id: 'siege', line: 'siege', phase: 'motion' },
];
const branch = { walls: 'war', siege: 'war' };
const { prereqs, via, orphans } = stillPrereqs(caps, { battle: ['water'] }, (l) => branch[l]);
assert.deepEqual(prereqs.get('waves'), ['shore']); assert.equal(via.get('waves'), 'line');
assert.deepEqual(prereqs.get('army'), ['shore'], '线内无静 → 前置线的静'); assert.equal(via.get('army'), 'requires');
assert.deepEqual(prereqs.get('siege'), ['fort'], '前置线也没有 → 同分支的静'); assert.equal(via.get('siege'), 'branch');
assert.deepEqual(orphans, ['ghost']);
{
  const cs = [
    { id: 'relief.river', line: 't', phase: 'still', module: 'src/world/rivers.js', name: '河道' },
    { id: 'relief.cliff', line: 't', phase: 'still', module: 'src/terrain/cliff.js', name: '悬崖' },
    { id: 'mountain.massif', line: 't', phase: 'still', module: 'src/terrain/massif.js', name: '山体' },
    { id: 'world.flat', line: 't', phase: 'still', module: 'src/world/navgraph.js', name: '平地' },
    { id: 'relief.rivernav', line: 't', lines: ['t', 'nav'], phase: 'motion', module: 'src/world/navgraph.js', name: '沿河导航' },
  ];
  const r = stillPrereqs(cs, {}, null, { limit: 2 });
  assert.deepEqual(r.prereqs.get('relief.rivernav'), ['world.flat'], '先取同一份代码的静层');
  assert.equal(r.via.get('relief.rivernav'), 'module');
  cs[3].module = 'src/world/flat.js';
  const r2 = stillPrereqs(cs, {}, null, { limit: 2 });
  assert.deepEqual(r2.prereqs.get('relief.rivernav'), ['relief.river', 'world.flat'], '线内按对应度：同目录+同前缀+同名词 优先');
}
console.log('still-motion ok');
