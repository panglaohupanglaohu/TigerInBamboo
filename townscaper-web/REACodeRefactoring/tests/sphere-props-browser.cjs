/**
 * 1768627849529893109 · 附属层贴球 —— 浏览器运行验收（r286）
 * 真页面（sphere-runtime.html → index.html?scene=terrain&grid=mixed）上量：
 *  ① 植被/装饰的实例矩阵贴球后，平移是否落在半径 R+y 上、实例上轴是否与该点径向同向；
 *  ② 灯塔（锚点式子树）是否落在 R+y 上、姿态是否换了基；
 *  ③ 贴球档 vs 附属层不贴球档（props=0）的整幅像素差 + 同状态重读噪声；
 *  ④ 关闭贴球后矩阵是否逐位还原（可逆），以及隐藏名单是不是真的被藏起来。
 */
const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const errors = [];
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await p.goto('http://localhost:8769/sphere-runtime.html');
    await p.waitForFunction(() => window.sphereRuntime?.stats?.props, null, { polling: 100 });
    // 附属层是 450ms 后 refresh 的（birdsReady 错峰），等植被真的长出实例
    await p.waitForFunction(() => (window.sphereRuntime?.api?.view?.spherePropStats?.instances || 0) > 200, null, { polling: 200, timeout: 20000 });
    const report = await p.evaluate(async () => {
      const { api } = window.sphereRuntime, { view } = api;
      const THREE = await document.querySelector('#scene').contentWindow.eval("import('three')");
      const st = view.sphereWrapStats, R = st.radius, center = [0, -R, 0];
      const target = new THREE.WebGLRenderTarget(320, 240), renderer = view.renderer, old = renderer.getRenderTarget();
      const read = () => { renderer.setRenderTarget(target); renderer.render(view.scene, view.camera); const a = new Uint8Array(320 * 240 * 4); renderer.readRenderTargetPixels(target, 0, 0, 320, 240, a); return a; };
      const diff = (a, c) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== c[i] || a[i + 1] !== c[i + 1] || a[i + 2] !== c[i + 2]) n++; return n; };
      // 逐实例量：平移径向残差 + 上轴与径向的 |dot|
      const scan = (mesh, count) => {
        const a = mesh.instanceMatrix.array;
        // 平面快照里的 y = 该实例离球面的高度（贴球按 R+y 落点，所以残差要减掉 y，不能拿 R 直接比）
        const flat = mesh.userData?.__sphereFlat?.matrices || null;
        let maxRadial = 0, maxUp = 0, n = 0, yMin = Infinity, yMax = -Infinity;
        const v = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), m = new THREE.Matrix4();
        for (let i = 0; i < count; i++) {
          const o = i * 16;
          if (Math.abs(a[o + 12]) + Math.abs(a[o + 13]) + Math.abs(a[o + 14]) < 1e-9 && Math.abs(a[o]) + Math.abs(a[o + 5]) < 1e-6) continue;  // 空实例
          n++;
          const r = Math.hypot(a[o + 12] - center[0], a[o + 13] - center[1], a[o + 14] - center[2]);
          const yPlanar = flat ? flat[o + 13] : 0;
          maxRadial = Math.max(maxRadial, Math.abs(r - (R + yPlanar)));
          yMin = Math.min(yMin, a[o + 13]); yMax = Math.max(yMax, a[o + 13]);
          // 直接读矩阵第 2 列（局部 +Y 的世界像），不经过四元数 —— 平面→球面的映射本身是
          // 保距的**反射**（e1×e2 = −up），setFromRotationMatrix 对反射阵无意义（r286 实测会读出假差）。
          const ul = Math.hypot(a[o + 4], a[o + 5], a[o + 6]) || 1;
          const upx = a[o + 4] / ul, upy = a[o + 5] / ul, upz = a[o + 6] / ul;
          const rl = Math.hypot(a[o + 12] - center[0], a[o + 13] - center[1], a[o + 14] - center[2]) || 1;
          const rx = (a[o + 12] - center[0]) / rl, ry = (a[o + 13] - center[1]) / rl, rz = (a[o + 14] - center[2]) / rl;
          // 草/树自带倾斜 ⇒ 判据是「换基前后同一个倾角」：平面档 up 与 +Y 的夹角 == 贴球后 up 与径向的夹角
          let ang0 = 0;
          if (flat) {
            const fl = Math.hypot(flat[o + 4], flat[o + 5], flat[o + 6]) || 1;
            ang0 = Math.acos(Math.min(1, Math.abs(flat[o + 5] / fl)));
          }
          const ang1 = Math.acos(Math.min(1, Math.abs(upx * rx + upy * ry + upz * rz)));
          maxUp = Math.max(maxUp, Math.abs(ang1 - ang0));
        }
        return { n, maxRadial, maxUp, yMin, yMax };
      };
      const veg = view.vegetation;
      /* r391：crowns 是 **3 个变体**各一个 InstancedMesh（`CROWNS` 三种树冠各一份），
       * 原来只扫 `crowns[0].m` 就把「第 1 变体的实例数」当成了「树的总数」——
       * 于是台账里出现「crowns 36→10」这种跨轮不可比的读数（r286 vs r389）。
       * 这里三个变体全扫，并给出总数 + 变体明细，便于与 `veg.stats.trees` 对账。 */
      const crownScans = veg.crowns.map((c) => scan(c.m, c.m.count));
      const crowns = {
        n: crownScans.reduce((a, s) => a + s.n, 0),
        maxRadial: Math.max(...crownScans.map((s) => s.maxRadial)),
        maxUp: Math.max(...crownScans.map((s) => s.maxUp)),
        perVariant: crownScans.map((s) => s.n),
        meshCounts: veg.crowns.map((c) => c.m.count),
        treesFromStats: veg.stats?.trees ?? null,
        trunks: veg.trunks?.count ?? null,
      };
      const layers = {
        tufts: scan(veg.tufts, veg.tufts.count),
        shrubs: scan(veg.shrubs, veg.shrubs.count),
        crowns,
        flags: scan(view.decor.flags, view.decor.flags.count),
      };
      const out = { R, propStats: view.spherePropStats, layers, hidden: {}, wrapped: null, flat: null, restored: null, noise: null };
      // 隐藏名单里的层真的不可见
      for (const n of view.spherePropStats.hidden) {
        const obj = n === 'birds' ? view.birds.group : n === 'boats' ? view.boats.group
          : n === 'butterflies' ? view.decor.butterflies : n === 'smoke' ? view.smoke.group
            : n === 'effects' ? view.effects.group : view.navLayer.group;
        out.hidden[n] = !obj.visible;
      }
      const wrapped = read();
      // ③ 附属层不贴球（地形/海面仍贴）——同相机同帧对照
      const snapTufts = Float32Array.from(veg.tufts.instanceMatrix.array.slice(0, veg.tufts.count * 16));
      view.setSphereWrap({ on: true, R, mode: st.mode, sea: true, radialUp: true, props: false });
      out.flat = { pixels: diff(wrapped, read()), layers: { tufts: scan(veg.tufts, veg.tufts.count) }, propStats: view.spherePropStats,
        birdsVisible: view.birds.group.visible, boatsVisible: view.boats.group.visible };
      // 复原（props 开）→ 像素回位 + 矩阵回位
      view.setSphereWrap({ on: true, R, mode: st.mode, sea: true, radialUp: true, props: true });
      const back = read();
      out.restored = { pixels: diff(wrapped, back) };
      let maxMat = 0;
      const a1 = veg.tufts.instanceMatrix.array;
      for (let i = 0; i < snapTufts.length; i++) maxMat = Math.max(maxMat, Math.abs(a1[i] - snapTufts[i]));
      out.restored.maxMatrixDiff = maxMat;
      out.noise = diff(wrapped, read());
      renderer.setRenderTarget(old); target.dispose();
      out.version = api.world.version;
      return out;
    });
    await p.waitForTimeout(400);
    await p.screenshot({ path: 'artifacts/coverage/sphere-props-r286.png', fullPage: true });
    // 关贴球后应逐位还原成平面
    const offMode = await p.evaluate(() => {
      const { api } = window.sphereRuntime, { view } = api;
      const before = Float32Array.from(view.vegetation.tufts.instanceMatrix.array.slice(0, view.vegetation.tufts.count * 16));
      const flat0 = Float32Array.from(view.vegetation.tufts.userData.__sphereFlat.matrices.slice(0, view.vegetation.tufts.count * 16));
      view.setSphereWrap({ on: false });
      const after = Float32Array.from(view.vegetation.tufts.instanceMatrix.array.slice(0, view.vegetation.tufts.count * 16));
      let d = 0; for (let i = 0; i < after.length; i++) d = Math.max(d, Math.abs(after[i] - flat0[i]));
      const res = { maxDiffVsSnapshot: d, birdsVisible: view.birds.group.visible, boatsVisible: view.boats.group.visible, propStats: view.spherePropStats };
      view.setSphereWrap({ on: true, R: 8, mode: 'sphere', sea: true, radialUp: true, props: true });
      return res;
    });
    if (errors.length) throw Error(errors.join('\n'));
    const L = report.layers, S = report.propStats;
    if (!(S.instances > 200)) throw Error('贴球实例太少: ' + S.instances);
    if (!(S.maxRadialError < 1e-4)) throw Error('实例径向残差过大: ' + S.maxRadialError);
    for (const k of ['tufts', 'shrubs']) {
      if (!(L[k].n > 0)) throw Error(k + ' 没有实例');
      if (!(L[k].maxRadial < 1e-4)) throw Error(k + ' 平移不在半径 R 上: ' + L[k].maxRadial);
      if (!(L[k].maxUp < 1e-3)) throw Error(k + ' 姿态没按换基走（倾角差 rad）: ' + L[k].maxUp);
    }
    if (!(L.crowns.n > 0)) throw Error('crowns 没有实例');
    if (!(L.crowns.maxRadial < 1e-4)) throw Error('crowns 平移不在半径 R 上: ' + L.crowns.maxRadial);
    if (!(L.crowns.maxUp < 1e-3)) throw Error('crowns 姿态没按换基走（倾角差 rad）: ' + L.crowns.maxUp);
    /* r391 口径锁：变体明细之和 == stats.trees == 树干实例数，三者不一致就说明「crowns」
     * 这行读数又变成了某一变体的局部量（上一轮就是拿第 1 变体当总数）。 */
    const CV = L.crowns;
    if (!(CV.perVariant.reduce((a, b) => a + b, 0) === CV.n)) throw Error('crowns 变体明细之和 != 总数: ' + JSON.stringify(CV.perVariant) + ' vs ' + CV.n);
    if (!(CV.treesFromStats === CV.n)) throw Error('crowns 总数 != veg.stats.trees: ' + CV.n + ' vs ' + CV.treesFromStats);
    if (!(CV.trunks === CV.n)) throw Error('crowns 总数 != 树干实例数: ' + CV.n + ' vs ' + CV.trunks);
    if (!(CV.meshCounts.every((c, i) => c >= CV.perVariant[i]))) throw Error('实例数超过 mesh 容量: ' + JSON.stringify(CV.meshCounts) + ' vs ' + JSON.stringify(CV.perVariant));
    if (!(S.anchored >= 0)) throw Error('锚点式层统计缺失');
    if (!(report.noise === 0)) throw Error('同状态重读像素不一致: ' + report.noise);
    if (!(report.flat.pixels > 1000)) throw Error('贴球/不贴球画面几乎相同: ' + report.flat.pixels);
    if (!(report.flat.layers.tufts.maxRadial > report.layers.tufts.maxRadial)) throw Error('对照档的实例应当在平面上（径向残差应更大）: ' + report.flat.layers.tufts.maxRadial);
    if (!(report.restored.pixels === 0)) throw Error('开↔关回位像素不一致: ' + report.restored.pixels);
    if (!(report.restored.maxMatrixDiff === 0)) throw Error('回位矩阵不一致: ' + report.restored.maxMatrixDiff);
    if (!(offMode.maxDiffVsSnapshot === 0)) throw Error('关贴球后没逐位还原: ' + offMode.maxDiffVsSnapshot);
    if (!offMode.birdsVisible || !offMode.boatsVisible) throw Error('关贴球后动态层没恢复可见');
    if (!Object.values(report.hidden).every(Boolean)) throw Error('隐藏名单里有层仍然可见: ' + JSON.stringify(report.hidden));
    fs.writeFileSync('artifacts/coverage/sphere-props-browser.json', JSON.stringify({ report, offMode, errors }, null, 2));
    console.log('PASS 附属层贴球：', JSON.stringify({ R: report.R, propStats: S, layers: L, flat: report.flat.pixels, restored: report.restored, noise: report.noise, hidden: report.hidden, offMode }));
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
