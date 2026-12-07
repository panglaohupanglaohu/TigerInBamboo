/**
 * smoke-motion.js — 浓烟的动层（「先静后动」拆分）：两遍烟与薄雾的 uTime 着色器、逐实例属性（aAge / aSeed / aDir /
 * aFlow / aUv / aCrown、aHazeSeed / aHazeK）、发射与推进（advanceSmoke）、爆燃团、火光读数、分层读数、薄雾重铺。
 * 只读静层（smoke-still.js 的口径表、贴图、方片与薄雾布局）；所有函数都直接操作 Smoke 实例并每次现读 sm.random，
 * 外部重新赋值 random 或包一层 update（smoke-c01.js）照旧生效。
 */
import * as THREE from 'three';
import { smokeDepthOrder } from '../core/smoke-order.js';
import { FIRE_COUPLING, igniteCurve, easeSizeMul, burstPlan } from './fire-coupling.js';
import { N, NH, HAZE_STYLE, CROWN_STYLE, LOBE_STYLE, layoutHazeCards } from './smoke-still.js';

/** 包装几何：共享静层几何的 attributes / index（同一批 BufferAttribute 对象），逐实例属性只挂在包装上，静层几何本身不加属性。 */
function wrapGeometry(src) {
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(src.attributes)) g.setAttribute(name, a);
  if (src.index) g.setIndex(src.index);
  return g;
}

/** 烟卡着色器：PASS 0 黑底满 alpha，PASS 1 浅灰、阈值内收一像素（描边）；uTime 驱动沿流向滚 UV。 */
export function makeSmokeMaterial(pass, tex, uTime, sampling) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uNoise: { value: tex }, uTime, uDebug: { value: 0 }, ...sampling },
    defines: { PASS: pass },
    vertexShader: /* glsl */ `
        attribute float aAge; attribute float aSeed; attribute float aDir; attribute vec2 aFlow; attribute float aUv; attribute float aCrown;
        varying vec2 vFlow; varying vec2 vUv; varying float vAge; varying float vSeed; varying float vDir; varying float vUvScale; varying float vCrown;
        void main() {
          vFlow = aFlow; vUv = uv; vAge = aAge; vSeed = aSeed; vDir = aDir; vUvScale = aUv; vCrown = aCrown;
          vec3 c = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          float s = length(instanceMatrix[0].xyz);
          // 朝镜头的方片
          vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          vec3 p = c + (right * position.x + up * position.y) * s;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
    fragmentShader: /* glsl */ `
        uniform sampler2D uNoise;
        uniform sampler2D uChecker;
        uniform float uScroll;
        uniform float uMip;
        uniform float uTime;
        uniform float uDebug;
        uniform float uLobe;
        uniform float uCore;
        varying vec2 vFlow; varying vec2 vUv; varying float vAge; varying float vSeed; varying float vDir; varying float vUvScale; varying float vCrown;
        void main() {
          // 1015149712469524480: one texture instruction per fragment/pass, not one GPU fetch per quad.
          // Rotate UV axes to the projected particle velocity, including camera orbit.
          vec2 centered = vUv - 0.5;
          vec2 aligned = vec2(dot(centered, vec2(vFlow.y, -vFlow.x)), dot(centered, vFlow)) + 0.5;
          vec2 nuv = aligned * vUvScale + vec2(vSeed * 7.13, vSeed * 3.71 + vDir * uTime * 0.35 * uScroll);
          // 1015151731804721152: bias adds to derivative-selected LOD, not an exact mip index.
          float bias = vAge * 4.0 * uMip;
          float n;
          if ((uDebug > 0.5 && uDebug < 1.5) || uDebug > 2.5) n = texture2D(uChecker, nuv, bias).r;
          else n = texture2D(uNoise, nuv, bias).r;
          // Raw square cards isolate sampling from shape/alpha fade.
          if (uDebug > 1.5) {
            gl_FragColor = vec4(vec3(n), 1.0);
            #include <colorspace_fragment>
            return;
          }
          float r = length(vUv - 0.5) * 2.0;
          // 低尺度噪声让单卡边缘成为 1–2 个大瓣；lobes 打开时再加大边界扰动幅度
          float shape = (1.0 - r) + (n - 0.5) * mix(0.9, 0.5, vAge) * mix(1.0, 1.55, uLobe);
          // 阈值：底部硬、往上软（清楚 → 虚）
          // 顶团例外：原片那团到快散掉时边界仍然是清楚的 → vCrown 把 soft 压回 0.015
          float soft = mix(mix(0.02, 0.45, vAge), 0.015, vCrown);
          // 顶团散得更晚（uCore +0.20）：脱开的那一团不会先于柱身变虚
          float core = mix(uCore, min(1.0, uCore + 0.20), vCrown);
          float px = fwidth(shape);
          #if PASS == 0
            // 第一遍：黑，底部 alpha 满
            float a = smoothstep(0.0, soft + px, shape) * mix(1.0, 0.0, smoothstep(core, 1.0, vAge));
            gl_FragColor = vec4(vec3(0.03, 0.03, 0.038), a);
          #else
            // 第二遍：比第一遍浅、底部更透明、阈值往里收 1 像素 → 第一遍露出一圈黑描边（1015142746372366336）
            // 明度按片子实测：烟体 sRGB ≈ 85（底部）→128（顶部），描边 ≈ 48（原实现 0.24/0.42 会亮到 170+，比天空还白）
            float a = smoothstep(px, soft + 2.0 * px, shape) * mix(0.7, 0.95, smoothstep(0.0, 0.5, vAge)) * mix(1.0, 0.0, smoothstep(core, 1.0, vAge));
            vec3 col = mix(vec3(0.10, 0.10, 0.115), vec3(0.22, 0.215, 0.24), vAge) * (0.9 + 0.2 * n) * mix(1.0, 0.80, vCrown);
            gl_FragColor = vec4(col, a);
          #endif
          #include <colorspace_fragment>
        }`,
  });
}

/** 薄雾着色器：软径向衰减 × 低频噪声 × 极低 alpha，无阈值化。 */
export function makeHazeMaterial(tex, uTime) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uNoise: { value: tex }, uTime, uOpacity: { value: 0 } },
    vertexShader: /* glsl */ `
        attribute float aHazeSeed; attribute float aHazeK;
        varying vec2 vUv; varying float vSeed; varying float vK;
        void main(){
          vUv = uv; vSeed = aHazeSeed; vK = aHazeK;
          vec3 c = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          float sx = length(instanceMatrix[0].xyz), sy = length(instanceMatrix[1].xyz);
          vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          vec3 p = c + (right * position.x * sx + up * position.y * sy);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
    fragmentShader: /* glsl */ `
        uniform sampler2D uNoise; uniform float uTime; uniform float uOpacity;
        varying vec2 vUv; varying float vSeed; varying float vK;
        void main(){
          float r = length(vUv - 0.5) * 2.0;
          // 两倍模糊的低频噪声：雾块之间只有明暗起伏，没有任何锐边
          float n = texture2D(uNoise, vUv * 0.55 + vec2(vSeed * 3.17, uTime * 0.012 * (vSeed - 0.5))).r;
          float a = pow(max(0.0, 1.0 - r), 2.2) * (0.55 + 0.45 * n) * (0.045 + 0.075 * vK);
          gl_FragColor = vec4(vec3(0.52, 0.55, 0.57), a * uOpacity);
          #include <colorspace_fragment>
        }`,
  });
}

/** 在 Smoke 实例上建两遍烟：逐实例属性挂在共享静层方片缓冲的包装几何上、两遍材质共享采样开关、back/front 实例网格进 sm.group。 */
export function attachSmokeCards(sm, kit, scene, uTime, lobes) {
  sm.smokeKit = kit;
  const geo = wrapGeometry(kit.card);
  sm.aAge = new THREE.InstancedBufferAttribute(new Float32Array(N), 1);
  sm.aSeed = new THREE.InstancedBufferAttribute(new Float32Array(N), 1);
  sm.aDir = new THREE.InstancedBufferAttribute(new Float32Array(N), 1);
  sm.aFlow = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2);
  // 每卡自己的噪声采样尺度（0.30–0.75）：一卡只剩 1–2 个大瓣 → 边缘是弧，不是细绒
  sm.aUv = new THREE.InstancedBufferAttribute(new Float32Array(N).fill(0.55), 1);
  // 第 64 轮顶团：断口上方那一组要和柱身不同 —— 原片顶团更圆、边界更清楚、尺寸略大、也更暗。
  sm.aCrown = new THREE.InstancedBufferAttribute(new Float32Array(N), 1);
  // 实心核心长度（第 59 轮）：原片烟柱到很靠后才变淡，只有顶端一小截是虚的；
  // 旧值 0.55 让中段就已经透底，整条柱读起来是「一串小圆点」。
  sm.core = 0.55;
  sm.solidBase = true;
  // 第 89 轮：火光 × 烟体积耦合（曲线在 fire-coupling.js，纯函数可单测）。
  // 默认关 —— 打开会改变已有烟柱的卡片尺寸，会让 solid-base / lobe-size 两条回归判据失效。
  sm.fireOn = false;
  geo.setAttribute('aFlow', sm.aFlow);
  geo.setAttribute('aUv', sm.aUv);
  geo.setAttribute('aCrown', sm.aCrown);
  geo.setAttribute('aAge', sm.aAge); geo.setAttribute('aSeed', sm.aSeed); geo.setAttribute('aDir', sm.aDir);
  const tex = kit.noise;
  sm.checkerTexture = kit.checker;
  // Shared controls keep both passes identical; checker uses real mipmaps.
  const sampling = { uScroll: { value: 1 }, uMip: { value: 1 }, uChecker: { value: sm.checkerTexture }, uLobe: { value: lobes ? 1 : 0 }, uCore: { value: 0.55 } };
  const mat = (pass) => makeSmokeMaterial(pass, tex, uTime, sampling);
  sm.back = new THREE.InstancedMesh(geo, mat(0), N);
  sm.front = new THREE.InstancedMesh(geo, mat(1), N);
  sm.back.renderOrder = 6; sm.front.renderOrder = 7;
  sm.back.frustumCulled = sm.front.frustumCulled = false;
  sm.back.count = sm.front.count = 0;
  sm.group = new THREE.Group();
  sm.group.add(sm.back, sm.front);
  scene.add(sm.group);
}

/** 在 Smoke 实例上建薄雾层（独立组、renderOrder 5、默认关）。 */
export function attachSmokeHaze(sm, kit, scene) {
  const tex = kit.noise;
  const geo = wrapGeometry(kit.hazeCard);
  sm.hazeSeedAttr = new THREE.InstancedBufferAttribute(new Float32Array(NH), 1);
  sm.hazeKAttr = new THREE.InstancedBufferAttribute(new Float32Array(NH), 1);
  geo.setAttribute('aHazeSeed', sm.hazeSeedAttr);
  geo.setAttribute('aHazeK', sm.hazeKAttr);
  const mat = makeHazeMaterial(tex, sm.uTime);
  sm.haze = new THREE.InstancedMesh(geo, mat, NH);
  sm.haze.renderOrder = 5; sm.haze.frustumCulled = false; sm.haze.count = 0; sm.haze.visible = false;
  sm.hazeGroup = new THREE.Group();
  sm.hazeGroup.add(sm.haze);
  sm.haze.material.uniforms.uTime = sm.uTime;
  scene.add(sm.hazeGroup);
  sm.hazeOn = false;
  sm.hazeStats = null;
}

/** 薄雾重铺：源没动就整层跳过；否则按静层布局写实例矩阵与逐片属性。 */
export function refreshHaze(sm) {
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  const keys = sm.sources.map((s) => `${s.x.toFixed(2)},${s.y.toFixed(2)},${s.z.toFixed(2)}`).join(';');
  // 源没动就整层跳过：否则每帧抽一次 random() 会让 8 片雾每帧换位置（闪）。
  if (keys === sm.hazeKey && sm.haze.count) return sm.hazeStats;
  const { cards, seeds, ks } = layoutHazeCards(sm.sources, () => sm.random());
  const n = cards.length;
  for (let i = 0; i < n; i++) {
    const c = cards[i];
    m.compose(v.set(c.x, c.y, c.z), q, sc.set(c.sx, c.sy, 1));
    sm.haze.setMatrixAt(i, m);
  }
  sm.haze.count = n;
  sm.haze.instanceMatrix.needsUpdate = true;
  for (let i = 0; i < n; i++) { sm.hazeSeedAttr.setX(i, seeds[i]); sm.hazeKAttr.setX(i, ks[i]); }
  sm.hazeSeedAttr.needsUpdate = sm.hazeKAttr.needsUpdate = true;
  sm.hazeKey = keys;
  sm.hazeStats = { quads: n, on: sm.hazeOn, sxMin: +HAZE_STYLE.sxMin.toFixed(2), sxMax: +(HAZE_STYLE.sxMin + HAZE_STYLE.sxSpan).toFixed(2),
    syMin: HAZE_STYLE.syMin, syMax: +(HAZE_STYLE.syMin + HAZE_STYLE.sySpan).toFixed(2), thicknessRatio: HAZE_STYLE.thicknessRatio };
  return sm.hazeStats;
}

/** 爆燃团（第 90 轮起，837027901853810688）：点火当刻一次性吐 count 张卡铺在源点周围。
 *  为什么必须单独做：柱身卡片大量重叠，尺寸拉到 1.35× 时 alpha 覆盖面积只涨 1.40×（几何饱和），
 *  而原片 frame-0078 → 0084 是 5066 → 11777 px（2.30×）。多出来的是**新的一团烟**，不是老柱变粗。
 *  这批卡带 burst:1：不参与「向当前倍率靠拢」的缓动（否则 0.12s 内就被拉回 1.49）。
 *  第 91 轮：改成按高度分层（`burstPlan()`，柱脚 / 柱身中段 / 顶部翻卷三组），
 *  每组的 dy 是世界单位、直接加到源点 y 上 —— 原片多出来的不是柱脚一团球，是整根柱在高度上膨开。 */
export function burstPuff(sm, s) {
  const cfg = sm.fireBurst ?? FIRE_COUPLING.burst;
  const plan = burstPlan(cfg);
  const st = sm.style ?? LOBE_STYLE[sm.lobeStyle] ?? LOBE_STYLE.fine;
  const before = sm.p.length;
  const perLayer = [];
  for (const L of plan.layers) {
    const n0 = sm.p.length;
    for (let k = 0; k < L.count; k++) {
      if (sm.p.length >= N) break;
      const a = (k / Math.max(1, L.count)) * Math.PI * 2 + sm.random() * 0.6;
      const r = L.radius * (0.55 + sm.random() * 0.55);
      const baseLife = st.lifeMin + sm.random() * st.lifeSpan;
      sm.p.push({
        crown: 0, serial: sm.serial++, burst: 1, burstLayer: L.name,
        x: s.x + Math.cos(a) * r, y: s.y + L.dy * (0.72 + sm.random() * 0.56), z: s.z + Math.sin(a) * r,
        age: cfg.age ?? 0.05, life: baseLife * L.lifeMul, l0: baseLife,
        v0: st.vyMin, seed: sm.random(), dir: sm.random() < 0.5 ? -1 : 1,
        vy: st.vyMin * L.riseMul, fm: L.sizeMul,
      });
    }
    perLayer.push({ name: L.name, cards: sm.p.length - n0, dy: L.dy, sizeMul: L.sizeMul });
  }
  sm.burstStats = { cards: sm.p.length - before, layers: perLayer, planTotal: plan.total,
    yMin: plan.yMin, yMax: plan.yMax, at: +sm.clock.toFixed(3), source: [s.x, s.y, s.z] };
  return sm.burstStats;
}
/** 当前火光/体积倍率（不推进时间，纯读）。 */
export function fireAt(sm, i) {
  const s = sm.sources[i];
  if (!s || s.fireT == null) return { on: sm.fireOn, t: null, light: 0, sizeMul: 1, area: 1 };
  const c = igniteCurve(s.fireT);
  return { on: sm.fireOn, t: +s.fireT.toFixed(3), light: +(c.light * (s.fireStrength ?? 1)).toFixed(4),
    sizeMul: +c.sizeMul.toFixed(4), area: +c.area.toFixed(4) };
}
/** 爆燃分层读数（第 162 轮，837027901853810688）：把「三组高度」变成曲线上的可读量。
 *  片里 0083–0086 的爆燃是**一簇分高度的团**（下层最大最粗、中层沿高度接上、顶层最瘦且先升），
 *  不是一根柱子整体变粗 —— 而 r100–r161 的联合曲线只数整屏像素，分层只能靠 `burstLayers`/`burstY`
 *  在点火那一瞬读一次，时间轴上测不到。
 *  本方法只读已有卡片（`burst:1` 按 `burstLayer` 分组）算各自的世界高度区间、卡片数、组间净空，
 *  **不改任何渲染状态**；曲线测试每帧调它即可把「三层高度」画到时间轴上。 */
export function tierStats(sm) {
  const by = new Map();
  for (const p of sm.p) {
    if (!p.burst) continue;
    const k = p.burstLayer ?? 'layer';
    let g = by.get(k);
    if (!g) { g = { name: k, cards: 0, yMin: Infinity, yMax: -Infinity, ySum: 0, sizeMul: p.fm ?? 1 }; by.set(k, g); }
    g.cards++; g.yMin = Math.min(g.yMin, p.y); g.yMax = Math.max(g.yMax, p.y); g.ySum += p.y; g.sizeMul = p.fm ?? 1;
  }
  const plan = (sm.burstStats?.layers ?? []).map((l) => l.name);
  const tiers = [...by.values()]
    .map((g) => ({ name: g.name, cards: g.cards, sizeMul: g.sizeMul,
      yMin: +g.yMin.toFixed(4), yMax: +g.yMax.toFixed(4), yMean: +(g.ySum / g.cards).toFixed(4) }))
    .sort((a, b) => a.yMean - b.yMean);
  // 组间净空 >0 = 两组在高度上脱开；<0 = 相邻两组在高度上叠住（原片是叠住但仍有三个亮心）
  const gaps = [];
  for (let i = 1; i < tiers.length; i++) gaps.push(+(tiers[i].yMin - tiers[i - 1].yMax).toFixed(4));
  const ys = tiers.flatMap((t) => [t.yMin, t.yMax]);
  return {
    tiers, gaps, plan,
    floor: ys.length ? +Math.min(...ys).toFixed(4) : 0,
    top: ys.length ? +Math.max(...ys).toFixed(4) : 0,
    span: ys.length ? +(Math.max(...ys) - Math.min(...ys)).toFixed(4) : 0,
  };
}

export function advanceSmoke(sm, dt, wind, camera) {
  if (!Number.isFinite(dt) || dt < 0) throw new RangeError('Invalid smoke timestep');
  // Visual particles skip excess stall time, bounding emission/update work.
  dt = Math.min(dt, 0.1);
  const w = wind ?? new THREE.Vector3(1, 0, 0.3);
  sm.clock += dt;
  const st = sm.style ?? LOBE_STYLE[sm.lobeStyle] ?? LOBE_STYLE.fine;
  // 发射：lobes 打开时每个源若干错相子发射点（相位差 1/N 周期），按口径决定间隔与子点数。
  //  fine：0.15s × 2 子点 → 柱高塞 26 张卡，读作细绒；
  //  big ：0.36s × 1 子点 → 柱高只剩 9–11 张卡，每卡 1 个大瓣、瓣径≈柱宽（原片 frame-0150）。
  const interval = sm.lobes ? st.interval : 0.05;
  const burst = 1;
  const subs = sm.lobes ? st.subs : 1;
  // 第 89 轮：先推进各源的点火计时，**再**发射 —— 新生儿要带着「点火后第几秒」的尺寸出生，
  // 否则第一批卡永远按常态尺寸出现，观感是「火先亮、烟两帧后才变粗」。
  let fireSizeMax = 1;
  if (sm.fireOn) {
    for (const s of sm.sources) {
      if (s.fireT == null) { s.fireSize = 1; continue; }
      s.fireT += dt;
      s.fireSize = igniteCurve(s.fireT).sizeMul;
      if (s.fireSize > fireSizeMax) fireSizeMax = s.fireSize;
    }
  } else for (const s of sm.sources) s.fireSize = 1;
  sm.fireSizeMax = fireSizeMax;
  if (sm.sources.length) {
    for (const s of sm.sources) {
      if (!s.em) {
        s.em = [];
        for (let i = 0; i < subs; i++) {
          const a = (i / subs) * Math.PI * 2;
          s.em.push({ acc: (i / subs) * interval, grp: (i / subs) * 0.32, ox: subs > 1 ? Math.cos(a) * 0.16 : 0, oz: subs > 1 ? Math.sin(a) * 0.16 : 0 });
        }
      }
      for (const em of s.em) {
        em.acc += dt;
        // 顶端断开：分组发射，静默窗在高度上留真空。静默期不吐片，acc 夹到一档避免恢复时连环爆。
        if (sm.lobes && sm.topBreak) {
          em.grp = (em.grp ?? 0) + dt;
          const T = 3.50 + 1.10;
          if (em.grp >= T) em.grp -= T;
          if (em.grp > 3.50) { if (em.acc > interval) em.acc = interval; continue; }
        }
        while (em.acc >= interval) {
          em.acc -= interval;
          for (let k = 0; k < burst; k++) {
            if (sm.p.length >= N) break;
            const jitter = sm.lobes ? st.jitter : 0.05;
            // 顶团标记：静默前那 0.5s 吐的一组（em.grp > 3.00，发射窗 3.50s）→ 它已经升到断口上方，
            // 更圆、边界更清楚、尺寸略大、更暗。复起的那组在柱脚，不算顶团。
            const crown = sm.lobes && sm.topBreak && sm.crownOn !== false && em.grp > 3.00 ? 1 : 0;
            // 第 72 轮：顶团独立寿命 / 独立上升速度（CROWN_STYLE）。柱身仍用口径表里的 lifeMin/lifeSpan。
            const baseLife = sm.lobes ? st.lifeMin + sm.random() * st.lifeSpan : 3.2 + sm.random();
            // 第 77 轮：上升速度进口径表（big 1.2×，为把柱长拉到原片的 span/瓣径 比）。
            const baseVy = sm.lobes ? st.vyMin + sm.random() * st.vySpan : 0.42 + sm.random() * 0.12;
            sm.p.push({ crown, serial: sm.serial++, x: s.x + em.ox + (sm.random() - 0.5) * jitter, y: s.y + (sm.lobes ? (sm.random() - 0.5) * 0.06 : 0), z: s.z + em.oz + (sm.random() - 0.5) * jitter, age: 0, life: crown ? baseLife * CROWN_STYLE.lifeMul : baseLife, l0: baseLife, v0: baseVy, seed: sm.random(), dir: sm.random() < 0.5 ? -1 : 1, vy: crown ? baseVy * CROWN_STYLE.riseMul : baseVy, fm: s.fireSize ?? 1 });
          }
        }
      }
    }
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  let n = 0, crownCount = 0, crownLifeSum = 0, shaftLifeSum = 0, crownVySum = 0, shaftVySum = 0, shaftN = 0, lifeMulSum = 0, vyMulSum = 0;
  sm.p = sm.p.filter((p) => (p.age += dt / p.life) < 1);
  // 第 89 轮：已存在的卡也向当前火势靠拢（easeTau 0.12）——原片是整条柱一起变粗，
  // 不是只有新吐的卡粗、老的还细（那样柱身会出现一段「细腰」）。
  // 第 90 轮：burst 那团不参与缓动（它是爆燃当刻的一次性大团，不该被拉回柱身倍率）。
  if (sm.fireOn && fireSizeMax > 1) for (const p of sm.p) if (!p.burst) p.fm = easeSizeMul(p.fm ?? 1, fireSizeMax, dt);
  for (const p of sm.p) {
    p.y += p.vy * dt * (1 - p.age * 0.6);
    p.x += w.x * dt * 0.3 * p.age * 2; p.z += w.z * dt * 0.3 * p.age * 2;
  }
  // 1015142746372366336: two passes do not remove instance sorting needs.
  if (camera) camera.updateMatrixWorld();
  const ordered = camera ? smokeDepthOrder(sm.p, camera.matrixWorldInverse.elements) : sm.p;
  sm.drawOrder = ordered.map(p => p.serial);
  for (const p of ordered) {
    // solidBase：新生儿就有 0.26–0.37（旧口径 0.10–0.13），相邻片在根部互相压住 → 剪影闭合。
    // 尺寸离散度放宽到 0.78–1.50：个别团明显顶出去，剪影才是「各自鼓出的圆弧瓣」而不是均匀香肠。
    const s = sm.lobes
      ? (sm.solidBase ? st.baseMin + p.age * st.baseAge : 0.11 + p.age * 0.38)
        * (sm.solidBase ? st.spreadMin + p.seed * st.spreadSpan : 0.88 + p.seed * 0.34)
      : 0.24 + p.age * 0.95;
    // 顶团尺寸略大（+24%，CROWN_STYLE.scale）：它和柱身脱开后不能还跟柱身一样宽。放在 CPU 侧 → 实例矩阵即真尺寸，可测。
    // 第 89 轮再乘火光耦合倍率 p.fm（常态 1，点着火 0.18s 后 ≈1.49）。
    const ss = (p.crown ? s * CROWN_STYLE.scale : s) * (p.fm ?? 1);
    m.compose(v.set(p.x, p.y, p.z), q, sc.set(ss, ss, ss));
    sm.back.setMatrixAt(n, m); sm.front.setMatrixAt(n, m);
    // 每卡独立噪声尺度：big 只取 0.12–0.30（一卡一个大瓣），fine 取 0.30–0.75（一卡 1–2 个小瓣）
    sm.aUv.setX(n, sm.lobes ? st.uvMin + p.seed * st.uvSpan : 0.55);
    // 1015149712469524480: scrolling follows trail motion in screen space.
    const vx = w.x * 0.6 * p.age, vy = p.vy * (1 - p.age * 0.6), vz = w.z * 0.6 * p.age;
    const e = camera?.matrixWorldInverse.elements;
    const fx = e ? e[0] * vx + e[4] * vy + e[8] * vz : 0;
    const fy = e ? e[1] * vx + e[5] * vy + e[9] * vz : 1;
    const len = Math.hypot(fx, fy);
    sm.aFlow.setXY(n, len > 1e-6 ? fx / len : 0, len > 1e-6 ? fy / len : 1);
    sm.aAge.setX(n, p.age); sm.aSeed.setX(n, p.seed); sm.aDir.setX(n, p.dir);
    sm.aCrown.setX(n, p.crown || 0);
    if (p.crown) { crownCount++; crownLifeSum += p.life; crownVySum += p.vy; lifeMulSum += p.life / p.l0; vyMulSum += p.vy / p.v0; } else { shaftLifeSum += p.life; shaftVySum += p.vy; shaftN++; }
    n++;
  }
  sm.back.count = sm.front.count = n;
  sm.back.instanceMatrix.needsUpdate = sm.front.instanceMatrix.needsUpdate = true;
  sm.aFlow.needsUpdate = sm.aAge.needsUpdate = sm.aSeed.needsUpdate = sm.aDir.needsUpdate = sm.aUv.needsUpdate = sm.aCrown.needsUpdate = true;
  sm.crownCount = crownCount;
  // 第 72 轮：顶团寿命是「真的比柱身长」还是只是 flag —— 这个统计让测试能直接量（不靠肉眼）。
  sm.crownStats = { cards: n, crown: crownCount, lifeCrown: crownCount ? +(crownLifeSum / crownCount).toFixed(3) : 0,
    lifeShaft: shaftN ? +(shaftLifeSum / shaftN).toFixed(3) : 0,
    lifeRatio: crownCount && shaftN ? +((crownLifeSum / crownCount) / (shaftLifeSum / shaftN)).toFixed(3) : 0,
    vyCrown: crownCount ? +(crownVySum / crownCount).toFixed(4) : 0,
    vyShaft: shaftN ? +(shaftVySum / shaftN).toFixed(4) : 0,
    vyRatio: crownCount && shaftN ? +((crownVySum / crownCount) / (shaftVySum / shaftN)).toFixed(3) : 0,
    // 逐卡倍率（life/l0、vy/v0）：与随机抽样无关，直接量「顶团是不是自己的寿命/速度」
    lifeMulAvg: crownCount ? +(lifeMulSum / crownCount).toFixed(4) : 0,
    vyMulAvg: crownCount ? +(vyMulSum / crownCount).toFixed(4) : 0,
    style: { ...CROWN_STYLE } };
  if (sm.hazeOn) refreshHaze(sm);
  // 第 89 轮：耦合状态做成可断言读数（不靠肉眼量截图）。
  sm.fireStats = sm.fireOn
    ? { on: true, gain: FIRE_COUPLING.smokeGain, cards: n,
        burstCards: sm.p.filter((p) => p.burst).length,
        burstLayers: sm.burstStats?.layers?.length ?? 0,
        meanFm: n ? +((ordered.reduce((a, p) => a + (p.fm ?? 1), 0)) / n).toFixed(4) : 1,
        maxFm: +fireSizeMax.toFixed(4),
        sources: sm.sources.map((_, i) => sm.fireAt(i)) }
    : null;
}
