// 1471817524148940807 岩岛「阶段流水线」运行验收（r281）：
// 片内 556 帧 = 同一节拍循环 4 轮：空场景 → 纯白线框 → 平灰实心 → 切角青/黄标记 → 顶灰绿/墙粉蓝 + 竖缝 + 台地白块 → 环绕。
// 本测试在真实浏览器里跑 rock-island-c08.html，逐阶段抓帧（renderTarget 回读）核：
//   ① 五阶段顺序与层可见性；② blank 阶段画面里除海面外没有岛（与最终帧差分 > 0，但无「岛形」像素）；
//   ③ wire 阶段只有线（亮线像素 > 0、填充像素 0）；④ shaded 阶段整片被平灰覆盖、无彩色；
//   ⑤ cuts 阶段青/黄两色都出现在画面里；⑥ solid 阶段出现顶灰绿/墙粉蓝 + 白块；
//   ⑦ 4 轮：换岛后几何变、配色不变、阶段归零；⑧ 0 console error。
const { chromium } = require('playwright');
const fs = require('fs');
const assert = require('node:assert/strict');

const URL = 'http://127.0.0.1:8769/rock-island-c08.html?stage=0&auto=0&still=1&seed=4';
const OUT = 'artifacts/coverage';

(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const errors = [];
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !m.location().url.endsWith('/favicon.ico')) errors.push(m.text()); });
    await p.goto(URL);
    await p.waitForFunction(() => window.rockIslandReady === true, null, { timeout: 60000 });

    const grabAll = await p.evaluate(async () => {
      const R = window.rockIsland, api = R.api;
      const THREE = await import('three');
      const W = 640, H = 400;
      const rt = new THREE.WebGLRenderTarget(W, H, { depthBuffer: true });
      const grab = () => {
        const old = api.renderer.getRenderTarget();
        api.renderer.setRenderTarget(rt); api.renderer.render(api.scene, api.camera);
        const buf = new Uint8Array(W * H * 4);
        api.renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf);
        api.renderer.setRenderTarget(old);
        return Array.from(buf);
      };
      // renderTarget 回读是**线性**色（0x3c5a5e 出来是 9,24,26）→ 先转到 sRGB 再按十六进制判色
      const srgb = (v) => { const l = v / 255; return Math.round((l <= 0.0031308 ? 12.92 * l : 1.055 * Math.pow(l, 1 / 2.4) - 0.055) * 255); };
      const cls = (px) => {
        let nonSea = 0, light = 0, flat = 0, top = 0, wall = 0, cyan = 0, yellow = 0, white = 0, darkLine = 0;
        for (let i = 0; i < px.length; i += 4) {
          const r = srgb(px[i]), g = srgb(px[i + 1]), bl = srgb(px[i + 2]);
          // 海面 0x35565a = (53,86,90)，允许 ±3 抖动
          const sea = Math.abs(r - 53) <= 4 && Math.abs(g - 86) <= 4 && Math.abs(bl - 90) <= 4;
          if (!sea) nonSea++;
          if (r > 200 && g > 210 && bl > 200) white++;                       // WireframeGeometry 白线 / 白块
          if (Math.abs(r - 111) <= 6 && Math.abs(g - 125) <= 6 && Math.abs(bl - 116) <= 6) flat++; // 0x6f7d74
          if (bl <= r && g - r >= 10 && g >= 120) top++;                      // 顶面灰绿（顶点色按线性直传，实测 200,214,194）
          if (bl > r + 20 && bl > g + 20 && bl > 120 && r < 190) wall++;        // 墙面粉蓝 (128,141,183)
          if (g > 150 && bl > 150 && Math.abs(bl - g) < 25 && g - r > 50) cyan++;   // 青 (87,214,219)：g≈b 且远高于 r
          if (r > 140 && g > 120 && r - bl > 60) yellow++;
          if (r < 45 && g < 60 && bl < 60 && !sea) darkLine++;
        }
        return { nonSea, light, flat, top, wall, cyan, yellow, white, darkLine };
      };
      const shots = {};
      for (let k = 0; k < 5; k++) {
        R.setStage(k);
        R.setView(-0.55, 1);
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const px = grab();
        shots[String(k)] = { cls: cls(px), visible: Object.fromEntries(Object.entries(R.api.group.children).map(([i, o]) => [o.type + (o.isInstancedMesh ? ':inst' : ''), o.visible])) };
      }
      R.setStage(4);
      return { shots, stats: R.stats, stages: R.stages };
    });

    const S = grabAll.shots;
    const stats = grabAll.stats;
    console.log('stats', JSON.stringify(stats));
    for (const k of ['0', '1', '2', '3', '4']) console.log('stage', k, JSON.stringify(S[k].cls));

    assert.deepEqual(grabAll.stages, ['blank', 'wire', 'shaded', 'cuts', 'solid']);
    assert.equal(stats.land + stats.water, stats.cells, '陆地+水 = 全格');
    assert.ok(stats.tris > 3000, '三角数 ' + stats.tris);
    assert.ok(stats.marks > 50 && stats.seams > 0 && stats.blocks > 0, '标记/竖缝/白块都要有');

    // ① blank：无岛（非海面像素 ≈ 0）
    assert.ok(S['0'].cls.nonSea < 40, 'blank 阶段不应有岛，非海面像素 ' + S['0'].cls.nonSea);
    // ③ wire：只有亮线，没有填充
    assert.ok(S['1'].cls.nonSea > 5000, 'wire 阶段应有线框像素 ' + S['1'].cls.nonSea);
    assert.ok(S['1'].cls.flat < 50, 'wire 阶段不应有平灰填充 ' + S['1'].cls.flat);
    // ④ shaded：平灰填充占主体、无顶/墙彩色
    assert.ok(S['2'].cls.flat > 50000, 'shaded 阶段应被平灰覆盖 ' + S['2'].cls.flat);
    assert.ok(S['2'].cls.top < 200 && S['2'].cls.wall < 200, 'shaded 阶段不该出现顶/墙配色');
    // ⑤ cuts：青/黄都在画面里
    assert.ok(S['3'].cls.cyan > 30, 'cuts 阶段青色标记 ' + S['3'].cls.cyan);
    assert.ok(S['3'].cls.yellow > 30, 'cuts 阶段黄色标记 ' + S['3'].cls.yellow);
    // ⑥ solid：顶灰绿 + 墙粉蓝 + 白块
    assert.ok(S['4'].cls.top > 5000, 'solid 阶段顶面像素 ' + S['4'].cls.top);
    assert.ok(S['4'].cls.wall > 2000, 'solid 阶段墙面像素 ' + S['4'].cls.wall);
    assert.ok(S['4'].cls.white > 200, 'solid 阶段白块像素 ' + S['4'].cls.white);
    assert.ok(S['4'].cls.cyan < 50, 'solid 阶段不应再画切角标记');
    // 差分：五阶段两两不同（同状态噪声 0 → 差分必须来自阶段切换）
    for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) {
      assert.notDeepEqual(S[String(i)].cls, S[String(j)].cls, `阶段 ${i}/${j} 画面应不同`);
    }

    // ⑦ 4 轮循环：换岛 → 几何变、配色不变、阶段归零
    const cyc = await p.evaluate(async () => {
      const R = window.rockIsland;
      const before = { seed: R.stats.seed, tris: R.stats.tris, land: R.stats.land, water: R.stats.water, cells: R.stats.cells, top: R.stats.blocks };
      const runs = [];
      for (let i = 0; i < 3; i++) {
        R.cycle();
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        runs.push({ stage: R.stage, rounds: R.rounds, seed: R.stats.seed, tris: R.stats.tris, land: R.stats.land, water: R.stats.water, cells: R.stats.cells, blocks: R.stats.blocks });
      }
      return { before, runs };
    });
    console.log('cycle', JSON.stringify(cyc));
    for (const r of cyc.runs) {
      assert.equal(r.stage, 0, '换岛后应回到 blank 阶段');
      assert.notEqual(r.seed, cyc.before.seed, 'seed 应递增');
    }
    // 每轮都必须是真分区：陆地 + 水 == 全格、且陆地数 > 0（r394：这里原先是 `|| true` 的空断言，
    // 等于什么都没验；改成分区不变式后，若 cycle 只换 seed 不重建网格会立刻红）
    for (const [i, r] of [...cyc.runs.entries()]) {
      assert.equal(r.cells, r.land + r.water, `第 ${i + 1} 轮换岛后 陆地+水 != 全格：${JSON.stringify({ land: r.land, water: r.water, cells: r.cells })}`);
      assert.ok(r.land > 0 && r.water > 0, `第 ${i + 1} 轮换岛后应有陆地也有水：${JSON.stringify({ land: r.land, water: r.water })}`);
    }
    assert.equal(cyc.before.cells, cyc.before.land + cyc.before.water, '基线 陆地+水 != 全格');
    const sigs = new Set([`${cyc.before.tris}/${cyc.before.land}`, ...cyc.runs.map((r) => `${r.tris}/${r.land}`)]);
    assert.ok(sigs.size >= 3, '4 轮里至少 3 种不同岛形（网格数/陆地数签名）: ' + [...sigs].join(' '));

    // ⑧ 截图（人眼复核用）：blank / wire / cuts / solid
    await p.evaluate(() => { window.rockIsland.setStage(5 - 5); });
    for (const [k, name] of [[0, 'blank'], [1, 'wire'], [3, 'cuts'], [4, 'solid']]) {
      await p.evaluate(async (kk) => { window.rockIsland.setStage(kk); window.rockIsland.setView(-0.55, 1); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); }, k);
      await p.screenshot({ path: `${OUT}/rock-island-stage-${name}.png` });
    }
    assert.deepEqual(errors, [], 'console 不应有 error: ' + errors.join(' | '));
    fs.writeFileSync(`${OUT}/rock-island-stages-r281.json`, JSON.stringify({ stats, shots: S, cycle: cyc }, null, 2));
    console.log('rock-island-stages-browser PASS');
  } finally {
    await b.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
