// r356 只读探针：`rec.walls[].q` 记的是「四角」，而实际画出来的崖面是
// 「沿 edgeAt 横分 3 列（A→M→B）× 纵分 2 行（lv-1 → lv-0.5 → lv）」的曲面。
// `surfaceSegments()` 只用 q 的四角连线 ⇒ 层理线是弦、竖棱线是直竖段。
// 这里量两件事（都不改任何东西）：
//   1) 记录语义：q 的四角是否逐位等于 `shape.at(a/b, lv-1/lv)` 的 (x,y,z)；
//   2) 弦-弯差：层理线（水平弦）与竖棱线（竖直线段）各自偏离画出来的曲面多少。
//
// 用法：
//   NODE_PATH=/tmp/pw-shim:/Users/panglaohu/Downloads/TigerInBamboo/REA-agent/node_modules \
//     node tools/probe-walls-chord-r356.cjs [quad|mixed]
const { chromium } = require('playwright');

const grid = (process.argv[2] || 'mixed').match(/^(quad|mixed|tri)$/) ? process.argv[2] : 'mixed';
const url = `http://127.0.0.1:8769/terrain-r55.html?grid=${grid}&soft=1&softrelax=1&collide=1&tops=0`;

(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const p = await b.newPage({ viewport: { width: 1100, height: 800 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(url);
  await p.waitForFunction(() => window.__r55 && window.__r55.walls, null, { timeout: 120000 });
  const out = await p.evaluate((gridName) => {
    const f = document.querySelector('#scene');
    const r = f.contentWindow.rea, w = r.world, shape = r.view.worldMesh.shape;
    const surf = w.terrainSurface, L = r.view.levelHeight;
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const d2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const pct = (arr, q) => { if (!arr.length) return 0; const s = [...arr].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };

    // 1) q 语义核对：q[0]=a@lv-1, q[1]=b@lv-1, q[2]=b@lv, q[3]=a@lv
    let qMismatch = 0, qChecked = 0, worstQ = 0;
    // 2) 弦-弯差（只量陡崖支路：未被软坡焊过的格边；软坡支路画的就是直 quad，本身逐位相等）
    const stratum = [], vertical = [];
    // 3) 记录 vs 发出的几何：面积、以及「记录面（碰撞用）离画出曲面多远」
    let chordArea = 0, drawnArea = 0, worstFace = 0, faceN = 0;
    const tri = (P, Q, R) => {
      const ux = Q[0] - P[0], uy = Q[1] - P[1], uz = Q[2] - P[2];
      const vx = R[0] - P[0], vy = R[1] - P[1], vz = R[2] - P[2];
      const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
      return 0.5 * Math.hypot(cx, cy, cz);
    };
    const quadArea = (A, B, C, D) => tri(A, B, C) + tri(A, C, D);
    const byEdge = new Map();
    for (const wq of surf.walls) {
      const k = wq.cell + ':' + wq.edge;
      if (!byEdge.has(k)) byEdge.set(k, []);
      byEdge.get(k).push(wq);
    }
    const softWalls = surf.walls.filter((x) => x.fill).length;
    for (const [k, list] of byEdge) {
      const [cid, ei] = k.split(':').map(Number);
      const c = w.cells[cid];
      if (!c) continue;
      const a = c.pts[ei], bb = c.pts[(ei + 1) % c.n];
      const g = w.ground(c);
      // 软坡/填充墙：q 四角就等画出来的 quad，跳过弦-弯量具（不由 edgeAt 细分）
      const softish = list.length && (list[0].fill || w.softTops);
      for (const wq of list) {
        const lv = wq.lv;
        const [pA] = [shape.at(a, lv - 1)], [pB] = [shape.at(bb, lv - 1)];
        const [pAt] = [shape.at(a, lv)], [pBt] = [shape.at(bb, lv)];
        // q 语义
        const exp = [[pA[0], (lv - 1) * L, pA[1]], [pB[0], (lv - 1) * L, pB[1]], [pBt[0], lv * L, pBt[1]], [pAt[0], lv * L, pAt[1]]];
        let worst = 0;
        for (let i = 0; i < 4; i++) worst = Math.max(worst, Math.hypot(wq.q[i][0] - exp[i][0], wq.q[i][1] - exp[i][1], wq.q[i][2] - exp[i][2]));
        qChecked++; worstQ = Math.max(worstQ, worst);
        if (worst > 1e-6) qMismatch++;
        if (softish) continue;
        // 记录面（q 弦 quad）面积 vs 真正发出的 2 列 × 2 行曲面面积
        {
          const y0 = (lv - 1) * L, ym = (lv - 0.5) * L, y1 = lv * L;
          const eAt = (t, s) => shape.edgeAt ? shape.edgeAt(a.id, bb.id, s, t) : (t < 0.5 ? shape.at(a, s) : shape.at(bb, s));
          const row = (s, y) => [0, 0.5, 1].map((t) => { const [x, z] = eAt(t, s); return [x, y, z]; });
          const r0 = row(lv - 1, y0), rm = row(lv - 0.5, ym), r1 = row(lv, y1);
          for (let cc = 0; cc < 2; cc++) {
            drawnArea += quadArea(r0[cc], r0[cc + 1], rm[cc + 1], rm[cc]);
            drawnArea += quadArea(rm[cc], rm[cc + 1], r1[cc + 1], r1[cc]);
          }
          const [A2, B2, C2, D2] = wq.q;
          chordArea += quadArea(A2, B2, C2, D2);
          // 记录面（碰撞用，双线性 quad）在 (u=0.5, v=0.5) 处的点 vs 画出来的曲面中点 rm[1]
          const bl = [0, 1, 2].map((k) => 0.25 * (A2[k] + B2[k] + C2[k] + D2[k]));
          worstFace = Math.max(worstFace, Math.hypot(bl[0] - rm[1][0], bl[1] - rm[1][1], bl[2] - rm[1][2]));
          faceN++;
        }
        // 层理：底沿与顶沿两条水平线，画出来的是 A→M→B（M = edgeAt(t=0.5)）
        for (const s of [lv - 1, lv]) {
          const A = shape.at(a, s), B2 = shape.at(bb, s);
          const M = shape.edgeAt ? shape.edgeAt(a.id, bb.id, s, 0.5) : mid(A, B2);
          stratum.push(d2(M, mid(A, B2)));
        }
        // 竖棱：画出来的是 A(lv-1) → A(lv-0.5) → A(lv)
        for (const pt of [a, bb]) {
          const P0 = shape.at(pt, lv - 1), P2 = shape.at(pt, lv);
          const P1 = shape.continuous ? shape.at(pt, lv - 0.5) : mid(P0, P2);
          vertical.push(d2(P1, mid(P0, P2)));
        }
      }
    }
    const land = w.cells.filter((c) => w.ground(c) > 0).length;
    const span = land ? Math.sqrt(land) : 1;
    return {
      grid: gridName,
      walls: surf.walls.length, edges: byEdge.size, fillQuads: softWalls,
      softTops: !!w.softTops, land, L,
      q: { checked: qChecked, mismatch: qMismatch, worst: +worstQ.toFixed(9) },
      stratum: { n: stratum.length, p50: +pct(stratum, 0.5).toFixed(6), p90: +pct(stratum, 0.9).toFixed(6), max: +Math.max(0, ...stratum).toFixed(6) },
      vertical: { n: vertical.length, p50: +pct(vertical, 0.5).toFixed(6), p90: +pct(vertical, 0.9).toFixed(6), max: +Math.max(0, ...vertical).toFixed(6) },
      face: { quads: faceN, worst: +worstFace.toFixed(6), chordArea: +chordArea.toFixed(4), drawnArea: +drawnArea.toFixed(4), underPct: +(100 * (1 - chordArea / Math.max(1e-9, drawnArea))).toFixed(2) },
      shapeContinuous: !!shape?.continuous,
      islandSpan: +span.toFixed(1),
    };
  }, grid);
  console.log(JSON.stringify({ ...out, pageErrors: errs.slice(0, 3) }, null, 1));
  await b.close();
})();
