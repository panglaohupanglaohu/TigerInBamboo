// r324：验 `setDebug('shrubtex', false)` 为什么在真页上「有时不生效」——
// 读回 shrubOn 的值、隔 0.2/1/3 秒再看一次，并打印 debugState 记录。
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  try {
    for (const q of ['?scene=fusion&punch=0', '?scene=town&punch=0']) {
      const p = await b.newPage({ viewport: { width: 900, height: 600 } });
      await p.goto('http://localhost:8769/index.html' + q, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await p.waitForFunction(() => window.rea?.view?.worldMesh?.geometry?.attributes?.aField?.count > 0, null, { polling: 100, timeout: 60000 });
      const r = await p.evaluate(async () => {
        const v = window.rea.view;
        const t = [];
        const read = (tag) => t.push({ tag, shrubOn: v.shrubOn.value, dbg: v.debugState?.shrubtex ?? null, ver: window.rea.world.version });
        read('open');
        v.setDebug('shrubtex', false); read('after-false');
        await new Promise((r2) => setTimeout(r2, 200)); read('t+0.2');
        await new Promise((r2) => setTimeout(r2, 800)); read('t+1.0');
        await new Promise((r2) => setTimeout(r2, 2000)); read('t+3.0');
        // 再强制一次，看第二次是否粘住
        v.setDebug('shrubtex', false); read('force-false');
        await new Promise((r2) => setTimeout(r2, 2000)); read('force+2.0');
        // 环境面板复选框的初始状态（页面一开面板是不是勾着）
        const chk = document.querySelector('#dbg-shrubtex, [data-dbg="shrubtex"], input[name="shrubtex"]');
        return { t, hasPanelToggle: !!chk, checked: chk ? chk.checked : null };
      });
      console.log(q, JSON.stringify(r));
      await p.close();
    }
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
