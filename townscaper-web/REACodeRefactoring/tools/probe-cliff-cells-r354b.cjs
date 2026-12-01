// probe-cliff-cells-r354b.cjs — 只查 r354 对账出的 7 条换档格边的细节（逐 lv 复算 + 邻格实心账）。
const { chromium } = require('playwright');
const BASE = 'http://localhost:8769';
const KEYS = { mixed: ['1930:1', '372:2'], quad: ['1059:0', '1059:3', '2513:1', '2513:2', '51:0'] };

(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const p = await b.newPage({ viewport: { width: 900, height: 700 } });
  const out = {};
  for (const grid of ['mixed', 'quad']) {
    const q = `grid=${grid}&seed=7&soft=1&softrelax=1&edges=1&clean=1&cam=soft&dist=24&pitch=0.55&yaw=0.8`;
    await p.goto(BASE + '/terrain-r55.html?' + q, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => !!window.__r55, null, { polling: 100, timeout: 90000 });
    await p.waitForTimeout(300);
    const fr = p.frames().find((f) => f.url().includes('scene=terrain'));
    out[grid] = await fr.evaluate(async (keys) => {
      const r = window.rea, w = r.world, L = r.view.levelHeight;
      const mod = await import('./src/terrain/soft-tops.js');
      const sc = mod.softCorners(w, { L });
      const per = new Map();
      for (const wq of w.terrainSurface.walls) { const k = wq.cell + ':' + wq.edge; per.set(k, (per.get(k) || 0) + 1); }
      const rows = [];
      for (const k of keys) {
        const [cid, ei] = k.split(':').map(Number);
        const c = w.cells[cid], i = ei, g = w.ground(c), o = w.neighbor(c, i), og = o ? w.ground(o) : 0;
        const a = c.pts[i].id, bb = c.pts[(i + 1) % c.n].id;
        const alt = sc.has(cid, a) || sc.has(cid, bb) || (o && (sc.has(o.id, a) || sc.has(o.id, bb)));
        const Yt = [a, bb].map((v) => sc.y(cid, v) ?? g * L);
        const Yb = [a, bb].map((v) => o ? (sc.y(o.id, v) ?? og * L) : 0);
        const spans = [];
        if (o && og < g) for (let lv = og + 1; lv <= g; lv++) {
          const sp = (kk) => { const lo = Math.min(Yb[kk], og * L), hi = Yt[kk]; let y0 = lv === og + 1 ? lo : (lv - 1) * L, y1 = lv === g ? hi : lv * L; y0 = Math.max(lo, Math.min(y0, hi)); y1 = Math.max(y0, Math.min(y1, hi)); return [y0, y1]; };
          const s0 = sp(0), s1 = sp(1);
          spans.push({ lv, a: s0.map((x) => +x.toFixed(4)), b: s1.map((x) => +x.toFixed(4)), empty: (s0[1] - s0[0] < 1e-9 && s1[1] - s1[0] < 1e-9) });
        }
        // 普通支路（tops=0）会数的块：lv 1..g 且 isRock(c,lv) 且 !solid(o,lv)
        const plain = []; for (let lv = 1; lv <= g; lv++) if (w.isRock(c, lv) && !(o && w.isSolid(o, lv))) plain.push(lv);
        rows.push({
          k, cid, i, g, og: og, n: [c.n, o && o.n], alt, blocksOn: per.get(k) || 0,
          Yt: Yt.map((x) => +x.toFixed(4)), Yb: Yb.map((x) => +x.toFixed(4)), spans, plain,
          oid: o && o.id, oSolidUpTo: o ? [1, 2, 3, 4, 5, 6].filter((lv) => w.isSolid(o, lv)) : [],
          cRockLv: [1, 2, 3, 4, 5, 6].filter((lv) => w.isRock(c, lv)),
          cSolidLv: [1, 2, 3, 4, 5, 6].filter((lv) => w.isSolid(c, lv)),
        });
      }
      return rows;
    }, KEYS[grid]);
  }
  console.log(JSON.stringify(out, null, 1));
  await b.close();
})();
