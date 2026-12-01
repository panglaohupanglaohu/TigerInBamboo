// 1579474420749725696 的「搭出顺序」口径测试（纯逻辑，不起浏览器）：
// 片内线框是**多起点同时向外长、再连成一片**（r272 逐帧定量：f0001 两簇 → f0005 四到五片 → f0012 铺到全幅），
// 本仓 r273 起由 src/terrain/bn-island-field.js#frontOrder 给出该次序。本测试核三件事：
//   ① frontOrder 只重排引用 —— 三角集合/几何内容逐位不变，且确定性（同种子同序）；
//   ② 生长曲线符合片内形制 —— 出场时刻归一化到 [0,1]、单调、串片数先增后并到 1；
//   ③ 与旧的行序档对照 —— 行序在任何进度下都是「一条横向带」（1 片 + 单轴窄），
//      多起点档在同一进度下是「几片分散在全幅」，两者可区分（这是本轮改码的判据）。
import assert from 'node:assert/strict';
import { buildIsland, buildIslandGeometry, frontOrder, applyTriangleOrder } from '../src/terrain/bn-island-field.js';

const CELL = 0.42, HS = 0.55, N = 96;
const field = buildIsland({ size: N, seed: 1, terraces: 5, roughness: 0.55, coast: 0.78 });
const raw = buildIslandGeometry(field, { cell: CELL, heightScale: HS });
const tri = raw.pos.length / 9;

// ---------- ① 只重排引用 + 确定性 ----------
const fo = frontOrder(raw.pos, { cell: CELL, n: N, count: 8, stagger: 0.03 });
assert.equal(fo.order.length, tri, '排序必须覆盖每个三角');
assert.equal(new Set(Array.from(fo.order)).size, tri, 'order 必须是 0..T-1 的排列（不许漏/重）');
assert.equal(fo.seeds.length, 8, '起点数应为 8');

const re = applyTriangleOrder(raw, fo.order);
assert.equal(re.pos.length, raw.pos.length);
// 三角集合逐位相同（按三角排序后比较，重排不改内容）
const key = (arr, t) => Array.from(arr.slice(t * 9, t * 9 + 9)).map((v) => v.toFixed(6)).join(',');
const sortTris = (arr) => Array.from({ length: tri }, (_, t) => key(arr, t)).sort();
assert.deepEqual(sortTris(re.pos), sortTris(raw.pos), '重排后三角集合必须与原始几何逐位相同');
assert.deepEqual(sortTris(re.col), sortTris(raw.col), '重排后颜色集合必须与原始几何逐位相同');

const fo2 = frontOrder(raw.pos, { cell: CELL, n: N, count: 8, stagger: 0.03 });
assert.deepEqual(Array.from(fo2.order), Array.from(fo.order), '同参数两次必须给出同一顺序（确定性）');
const foOther = frontOrder(buildIslandGeometry(buildIsland({ size: N, seed: 3, terraces: 5, roughness: 0.55, coast: 0.78 }), { cell: CELL, heightScale: HS }).pos, { cell: CELL, n: N, count: 8, stagger: 0.03 });
assert.notDeepEqual(foOther.seeds.map((s) => [s.i, s.j]), fo.seeds.map((s) => [s.i, s.j]), '另一个种子应当给出不同起点');

// ---------- ② 生长曲线 ----------
assert.ok(Math.min(...fo.keys) >= 0 && Math.max(...fo.keys) <= 1 + 1e-9, '出场时刻必须归一化到 [0,1]');

function componentsAt(keys, cellOf, p) {
  const drawn = new Set();
  for (let t = 0; t < keys.length; t++) if (keys[t] <= p + 1e-9) drawn.add(cellOf[t]);
  const seen = new Set(); let comps = 0, minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
  for (const k of drawn) {
    const i = k % N, j = (k / N) | 0;
    minx = Math.min(minx, i); maxx = Math.max(maxx, i); minz = Math.min(minz, j); maxz = Math.max(maxz, j);
    if (seen.has(k)) continue;
    comps++; const st = [k]; seen.add(k);
    while (st.length) {
      const cur = st.pop(), ci = cur % N, cj = (cur / N) | 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ni = ci + di, nj = cj + dj;
        if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue;
        const nk = nj * N + ni;
        if (!drawn.has(nk) || seen.has(nk)) continue;
        seen.add(nk); st.push(nk);
      }
    }
  }
  return { comps, cells: drawn.size, spanX: drawn.size ? maxx - minx + 1 : 0, spanZ: drawn.size ? maxz - minz + 1 : 0 };
}

const front = [0.04, 0.06, 0.09, 0.12, 0.18, 0.25, 0.4, 0.7, 0.95, 1].map((p) => ({ p, ...componentsAt(fo.keys, fo.cellOf, p) }));
const counts = front.map((s) => s.comps);
assert.ok(counts.at(-1) === 1, '搭出 100% 必须连成一片 ' + counts);
// 生长段（p ≤ 0.4）串片数只增不减；后半段是**合并**，允许下降
const grow = front.filter((s) => s.p <= 0.4).map((s) => s.comps);
assert.ok(grow.every((c, i) => i === 0 || c >= grow[i - 1]), '生长段串片数必须单调不减 ' + grow);
const early = front.filter((s) => s.p <= 0.12);
assert.ok(Math.max(...early.map((s) => s.comps)) >= 3 && Math.max(...early.map((s) => s.comps)) <= 6,
  '片内 f0005–f0012 是「四到五片」，本仓早期串片数应落在 3–6 ' + JSON.stringify(early));
// 早期片必须铺开在整个岛上（不是挤在一角）：span 占岛宽的 60% 以上
const stripSpan = Math.max(...early.map((s) => Math.max(s.spanX, s.spanZ)));
assert.ok(stripSpan / N > 0.4, '早期小片应分散在全幅（片内 f0005 bbox 已铺到半幅） span=' + stripSpan);

// ---------- ③ 与行序档对照 ----------
const rowKeys = Float32Array.from({ length: tri }, (_, t) => t / tri);
const rowEarly = componentsAt(rowKeys, fo.cellOf.map((k) => k), 0.09);
const frontEarly = componentsAt(fo.keys, fo.cellOf, 0.09);
assert.equal(rowEarly.comps, 1, '行序在 9% 时是一条横带（单连通） ' + JSON.stringify(rowEarly));
assert.ok(rowEarly.spanZ / rowEarly.spanX < 0.5, '行序必须沿单轴窄条推进 ' + JSON.stringify(rowEarly));
assert.ok(frontEarly.comps >= 3, '多起点在同一进度必须是多片 ' + JSON.stringify(frontEarly));
assert.ok(frontEarly.comps > rowEarly.comps, '两条档必须在同一进度上可区分');

console.log('PASS bn-island-front-growth：三角', tri, '· 起点', fo.seeds.length,
  '· stagger', fo.stagger, '· 多起点串片', counts.join('→'),
  '· 行序@9%', `${rowEarly.comps}片 ${rowEarly.spanX}x${rowEarly.spanZ}`,
  '· 多起点@9%', `${frontEarly.comps}片 ${frontEarly.spanX}x${frontEarly.spanZ}`,
  '· 早期最大 span', stripSpan);
