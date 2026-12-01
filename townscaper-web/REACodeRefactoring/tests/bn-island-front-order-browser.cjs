// 1579474420749725696（"I'm back on the island generation"，454 帧）「搭出顺序」运行验收：
// 片内线框是**多起点同时向外长、再连成一片**（f0001 两簇 → f0005 四到五片 → f0012 铺到全幅）。
// 本测试在真实浏览器里跑 bn-island-field.html，核：
//   ① 页面默认走「多起点」档、8 个起点；切到 `?order=row` 的旧档仍在；
//   ② 同一搭出进度（9%）下，多起点档在**画面**上是一片分散的短线（多连通块、两轴都铺开），
//      行序档是一条横向带（单块、单轴窄）—— 这是本轮改码的可视判据，不只看数组顺序；
//   ③ 两端闭合：0% 无线、100% 全部三角，且两种档在 100% 时像素一致（顺序不该改终态）。
// 截图：artifacts/coverage/bn-island-front-{05,12,100}.png / bn-island-row-12.png（人眼复核用）。
const { chromium } = require('playwright');
const fs = require('fs');
const assert = require('node:assert/strict');

const URL = 'http://127.0.0.1:8769/bn-island-field.html';

(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const errors = [];
  const out = {};
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !m.location().url.endsWith('/favicon.ico')) errors.push(m.text()); });
    await p.goto(URL);
    await p.waitForFunction(() => window.islandReviewReady === true, null, { timeout: 60000 });

    // ---------- ① 默认档 + 起点数 ----------
    const base = await p.evaluate(() => {
      const api = window.islandReview.api;
      api.setSpin(false); api.setView(-0.6, 0.86); api.setPhase(0); api.setReveal(1);
      return { mode: api.stats.orderMode, fronts: api.stats.fronts, tri: api.stats.triangles, wire: api.stats.wireVertices, seeds: api.order.seeds.map((s) => [s.i, s.j]) };
    });
    assert.equal(base.mode, 'front', '页面默认应走「多起点」档');
    assert.equal(base.fronts, 8, '起点应为 8 个 ' + base.fronts);
    assert.equal(base.seeds.length, 8);
    // 起点互不重合且散布（两两最小间距 > 岛宽的 1/8）
    let minD = Infinity;
    for (let i = 0; i < base.seeds.length; i++) for (let j = i + 1; j < base.seeds.length; j++) {
      minD = Math.min(minD, Math.hypot(base.seeds[i][0] - base.seeds[j][0], base.seeds[i][1] - base.seeds[j][1]));
    }
    assert.ok(minD > 96 / 8, '8 个起点应空间铺开，最小格子间距 ' + minD.toFixed(1));

    // ---------- ② 同一进度、两档画面形态 ----------
    const probe = await p.evaluate(async () => {
      const api = window.islandReview.api;
      const THREE = await import('three');
      const W = 640, H = 400;
      const rt = new THREE.WebGLRenderTarget(W, H, { depthBuffer: true });
      const grab = () => {
        const old = api.renderer.getRenderTarget();
        api.renderer.setRenderTarget(rt);
        api.renderer.render(api.scene, api.camera);
        const buf = new Uint8Array(W * H * 4);
        api.renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf);
        api.renderer.setRenderTarget(old);
        return Array.from(buf);
      };
      // 白线像素掩膜 → 记数 + 包围盒 + 8×8 探格覆盖率（判断是「一条带」还是「几片分散」）
      const mask = (buf) => {
        const cells = new Set(); let n = 0, minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const i = (y * W + x) * 4, R = buf[i], G = buf[i + 1], B = buf[i + 2];
          const mx = Math.max(R, G, B), mn = Math.min(R, G, B);
          if (mx > 200 && mx - mn < 26) {
            n++; minx = Math.min(minx, x); maxx = Math.max(maxx, x);
            miny = Math.min(miny, y); maxy = Math.max(maxy, y);
            cells.add(((y / 50) | 0) * 13 + ((x / 50) | 0));
          }
        }
        return { n, bbox: n ? [minx, miny, maxx, maxy] : null, w: n ? maxx - minx + 1 : 0, h: n ? maxy - miny + 1 : 0, cells: cells.size };
      };
      api.setPhase(0); api.setReveal(1);
      const full = mask(grab());
      api.setOrder('front'); api.setReveal(0.09); const f9 = mask(grab());
      api.setReveal(0.0); const z = mask(grab());
      api.setReveal(1); const f100 = mask(grab());
      api.setOrder('row'); api.setReveal(0.09); const r9 = mask(grab());
      api.setReveal(1); const r100 = mask(grab());
      api.setOrder('front'); api.setReveal(1);
      // 噪声底：同状态连拍
      const a1 = grab(), a2 = grab();
      let noise = 0; for (let i = 0; i < a1.length; i++) if (a1[i] !== a2[i]) noise++;
      rt.dispose();
      return { full, f9, z, f100, r9, r100, noise, W, H };
    });
    // 这里再单独取一次终态像素数组来比（上一步只回了掩膜统计）
    const term = await p.evaluate(async () => {
      const api = window.islandReview.api;
      const THREE = await import('three');
      const W = 640, H = 400;
      const rt = new THREE.WebGLRenderTarget(W, H, { depthBuffer: true });
      const grab = () => {
        const old = api.renderer.getRenderTarget();
        api.renderer.setRenderTarget(rt);
        api.renderer.render(api.scene, api.camera);
        const buf = new Uint8Array(W * H * 4);
        api.renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf);
        api.renderer.setRenderTarget(old);
        return buf;
      };
      api.setPhase(0); api.setOrder('front'); api.setReveal(1); const a = grab();
      api.setOrder('row'); api.setReveal(1); const c = grab();
      api.setOrder('front');
      let diff = 0; for (let i = 0; i < a.length; i++) if (a[i] !== c[i]) diff++;
      rt.dispose();
      return { diff, samples: a.length };
    });

    assert.equal(probe.z.n, 0, '搭出 0% 时画面不该有白线 ' + probe.z.n);
    assert.ok(probe.full.n > 3000, '100% 时应有大量白线 ' + probe.full.n);
    assert.ok(probe.f100.n > probe.full.n * 0.95, '100% 时线框应基本全在 ' + JSON.stringify({ f100: probe.f100.n, full: probe.full.n }));
    // 9%：多起点 = 几片分散（探格多、两轴都铺开）；行序 = 一条横带（单轴窄）
    assert.ok(probe.f9.n > 200, '多起点 9% 看不到线 ' + probe.f9.n);
    assert.ok(probe.r9.n > 200, '行序 9% 看不到线 ' + probe.r9.n);
    assert.ok(probe.r9.h / probe.r9.w < 0.55, '行序 9% 应是一条横带（高/宽 小） ' + JSON.stringify({ w: probe.r9.w, h: probe.r9.h }));
    assert.ok(probe.f9.h / probe.f9.w > probe.r9.h / probe.r9.w * 1.5, '多起点 9% 应比行序更「两轴都铺开」 ' + JSON.stringify({ front: [probe.f9.w, probe.f9.h], row: [probe.r9.w, probe.r9.h] }));
    assert.ok(probe.f9.cells > probe.r9.cells, '多起点 9% 的探格覆盖应更散 ' + JSON.stringify({ front: probe.f9.cells, row: probe.r9.cells }));
    assert.equal(probe.noise, 0, '同状态连拍有噪声，像素判据不可靠 ' + probe.noise);
    // 终态：三角集合相同，但 `LineBasicMaterial` 半透明且线段叠序不同 → 允许亚像素混色差（<6%）
    assert.ok(Math.abs(probe.f100.n - probe.r100.n) / probe.full.n < 0.02,
      '两档 100% 的白线像素数应基本一致 ' + JSON.stringify({ front: probe.f100.n, row: probe.r100.n }));
    assert.ok(term.diff < term.samples * 0.06, '两种档的 100% 终态应基本一致（只有线段混色顺序差） ' + JSON.stringify(term));

    // ---------- ③ 截图（人眼复核：多起点 5% / 12% / 100% + 行序 12%） ----------
    const shot = async (name, reveal, order) => {
      await p.evaluate(([rv, or]) => {
        const a = window.islandReview.api;
        a.setSpin(false); a.setView(-0.6, 0.86); a.setPhase(0); a.setOrder(or); a.setReveal(rv);
      }, [reveal, order]);
      await p.waitForTimeout(120);
      await p.screenshot({ path: `artifacts/coverage/${name}.png` });
    };
    await shot('bn-island-front-05', 0.05, 'front');
    await shot('bn-island-front-12', 0.12, 'front');
    await shot('bn-island-row-12', 0.12, 'row');
    await shot('bn-island-front-100', 1, 'front');
    // 片中机位是近水平（崖壁与台地高差看得见），本页默认 pitch 0.86 是俯视 —— 补一张低机位着色图
    await p.evaluate(() => {
      const a = window.islandReview.api;
      a.setSpin(false); a.setPhase(1); a.setReveal(1); a.setHouses(true); a.setView(-0.75, 1.22);
    });
    await p.waitForTimeout(150);
    await p.screenshot({ path: 'artifacts/coverage/bn-island-shade-low.png' });

    out.base = base;
    out.probe = probe;
    out.terminal = term;
    assert.deepEqual(errors, []);
    fs.writeFileSync('artifacts/coverage/bn-island-front-order-browser.json', JSON.stringify({ out, errors }, null, 2));
    console.log('PASS bn-island-front-order：起点', base.fronts, '· 最小间距', minD.toFixed(1),
      '· 9% 多起点', `${probe.f9.n}px ${probe.f9.w}x${probe.f9.h} 探格${probe.f9.cells}`,
      '· 9% 行序', `${probe.r9.n}px ${probe.r9.w}x${probe.r9.h} 探格${probe.r9.cells}`,
      '· 终态差异', term.diff, '· 噪声', probe.noise);
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
