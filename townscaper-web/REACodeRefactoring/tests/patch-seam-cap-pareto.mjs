/**
 * patch-seam-cap-pareto.mjs — 1459169210752507904「And another」第 323 轮：
 * 「位移封顶 `snapCap` × 缝带针状度」的**取舍曲线到底是不是连续的**。
 *
 * 背景：r267–r278 一直挂着的残差是「缝带里 56 片可见针 + 带 1.28 格」，而片内是
 * 「补丁最外一圈仍是方格 + 1 格等边三角带 + 一根针都没有」。r278 最后把这条挂成
 * 「要 1 格带还是要 0° 正方，需人拍板」，但**没人量过中间档**——所以拍板依据一直不完整。
 *
 * 本轮量完：cap 不是旋钮，是**开关**。
 *   cap=0    ：补丁内角 p50 0.00°、带 1558 格、宽 1.255 格、可见针 66 片；
 *   cap=0.15 ：带 **0** 格、可见针 **0**、补丁内角 p50 直接 **21.19°**（24 块补丁全被压平）。
 * 原因是 `snapCap` 的语义是**块级等比收**（`kBlk = k·cap/maxFull`），不是逐点夹：
 * 一块补丁最深的一点超出 cap，整块就退回原位置比例，正方形跟着整块丢掉。
 * 所以「中间档」不存在 —— 拍板只剩二选一，不是调参。
 *
 * 跑：node tests/patch-seam-cap-pareto.mjs
 */
import { buildMixedGrid, signedArea } from '../src/core/grid.js';
import { patchLayout } from '../src/core/grid-wireframe.js';

let pass = 0;
let fail = 0;
const ok = (name, cond, extra = '') => {
  if (cond) { pass++; console.log(`  ✓ ${name}${extra ? ' · ' + extra : ''}`); }
  else { fail++; console.log(`  ✗ ${name}${extra ? ' · ' + extra : ''}`); }
};
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : NaN; };
const med = (a) => pct(a, 0.5);
const f2 = (x) => (Math.round(x * 100) / 100).toFixed(2);

/* 页面默认档（`grid-graph.html?mode=patch&rigid=20&square=1`）—— 与 r268/r276/r278 同口径，
 * 别换成 mergeRate .95 的大补丁档：那一档带宽与「正方」本来就互斥（r268 定案）。 */
const BASE = { radius: 22, hexSize: 0.62, mergeRate: 0.55, relaxPasses: 90, rigid: 20, square: 1 };

/** 补丁**内部**四边格的内角偏差（边界格会吸收缝带形变，不能算进"补丁内正方"）。 */
function interiorCornerDev(grid) {
  const pl = patchLayout(grid);
  const border = new Set();
  for (const e of pl.edges) if (e.kind !== 'inner') { border.add(e.a); border.add(e.b); }
  const dev = [];
  for (const c of grid.cells) {
    if (c.n !== 4) continue;
    if (c.pts.some((p) => border.has(p.id))) continue;
    for (let i = 0; i < 4; i++) {
      const a = c.pts[i], b = c.pts[(i + 1) % 4], d = c.pts[(i + 2) % 4];
      const u = { x: b.x - a.x, z: b.z - a.z }, v = { x: d.x - b.x, z: d.z - b.z };
      const cos = (u.x * v.x + u.z * v.z) / (Math.hypot(u.x, u.z) * Math.hypot(v.x, v.z));
      dev.push(Math.abs((Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI - 90));
    }
  }
  return dev;
}

function read(cap) {
  const g = buildMixedGrid({ ...BASE, snapCap: cap });
  const sq = g.square;
  const dev = interiorCornerDev(g);
  let bad = 0;
  for (const c of g.cells) if (signedArea(c.pts.map((p) => ({ x: p.x, z: p.z }))) > -1e-9) bad++;
  return {
    cap,
    needles: sq.needleVisible,
    slit: sq.needleSlit,
    band: sq.bandCells,
    width: sq.bandWidth && sq.bandWidth.p50,
    widthP90: sq.bandWidth && sq.bandWidth.p90,
    aspectP50: sq.bandAspect && sq.bandAspect.p50,
    aspectP90: sq.bandAspect && sq.bandAspect.p90,
    angP50: +med(dev).toFixed(2),
    angP95: +pct(dev, 0.95).toFixed(2),
    capped: sq.snapCapped,
    worst: sq.snapWorst,
    flips: sq.flips,
    bad,
  };
}

const CAPS = [0, 0.15, 0.3, 0.45, 0.6, 0.8, 1.0, 1.2];
const rows = CAPS.map(read);
console.log('cap × 缝带 / 正方（账本口径 radius22 · mergeRate .55 · relax90 · rigid20 · square1）');
console.log('  cap   补丁内角p50  可见针  带格  宽p50  宽p90  aspect p50/p90  封顶块  翻面');
for (const r of rows) {
  console.log(`  ${String(r.cap).padEnd(5)} ${String(r.angP50).padStart(11)}° ${String(r.needles).padStart(7)} ${String(r.band).padStart(6)} ${String(f2(r.width)).padStart(6)} ${String(f2(r.widthP90)).padStart(6)} ${String(f2(r.aspectP50)).padStart(7)}/${String(f2(r.aspectP90)).padStart(6)} ${String(r.capped).padStart(7)} ${String(r.flips).padStart(5)}`);
}

const base = rows[0];
console.log('\n① 基线（cap=0，即页面默认）');
ok('补丁内角 p50 = 0.00°（精确正方，主判据不许松）', base.angP50 === 0, `${base.angP50}° / p95 ${base.angP95}°`);
ok('可见针 66 片（r278 的账，如实继承，不粉饰）', base.needles === 66, `${base.needles} 片 / 隐形缝 ${base.slit}`);
ok('带宽 p50 1.255 格（片内 1 格，缺口仍记着）', Math.abs(base.width - 1.255) < 0.05, `${f2(base.width)} 格 / p90 ${f2(base.widthP90)}`);
ok('翻面 0 / 超用边 0（拓扑干净，不是拿拓扑换形状）', base.flips === 0 && base.bad === 0, `flips ${base.flips} / 反号 ${base.bad}`);

console.log('\n② 取舍是"悬崖"不是"曲线"：cap 一动，正方整块丢');
const cliff = rows[1];
ok('cap=0.15 时 24 块补丁全被封顶（不是个别块）', cliff.capped === 24, `${cliff.capped} 块 / worst ${f2(cliff.worst)} 格`);
ok('同档补丁内角 p50 从 0.00° 跳到 20°+（等价于放弃"补丁内正方"）', cliff.angP50 > 19, `${base.angP50}° → ${cliff.angP50}°`);
ok('同档缝带消失（band 1558 → 0）+ 可见针归 0', cliff.band === 0 && cliff.needles === 0, `带 1558 → ${cliff.band} / 针 ${base.needles} → ${cliff.needles}`);

console.log('\n③ 中间档不存在：8 档里没有「针 0 且正方」的点');
const middle = rows.filter((r) => r.cap > 0 && r.cap < 1.2);
ok('所有 cap>0 档的补丁内角 p50 都 ≥ 12°', middle.every((r) => r.angP50 >= 12), middle.map((r) => `${r.cap}:${r.angP50}°`).join(' '));
ok('cap ∈ [0.3, 0.6] 针虽归 0，但带宽掉到 0.30–0.56 格（片内 1 格，也没对上）',
  middle.filter((r) => r.cap >= 0.3 && r.cap <= 0.6).every((r) => r.width < 0.6),
  middle.filter((r) => r.cap >= 0.3 && r.cap <= 0.6).map((r) => `${r.cap}:${f2(r.width)}`).join(' '));
{ /* 关键结论：没有任何 cap 档同时满足「针 0 + 角 p50 < 5° + 带宽 0.8–1.4 格」 */
  const ok3 = rows.filter((r) => r.needles === 0 && r.angP50 < 5 && r.width > 0.8 && r.width < 1.4);
  ok('「针 0 + 补丁内 0° + 带宽 ≈1 格」在本旋钮上无解（无档可调）', ok3.length === 0, `${ok3.length} 档`);
}
ok('带宽随 cap 单调增（0.30 → 0.37 → 0.56 → 0.63 → 0.69 → 0.78），说明旋钮本身没坏',
  rows.slice(2).every((r, i, a) => i === 0 || r.width >= a[i - 1].width - 1e-9),
  rows.slice(2).map((r) => f2(r.width)).join(' → '));

console.log('\n④ 结论（写进证据，供拍板）');
console.log(`  保留正方 → 只能接受 ${base.needles} 片可见针 + ${f2(base.width)} 格带（当前默认，片内 0 针 / 1 格）；`);
console.log('  去掉针   → cap≥0.15 即把补丁内角打到 20°+，等于不要"补丁内精确正方"（片内是精确正方）。');
console.log('  两者不可兼得 ⇒ 真解只能改生成期（切补丁时就不产生 3.8 格剪切位移），不在页面/旋钮层。');

console.log(`\n${fail === 0 ? 'PASS' : 'FAIL'} · ${pass} passed / ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
