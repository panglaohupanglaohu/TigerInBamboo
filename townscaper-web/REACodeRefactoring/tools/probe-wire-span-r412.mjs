// r412 · 「彩旗绳/晾衣绳」两条口径的现算量具（只读，不改 World）。
//
// 背景：`src/core/wire-route.js#planWire` 的净空判定对每个**可能挡路的格**只取一个采样点
// （`t = clamp(interval[0..1], .5)`，即「该格区间与中点的较近者」），而弦是抛物线（下垂 sag）。
// 一条弦跨三格以上时，最低点落在别的格里 ⇒ 「这一格的中点没有实体」不等于「整条弦不穿实体」。
//
// 本探针量三件事：
//   ① 逐段压测：把每条接受的 route 按 96 段采样，查采样点所在格在该层的 solid 位 → 穿实体违例数；
//   ② 每跨条数：片内同一对楼常挂 2–4 条平行绳；现算按 (source,target) 去重后的层数（tier 可选值）；
//   ③ 锚点高度：`y = (min(top)-.2)·L` 占较矮那栋墙高的比例（片内读数是贴檐下墙顶）。
//
// 用法：node tools/probe-wire-span-r412.mjs [--json]
import { generateModulePatch } from '../src/core/module-patch.js';
import { World } from '../src/core/world.js';
import { planWire } from '../src/core/wire-route.js';

const L = 0.5;
const N = 10;                       // 10×10 四边形格
const vertices = [];
for (let x = 0; x <= N; x++) for (let z = 0; z <= N; z++) vertices.push([x, z]);
const faces = [];
for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) {
  const a = x * (N + 1) + z;
  faces.push([a, a + N + 1, a + N + 2, a + 1]);
}
const grid = generateModulePatch({ vertices, faces });

function rng32(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// 院落地形：四周一圈高房（3–7 层），中间留空；再随机插几根矮柱/高塔当障碍。
function buildFixture(seed) {
  const w = new World(grid);
  const rnd = rng32(seed);
  for (const c of grid.cells) {
    const ring = Math.min(Math.abs(c.cx - 4.5), Math.abs(c.cz - 4.5));
    const inner = c.cx > 2.5 && c.cx < 6.5 && c.cz > 2.5 && c.cz < 6.5;
    if (inner) { if (rnd() < 0.18) w.fill(c, 2 + ((rnd() * 3) | 0)); continue; }
    if (ring > 1.2 && rnd() < 0.82) w.fill(c, 3 + ((rnd() * 5) | 0));
  }
  return w;
}

// 点是否在凸多边形内（含边界 eps）
function inPoly(p, pts) {
  let pos = 0, neg = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const d = (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x);
    if (d > 1e-9) pos++; else if (d < -1e-9) neg++;
  }
  return pos === 0 || neg === 0;
}
function cellAt(w, x, z) {
  for (const c of w.grid.cells) {
    if (Number.isFinite(c.minX) && (x < c.minX - 1e-6 || x > c.maxX + 1e-6 || z < c.minZ - 1e-6 || z > c.maxZ + 1e-6)) continue;
    if (inPoly({ x, z }, c.pts)) return c;
  }
  return null;
}

const SAMPLES = 96;
function auditRoute(w, r) {
  const [ax, ay, az] = r.A, [bx, , bz] = r.B;
  let worst = null, hits = 0;
  for (let k = 2; k < SAMPLES - 1; k++) {
    const t = k / (SAMPLES - 1);
    const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
    const y = ay - r.sag * 4 * t * (1 - t);           // 与 decor#wire 的 P(t) 同式（A.y=B.y）
    const c = cellAt(w, x, z);
    if (!c || c.id === r.source || c.id === r.target) continue;
    const lv = Math.floor(y / L) + 1;
    if (lv >= 1 && w.isSolid(c, lv)) {
      hits++;
      const pen = lv * L - y;                          // 采样点埋进该层多深
      if (!worst || pen > worst.pen) worst = { t: +t.toFixed(3), x: +x.toFixed(3), z: +z.toFixed(3), y: +y.toFixed(3), cell: c.id, lv, pen: +pen.toFixed(4) };
    }
  }
  return { hits, worst };
}

const seeds = [1, 7, 19, 41, 77, 123, 251, 512];
const report = { samples: SAMPLES, levelHeight: L, worlds: [], totals: { routes: 0, badRoutes: 0, sampleHits: 0 } };
const pairTiers = new Map();

for (const seed of seeds) {
  const w = buildFixture(seed);
  const seen = new Set();
  const routes = [];
  for (const c of w.grid.cells) {
    if (w.top(c) < 3 || !w.topIsBuilt(c)) continue;
    for (let i = 0; i < c.n; i++) {
      const r = planWire(w, c, i, { levelHeight: L });
      if (!r) continue;
      const key = Math.min(r.source, r.target) + ':' + Math.max(r.source, r.target);
      if (seen.has(key)) continue;
      seen.add(key);
      routes.push(r);
    }
  }
  let bad = 0, hits = 0; const worstList = [];
  for (const r of routes) {
    const a = auditRoute(w, r);
    if (a.hits) { bad++; hits += a.hits; }
    if (a.hits) worstList.push({ pair: `${r.source}-${r.target}`, ...a.worst, span: +r.span.toFixed(3) });
    const tierKey = `${r.source}:${r.target}`;
    pairTiers.set(tierKey, (pairTiers.get(tierKey) || 0) + 1);
  }
  // ② 同一对墙可用的 tier（y 上下各挪半层后仍被净空判定接受）
  const fits = [];
  for (const r of routes) {
    let n = 1;
    for (const tier of [0.5, -0.5, 1, -1]) {
      const src = w.grid.cells.find((c) => c.id === r.source);
      const edge = src.pts.findIndex((p, i2) => {
        const a = p, b = src.pts[(i2 + 1) % src.n];
        const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
        return Math.abs(Math.hypot(mx - r.A[0], mz - r.A[2]) - 0.006) < 0.05;
      });
      if (edge < 0) continue;
      // planWire 目前没有 tier 参数；这里用文档化的公式预演：y 抬/降 tier 层后是否仍在两栋墙内
      const y = r.A[1] + tier * L;
      const lv = Math.floor(y / L) + 1;
      const tgt = w.grid.cells.find((c) => c.id === r.target);
      if (w.isBuilt(src, lv) && w.isBuilt(tgt, lv)) n++;
    }
    fits.push(n);
  }
  report.worlds.push({
    seed, routes: routes.length, badRoutes: bad, sampleHits: hits,
    maxTierFit: fits.length ? Math.max(...fits) : 0,
    medianTierFit: fits.length ? fits.slice().sort((a, b) => a - b)[fits.length >> 1] : 0,
    worst: worstList.sort((a, b) => b.pen - a.pen).slice(0, 4),
    anchorRatio: routes.length ? +(routes.reduce((s, r) => s + r.A[1] / (Math.min(w.top(w.grid.cells.find((c) => c.id === r.source)), w.top(w.grid.cells.find((c) => c.id === r.target))) * L), 0) / routes.length).toFixed(4) : 0,
  });
  report.totals.routes += routes.length;
  report.totals.badRoutes += bad;
  report.totals.sampleHits += hits;
}

// ③ 片内读数（人工/视觉，写在证据 md 里）：跨院短绳约 10–14 面 / 跨 1.9–2.0 wu；长绳 28–30 面 / 约 4 wu。
report.film = { pennantPerShortSpan: [10, 14], shortSpanWu: [1.9, 2.0], impliedSpacing: +(1.95 / 12).toFixed(4), repoSpacing: 0.085, repoPennants: +(1.95 / 0.085).toFixed(1) };

if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 2));
else {
  console.log(`采样 ${SAMPLES} 段/条 · 层高 ${L}`);
  for (const w of report.worlds) console.log(`seed ${String(w.seed).padStart(3)} · routes ${String(w.routes).padStart(3)} · 穿实体条数 ${String(w.badRoutes).padStart(3)} · 采样命中 ${String(w.sampleHits).padStart(4)} · tier 可用 中位 ${w.medianTierFit}/最大 ${w.maxTierFit} · 锚高比 ${w.anchorRatio}`);
  console.log(`合计 ${report.totals.routes} 条，其中 ${report.totals.badRoutes} 条至少埋一个采样点（${report.totals.sampleHits} 次命中）`);
  const worst = report.worlds.flatMap((w) => w.worst.map((x) => ({ ...x, seed: w.seed }))).sort((a, b) => b.pen - a.pen).slice(0, 6);
  for (const x of worst) console.log(`  最差 seed ${x.seed} ${x.pair} t=${x.t} cell ${x.cell} lv ${x.lv} 埋深 ${x.pen}`);
  console.log(`片内：短跨 ${report.film.pennantPerShortSpan.join('–')} 面 / ${report.film.shortSpanWu.join('–')} wu ⇒ 间距约 ${report.film.impliedSpacing}；本仓 0.085 ⇒ 同跨 ${report.film.repoPennants} 面`);
}
