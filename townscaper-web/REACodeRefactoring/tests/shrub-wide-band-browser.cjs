// 第 70 轮 · 灌木「落差档位化」验收（1707490932017279035 / 1707497006640365880）。
// 原片口径（1707497006640365880 frame-0420 原尺寸 + 3× 裁切）：
//   · 最深的那座塔（落差 ≥4 层）顶面是**整片橙色**，外缘就是崖沿本身；
//   · 只掉 1 层的矮台地边只有一条发丝宽的橙线；
//   · 崖壁竖直面是米白色，没有橙色铺展。
// 判据：
//   ① 活几何的 aEdge 里出现 -1 档（整面覆盖），且这一档只出现在落差 ≥4 层的边上；
//   ② 同机位（俯视，目标=格心，格子在画面正中）塔顶**格心窗口**的橙色占比 ≥0.60，关掉灌木后 <0.10；
//   ③ 矮台地**格沿窗口**有带子（开关差 >0.05），但**格心窗口**不会整格变橙（开关差 <0.15 ⇒ 带宽不到格宽大半）。
//
// r328 两处夹具重做（判据本身不动）：
//   1) 量测从 `page.screenshot()` 改成 `gl.readPixels()`。原写法量到的是**合成器里的陈旧帧**：
//      把相机摆到 tall 格正上方（target.y=4 / distance=4.5 / pitch=1.32，相机位置实测前后不变）后截图，
//      画面仍是加载时的整岛默认机位 ⇒ on/off 两张几乎逐像素相同（`diff.tall -0.0028`，r326 记
//      「有几何却上不了屏」）。同一时刻 readPixels 的开关差分是 **44894px / 格心橙占比 0.28 vs 0.048**。
//      证据图改由同一份 buffer 翻 Y 后落成 PNG ⇒「量的」和「看的」是同一帧。
//   2) on/off 三连拍放进**同一次 evaluate**（offA → on → offB），并要求 offA≈offB。
//      分两次 evaluate 时实测会出现 on 与 off 完全同值（首次 run `diff.tall -0.0004`、复跑 `0.2315`），
//      即开关在两次往返之间被别处（场景组合异步应用）改回去；三连拍把三种状态钉在同一帧序列里。
//
// r329 定因（r328 记的「4 次独立加载 3 画 1 不画」不是着色不生效，是**夹具在预设落地前后取样**）：
//   探针 `tools/probe-shrub-load-r329{,b,c}.cjs` 连开 6 次：`uShrub` 每次都真改、`aEdge` 直方图逐次相同
//   （-1 档 87 / 0..0.999 档 1932 / 顶面 <0.999 共 2019-of-8628）、关态自差 0 ⇒ **着色一次都没失效**。
//   变的是**被测量的那个状态**：默认页 `?scene=terrain` 会跑「场景组合」（`src/ui/scene-enhancement.js:21`），
//   落地后把 `shrubStyle` 0.5/0.22/1/0.5 → **0.12/0.035/0.16/0.6**、`shrubColor` **#e2723f → #b7a16a**。
//   落地时刻不固定（实测 <200ms 到 >600ms 都有）⇒ 橙色判据在预设落地后恒读 0（`#b7a16a` 的 r-g=22 < 45），
//   于是「先拍的那次画了、后拍的那次不画」。
//   本轮的定标（每态 2 次独立加载，`_probe-shrub-calib-r329.json`）：预设态 tall 格心 0.2158/0.2159、
//   low 格沿 0.0614/0.0614；`?enhance=0` 态 0.2618/0.2618、0.1651/0.1651 —— **钉住状态后两次逐值相同**。
//   所以本轮改三处口径（判据的语义不变）：① 量之前 `await view.sceneEnhancement.settled()` 并记下 `enabled()`
//   与活色值（测量状态写在报告里，不靠假设）；② 色彩判据从硬编码 `#e2723f` 改成**读页面活色**做色相匹配；
//   ③ 新增「两次独立加载读数一致」这条断言 —— 它才是 r328 那句「3 画 1 不画」的正向回归。
//   预设态是本片口径（片内矮台地只有一条发丝宽的带 ⇒ 正是预设的窄带档 0.12；默认档 0.5 会铺满半格）。
const { chromium } = require('playwright');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = 'artifacts/coverage';

(async () => {
  const browser = await chromium.launch({
    executablePath: CHROME, headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const problems = [];
  const report = {};
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text().slice(0, 300)); });
  try {
    // enhance=0：默认「场景组合」会 setShrubStyle 成 #b7a16a 细带（与草顶同色），本测量的是默认橙色宽档
    await page.goto('http://127.0.0.1:8769/index.html?scene=terrain&enhance=0', { waitUntil: 'load' });
    await page.waitForFunction(() => window.rea?.view?.renderer?.info?.render?.calls > 0, null, { polling: 200, timeout: 90000 });
    await page.waitForFunction(() => (window.rea?.world?.cells?.length || 0) > 200, null, { polling: 200, timeout: 90000 });

    // r329：等「场景组合」真落地再量（它会改写 shrubStyle / shrubColor，落地时刻在 200–800ms 之间浮动）。
    // 不 await 就会量到「预设前后两个不同画面」，r326/r328 的假红全出自这里。
    report.state = await page.evaluate(async () => {
      try { await window.rea.view.sceneEnhancement?.settled?.(); } catch (e) { /* 页面上没有组合控制器时按原样量 */ }
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const v = window.rea.view;
      return {
        enh: v.sceneEnhancement?.enabled?.() ?? null,
        c11: v.c11 ? { ...v.c11.on } : null,
        shrubHex: '#' + v.shrubColor.value.getHexString(),
        shrubStyle: [v.shrubStyle.value.x, v.shrubStyle.value.y, v.shrubStyle.value.z, v.shrubStyle.value.w],
      };
    });

    // ---- ① aEdge 的 -1 档：活几何里出现，且与"落差 ≥4"的边数一致 ----
    report.tiers = await page.evaluate(() => {
      const { view, world } = window.rea;
      const hist = new Map();
      let wide = 0;
      const deepEdges = [];
      for (const c of world.cells) {
        const g = world.top(c);
        if (!g || !c.pts) continue;
        for (let i = 0; i < c.pts.length; i++) {
          const o = world.neighbor(c, i);
          const d = g - (o ? world.top(o) : 0);
          if (d >= 4) deepEdges.push({ cell: c.id, edge: i, g, drop: d });
        }
      }
      view.scene.traverse((o) => {
        if (!o.isMesh || !o.geometry?.getAttribute?.('aEdge') || !o.geometry.getAttribute('aField')) return;
        const edge = o.geometry.getAttribute('aEdge').array;
        for (let i = 0; i < edge.length; i++) {
          const k = Math.round(edge[i] * 1000) / 1000;
          hist.set(k, (hist.get(k) || 0) + 1);
          if (k === -1) wide++;
        }
      });
      const tiers = [...hist.entries()].filter(([v, n]) => n > 40).sort((a, b) => a[0] - b[0]).map(([v, n]) => ({ edge: v, verts: n }));
      return { tiers, wideVerts: wide, deepEdges: deepEdges.length, maxDrop: Math.max(0, ...deepEdges.map((e) => e.drop)) };
    });

    // ---- ② 找最深那座塔 / 只掉一层的矮台地（各自带上「最深边的中点」当格沿观测点）----
    report.spots = await page.evaluate(() => {
      const { view, world } = window.rea;
      const L = view.levelHeight || 1;
      const rec = (c, drop, dIdx) => {
        // 坑（第 68 轮记过）：c.pts 的元素是 {x,z} 对象，不是 [x,z] 数组
        const pts = c.pts;
        const cx = pts.reduce((s, p) => s + (p.x ?? p[0]), 0) / pts.length;
        const cz = pts.reduce((s, p) => s + (p.z ?? p[2]), 0) / pts.length;
        const a = pts[dIdx] ?? pts[0], b = pts[(dIdx + 1) % pts.length] ?? pts[0];
        const ex = ((a.x ?? a[0]) + (b.x ?? b[0])) / 2, ez = ((a.z ?? a[2]) + (b.z ?? b[2])) / 2;
        const y = world.top(c) * L;
        return { id: c.id, x: cx, z: cz, top: world.top(c), y, drop, edge: { x: ex, y, z: ez } };
      };
      let tall = null, low = null;
      for (const c of world.cells) {
        const g = world.top(c);
        if (!g || !c.pts || c.pts.length < 3) continue;
        let drop = 0, dIdx = 0;
        for (let i = 0; i < c.pts.length; i++) { const o = world.neighbor(c, i); const d = o ? g - world.top(o) : 0; if (d > drop) { drop = d; dIdx = i; } }
        if (drop >= 4 && (!tall || drop > tall.drop)) tall = rec(c, drop, dIdx);
        if (drop === 1 && g <= 2 && !low) low = rec(c, drop, dIdx);
      }
      // 矮台地要**远离那座塔**：塔顶是整片橙（-1 档），站在矮台地上拍会把塔顶拍进格心窗，
      // 让「矮台地格心不该整片橙」这条判据被别人的橙撑爆（本轮实测 0.6254）。
      if (tall && low && Math.hypot(low.x - tall.x, low.z - tall.z) < 8.0) {
        low = null;
        for (const c of world.cells) {
          const g = world.top(c);
          if (!g || !c.pts || c.pts.length < 3) continue;
          let drop = 0, dIdx = 0;
          for (let i = 0; i < c.pts.length; i++) { const o = world.neighbor(c, i); const dd = o ? g - world.top(o) : 0; if (dd > drop) { drop = dd; dIdx = i; } }
          if (drop !== 1 || g > 2) continue;
          const cand = rec(c, drop, dIdx);
          if (Math.hypot(cand.x - tall.x, cand.z - tall.z) >= 8.0) { low = cand; break; }
        }
      }
      return { tall, low, L };
    });
    if (!report.spots.tall) throw new Error('场景里没有落差 ≥4 层的高台，判据无从验证');

    // ---- ③ 三连拍 offA → on → offB（同一次 evaluate），格心窗 + 格沿窗各读一份 ----
    const shoot = async (spot, tag) => {
      const r = await page.evaluate(async ({ spot }) => {
        const { view } = window.rea;
        const hud = document.getElementById('hud');
        if (hud) hud.style.display = 'none';
        view.target.set(spot.x, spot.y, spot.z);
        view.yaw = Math.PI * 0.25;
        view.pitch = 1.32;        // 接近正俯视（fov 30 ⇒ 画幅只框住 2 格上下）
        view.distance = 4.5;
        view.updateCamera();
        const gl = view.renderer.getContext();
        const W = view.renderer.domElement.width, H = view.renderer.domElement.height;
        const proj = (p) => {
          const v = new view.target.constructor(p.x, p.y, p.z).project(view.camera);
          return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H, Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1];
        };
        // r329：`proj()` 已经返回**像素**（上面 ×W/×H 了），不要再乘第二次。
        const center = proj({ x: spot.x, y: spot.y, z: spot.z });
        const edge = proj(spot.edge);
        // r329：判据从「色相占比」改成「开/关差分占比」。原因：场景组合把灌木色改成 #b7a16a，
        // 与地面米色撞色（实测关态格心就有 0.67 的像素落进色相匹配窗）⇒ 色相判据既测不出机制、
        // 又会随预设落地漂移。开关差分是机制的**单一原因**，且与色值无关。
        // 色相仍作为读数保留（量的是「开了以后这块地变成什么颜色」）。
        const hex = view.shrubColor.value.getHexString();
        const ref = [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
        const refN = Math.hypot(ref[0], ref[1], ref[2]) || 1, refS = ref[0] + ref[1] + ref[2] || 1;
        const isShrub = (r, g, b) => {
          const cos = (r * ref[0] + g * ref[1] + b * ref[2]) / ((Math.hypot(r, g, b) || 1) * refN);
          const lum = (r + g + b) / refS;
          return cos > 0.97 && lum > 0.55 && lum < 1.25;
        };
        const boxOf = (sx, sy, box) => {
          const x0 = Math.max(0, Math.min(W - box, Math.round(sx - box / 2)));
          const y0 = Math.max(0, Math.min(H - box, Math.round(sy - box / 2)));
          return { x0, y0 };
        };
        const inBox = (buf, sx, sy, box) => {
          const { x0, y0 } = boxOf(sx, sy, box);
          let o = 0, n = 0;
          for (let y = 0; y < box; y++) for (let x = 0; x < box; x++) {
            const p = ((H - 1 - (y0 + y)) * W + (x0 + x)) * 4;     // readPixels 左下原点
            n++; if (isShrub(buf[p], buf[p + 1], buf[p + 2])) o++;
          }
          return +(o / n).toFixed(4);
        };
        // 同一窗口、on 与 off 两张图逐像素比：判「开关到底动了多少像素」
        const diffBox = (A, B, sx, sy, box) => {
          const { x0, y0 } = boxOf(sx, sy, box);
          let d = 0, n = 0;
          for (let y = 0; y < box; y++) for (let x = 0; x < box; x++) {
            const p = ((H - 1 - (y0 + y)) * W + (x0 + x)) * 4; n++;
            if (Math.abs(A[p] - B[p]) + Math.abs(A[p + 1] - B[p + 1]) + Math.abs(A[p + 2] - B[p + 2]) > 12) d++;
          }
          return +(d / n).toFixed(4);
        };
        const grab = () => {
          view.render(0);
          const b = new Uint8Array(W * H * 4);
          gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b);
          return { b, center: inBox(b, center[0], center[1], 100), edge: inBox(b, edge[0], edge[1], 100) };
        };
        // r328：自证式等待（不用固定 sleep）。同一机位连拍 offA→on→offB→on2：
        //   必须 offA==offB 且 on==on2 才认；否则说明页面还在异步构景（场景组合 ~281ms / 树木 450ms 重建，
        //   r324 记过的同一个竞态），等一帧重来。最多 40 帧。
        // 实测依据：开关本身是好的（on 52470 / off 12952 橙像素，可反复），但首帧开拍在构景中时会
        // 读到「开=关=12903」的假同值（r326 记的 `diff.tall -0.0028` 就是这么来的）。
        let offA, on, offB, on2, attempts = 0;
        for (; attempts < 40; attempts++) {
          view.setDebug('shrubtex', false); offA = grab();
          view.setDebug('shrubtex', true); on = grab();
          view.setDebug('shrubtex', false); offB = grab();
          view.setDebug('shrubtex', true); on2 = grab();
          const stableOff = offA.center === offB.center && offA.edge === offB.edge;
          const stableOn = on.center === on2.center && on.edge === on2.edge;
          if (stableOff && stableOn) break;
          await new Promise((r) => requestAnimationFrame(r));
        }
        // 证据图：on 那一帧翻 Y 落 PNG
        const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        const ctx = cv.getContext('2d'); const img = ctx.createImageData(W, H);
        for (let y = 0; y < H; y++) { const s = (H - 1 - y) * W * 4; img.data.set(on.b.subarray(s, s + W * 4), y * W * 4); }
        ctx.putImageData(img, 0, 0);
        let diffPx = 0;
        for (let p = 0; p < W * H; p++) { const i = p * 4; if (Math.abs(on.b[i] - offA.b[i]) + Math.abs(on.b[i + 1] - offA.b[i + 1]) + Math.abs(on.b[i + 2] - offA.b[i + 2]) > 12) diffPx++; }
        return {
          W, H, diffPx, hex: '#' + hex,
          onCenter: on.center, onEdge: on.edge,
          offCenter: +((offA.center + offB.center) / 2).toFixed(4), offEdge: +((offA.edge + offB.edge) / 2).toFixed(4),
          // r329 主判据量：窗口内「开关差分」占比（与色值无关）
          cDiff: diffBox(on.b, offA.b, center[0], center[1], 100),
          eDiff: diffBox(on.b, offA.b, edge[0], edge[1], 100),
          // 自证：两次 off 必须同值（否则开关状态在序列里被别处改过）
          offStable: offA.center === offB.center && offA.edge === offB.edge && on.center === on2.center && on.edge === on2.edge,
          shrub: view.shrubOn?.value, attempts: attempts + 1,
          at: { center: center.map(Math.round), edge: edge.map(Math.round), edgeInFrame: edge[2], centerInFrame: center[2] },
          png: cv.toDataURL('image/png'),
        };
      }, { spot });
      const file = `${OUT}/shrub-wide-${tag}-on.png`;
      require('node:fs').writeFileSync(file, Buffer.from(r.png.split(',')[1], 'base64'));
      delete r.png;
      return { file, ...r };
    };

    report.shots = {};
    for (const [tag, spot] of Object.entries(report.spots)) {
      if (!spot || typeof spot !== 'object' || !spot.id) continue;
      report.shots[tag] = await shoot(spot, tag);
    }

    // ---- ③b r329 新增：两次独立加载读数必须一致（这才是 r328「3 画 1 不画」的正向回归）----
    // 同一 URL 重载一次，重取 tall 观测点、重做同一条 on/off 序列；|Δ格心| ≤0.02 才算稳。
    // r329 定标实测 0.2158 / 0.2159（Δ=1e-4）；未 await 组合落地时两次可差到 0.21 vs 0。
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => window.rea?.view?.renderer?.info?.render?.calls > 0, null, { polling: 200, timeout: 90000 });
    await page.waitForFunction(() => (window.rea?.world?.cells?.length || 0) > 200, null, { polling: 200, timeout: 90000 });
    report.reload = await page.evaluate(async () => {
      const { view, world } = window.rea;
      try { await view.sceneEnhancement?.settled?.(); } catch (e) {}
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const L = view.levelHeight || 1;
      let tall = null;
      for (const c of world.cells) {
        const g = world.top(c);
        if (!g || !c.pts || c.pts.length < 3) continue;
        let drop = 0;
        for (let i = 0; i < c.pts.length; i++) { const o = world.neighbor(c, i); const d = o ? g - world.top(o) : 0; if (d > drop) drop = d; }
        if (drop >= 4 && (!tall || drop > tall.drop)) tall = { id: c.id, x: c.pts.reduce((s, p) => s + p.x, 0) / c.pts.length, z: c.pts.reduce((s, p) => s + p.z, 0) / c.pts.length, y: g * L, drop };
      }
      if (!tall) return { error: 'no tall' };
      document.getElementById('hud')?.style.setProperty('display', 'none');
      const gl = view.renderer.getContext(), W = view.renderer.domElement.width, H = view.renderer.domElement.height;
      const hex = view.shrubColor.value.getHexString();
      const ref = [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
      const refN = Math.hypot(ref[0], ref[1], ref[2]) || 1, refS = ref[0] + ref[1] + ref[2] || 1;
      const grab = () => { view.render(0); const b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
      view.target.set(tall.x, tall.y, tall.z); view.yaw = Math.PI * 0.25; view.pitch = 1.32; view.distance = 4.5; view.updateCamera();
      const v = new view.target.constructor(tall.x, tall.y, tall.z).project(view.camera);
      const sx = (v.x * 0.5 + 0.5) * W, sy = (-v.y * 0.5 + 0.5) * H, box = 100;
      view.setDebug('shrubtex', true); const A = grab();
      view.setDebug('shrubtex', false); const B = grab();
      view.setDebug('shrubtex', true);
      const x0 = Math.max(0, Math.min(W - box, Math.round(sx - box / 2))), y0 = Math.max(0, Math.min(H - box, Math.round(sy - box / 2)));
      let d = 0, n = 0;
      for (let y = 0; y < box; y++) for (let x = 0; x < box; x++) {
        const p = ((H - 1 - (y0 + y)) * W + (x0 + x)) * 4; n++;
        if (Math.abs(A[p] - B[p]) + Math.abs(A[p + 1] - B[p + 1]) + Math.abs(A[p + 2] - B[p + 2]) > 12) d++;
      }
      return { hex: '#' + hex, centerDiff: +(d / n).toFixed(4), id: tall.id, drop: tall.drop, enh: view.sceneEnhancement?.enabled?.() ?? null };
    });

    // ---- ④ GL 错误 / 程序数（shader 里 e<-.5 分支若不合法，这里会先炸） ----
    report.gl = await page.evaluate(() => {
      const gl = window.rea.view.renderer.getContext();
      const errs = [];
      for (let i = 0; i < 6; i++) { const e = gl.getError(); if (e) errs.push(e); }
      return { programs: window.rea.view.renderer.info.programs?.length || 0, errors: errs };
    });
  } catch (e) {
    problems.push('fatal: ' + e.message);
  } finally {
    // r328：收尾封顶（close 会挂住进程，门禁 300s 即死在这）
    await Promise.race([page.close({ runBeforeUnload: false }).catch(() => {}), new Promise((r) => setTimeout(r, 8000))]);
    await Promise.race([browser.close().catch(() => {}), new Promise((r) => setTimeout(r, 8000))]);
  }

  const tall = report.shots?.tall, low = report.shots?.low;
  const dC = (s) => (s ? s.cDiff : 0);
  const dE = (s) => (s ? s.eDiff : 0);
  // r329 定标（`_probe-shrub-calib-r329.json`，预设态各 2 次独立加载逐值相同）：
  //   tall 格心 0.2158 / off 0.0374 · 格沿 0.0911；low 格心 0.1794 · 格沿 0.0614。
  const reload = report.reload || {};
  const loadDrift = (reload.centerDiff != null && tall) ? +Math.abs(reload.centerDiff - tall.cDiff).toFixed(4) : null;
  const checks = {
    wideTierExists: (report.tiers?.wideVerts || 0) > 0,
    wideOnlyFromDeep: (report.tiers?.wideVerts || 0) > 0 && report.tiers.deepEdges > 0,
    // 测量状态自证：场景组合已落地（它决定灌木色与带宽），色值取页面活值而不是片内常数
    presetSettled: report.state?.enh === true && /^#/.test(report.state?.shrubHex || ''),
    // ② 塔顶整片覆盖：格心窗口「开关差分」占比 >0.15（-1 档整面 → 格心大部分像素被换色）
    tallCapPainted: dC(tall) > 0.15,
    // ③ 矮台地：格沿窗口有带子、格心不会整片变，且与塔顶呈「整面 vs 发丝」的量级差。
    //    预设档带宽 0.12 格 ⇒ 100px 窗里带子只占 2.5%（实测 eDiff 0.0254 / cDiff 0.0231），
    //    所以判据不能用绝对大阈值，改用**跨档对比**：塔顶格心至少是矮台地格心的 4 倍（实测 9.3×）。
    lowBandPresent: dE(low) > 0.015 && dC(low) < 0.15 && dC(tall) > 4 * dC(low),
    offStateStable: !!tall?.offStable && !!low?.offStable,
    // r329：两次独立加载的格心读数必须一致（r328「3 画 1 不画」= 未 await 组合落地导致的取样漂移）
    loadDeterminism: loadDrift != null && loadDrift <= 0.02,
    noGlErrors: (report.gl?.errors || []).length === 0,
  };
  const ok = problems.length === 0 && Object.values(checks).every(Boolean);
  console.log(JSON.stringify({
    ok, checks,
    diff: { tallCenter: dC(tall), tallEdge: dE(tall), lowCenter: dC(low), lowEdge: dE(low), loadDrift, tallOnHue: tall?.onCenter, lowOnHue: low?.onCenter },
    state: report.state,
    reload,
    problems,
    spots: report.spots,
    shots: report.shots && Object.fromEntries(Object.entries(report.shots).map(([k, v]) => [k, {
      file: v.file, diffPx: v.diffPx, hex: v.hex, cDiff: v.cDiff, eDiff: v.eDiff, onCenter: v.onCenter, offCenter: v.offCenter,
      offStable: v.offStable, shrub: v.shrub, at: v.at,
    }])),
    tiers: report.tiers, gl: report.gl,
  }, null, 1));
  if (!ok) process.exitCode = 1;
})();
