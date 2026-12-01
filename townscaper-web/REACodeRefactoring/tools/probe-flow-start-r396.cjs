// probe-flow-start-r396.cjs — 901842167508992000 rot 复核：why r62-flow-debug 的 `flow`(unit) 档读到全 0？
// 只读探针：开页后每 250ms 采样 battle.running / flowDef / flowT / flowLines.visible / flowCellsDrawn，
// 并在 t≈2.5s 时（与 r62 测试同一时点）开 flow 档，观察它多久才真正画出东西。
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'artifacts/coverage');

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const p = await browser.newPage({ viewport: { width: 1280, height: 760 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e.message).slice(0, 200)));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });

  const t0 = Date.now();
  await p.goto('http://127.0.0.1:8769/index.html?scene=badnorth', { waitUntil: 'load' });
  await p.waitForFunction(() => globalThis.reaView?.battle, null, { timeout: 20000 });

  const sample = () => p.evaluate(() => {
    const b = reaView.battle;
    return {
      running: !!b.running,
      paused: !!b.paused,
      t: +(b.t || 0).toFixed(2),
      flowT: +((b.flowT ?? -1)).toFixed(3),
      hasFlowDef: !!b.flowDef,
      lines: !!b.flowLines?.visible, faces: !!b.flowFaces?.visible,
      cells: b.flowCellsDrawn || 0,
      units: b.units ? b.units.length : -1,
      defUnits: b.flowDef ? (b.flowDef.sources?.length ?? -1) : -1,
    };
  });

  const rows = [];
  let turnedOn = false;
  for (let i = 0; i < 60; i++) {                 // 15s @ 250ms
    const ms = Date.now() - t0;
    if (!turnedOn && ms > 2500) { await p.evaluate(() => reaView.setDebug('flow', true)); turnedOn = true; }
    rows.push({ ms, ...(await sample()) });
    await p.waitForTimeout(250);
  }
  fs.writeFileSync(path.join(OUT, 'r396-flow-start-probe.json'), JSON.stringify({ rows, errors }, null, 1));
  // 打印转折点
  let prev = null;
  for (const r of rows) {
    const key = `${r.running}|${r.paused}|${r.hasFlowDef}|${r.lines}|${r.cells > 0}`;
    if (key !== prev) console.log(JSON.stringify(r));
    prev = key;
  }
  console.log('errors', errors.slice(0, 3));
  await browser.close();
})();
