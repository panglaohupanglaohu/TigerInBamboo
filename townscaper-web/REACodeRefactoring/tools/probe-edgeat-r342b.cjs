// r342 只读诊断 2：把柱四条边各自的 EM 与「四条边的手算期望中点」逐一对表（紧凑输出）。
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  try {
    await p.goto('http://localhost:8769/overhang.html');
    await p.waitForFunction(() => window.overhangReview?.api?.gridKind === 'mixed', null, { polling: 150, timeout: 60000 });
    await p.waitForFunction(() => !!window.__overhangRow, null, { polling: 150, timeout: 60000 });
    const t = await p.evaluate(() => {
      const { world, view } = window.overhangReview.api;
      const shape = view.worldMesh.shape;
      const c = world.cells[window.overhangReview.pillar];
      const az = (p) => +(Math.atan2(p[1] - c.cz, p[0] - c.cx) * 180 / Math.PI).toFixed(1);
      const r = (p) => +Math.hypot(p[0] - c.cx, p[1] - c.cz).toFixed(3);
      const ring = c.pts.map(q => shape.at(q, 3));
      const L = [];
      L.push('corners: ' + ring.map((q, k) => `c${k} az${az(q)} r${r(q)}`).join(' | '));
      const exp = [];
      for (let k = 0; k < c.n; k++) {
        const A = ring[k], B = ring[(k + 1) % c.n];
        const pv = ring[(k + c.n - 1) % c.n], nx = ring[(k + 2) % c.n];
        const e = [0, 1].map(j => (pv[j] + 23 * A[j] + 23 * B[j] + nx[j]) / 48);
        exp.push(e);
        L.push(`exp[${k}] (c${k}->c${(k + 1) % c.n}) x${e[0].toFixed(3)} z${e[1].toFixed(3)} az${az(e)} r${r(e)}`);
      }
      for (let k = 0; k < c.n; k++) {
        const a = c.pts[k], bb = c.pts[(k + 1) % c.n];
        const m = shape.edgeMid(a.id, bb.id, 3);
        const near = exp.map((e, j) => ({ j, d: Math.hypot(m[0] - e[0], m[1] - e[1]) })).sort((x, y) => x.d - y.d);
        L.push(`EM[${k}] (${a.id}->${bb.id}) x${m[0].toFixed(3)} z${m[1].toFixed(3)} az${az(m)} r${r(m)}  closest exp=${near[0].j} d=${near[0].d.toFixed(3)}  2nd=${near[1].j} d=${near[1].d.toFixed(3)}`);
      }
      // 每个角点在 rank2 邻接上的邻居（用 edgeMid 是否存在 + edgeAt 端点反推不可行）→ 直接看每角接的格
      const cellTouching = c.pts.map((q, k) => {
        const ids = [];
        for (const o of world.cells) if (o.pts.some(t2 => t2.id === q.id)) ids.push(o.id);
        return `c${k}:${ids.length}格`;
      });
      L.push('touching: ' + cellTouching.join(' '));
      return L.join('\n');
    });
    console.log(t);
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
