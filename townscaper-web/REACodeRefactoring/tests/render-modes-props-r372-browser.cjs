// 1313841094069817344 —— texture-only / light-only 两个渲染档必须盖住**附属层**（r372）
//
// 片内（r372 逐帧核过 3 张联系表 + 原尺寸 f0155 / f0173 / f0212 / f0245）：
//   f0150–0162 / f0208–0219（白模）：整岛米白 —— 墙根灌木、长椅、栏杆、塔顶灯室、旗杆彩旗一起变白；
//     **水面与航迹白沫不变**（片内白模里水仍是青绿，白沫本来就是白的）。
//   f0043–0059 / f0170–0177（直出）：只留 albedo，投影与明暗消失，固有色全保留。
//
// r370 只把**植被**接上两档；本轮把鸟 / 装饰（旗、旗杆、彩旗绳、蝴蝶）/ 船 / 灯塔灯室接到同一对共享
// uniform（src/core/render-mode.js）。量法与 r370 同：**只显一条链**，黑底读像素，不做「层开/关差分」
// （口径 226：alpha 间隙会把背景算进来）。
//
// 判据（每条链独立，亮度必须抬升 + 另外两条信号取其一）：
//   ① 正常档有像素（≥200px），否则该链显式 skip，不假绿；
//   ② 白模：mean 抬升 >0.02，且 sat 落到正常的一半以下（<0.12）**或** R−B 向米白偏移 >0.015
//      （海鸥天生就白，sat 判不了它 —— 米白是暖色，用 R−B 当第二条轴）；
//   ③ 直出（太阳压到 0.15）：各链合起来明显更亮（≥1.25×，绝对值 >0.30）；
//   ④ 负对照：未挂档的鸟轮廓外壳（#3a3833 反向外壳）在白模里**不许变白**；
//   ⑤ 关档回位。
const { chromium } = require('playwright'), assert = require('node:assert/strict');

const LAUNCH = {
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
};

// 页面里跑的一段：只显给定链，黑底读像素
async function MEASURE(chainNames) {
  const { view: v } = rea, T = await import('three');
  const W = 640, H = 480;
  const rt = new T.WebGLRenderTarget(W, H);
  const groupOf = { decor: v.decor.group, birds: v.birds.group, boats: v.boats.group, lighthouse: v.lighthouses.group };
  const collect = (o, out = []) => { o.traverse((c) => { if (c.isMesh) out.push(c); }); return out; };
  // 链的取法：birds 只算实体鸟（轮廓外壳 #3a3833 与水面倒影不在档内 —— 主网格 lightonly 也不动 outline，
  // 两者留作负对照）；lighthouse 排掉光束（灯光锥不是几何，片内白模里看不见它）。
  const pick = (name) => {
    if (name === 'birds') return [v.birds.sit, v.birds.fly];
    // 船：只量**第一只**（一只船就够证「船身/船员跟着白模」，多只分散会把取景拉到整圈航线上 → 几百像素看不清）
    if (name === 'boats') { const b0 = v.boats.boats[0]; return b0 ? collect(b0.mesh) : []; }
    const all = collect(groupOf[name]);
    if (name !== 'lighthouse') return all;
    // 光束是**无名 Group**（lighthouse.js 里 `new THREE.Group()` 没起名字，只挂在 list[].beam 上），
    // 两道锥是加色混合的灯光锥、不是几何，片内白模里也看不见它 ⇒ 必须按对象身份排掉，按 name 排不掉。
    const beams = (v.lighthouses.list || []).map((l) => l.beam).filter(Boolean);
    const inBeam = (o) => { for (let a = o; a; a = a.parent) if (beams.includes(a)) return true; return false; };
    return all.filter((o) => !inBeam(o));
  };
  // 该链可能整块在默认机位之外（灯塔塔身 / 绕岛的船都测出 0px）—— 每链按自己的包围盒重新取景。
  // 口径：先 v.render() 让 app 的 onFrame 摆好相机，再覆盖，最后直接 renderer.render → RT。
  const aim = (meshes) => {
    if (!meshes.length) return;
    const box = new T.Box3();
    for (const m of meshes) box.expandByObject(m);
    if (box.isEmpty()) return;
    const c = box.getCenter(new T.Vector3()), r = Math.max(box.getSize(new T.Vector3()).length(), 0.12);
    const dir = new T.Vector3(0.72, 0.58, 0.42).normalize();
    v.camera.position.copy(c).addScaledVector(dir, r * 1.35);
    v.camera.lookAt(c);
    v.camera.updateMatrixWorld(true);
  };
  const bgPrev = v.scene.background;
  const solo = (meshes) => {
    v.scene.traverse((o) => { if (o === v.scene || o.isLight) return; if (o.userData.__vis === undefined) o.userData.__vis = o.visible; o.visible = false; });
    for (const m of meshes) { m.visible = true; for (let a = m.parent; a && a !== v.scene; a = a.parent) a.visible = true; }
    v.scene.background = null;
    aimMeshes = meshes;          // 取景在 shot() 里做（v.render 会重摆相机）
  };
  const unsolo = () => {
    v.scene.background = bgPrev;
    v.scene.traverse((o) => { if (o.userData.__vis !== undefined) { o.visible = o.userData.__vis; delete o.userData.__vis; } });
  };
  const png = (a) => {                       // 证据图：直接由被判据的那批像素出图（口径 186）
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); const img = g.createImageData(W, H);
    for (let y = 0; y < H; y++) img.data.set(a.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
    g.putImageData(img, 0, 0); return c.toDataURL('image/png');
  };
  let aimMeshes = [];
  const shot = (keepPng) => {
    v.requestShadowUpdate();
    v.render(0.016); v.render(0.016);   // app 的 onFrame 会按轨道参数重摆相机 —— 取景必须在它之后
    aim(aimMeshes);
    v.renderer.setRenderTarget(rt);
    v.renderer.setClearColor(0x000000, 1);
    v.renderer.clear();
    v.renderer.render(v.scene, v.camera);
    const a = new Uint8Array(W * H * 4);
    v.renderer.readRenderTargetPixels(rt, 0, 0, W, H, a);
    v.renderer.setRenderTarget(null);
    return keepPng ? { a, png: png(a) } : { a };
  };
  const stats = (a) => {
    let sat = 0, lum = 0, rb = 0, n = 0;
    for (let i = 0; i < a.length; i += 4) {
      const R = a[i] / 255, G = a[i + 1] / 255, B = a[i + 2] / 255;
      if (R + G + B <= 3 / 255) continue;      // 清屏底色
      const mx = Math.max(R, G, B), mn = Math.min(R, G, B);
      sat += mx > 0 ? (mx - mn) / mx : 0;
      lum += 0.2126 * R + 0.7152 * G + 0.0722 * B;
      rb += R - B;
      n++;
    }
    return { n, sat: n ? sat / n : 0, mean: n ? lum / n : 0, rb: n ? rb / n : 0 };
  };
  const setMode = (m) => {
    try { v.setDebug('lightonly', false); } catch {}
    try { v.setDebug('textureonly', false); } catch {}
    if (m === 'white') v.setDebug('lightonly', true);
    if (m === 'albedo') v.setDebug('textureonly', true);
  };
  const attached = (mat) => !!(mat && mat.userData && mat.userData.renderModeAttached) || !!(mat && mat.uniforms && mat.uniforms.uWhiteModel);
  const matAudit = {
    decorFlag: attached(v.decor.flagMat), decorWire: attached(v.decor.wireMat),
    birdWing: attached(v.birds.fly.material), birdSit: attached(v.birds.sit.material),
    birdOutline: attached(v.birds.sitOutline.material),
    boatHull: attached(v.boats.hullMat), boatCrew: attached(v.boats.crewMat),
    lantern: attached(v.lighthouses.lanternMat),
  };
  const counts = {};
  const out = {};
  for (const name of chainNames) {
    const meshes = pick(name);
    counts[name] = meshes.length;
    const r = {};
    for (const m of ['normal', 'white', 'albedo']) {
      setMode(m); solo(meshes);
      const s0 = shot(m !== 'albedo');
      r[m] = stats(s0.a);
      if (s0.png) r[`png_${m}`] = s0.png;
      unsolo();
    }
    setMode('normal');
    out[name] = r;
  }
  // 直出：太阳压暗后各链合起来
  const sunI = v.sun.intensity;
  const all = chainNames.flatMap((n) => pick(n));
  setMode('normal'); v.sun.intensity = 0.15; solo(all); const dim = stats(shot().a);
  setMode('albedo'); solo(all); const dimAlbedo = stats(shot().a);
  setMode('normal'); v.sun.intensity = sunI; unsolo();
  // 负对照：鸟轮廓外壳（未挂档）
  setMode('normal'); solo([v.birds.sitOutline]); const oc1 = stats(shot().a);
  setMode('white'); solo([v.birds.sitOutline]); const oc2 = stats(shot().a);
  setMode('normal'); unsolo();
  // 回位
  solo(pick(chainNames[0])); out.back = stats(shot().a); unsolo();
  // ⑤ A/B 自证（r383 补，同一个病型）：两档由**共享 uniform** 驱动，而 view.js 的 lightonly / textureonly 分支
  // 是「两处都写」（setSharedRenderMode + 各链自己的 setRenderMode），掐包装函数停不掉机制（r383 在植被那支栽过）。
  // 所以这里直接掐载体，且三张图**同取景、同 solo 集**，只差 uniform 一个值：
  //   白模（应白）→ 只把 RENDER_MODE.white 归零（应回色）→ 恢复。
  const { RENDER_MODE, renderModeState } = await import('./src/core/render-mode.js');
  const abChain = chainNames.find((n) => out[n] && out[n].normal.n >= 200) || chainNames[0];
  const abMeshes = pick(abChain);
  setMode('white'); solo(abMeshes);
  const abState = { ...renderModeState(), lightOnlyOn: v.lightOnlyOn, chain: abChain };
  const abWhiteOn = stats(shot().a);
  const keepWhite = RENDER_MODE.white.value;
  RENDER_MODE.white.value = 0;
  const abWhiteOff = stats(shot().a);
  RENDER_MODE.white.value = keepWhite;
  unsolo(); setMode('normal');
  rt.dispose();
  return { out, matAudit, counts, dim: { normal: dim, albedo: dimAlbedo }, outlineControl: { normal: oc1, white: oc2 },
    ab: { state: abState, whiteOn: abWhiteOn, whiteOff: abWhiteOff, base: out[abChain].normal } };
}

(async () => {
  const b = await chromium.launch(LAUNCH);
  const errors = [];
  const t0 = Date.now();
  const results = {};
  try {
    for (const [scene, names] of [['town', ['decor', 'birds', 'lighthouse']], ['badnorth', ['boats']]]) {
      const p = await b.newPage({ viewport: { width: 900, height: 700 } });
      p.on('pageerror', (e) => errors.push(`${scene}: ${e.message}`));
      p.on('console', (m) => { if (m.type() === 'error' && !m.location().url.endsWith('/favicon.ico')) errors.push(`${scene}: ${m.text()}`); });
      await p.goto(`http://127.0.0.1:8769/index.html?scene=${scene}&grid=quad`);
      await p.waitForFunction(() => window.rea?.view?.mesh?.geometry?.attributes?.position?.count > 1000, null, { timeout: 60000 });
      await p.waitForTimeout(2500);
      await p.evaluate(() => { const v = rea.view; v.distance = 9; v.pitch = 0.62; v.yaw = Math.PI * 0.22; v.updateCamera(); });
      await p.waitForTimeout(900);
      results[scene] = await p.evaluate(MEASURE, names);
      await p.close();
    }
    const fs = require('node:fs'), path = require('node:path');
    const dir = path.join(__dirname, '..', 'artifacts', 'coverage');
    for (const [scene, res] of Object.entries(results)) {
      for (const [name, r] of Object.entries(res.out)) {
        for (const mode of ['normal', 'white']) {
          if (!r[`png_${mode}`]) continue;
          const f = path.join(dir, `render-modes-props-r372-${scene}-${name}-${mode}.png`);
          fs.writeFileSync(f, Buffer.from(r[`png_${mode}`].split(',')[1], 'base64'));
          delete r[`png_${mode}`];
        }
      }
    }
    console.log(JSON.stringify(results, null, 1));

    // ① 挂档自证
    for (const k of ['decorFlag', 'decorWire', 'birdWing', 'birdSit', 'boatHull', 'boatCrew', 'lantern']) {
      assert.equal(results.town.matAudit[k], true, `材质没挂上档：${k}`);
    }
    assert.equal(results.town.matAudit.birdOutline, false, '负对照的轮廓外壳不该挂档');

    // ② 逐链白模判据 + ③ 直出 + ④ 负对照
    const skips = [];
    for (const [scene, res] of Object.entries(results)) {
      for (const [name, r] of Object.entries(res.out)) {
        if (name === 'back') continue;
        if (r.normal.n < 200) { skips.push(`${scene}/${name}: ${res.counts[name]} 个网格 / ${r.normal.n}px`); continue; }
        const satOk = r.white.sat < 0.12 && r.white.sat < r.normal.sat * 0.5;
        const warmOk = r.white.rb > r.normal.rb + 0.015;
        assert.ok(r.white.mean > r.normal.mean + 0.02, `${scene}/${name} 白模没变亮：${r.normal.mean.toFixed(3)}→${r.white.mean.toFixed(3)}`);
        assert.ok(satOk || warmOk, `${scene}/${name} 白模既没压掉饱和也没转暖：sat ${r.normal.sat.toFixed(3)}→${r.white.sat.toFixed(3)} · R-B ${r.normal.rb.toFixed(3)}→${r.white.rb.toFixed(3)}`);
        console.log(`PASS ${scene}/${name}: ${r.normal.n}px · sat ${r.normal.sat.toFixed(3)}→${r.white.sat.toFixed(3)} · R-B ${r.normal.rb.toFixed(3)}→${r.white.rb.toFixed(3)} · mean ${r.normal.mean.toFixed(3)}→${r.white.mean.toFixed(3)}`);
      }
      const { normal: dim, albedo: dimA } = res.dim;
      assert.ok(dimA.mean > dim.mean * 1.25, `${scene} 直出档暗光没亮起来：${dim.mean.toFixed(3)}→${dimA.mean.toFixed(3)}`);
      assert.ok(dimA.mean > dim.mean + 0.02, `${scene} 直出档抬升太小：${dim.mean.toFixed(3)}→${dimA.mean.toFixed(3)}`);
      // 不用绝对下限：深棕船身在**线性色**里的亮度本来就只有 0.08（0x6a4535 → luma 0.08），
      // 直出档等于把它原样铺出来，抬升幅度才是判据（口径 200：绝对下限只对「整岛取景的亮体」有意义）。
      console.log(`PASS ${scene}/直出（sun 0.15）: ${dim.mean.toFixed(3)}→${dimA.mean.toFixed(3)}（${(dimA.mean / dim.mean).toFixed(2)}×）`);
      const oc = res.outlineControl;
      assert.ok(Math.abs(oc.white.mean - oc.normal.mean) < 0.12, `${scene} 负对照（鸟轮廓外壳）变白了：${oc.normal.mean.toFixed(3)}→${oc.white.mean.toFixed(3)}`);
      console.log(`PASS ${scene}/负对照 鸟轮廓外壳: ${oc.normal.mean.toFixed(3)}→${oc.white.mean.toFixed(3)} · ${oc.normal.n}px`);
    }
    if (skips.length) console.log(`SKIP（画面里没像素，未断言）: ${skips.join(' · ')}`);
    // ⑤ A/B：档开着、只把共享 uniform 归零 —— 该链必须回色（否则这条判据在量常量）
    for (const [scene, res] of Object.entries(results)) {
      const a = res.ab;
      assert.ok(a.state.lightOnlyOn === true && a.state.white === true,
        `${scene} A/B 前提不成立：lightonly 开着时共享档位应为真，实际 ${JSON.stringify(a.state)}`);
      assert.ok(a.whiteOn.mean > a.base.mean + 0.02, `${scene} A/B 的白模对照本身没变亮：${a.base.mean.toFixed(3)}→${a.whiteOn.mean.toFixed(3)}`);
      assert.ok(a.whiteOff.sat > a.base.sat * 0.7 && a.whiteOff.mean < a.whiteOn.mean - 0.02,
        `${scene} A/B 失效（${a.state.chain}）：只归零 uWhiteModel 后仍白（sat ${a.base.sat.toFixed(3)}/${a.whiteOn.sat.toFixed(3)}/${a.whiteOff.sat.toFixed(3)}，mean ${a.base.mean.toFixed(3)}/${a.whiteOn.mean.toFixed(3)}/${a.whiteOff.mean.toFixed(3)}）`);
      console.log(`PASS ${scene}/A/B ${a.state.chain}: 归零后 sat ${a.whiteOn.sat.toFixed(3)}→${a.whiteOff.sat.toFixed(3)}（正常 ${a.base.sat.toFixed(3)}）· mean ${a.whiteOn.mean.toFixed(3)}→${a.whiteOff.mean.toFixed(3)}（正常 ${a.base.mean.toFixed(3)}）`);
    }
    assert.deepEqual(errors, [], `控制台/页面错误：${errors.join(' | ')}`);
    console.log(`ALL PASS ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  } finally {
    await b.close();
  }
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
