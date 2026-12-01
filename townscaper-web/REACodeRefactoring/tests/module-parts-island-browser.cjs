/**
 * module-parts-island-browser.cjs —— 1279107097108635649（256 帧 / 10.23fps / 25.0s
 * "Here's a tour of the puzzle pieces that make up #Townscaper. To date, there are 545 of them."）
 * **整岛**口径的运行验收（第 303 轮）。
 *
 * 为什么还要一支整岛测试：r302 恢复三族签名色后，只有目录页（单块悬空摆放）有断言；
 * 片内最关键的证据段 f0146–0168 是**整岛广场**上「基座/铺地自成一族色」，单块视角下基座只在底缘露几像素，
 * 目录页断言覆盖不到。原实现也没有 URL 入口（只能点环境面板复选框），本轮补 `?modules=1` / `?parts=0` 与
 * `worldMesh.build.moduleParts / partColors` 读数，这里逐条断言。
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function decodePng(buf) {
  let pos = 8, w = 0, h = 0, colorType = 6;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.slice(pos + 8, pos + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); colorType = data[9]; }
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    pos += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : 1;
  const stride = w * bpp;
  const out = Buffer.alloc(h * stride);
  let q = 0;
  for (let y = 0; y < h; y++) {
    const f = raw[q++];
    const line = raw.slice(q, q + stride); q += stride;
    const prev = y ? out.slice((y - 1) * stride, y * stride) : Buffer.alloc(stride);
    const cur = out.slice(y * stride, (y + 1) * stride);
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0, bb = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      let v = line[i];
      if (f === 1) v += a;
      else if (f === 2) v += bb;
      else if (f === 3) v += (a + bb) >> 1;
      else if (f === 4) {
        const pp = a + bb - c, pa = Math.abs(pp - a), pb = Math.abs(pp - bb), pc = Math.abs(pp - c);
        v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? bb : c);
      }
      cur[i] = v & 255;
    }
  }
  return { w, h, bpp, data: out };
}
function imgDiff(A, B) {
  let n = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let px = 0; px < A.w * A.h; px++) {
    const i = px * A.bpp, j = px * B.bpp;
    if (Math.abs(A.data[i] - B.data[j]) + Math.abs(A.data[i + 1] - B.data[j + 1]) + Math.abs(A.data[i + 2] - B.data[j + 2]) <= 6) continue;
    n++;
    const x = px % A.w, y = Math.floor(px / A.w);
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return { n, bbox: n ? [x0, y0, x1, y1] : null };
}
const inter = (a, b) => a.filter((x) => b.includes(x));

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  let ok = 0;
  const check = (name, cond, detail) => {
    if (!cond) throw new Error(`FAIL ${name}: ${detail}`);
    ok++;
    console.log(`  PASS ${name} — ${detail}`);
  };
  p.on('pageerror', (e) => errors.push(e.message));
  const dir = path.resolve(__dirname, '../artifacts/coverage');

  const boot = async (url) => {
    for (let attempt = 0; attempt < 3; attempt++) {
      await p.goto(url, { waitUntil: 'domcontentloaded' });
      try {
        await p.waitForFunction(() => window.reaView?.worldMesh?.build?.modules > 0, null, { timeout: 90000 });
        return;
      } catch (e) {
        if (attempt === 2) throw e;
        console.log('  retry boot ' + (attempt + 1));
      }
    }
  };
  // 第 132 条：主页面有水体/云/鸟的逐帧动画，直接连拍两张不可能同像素 —— 把 render 钉成 r(0)（同一个时间轴），
  // 不是把 render 换 no-op（那样截图字节相同是假冻结）。
  const freeze = () => p.evaluate(() => {
    const v = window.reaView;
    if (v.__frozen) return;
    const r = v.render.bind(v);
    v.render = () => r(0);
    v.__frozen = true;
  });
  const settle = async () => {
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await p.waitForTimeout(300);
  };
  const shot = async () => decodePng(await p.screenshot({ type: 'png' }));
  const read = () => p.evaluate(() => {
    const b = window.reaView.worldMesh.build;
    return { modules: b.modules, parts: b.moduleParts, colors: b.partColors, debugModules: window.reaView.worldMesh.debugModules, debugParts: window.reaView.worldMesh.debugParts };
  });

  const base = 'http://127.0.0.1:8769/index.html';

  // ---- ① 默认档：一色都不上（老行为不变）----
  await boot(base);
  await freeze();
  await settle();
  const off = await read();
  const s0 = await shot();
  fs.writeFileSync(path.join(dir, 'module-parts-island-off-r303.png'), await p.screenshot({ type: 'png' }));
  check('默认档模块签名调试色关', off.debugModules === false, `debugModules=${off.debugModules}`);
  check('默认档三族读数全 0（调试色零泄漏）',
    off.parts.wall === 0 && off.parts.roof === 0 && off.parts.base === 0 &&
    off.colors.wall.length === 0 && off.colors.roof.length === 0 && off.colors.base.length === 0,
    `parts ${off.parts.wall}/${off.parts.roof}/${off.parts.base} colors ${off.colors.wall.length}/${off.colors.roof.length}/${off.colors.base.length}`);
  check('整岛规模够看基座族', off.modules >= 5, `${off.modules} 种模块签名（整岛城镇）`);

  // ---- ② ?modules=1：三族都上色，且三族色值互不混用 ----
  await boot(base + '?modules=1');
  await freeze();
  await settle();
  const on = await read();
  const s1 = await shot(); await settle(); const s1b = await shot();
  fs.writeFileSync(path.join(dir, 'module-parts-island-on-r303.png'), await p.screenshot({ type: 'png' }));
  check('URL 入口 ?modules=1 真的开了', on.debugModules === true && on.debugParts === true, `debugModules=${on.debugModules} debugParts=${on.debugParts}`);
  check('墙身族逐签名分色', on.parts.wall >= 2 && on.parts.wall === on.modules, `wall ${on.parts.wall} 色 / modules ${on.modules}`);
  check('屋顶族逐签名分色（整岛）', on.parts.roof >= 2 && on.colors.roof.length === on.parts.roof, `roof ${on.parts.roof} 色 / ${on.parts.quads.roof} 片`);
  check('基座族逐签名分色（整岛，片 f0146–0168 那族）', on.parts.base >= 2 && on.colors.base.length === on.parts.base, `base ${on.parts.base} 色 / ${on.parts.quads.base} 面`);
  const xWR = inter(on.colors.wall, on.colors.roof), xWB = inter(on.colors.wall, on.colors.base), xRB = inter(on.colors.roof, on.colors.base);
  check('三族色值互不混用（同色值不跨族）', xWR.length === 0 && xWB.length === 0 && xRB.length === 0,
    `wall∩roof ${xWR.length} / wall∩base ${xWB.length} / roof∩base ${xRB.length}`);
  const noise = imgDiff(s1, s1b);
  check('同状态两张截图噪声 0', noise.n === 0, `diff ${noise.n}px`);

  // ---- ③ 开/关差分：调试色真的进了画面 ----
  const dOnOff = imgDiff(s0, s1);
  check('整岛开/关差分在画面上', dOnOff.n > 20000, `${dOnOff.n}px bbox ${JSON.stringify(dOnOff.bbox)}`);

  // ---- ④ ?parts=0：屋顶/基座退回调色板，墙身仍分色 ----
  await boot(base + '?modules=1&parts=0');
  await freeze();
  await settle();
  const only = await read();
  const s2 = await shot();
  fs.writeFileSync(path.join(dir, 'module-parts-island-wallonly-r303.png'), await p.screenshot({ type: 'png' }));
  check('?parts=0 关掉屋顶/基座两族',
    only.debugParts === false && only.parts.roof === 0 && only.parts.base === 0 &&
    only.colors.roof.length === 0 && only.colors.base.length === 0,
    `debugParts=${only.debugParts} roof=${only.parts.roof} base=${only.parts.base}`);
  check('?parts=0 仍保留墙身分色', only.parts.wall >= 2 && only.parts.wall === on.parts.wall, `wall ${only.parts.wall}`);
  const dPart = imgDiff(s1, s2);
  check('关两族的差分落在画面上（屋顶+基座真的回灰）', dPart.n > 10000, `${dPart.n}px bbox ${JSON.stringify(dPart.bbox)}`);

  check('0 页面错误', errors.length === 0, errors.slice(0, 3).join(' | ') || 'none');

  console.log(JSON.stringify({
    modules: on.modules, wall: on.parts.wall, roof: on.parts.roof, base: on.parts.base,
    quads: on.parts.quads, onOffPx: dOnOff.n, partOffPx: dPart.n, noise: noise.n,
    colors: { wall: on.colors.wall.length, roof: on.colors.roof.length, base: on.colors.base.length },
  }, null, 1));
  console.log(`PASS module-parts-island-browser ${ok} checks`);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
