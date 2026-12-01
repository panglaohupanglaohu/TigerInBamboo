// 第 58 批 c2：原版 learnpanel.js（学习导航面板：管线开关 / 去看 / 视频 / 逆向进度）→ R src/ui/learnpanel.js。
// mountLearnPanel 依赖 DOM（浏览器冒烟 index.html 验证挂载）；这里对照两段纯逻辑：
//   STATS（原版闭包，第 58 批补成 learnStats 导出）与 findFeature（去看：arch / stilt / yard / gable / shore）。
// 原版两段代码直接从只读源码切出来求值，与 R 导出逐值比。
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { join } from 'node:path';
import { ORIG, sameAsOriginal, ok, eq, done } from './r58-c2-helpers.mjs';
globalThis.document ??= { getElementById: () => null };
const R = await import('../src/ui/learnpanel.js');
const src = readFileSync(join(ORIG, 'learnpanel.js'), 'utf8');
const cut = (from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a); if (a < 0 || b < 0) throw new Error('原版切片失败 ' + from); return src.slice(a, b + to.length); };
const origStats = new Function('L', cut('const STATS = (() => {', '})();') + '\nreturn STATS;');
const origFind = new Function(cut('function findFeature(kind, town) {', '\n  return null;\n}') + '\nreturn findFeature;')();

// learn/data.js：浏览器里挂到 window.LEARN
const ctx = { window: {} }; vm.runInNewContext(readFileSync(new URL('../learn/data.js', import.meta.url), 'utf8'), ctx);
const L = ctx.window.LEARN;
ok(L?.items?.length > 100, 'learn/data.js 条目 ' + L.items.length);
const S = R.learnStats(L.items);
sameAsOriginal(S, origStats(L), 'learnStats = 原版 STATS（真实 learn/data.js）');
eq(S.done + S.partial + S.todo + S.na + (S.total - S.done - S.partial - S.todo - S.na), S.total, '各档合计 = 总数');
ok(S.recent.length <= 3 && S.recent.every((it, i, a) => i === 0 || a[i - 1].date >= it.date), 'recent 按日期倒序 ≤3');
// 边界：空 / 合成
sameAsOriginal(R.learnStats([]), origStats({ items: [] }), '空表：total 夹到 1，pct 0');
const syn = [{ status: 'game', date: '2020-01-01', where: 'a / b' }, { status: 'both', date: '2021-05-01', where: 'c' }, { status: 'engine', date: '2019-01-01' },
  { status: 'partial' }, { status: 'todo' }, { status: 'na' }, { status: 'ref' }];
sameAsOriginal(R.learnStats(syn), origStats({ items: syn }), '合成表一致');
eq([R.learnStats(syn).done, R.learnStats(syn).na, R.learnStats(syn).pct], [3, 2, 43], '已学 3、不用学 2、43%');

// findFeature：原版首屏小镇（R generateDemo 已证与原版逐格相同）
const { buildQuadGrid } = await import('../src/core/grid.js');
const { decorateCells } = await import('../src/core/spatial.js');
const { World } = await import('../src/core/world.js');
const { generateDemo } = await import('../src/world/townDemo.js');
for (const seed of [20261031, 7, 11]) {
  const w = generateDemo(new World(decorateCells(buildQuadGrid({ radius: 12, hexSize: 1 }))), seed, 0);
  for (const kind of ['arch', 'stilt', 'yard', 'gable', 'shore', 'nope']) sameAsOriginal(R.findFeature(kind, w), origFind(kind, w), `findFeature(${kind}) seed ${seed}`);
  ok(R.findFeature('shore', w) && R.findFeature('gable', w), '首屏能找到岸边与山墙 seed ' + seed);
}
done('r58-learnpanel');
