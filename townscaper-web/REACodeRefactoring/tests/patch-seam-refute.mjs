/**
 * patch-seam-refute.mjs — 1459169210752507904 补丁缝「针状三角」到底还能怎么治（第 278 轮）。
 *
 * 背景：r276 的缝带内部 Lawson 边翻转把可见针 335→66、aspect p90 34.47→5.44 之后，
 * next 里挂了三条候选路：① 翻转加最长边上限（别翻出跨格刀片）、② 退化缝短端帽焊死、
 * ③ 宽缝沿缝细分（Steiner 拉链带）。本轮**三条全量了一遍，全是否证**：
 *
 *   ① `flipMaxEdge` 1.2/1.6/2.0/2.6 → 可见针 66 → 288/252/205/123，p90 5.44 → 29/26/21/9.3
 *      —— 翻转不是把好三角翻坏，它是在把「本来更烂的斜三角」换成刀片，限它只会更差。
 *   ② `slitWeld` 0.6/1.2/2.0 → 焊到 1/9/16 条退化缝，可见针 66/64/62，且 ≥0.9 格开始出非流形边。
 *      —— 24 条零宽退化缝不是 66 片可见针的来源（针是**有面积**的那批）。
 *   ③ `stripSub` 1.6/2.2 格 → 拉链带把带格 1558 撑到 2301/2050、可见针 66 → 85/86、p90 → 6.5/6.2。
 *      —— 细分点只加在横档上，缝带反而碎成更多片。
 *
 * 另外 `needleProbe` 把可见针的形状量了下来：三边 3.75/2.78/1.00 格、面积 0.36 格²，
 * 对应裂口是一条「两边 1.0 格、两条横档 3.6–3.75 格、夹角 21°」的歪四边形 ——
 * 4 点几乎共线（2.78 + 1.00 ≈ 3.75），任何对角剖分都至少出一片刀片。
 * 按缝宽分桶：宽 0–1 / 1–1.5 / 1.5–2.5 / 2.5–3 / 3+ 格的裂口里 aspect>8 的比例是
 * 57% / 38% / 44% / 40% / 43% —— **针的分布与缝宽无关，与「歪」有关**。
 *
 * 结论：这三条别再走。要真降针只能动补丁顶点（位移），而位移封顶 `snapCap=1.2` 会把补丁内角
 * 从 0° 打到 12.6°，`weld=1.5` 打到 10.7°（r274/r276 已量）—— 是取舍，不是 bug。
 *
 * 跑：node tests/patch-seam-refute.mjs
 */
import { buildMixedGrid } from '../src/core/grid.js';

let pass = 0;
let fail = 0;
const ok = (name, cond, extra = '') => {
  if (cond) { pass++; console.log(`  ✓ ${name}${extra ? ' · ' + extra : ''}`); }
  else { fail++; console.log(`  ✗ ${name}${extra ? ' · ' + extra : ''}`); }
};
const O = { radius: 22, rigid: 20, square: 1 };

function nonManifold(grid) {
  const m = new Map();
  for (const c of grid.cells) {
    for (let i = 0; i < c.pts.length; i++) {
      const a = c.pts[i].id, b = c.pts[(i + 1) % c.pts.length].id;
      const k = a < b ? `${a}:${b}` : `${b}:${a}`;
      m.set(k, (m.get(k) || 0) + 1);
    }
  }
  let bad = 0;
  for (const v of m.values()) if (v > 2) bad++;
  return bad;
}

console.log('① 基线（r276 默认档，必须逐项复现）');
const base = buildMixedGrid(O).square;
ok('可见针 66 / 隐形缝 23', base.needleVisible === 66 && base.needleSlit === 23, `${base.needleVisible} / ${base.needleSlit}`);
ok('带格 1558 / 带宽 p50 1.255 / 翻转 842', base.bandCells === 1558 && base.bandWidth.p50 === 1.255 && base.flipsBand === 842,
  `${base.bandCells} / ${base.bandWidth.p50} / ${base.flipsBand}`);
ok('aspect p50 2.19 / p90 5.44', base.bandAspect.p50 === 2.19 && base.bandAspect.p90 === 5.44, JSON.stringify(base.bandAspect));

console.log('\n② 证伪一：给翻转加「最长边上限」只会更差（不是翻转把好三角翻坏）');
const caps = [1.2, 1.6, 2.0, 2.6].map((c) => buildMixedGrid({ ...O, flipMaxEdge: c }).square);
ok('四档可见针全部 ≥123（基线 66）', caps.every((s) => s.needleVisible >= 123), caps.map((s) => s.needleVisible).join('/'));
ok('四档 aspect p90 全部 >9（基线 5.44），卡得越死越差', caps.every((s) => s.bandAspect.p90 > 9) && caps[0].bandAspect.p90 > caps[3].bandAspect.p90,
  caps.map((s) => s.bandAspect.p90).join('/'));
ok('翻转次数随之掉到 86–618（842 次是有用的）', caps.every((s) => s.flipsBand < 842), caps.map((s) => s.flipsBand).join('/'));

console.log('\n③ 证伪二：退化缝短端帽焊死，对 66 片可见针几乎无用');
const sw6 = buildMixedGrid({ ...O, slitWeld: 0.6 });
const sw20 = buildMixedGrid({ ...O, slitWeld: 2.0 });
ok('slitWeld=0.6 只焊 1 条缝，可见针仍 66', sw6.square.slitWelded === 1 && sw6.square.needleVisible === 66,
  `焊 ${sw6.square.slitWelded} / 针 ${sw6.square.needleVisible}`);
ok('slitWeld=2.0 焊 16 条，可见针只降到 62', sw20.square.slitWelded === 16 && sw20.square.needleVisible === 62,
  `焊 ${sw20.square.slitWelded} / 针 ${sw20.square.needleVisible}`);
ok('但 ≥0.9 格开始出非流形边（2 条）', nonManifold(buildMixedGrid({ ...O, slitWeld: 0.9 })) === 1 && nonManifold(sw20) === 2,
  `${nonManifold(buildMixedGrid({ ...O, slitWeld: 0.9 }))} / ${nonManifold(sw20)}`);

console.log('\n④ 证伪三：宽缝沿缝拉链细分（Steiner）把带撑大、针更多');
const st16 = buildMixedGrid({ ...O, stripSub: 1.6 }).square;
const st22 = buildMixedGrid({ ...O, stripSub: 2.2 }).square;
ok('1.6 格档：带格 1558→2301、可见针 66→85', st16.bandCells === 2301 && st16.needleVisible === 85,
  `${st16.bandCells} / ${st16.needleVisible}（细分 ${st16.stripFills} 条缝）`);
ok('2.2 格档：带格→2050、可见针→86', st22.bandCells === 2050 && st22.needleVisible === 86,
  `${st22.bandCells} / ${st22.needleVisible}（细分 ${st22.stripFills} 条缝）`);
ok('两档 aspect p90 都变差（5.44 → 6.52/6.21）', st16.bandAspect.p90 > 5.44 && st22.bandAspect.p90 > 5.44,
  `${st16.bandAspect.p90} / ${st22.bandAspect.p90}`);

console.log('\n⑤ 可见针的形状（needleProbe 只读诊断）：4 点近共线的歪四边形，任何对角剖分都出刀片');
const nb = buildMixedGrid({ ...O, needleProbe: 66 }).square;
ok('needleSamples 记满 66 片', nb.needleSamples.length === 66, `${nb.needleSamples.length}`);
const worst = [...nb.needleSamples].sort((a, b) => b.e[0] - a.e[0])[0];
ok('最长边 ≥3.7 格（跨 3 格以上）', worst.e[0] >= 3.7, JSON.stringify(worst));
ok('三边近似共线：最长 ≈ 另两边之和（误差 <2%）', Math.abs(worst.e[0] - (worst.e[1] + worst.e[2])) / worst.e[0] < 0.02,
  `${worst.e[0]} vs ${worst.e[1]}+${worst.e[2]}=${(worst.e[1] + worst.e[2]).toFixed(3)}`);
ok('面积却 ≥0.05 格²（所以是「可见」针，不是零宽缝）', worst.a >= 0.05, `${worst.a} 格²`);
ok('默认档不产出 needleSamples（诊断只读，不花代价）', buildMixedGrid(O).square.needleSamples === undefined);

console.log(`\n${fail === 0 ? 'PASS' : 'FAIL'} · ${pass} passed / ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
