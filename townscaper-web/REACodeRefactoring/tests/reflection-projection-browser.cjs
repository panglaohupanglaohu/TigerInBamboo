// 1758250248483278925（516 帧·"New water reflection I'm quite happy with"）
// + 1215644531221311488（270 帧·彩色中间倒影 + 更宽岸裙）
// 收口验收 · r182 口径（RTT 平面反射）：
//   ① 反射层真的有像素（开/关整帧差分），且同状态噪声 0、能回位；
//   ② 只落在水面上：水线（地平线）以上的差分像素必须为 0；
//   ③ 形状是"镜像投影"：**反射射线打到岛体**的那些差分像素，≥95% 落在「水面以上顶点按 y→−y
//      镜像后投到屏幕」的邻域内（r379 口径：全集 ≥55% 的分母里混着天空/云倒影 —— 反射 RT 里确实
//      画着云，那部分像素本来就该落在岛体镜像之外；实测 mixed/quad 的 sky 类像素都是 2529 个，
//      与被反射的世界无关，岛体类像素两档都是 100% 命中。见 `三·379`）；
//   ④ 遮挡成立：相机→水点的射线若先撞到岛体，该处必须 0；未遮挡的水点必须 >0；
//   ⑤ 账：World.version 不变、反射图尺寸/覆盖可读；
//   ⑥ 1215 的裙宽：setSkirtWidth(1.6) 的裙带外缘半径 ≈ 1.6×（默认 1）。
const { chromium } = require('playwright');
const fs = require('fs');

const W = 640, H = 480;
const kinds = ['mixed', 'quad'];

(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const reports = [], errors = [];
  try {
    for (const kind of kinds) {
      const p = await b.newPage({ viewport: { width: 1280, height: 820 } });
      p.on('pageerror', (e) => errors.push(`${kind}: ${e.message}`));
      await p.goto(`http://localhost:8769/index.html?scene=terrain&grid=${kind}`);
      await p.waitForFunction(() => window.rea?.view?.worldMesh?.geometry?.attributes?.position?.count > 0, null, { polling: 100 });
      await p.waitForTimeout(500);

      const r = await p.evaluate(async ([W, H, kind]) => {
        const THREE = await import('three');
        const { view, world } = rea;
        const R = view.renderer;
        const ver = world.version;

        view.target.set(0, 0.8, 0); view.distance = 26; view.pitch = 0.48; view.yaw = Math.PI * 0.27;
        view.updateCamera(); view.scene.updateMatrixWorld(true);
        const origRender = view.render.bind(view);
        view.render = () => origRender(0);          // 冻时间轴：噪声应为 0

        const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.UnsignedByteType });
        const buf = () => new Uint8Array(W * H * 4);
        const shot = (on) => {
          view.setDebug('reflection', on);
          R.setRenderTarget(rt); R.setClearColor(0x000000, 1); R.clear();
          R.render(view.scene, view.camera);
          const px = buf(); R.readRenderTargetPixels(rt, 0, 0, W, H, px);
          R.setRenderTarget(null); return px;
        };
        const off = shot(false), on = shot(true), on2 = shot(true), back = shot(false);
        view.setDebug('reflection', true);

        const dAt = (a, c, i) => Math.abs(a[i] - c[i]) + Math.abs(a[i + 1] - c[i + 1]) + Math.abs(a[i + 2] - c[i + 2]);
        const covered = (px, x, sy) => dAt(px, off, ((H - 1 - sy) * W + x) * 4) > 6;

        // ---------- ② 水线 ----------
        const proj = (v) => { const q = v.clone().project(view.camera); return { x: (q.x * .5 + .5) * W, y: (.5 - q.y * .5) * H }; };
        const horizon = proj(new THREE.Vector3(view.camera.position.x, 0, view.camera.position.z).add(new THREE.Vector3(0, 0, -1e5))).y;

        let layerPx = 0, leakAbove = 0, noise = 0, restored = 0;
        for (let sy = 0; sy < H; sy++) for (let x = 0; x < W; x++) {
          const i = ((H - 1 - sy) * W + x) * 4;
          if (dAt(on, off, i) > 6) { layerPx++; if (sy < horizon - 1) leakAbove++; }
          noise = Math.max(noise, Math.abs(on[i] - on2[i]));
        }
        for (let i = 0; i < on.length; i++) restored = Math.max(restored, Math.abs(off[i] - back[i]));

        // ---------- ③ 镜像投影邻域 ----------
        const pos = view.worldMesh.geometry.attributes.position;
        const CELL = 4, cols = Math.ceil(W / CELL), rows = Math.ceil(H / CELL);
        const mir = new Set();
        for (let i = 0; i < pos.count; i += 3) {
          const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
          if (y < 0.15) continue;
          const s = proj(new THREE.Vector3(x, -y, z));
          if (s.x < 0 || s.x >= W || s.y < 0 || s.y >= H) continue;
          mir.add(Math.floor(s.x / CELL) + ',' + Math.floor(s.y / CELL));
        }
        let explained = 0;
        for (let sy = 0; sy < H; sy++) for (let x = 0; x < W; x++) {
          const i = ((H - 1 - sy) * W + x) * 4;
          if (dAt(on, off, i) <= 6) continue;
          const cx = Math.floor(x / CELL), cy = Math.floor(sy / CELL);
          let found = false;
          for (let dx = -1; dx <= 1 && !found; dx++) for (let dy = -1; dy <= 1 && !found; dy++) if (mir.has((cx + dx) + ',' + (cy + dy))) found = true;
          if (found) explained++;
        }

        // ---------- ④ 遮挡：差分像素必须落在"真水面"上 ----------
        // 逐像素反投影：相机→该像素的射线先撞岛体 ⇒ 这个像素不是水面（倒影不可能出现在这里）。
        // 射线先到 y=0 平面 ⇒ 是水面；统计"水面命中数"与"非水面泄漏数"。
        // 同一趟顺带按**反射方向打什么**把水面像素二分（r379）：
        //   从水点沿 reflect(视线) 向上打 → 撞岛体 = islandRefl（该像素必须是岛体镜像）
        //                                → 空 = skyRefl（云/天倒影，本来就不在岛体镜像集里）
        const ray = new THREE.Raycaster();
        const mesh = view.mesh;
        const ndc = new THREE.Vector2();
        const upAxis = new THREE.Vector3(0, 1, 0);
        let waterHit = 0, notWater = 0, tested = 0;
        let islandPx = 0, islandExp = 0, skyPx = 0;
        const badPx = [];
        // 采样格分类图（r380）：'w' 水面 / 'i' 岛体先命中 / 'o' 其他（天空、无平面交点）。
        // ④ 的红只能是**岸线轮廓带**上的像素：判据按「轮廓基线归一」而不是按反射层像素数归一
        // （口径 237：泄漏绝对值跨世界恒定 23px，分母却差一倍 ⇒ 百分比判据本身错）。
        const cls = new Map(), key = (x, sy) => x + '|' + sy;
        const leaks = [];
        const isExp = (x, sy) => {
          const cx = Math.floor(x / CELL), cy = Math.floor(sy / CELL);
          for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (mir.has((cx + dx) + ',' + (cy + dy))) return true;
          return false;
        };
        for (let sy = 1; sy < H - 1; sy += 2) for (let x = 1; x < W - 1; x += 2) {
          const i = ((H - 1 - sy) * W + x) * 4;
          if (dAt(on, off, i) <= 6) continue;
          tested++;
          ndc.set((x / W) * 2 - 1, -((sy / H) * 2 - 1));
          ray.setFromCamera(ndc, view.camera);
          const d = ray.ray.direction;
          const tPlane = Math.abs(d.y) < 1e-4 ? -1 : -ray.ray.origin.y / d.y;
          ray.far = 500;
          const hit = ray.intersectObject(mesh, false)[0];
          const islandFirst = hit && (tPlane < 0 || hit.distance < tPlane - 0.02);
          if (islandFirst) {
            notWater++; leaks.push([x, sy]);
            cls.set(key(x, sy), 'i');
            if (badPx.length < 6) badPx.push([x, sy]);
            continue;
          }
          if (!(tPlane > 0)) { cls.set(key(x, sy), 'o'); continue; }
          waterHit++; cls.set(key(x, sy), 'w');
          const p0 = ray.ray.origin.clone().addScaledVector(d, tPlane);
          const rd = d.clone().reflect(upAxis).normalize();
          ray.set(p0.addScaledVector(rd, 1e-3), rd);
          ray.far = 400;
          if (ray.intersectObject(mesh, false)[0]) { islandPx++; if (isExp(x, sy)) islandExp++; }
          else skyPx++;
        }

        // ---------- ④b 轮廓基线（r380） ----------
        // 用 GPU 只画岛体（overrideMaterial 白），读回 640×480 的岛体掩码，量出真实屏空间轮廓像素数：
        //   轮廓带 = 掩码为 1 且 4 邻域有一个 0 的像素（1px 抗锯齿带）。
        // 判据改为「泄漏 ⊆ 轮廓带」：岛体内部的泄漏 0 容忍（这才是真 bug），
        // 岸线 subpixel 混色（水覆盖了过半像素、但像素中心射线先撞岛）结构上不可能避免。
        const maskRT = new THREE.WebGLRenderTarget(W, H, { type: THREE.UnsignedByteType });
        const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const hidden = [];
        view.scene.traverse((o) => { if (o.isMesh && o !== mesh && o.visible) { o.visible = false; hidden.push(o); } });
        const prevOverride = view.scene.overrideMaterial, prevBg = view.scene.background;
        view.scene.overrideMaterial = white;
        view.scene.background = null;          // 否则天空色 (0x6aa8b0) 会被当成「岛体」
        R.setRenderTarget(maskRT); R.setClearColor(0x000000, 1); R.clear();
        R.render(view.scene, view.camera);
        const mpx = new Uint8Array(W * H * 4);
        R.readRenderTargetPixels(maskRT, 0, 0, W, H, mpx);
        R.setRenderTarget(null);
        view.scene.overrideMaterial = prevOverride;
        view.scene.background = prevBg;
        for (const o of hidden) o.visible = true;
        maskRT.dispose(); white.dispose();
        const isl = (x, sy) => (x >= 0 && x < W && sy >= 0 && sy < H) && mpx[((H - 1 - sy) * W + x) * 4] > 200;
        let islandArea = 0, outlinePx = 0;
        for (let sy = 0; sy < H; sy++) for (let x = 0; x < W; x++) {
          if (!isl(x, sy)) continue;
          islandArea++;
          if (!isl(x - 1, sy) || !isl(x + 1, sy) || !isl(x, sy - 1) || !isl(x, sy + 1)) outlinePx++;
        }
        // 泄漏像素逐个归位：到最近非岛体像素的切比雪夫距离
        let bandLeak = 0, nearLeak = 0, deepLeak = 0;
        const deepPx = [];
        for (const [x, sy] of leaks) {
          if (!isl(x, sy)) { bandLeak++; continue; }       // 掩码在这里是空的 ⇒ 本来就是水，属采样抖动
          let depth = 99;
          for (let r = 1; r <= 4 && depth === 99; r++) {
            for (let dx = -r; dx <= r && depth === 99; dx++) for (let dy = -r; dy <= r && depth === 99; dy++) {
              if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
              if (!isl(x + dx, sy + dy)) depth = r;
            }
          }
          if (depth <= 1) bandLeak++;
          else if (depth <= 3) nearLeak++;
          else { deepLeak++; if (deepPx.length < 6) deepPx.push([x, sy]); }
        }

        // ---------- ⑤ 反射图账 ----------
        const pr = view.planarReflection, tex = pr.rt;
        const tpx = new Uint8Array(tex.width * tex.height * 4);
        R.readRenderTargetPixels(tex, 0, 0, tex.width, tex.height, tpx);
        let rttCov = 0;
        for (let i = 3; i < tpx.length; i += 4) if (tpx[i] > 8) rttCov++;

        // ---------- ⑥ 裙宽：多档扫一遍（r317） ----------
        // 外缘是**沿距离场 march 到设计距离**（shore.js 的 haloTarget）后再过一道次序约束，
        // 逐点会被 min(·, haloTarget) 与 0.6 收缩压下来，所以「实测比值」结构上只能 ≤ 名义档。
        // 判据因此写成三条不变量（不是钉死 1.6）：①单调增；②16 档落在 [0.90×名义, 名义]；
        // ③逐点最大值恰好等于 haloTarget（说明 cap 真的在起作用、没有越过设计距离）。
        const haloOffset = () => {
          const p = view.skirt.geometry.attributes.position;
          let sum = 0, n = 0;
          for (let i = 0; i + 3 < p.count; i += 4) {
            sum += Math.hypot(p.getX(i + 3) - p.getX(i), p.getZ(i + 3) - p.getZ(i)); n++;
          }
          return +(sum / Math.max(n, 1)).toFixed(4);
        };
        const sweep = [];
        for (const w of [1, 1.2, 1.6, 2]) {
          view.setSkirtWidth(w);
          const rings = view.shoreRings || {};
          sweep.push({ w, measured: haloOffset(), haloTarget: +(rings.haloTarget ?? 0).toFixed(4), mean: +(rings.halo?.mean ?? 0).toFixed(4), max: +(rings.halo?.max ?? 0).toFixed(4), cv: +(rings.halo?.cv ?? 0).toFixed(3) });
        }
        view.setSkirtWidth(1);
        const base = sweep[0].measured, wide = sweep.find((s) => s.w === 1.6);
        const radNarrow = base, radWide = wide.measured;

        view.render = origRender; view.render(0);
        return {
          kind, layerPx, leakAbove: Math.max(0, leakAbove), horizon: +horizon.toFixed(1),
          noise, restored, mirCells: mir.size, explained,
          tested, waterHit, notWater, badPx, freeHit: waterHit, freeTested: tested, occLeak: notWater, occTested: tested,
          silhouette: { area: islandArea, outline: outlinePx, bandLeak, nearLeak, deepLeak, deepPx,
            bandShare: +(bandLeak / Math.max(notWater, 1)).toFixed(4) },
          classes: { islandPx, islandExp, skyPx, islandRate: +(islandExp / Math.max(islandPx, 1)).toFixed(4),
            globalRate: +(explained / Math.max(layerPx, 1)).toFixed(4) },
          rtt: { w: tex.width, h: tex.height, cover: +((rttCov / (tex.width * tex.height)) * 100).toFixed(1), ms: pr.stats.ms },
          skirt: { radNarrow, radWide, ratio: +(radWide / radNarrow).toFixed(3), sweep },
          versionUnchanged: world.version === ver,
          strength: view.waterUniforms.uReflStrength.value,
        };
      }, [W, H, kind]);

      await p.evaluate(() => {
        const v = rea.view;
        v.target.set(0, 0.8, 0); v.distance = 26; v.pitch = 0.48; v.yaw = Math.PI * 0.27; v.updateCamera();
        v.setDebug('reflection', true);
      });
      await p.waitForTimeout(400);
      await p.screenshot({ path: `artifacts/coverage/planar-reflection-${kind}-on.png` });
      await p.evaluate(() => { rea.view.setDebug('reflection', false); });
      await p.waitForTimeout(300);
      await p.screenshot({ path: `artifacts/coverage/planar-reflection-${kind}-off.png` });
      await p.evaluate(() => { rea.view.setDebug('reflection', true); });

      // ---- 断言 ----
      const fail = [];
      if (r.layerPx < 2000) fail.push(`reflection layer only ${r.layerPx}px`);
      if (r.leakAbove > 0) fail.push(`leak above waterline ${r.leakAbove}px`);
      if (r.noise > 0) fail.push(`same-state noise ${r.noise}`);
      if (r.restored > 0) fail.push(`A/B not restored ${r.restored}`);
      if (!(r.classes.islandRate >= 0.95)) fail.push(`mirror explained on island reflections ${r.classes.islandExp}/${r.classes.islandPx}`);
      // 分母守卫：岛体倒影必须是差分层的主体（本轮实测 mixed .71 / quad .42），否则「只判岛体类」会空转
      if (!(r.classes.islandPx / Math.max(r.waterHit, 1) >= 0.30)) fail.push(`island reflections only ${r.classes.islandPx}/${r.waterHit} of water pixels`);
      if (!(r.classes.islandPx + r.classes.skyPx === r.waterHit)) fail.push(`class split ${r.classes.islandPx}+${r.classes.skyPx} != water ${r.waterHit}`);
      // ④ 非水面泄漏：按岛体屏空间轮廓归一（r380 口径）
      // 旧判据「occLeak/occTested < 2%」的分母是反射层像素数，跨世界差一倍，而泄漏绝对值恒为 23px
      // ⇒ mixed 1.04% 过、quad 2.10% 红，同一现象两种结论。新判据分三层：
      //   ①岛体内部（距轮廓 >3px）泄漏必须为 0 —— 这才是「反射画到岛身上」的真 bug；
      //   ②轮廓带（1px）必须装下 ≥95% 的泄漏；
      //   ③绝对背板 occLeak ≤ max(48, 2×轮廓带) —— 防止整条岸线都漏。
      if (!(r.silhouette.deepLeak === 0)) fail.push(`reflection inside island body ${r.silhouette.deepLeak}px ${JSON.stringify(r.silhouette.deepPx)}`);
      if (!(r.silhouette.nearLeak === 0)) fail.push(`reflection 2-3px inside silhouette ${r.silhouette.nearLeak}px`);
      if (!(r.silhouette.bandShare >= 0.95)) fail.push(`silhouette band only explains ${r.silhouette.bandLeak}/${r.occLeak}`);
      if (!(r.occLeak <= Math.max(48, 2 * r.silhouette.outline))) fail.push(`non-water leak ${r.occLeak} exceeds silhouette band ${r.silhouette.outline}`);
      if (!(r.waterHit / Math.max(r.tested, 1) > 0.95)) fail.push(`water share ${r.waterHit}/${r.tested}`);
      // ⑥ 三条不变量（r317）：档位单调增 / 1.6 档落在 [0.90×1.6, 1.6] / 逐点 max 恰等于 haloTarget
      const sw = r.skirt.sweep || [];
      const mono = sw.length === 4 && sw.every((s, i) => i === 0 || s.measured > sw[i - 1].measured);
      if (!mono) fail.push(`skirt width not monotone ${sw.map((s) => `${s.w}:${s.measured}`).join(' ')}`);
      if (!(r.skirt.ratio > 1.44 && r.skirt.ratio <= 1.601)) fail.push(`skirt ratio ${r.skirt.ratio} outside [0.90,1.00]×nominal`);
      const capped = sw.every((s) => s.haloTarget > 0 && Math.abs(s.max - s.haloTarget) < 1e-3 && s.mean <= s.haloTarget + 1e-6);
      if (!capped) fail.push(`skirt cap not binding ${sw.map((s) => `${s.w}:max ${s.max}/target ${s.haloTarget}`).join(' ')}`);
      if (!r.versionUnchanged) fail.push('World mutated');
      if (!r.rtt.w || r.rtt.cover <= 0) fail.push('reflection RT empty');
      r.fail = fail;
      reports.push(r);
      await p.close();
    }
    if (errors.length) throw new Error(errors.join('\n'));
    const bad = reports.flatMap((r) => r.fail.map((f) => `${r.kind}: ${f}`));
    fs.writeFileSync('artifacts/coverage/planar-reflection-browser.json', JSON.stringify({ reports, errors }, null, 2));
    console.log(JSON.stringify(reports, null, 1));
    if (bad.length) throw new Error('FAIL\n' + bad.join('\n'));
    console.log('PASS planar reflection: layer px / waterline / mirror / occlusion / skirt width');
  } finally {
    await b.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
