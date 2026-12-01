// r387 · 地被丛实例上限的**预算标定**（只读探针，不改 src 行为）
// 959530111187013632 的缺口：`max.tufts = 5000` 被顶满后旧实现按遍历序砍尾（尾部区域秃掉）。
// 本探针量三件事，用来决定「抬上限」还是「维持上限 + 等距抽稀」：
//   ① 需求（tuftDemand）与实画（tuftDrawn）、抽稀比；
//   ② 每帧渲染成本：全开 vs 只藏草层（差分 = 草层自己的一帧成本），三档上限各量一次；
//   ③ 堆占用（performance.memory）。
// 用法：NODE_PATH=/tmp/pw-shim:<REA-agent>/node_modules node tools/probe-tuft-budget-r387.cjs
const { chromium } = require('playwright');
const fs = require('fs');

const CAPS = [5000, 8000, 9200, 12000];

(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--enable-precise-memory-info'],
  });
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const out = { caps: CAPS, reports: [], errors };
  try {
    await p.goto('http://localhost:8769/level-flora.html');
    for (const grid of ['quad', 'mixed']) {
      for (const cap of CAPS) {
        // 直接改 iframe 的 src：把上限旋钮透传给内页（view.js 的 ?tuftMax=）
        await p.evaluate(({ grid, cap }) => {
          const f = document.querySelector('iframe');
          f.src = `index.html?scene=terrain&grid=${grid}&tuftMax=${cap}`;
        }, { grid, cap });
        await p.waitForFunction(
          () => document.querySelector('iframe')?.contentWindow?.rea?.view?.vegetation?.stats?.tuftDemand > 0,
          null, { timeout: 180000 },
        );
        const r = await p.evaluate(async () => {
          const f = document.querySelector('iframe');
          const w = f.contentWindow, v = w.rea.view.vegetation, R = w.rea.view.renderer, S = w.rea.view.scene, C = w.rea.view.camera;
          const s = v.stats;
          const frame = (n) => { const t0 = performance.now(); for (let i = 0; i < n; i++) R.render(S, C); return (performance.now() - t0) / n; };
          frame(3);                                         // 预热
          const full = frame(12);
          const tv = v.tufts.visible, fv = v.flowers.visible;
          v.tufts.visible = false; v.flowers.visible = false; frame(2);
          const noGrass = frame(12);
          v.tufts.visible = tv; v.flowers.visible = fv;
          return {
            demand: s.tuftDemand, drawn: s.tuftDrawn, stride: s.tuftStride, dropped: s.tuftDropped,
            clumps: s.clumps, byKind: s.byKind,
            msFull: +full.toFixed(2), msNoGrass: +noGrass.toFixed(2), msGrassLayer: +(full - noGrass).toFixed(2),
            heapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1),
          };
        });
        out.reports.push({ grid, cap, ...r });
        console.log(grid, cap, JSON.stringify(r));
      }
    }
  } finally {
    await b.close();
  }
  fs.writeFileSync('artifacts/coverage/tuft-budget-r387.json', JSON.stringify(out, null, 2));
  if (out.errors.length) { console.error('page errors', out.errors); process.exit(1); }
})();
