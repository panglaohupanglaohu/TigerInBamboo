// r342 运行验收：修好后柱槽是否「可透」（正面临界）+ 全页 world 的弯边中点落位读数 + 截图。
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1200, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  try {
    await p.goto('http://localhost:8769/overhang.html');
    await p.waitForFunction(() => window.overhangReview?.api?.gridKind === 'mixed', null, { polling: 150, timeout: 60000 });
    await p.waitForTimeout(1500);
    const d = await p.evaluate(async () => {
      const { world, view } = window.overhangReview.api;
      const shape = view.worldMesh.shape;
      const et = shape.edgeTable;
      let curved = 0, bad = 0, worst = 0;
      for (let s = 2; s < shape.slices; s++) {
        for (let e = 0; e < et.E; e++) {
          const a = et.A[e], b = et.B[e];
          const M = shape.edgeMid(a, b, s); if (!M) continue;
          curved++;
          const pA = shape.at({ id: a }, s), pB = shape.at({ id: b }, s);
          const dx = pB[0] - pA[0], dz = pB[1] - pA[1], l2 = dx * dx + dz * dz;
          if (l2 < 1e-9) continue;
          const proj = ((M[0] - pA[0]) * dx + (M[1] - pA[1]) * dz) / l2;
          if (proj < 0.35 || proj > 0.65) { bad++; worst = Math.max(worst, Math.abs(proj - 0.5)); }
        }
      }
      const slot = await window.__overhangSlot();
      return { slices: shape.slices, curved, bad, worstProjDev: +worst.toFixed(3), floor: shape.contourFloor,
        guard: { guardedSlices: shape.guard.guardedSlices, minBlend: shape.guard.minBlend },
        rows3: slot.rows.filter(r => r.level <= 4).map(r => ({ level: r.level, ymid: r.ymid, dist: r.dist, midFront: r.midFront, nearAt3: r.scan.filter(k => k.y > 2.3 && k.y < 2.7).map(k => [k.y, k.first, k.near]) })) };
    });
    console.log(JSON.stringify(d, null, 1));
    await p.screenshot({ path: 'artifacts/coverage/overhang-pillar-r342.png' });
    console.log('shot artifacts/coverage/overhang-pillar-r342.png');
  } finally { await b.close(); errs.length && console.error('ERRORS', errs); }
})().catch(e => { console.error(e); process.exit(1); });
