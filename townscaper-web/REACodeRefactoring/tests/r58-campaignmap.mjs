// 第 58 批 c2：原版 campaignmap.js（1042732450730913793 "1. Create nodes of varying sizes and spread them out 2. Cull nodes
// outside bounds 3. Do a random walk from start to finish 4. Do some more random walks 5. Pick some more random nodes"；
// 1078792665980915714）→ R src/campaign/campaign-map.js（与 campaign.js 的 Delaunay 版并存，后者不改）。
import * as R from '../src/campaign/campaign-map.js';
import { orig, sameAsOriginal, ok, eq, done } from './r58-c2-helpers.mjs';
const O = await orig('campaignmap');

for (const k of ['mulberry32', 'scatter', 'cull', 'knnEdges', 'walkPath', 'branches', 'extras', 'generate', 'draw']) ok(typeof R[k] === 'function', 'R 缺导出 ' + k);
const LAB = (seed, W = 1280, H = 800) => ({ w: W, h: H, seed, tries: 900, bandHalf: H * 0.13, linkDist: 66, k: 3 });
for (const seed of [7, 8, 42]) {
  sameAsOriginal(R.generate(LAB(seed)), O.generate(LAB(seed)), '实验页口径 seed ' + seed);
  // 默认口径：原版 bandHalf=0.17 当像素 → 全部被裁、walkPath 崩；R 按 h 的比例解释，等价于原版传 0.17*h
  let crashed = false; try { O.generate({ seed }); } catch { crashed = true; }
  ok(crashed, '原版默认参数会崩（已知缺陷）');
  sameAsOriginal(R.generate({ seed }), O.generate({ seed, bandHalf: 0.17 * 800 }), '默认口径 = 原版 bandHalf 0.17·h，seed ' + seed);
}
const st = R.generate(LAB(7));
// 五步的可量性质
ok(st.stats.dropped > 0 && st.kept.length > 0, '第 2 步：带外有被裁掉的节点');
ok(st.kept.every((n) => Math.abs(n.y - st.cy) < st.bandHalfAt(n.x) - n.r * 0.5), '保留节点整环在波状带内');
ok(st.edges.every((e) => Math.hypot(st.kept[e[0] ?? e.a].x - st.kept[e[1] ?? e.b].x, st.kept[e[0] ?? e.a].y - st.kept[e[1] ?? e.b].y) < 66 + 1e-9), 'kNN 边长 < linkDist 66');
ok(st.walk.path.length > 3 && st.stats.detour >= 1, '第 3 步：主线从左到右，绕行比 ≥1: ' + st.stats.detour);
ok(st.stats.branchNodes > 0, '第 4 步：有支线节点');
ok(st.stats.extras > 0 && st.stats.extras <= 9, '第 5 步：补点 ≤9');
// 撒点不重叠：环与环之间留 0.22 倍半径的缝
const k = st.kept; let overlap = 0;
for (let i = 0; i < k.length; i++) for (let j = i + 1; j < k.length; j++) if (Math.hypot(k[i].x - k[j].x, k[i].y - k[j].y) < k[i].r + k[j].r) overlap++;
eq(overlap, 0, '圆环互不重叠');
// draw：方格纸 64px、6 步都能画
const log = []; const ctx = new Proxy({}, { get: (t, p) => (p in t ? t[p] : (...a) => log.push([p, ...a])), set: (t, p, v) => ((t[p] = v), true) });
for (let s = 0; s <= 5; s++) R.draw(ctx, st, { step: s, mode: s % 2 ? 'debug' : 'final' });
ok(log.filter((c) => c[0] === 'moveTo' && c[2] === 0 && c[1] === 64.5).length === 6, '每帧一根 x=64 的方格纸线');
done('r58-campaignmap');
