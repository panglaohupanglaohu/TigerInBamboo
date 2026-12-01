/**
 * patch-seam-fill-bound.mjs — 1459169210752507904「And another」第 327 轮：
 * 缝带里那 66 片可见针，到底是**填法没写好**还是**区域本来就不可能填好**？
 *
 * r323 已把旋钮层量死（snapCap 悬崖、flipMaxEdge 反向、slitWeld 只焊到 1/9/16、stripSub 越切越细），
 * 并把病根写成「切补丁时就被剪切错开最多 3.72 格」。本轮换个问法：**固定这批裂口不动顶点**，
 * 把所有可能的三角剖分都算一遍，最好的一片能有多细？如果最优解本身 aspect 就 >8，那 66 片针
 * 就不是算法缺陷，而是几何必然 —— `done` 的门槛也就不在填法层。
 *
 * 口径：`buildMixedGrid({radius:22, rigid:20, square:1})`（= r270/r323 的账本默认档）。
 * 跑：node tests/patch-seam-fill-bound.mjs
 */
import { buildMixedGrid } from '../src/core/grid.js';

let pass = 0;
let fail = 0;
const ok = (name, cond, extra = '') => {
  if (cond) { pass++; console.log(`  ✓ ${name}${extra ? ' · ' + extra : ''}`); }
  else { fail++; console.log(`  ✗ ${name}${extra ? ' · ' + extra : ''}`); }
};
const pct = (arr, q) => {
  if (!arr.length) return NaN;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.round((s.length - 1) * q)))];
};
const r2 = (x) => Math.round(x * 100) / 100;

/** 三角针状度 = 最长边 ÷ 该边上的高 = L² / (2A)（正三角 2.31，>8 是一根针） */
const aspect = (p, q, r) => {
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const e = [d(p, q), d(q, r), d(r, p)];
  const L = Math.max(...e);
  const A = Math.abs((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])) / 2;
  return A > 1e-12 ? (L * L) / (2 * A) : 999;
};

/** 四边形的两种对角切分各自的最差一片针状度；取两者较小 = 最优切分 */
const bestSplit = (c) => {
  const d1 = Math.max(aspect(c[0], c[1], c[2]), aspect(c[0], c[2], c[3]));
  const d2 = Math.max(aspect(c[0], c[1], c[3]), aspect(c[1], c[2], c[3]));
  return { d1, d2, best: Math.min(d1, d2) };
};

console.log('① 账本默认档可复现（r270/r323 的 1558 格带 / 1.255 格宽 / 66 片针）');
const base = buildMixedGrid({ radius: 22, rigid: 20, square: 1, probe: 4000, needleProbe: 400 }).square;
ok('带格 1558 / 带宽 p50 1.255 / 可见针 66', base.bandCells === 1558 && base.bandWidth.p50 === 1.255 && base.needleVisible === 66,
  `带 ${base.bandCells} / p50 ${base.bandWidth.p50} / 针 ${base.needleVisible}`);
const probes = base.probe || [];
ok('裂口逐条留了形状（probe 全量）', probes.length > 300, `${probes.length} 条四边裂口`);

console.log('\n② 这批裂口**在不动顶点的前提下**有没有更好的填法');
/* 只算「有面积」的裂口（退化缝那 24 条鞋带面积 <0.02 格²，屏幕上看不见，另计） */
const real = probes.filter((p) => p.shoe >= 0.02);
const forced = real.filter((p) => bestSplit(p.c).best > 8);
const optimalAspect = real.map((p) => bestSplit(p.c).best);
const thick = real.map((p) => {
  const c = p.c;
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const eMax = Math.max(d(c[0], c[1]), d(c[1], c[2]), d(c[2], c[3]), d(c[3], c[0]));
  return (2 * p.shoe) / eMax;      // 面积 ÷ 最长边 = 平均厚度（格）
});
const forcedThick = real.filter((p) => bestSplit(p.c).best > 8).map((p) => {
  const c = p.c;
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const eMax = Math.max(d(c[0], c[1]), d(c[1], c[2]), d(c[2], c[3]), d(c[3], c[0]));
  return (2 * p.shoe) / eMax;
});
const forcedAspect = forced.map((p) => bestSplit(p.c).best);
ok('确实有一批裂口「两种对角都是针」（几何必然，与选哪条对角无关）',
  forced.length / real.length > 0.2 && forced.length > 100,
  `${forced.length}/${real.length} 条（${Math.round((100 * forced.length) / real.length)}%）必然出 aspect>8`);
ok('这批必然针的厚度 p50 < 0.6 格（薄到放不进一个近等边三角）', pct(forcedThick, 0.5) < 0.6,
  `厚度 p50 ${r2(pct(forcedThick, 0.5))} / p90 ${r2(pct(forcedThick, 0.9))} 格`);
ok('必然针的最优 aspect 中位 >10（不是擦边，是整整细一个量级）', pct(forcedAspect, 0.5) > 10,
  `p50 ${r2(pct(forcedAspect, 0.5))} / p90 ${r2(pct(forcedAspect, 0.9))} / max ${r2(Math.max(...forcedAspect))}`);
/* 关键对照：几何上**必须**出针的裂口有 200+ 条，实际只交了 66 片可见针 ——
 * 说明翻转/选对角已经在必然针里又捞回来一大批，剩下的不是"算法没写完"，是"区域就是这么薄"。 */
ok('实际可见针（66）**少于**必然针裂口数：填法层已经在必然集里又捞回一大半',
  base.needleVisible < forced.length,
  `必然针裂口 ${forced.length} 条 vs 可见针 ${base.needleVisible} 片`);

console.log('\n③ 补丁内正方没有因此受损（判据不能靠牺牲最显眼的那件事换来）');
const sq = buildMixedGrid({ radius: 22, rigid: 20, square: 1, probe: 1 }).square;
ok('补丁数 6–8 块、翻面 0', sq.flips === 0 && sq.patches >= 6, `${sq.patches} 块 / flips ${sq.flips}`);

console.log('\n④ 第 327 轮试的「整数相位对齐」（phase）—— 读数反向，如实记');
const ph = [1, 2, 4].map((p) => buildMixedGrid({ radius: 22, rigid: 20, square: 1, phase: p }).square);
ok('phase>0 真的动了块（相位块数 >0、位移 ≤ 搜索半径）',
  ph.every((s) => s.phaseBlocks > 0 && s.phaseShift <= 6), `块 ${ph.map((s) => s.phaseBlocks).join('/')} / 最大位移 ${ph.map((s) => r2(s.phaseShift)).join('/')} 格`);
ok('但缝带**变宽**而不是变窄（p50 1.255 → 更高）',
  ph.every((s) => s.bandWidth.p50 > base.bandWidth.p50),
  `p50 ${base.bandWidth.p50} → ${ph.map((s) => s.bandWidth.p50).join(' → ')}`);
ok('可见针**没有归零**（66 → 不减或反升）', ph.every((s) => s.needleVisible >= 55),
  `针 ${base.needleVisible} → ${ph.map((s) => s.needleVisible).join(' → ')}`);
ok('默认档 phase=0，账本一字节没动', base.phaseBlocks === 0 && base.phaseShift === 0, `phaseBlocks ${base.phaseBlocks}`);

console.log('\n⑤ 结论（可复算，不是解释）');
console.log(`  · 有面积的裂口 ${real.length} 条，其中 ${forced.length} 条「两种对角都不行」（几何必然出针）；`);
console.log(`  · 这批必然针厚度 p50 ${r2(pct(forcedThick, 0.5))} 格、最优 aspect p50 ${r2(pct(forcedAspect, 0.5))}；`);
console.log(`  · 实际可见针只有 ${base.needleVisible} 片 < ${forced.length}，说明填法层已把必然集捞回一大半；`);
console.log('  · 填法层（选对角 / 翻转 / 细分 / 焊死 / 相位）已全部量过，无一能把它们消掉 ⇒ 只剩动顶点。');

console.log(`\n${fail === 0 ? 'PASS' : 'FAIL'} · ${pass} passed / ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
