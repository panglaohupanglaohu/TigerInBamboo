// badnorth-falls-browser.cjs — 1007587812462530561「默认档终于能看到瀑布」运行验收（真页面 + 真 WebGL）
//
// 为什么要有这一支：r306 记下的缺口是「模块能画，但默认 `?scene=badnorth` 一帧瀑布都看不到」
// （world 里没有一条河格→更低的边，`waterfalls.count` 恒 0）。本轮加了 `?waterfall=1|2`
// 的落崖河入口，所以在真页面里要证两件事：
//   A. 默认档（不带参数）**仍然是 0** —— 这条是「不许悄悄改默认世界」的反向断言；
//   B. `?waterfall=2` 档 `view.waterfalls.count ≥ 2`，且**画面里真的有白帘**：
//      同机位 开/关瀑布层 的截图差分 > 阈值、近白像素在差分框里成片、冻结时钟后噪声可忽略、开回来像素回位。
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
  let n = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, strict = 0, pale = 0;
  for (let px = 0; px < A.w * A.h; px++) {
    const i = px * A.bpp, j = px * B.bpp;
    if (Math.abs(A.data[i] - B.data[j]) + Math.abs(A.data[i + 1] - B.data[j + 1]) + Math.abs(A.data[i + 2] - B.data[j + 2]) <= 6) continue;
    n++;
    const x = px % A.w, y = Math.floor(px / A.w);
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    // 差分里「近白」（帘/沫）的像素数：调色空间里帘是淡薄荷→白，投到屏幕后不一定顶到 255，
    // 所以两档都数（strict ≥190 / pale ≥150），判据用 pale，strict 只作量级。
    if (A.data[i] > 190 && A.data[i + 1] > 190 && A.data[i + 2] > 190) strict++;
    if (A.data[i] > 150 && A.data[i + 1] > 150 && A.data[i + 2] > 150) pale++;
  }
  return { n, strict, pale, bbox: n ? [x0, y0, x1, y1] : null };
}

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const p = await browser.newPage({ viewport: { width: 1120, height: 800 } });
  const errors = [], out = {};
  let ok = 0;
  const check = (name, cond, detail) => {
    if (!cond) throw new Error(`FAIL ${name}: ${detail}`);
    ok++; console.log(`  PASS ${name} — ${detail}`);
  };
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const dir = path.resolve(__dirname, '../artifacts/coverage');
  // r406：`island.js` 已改成融合地形（`rivers: 1`），**默认世界自己就有天然河道**，
  //   所以「等待 count === bnFalls.curtains.length」在默认档会永远等不到（bnFalls 是 null、
  //   count 却是天然帘数），r307 那版 boot 就是这么超时的。改成在页面里按
  //   `waterfall.js#refresh` 的同一判据**现算**期望值，等它和 `waterfalls.count` 相等。
  const boot = async (url) => {
    await p.goto(url, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.rea?.view?.waterfalls, null, { timeout: 120000 });
    await p.waitForFunction(() => {
      const w = window.rea.world, v = window.rea.view;
      if (!w || !v?.waterfalls) return false;
      let n = 0;
      for (const c of w.cells) {
        if (!w.river[c.id]) continue;
        const g = w.ground(c);
        for (let i = 0; i < c.n; i++) {
          const o = w.neighbor(c, i); if (!o) continue;
          const og = w.top(o);
          if (og >= g) continue;
          if (og > 0 && !w.river[o.id]) continue;
          n++;
        }
      }
      v.__expectCurtains = n;
      return v.waterfalls.count === n;
    }, null, { timeout: 60000 });
  };
  // 冻时间轴：不冻的话水面/天空 shader 每帧都在变，开/关差分里混进整片水面的抖动
  const freeze = () => p.evaluate(() => {
    const v = rea.view;
    if (v.__frozen) return;
    const orig = v.render.bind(v);
    v.render = () => orig(0);
    v.__frozen = true;
  });

  try {
    // ── A. 默认档：融合地形自带天然河道 ⇒ 有帘，但落崖河变体必须没开 ──────────────
    await boot('http://127.0.0.1:8769/index.html?scene=badnorth&grid=quad');
    const base = await p.evaluate(() => ({
      count: rea.view.waterfalls.count,
      expect: rea.view.__expectCurtains,
      bnFalls: rea.world.bnFalls,
      riverCells: [...rea.world.river].reduce((a, b) => a + (b ? 1 : 0), 0),
      sheet: rea.view.waterfalls.sheet.geometry.attributes.position?.count ?? 0,
      visible: rea.view.waterfalls.group.visible,
    }));
    out.default = base;
    check('默认档是天然水（变体未开）', base.bnFalls === null && base.riverCells > 0 && base.count === base.expect && base.count >= 3,
      `count=${base.count} 期望=${base.expect} riverCells=${base.riverCells} bnFalls=${base.bnFalls}（sheet 顶点 ${base.sheet}）`);
    check('默认档几何与帘数整除', base.count > 0 && base.sheet === base.count * 72, `sheet ${base.sheet} / 帘 ${base.count}（每帘 72）`);

    // ── A2. 旧椭圆地形（?bnsoft=0）必须仍然 0 河格 0 帘 —— r306 原缺口的负对照 ────
    await boot('http://127.0.0.1:8769/index.html?scene=badnorth&grid=quad&bnsoft=0');
    const legacy = await p.evaluate(() => ({
      count: rea.view.waterfalls.count,
      bnFalls: rea.world.bnFalls,
      riverCells: [...rea.world.river].reduce((a, b) => a + (b ? 1 : 0), 0),
    }));
    out.legacy = legacy;
    check('旧地形档无瀑布', legacy.count === 0 && legacy.riverCells === 0 && legacy.bnFalls === null,
      `count=${legacy.count} riverCells=${legacy.riverCells} bnFalls=${legacy.bnFalls}`);

    // ── B. ?waterfall=2 档：在天然河道之外再拉河道 + 帘 ─────────────────────────
    await boot('http://127.0.0.1:8769/index.html?scene=badnorth&grid=quad&waterfall=2');
    await p.waitForFunction(() => rea.view.waterfalls.count >= 2, null, { timeout: 60000 });
    const on = await p.evaluate(() => {
      const w = rea.world, f = w.bnFalls;
      return {
        count: rea.view.waterfalls.count,
        channels: f.channels.map((c) => ({ levels: c.levels, n: c.cells.length })),
        curtains: f.curtains.map((x) => ({ g: x.g, og: x.og, h: +x.h.toFixed(2) })),
        sheetVerts: rea.view.waterfalls.sheet.geometry.attributes.position.count,
        foamVerts: rea.view.waterfalls.foam.geometry.attributes.position.count,
        riverCells: [...w.river].reduce((a, b) => a + (b ? 1 : 0), 0),
        islands: { cells: w.cells.length, houses: w.bnHouses.length },
      };
    });
    out.falls = on;
    check('河道成链', on.channels.length >= 1 && on.channels.every((c) => c.levels.at(-1) === 0),
      `${on.channels.length} 条：${on.channels.map((c) => c.levels.join('-')).join(' / ')}`);
    check('变体档帘数多于默认档', on.count > base.count && on.count >= 2,
      `count=${on.count} vs 默认 ${base.count}`);
    check('帘数 ≥2 且有落海', on.curtains.some((x) => x.og === 0),
      `count=${on.count} 帘=${JSON.stringify(on.curtains.slice(0, 8).map((x) => x.g + '→' + x.og))}…`);
    // 口径 213：r356 起帘 = 3×4 细分网格（72 顶点）、沫带 = FSEGS 4 段（24 顶点），
    // 不再是「一片四边 6 顶点」。判据改成「每帘 72 / 每帘 24」，并按帘数整除核对。
    check('几何真建了', on.sheetVerts === on.count * 72 && on.foamVerts === on.count * 24,
      `sheet ${on.sheetVerts} / foam ${on.foamVerts}（帘 ${on.count}；每帘 72/24）`);

    // ── C. 画面证据：同机位 开/关 差分 ─────────────────────────────────────────
    await freeze();
    // 对准落差最大那道帘：相机必须站在**落水那一侧**（用 崖唇→低邻格 的方向当 yaw），
    // 否则会从崖壁背面看过去、帘被地形挡住（r307 第一版就是这么读出 153px 差分的）。
    const cam = await p.evaluate(async () => {
      const THREE = await import('three');
      const w = rea.world, L = 0.5;
      const big = [...w.bnFalls.curtains].sort((a, b) => b.h - a.h)[0];
      const c = w.cells[big.from], o = w.cells[big.to];
      const yTop = big.g * L - 0.06, yBot = big.og > 0 ? big.og * L - 0.06 : 0;
      const midY = (yTop + yBot) / 2;
      const dx = o.cx - c.cx, dz = o.cz - c.cz, dl = Math.hypot(dx, dz) || 1;
      const nx = dx / dl, nz = dz / dl;                       // 朝落水方向（帘的外侧）
      const aim = { x: c.cx + nx * 0.05, y: midY, z: c.cz + nz * 0.05 };
      const v = rea.view;
      v.target.set(aim.x, aim.y, aim.z);
      v.yaw = Math.atan2(nx, nz);
      v.distance = Math.max(5.2, 3.4 + big.h * 1.6);
      v.pitch = 0.34;
      v.updateCamera();
      const q = new THREE.Vector3(aim.x, aim.y, aim.z).project(v.camera);
      return {
        from: big.from, to: big.to, g: big.g, og: big.og, h: +big.h.toFixed(2),
        screen: [Math.round((q.x * 0.5 + 0.5) * innerWidth), Math.round((-q.y * 0.5 + 0.5) * innerHeight)],
        inside: Math.abs(q.x) < 1 && Math.abs(q.y) < 1 && q.z < 1,
        viewport: [innerWidth, innerHeight],
      };
    });
    out.cam = cam;
    check('帘对准镜头内', cam.inside, `落在屏幕 ${JSON.stringify(cam.screen)} / 视口 ${JSON.stringify(cam.viewport)}`);
    const shot = async (name) => { const b = await p.screenshot(); fs.writeFileSync(path.join(dir, name), b); return decodePng(b); };
    await p.waitForTimeout(700);
    const A = await shot('badnorth-falls-r307-on.png');
    await p.evaluate(() => rea.view.setDebug('waterfalls', false));
    await p.waitForTimeout(700);
    const B = await shot('badnorth-falls-r307-off.png');
    await p.evaluate(() => rea.view.setDebug('waterfalls', true));
    await p.waitForTimeout(700);
    const C = await shot('badnorth-falls-r307-back.png');
    const d1 = imgDiff(A, B), d2 = imgDiff(A, C);
    out.diff = { onOff: d1, onAgain: d2 };
    // 帘是竖直的（上沿在崖唇、下沿在落点），差分框中心天生比「瞄准点」低一截 → 判据用
    // 「瞄准点的投影必须**落在差分框里**」，比比 centroid 更贴事实。
    const inBox = d1.bbox && cam.screen[0] >= d1.bbox[0] - 12 && cam.screen[0] <= d1.bbox[2] + 12
      && cam.screen[1] >= d1.bbox[1] - 12 && cam.screen[1] <= d1.bbox[3] + 12;
    const near = d1.bbox ? Math.hypot((d1.bbox[0] + d1.bbox[2]) / 2 - cam.screen[0], (d1.bbox[1] + d1.bbox[3]) / 2 - cam.screen[1]) : 1e9;
    out.diff.toAim = Math.round(near);
    check('开/关差分有白帘', d1.n > 1500 && d1.pale > 400, `差分 ${d1.n}px、其中淡白 ${d1.pale}px（严格近白 ${d1.strict}）、框 ${JSON.stringify(d1.bbox)}`);
    check('差分框框住帘的瞄准点', !!inBox, `投影 ${JSON.stringify(cam.screen)} 在框 ${JSON.stringify(d1.bbox)} 内（centroid 偏 ${Math.round(near)}px，帘竖直所以天然偏低）`);
    check('冻结时钟噪声可忽略', d2.n < d1.n * 0.25, `重复渲染差分 ${d2.n}px vs 开关差分 ${d1.n}px`);
    const back = await p.evaluate(() => rea.view.waterfalls.count);
    check('开回来回位', back === on.count, `count=${back}`);

    out.errors = errors;
    check('零控制台 error', errors.length === 0, `${errors.length} 条 ${errors.slice(0, 3).join(' | ')}`);
    fs.writeFileSync(path.join(dir, 'badnorth-falls-r307.json'), JSON.stringify(out, null, 2));
    console.log(`ALL PASS · ${ok} checks · 默认档天然 ${base.count} 帘（${base.riverCells} 河格、变体未开 / 旧地形档 0 帘）/ ?waterfall=2 → ${on.count} 帘 ${on.riverCells} 河格，画面差分 ${d1.n}px（淡白 ${d1.pale}px，离投影点 ${Math.round(near)}px）`);
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
