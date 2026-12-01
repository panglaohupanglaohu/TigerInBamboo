// r342 只读诊断：柱的 4 条边，edgeAt(a,b,3,0.5) 到底读的是哪条边的 EM。
// 用法：NODE_PATH=/tmp/pw-shim:/Users/panglaohu/Downloads/TigerInBamboo/REA-agent/node_modules \
//   node tools/probe-edgeat-r342.cjs
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  try {
    await p.goto('http://localhost:8769/overhang.html');
    await p.waitForFunction(() => window.overhangReview?.api?.gridKind === 'mixed', null, { polling: 150, timeout: 60000 });
    await p.waitForFunction(() => !!window.__overhangRow, null, { polling: 150, timeout: 60000 });
    const row = await p.evaluate(() => window.__overhangRow());
    console.log('--- rowCheck ---');
    console.log(JSON.stringify(row, null, 1));
    const detail = await p.evaluate(() => {
      const { world, view } = window.overhangReview.api;
      const shape = view.worldMesh.shape;
      const c = world.cells[window.overhangReview.pillar];
      const r3 = (p) => +Math.hypot(p[0] - c.cx, p[1] - c.cz).toFixed(3);
      const az = (p) => +(Math.atan2(p[1] - c.cz, p[0] - c.cx) * 180 / Math.PI).toFixed(1);
      const ring = c.pts.map(q => shape.at(q, 3));
      const rows = [];
      for (let i = 0; i < c.n; i++) {
        const a = c.pts[i], bb = c.pts[(i + 1) % c.n];
        const A = shape.at(a, 3), B = shape.at(bb, 3);
        const M = shape.edgeAt(a.id, bb.id, 3, 0.5);
        const EM = shape.edgeMid(a.id, bb.id, 3);
        // 四条边各自的 EM（按格角顺序），用来判「返回的是哪条边的 M」
        const allEM = [];
        for (let k = 0; k < c.n; k++) {
          const x = c.pts[k], y = c.pts[(k + 1) % c.n];
          const m = shape.edgeMid(x.id, y.id, 3);
          allEM.push({ k, m: m ? m.map(v => +v.toFixed(3)) : null, r: m ? r3(m) : null, az: m ? az(m) : null });
        }
        // M 落在哪条边的「手算期望」上：逐条边算 (prev+23A+23B+next)/48，比距离
        const exp = [];
        for (let k = 0; k < c.n; k++) {
          const A2 = ring[k], B2 = ring[(k + 1) % c.n];
          const pv = ring[(k + c.n - 1) % c.n], nx = ring[(k + 2) % c.n];
          const e = [0, 1].map(j => (pv[j] + 23 * A2[j] + 23 * B2[j] + nx[j]) / 48);
          exp.push({ k, e: e.map(v => +v.toFixed(3)), d: +Math.hypot(M[0] - e[0], M[1] - e[1]).toFixed(4) });
        }
        rows.push({
          i, aId: a.id, bId: bb.id,
          A: A.map(v => +v.toFixed(3)), B: B.map(v => +v.toFixed(3)),
          M: M.map(v => +v.toFixed(3)), EM: EM ? EM.map(v => +v.toFixed(3)) : null,
          M_eq_EM: EM ? +Math.hypot(M[0] - EM[0], M[1] - EM[1]).toFixed(6) : null,
          rM: r3(M), azM: az(M), rA: r3(A), rB: r3(B), azA: az(A), azB: az(B),
          allEM, bestExpEdge: exp.slice().sort((x, y) => x.d - y.d)[0],
        });
      }
      return { cx: +c.cx.toFixed(3), cz: +c.cz.toFixed(3), n: c.n, mode: shape.mode, rows };
    });
    console.log('--- edge/EM detail ---');
    console.log(JSON.stringify(detail, null, 1));
  } finally { await b.close(); errs.length && console.error('ERRORS', errs); }
})().catch(e => { console.error(e); process.exit(1); });
