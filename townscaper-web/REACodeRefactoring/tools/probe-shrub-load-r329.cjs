// r329 探针：r328 记「同一机位、同一份代码，4 次独立加载 3 画 1 不画」。
// 要分清的三种可能（先量再动）：
//   A. 着色分支没进程序（uShrub 不在 uniforms / program 里没这段）—— 编译期；
//   B. 进了程序但判据恒假 —— 顶面 aEdge 恒 1（r53 那个路由坑的复现形态），或 aField.z / aUp 不对 —— 数据期；
//   C. 判据真、像素真变，只是这一帧没画（合成器/时序）—— 帧期。
// 做法：连开 N 次独立加载，每次只量「结构性读数」，不做任何视觉判定：
//   ① 活网格（带 aEdge 的 mesh）逐属性直方图（aEdge <0 / 0..0.999 / ==1）；
//   ② 顶面顶点里 aEdge<0.999 的条数（只有它们才可能被 shrubApply 命中）；
//   ③ uShrub 开关差像素 + 开关前后 uniform 值 + programs 数 + render.calls；
//   ④ view.mesh 的几何引用、world.version、mesh.buildVersion。
const { chromium } = require('playwright');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const URL = 'http://127.0.0.1:8769/index.html?scene=terrain';
const N = Number(process.argv[2] || 6);

const PROBE = () => {
  const { view, world } = window.rea;
  const gl = view.renderer.getContext();
  const W = view.renderer.domElement.width, H = view.renderer.domElement.height;
  const grab = () => { view.render(0); const b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
  document.getElementById('hud')?.style.setProperty('display', 'none');

  // ① 活网格属性直方图（含顶面口径）
  const meshes = [];
  view.scene.traverse((o) => {
    const g = o.geometry;
    const e = g?.getAttribute?.('aEdge'), f = g?.getAttribute?.('aField');
    if (!o.isMesh || !e || !f) return;
    let neg = 0, mid = 0, one = 0, topNeg999 = 0, top = 0;
    for (let i = 0; i < e.count; i++) {
      const v = e.getX(i), fz = f.getZ(i);
      if (v < -0.5) neg++; else if (v < 0.999) mid++; else one++;
      if (fz > 0.5 && fz < 1.5) { top++; if (v < 0.999) topNeg999++; }
    }
    meshes.push({ name: o.name || o.type, verts: e.count, neg, mid, one, topVerts: top, topNeg999, visible: o.visible, matId: o.material?.id, isViewMesh: o === view.mesh });
  });

  // ② 开关差（同一 evaluate 内 on→off→on，避免跨 evaluate 的异步构景）
  view.setDebug('shrubtex', false); const offA = grab();
  view.setDebug('shrubtex', true); const on = grab();
  view.setDebug('shrubtex', false); const offB = grab();
  view.setDebug('shrubtex', true);
  let diff = 0, selfDiff = 0;
  for (let p = 0; p < W * H; p++) {
    const i = p * 4;
    if (Math.abs(on[i] - offA[i]) + Math.abs(on[i + 1] - offA[i + 1]) + Math.abs(on[i + 2] - offA[i + 2]) > 12) diff++;
    if (Math.abs(offB[i] - offA[i]) + Math.abs(offB[i + 1] - offA[i + 1]) + Math.abs(offB[i + 2] - offA[i + 2]) > 12) selfDiff++;
  }

  return {
    W, H,
    shrubOn: view.shrubOn?.value,
    diffPx: diff, offSelfDiffPx: selfDiff,
    programs: view.renderer.info.programs?.length || 0,
    calls: view.renderer.info.render.calls,
    worldVersion: world?.version, builtVersion: view.mesh?.builtVersion,
    meshCount: meshes.length,
    meshes,
    // 着色器里那段分支是否真的在程序里（读 view.mesh.material 的 program，取不到就报 undefined）
    hasShrubBranch: (() => { try { const p = view.renderer.properties?.get?.(view.mesh?.material)?.currentProgram; const src = p?.fragmentShader || ''; return { len: src.length, shrubApply: src.includes('shrubApply'), vEdgeGate: src.includes('vEdge < 0.999') }; } catch (e) { return { error: String(e).slice(0, 120) }; } })(),
  };
};

(async () => {
  const browser = await chromium.launch({
    executablePath: CHROME, headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const runs = [];
  for (let k = 0; k < N; k++) {
    const ctx = await browser.newContext({ viewport: { width: 900, height: 700 } });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
    try {
      await page.goto(URL, { waitUntil: 'load' });
      await page.waitForFunction(() => window.rea?.view?.renderer?.info?.render?.calls > 0, null, { polling: 200, timeout: 90000 });
      await page.waitForFunction(() => (window.rea?.world?.cells?.length || 0) > 200, null, { polling: 200, timeout: 90000 });
      const r = await page.evaluate(PROBE);
      runs.push({ load: k + 1, ...r, errs: errs.slice(0, 3) });
      console.log(JSON.stringify({ load: k + 1, diffPx: r.diffPx, shrubOn: r.shrubOn, meshCount: r.meshCount, meshes: r.meshes.map((m) => `${m.name}:${m.verts}/${m.neg}/${m.mid}/${m.topNeg999}-of-${m.topVerts}`), branch: r.hasShrubBranch, errs: errs.slice(0, 2) }));
    } catch (e) {
      runs.push({ load: k + 1, fatal: String(e).slice(0, 200) });
      console.log(JSON.stringify({ load: k + 1, fatal: String(e).slice(0, 160) }));
    }
    await Promise.race([page.close({ runBeforeUnload: false }).catch(() => {}), new Promise((r) => setTimeout(r, 8000))]);
    await Promise.race([ctx.close().catch(() => {}), new Promise((r) => setTimeout(r, 8000))]);
  }
  require('node:fs').writeFileSync('artifacts/coverage/_probe-shrub-load-r329.json', JSON.stringify(runs, null, 1));
  console.log('WROTE artifacts/coverage/_probe-shrub-load-r329.json');
  await Promise.race([browser.close().catch(() => {}), new Promise((r) => setTimeout(r, 8000))]);
  process.exit(0);
})().catch((e) => { console.error('PROBE FAIL', e); process.exit(1); });
