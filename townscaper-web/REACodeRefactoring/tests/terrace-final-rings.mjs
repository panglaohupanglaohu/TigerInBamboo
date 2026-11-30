// r57 F 组：src/islandpasses.js 缺口——「完整环追踪 + 最终倒角一致性」（1669315384619540487）。
// finalRings 把每层闭合环整条放到最终网格：① 无 soft tops 时每条环 3D 首尾相接、相邻边共用 3D 顶点；
// ② 每条环边都是 buildTerrain 真画出来的水平边（崖壁四边形上沿 / 顶面扇形外沿），3 种平滑 × 两种网格；
// ③ soft tops 打开：被角高改过的边从环里断开（softBreaks），其余边仍逐条命中网格；
// ④ 与 traceTerraceRings 环数 / 段数一致；只读；
// ⑤ 能力 terrain.final-rings + 工厂 terracepasses（contour / wire / shore 三个 pass）在 Node 里实跑；实验页接入。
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
const { buildTerrain } = await import('../src/terrain/terrainmesh.js');
const { shapeTerrain } = await import('../src/terrain/shape.js');
const { MeshWriter } = await import('../src/core/meshwriter.js');
const { traceTerraceRings } = await import('../src/core/terrace-edges.js');
const { softCorners } = await import('../src/terrain/soft-tops.js');
const { finalRings, meshEdgeIndex, auditFinalRings } = await import('../src/core/terrace-final-rings.js');
const L = 0.5, GRIDS = { quad: () => buildQuadGrid({ radius: 12, hexSize: 1 }), mixed: () => buildMixedGrid({ radius: 16, hexSize: 0.62 }) };
const summary = {};
for (const kind of ['quad', 'mixed']) {
  const w = new World(decorateCells(GRIDS[kind]()));
  generateTerrain(w, { seed: 7, softSlopes: true });
  const ref = traceTerraceRings(w);
  for (const mode of ['hierarchical', 'dumb', 'none']) for (const soft of [false, true]) {
    const shape = shapeTerrain(w, { mode });
    w.softTops = soft; w.terrainCollide = true; buildTerrain(new MeshWriter(), w, { L, shape });
    const v0 = w.version, sc = soft ? softCorners(w, { L }) : null;
    const fr = finalRings(w, { at: (p, s) => shape.at(p, s), L, soft: sc });
    assert.equal(w.version, v0, '只读');
    assert.equal(fr.rings, ref.rings, '环数与 traceTerraceRings 一致'); assert.equal(fr.closed, ref.closed);
    assert.equal(fr.segments, ref.levels.reduce((n, l) => n + l.segments, 0), '段数一致');
    assert.equal(fr.closed, fr.rings, 'xz 全部闭合');
    const audit = auditFinalRings(fr, meshEdgeIndex(w.terrainSurface));
    if (!soft) {
      assert.equal(fr.closed3, fr.rings, `${kind}/${mode}: 每条环 3D 首尾相接`);
      assert.equal(fr.softBreaks, 0);
      for (const lv of fr.levels) for (const r of lv.rings) { assert.equal(r.chains.length, 1); assert.deepEqual(r.points3[0], r.points3[r.points3.length - 1]); }
      assert.equal(audit.checked + audit.hollow, fr.segments);
      assert.ok(audit.hollow < audit.checked * 0.1, 'hollow（非岩石层）只是少数');
    } else {
      assert.ok(fr.softBreaks > 0, 'soft tops 让一部分环边断开');
      assert.ok(fr.closed3 < fr.rings, '含 soft 边的环不再假装 3D 闭合');
    }
    assert.equal(audit.missing.length, 0, `${kind}/${mode}/soft=${soft}: 每条环边都是网格里的水平边，缺 ${JSON.stringify(audit.missing.slice(0, 3))}`);
    assert.equal(audit.matched, audit.checked);
    summary[`${kind}/${mode}/${soft ? 'soft' : 'plain'}`] = { rings: fr.rings, closed3: fr.closed3, edges: audit.checked, hollow: audit.hollow, breaks: fr.softBreaks };
  }
}
// 平面（无 shape）也成立：at = 原始 xz
{
  const w = new World(decorateCells(buildQuadGrid({ radius: 8, hexSize: 1 }))); generateTerrain(w, { seed: 3 });
  w.terrainCollide = true; buildTerrain(new MeshWriter(), w, { L });
  const fr = finalRings(w, { L }); assert.equal(fr.closed3, fr.rings);
  assert.equal(auditFinalRings(fr, meshEdgeIndex(w.terrainSurface)).missing.length, 0);
  // 网格边错位（换一个 L）→ 核对能抓出来
  assert.ok(auditFinalRings(finalRings(w, { L: 0.6 }), meshEdgeIndex(w.terrainSurface)).missing.length > 0, '核对不是空转');
}
assert.throws(() => meshEdgeIndex(null), TypeError);

// ⑤ 能力 + 工厂 + 页面
const { CAPS } = await import('../src/capabilities/r57-partial.js');
const cap = CAPS.find((c) => c.meta.id === 'terrain.final-rings');
assert.ok(cap && cap.meta.layer3d === 'terracepasses');
const { FACTORIES } = await import('../src/capabilities/r57-partial-layers.js');
const g = decorateCells(buildQuadGrid({ radius: 10, hexSize: 1 })), world = new World(g); generateTerrain(world, { seed: 5 });
assert.ok(cap.match(world).length > 0);
const scene = new THREE.Scene(), layer = FACTORIES.terracepasses({ scene, world, levelHeight: L });
layer.refresh(world); layer.update(0.016);
assert.ok(layer.count > 0, '工厂画出环');
const lines = []; scene.traverse((o) => { if (o.isLineSegments) lines.push(o); });
assert.equal(lines.length, 3, 'contour / wire / shore 三个 pass');
assert.ok(lines.every((l) => l.geometry.getAttribute('position').count > 0));
layer.dispose(); let left = 0; scene.traverse((o) => { if (o.isLineSegments) left++; }); assert.equal(left, 0, 'dispose 清干净');
const html = readFileSync(join(root, 'terrace-final-rings.html'), 'utf8');
assert.ok(html.includes('pipeline.html') && html.includes('finalRings') && html.includes('auditFinalRings'));
console.log('terrace-final-rings ok', summary);
