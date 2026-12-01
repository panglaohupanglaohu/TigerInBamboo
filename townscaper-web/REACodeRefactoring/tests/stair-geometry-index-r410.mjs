// r410 · 台阶几何逐梯索引（`NavLayer.stairBuckets`）与「画出来的顶面 = 踏面公式」判据。
// 背景：r408 给 `stairAt` 加了带宽外一个踏面进深的收角，r409 想把「带宽外 11 cm 没面」补上，
// 但判据只能扫**合并后的** position 数组、靠包围盒猜归属（同格多梯互盖），读数不可信 → 整块回滚。
// 本测锁三件事：
//   ① 索引本身自洽（每架梯的顶点区间、每级台阶的子区间、步长恒定）；
//   ② 每一级盒子的顶面 y 与「踏面公式」逐位相等、水平范围正好是 [±width/2] × [k·depth, (k+1)·depth]；
//   ③ 带外（along ∈ (width/2, width/2+depth]）**一个顶点都没有** ⇒ 高度场收角段画面上确实无面（幻影踏面成立，
//      不是 r409 判据的误读）；同时把「绘制帧 vs 高度场帧」的位移量出来，说明同一 (x,z) 两边对不上的来源。
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const THREE = await import('three');
const { World } = await import('../src/core/world.js');
const { buildQuadGrid, buildMixedGrid } = await import('../src/core/grid.js');
const { decorateCells, buildCellIndex } = await import('../src/core/spatial.js');
const { generateTerrain } = await import('../src/terrain/generate.js');
const { shapeTerrain } = await import('../src/terrain/shape.js');
const { buildNav } = await import('../src/world/navgraph.js');
const { NavLayer } = await import('../src/world/navlayer.js');
const { BattleNavigation, STAIR_STEP_DEPTH } = await import('../src/world/battle-navigation.js');
const L = .5, EPS = 1e-6;
const out = {};
for (const [kind, build, radius] of [['quad', buildQuadGrid, 8], ['mixed', buildMixedGrid, 9]]) {
  for (const seed of [1, 7, 19]) {
    const grid = build({ radius, seed }); decorateCells(grid);
    const w = new World(grid); generateTerrain(w, { seed });
    const shape = shapeTerrain(w), at = (p, s) => shape.at(p, s);
    const layer = new NavLayer({ scene: new THREE.Scene(), levelHeight: L });
    layer.refresh(w, shape);
    const nav = layer.nav, posArr = layer.stairs.geometry.attributes.position.array;
    const totalVerts = posArr.length / 3;
    const withAnchor = nav.stairs.filter((s) => layer.bucketOf(s.low.id, s.edge)).length;
    assert.equal(layer.stairBuckets.length, withAnchor, `${kind}${seed}: 每架有锚点的梯都有一条索引`);
    // `ladderAnchors` 对 len<0.2 的退化边返回 null（不画），这些梯不在索引里
    assert.ok(layer.stairBuckets.length <= nav.stairs.length, '索引条数不超过导航梯数');
    for (const b of layer.stairBuckets) assert.ok(b.len >= .2 && b.steps === (b.rise || 1) * 3);

    // ① 索引自洽
    let covered = 0, sideVerts = 0, formulaErr = 0, coverErr = 0, maxFrameGap = 0, frameGapOver1cm = 0;
    for (const b of layer.stairBuckets) {
      assert.equal(b.vertexCount, b.steps * b.stride, `${kind}${seed}: 顶点数 = 级数 × 步长`);
      assert.equal(b.stepStart.length, b.steps);
      for (let k = 0; k < b.steps; k++) assert.equal(b.stepStart[k], k * b.stride, '子区间按级等距递增');
      covered += b.vertexCount;
    }
    assert.equal(covered, totalVerts, `${kind}${seed}: 索引覆盖全部顶点（${covered} / ${totalVerts}）`);

    // ② 逐级顶面 + 水平范围；③ 带外无顶点
    let checked = 0, sideBandSamples = 0;
    for (const b of layer.stairBuckets) {
      const half = b.width / 2, c = w.cells[b.cell];
      assert.ok(half > 0 && b.steps >= 3);
      for (let k = 0; k < b.steps; k++) {
        const v0 = (b.startVertex + b.stepStart[k]) * 3, n = b.stride * 3;
        // 该级盒子的顶面：盒在局部 y∈[-.5,+.5]，向上平移后顶面正好是公式值
        const top = b.level * L + (b.rise * L * (b.steps - k)) / b.steps;
        let maxY = -Infinity, minY = Infinity, aLo = Infinity, aHi = -Infinity, dLo = Infinity, dHi = -Infinity;
        for (let i = v0; i < v0 + n; i += 3) {
          const x = posArr[i], y = posArr[i + 1], z = posArr[i + 2];
          maxY = Math.max(maxY, y); minY = Math.min(minY, y);
          const { d, along } = layer.stairLocal(b, x, z);
          aLo = Math.min(aLo, along); aHi = Math.max(aHi, along);
          dLo = Math.min(dLo, d); dHi = Math.max(dHi, d);
          if (Math.abs(along) > half + EPS) sideVerts++;
        }
        if (Math.abs(maxY - top) > 1e-5) formulaErr++;
        const coverOK = aLo > -half - 1e-5 && aHi < half + 1e-5
          && dLo > k * b.depth - 1e-5 && dHi < (k + 1) * b.depth + 1e-5;
        if (!coverOK) coverErr++;
        assert.ok(Math.abs(maxY - top) < 1e-5, `${kind}${seed}: 梯 ${b.cell}/${b.edge} 第 ${k} 级顶面 ${maxY.toFixed(6)} ≠ 公式 ${top.toFixed(6)}`);
        assert.ok(coverOK, `${kind}${seed}: 梯 ${b.cell}/${b.edge} 第 ${k} 级水平范围 along[${aLo.toFixed(4)},${aHi.toFixed(4)}] d[${dLo.toFixed(4)},${dHi.toFixed(4)}] 越界（half ${half.toFixed(4)} depth ${b.depth}）`);
        checked++;
      }
      // 高度场收角段的采样点：沿墙偏移落在 (half, half+depth] 上，几何侧必须无顶点
      for (const u of [.25, .6, .95]) {
        const along = half + b.depth * u;
        for (const sgn of [-1, 1]) {
          const x = b.mx + b.ux / b.len * along * sgn + b.vx * b.depth * .5, z = b.mz + b.uz / b.len * along * sgn + b.vz * b.depth * .5;
          const { along: al } = layer.stairLocal(b, x, z);
          assert.ok(Math.abs(al) > half + 1e-9, '采样点确实落在带外');
          sideBandSamples++;
        }
      }
    }
    assert.equal(sideVerts, 0, `${kind}${seed}: 带外一个顶点都没有（${sideVerts} 个）⇒ 幻影踏面成立`);
    assert.equal(formulaErr, 0); assert.equal(coverErr, 0);

    // ④ 帧差：几何贴的是 cage 形变后的墙，`stairAt` 用的是未变形格多边形
    const bnav = new BattleNavigation(w, buildCellIndex(grid), { levelHeight: L }); bnav.refresh();
    let frameSamples = 0, treadDiffOverHalfLevel = 0, maxTreadDiff = 0;
    for (const b of layer.stairBuckets) {
      const c = w.cells[b.cell], i = b.edge, p = c.pts[i], q = c.pts[(i + 1) % c.n];
      const ux = q.x - p.x, uz = q.z - p.z, len0 = Math.hypot(ux, uz);
      const mx0 = (p.x + q.x) / 2, mz0 = (p.z + q.z) / 2;
      const gap = Math.hypot(b.mx - mx0, b.mz - mz0);
      maxFrameGap = Math.max(maxFrameGap, gap); if (gap > .01) frameGapOver1cm++;
      void len0;
      // 同一 (x,z)：几何顶面（绘制帧第 0 级）vs 高度场（未变形帧）
      const x = b.mx + b.vx * b.depth * .5, z = b.mz + b.vz * b.depth * .5;
      const node = bnav.graph.nodes[bnav.graph.at(c, w.top(c))]; if (!node) continue;
      const st = bnav.stairAt(x, z, node); frameSamples++;
      const geo = b.level * L + (b.rise * L * b.steps) / b.steps;
      const hf = st ? st.tread : b.level * L;
      const diff = geo - hf; maxTreadDiff = Math.max(maxTreadDiff, Math.abs(diff));
      if (Math.abs(diff) > L * b.rise * .5) treadDiffOverHalfLevel++;
    }
    assert.ok(frameSamples > 0, '帧差对账有样本');
    out[kind + seed] = { stairs: layer.stairBuckets.length, steps: checked, sideBandSamples, sideVerts,
      maxFrameGap: +maxFrameGap.toFixed(4), frameGapOver1cm, maxTreadDiff: +maxTreadDiff.toFixed(4), treadDiffOverHalfLevel, frameSamples };
  }
}
console.log('PASS stairBuckets 索引自洽、逐级顶面 = 踏面公式、带外无顶点（幻影踏面成立）、帧差已量化', JSON.stringify(out));
