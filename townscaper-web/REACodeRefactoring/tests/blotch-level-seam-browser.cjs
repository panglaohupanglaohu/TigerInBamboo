// r316 · blotch 换板接缝探针（合成连续坡 · `next[1]` 的待拍板口径）
//
// 问题：`blotchTone()` 里 `level = floor(w.y / uBlotchLevel + .01)`，而 `level` 直接抬噪声域
// （q/b 里 +level*1.7 / level*3.1 / -level）。片内（1480635131614355459）地貌是台阶状的，
// 板边界正好落在台地沿上，找不到「同一面连续上升跨过 y=k·L」的样本 → 无法判读。
//
// 这里造一个纯合成的 (x,y) 切片：全屏 quad，每个像素 = 场在 (x = u·XSPAN, y = v·YSPAN) 的取值，
// 于是**图里每一行就是一个 y**，行均值的一阶差分直接量「沿 y 的连续性」。
// 换板处 = y = k·uBlotchLevel 那几行，接缝会表现为**行均值突变**（不是画面在动，是这一行的花纹整体换了）。
//
// 判据：接缝行的 |Δ行均值| 相对非接缝行的 p95 的倍数（seamRatio）。1.0 附近 = 连续，>3 = 可见硬接缝。
const { chromium } = require('playwright');
const fs = require('fs');
const { execFileSync } = require('child_process');

const BASE = 0.62;      // 与 tests/blotch-tone-gpu-browser.cjs 同口径（legacy 的 1.14 需要底子不爆白）
const W = 480, H = 480; // 一行像素 = 一个 y → H 行覆盖 YSPAN
const XSPAN = 6, YSPAN = 2, LEVEL = 0.5;

// 默认恒等必须对**改前那份 GLSL** 验，不能只跟自己对（r305 的做法：git show HEAD: 取旧版）。
const OLD_GLSL = (() => {
  try {
    // 仓库根在上两级，`git show HEAD:src/...` 会报「路径在子目录里」→ 用 `HEAD:./src/...`（相对 cwd）
    const src = execFileSync('git', ['show', 'HEAD:./src/terrain/blotch-pattern.js'], { encoding: 'utf8' });
    return src.match(/export const BLOTCH_GLSL = `([\s\S]*?)`;/)[1];
  } catch { return null; }
})();

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: W + 40, height: H + 40 } });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto('http://localhost:8769/index.html?scene=terrain');
    await page.waitForFunction(() => window.rea?.view?.renderer, null, { polling: 100 });

    const out = await page.evaluate(async ({ W, H, XSPAN, YSPAN, LEVEL, BASE, OLD_GLSL }) => {
      const THREE = await import('three');
      const { BLOTCH_GLSL } = await import('/src/terrain/blotch-pattern.js');
      const renderer = rea.view.renderer;
      const oldTarget = renderer.getRenderTarget();
      const oldSize = renderer.getSize(new THREE.Vector2());

      const uniforms = {
        uBlotchLevel: { value: LEVEL },
        uBlotchStyleMode: { value: 0 },
        uBlotchStyle: { value: new THREE.Vector4(2.3, 0.55, 0.9, 1) },
      };
      // GLSL 里是否已经长出了 uBlotchFade（本轮若补了淡出，探针会自动带上）
      const hasFade = /uniform\s+float\s+uBlotchFade/.test(BLOTCH_GLSL);
      if (hasFade) uniforms.uBlotchFade = { value: 0 };
      const VERT = `
          varying vec2 vUv;
          void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
      const frag = (glsl) => `
          precision highp float;
          varying vec2 vUv;
          ${glsl}
          void main(){
            vec3 w = vec3(vUv.x * ${XSPAN.toFixed(1)}, vUv.y * ${YSPAN.toFixed(1)}, 3.7);
            gl_FragColor = vec4(blotchTone(w) * ${BASE.toFixed(4)}, 1.0);
          }`;
      const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: frag(BLOTCH_GLSL) });
      const geo = new THREE.PlaneGeometry(2, 2);
      const mesh = new THREE.Mesh(geo, material);
      mesh.frustumCulled = false;
      const scene = new THREE.Scene();
      scene.add(mesh);
      const camera = new THREE.Camera(); // 顶点已是裁剪空间坐标，不需要投影

      const rt = new THREE.WebGLRenderTarget(W, H);
      const draw = ({ mode, fade }) => {
        uniforms.uBlotchStyleMode.value = mode;
        if (hasFade) uniforms.uBlotchFade.value = fade;
        renderer.setRenderTarget(rt);
        renderer.render(scene, camera);
        const a = new Uint8Array(W * H * 4);
        renderer.readRenderTargetPixels(rt, 0, 0, W, H, a);
        return a;
      };
      // readRenderTargetPixels 的 row 0 是图像底部 → v=0 在 row 0，正好 y=0 在 row 0
      const rowMeans = (a) => {
        const m = new Float64Array(H);
        for (let y = 0; y < H; y++) {
          let s = 0;
          for (let x = 0; x < W; x++) s += a[(y * W + x) * 4 + 1];
          m[y] = s / W;
        }
        return m;
      };
      // 接缝行**按着色器自己的公式算**：level = floor(y/LEVEL + 0.01)。那个 +0.01 会把换板线
      // 提前 0.01·LEVEL（默认档 = 0.005 单位 = 1.2 行）—— 第一版探针按 y=k·L 取行就漏了它（第 156 条口径）。
      const levelOfRow = (y) => Math.floor(((y + 0.5) / H * YSPAN) / LEVEL + 0.01);
      const boundaryRows = [];
      for (let y = 1; y < H; y++) if (levelOfRow(y) !== levelOfRow(y - 1)) boundaryRows.push(y);
      const analyze = (a) => {
        const m = rowMeans(a);
        const d = [];
        for (let y = 0; y < H - 1; y++) d.push(Math.abs(m[y + 1] - m[y]));
        const at = (y) => boundaryRows.some((r) => Math.abs(r - y) <= 1);
        const seam = d.filter((_, y) => at(y));
        const rest = d.filter((_, y) => !at(y));
        const restSorted = [...rest].sort((x, y) => x - y);
        const restMax = restSorted.at(-1);
        const seamMax = Math.max(...seam);
        return {
          boundaryRows, seamMax: +seamMax.toFixed(3), restMax: +restMax.toFixed(3),
          restP95: +restSorted[Math.floor(restSorted.length * 0.95)].toFixed(3),
          // 板内最大一阶差分 / 接缝最小一阶差分：连续场里两者应同量级；量化场里板内 = 0
          withinMax: +restMax.toFixed(3),
          seamMin: +Math.min(...seam).toFixed(3),
          ratio: +(seamMax / Math.max(restMax, 1e-6)).toFixed(2),
          levelPerRow: Array.from({ length: 4 }, (_, i) => levelOfRow(Math.round((i + 1) * H / 4))),
        };
      };
      const same = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
      // 改前那份 GLSL（git HEAD:src/terrain/blotch-pattern.js）单独编译一份 —— 默认恒等要跟它比，不能只跟自己对
      const oldUniforms = { uBlotchLevel: { value: LEVEL }, uBlotchStyleMode: { value: 0 }, uBlotchStyle: { value: new THREE.Vector4(2.3, 0.55, 0.9, 1) } };
      const oldMat = OLD_GLSL ? new THREE.ShaderMaterial({ uniforms: oldUniforms, vertexShader: VERT, fragmentShader: frag(OLD_GLSL) }) : null;
      const drawOld = (mode) => {
        oldUniforms.uBlotchStyleMode.value = mode;
        mesh.material = oldMat;
        renderer.setRenderTarget(rt);
        renderer.render(scene, camera);
        const a = new Uint8Array(W * H * 4);
        renderer.readRenderTargetPixels(rt, 0, 0, W, H, a);
        mesh.material = material;
        return a;
      };
      const shots = {};
      const shoot = (name, opts) => {
        draw(opts);
        renderer.setRenderTarget(null);
        renderer.setSize(W, H, false);
        renderer.render(scene, camera);
        shots[name] = renderer.domElement.toDataURL('image/png');
      };
      try {
        const res = {};
        for (const mode of [0, 1, 2]) {
          const a = draw({ mode, fade: 0 });
          res['m' + mode] = analyze(a);
          shoot('seam-m' + mode, { mode, fade: 0 });
          if (hasFade) {
            const b = draw({ mode, fade: 0.25 });
            res['m' + mode + 'fade'] = analyze(b);
            shoot('seam-m' + mode + '-fade', { mode, fade: 0.25 });
          }
        }
        // 默认恒等：fade=0 必须与**改前的 GLSL**（git HEAD）逐像素相同
        res.oldIdentity = oldMat ? same(draw({ mode: 2, fade: 0 }), drawOld(2)) : null;
        res.oldIdentityLegacy = oldMat ? same(draw({ mode: 0, fade: 0 }), drawOld(0)) : null;
        // 换板确认：y 跨 k·L 后花纹整体换 → 行均值差本身就是证据（同板内相邻行应远小于接缝行）
        return { hasFade, Level: LEVEL, YSPAN, H, res, shots };
      } finally {
        renderer.setRenderTarget(oldTarget);
        renderer.setSize(oldSize.x, oldSize.y, false);
        rt.dispose(); geo.dispose(); material.dispose();
        oldMat?.dispose();
      }
    }, { W, H, XSPAN, YSPAN, LEVEL, BASE, OLD_GLSL });

    for (const [name, dataUrl] of Object.entries(out.shots)) {
      fs.writeFileSync(`artifacts/coverage/blotch-seam-${name}.png`, Buffer.from(dataUrl.split(',')[1], 'base64'));
    }
    const { shots, ...rest } = out;
    fs.writeFileSync('artifacts/coverage/blotch-level-seam-r316.json', JSON.stringify(rest, null, 2));

    const checks = [];
    const ok = (name, pass, detail) => { checks.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'} ${name} ${detail ?? ''}`); };
    const rows = rest.res.m0.boundaryRows;
    console.log(`换板行（按着色器公式 floor(y/L+.01)）：${rows.join(', ')} → y = ${rows.map((r) => (r / H * YSPAN).toFixed(3)).join(', ')}（L=${rest.Level}，应≈0.495/0.995/1.495/1.995）`);
    ok(`换板行数 = ${Math.round(rest.YSPAN / rest.Level)}（YSPAN 内跨板次数，含顶边那次）`, rows.length === Math.round(rest.YSPAN / rest.Level), `rows=${rows.join(',')}`);
    for (const mode of [0, 1, 2]) {
      const r = rest.res['m' + mode];
      console.log(`mode ${mode}：板内最大一阶差分=${r.withinMax} / 换板处=${r.seamMin}–${r.seamMax} / ratio=${r.ratio}×`);
      if (mode === 1) {
        // mode 1 的 tint 振幅本身就窄（width=max(fwidth(b),.002) 把 smoothstep 区间拉宽、且细颗粒项
        // 按 fwidth(w.xz) 淡出），换板处实测只有 1.4/255 → **不成带**。这里只钉「不比板内陡」，
        // 不要拿 mode 0/2 的「板内=0 + 跳变≥10」去要求它，那是另一条实现路径。
        ok('mode 1：换板处不比板内陡（ratio ≤ 3，即无可见横带）', r.ratio <= 3, `ratio=${r.ratio}× seamMax=${r.seamMax}`);
        ok('mode 1：换板处 < 10/255（色带判据，附注：该档 tint 振幅窄）', r.seamMax < 10, `seamMax=${r.seamMax}`);
      } else {
        ok(`mode ${mode}：板内一阶差分 = 0（y 只在换板时进场 → 坡面上必成横带）`, r.withinMax === 0, `withinMax=${r.withinMax}`);
        ok(`mode ${mode}：换板处一阶差分 ≥ 10/255（肉眼可见色带）`, r.seamMax >= 10, `seamMax=${r.seamMax}`);
      }
    }
    if (rest.hasFade) {
      for (const mode of [0, 1, 2]) {
        const r = rest.res['m' + mode + 'fade'];
        console.log(`mode ${mode} +fade 0.25：板内最大=${r.withinMax} / 换板处最大=${r.seamMax} / ratio=${r.ratio}×`);
        ok(`mode ${mode}：fade 0.25 后板内出现连续变化（withinMax > 0）`, r.withinMax > 0, `withinMax=${r.withinMax}`);
        ok(`mode ${mode}：fade 0.25 后换板处不再比板内陡（ratio ≤ 3）`, r.ratio <= 3, `ratio=${r.ratio}×`);
      }
      console.log(`（fade=0 与改前 GLSL 恒等：mode2=${rest.res.oldIdentity} mode0=${rest.res.oldIdentityLegacy}）`);
      ok('fade=0 与改前 GLSL（git HEAD）逐像素相同 —— mode 2', rest.res.oldIdentity === true, `oldIdentity=${rest.res.oldIdentity}`);
      ok('fade=0 与改前 GLSL（git HEAD）逐像素相同 —— mode 0', rest.res.oldIdentityLegacy === true, `oldIdentityLegacy=${rest.res.oldIdentityLegacy}`);
    } else {
      console.log('（BLOTCH_GLSL 里还没有 uBlotchFade：本轮只量接缝，未做淡出）');
    }
    // ⑥ 接线：默认 0（不改任何历史证据的观感）；越界抛 RangeError（旋钮不能被随手设成 1 变成全局抹平）
    {
      const wiring = await page.evaluate(() => {
        const v = window.rea.view;
        const before = v.blotchFade?.value;
        let threw = null;
        try { v.setBlotchFade(0.6); } catch (e) { threw = e.name; }
        v.setBlotchFade(0.25);
        const after = v.blotchFade.value;
        v.setBlotchFade(0);
        return { before, threw, after, back: v.blotchFade.value };
      });
      ok('view.blotchFade 默认 0', wiring.before === 0, `before=${wiring.before}`);
      ok('setBlotchFade(0.6) 抛 RangeError', wiring.threw === 'RangeError', `threw=${wiring.threw}`);
      ok('setBlotchFade 0.25 → 0 可回位', wiring.after === 0.25 && wiring.back === 0, `${wiring.after} → ${wiring.back}`);
    }
    if (errors.length) throw Error(errors.join('\n'));
    const bad = checks.filter((c) => !c.pass);
    fs.writeFileSync('artifacts/coverage/blotch-level-seam-r316.json', JSON.stringify({ ...rest, checks }, null, 2));
    console.log(`\n${checks.length - bad.length}/${checks.length} checks PASS`);
    if (bad.length) { console.error('FAILED: ' + bad.map((b) => b.name).join(' | ')); process.exitCode = 1; }
    else console.log('PASS blotch 换板接缝探针（合成连续坡 + 行均值一阶差分）');
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
