// 血迹密度场（blood-field.js）纯算法测试。来源：912691357440978945（乘性血迹，两档实测色 #805070 / #3b1248，血不淡出）。
import assert from 'node:assert/strict';
import { BLOOD, GROUND, TARGET_MID, TARGET_CORE, BloodField, scatterFight, worldBloodField, densityAt, bloodEvolution } from '../src/badnorth/blood-field.js';
import { buildQuadGrid } from '../src/core/grid.js';
import { decorateCells } from '../src/core/spatial.js';
import { World } from '../src/core/world.js';
import { generateTerrain } from '../src/terrain/generate.js';

// 两档颜色还原：地面色 × factor(mid) / factor(1) 对上片子像素
const f = new BloodField(200, 150);
const au = f.audit();
assert.deepEqual(au.ground, [...GROUND]);
assert.equal(au.errCore, 0, `核心色 ${au.core} vs ${TARGET_CORE}`);
assert.ok(au.errMid <= 5, `中档色 ${au.mid} vs ${TARGET_MID} 误差 ${au.errMid}`);
assert.deepEqual(f.factor(0), [1, 1, 1], '零密度不改色');

// 叠加：密度只增不减、封顶 1；同种子确定性
const g = new BloodField(64, 64, { seed: 7 });
for (let i = 0; i < 30; i++) g.splat(32, 32, 10, 1);
assert.equal(g.at(32, 32), 1);
assert.ok(Math.max(...g.d) <= 1);
const s1 = scatterFight(new BloodField(120, 90, { seed: 42 }), 50);
const s2 = scatterFight(new BloodField(120, 90, { seed: 42 }), 50);
assert.deepEqual(Array.from(s1.d), Array.from(s2.d));
const cov1 = s1.coverage();
scatterFight(s1, 50);
assert.ok(s1.coverage() >= cov1, '血从不淡出：覆盖率单调');
// 记录上限：只淘汰记录，不淡化密度
const h = new BloodField(80, 80, { maxStamps: 5 });
for (let i = 0; i < 12; i++) h.splat(10 + i * 5, 40, 4, 1);
assert.equal(h.stamps.length, 5);
assert.ok(h.at(10, 40) > 0.5, '最早那滩的密度还在');

// applyTo：乘性，暗处更暗、绝不变亮
const img = { data: new Uint8ClampedArray(64 * 64 * 4).fill(200) };
const before = Array.from(img.data);
g.applyTo(img);
let darker = 0; for (let i = 0; i < img.data.length; i++) { assert.ok(img.data[i] <= before[i]); if (img.data[i] < before[i]) darker++; }
assert.ok(darker > 0);
// 双线性 sample：格点上与 at 一致，越界为 0
assert.equal(g.sample(32 / 63, 32 / 63), g.at(32, 32));
assert.equal(g.at(-1, 5), 0);

// 接共享 World：只染裸地，建筑顶为 0；岛外为 0；densityAt 与格密度同源
const world = new World(decorateCells(buildQuadGrid({ radius: 20, hexSize: 1 })));
generateTerrain(world, { seed: 3 });
const r = worldBloodField(world, { fights: 4, perFight: 60 });
assert.ok(r.field && r.fights.length === 4);
let stained = 0;
for (const c of world.grid.cells) {
  const d = r.cellDensity[c.id];
  if (world.top(c) === 0) assert.equal(d, 0, '海面不染');
  if (d > 0.05) stained++;
}
assert.ok(stained > 0, '有格子被染');
const c0 = world.grid.cells.find((c) => r.cellDensity[c.id] > 0.05);
assert.ok(Math.abs(densityAt(r, c0.cx, c0.cz) - r.cellDensity[c0.id]) < 1e-6);
const again = worldBloodField(world, { fights: 4, perFight: 60 });
assert.deepEqual(Array.from(again.cellDensity), Array.from(r.cellDensity), '同种子确定');
// 在被染的格子上盖一层楼（非岩体）→ 楼顶不染，场本身不变
world.setSolid(c0, world.top(c0) + 1, true);
const built = worldBloodField(world, { fights: 4, perFight: 60 });
assert.equal(built.cellDensity[c0.id], 0, '建筑顶不染');
assert.deepEqual(Array.from(built.field.d), Array.from(r.field.d));
assert.equal(worldBloodField(new World(decorateCells(buildQuadGrid({ radius: 4, hexSize: 1 })))).field, null, '空岛不建场');
assert.equal(BLOOD.maxStamps, 240);

// 第 58 批：时间演化（补前显示层静态 = 一落地就是终态）。
// ① 单滩：面积 ≈ kr²（984813819280191488 2.4s 渗开到 1.42 倍）、中心密度 = ks（0.335s 上色），2.4s 后到终态
{
  const one = new BloodField(160, 160, { seed: 5, satellites: 0 }); one.spawn(80, 80, 30, 1, 0);
  const fin = new BloodField(160, 160, { seed: 5, satellites: 0 }); fin.splat(80, 80, 30, 1);
  const A = fin.coverage(0.012);
  let prevArea = -1;
  for (const t of [0.1, 0.335, 0.6, 1.2, 2.4]) {
    one.advance(t - one.time);
    const ev = bloodEvolution(t), area = one.coverage(0.012) / A;
    assert.ok(Math.abs(area - ev.kr ** 2) < 0.03, `t=${t} 面积比 ${area.toFixed(3)} vs kr² ${(ev.kr ** 2).toFixed(3)}`);
    assert.ok(Math.abs(one.at(80, 80) - ev.ks) < 1e-6, `t=${t} 中心密度 = ks`);
    assert.ok(area > prevArea, '面积随时间单调涨（往外渗开）'); prevArea = area;
  }
  assert.ok(Math.abs(bloodEvolution(0.6).kr ** 2 - 0.695) < 0.01 && bloodEvolution(0.1).ks < 0.6, '0.6s 面积≈终态 70%，0.1s 墨色未满');
  assert.deepEqual(Array.from(one.d), Array.from(fin.d), '渗开结束 = splat 终态');
}
// ② 一场仗：90 滩按 23.3s 排时间落下；覆盖率单调不减、全程不淡出（原版量过），放够久与全 splat 逐像素相同
{
  const a = scatterFight(new BloodField(200, 200, { seed: 42 }), 90, { cx: 0.58, cy: 0.66 });
  const b = scatterFight(new BloodField(200, 200, { seed: 42 }), 90, { cx: 0.58, cy: 0.66, at: (i) => i / 90 * 23.3 });
  assert.equal(b.coverage(), 0, '开战时地面干净');
  const covs = [];
  for (const t of [0.5, 2, 4, 8, 12, 16, 20, 23.3, 28]) { b.advance(t - b.time); covs.push(b.coverage()); }
  for (let i = 1; i < covs.length; i++) assert.ok(covs[i] >= covs[i - 1], `覆盖率单调：${covs.map((c) => (c * 100).toFixed(2)).join(' ')}`);
  assert.ok(covs[0] > 0 && covs[2] < a.coverage() * 0.5 && covs[4] < a.coverage(), '血是一摊摊随时间落下的，不是一开始就满');
  assert.deepEqual(Array.from(b.d), Array.from(a.d), '终态与原版 splat 逐像素相同');
  assert.equal(b.live.length, 0, '全部落定进底图');
}
// ③ 淡出：默认不淡（fadeAfter=Infinity）；显式给 fadeAfter/fadeSpan 时线性淡到 0
{
  assert.equal(BLOOD.fadeAfter, Infinity);
  const k = new BloodField(80, 80, { seed: 1, fadeAfter: 5, fadeSpan: 10 }); k.spawn(40, 40, 12, 1, 0);
  k.advance(4); const c4 = k.coverage(); k.advance(6); const c10 = k.at(40, 40); k.advance(6);
  assert.ok(c4 > 0 && Math.abs(c10 - 0.5) < 1e-6 && k.coverage() === 0, `淡出：t=10 中心 ${c10}，t=16 覆盖 ${k.coverage()}`);
}
// ④ World 接入的时间轴：cellDensity 仍是终态（与不排时间相同），field 从空开始
{
  const tl = worldBloodField(world, { fights: 4, perFight: 60, battleSeconds: 23.3 });
  const st = worldBloodField(world, { fights: 4, perFight: 60 });
  assert.deepEqual(Array.from(tl.cellDensity), Array.from(st.cellDensity));
  assert.equal(tl.field.coverage(), 0);
  tl.field.advance(40);
  assert.deepEqual(Array.from(tl.field.d), Array.from(st.field.d), '时间轴放完 = 静态场');
}
console.log(`✓ blood-field：两档色还原（mid 误差 ${au.errMid} / core ${au.errCore}）/ 叠加封顶 / 不淡出 / 乘性 / World 接入（染 ${stained} 格）/ 第 58 批时间演化（渗开 kr²、上色 ks、单调覆盖、终态逐像素一致）`);
