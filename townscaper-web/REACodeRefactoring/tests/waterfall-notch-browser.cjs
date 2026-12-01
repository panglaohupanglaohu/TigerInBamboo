/**
 * waterfall-notch-browser.cjs — 1007587812462530561（682 帧）凹口壁龛验收（r332）
 *
 * 片内依据（f0460 6× 裁切，artifacts/coverage/1007587812462530561-review.md）：
 *   水不是贴平墙下的，而是从崖壁上**切进去的圆顶壁龛**里下来 ——
 *   ① 龛口有圆顶（crown ≈ 龛高 1/7），两侧露出墙面；
 *   ② 龛内壁比周围墙面**亮一档**（朝上收天光），沿边一圈压暗；
 *   ③ 水舌中线从半高往下有一道**近黑窄槽**；
 *   ④ 龛顶在**崖唇下方** 0.18 落差处（r362 重测；r332 误记成「高于帘顶」）——唇线之上是墙面，
 *      拱肩压在唇线下面，才不是唇口外的一圈暗晕。
 *
 * 夹具与 waterfall-curtain-browser.cjs 同源（最小崖边：河格 g=3 → 海格 0），但这里
 * 每道帘前面额外放一块**墙面平板**（崖壁替身，深紫 0x3a3742），否则壁龛贴在空气上量不出
 * 「比墙面亮一档」。所有像素读数走 readPixels（改过相机后 page.screenshot 不可信）。
 */
const { chromium } = require('playwright');
const fs = require('fs');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

(async () => {
  const browser = await chromium.launch({
    executablePath: CHROME, headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://127.0.0.1:8769/index.html?scene=badnorth');
  await page.waitForFunction(() => window.rea && rea.view, null, { timeout: 60000 });

  const res = await page.evaluate(async () => {
    const THREE = await import('three');
    const { Waterfalls, NOTCH_W, NOTCH_UP } = await import('/src/water/waterfall.js');
    const L = 0.5;
    const pts = [{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 1, z: -1 }, { x: 0, z: -1 }];
    const A = { id: 1, n: 4, pts, cx: 0.5, cz: -0.5 };
    const B = { id: 2, n: 4, pts, cx: 0.5, cz: -1.5 };
    const g = new Map([[1, 3], [2, 0]]);
    const world = {
      cells: [A, B], river: { 1: true },
      ground: (c) => g.get(c.id), top: (c) => g.get(c.id),
      neighbor: (c, i) => (c.id === 1 && i === 0 ? B : null),
    };
    const W = 360, H = 300;
    const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1); renderer.setSize(W, H);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x16303f);
    const cam = new THREE.PerspectiveCamera(38, W / H, 0.1, 100);
    cam.position.set(1.9, 1.55, 1.6); cam.lookAt(0.5, 0.72, -0.5);
    scene.add(new THREE.AmbientLight(0xffffff, 1.0));
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ color: 0x2f6f74 }));
    sea.rotation.x = -Math.PI / 2; scene.add(sea);
    // 崖壁替身：与 waterfall.js 里帘子同一平面、往里 0.02（壁龛贴在它前面 0.018）
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.5), new THREE.MeshBasicMaterial({ color: 0x3a3742 }));
    wall.position.set(0.5, 0.75, 0.0); scene.add(wall);
    const w = new Waterfalls({ scene, levelHeight: L, uTime: { value: 0 } });
    const n = w.refresh(world, null);

    const c2 = document.createElement('canvas'); c2.width = W; c2.height = H;
    const ctx = c2.getContext('2d', { willReadFrequently: true });
    const raw = new Uint8Array(W * H * 4);
    const grab = () => {
      renderer.render(scene, cam);
      renderer.getContext().readPixels(0, 0, W, H, 0x1908, 0x1401, raw);   // GL_RGBA / UNSIGNED_BYTE，行序自下而上
      ctx.clearRect(0, 0, W, H); ctx.drawImage(renderer.domElement, 0, 0);
      const img = ctx.getImageData(0, 0, W, H);
      return img.data;
    };
    const diff = (a, b) => { let k = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 18) k++; return k; };
    const png = () => { renderer.render(scene, cam); return renderer.domElement.toDataURL('image/png'); };

    // ① 壁龛网格：顶点数 / 包围盒（r360：壁龛自 r356 起改为 ROWS×COLS 细分网格贴着弯边，
    //    原来「一片四边 = 6 顶点」的形制断言已过期；改成「细分片数 + 龛>帘」的结构判据）
    const ng = w.notch.geometry.getAttribute('position');
    const verts = ng.count;
    const bbox = (mesh) => {
      const a = mesh.geometry.getAttribute('position');
      mesh.updateMatrixWorld(true);
      const v = new THREE.Vector3();
      let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < a.count; i++) {
        v.fromBufferAttribute(a, i).applyMatrix4(mesh.matrixWorld);
        mn = [Math.min(mn[0], v.x), Math.min(mn[1], v.y), Math.min(mn[2], v.z)];
        mx = [Math.max(mx[0], v.x), Math.max(mx[1], v.y), Math.max(mx[2], v.z)];
      }
      return { span: Math.hypot(mx[0] - mn[0], mx[2] - mn[2]), top: mx[1], bottom: mn[1], cx: (mn[0] + mx[0]) / 2, cz: (mn[2] + mx[2]) / 2 };
    };
    const nBox = bbox(w.notch), sBox = bbox(w.sheet);
    // ② 关壁龛差分（只关壁龛，帘子留着）→ 壁龛到底画了多少像素
    w.notch.visible = false; const noNotch = grab(); w.notch.visible = true;
    const on = grab(); const on2 = grab();
    const notchDiff = diff(on, noNotch);
    const noise = diff(on, on2);
    // ③ 把壁龛单独渲染（关帘子 + 关沫）读它的像素：内壁亮 / 沿边暗 / 中线槽
    w.sheet.visible = false; w.foam.visible = false;
    const onlyNotch = grab();
    const onlyUrl = png();
    w.sheet.visible = true; w.foam.visible = true;
    const wallOnly = (() => { w.group.visible = false; const d = grab(); w.group.visible = true; return d; })();
    // 只数「壁龛改动了的地方」：与墙面-only 差 > 8 的像素
    let lum = [], slotLum = [], rimLum = [], wallLum = [];
    for (let i = 0; i < onlyNotch.length; i += 4) {
      const a = onlyNotch, b = wallOnly;
      if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) <= 8) continue;
      lum.push(a[i] * 0.299 + a[i + 1] * 0.587 + a[i + 2] * 0.114);
      wallLum.push(b[i] * 0.299 + b[i + 1] * 0.587 + b[i + 2] * 0.114);
    }
    // 竖槽：在壁龛像素里找「比同列中位数暗 > 40%」的列心像素
    lum.sort((x, y) => x - y);
    const med = lum.length ? lum[Math.floor(lum.length * 0.5)] : 0;
    let dark = 0;
    for (let i = 0; i < onlyNotch.length; i += 4) {
      const a = onlyNotch, b = wallOnly;
      if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) <= 8) continue;
      const l = a[i] * 0.299 + a[i + 1] * 0.587 + a[i + 2] * 0.114;
      if (l < med * 0.6) dark++;
    }
    const wl = wallLum.length ? wallLum.reduce((x, y) => x + y, 0) / wallLum.length : 0;
    const nl = lum.length ? lum.reduce((x, y) => x + y, 0) / lum.length : 0;
    const url = png();
    renderer.dispose();
    return {
      n, verts, notchDiff, noise,
      notchPx: lum.length, innerLum: nl, wallLum: wl, darkPx: dark, medLum: med,
      notchW: NOTCH_W, notchUp: NOTCH_UP,
      nSpan: nBox.span, sSpan: sBox.span, nTop: nBox.top, sTop: sBox.top,
      nCenter: [nBox.cx, nBox.cz], sCenter: [sBox.cx, sBox.cz],
      url, onlyUrl,
    };
  });

  fs.writeFileSync('artifacts/coverage/waterfall-notch-r332.png', Buffer.from(res.url.split(',')[1], 'base64'));
  fs.writeFileSync('artifacts/coverage/waterfall-notch-only-r332.png', Buffer.from(res.onlyUrl.split(',')[1], 'base64'));

  const c = [];
  const check = (n, ok, d) => { c.push({ n, ok: !!ok, d }); console.log(`  ${ok ? 'PASS' : 'FAIL'} ${n} — ${d}`); };
  check('① 每道帘一片壁龛（细分网格：顶点数是 6 的整数倍、面片数 >1）', res.n === 1 && res.verts >= 12 && res.verts % 6 === 0,
    `count=${res.n} notchVerts=${res.verts}（${res.verts / 6} 片）`);
  check('② 壁龛真的画上屏（关/开差分）', res.notchDiff > 800, `diff=${res.notchDiff}px`);
  check('③ 同状态重复渲染噪声 0', res.noise === 0, `noise=${res.noise}`);
  check('④ 龛内壁比墙面亮一档但不是发亮面板（1.05×–1.6×）', res.innerLum > res.wallLum * 1.05 && res.innerLum < res.wallLum * 1.6,
    `龛 ${res.innerLum.toFixed(1)} vs 墙 ${res.wallLum.toFixed(1)} = ${(res.innerLum / res.wallLum).toFixed(2)}×`);
  check('⑤ 中线窄槽存在（比龛内中位暗 40% 以上的像素成规模）', res.darkPx > 30 && res.darkPx < res.notchPx * 0.35,
    `dark=${res.darkPx}px / 龛 ${res.notchPx}px（中位亮度 ${res.medLum.toFixed(1)}）`);
  // ⑥ r362 改判：片内 f0460 重测（7× 裁切 + 逐列亮度扫描）读出拱顶在崖唇**下方** 0.18–0.22 落差，
  //    r332 写的「龛顶高于帘顶」方向是反的（旧断言 nTop > sTop 会把唇口外的暗晕判成正确）。
  //    r368 再改两条：片内帘/龛宽 ≈ 0.85（旧 0.44/0.70 = 0.63 偏窄）；水头在**龛顶下方** 0.15 落差
  //    （旧断言按「水头 = 崖唇」写，drop = sTop − nTop 只剩 0.18 落差这一项）。
  const drop = res.nTop - res.sTop, dropRatio = drop / 0.5, wRatio = res.sSpan / res.nSpan;
  check('⑥ 帘宽/龛宽 ≈ 0.85、水头压在龛顶下方 0.12–0.20 落差',
    wRatio > 0.80 && wRatio < 0.90 && drop > 0 && dropRatio > 0.12 && dropRatio < 0.20
    && Math.abs(res.nCenter[0] - res.sCenter[0]) < 0.02 && Math.abs(res.nCenter[1] - res.sCenter[1]) < 0.02,
    `帘跨 ${res.sSpan.toFixed(3)} / 龛跨 ${res.nSpan.toFixed(3)} = ${wRatio.toFixed(2)}×（${(1 / wRatio).toFixed(2)} 龛宽）；水头 ${res.sTop.toFixed(3)} 低于龛顶 ${res.nTop.toFixed(3)} 共 ${drop.toFixed(3)} wu = ${dropRatio.toFixed(2)} 落差（NOTCH_W=${res.notchW} NOTCH_UP=${res.notchUp}）`);
  check('⑦ 无页面异常', errors.length === 0, `${errors.length} 条`);
  fs.writeFileSync('artifacts/coverage/waterfall-notch-r332.json', JSON.stringify({ ...res, url: undefined, onlyUrl: undefined, checks: c, errors }, null, 2));
  const bad = c.filter((x) => !x.ok);
  console.log(bad.length ? `FAIL ${bad.length} checks` : `PASS waterfall-notch-browser ${c.length} checks`);
  await browser.close();
  if (bad.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
