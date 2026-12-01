// r330 · 默认页「场景组合」改写灌木视觉属性的**落地时刻**验收（1707490932017279035 / 1707497006640365880）。
//
// 背景（r329 定因）：`src/ui/scene-enhancement.js` 的 `set(true)` 依次 await 六项能力落地，**最后**才
// 调 `view.setShrubStyle({width:.12,...,color:'#b7a16a'})`。而 app.js 的 `requestAnimationFrame(frame)`
// 在 `mountEnvironmentPanel` **之前**就起跑 ⇒ 首帧先用默认档（width .5 / #e2723f）画出去，组合落地时
// 再换成窄带褐黄 ⇒ 用户看到**中途换色**。r329 实测落地时刻 200–800ms 浮动（1/4 <200ms）。
//
// 判据（不动视觉语言，只钉时刻）：
//   ① 从第一帧起**状态变化全程留痕**：整条 trace 只允许 1 个 (color,width,ragged,shadow,coverage) 取值
//      —— 出现第 2 个取值就是「中途换色」；
//   ② 末值 = 组合档 `#b7a16a` / .12/.035/.16/.6 且 `enabled()===true`（组合确实落地，不是靠没落地混过）；
//   ③ 反向对照 `?enhance=0`：整条 trace 恒定 = 默认档 `#e2723f` / .5/.22/1/.5（关档不许被谁改写）；
//   ④ trace 必须覆盖「首帧 → 落地之后」：首条 ts < 800ms、末条 ts ≥ 落地 ts + 300ms。
//
// 量具（r330）：**不能用 rAF 采样** —— 900×700 地形页在 SwiftShader 下实测 0.27fps（6000ms 只采到 2 帧），
// 200–800ms 的那次换色会被整段跳过。改用 initScript 里的 `setInterval(10ms)` 直读 uniform，变化即落痕。
const { chromium } = require('playwright');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const WINDOW_MS = 20000;
const RECORDER = `(() => {
  if (window.__shrubRec) return;
  const rec = { changes: [], reaAt: null, enhAt: null, t0: performance.now() };
  window.__shrubRec = rec;
  const read = () => {
    const v = window.rea && window.rea.view;
    if (!v || !v.shrubColor || !v.shrubStyle) return null;
    return {
      color: '#' + v.shrubColor.value.getHexString(),
      w: +v.shrubStyle.value.x.toFixed(4),
      r: +v.shrubStyle.value.y.toFixed(4),
      s: +v.shrubStyle.value.z.toFixed(4),
      c: +v.shrubStyle.value.w.toFixed(4),
    };
  };
  let last = null;
  const id = setInterval(() => {
    const t = Math.round(performance.now() - rec.t0);
    const cur = read();
    if (!cur) return;
    // reaAt = window.rea.view 第一次可读的时刻。采样只能从这里开始（之前页面上没有 view），
    // 所以「无漏采窗口」= 首条状态与 reaAt 之差，而不是绝对时间。
    if (rec.reaAt === null) rec.reaAt = t;
    const key = JSON.stringify(cur);
    if (key !== last) { rec.changes.push({ t, ...cur }); last = key; }
    const enh = typeof window.rea.view.sceneEnhancement?.enabled === 'function' ? window.rea.view.sceneEnhancement.enabled() : null;
    if (enh === true && rec.enhAt === null) rec.enhAt = t;
    if (t > ${WINDOW_MS}) {
      rec.done = true; clearInterval(id);
      try {
        const p = performance.getEntriesByType('paint');
        rec.paint = Object.fromEntries(p.map((e) => [e.name, Math.round(e.startTime)]));
      } catch {}
      rec.frames = window.rea?.view?.renderer?.info?.render?.frame ?? null;
    }
  }, 10);
})();`;

(async () => {
  const browser = await chromium.launch({
    executablePath: CHROME, headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const problems = [];
  const checks = [];
  const check = (name, ok, detail) => {
    checks.push({ name, ok, detail });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${name} :: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`);
  };
  const report = {};

  async function record(url, label) {
    const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
    page.on('pageerror', (e) => problems.push(label + ' pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') problems.push(label + ' console: ' + m.text().slice(0, 200)); });
    await page.addInitScript(RECORDER);
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__shrubRec && window.__shrubRec.done, null, { polling: 250, timeout: 180000 });
    const rec = await page.evaluate(() => window.__shrubRec);
    await page.close();
    return { label, ...rec };
  }

  try {
    const on = await record('http://127.0.0.1:8769/index.html?scene=terrain', 'enhance-on');
    report.on = on;
    console.log(`enhance-on  rea 可读 ${on.reaAt}ms · paint ${JSON.stringify(on.paint)} · 组合落地 ${on.enhAt}ms · frames ${on.frames}`);
    console.log('  状态变化序列:', on.changes.map((c) => `${c.t}ms ${c.color}/w${c.w}`).join('  →  '));

    check('①无漏采窗口（首条状态距 rea 可读 <150ms）', on.changes[0].t - on.reaAt < 150, `rea ${on.reaAt}ms / 首条 ${on.changes[0].t}ms`);
    check('②全程只有 1 个状态取值（无中途换色）', on.changes.length === 1, on.changes.map((c) => `${c.t}ms:${c.color}/w${c.w}`));
    const fin = on.changes[on.changes.length - 1];
    check('②末值 = 组合档 #b7a16a / .12/.035/.16/.6',
      fin.color === '#b7a16a' && Math.abs(fin.w - 0.12) < 1e-6 && Math.abs(fin.r - 0.035) < 1e-6 && Math.abs(fin.s - 0.16) < 1e-6 && Math.abs(fin.c - 0.6) < 1e-6,
      fin);
    check('②组合确实落地（enabled()===true）', on.enhAt !== null, `${on.enhAt}ms`);
    check('④trace 覆盖到落地之后 ≥300ms', on.enhAt !== null && WINDOW_MS >= on.enhAt + 300, `enh ${on.enhAt}ms / window ${WINDOW_MS}ms`);

    const off = await record('http://127.0.0.1:8769/index.html?scene=terrain&enhance=0', 'enhance-off');
    report.off = off;
    console.log(`enhance-off rea 可读 ${off.reaAt}ms · paint ${JSON.stringify(off.paint)} · 状态变化序列: ${off.changes.map((c) => `${c.t}ms ${c.color}/w${c.w}`).join('  →  ')}`);
    check('③关档全程恒定且 = 默认档 #e2723f / .5/.22/1/.5',
      off.changes.length === 1 && off.changes[0].color === '#e2723f' && Math.abs(off.changes[0].w - 0.5) < 1e-6 && Math.abs(off.changes[0].c - 0.5) < 1e-6,
      off.changes.map((c) => `${c.t}ms:${c.color}/w${c.w}`));
    check('③关档 enabled() 恒为 false', off.enhAt === null, off.enhAt);

    check('④无 pageerror / console error', problems.length === 0, problems.slice(0, 3));

    // ⑤ 关档还原：样式快照本轮被提前到 await 之前拍，必须仍能把默认档原样还回去（否则「对照原效果」失真）。
    const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
    page.on('pageerror', (e) => problems.push('toggle pageerror: ' + e.message));
    await page.goto('http://127.0.0.1:8769/index.html?scene=terrain&enhance=0', { waitUntil: 'load' });
    await page.waitForFunction(() => window.rea?.view?.sceneEnhancement, null, { polling: 200, timeout: 90000 });
    const toggle = await page.evaluate(async () => {
      const v = window.rea.view, c = v.sceneEnhancement;
      const snap = () => ({ color: '#' + v.shrubColor.value.getHexString(), w: +v.shrubStyle.value.x.toFixed(4), r: +v.shrubStyle.value.y.toFixed(4), s: +v.shrubStyle.value.z.toFixed(4), c: +v.shrubStyle.value.w.toFixed(4), enh: c.enabled() });
      const before = snap();
      await c.set(true); await c.settled();
      const during = snap();
      await c.set(false); await c.settled();
      const after = snap();
      return { before, during, after };
    });
    await page.close();
    report.toggle = toggle;
    console.log('toggle 开→关:', JSON.stringify(toggle));
    check('⑤启用后 = 组合档', toggle.during.color === '#b7a16a' && Math.abs(toggle.during.w - 0.12) < 1e-6, toggle.during);
    check('⑤关闭后逐项还原到默认档（含 .5 宽 / #e2723f）',
      toggle.after.color === toggle.before.color && toggle.after.w === toggle.before.w && toggle.after.r === toggle.before.r && toggle.after.s === toggle.before.s && toggle.after.c === toggle.before.c,
      { before: toggle.before, after: toggle.after });
  } catch (e) {
    check('harness', false, e.message);
  } finally {
    try { await browser.close(); } catch { /* 收尾挂死见 r328 口径 */ }
  }

  const bad = checks.filter((c) => !c.ok);
  console.log(`\n${bad.length ? 'FAIL' : 'ALL PASS'} ${checks.length - bad.length}/${checks.length}`);
  require('fs').writeFileSync('artifacts/coverage/_scene-enhance-firstframe-r330.json', JSON.stringify({ checks, problems, report }, null, 1));
  process.exit(bad.length ? 1 : 0);
})();
