// 1447483550257799171 / 1579474420749725696 · 线稿「层理线」必须落在真正发出的崖面上
//
// r356 之前：`rec.walls[].q` 只记四角，而陡崖墙面是按 `shape.edgeAt` 横分 3 列（A→M→B）发出的
// ⇒ surfaceSegments 把层理画成直弦，偏离真实沿口 p50 0.0012 / p90 0.0127 / max 0.0261 wu（≤5.2% 层高）。
// 本轮让 terrainmesh 另记 `rq`（上下两行三点折线），surfaceSegments 默认按它画（每行两段），
// `chord: true` 保留旧口径做 A/B。
//
// 断言（都对着世界网格的**顶点缓冲**核，不靠实现自我声明）：
//   1) 默认档每条线段两端都在世界网格顶点里（2e-6 内）—— 线是发出去的，不是插值出来的；
//   2) chord 档同样过（四角本来就是顶点），但层理中点被跳过 ⇒ 段数比默认档少；
//   3) 弦-弯差可量测：p50>0.001、max>0.015；
//   4) 竖棱不需要中点：角列在层间线性（偏离 < 1e-6）—— 这条把 r355 记的「竖棱也浮在曲面外」判掉。
//
// 用法：
//   NODE_PATH=/tmp/pw-shim:/Users/panglaohu/Downloads/TigerInBamboo/REA-agent/node_modules \
//     node tests/terrain-strata-surface-browser.cjs
const { chromium } = require('playwright'), assert = require('node:assert/strict');

(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const p = await b.newPage({ viewport: { width: 1100, height: 800 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !m.location().url.endsWith('/favicon.ico')) errs.push(m.text()); });
  try {
    await p.goto('http://127.0.0.1:8769/terrain-r55.html?grid=mixed&collide=1&tops=0');
    await p.waitForFunction(() => window.__r55?.walls?.quads > 0, null, { timeout: 120000 });

    const r = await p.evaluate(async () => {
      const f = document.querySelector('#scene');
      const TS = await f.contentWindow.eval("import('/src/terrain/terrain-strokes-c09.js')");
      const rea = f.contentWindow.rea;
      const w = rea.world, surf = w.terrainSurface, L = rea.view.levelHeight;
      const pos = rea.view.worldMesh.geometry.attributes.position;

      // 顶点缓冲是 Float32，记录值是 float64 ⇒ 1e-2 桶 + 2e-6 距离判等
      const bucket = new Map();
      for (let i = 0; i < pos.count; i++) {
        const k = `${Math.floor(pos.getX(i) * 100)}|${Math.floor(pos.getY(i) * 100)}|${Math.floor(pos.getZ(i) * 100)}`;
        if (!bucket.has(k)) bucket.set(k, []);
        bucket.get(k).push([pos.getX(i), pos.getY(i), pos.getZ(i)]);
      }
      const hasVert = (q) => {
        const bx = Math.floor(q[0] * 100), by = Math.floor(q[1] * 100), bz = Math.floor(q[2] * 100);
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
          const list = bucket.get(`${bx + dx}|${by + dy}|${bz + dz}`);
          if (!list) continue;
          for (const v of list) if (Math.abs(v[0] - q[0]) < 2e-6 && Math.abs(v[1] - q[1]) < 2e-6 && Math.abs(v[2] - q[2]) < 2e-6) return true;
        }
        return false;
      };
      const pct = (arr, q) => { const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))] || 0; };
      const off = (segs) => segs.filter(([a, c]) => !hasVert(a) || !hasVert(c));

      const bent = TS.surfaceSegments(surf, { rims: false });
      const chord = TS.surfaceSegments(surf, { rims: false, chord: true });

      // 弦-弯差：每面曲面墙的上下两行，其中点 M 到弦（q[0]→q[1] / q[3]→q[2]）的距离
      const sag = [];
      for (const wq of surf.walls) {
        if (!wq.rq) continue;
        const [A, B, , D] = wq.q, [r0, r1] = wq.rq;
        const dLine = (P, U, V) => {
          const ux = V[0] - U[0], uz = V[2] - U[2], len = Math.hypot(ux, uz) || 1e-9;
          return Math.abs(ux * (U[2] - P[2]) - uz * (U[0] - P[0])) / len;
        };
        sag.push(dLine(r0[1], A, B), dLine(r1[1], D, wq.q[2]));
      }
      // 竖棱：画出来的角列在层中点处 vs 两端连线（判断「竖棱要不要也记中点」）
      const colSag = [];
      const shape = rea.view.worldMesh.shape;
      for (const wq of surf.walls) {
        if (!wq.rq || !shape?.edgeAt) continue;
        const c = w.cells[wq.cell], a = c.pts[wq.edge], bb = c.pts[(wq.edge + 1) % c.n], lv = wq.lv;
        for (const t of [0, 1]) {
          const P0 = shape.edgeAt(a.id, bb.id, lv - 1, t), P2 = shape.edgeAt(a.id, bb.id, lv, t), PM = shape.edgeAt(a.id, bb.id, lv - 0.5, t);
          colSag.push(Math.hypot(PM[0] - (P0[0] + P2[0]) / 2, PM[1] - (P0[1] + P2[1]) / 2));
        }
      }
      return {
        walls: surf.walls.length, withCurve: surf.walls.filter((x) => x.rq).length, L,
        bentSegs: bent.length, chordSegs: chord.length,
        offBent: off(bent).length, offChord: off(chord).length,
        sag: { n: sag.length, p50: +pct(sag, 0.5).toFixed(6), p90: +pct(sag, 0.9).toFixed(6), max: +Math.max(0, ...sag).toFixed(6) },
        colSagMax: +Math.max(0, ...colSag).toFixed(9),
        verts: pos.count,
      };
    });

    assert.ok(r.walls > 500, `墙数 ${r.walls}`);
    assert.ok(r.withCurve > 400, `记录曲线的墙 ${r.withCurve}/${r.walls}`);
    // 1) 端点全在发出的顶点里
    assert.equal(r.offBent, 0, `默认档有 ${r.offBent} 条线段端点不在世界网格顶点里`);
    assert.equal(r.offChord, 0, `chord 档有 ${r.offChord} 条线段端点不在世界网格顶点里`);
    // 2) 默认档每面曲面墙 2 行 × 2 段 = 4 条层理（旧口径 2 条）
    assert.ok(r.bentSegs > r.chordSegs * 1.5, `默认档段数 ${r.bentSegs} 未明显多于 chord 档 ${r.chordSegs}`);
    // 3) 弦-弯差必须可量测
    assert.ok(r.sag.p50 > 0.001 && r.sag.max > 0.015, `弦-弯差 p50 ${r.sag.p50} / max ${r.sag.max} 太小，量具失效`);
    // 4) 竖棱：角列线性 ⇒ 不需要中点（< 1e-6 是 float32 顶点缓冲的解析误差）
    assert.ok(r.colSagMax < 1e-6, `角列中点偏离两端连线 ${r.colSagMax} 非零 ⇒ 竖棱也要记中点`);
    assert.equal(errs.length, 0, `console/page errors: ${errs.slice(0, 2).join(' | ')}`);
    console.log(JSON.stringify(r, null, 1));
    console.log('PASS terrain-strata-surface');
  } finally {
    await b.close();
  }
})();
