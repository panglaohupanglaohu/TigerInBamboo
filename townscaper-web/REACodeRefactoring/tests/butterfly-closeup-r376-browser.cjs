// 1273520600221433857 · r376 量法落地：把「蝶绕落点」在运行时量成**角速度(rad/s) + 绕行半径(px)**，
// 与片内用 tools/probe-butterfly-r376*.py 量出的同量对照（角速度与像素尺度无关，可直接比）。
//
// 口径 231：本机 swiftshader 只有 ~4.5fps，真实 rAF 步进的 dt 会被 decor.update 里的 min(dt,0.05) 钳住
//           ⇒ 用墙钟秒算角速度会低 4–5 倍。改为**显式步进 d.update(1/60)**，角速度按步进模拟秒算。
const { chromium } = require('playwright');

(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const p = await b.newPage({ viewport: { width: 900, height: 900 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !m.location().url.endsWith('/favicon.ico')) errors.push(m.text()); });
  try {
    await p.goto('http://127.0.0.1:8769/index.html?scene=town&grid=quad');
    await p.waitForFunction(() => window.rea?.view?.decor?.bugs?.length > 1, null, { timeout: 60000 });
    await p.waitForTimeout(1200);

    const r = await p.evaluate(() => {
      const v = rea.view, d = v.decor, bug = d.bugs[0], s = bug.spot;
      // 口径 227：app.onFrame 会重摆相机 ⇒ 取景每步之后压回去
      const aim = () => { v.target.set(s.x, s.y + 0.15, s.z); v.yaw = 0.7; v.pitch = 1.15; v.distance = 2.4; v.updateCamera(); };
      aim();
      const W = 900, H = 900;
      const proj = (q0) => { const q = q0.clone().project(v.camera); return [(q.x * 0.5 + 0.5) * W, (-q.y * 0.5 + 0.5) * H]; };
      const N = 300, dt = 1 / 60;
      const pts = [], dSpot = [];
      const spots = new Set();
      for (let i = 0; i < N; i++) {
        d.update(dt);
        aim();
        pts.push(proj(bug.pos));
        dSpot.push(Math.hypot(bug.pos.x - bug.spot.x, bug.pos.z - bug.spot.z));
        spots.add(bug.spot.x.toFixed(3) + ':' + bug.spot.z.toFixed(3));
      }
      const n = pts.length;
      let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, sxz = 0, syz = 0, sz = 0;
      for (const [x, y] of pts) { const z = x * x + y * y; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; sxz += x * z; syz += y * z; sz += z; }
      const A = [[2 * sxx, 2 * sxy, sx, sxz], [2 * sxy, 2 * syy, sy, syz], [2 * sx, 2 * sy, n, sz]];
      for (let i = 0; i < 3; i++) {
        let piv = i;
        for (let k = i + 1; k < 3; k++) if (Math.abs(A[k][i]) > Math.abs(A[piv][i])) piv = k;
        [A[i], A[piv]] = [A[piv], A[i]];
        const dd0 = A[i][i] || 1e-9;
        for (let j = i; j < 4; j++) A[i][j] /= dd0;
        for (let k = 0; k < 3; k++) if (k !== i) { const f = A[k][i]; for (let j = i; j < 4; j++) A[k][j] -= f * A[i][j]; }
      }
      const cx = A[0][3], cy = A[1][3], c0 = A[2][3];
      const rad = Math.sqrt(Math.max(0, c0 + cx * cx + cy * cy));
      let prev = Math.atan2(pts[0][1] - cy, pts[0][0] - cx), travel = 0;
      for (let i = 1; i < n; i++) {
        const a = Math.atan2(pts[i][1] - cy, pts[i][0] - cx);
        let dd = a - prev;
        while (dd > Math.PI) dd -= 2 * Math.PI;
        while (dd < -Math.PI) dd += 2 * Math.PI;
        travel += dd; prev = a;
      }
      const err = pts.reduce((acc, [x, y]) => acc + Math.abs(Math.hypot(x - cx, y - cy) - rad), 0) / n;
      return {
        steps: N, simSeconds: +(N * dt).toFixed(2),
        radPx: +rad.toFixed(1), fitErrPx: +err.toFixed(2),
        omega: +(Math.abs(travel) / (N * dt)).toFixed(2),
        spotSwitches: spots.size - 1,
        distToSpot: { min: +Math.min(...dSpot).toFixed(3), mean: +(dSpot.reduce((a, b2) => a + b2, 0) / n).toFixed(3), max: +Math.max(...dSpot).toFixed(3) },
        radWU: +bug.rad.toFixed(3),
      };
    });
    console.log('运行时蝶（1 号）：', JSON.stringify(r));

    await p.screenshot({ path: 'artifacts/coverage/butterfly-closeup-r376.png' });
    await p.waitForTimeout(2500);
    await p.screenshot({ path: 'artifacts/coverage/butterfly-closeup-r376b.png' });
    if (errors.length) { console.log('CONSOLE ERRORS', errors.slice(0, 5)); process.exitCode = 1; }
    else console.log('PASS butterfly closeup r376');
  } finally {
    await b.close();
  }
})();
