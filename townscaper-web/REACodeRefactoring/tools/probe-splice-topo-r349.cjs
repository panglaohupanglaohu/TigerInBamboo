// r349 探针 3：把「只收 home 同层连通块」× R 档位铺开，量收集集的拓扑：
// 收集三角数 / 边界环数（singleLoop 只接受 1 个）/ 夹点数（一个顶点两条出边）/ 占地是否在环内。
// 用法：node tools/probe-splice-topo-r349.cjs [grid] [pick] [rot]
const { chromium } = require('/Users/panglaohu/Downloads/TigerInBamboo/REA-agent/node_modules/playwright-core');
const BASE = 'http://localhost:8769';
const grid = process.argv[2] || 'mixed';
const pick = +(process.argv[3] || 0);
const rot = +(process.argv[4] || 0.35);

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1000, height: 760 } });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.goto(`${BASE}/splice-c09.html?grid=${grid}&clean=1&mode=wire&step=6&dist=3.2&pitch=.75&pick=${pick}&rot=${rot}`);
  await page.waitForFunction(() => window.__c09ctr, null, { timeout: 45000 }).catch(() => {});
  await page.waitForTimeout(2000);
  const out = await page.evaluate(async () => {
    const r = document.getElementById('scene').contentWindow.rea;
    const w = r.world, v = r.view, shape = v.worldMesh.shape;
    const at = (p, s) => (shape ? shape.at(p, s) : [p.x, p.z]);
    const mod = await import('/src/build/splice-polygon-c09.js');
    const [cx, cz] = window.__c09ctr.ctr, g = window.__c09ctr.g;
    const P = w.spliceFootprintsC09[0].poly;
    const maxR = Math.max(...P.map((p) => Math.hypot(p[0] - cx, p[1] - cz)));
    // 同层格 + 连通块
    const lvl = new Map();
    for (const c of w.cells) if (w.ground(c) === g && !w.isSolid(c, g + 1) && !w.river?.[c.id] && !w.splicedHouses?.has(c.id)) lvl.set(c.id, c);
    let home = null;
    for (const c of w.cells) if (w.ground(c) === g && mod.pointInPoly([cx, cz], c.pts.map((p) => at(p, g)))) { home = c; break; }
    const plateau = new Set([home.id]), st = [home.id];
    while (st.length) { const id = st.pop(); for (const n of lvl.get(id)?.edgeNeighbors ?? []) if (n >= 0 && lvl.has(n) && !plateau.has(n)) { plateau.add(n); st.push(n); } }
    const rows = [];
    for (const R of [maxR + 1, maxR + 2, maxR + 3, maxR + 4, maxR + 6, maxR + 9, 99]) {
      const cells = [...plateau].map((id) => lvl.get(id)).filter((c) => Math.hypot(c.cx - cx, c.cz - cz) <= R);
      const verts = [], tris = [], vid = new Map();
      for (const c of cells) {
        const ring = c.pts.map((p) => { if (!vid.has(p.id)) { vid.set(p.id, verts.length); verts.push(at(p, g)); } return vid.get(p.id); });
        const ci = verts.length; verts.push([c.pts.reduce((s, p, i) => s + verts[ring[i]][0], 0) / c.n, c.pts.reduce((s, p, i) => s + verts[ring[i]][1], 0) / c.n]);
        for (let i = 0; i < c.n; i++) tris.push([ci, ring[i], ring[(i + 1) % c.n]]);
      }
      // 只统计「与占地重叠」的三角 + 增长一圈，再量边界（复刻 spliceFootprint 的 ok()）
      const triOver = (t) => {
        const a = verts[t[0]], b = verts[t[1]], c = verts[t[2]];
        const xs = [a[0], b[0], c[0]], zs = [a[1], b[1], c[1]];
        const bx = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
        for (const p of P) if (p[0] >= bx[0] - 1e-9 && p[0] <= bx[2] + 1e-9 && p[1] >= bx[1] - 1e-9 && p[1] <= bx[3] + 1e-9) return true;
        for (const q of [[a, b], [b, c], [c, a]]) {
          // 边与占地边相交 / 交点在 poly 内
          for (let i = 0; i < P.length; i++) {
            const p1 = P[i], p2 = P[(i + 1) % P.length];
            const s = (q[0][0] - q[1][0]) * (p1[1] - p2[1]) - (q[0][1] - q[1][1]) * (p1[0] - p2[0]);
            if (Math.abs(s) > 1e-12) {
              const t1 = ((q[0][0] - p1[0]) * (p1[1] - p2[1]) - (q[0][1] - p1[1]) * (p1[0] - p2[0])) / s;
              const t2 = ((q[0][0] - p1[0]) * (q[0][1] - q[1][1]) - (q[0][1] - p1[1]) * (q[0][0] - q[1][0])) / s;
              if (t1 >= 0 && t1 <= 1 && t2 >= 0 && t2 <= 1) return true;
            }
          }
        }
        return false;
      };
      let set = new Set();
      tris.forEach((t, ti) => { if (triOver(t)) set.add(ti); });
      const byVert = new Map(); tris.forEach((t, ti) => { for (const k of t) { if (!byVert.has(k)) byVert.set(k, []); byVert.get(k).push(ti); } });
      const bnd = () => {
        const dir = new Set();
        for (const t of set) { const [a, b, c] = tris[t]; dir.add(a + '>' + b); dir.add(b + '>' + c); dir.add(c + '>' + a); }
        const edges = [];
        for (const t of set) { const [a, b, c] = tris[t]; for (const [u, w2] of [[a, b], [b, c], [c, a]]) if (!dir.has(w2 + '>' + u)) edges.push([u, w2]); }
        return edges;
      };
      const stat = () => {
        const edges = bnd(); let pinch = 0; const next = new Map();
        for (const [u, v2] of edges) { if (next.has(u)) pinch++; else next.set(u, v2); }
        return { edges: edges.length, pinch, next };
      };
      let s = stat(), grow = 0;
      while ((s.pinch > 0 || s.edges === 0) && grow < 6) { grow++; const add = new Set(set); for (const t of set) for (const k of tris[t]) for (const u of byVert.get(k)) add.add(u); set = add; s = stat(); }
      rows.push({ R: +R.toFixed(2), cells: cells.length, tris: set.size, boundaryEdges: s.edges, pinch: s.pinch, grow, maxR: +maxR.toFixed(2) });
    }
    return { grid: location.search, g, plateau: plateau.size, rows };
  });
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
})().catch((e) => { console.error('PROBE FAIL', e.message); process.exit(1); });
