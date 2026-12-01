// r410 探针：台阶「几何 = 高度场」的偏差到底来自哪儿。
// 做法不循环论证：先用几何**实测**出每一级盒子的 d/along 区间与顶面 y（读 stairBuckets 的顶点区间），
// 再在这些实测区间的中心点上去问 `BattleNavigation.stairAt`（它用未变形的格多边形），
// 比「几何说这一脚在哪一级」与「高度场说在哪一级」。再在同一批点上复算「改用绘制帧（cage 形变后）」的读数。
// 另外量化 `#ladderAt` 的侧沿（带外 2 cm 直接判「不在梯上」）跳变量级。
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
const { NavLayer } = await import('../src/world/navlayer.js');
const { BattleNavigation, STAIR_STEP_DEPTH, STAIR_STEPS_PER_LEVEL } = await import('../src/world/battle-navigation.js');
const L = .5;
const rows = [];
for (const [kind, build, radius] of [['quad', buildQuadGrid, 8], ['mixed', buildMixedGrid, 9]]) {
  for (const seed of [1, 7, 19]) {
    const grid = build({ radius, seed }); decorateCells(grid);
    const w = new World(grid); generateTerrain(w, { seed });
    const shape = shapeTerrain(w), at = (p, s) => shape.at(p, s);
    const layer = new NavLayer({ scene: new THREE.Scene(), levelHeight: L }); layer.refresh(w, shape);
    const posArr = layer.stairs.geometry.attributes.position.array;
    const bnav = new BattleNavigation(w, buildCellIndex(grid), { levelHeight: L }); bnav.refresh();
    let samples = 0, missLog = 0, offByLevelLog = 0, maxErrLog = 0, okDrawn = 0, badDrawn = 0, maxErrDrawn = 0;
    let ladderStairs = 0, ladderJumpMax = 0, ladderJumpSum = 0;
    for (const b of layer.stairBuckets) {
      // —— 几何实测：每一级盒子的 d / along 区间 + 顶面 y ——
      const steps = [];
      for (let k = 0; k < b.steps; k++) {
        const v0 = (b.startVertex + b.stepStart[k]) * 3, n = b.stride * 3;
        let top = -Infinity, dLo = Infinity, dHi = -Infinity, aLo = Infinity, aHi = -Infinity;
        for (let i = v0; i < v0 + n; i += 3) {
          const x = posArr[i], y = posArr[i + 1], z = posArr[i + 2];
          top = Math.max(top, y);
          const { d, along } = layer.stairLocal(b, x, z);
          dLo = Math.min(dLo, d); dHi = Math.max(dHi, d);
          aLo = Math.min(aLo, along); aHi = Math.max(aHi, along);
        }
        steps.push({ k, top, dLo, dHi, aLo, aHi, dMid: (dLo + dHi) / 2 });
      }
      const cell = w.cells[b.cell];
      const node = bnav.graph.nodes[bnav.graph.at(cell, w.top(cell))];
      if (!node) continue;
      for (const st of steps) {
        for (const frac of [-0.3, 0, 0.3]) {
          const along = (st.aLo + st.aHi) / 2 + frac * (st.aHi - st.aLo);
          const x = b.mx + b.ux / b.len * along + b.vx * st.dMid, z = b.mz + b.uz / b.len * along + b.vz * st.dMid;
          if (bnav.index.cellAt(x, z)?.id !== cell.id) continue;   // 别把邻格的梯算进来
          samples++;
          const hf = bnav.stairAt(x, z, node); const tread = hf ? hf.tread : node.floor * L;
          const errLog = tread - st.top;
          if (Math.abs(errLog) > 1e-6) missLog++;
          if (Math.abs(errLog) > L * .5) offByLevelLog++;
          maxErrLog = Math.max(maxErrLog, Math.abs(errLog));
          // 选项 A：同一套公式，改用**绘制帧**（cage 形变后的锚点 / 宽度）
          const d = (x - b.mx) * b.vx + (z - b.mz) * b.vz, al = Math.abs((x - b.mx) * b.ux / b.len + (z - b.mz) * b.uz / b.len);
          const half = b.width / 2, depth = STAIR_STEP_DEPTH;
          let a = null;
          if (d >= 0 && d < b.steps * depth && al <= half + depth) {
            const k = Math.floor(d / depth), raw = b.level * L + b.rise * L * (b.steps - k) / b.steps;
            const fade = al <= half ? 1 : 1 - (al - half) / depth;
            a = b.level * L + (raw - b.level * L) * fade;
          }
          const errDrawn = (a ?? b.level * L) - st.top;
          if (Math.abs(errDrawn) <= 1e-9) okDrawn++; else { badDrawn++; maxErrDrawn = Math.max(maxErrDrawn, Math.abs(errDrawn)); }
        }
      }
      // —— `#ladderAt` 侧沿：带内（along ≤ width/2+.02）能爬、带外直接判不在梯上 ——
      {
        const lw = Math.min(.18, b.len * .4);
        const probe = (along) => {
          const x = b.mx + b.ux / b.len * along + b.vx * b.depth * .5, z = b.mz + b.uz / b.len * along + b.vz * b.depth * .5;
          return bnav.stairAt(x, z, node);
        };
        bnav.ladderMode = true;
        const inEdge = probe(lw / 2 + .019), justOut = probe(lw / 2 + .021);
        bnav.ladderMode = false;
        const jump = (inEdge?.tread ?? node.floor * L) - (justOut?.tread ?? node.floor * L);
        if (jump > 1e-6) { ladderStairs++; ladderJumpSum += jump; ladderJumpMax = Math.max(ladderJumpMax, jump); }
      }
    }
    rows.push({ kind, seed, samples, missLog, offByLevelLog, maxErrLog: +maxErrLog.toFixed(4),
      optionA_exact: okDrawn, optionA_bad: badDrawn, optionA_maxErr: +maxErrDrawn.toFixed(9),
      ladderSideJump_stairs: ladderStairs, ladderSideJump_max: +ladderJumpMax.toFixed(4),
      ladderSideJump_mean: +(ladderStairs ? ladderJumpSum / ladderStairs : 0).toFixed(4),
      stairs: layer.stairBuckets.length, frameGap: +maxFrameGap(layer, w).toFixed(4) });
  }
}
function maxFrameGap(layer, w) { let m = 0; for (const b of layer.stairBuckets) { const c = w.cells[b.cell], p = c.pts[b.edge], q = c.pts[(b.edge + 1) % c.n]; m = Math.max(m, Math.hypot(b.mx - (p.x + q.x) / 2, b.mz - (p.z + q.z) / 2)); } return m; }
for (const r of rows) console.log(JSON.stringify(r));
