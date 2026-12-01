// r411 · next[6]「rec.walls.q 与绘制曲面不再同形」收口验收
//
// 缺口原文（learn/coverage-progress.json next[6]）：`rec.walls.q` 与绘制曲面不再同形 —— r356 后弦-弯差已量，
// 但「q 记录语义」与「碰撞/面积账」仍是两套，改动会牵动碰撞与面积账。
//
// 本轮把它拆成两句可测的话：
//   ① 记录里必须同时有**两种语义且各自有名字**：`q` = 碰撞弦（四角平面 quad，cut()/pushOut 吃它）、
//      `a`/`ny` = 真画出去的面（陡崖支路每层 4 个沿 edgeAt 弯的 quad 的面积 / 面积加权有符号 ny）。
//   ② 面积账（meshSlopeProfile / wallFacingProfile）改吃 `a`/`ny`，读数与「真画出去的面」逐位相等；
//      没有 `a` 的老记录自动退回弦口径（合成面读数不变）。碰撞侧一个字节都没动。
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const { World } = await import('../src/core/world.js');
const { buildQuadGrid, buildMixedGrid } = await import('../src/core/grid.js');
const { decorateCells } = await import('../src/core/spatial.js');
const { generateTerrain } = await import('../src/terrain/generate.js');
const { buildTerrain } = await import('../src/terrain/terrainmesh.js');
const { shapeTerrain } = await import('../src/terrain/shape.js');
const { MeshWriter } = await import('../src/core/meshwriter.js');
const { terrainCollider } = await import('../src/terrain/terrain-collide.js');
const { meshSlopeProfile, wallFacingProfile } = await import('../src/core/terrace-profile.js');
const L = 0.5;
const GRIDS = { quad: () => buildQuadGrid({ radius: 14, hexSize: 1 }), mixed: () => buildMixedGrid({ radius: 22, hexSize: 0.62 }) };

const area3 = (A, B, C) => {
  const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  return Math.hypot(...n) / 2;
};
const quadArea = (A, B, C, D) => area3(A, B, C) + area3(A, C, D);

// ---------- A. 合成面：两条语义各自生效，缺 `a`/`ny` 的老记录退回弦 ----------
{
  const q = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]];   // 1×1 竖直面 → 弦面积 1，ny 0
  const withA = wallFacingProfile({ walls: [{ q, a: 3, ny: -1 }] });      // 面积与朝向都听 a/ny
  assert.equal(withA.total, 3, 'a 存在时面积必须吃 a，不是弦 1：' + withA.total);
  assert.equal(withA.under, 3, 'ny=-1 应判 under：' + JSON.stringify(withA));
  assert.equal(withA.overhangFaces, 1, 'overhangFaces 也按 ny 判');
  const legacy = wallFacingProfile({ walls: [{ q }] });                   // 老记录：退回弦
  assert.equal(legacy.total, 1, '缺 a 时退回弦面积 1：' + legacy.total);
  assert.equal(legacy.side, 1, '缺 ny 时退回弦法向 → side');
  const prof = meshSlopeProfile({ tops: [], walls: [{ q, a: 3, ny: -1 }, { q }] });
  assert.equal(prof.wallArea, 4, 'meshSlopeProfile 逐条取 a ?? 弦：3 + 1 = ' + prof.wallArea);
  assert.equal(prof.wallAreaChord, 2, 'wallAreaChord 恒为弦口径：1 + 1 = ' + prof.wallAreaChord);
}

// ---------- B. 真世界：a/ny 与「从 rq 独立重建的 4 个 quad」逐位相等 ----------
const rows = [];
// 两档世界都验：`softTops:false` = 全走陡崖支路（记录全有 rq）；`softTops:true` = 软坡支路也出墙（无 rq，q 即绘制面）
for (const kind of ['quad', 'mixed']) for (const seed of [7, 11]) for (const soft of [false, true]) {
  const make = () => { const x = new World(decorateCells(GRIDS[kind]())); generateTerrain(x, { seed, softSlopes: true }); Object.assign(x, { softTops: soft }); return x; };
  const w = make();
  const shape = shapeTerrain(w, {});
  // 开记录前的几何基线：另建一个同参数世界（确定性同种子），记录不许改几何
  const w0 = make(), m0 = new MeshWriter(); buildTerrain(m0, w0, { L, shape });
  const base = m0.pos.length / 3;
  w.terrainCollide = true;
  const m = new MeshWriter(); buildTerrain(m, w, { L, shape });
  const surf = w.terrainSurface;
  assert.equal(m.pos.length / 3, base, kind + seed + '：开记录后几何顶点数不变');

  let cliff = 0, plain = 0, chord = 0, drawn = 0, maxRel = 0, maxDiff = 0, maxNy = 0, absDiff = 0, sideArea = 0;
  for (const rec of surf.walls) {
    assert.ok(typeof rec.a === 'number' && rec.a > 0, kind + seed + '：每条记录都要有面积 a');
    assert.ok(typeof rec.ny === 'number' && Math.abs(rec.ny) <= 1 + 1e-9, kind + seed + '：每条记录都要有法向 ny');
    const ca = quadArea(...rec.q);
    chord += ca; drawn += rec.a; absDiff += Math.abs(rec.a - ca);
    maxRel = Math.max(maxRel, Math.abs(rec.a - ca) / ca);
    if (Math.abs(rec.ny) < 0.5) sideArea += rec.a;
    if (!rec.rq) { plain++; continue; }   // 软坡 / fill 支路：q 就是画出去的那个 quad
    cliff++;
    // 独立重建：rq 两行 + 与 terrainmesh 同一公式的中行（shape.edgeAt(a,b,lv-.5,t)）拼 4 个 quad
    const [r0, r1] = rec.rq, c = w.cells[rec.cell], a = c.pts[rec.edge], b = c.pts[(rec.edge + 1) % c.n];
    const rm = [0, 0.5, 1].map((t) => { const [x, z] = shape.edgeAt(a.id, b.id, rec.lv - 0.5, t); return [x, (rec.lv - 0.5) * L, z]; });
    let da = 0;
    for (let cc = 0; cc < 2; cc++) da += quadArea(r0[cc], r0[cc + 1], rm[cc + 1], rm[cc]) + quadArea(rm[cc], rm[cc + 1], r1[cc + 1], r1[cc]);
    maxDiff = Math.max(maxDiff, Math.abs(da - rec.a));
    maxNy = Math.max(maxNy, Math.abs(rec.ny));
  }
  assert.ok(cliff > 100, kind + seed + '：陡崖记录数 ' + cliff);
  assert.ok(maxDiff < 1e-9, kind + seed + '：记录的 a 与从 rq 独立重建的面积逐位相等（最大差 ' + maxDiff.toExponential(2) + '）');
  // 陡崖墙几乎全是「侧墙」：|ny|<0.5 的面积占比 >95%（软坡档会带出个别 30° 斜墙，最大 |ny| 0.51）
  assert.ok(sideArea / drawn > 0.95, kind + seed + '：|ny|<0.5 的侧墙面积占比 ' + (sideArea / drawn).toFixed(4) + '（最大 |ny| ' + maxNy.toFixed(3) + '）');
  // 逐面差额：弯边既会「鼓出」也会「切进」弦，故有正有负且个别面很大（实测最大 5.2%，= r356 弯出量 5.2% 层高）。
  // 真正该卡的是「绝对值加权」——它不是零和：Σ|Δ|/Σ弦 才是面积账可能吃到的误差上限。
  const absShare = absDiff / chord;
  assert.ok(absShare < 0.02, kind + seed + '：Σ|Δ|/Σ弦 < 2%（实测 ' + (absShare * 100).toFixed(3) + '%，逐面最大 ' + (maxRel * 100).toFixed(2) + '%）');

  const prof = meshSlopeProfile(surf);
  assert.ok(Math.abs(prof.wallArea - drawn) < 1e-9, kind + seed + '：面积账 == Σ 真画出去的面（' + prof.wallArea.toFixed(6) + ' vs ' + drawn.toFixed(6) + '）');
  assert.ok(Math.abs(prof.wallAreaChord - chord) < 1e-9, kind + seed + '：弦口径仍可单独读出（' + prof.wallAreaChord.toFixed(6) + '）');
  const bias = (drawn - chord) / chord * 100;
  assert.ok(Math.abs(bias) < 1.0, kind + seed + '：整世界弦↔绘制偏差 < 1%（实测 ' + bias.toFixed(3) + '%）');
  const face = wallFacingProfile(surf);
  // wallFacingProfile 的分档读数按 3 位小数取整，故容差 5e-3（不是 1e-9）
  assert.ok(Math.abs(face.total - drawn) < 5e-3, kind + seed + '：wallFacingProfile 总面积 == Σ a（' + face.total.toFixed(3) + ' vs ' + drawn.toFixed(3) + '）');
  assert.ok(face.side / face.total > 0.98, kind + seed + '：高度柱地形墙面应几乎全 side（' + (face.side / face.total).toFixed(4) + '）');

  // 碰撞侧：一个字节都没动 —— 段数=墙数，切出来的段仍在弦上（端点必须落 q 的两条侧棱）
  const col = terrainCollider(w);
  assert.equal(col.walls, surf.walls.length, kind + seed + '：碰撞器收录全部墙面');
  const y = 1.5;
  const segs = col.wallSegmentsAt(y);
  assert.ok(segs.length > 0, kind + seed + '：高度 y=1.5 处能切出墙面段');
  // 每条切出来的段的两个端点都必须落在该墙 q 的两条侧棱上（碰撞吃的是弦，不是绘制面）
  const onEdge = (rec, p) => {
    const [A, , , D] = rec.q, [B, C] = [rec.q[1], rec.q[2]];
    const f = (P, Q) => { const dy = Q[1] - P[1]; const t = Math.abs(dy) < 1e-12 ? 0 : (p[1] - P[1]) / dy; return Math.hypot(P[0] + (Q[0] - P[0]) * t - p[0], P[2] + (Q[2] - P[2]) * t - p[2]); };
    return Math.min(f(A, D), f(B, C)) < 1e-6;
  };
  let segBad = 0;
  for (const s of segs) {
    const rec = surf.walls[s.k];
    if (!onEdge(rec, [s.p[0], y, s.p[1]]) || !onEdge(rec, [s.q[0], y, s.q[1]])) segBad++;
  }
  assert.equal(segBad, 0, kind + seed + '：切出来的段端点全在 q 的侧棱上（违例 ' + segBad + '）');
  rows.push({ world: kind + '-' + seed + (soft ? '-soft' : ''), walls: surf.walls.length, cliff, plain, chord: +chord.toFixed(3), drawn: +drawn.toFixed(3), bias: +bias.toFixed(3), maxRel: +(maxRel * 100).toFixed(3), absShare: +((absDiff / chord) * 100).toFixed(3), maxNy: +maxNy.toFixed(3), sideShare: +(sideArea / drawn).toFixed(4), maxDiff, segs: segs.length });
}
console.log('PASS walls drawn-area r411', JSON.stringify(rows));
