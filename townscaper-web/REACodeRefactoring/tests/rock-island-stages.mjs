// 1471817524148940807 岩岛「阶段流水线」逻辑验收（r281）：
// 片内 556 帧是同一套节拍循环 4 轮 —— 空场景 → 纯白线框（轮廓+内部三角网）→ 平灰实心
// → 灰实心 + 方格线 + 切角处青/黄「V」→ 顶灰绿/墙粉蓝 + 墙面竖缝 + 台地白块 → 环绕 → 换岛。
// 本测试核：① 阶段顺序常量；② stage 的 solid 与 rockIslandMesh 逐字节相同（新层不许改几何）；
// ③ 竖缝只在真有墙的折点上、条数与墙段同量级；④ 切角「V」两色各占一半、apex 落在格角；
// ⑤ 白色方块只落在「不比邻居低」的格上，且不落在水格；⑥ 台地层仍是 cliff 倍数。
import assert from 'node:assert/strict';
import { buildQuadGrid, buildSquareGrid } from '../src/core/grid.js';
import { World } from '../src/core/world.js';
import { rockIslandGenerate, rockIslandMesh, rockIslandStage, ROCK_ISLAND_STAGES, ROCK_ISLAND_PALETTE } from '../src/core/rock-island-c08.js';

assert.deepEqual([...ROCK_ISLAND_STAGES], ['blank', 'wire', 'shaded', 'cuts', 'solid'], '阶段顺序必须按片内节拍');

for (const [name, g] of [['quad', buildQuadGrid({ radius: 8, hexSize: 1, seed: 1337 })], ['square', buildSquareGrid({ radius: 12, cellSize: .8 })]]) {
  const w = new World(g);
  rockIslandGenerate(w, { seed: 4 });
  const L = .3;
  const base = rockIslandMesh(w, { cut: .5, L });
  const st = rockIslandStage(w, { cut: .5, L });

  // ② 几何零改动
  assert.equal(st.solid.position.length, base.position.length, `${name} 顶点数`);
  assert.equal(st.solid.color.length, base.color.length, `${name} 颜色数`);
  for (let i = 0; i < base.position.length; i++) assert.equal(st.solid.position[i], base.position[i], `${name} pos[${i}]`);
  for (let i = 0; i < base.color.length; i++) assert.equal(st.solid.color[i], base.color[i], `${name} col[${i}]`);
  assert.equal(st.cutCorners, base.cutCorners, `${name} 切角数`);
  assert.equal(st.walls, base.walls, `${name} 墙段数`);
  assert.equal(st.lines.length, base.lines.length, `${name} 顶面格线`);
  assert.equal(st.lines.length / 6, base.lines.length / 6);

  // ③ 竖缝：每条竖缝两端 x/z 相同、y 从层底到层顶；条数 <= 墙段落点数
  assert.ok(st.seams.length > 0, `${name} 应有墙面竖缝`);
  for (let i = 0; i < st.seams.length; i += 6) {
    assert.ok(Math.abs(st.seams[i] - st.seams[i + 3]) < 1e-12, `${name} 竖缝 x 应铅直`);
    assert.ok(Math.abs(st.seams[i + 2] - st.seams[i + 5]) < 1e-12, `${name} 竖缝 z 应铅直`);
    assert.ok(st.seams[i + 4] - st.seams[i + 1] > 1e-9, `${name} 竖缝应从下往上`);
    assert.ok(Math.abs((st.seams[i + 4] - st.seams[i + 1]) - L) < 1e-9, `${name} 竖缝应恰为一层高`);
  }
  assert.ok(st.seams.length / 6 <= st.walls * 2, `${name} 竖缝条数 ${st.seams.length / 6} <= 墙段 ${st.walls}×2`);

  // ④ 切角「V」：每处 2 段；青/黄各占一半；apex 就是格角（与某格点重合）
  assert.equal(st.marks, st.cutTop, `${name} 标记数应等于顶层切角数`);
  assert.ok(st.cutTop > 0 && st.cutTop <= st.cutCorners, `${name} 顶层切角 ${st.cutTop} ⊆ 全层 ${st.cutCorners}`);
  assert.equal(st.cuts.position.length / 6, st.marks * 2, `${name} 每处两支`);
  let cyan = 0, yellow = 0;
  const near = (a, i, b) => Math.abs(a[i] - b[0]) < 1e-9 && Math.abs(a[i + 1] - b[1]) < 1e-9 && Math.abs(a[i + 2] - b[2]) < 1e-9;
  for (let i = 0; i < st.cuts.color.length; i += 6) {
    if (near(st.cuts.color, i, ROCK_ISLAND_PALETTE.yellow)) yellow++;
    else if (near(st.cuts.color, i, ROCK_ISLAND_PALETTE.cyan)) cyan++;
    else assert.fail(`${name} 未预期标记色 ${st.cuts.color[i]},${st.cuts.color[i + 1]}`);
  }
  assert.equal(cyan + yellow, st.marks * 2);
  assert.ok(cyan > 0 && yellow > 0, `${name} 两色都要出现 cyan=${cyan} yellow=${yellow}`);
  assert.ok(Math.abs(cyan - yellow) / (cyan + yellow) < .2, `${name} 两色应大致平衡 cyan=${cyan} yellow=${yellow}`);
  const corners = new Set();
  for (const c of g.cells) for (const p of c.pts) corners.add(`${p.x.toFixed(4)},${p.z.toFixed(4)}`);
  for (let i = 0; i < st.cuts.position.length; i += 6) {
    const k = `${st.cuts.position[i].toFixed(4)},${st.cuts.position[i + 2].toFixed(4)}`;
    assert.ok(corners.has(k), `${name} 标记 apex 应落在格角 ${k}`);
  }

  // ⑤ 白色方块：只落陆地格、且不比任何邻居低
  assert.ok(st.blocks.length > 3 && st.blocks.length <= st.blocksPlateau, `${name} 白块数 ${st.blocks.length} / 台地内部 ${st.blocksPlateau}`);
  assert.ok(st.blocks.length <= 40, `${name} 白块应是十余个而不是一整片（${st.blocks.length}）`);
  for (const b of st.blocks) {
    const c = g.cells[b.cell], h = w.ground(c);
    assert.equal(h, st.levels, `${name} 白块只落最高层`);
    for (let i = 0; i < c.n; i++) { const n = c.edgeNeighbors[i]; assert.ok(n >= 0 && w.ground(g.cells[n]) === h, `${name} 白块须在台地内部`); }
    assert.ok(Math.abs(b.y - h * L) < 1e-9, `${name} 白块坐在顶层`);
  }

  // ⑥ 台地层是偶数档（generate 的 cliff 约定）且不超过 8
  for (const c of g.cells) { const t = w.ground(c); assert.ok(t === 0 || t % 2 === 0, `${name} cell ${c.id} level ${t}`); }
  console.log(`${name}: 三角 ${st.solid.position.length / 9} · 切角 ${st.cutCorners} · 墙 ${st.walls} · 竖缝 ${st.seams.length / 6} · 标记 ${st.marks}×2 · 白块 ${st.blocks.length}/${st.blocksPlateau} · 层 ${st.levels}`);
}

// cut=0 时不应有切角标记（反向对照）
{
  const g = buildQuadGrid({ radius: 8, hexSize: 1, seed: 1337 }), w = new World(g);
  rockIslandGenerate(w, { seed: 4 });
  const off = rockIslandStage(w, { cut: 0, L: .3 });
  assert.equal(off.marks, 0);
  assert.equal(off.cuts.position.length, 0);
  console.log('cut=0 对照: marks 0 ✓');
}
console.log('rock-island-stages PASS');
