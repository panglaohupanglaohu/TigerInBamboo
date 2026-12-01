/**
 * waterfall-curtain-browser.cjs — 1007587812462530561（"Proper games have waterfalls" 682 帧）运行验收
 *
 * 为什么不在默认 badnorth 岛上验：默认世界 2516 个河格全都**同层**（`view.town` 里没有任何
 * 「河格 → 更低且是河/海」的邻居），`waterfalls.count` 恒 0 —— 实测三个种子都是 0。
 * 所以这里在**真页面 + 真 WebGL** 里搭一条最小崖边（河格 g=3 → 海格 0），跑真模块、读真像素：
 *   ① 一片帘 / 一圈沫都被画出来（白像素数）
 *   ② 关掉整层 → 白像素归零、差分 > 阈值
 *   ③ 同状态重复渲染噪声 0（排除「差分是抖动」）
 *   ④ 开回来像素回位
 * 片内对应：水帘从崖唇挂到海面（0040–0069 起出现 3–7 道）、底部摊白沫（0070–0199）。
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
    const { Waterfalls, CURTAIN_W } = await import('/src/water/waterfall.js');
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
    // 海面（白沫落点）
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ color: 0x2f6f74 }));
    sea.rotation.x = -Math.PI / 2; sea.position.y = 0; scene.add(sea);
    const w = new Waterfalls({ scene, levelHeight: L, uTime: { value: 0 } });
    const n = w.refresh(world, null);

    const c2 = document.createElement('canvas'); c2.width = W; c2.height = H;
    const ctx = c2.getContext('2d', { willReadFrequently: true });
    const grab = () => {
      renderer.render(scene, cam);
      ctx.clearRect(0, 0, W, H); ctx.drawImage(renderer.domElement, 0, 0);
      return ctx.getImageData(0, 0, W, H).data;
    };
    // 水帘/白沫都是高亮近白（顶端 0.62,0.84,0.90 起步、越往下越白；海面是 0x2f6f74 暗青）
    const whiteish = (d) => { let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 170 && d[i + 1] > 180 && d[i + 2] > 170) n++; return n; };
    const diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++; return n; };

    const on1 = grab(); const on1b = grab();
    w.visible = false; const off = grab(); const offb = grab();
    w.visible = true; const on2 = grab();
    const url = c2.toDataURL('image/png');
    // 竖条像不像「从上往下」：白像素的行分布；r309 起还记每行的 **x 跨度**（判窄舌 / 圆头 / 沫带带子用）
    let rows = [], span = [];
    for (let y = 0; y < H; y++) {
      let k = 0, lo = 1e9, hi = -1;
      for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; const d = on1; if (d[i] > 170 && d[i + 1] > 180 && d[i + 2] > 170) { k++; lo = Math.min(lo, x); hi = Math.max(hi, x); } }
      rows.push(k); span.push({ y, k, w: hi < 0 ? 0 : hi - lo + 1, lo, hi });
    }
    // 几何投影宽：崖边（整条边）vs 帘（帘的两缘）——「窄舌」用屏幕比例量，不受透视影响。
    // r368：帘缘原本写死 0.28/0.72（= 0.44 宽的字面量），CURTAIN_W 改成 0.595 后这里仍然报 0.436
    // —— ⑦ 一直在量一个常量、与模块无关（假绿）。改从 CURTAIN_W 投影。
    const V = cam.position.constructor;
    const px = (x, y, z) => { const v = new V(x, y, z).project(cam); return [(v.x * 0.5 + 0.5) * W, (1 - (v.y * 0.5 + 0.5)) * H]; };
    const e0 = px(0, 1.44, 0), e1 = px(1, 1.44, 0);
    const insC = (1 - CURTAIN_W) / 2;
    const k0 = px(insC, 1.44, 0.03), k1 = px(1 - insC, 1.44, 0.03);
    const curtainW = CURTAIN_W;
    renderer.dispose();
    return {
      n, sheetVerts: w.sheet.geometry.getAttribute('position').count, foamVerts: w.foam.geometry.getAttribute('position').count,
      white: whiteish(on1), whiteOff: whiteish(off), diff: diff(on1, off), noise: diff(on1, on1b), noiseOff: diff(off, offb),
      backDiff: diff(on1, on2), rows, span, url, curtainW,
      edgePx: Math.abs(e1[0] - e0[0]), curtainPx: Math.abs(k1[0] - k0[0]),
    };
  });

  fs.writeFileSync('artifacts/coverage/waterfall-curtain-r309.png', Buffer.from(res.url.split(',')[1], 'base64'));
  const checks = [];
  const check = (n, ok, d) => { checks.push({ n, ok: !!ok, d }); console.log(`  ${ok ? 'PASS' : 'FAIL'} ${n} — ${d}`); };
  const rows = res.rows;
  const span = res.span;
  const top = rows.slice(0, 100).reduce((a, b) => a + b, 0), mid = rows.slice(140, 240).reduce((a, b) => a + b, 0);
  // 白像素的行区间 → 帘身中段最大跨宽 / 沫带最大跨宽 / 顶端圆头最大跨宽
  const whiteRows = span.filter((r) => r.k > 0);
  const firstY = whiteRows.length ? whiteRows[0].y : -1;
  const bodyW = Math.max(...span.slice(140, 245).map((r) => r.w));      // 帘身（中段）
  const foamW = Math.max(...span.slice(258, 300).map((r) => r.w));      // 脚口沫带（帘底以下）
  const domeRows = span.slice(Math.max(0, firstY), Math.max(1, firstY + 8));   // 最上 8 行 = 圆头
  const domeW = Math.max(...domeRows.map((r) => r.w));
  const dome0 = domeRows.length ? domeRows[0].w : 0;                         // 圆头顶端那一行
  const widthRatio = res.curtainPx / res.edgePx;
  check('① 真页面出 1 片水帘 + 1 条沫带（细分网格：顶点数为 6 的整数倍、面片数 >1）', res.n === 1 && res.sheetVerts >= 12 && res.sheetVerts % 6 === 0 && res.foamVerts >= 12 && res.foamVerts % 6 === 0, `count=${res.n} sheet=${res.sheetVerts}（${res.sheetVerts / 6} 片） foam=${res.foamVerts}（${res.foamVerts / 6} 片）`);
  // 旧基线 20733px / diff 27646px 属「70% 宽矩形帘」；r309 收窄到 44% 后按新读数重取（见证据 md）
  check('② 水帘画出来了（近白像素）', res.white > 4000, `white=${res.white}px（旧 20733 → 收窄后 ${res.white}）`);
  check('③ 关掉整层近白归零且差分显著', res.whiteOff < res.white * 0.25 && res.diff > 6000, `whiteOff=${res.whiteOff} diff=${res.diff}px（旧 27646）`);
  check('④ 同状态重复渲染噪声 0', res.noise === 0 && res.noiseOff === 0, `noise=${res.noise}/${res.noiseOff}`);
  check('⑤ 开回来像素回位', res.backDiff === 0, `backDiff=${res.backDiff}px`);
  check('⑥ 白像素覆盖上中段（水帘从崖唇往下挂，不是只在地面）', top > 200 && mid > 200, `上部 ${top}px / 中段 ${mid}px`);
  check('⑦ 帘投影宽 / 崖边投影宽 = CURTAIN_W，且落在片内标定的 0.56–0.64（r368 片内 0.85×龛宽；旧 0.44）',
    Math.abs(widthRatio - res.curtainW) < 0.02 && widthRatio > 0.56 && widthRatio < 0.64,
    `${res.curtainPx.toFixed(1)}/${res.edgePx.toFixed(1)} = ${widthRatio.toFixed(3)} = CURTAIN_W ${res.curtainW}（像素帘身 ${bodyW}px）`);
  // 判据用「顶端窄 + 往下迅速扩开」：软边 + 抗锯齿会让最上 8 行的最大宽贴近帘身，
  // 单看「8 行最大宽 < 0.6×帘身」会因为白色阈值而假红（r309 两次实测 28/29 vs 41/42）。
  check('⑧ 圆头：顶端一行窄、8 行内迅速扩开（不是平口）', dome0 < bodyW * 0.45 && domeW > dome0 * 1.6,
    `顶行 ${dome0}px → 8 行内 ${domeW}px（帘身 ${bodyW}px）`);
  check('⑨ 沿崖沫带：帘底以下的白跨宽明显大于帘身（不是圆片）', foamW > bodyW * 1.6, `沫带 ${foamW}px vs 帘身 ${bodyW}px`);
  check('⑩ 无页面异常', errors.length === 0, `${errors.length} 条`);
  fs.writeFileSync('artifacts/coverage/waterfall-curtain-r309.json', JSON.stringify({ ...res, url: undefined, checks, errors }, null, 2));
  const bad = checks.filter((c) => !c.ok);
  console.log(bad.length ? `FAIL ${bad.length} checks` : `PASS waterfall-curtain-browser ${checks.length} checks`);
  await browser.close();
  if (bad.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
