// probe-cage-at-r346.cjs —— 第 346 轮：量 `shape.at` 的层间曲线到底"弯多少"，用来给
// tests/cage-browser.cjs 那条过期断言（要求分数层"线性插值误差 < 1e-9"）定新判据。
// 只读，不改 World 状态。
const { chromium } = require('playwright');
const BASE = 'http://localhost:8769';
(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  const out = {};
  try {
    for (const grid of ['mixed', 'quad']) {
      await p.goto(BASE + '/cage.html');
      if (grid === 'quad') await p.selectOption('#grid', grid);
      await p.waitForFunction(() => window.cageReview?.api.gridKind === document.querySelector('#grid').value);
      out[grid] = await p.evaluate(() => {
        const { api, cell, shape } = window.cageReview;
        const { view } = api;
        const ground = api.world.ground(cell), L = api.L ?? (ground / Math.max(1, api.slices - 1));
        // ① 分数层线性残差（旧断言量的就是这个）
        let lin = 0, linAt = null, n = 0;
        for (let j = 0; j <= 100; j++) {
          const level = ground * j / 100, lo = Math.floor(level), hi = Math.ceil(level), t = level - lo;
          for (const q of cell.pts) {
            const a = shape.at(q, lo), bb = shape.at(q, hi), m = shape.at(q, level);
            const e = Math.hypot(m[0] - a[0] - (bb[0] - a[0]) * t, m[1] - a[1] - (bb[1] - a[1]) * t);
            if (e > lin) { lin = e; linAt = { j, vid: q.id, level }; }
            n++;
          }
        }
        // ② 整数切面：at() 是否精确穿过存好的切面（Catmull-Rom 端点应逐位命中）
        let intErr = 0;
        for (let s = 0; s <= Math.round(ground); s++) {
          for (const q of cell.pts) {
            const a = shape.at(q, s), c = shape.at(q, s + 0.0);
            intErr = Math.max(intErr, Math.hypot(a[0] - c[0], a[1] - c[1]));
          }
        }
        // ③ 整数层 vs 半层：半层相对两端的横向位移（"弯"的直观量，>0 即非线性）
        let half = 0, halfAt = null;
        for (let s = 0; s < Math.round(ground); s++) {
          for (const q of cell.pts) {
            const a = shape.at(q, s), c = shape.at(q, s + 1), m = shape.at(q, s + 0.5);
            const e = Math.hypot(m[0] - (a[0] + c[0]) / 2, m[1] - (a[1] + c[1]) / 2);
            if (e > half) { half = e; halfAt = { s, vid: q.id }; }
          }
        }
        // ④ continuous vs legacy 两张网
        const original = shape.at;
        view.worldMesh.invalidate(); view.render(0);
        const cont = Float32Array.from(view.worldMesh.geometry.attributes.position.array);
        shape.continuous = false;
        view.worldMesh.invalidate(); view.render(0);
        const leg = Array.from(view.worldMesh.geometry.attributes.position.array);
        shape.continuous = true; shape.at = original;
        view.worldMesh.invalidate(); view.render(0);
        let gerr = 0, gIdx = -1, dy = 0;
        const verts = leg.length / 3;
        for (let i = 0; i < leg.length; i++) {
          const d = Math.abs(leg[i] - cont[i]);
          if (d > gerr) { gerr = d; gIdx = i; }
          if (i % 3 === 1) dy = Math.max(dy, d);
        }
        return {
          grid: api.gridKind, ground, slices: api.slices, L,
          linearResidual: lin, linearAt: linAt, samples: n,
          integerSliceErr: intErr,
          halfLayerDev: half, halfAt,
          geometryError: gerr, geometryAt: gIdx >= 0 ? (gIdx % 3) : -1,
          vertexCountEqual: cont.length === leg.length, verts,
          horizontalOnly: gerr - dy,
        };
      });
    }
    console.log(JSON.stringify(out, null, 1));
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
