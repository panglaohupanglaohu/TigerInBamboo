/**
 * probe-overhang-slot-r339.cjs — 门禁红 `mixed slot blocked at level 3` 诊断
 * 只打开 overhang.html?grid=mixed，跑 __overhangSlot（只读射线扫描），不改 World。
 */
const { chromium } = require('playwright');
const fs = require('fs');

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const out = {};
  try {
    for (const kind of ['mixed', 'quad']) {
      await page.goto(`http://127.0.0.1:8769/overhang.html?grid=${kind}`, { waitUntil: 'load' });
      await page.waitForFunction(() => !!window.__overhangSlot, null, { polling: 150, timeout: 60000 });
      await page.waitForFunction(() => !!window.overhangReview?.api?.view?.mesh, null, { polling: 150, timeout: 60000 });
      const base = await page.evaluate(async () => {
        const a = await window.__overhangProbe();
        return { band: a.cavity.band, section: a.cavity.section, eaveY: a.eaveY, L: a.levelHeight, topo: a.topo };
      });
      const slot = await page.evaluate(async () => await window.__overhangSlot());
      // 反向对照：关掉「平滑形变」（回到格状几何）后同一批射线
      await page.uncheck('#smooth');
      await page.waitForTimeout(900);
      const flat = await page.evaluate(async () => await window.__overhangSlot());
      out[kind] = { base, slot, flat };
      console.log(`\n=== ${kind} === dist=${slot.dist} section=${base.section.join(' ')}`);
      console.log('band:', JSON.stringify(base.band));
      for (const r of slot.rows) {
        const mid = `L${r.level} ymid=${r.ymid} front=${JSON.stringify(r.midFront)} double=${JSON.stringify(r.midDouble)}`;
        console.log(mid);
        console.log('   scan firstHit:', r.scan.map((s) => `${s.y}:${s.first === null ? '-' : s.first}`).join(' '));
        console.log('   scan nearCnt:', r.scan.map((s) => `${s.y}:${s.near}`).join(' '));
      }
      console.log(`--- ${kind} 关平滑（格状几何） ---`);
      console.log('band:', JSON.stringify(flat.band || null));
      for (const r of flat.rows) {
        console.log(`L${r.level} front=${JSON.stringify(r.midFront)}`);
        console.log('   scan nearCnt:', r.scan.map((s) => `${s.y}:${s.near}`).join(' '));
      }
    }
    out.errs = errs;
    fs.writeFileSync('artifacts/coverage/overhang-slot-probe-r339.json', JSON.stringify(out, null, 2));
  } finally {
    await page.close().catch(() => {});
    await browser.close().catch(() => {});
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
