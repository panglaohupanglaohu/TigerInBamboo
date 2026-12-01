// r387 · 地被丛「上限抽稀」门禁（959530111187013632 抓出的缺口）
// 缺口：`max.tufts` 顶满后旧实现按 cell 遍历序 `break`/砍尾 ⇒ 后遍历到的台地/城区系统性秃掉。
// 判据（不是「有没有草」，而是「丢得均不均匀」）：
//   ① 默认档不被顶满：quad 需求 8263 / mixed 6059，`tuftDropped === 0`；
//   ② 故意把上限压到 1000 制造溢出：`drawn === 1000`、`stride ≈ demand/1000`；
//   ③ 抽稀后**空间均匀**：世界 xz 上 4×4 分箱里 ≥14/16 有丛（角落是水）、CV ≤ 0.6（砍尾实现必出现整片空箱）；
//   ④ 尾部区域（世界 bbox 的 x 最大 1/8）保留率与整体同量级 ⇒ 直接打「后遍历区域秃掉」这一条；
//   ⑤ 画面 A/B：默认档 vs cap=1000 的草像素差 > 0（草层真的在画，且抽稀不是全灭）。
// 用法：NODE_PATH=/tmp/pw-shim:<REA-agent>/node_modules node tests/tuft-cap-uniformity-r387-browser.cjs
const { chromium } = require('playwright');
const fs = require('fs');
const assert = require('node:assert/strict');

const checks = [];
const check = (name, ok, detail) => {
  checks.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`);
  return ok;
};

let gen = 0;
async function load(p, grid, cap) {
  // gen 只用来让 location.search 每次都不同：否则第一次加载的 search 与目标相同，waitForFunction 会
  // 立刻在**旧页**上通过，随后 navigations 期间 rea 是 undefined
  const search = `?scene=terrain&grid=${grid}` + (cap ? `&tuftMax=${cap}` : '') + `&probe=${++gen}`;
  await p.evaluate((u) => { document.querySelector('iframe').src = 'index.html' + u; }, search);
  // 用「新页自己的 location.search」当就绪信号：只等 tuftDemand>0 会读到上一页的 stats（探针里踩过这个坑）
  await p.waitForFunction((s) => {
    const f = document.querySelector('iframe');
    try { return f.contentWindow.location.search === s && f.contentWindow.rea?.view?.vegetation?.stats?.tuftDemand > 0; }
    catch (e) { return false; }
  }, search, { timeout: 240000 });
  await p.waitForTimeout(200);
  return p.evaluate(() => {
    const w = document.querySelector('iframe').contentWindow;
    const v = w.rea.view.vegetation, S = v.stats;
    const n = v.tufts.count, arr = v.tufts.instanceMatrix.array;
    const pos = [];
    for (let i = 0; i < n; i++) pos.push([arr[i * 16 + 12], arr[i * 16 + 14]]);   // 只要 xz
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of pos) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
    const B = 4, bins = Array.from({ length: B * B }, () => 0);
    for (const [x, z] of pos) {
      const bx = Math.min(B - 1, Math.floor((x - minX) / (maxX - minX + 1e-9) * B));
      const bz = Math.min(B - 1, Math.floor((z - minZ) / (maxZ - minZ + 1e-9) * B));
      bins[bz * B + bx]++;
    }
    const tail = pos.filter(([x]) => x > maxX - (maxX - minX) / 8).length;
    const head = pos.filter(([x]) => x < minX + (maxX - minX) / 8).length;
    return {
      demand: S.tuftDemand, drawn: S.tuftDrawn, stride: S.tuftStride, dropped: S.tuftDropped,
      count: n, flowers: S.flowers, bins, tail, head,
      bbox: [minX, maxX, minZ, maxZ].map((v2) => +v2.toFixed(3)),
    };
  });
}

const cv = (a) => {
  const m = a.reduce((x, y) => x + y, 0) / a.length;
  const s = Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length);
  return m ? s / m : 0;
};

(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const out = { checks, reports: [], errors };
  try {
    await p.goto('http://localhost:8769/level-flora.html');

    /* ① 默认档：两套网格都不该顶满 */
    for (const grid of ['quad', 'mixed']) {
      const r = await load(p, grid, 0);
      out.reports.push({ grid, cap: 'default', ...r });
      console.log(grid, 'default', JSON.stringify({ ...r, bins: r.bins.length }));
      check(`${grid} 默认档不丢丛（demand ${r.demand} / drawn ${r.drawn}）`, r.dropped === 0 && r.drawn === r.demand && r.stride === 1);
      check(`${grid} 默认档达到片内密度量级（>6000 丛）`, r.drawn > 6000, `drawn=${r.drawn}`);
      // 4×4 箱里有 1–2 个角落在水里（岛上本来没草），所以判「≥14/16 箱有丛」而不是「全非空」
      check(`${grid} 默认档覆盖 ≥14/16 箱`, r.bins.filter((n) => n > 0).length >= 14, `非空 ${r.bins.filter((n) => n > 0).length}/16 bins=${JSON.stringify(r.bins)}`);
      check(`${grid} 默认档分箱 CV ≤ 0.6`, cv(r.bins) <= 0.6, `CV=${cv(r.bins).toFixed(3)}`);
    }

    /* ② 故意溢出：上限压到 1000，看抽稀是否均匀 */
    const s = await load(p, 'quad', 1000);
    out.reports.push({ grid: 'quad', cap: 1000, ...s });
    console.log('quad', 'cap1000', JSON.stringify(s));
    check('溢出档真的被截（drawn === 1000）', s.drawn === 1000 && s.dropped > 5000, `drawn=${s.drawn} dropped=${s.dropped}`);
    check('溢出档 stride ≈ demand/drawn', Math.abs(s.stride - s.demand / 1000) < 0.01, `stride=${s.stride}`);
    check('溢出档覆盖 ≥14/16 箱（砍尾实现会整片空）', s.bins.filter((n) => n > 0).length >= 14, `非空 ${s.bins.filter((n) => n > 0).length}/16 bins=${JSON.stringify(s.bins)}`);
    check('溢出档分箱 CV ≤ 0.6（不是按格序砍尾）', cv(s.bins) <= 0.6, `CV=${cv(s.bins).toFixed(3)}`);
    // ④ 尾部保留率：等距抽稀下，尾部 1/8 与头部 1/8 的数量应同量级；砍尾实现里尾部 ≈ 0
    const ratio = s.head ? s.tail / s.head : 0;
    check('溢出档尾部区域没被饿死（tail/head ≥ 0.4）', ratio >= 0.4, `tail=${s.tail} head=${s.head} ratio=${ratio.toFixed(2)}`);

    /* ⑤ 画面：默认档草层有像素、抽稀档明显更稀 */
    const px = await p.evaluate(async () => {
      const w = document.querySelector('iframe').contentWindow;
      const v = w.rea.view.vegetation, R = w.rea.view.renderer, S = w.rea.view.scene, C = w.rea.view.camera;
      const T = await w.eval("import('three')");
      const rt = new T.WebGLRenderTarget(640, 480), old = R.getRenderTarget();
      const a = new Uint8Array(640 * 480 * 4), b2 = new Uint8Array(640 * 480 * 4);
      const grab = () => { R.setRenderTarget(rt); R.render(S, C); R.readRenderTargetPixels(rt, 0, 0, 640, 480, a); R.setRenderTarget(old); return Uint8Array.from(a); };
      const on = grab();
      const tv = v.tufts.visible, fv = v.flowers.visible;
      v.tufts.visible = false; v.flowers.visible = false;
      const off = grab();
      v.tufts.visible = tv; v.flowers.visible = fv;
      rt.dispose();
      let diff = 0;
      for (let i = 0; i < on.length; i += 4) if (on[i] !== off[i] || on[i + 1] !== off[i + 1] || on[i + 2] !== off[i + 2]) diff++;
      return { diff };
    });
    check('cap=1000 时草层仍在画（差分 > 2000px）', px.diff > 2000, `diff=${px.diff}`);
    await p.screenshot({ path: 'artifacts/coverage/tuft-cap-1000-r387.png' });

    const d = await load(p, 'quad', 0);
    await p.screenshot({ path: 'artifacts/coverage/tuft-cap-default-r387.png' });
    check('默认档 vs cap1000 的实画丛数差异 = 需求 - 1000', d.drawn - s.drawn === d.demand - 1000, `${d.drawn} - ${s.drawn} vs ${d.demand} - 1000`);

    assert.deepEqual(errors, []);
    const failed = checks.filter((c) => !c.ok);
    fs.writeFileSync('artifacts/coverage/tuft-cap-uniformity-r387.json', JSON.stringify(out, null, 2));
    if (failed.length) { console.error(`FAILED ${failed.length}: ${failed.map((f) => f.name).join(' | ')}`); process.exit(1); }
    console.log(`ALL PASS ${checks.length} checks`);
  } finally {
    await b.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
