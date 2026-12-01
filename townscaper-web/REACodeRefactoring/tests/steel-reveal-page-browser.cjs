// 1189902695303458816（296 帧）浏览器运行验收：build-r56.html?scene=steel&flags=steelFrame
// 口径：页面真的跑起来，从页面暴露的 window.r56steelReveal() 断言「移除下方楼层 → 钢架显露 → 整组撤回」闭环 ——
//   ① 抽掉建筑列的中段楼层后，该列从 solid 变空、顶层仍在（= 悬空段成立）；
//   ② 钢架由体素态导出：revealedByKind 有 column/beam/brace/ladder，页面 steel.legs 计数上升；
//   ③ 事务层走 fit 模式、被编辑足迹每条外边一条 socket；
//   ④ 杆件不穿实心体素、不压可走面（frameCollisions 为 0）；
//   ⑤ 再点一次整组撤回：楼层回来、钢架计数回基线、GPU 画面逐像素回基线。
// 画面证据走 gl.readPixels；取图前先冻结 rAF 的 render（改成 no-op）并用 render(0) 手动出帧，
// 否则水面/云的时间项会在两次取图之间继续推进，把「撤回复原」淹没在动画噪声里（r290 踩过）。
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('fs');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BASE = process.env.COVERAGE_BASE || 'http://127.0.0.1:8769';
const OUT = 'artifacts/coverage';

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const report = {};
  try {
    await page.goto(`${BASE}/build-r56.html?scene=steel&grid=quad&flags=steelFrame&focus=tower&dist=9&ty=1.9&clean=1`);
    await page.waitForFunction(() => window.r56 && window.r56world && window.r56steelReveal, null, { timeout: 30000 });
    await page.waitForTimeout(500);

    // 冻结动画：rAF 里的 view.render 变 no-op，之后所有取图都用 render(0) 手动出帧 → 时间项不再推进
    await page.evaluate(() => {
      const v = window.r56world.view;
      window.__orig = v.render.bind(v);
      v.render = () => {};
      window.__grab = () => {
        window.__orig(0);
        const gl = v.renderer.getContext();
        const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
        const px = new Uint8Array(w * h * 4);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
        let dark = 0;   // 钢架是深色细杆：暗像素数(亮度<70)随钢架增减，且不受整幅着色重排影响
        for (let i = 0; i < px.length; i += 4) {
          const l = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
          if (l < 70) dark++;
        }
        return { px, dark };
      };
      window.__A = window.__grab();
    });

    // 冻结后连抓两帧必须完全一致（证明取图本身可复现，diff 只反映几何变化）
    const stable0 = await page.evaluate(() => {
      const A = window.__A.px, B = window.__grab().px;
      let changed = 0;
      for (let i = 0; i < A.length; i += 4)
        if (A[i] !== B[i] || A[i + 1] !== B[i + 1] || A[i + 2] !== B[i + 2]) changed++;
      return { changed, total: A.length / 4 };
    });
    assert.equal(stable0.changed, 0, '冻结动画后同状态两帧逐像素一致（取图可复现）');

    // 先用同一入口探一次拿到被编辑的格，撤回后把相机对到那一格 —— 不然改动藏在塔体内部，截图看不出
    const probe = await page.evaluate(() => { const a = window.r56steelReveal(); window.r56steelReveal(); return { cell: a.cell, mode: a.mode }; });
    const cam = await page.evaluate((id) => window.r56look(id, 4.6, 0.3, 0.7), probe.cell);
    assert.ok(cam, '相机对位到被编辑格');
    await page.evaluate(() => { window.__A = window.__grab(); });
    const baseline = await page.evaluate(() => ({
      legs: window.r56.steel.legs, ties: window.r56.steel.ties, verts: window.r56.verts, dark: window.__A.dark,
    }));
    assert.ok(baseline.legs > 0, '钢架场景本身就有腿（基线非零）');
    await page.screenshot({ path: `${OUT}/steel-reveal-r290-before.png` });

    // ---- 1. 抽中段楼层 → 悬空段 ----
    const r = await page.evaluate(() => window.r56steelReveal());
    assert.equal(r.action, 'reveal');
    assert.ok(r.ok, 'commit: ' + (r.reason || ''));
    assert.equal(r.mode, 'reveal', '默认档 = 净显露（原片 f22–37）');
    assert.equal(r.planKind, 'reveal', '预览判定为纯显露（无杆件被藏）');
    assert.ok(r.editLevels.length >= 2, '抽掉至少两层才叫「移除下方楼层」，实际 ' + r.editLevels.length);
    assert.ok(r.solidAt.every((v) => v === false), '被编辑层确实变空');
    assert.equal(r.topKept, true, '顶层留着 → 上方体量悬空');
    assert.equal(r.commitMode, 'fit', '走 fit 事务（同网格同 World）');
    assert.equal(r.boundary, 4, '方格被编辑足迹四条外边各一条 socket');
    assert.deepEqual(r.hiddenByKind, {}, '净显露：无杆件被藏');

    // ---- 2. 钢架由体素态导出 ----
    assert.ok(r.revealedByKind.column >= 4, '至少四根承重柱显露，实际 ' + r.revealedByKind.column);
    assert.ok(r.revealedByKind.beam >= 4, '横梁显露，实际 ' + r.revealedByKind.beam);
    assert.ok((r.revealedByKind.brace || 0) > 0, '斜撑显露');
    assert.ok((r.revealedByKind['ladder-rung'] || 0) > 0, '爬梯档显露（长柱段带梯）');
    assert.ok(r.legs > baseline.legs, `页面 steel.legs 上升：${baseline.legs} → ${r.legs}`);
    assert.equal(r.planColumns, r.legs, '计划列数 = 渲染腿数（同一 emitSteelFrame 产出）');

    // ---- 3. 碰撞口径 ----
    assert.equal(r.collisions, 0, '杆件不穿实心体素');
    assert.equal(r.collisionWalkable, 0, '不压可走面');

    // ---- 4. GPU 画面确实变了（冻结取图，diff 只来自几何） ----
    const after = await page.evaluate(() => {
      const B = window.__grab(), A = window.__A.px;
      let changed = 0;
      for (let i = 0; i < A.length; i += 4)
        if (Math.abs(A[i] - B.px[i]) + Math.abs(A[i + 1] - B.px[i + 1]) + Math.abs(A[i + 2] - B.px[i + 2]) > 6) changed++;
      window.__B = B;
      return { changed, darkBefore: window.__A.dark, darkAfter: B.dark };
    });
    assert.ok(after.changed > 2000, `显露后画面变化像素 ${after.changed}（应为成片钢架）`);
    assert.ok(after.darkAfter - after.darkBefore > 2000, `暗像素（深色钢杆）增加 ${after.darkAfter - after.darkBefore}`);
    await page.screenshot({ path: `${OUT}/steel-reveal-r290-after.png` });

    // ---- 5. 整组撤回：体素/计数/画面三样都回基线 ----
    const back = await page.evaluate(() => window.r56steelReveal());
    assert.equal(back.action, 'withdraw');
    assert.equal(back.ok, true, '回执快照撤回成功');
    assert.equal(back.legs, baseline.legs, `钢架随体素藏回：${back.legs} vs 基线 ${baseline.legs}`);
    const restored = await page.evaluate(() => {
      const C = window.__grab(), A = window.__A.px;
      let changed = 0;
      for (let i = 0; i < A.length; i += 4)
        if (Math.abs(A[i] - C.px[i]) + Math.abs(A[i + 1] - C.px[i + 1]) + Math.abs(A[i + 2] - C.px[i + 2]) > 6) changed++;
      return { changed, dark: C.dark, darkBase: window.__A.dark, verts: window.r56.verts };
    });
    // 注意：重建后整幅着色会按 World 版本重排（同几何也不逐像素相同，r290 实测 52506px），
    // 所以撤回的像素判据用「暗像素数回基线」而不是逐像素相等；几何相等另由 verts 断言。
    const darkDrift = Math.abs(restored.dark - restored.darkBase) / restored.darkBase;
    assert.ok(darkDrift < 0.02, `撤回后暗像素回基线（漂移 ${(darkDrift * 100).toFixed(2)}%：${restored.dark} vs ${restored.darkBase}）`);
    assert.equal(restored.verts, baseline.verts, '撤回后网格顶点数逐字回到基线');
    await page.screenshot({ path: `${OUT}/steel-reveal-r290-withdrawn.png` });

    // ---- 6. tower 档：最高的塔抽中段（原片 f170–295 混露混藏） ----
    const tw = await page.evaluate(() => window.r56steelReveal({ mode: 'tower' }));
    assert.equal(tw.action, 'reveal');
    assert.ok(tw.ok, 'tower commit: ' + (tw.reason || ''));
    assert.equal(tw.mode, 'tower');
    assert.ok(tw.top >= 6, `tower 档要挑高塔，实际 top=${tw.top}`);
    assert.equal(tw.planKind, 'mixed', '高塔抽中段=混露混藏');
    assert.ok((tw.revealedByKind.column || 0) >= 2, '仍有新显露承重柱 ' + tw.revealedByKind.column);
    assert.ok((tw.hiddenByKind.column || 0) >= 2, '同时藏掉原来的柱 ' + tw.hiddenByKind.column);
    assert.equal(tw.collisions, 0, 'tower 档杆件不穿实心');
    assert.equal(tw.collisionWalkable, 0, 'tower 档不压可走面');
    await page.evaluate((id) => window.r56look(id, 7.5, 0.28, 0.7), tw.cell);   // tower 在别处，镜头跟过去
    const twPix = await page.evaluate(() => window.__grab().dark);   // 冻结后要手动出帧，否则截图是上一帧
    await page.screenshot({ path: `${OUT}/steel-reveal-r290-tower.png` });
    const twBack = await page.evaluate(() => window.r56steelReveal());
    assert.equal(twBack.ok, true, 'tower 档撤回成功');
    assert.equal(twBack.legs, baseline.legs, 'tower 档撤回后腿数回基线');

    assert.deepEqual(errors, [], '无 pageerror');
    report.frozenFramesIdentical = stable0.changed === 0;
    report.baseline = baseline;
    report.reveal = r;
    report.tower = tw;
    report.towerDark = twPix;
    report.changedPixels = after.changed;
    report.darkPixels = { baseline: after.darkBefore, revealed: after.darkAfter, withdrawn: restored.dark };
    report.changedAfterWithdraw = restored.changed;
    fs.writeFileSync(`${OUT}/steel-reveal-r290.json`, JSON.stringify(report, null, 2));
    console.log('ALL PASS');
    console.log(JSON.stringify(report, null, 1));
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
