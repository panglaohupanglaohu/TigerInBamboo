/**
 * shore-motion.js — 岸线的**动层**：K 条重叠浪带（各走各的钟）+ 所有带时间的材质。
 *
 * 只读静层（shore-still.js）冻结的岸环 `still.loops`：黄点 / 蓝点 / 法线 / 弧长 / 种子，
 * 在其上烘焙每顶点的入射 / 回弹方向与相位；顶点着色器按 uTime 自己走循环，CPU 不做任何模拟。
 * 裙带材质也在这里：几何是静的，但片内白带的分段缝隙随时间沿岸扫（skirtBreakGLSL），uTime = 0 时即静层原貌。
 */

import * as THREE from 'three';
import { bakeWaveMotion, waveCycleGLSL, waveCrest } from '../core/wave-cycle.js';
import { hash01 } from './shore-still.js';

/**
 * 在静层岸环上铺 K 条浪带。@returns {THREE.BufferGeometry}（aShore/aSea/aIn/aOut/aPhase/aPeriod/aCrest/aWidth/aRow）
 */
export function buildShoreMotion(still, { waves = 2 } = {}) {
  if (!Number.isInteger(waves) || waves < 0 || waves > 32) throw new RangeError('shore options');
  const wShore = [], wSea = [], wPhase = [], wRow = [], wIdx = [];
  const wIn = [], wOut = [], wPeriod = [], wCrest = [], wWidth = [];
  let wv = 0;
  for (const { N, pts, shore, sea, arc, perimeter, seed } of still.loops) {
    // ---- K overlapping wave ribbons, each with its own clock
    for (let k = 0; k < waves; k++) {
      const wb = wv;
      const ks = seed * 10 + k * 1.7;
      for (let i = 0; i < N; i++) {
        const s = arc[i] / Math.max(perimeter,1e-9) * Math.PI * 2;
        const crest = waveCrest(s, ks);
        const motion = bakeWaveMotion(shore[i],sea[i],pts[i]);
        // smooth along the shore so crests arrive at an angle, never in lockstep
        const phase = k / waves + 0.14 * Math.sin(s * 2 + ks) + 0.05 * Math.sin(s * 5 + ks * 2.1);
        for (let row = 0; row < 2; row++) {
          wShore.push(shore[i].x, shore[i].z);
          wSea.push(sea[i].x, sea[i].z);
          wIn.push(...motion.incoming);
          wOut.push(...motion.outgoing);
          wCrest.push(crest.coverage);
          wWidth.push(crest.width);
          wPeriod.push(0.90 + 0.22 * hash01(N * 109 + k * 7919));
          wPhase.push(phase);
          wRow.push(row);
          wv++;
        }
      }
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N;
        const a = wb + i * 2, b = wb + j * 2;
        wIdx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }

  const wavesGeo = new THREE.BufferGeometry();
  // `position` is only used for culling bounds; the shader rebuilds the point
  const wPos = new Float32Array(wv * 3);
  for (let i = 0; i < wv; i++) { wPos[i * 3] = wShore[i * 2]; wPos[i * 3 + 1] = 0.01; wPos[i * 3 + 2] = wShore[i * 2 + 1]; }
  wavesGeo.setAttribute('position', new THREE.BufferAttribute(wPos, 3));
  wavesGeo.setAttribute('aShore', new THREE.Float32BufferAttribute(wShore, 2));
  wavesGeo.setAttribute('aSea', new THREE.Float32BufferAttribute(wSea, 2));
  wavesGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(wPhase, 1));
  wavesGeo.setAttribute('aIn', new THREE.Float32BufferAttribute(wIn, 2));
  wavesGeo.setAttribute('aOut', new THREE.Float32BufferAttribute(wOut, 2));
  wavesGeo.setAttribute('aCrest', new THREE.Float32BufferAttribute(wCrest, 1));
  wavesGeo.setAttribute('aWidth', new THREE.Float32BufferAttribute(wWidth, 1));
  wavesGeo.setAttribute('aPeriod', new THREE.Float32BufferAttribute(wPeriod, 1));
  wavesGeo.setAttribute('aRow', new THREE.Float32BufferAttribute(wRow, 1));
  wavesGeo.setIndex(wIdx);
  wavesGeo.computeBoundingSphere();
  if (wavesGeo.boundingSphere) wavesGeo.boundingSphere.radius += 2;

  return wavesGeo;
}

/**
 * @param waterTint 水色。contact 档（默认，REACode 第 51 轮）里负 alpha 段画的是由它压暗（×0.45）得到的接触暗带，
 *   换代配色时不串色；contact=false 退回旧淡青 halo。shade 可显式指定暗带色。
 */
export function makeSkirtMaterial(waterTint, { contact = true, shade = null } = {}) {
  const uTint = contact ? (shade ? shade.clone() : waterTint.clone().multiplyScalar(0.45)) : waterTint;
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    // 裙带是贴在水面上的一层薄条：环向绕序让法线朝下，FrontSide 从上往下看几乎全被剔除
    // （同机位实测可读像素只有双面的 6%）→ 必须双面，否则「静态白边 + 淡晕」只画出零星几段。
    side: THREE.DoubleSide,
    uniforms: {
      uFoam: { value: new THREE.Color('#f7fbfa') },
      uTint: { value: uTint },
      uTime: { value: 0 },
      uSkirtBreak: { value: 1 },     // 1 = 岸段分段（片内形制）；0 = 沿全岸常亮的旧档
      uSkirtDrift: { value: 0.35 },  // 缝隙沿岸扫过的角速度（弧度/秒）
      uSkirtGap: { value: 0.14 },    // 缝隙里残留的湿痕强度（不是全黑）
    },
    vertexShader: /* glsl */ `
      attribute float aA;
      attribute float aArc;
      uniform float uTime;
      uniform float uSkirtBreak;
      uniform float uSkirtDrift;
      uniform float uSkirtGap;
      varying float vA;
      varying float vCover;
      ${skirtBreakGLSL}
      void main() {
        float cover = skirtCoverage(aArc - uTime * uSkirtDrift);
        vCover = mix(1.0, mix(uSkirtGap, 1.0, cover), clamp(uSkirtBreak, 0.0, 1.0));
        vA = aA;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uFoam;
      uniform vec3 uTint;
      varying float vA;
      varying float vCover;
      void main() {
        // positive: foam rim; negative: the pale halo ("the skirt stretches further")
        if (vA >= 0.0) gl_FragColor = vec4(uFoam, vA * vA * vCover);
        else gl_FragColor = vec4(uTint, -vA * vCover);
        #include <colorspace_fragment>
      }`,
  });
}

/**
 * 岸段分段覆盖率：u 是沿闭合岸线的弧长相位（0..2π），整数谐波保证绕一圈接缝连续。
 * `amp` 随时间呼吸 → 白段变宽（聚）/ 变窄、缝隙张开（散），即片内 0010–0140 的展开与聚拢。
 * 与 skirtBreakGLSL 逐式同源；JS 版供测试做 CPU 孪生。
 */
export function skirtCoverage(u, time = 0, { breathe = 0.16, base = 0.34 } = {}) {
  const amp = base + breathe * Math.sin(0.55 * time);
  const raw = 0.54 + amp * Math.sin(3 * u + 1.1 - 0.35 * time) + 0.14 * Math.sin(7 * u + 2.3 - 0.62 * time);
  const t = Math.min(1, Math.max(0, (raw - 0.24) / 0.40));
  return t * t * (3 - 2 * t);
}

export const skirtBreakGLSL = /* glsl */ `
float skirtCoverage(float u) {
  float amp = 0.34 + 0.16 * sin(0.55 * uTime);
  float raw = 0.54 + amp * sin(3.0 * u + 1.1 - 0.35 * uTime)
                  + 0.14 * sin(7.0 * u + 2.3 - 0.62 * uTime);
  return smoothstep(0.24, 0.64, raw);
}`;

/**
 * 裙带分段的量具：把笔直的「亮段 / 缝」按 aArc 回放成 run。
 * 每条闭合岸线一圈从 u=0 起算（aArc 会回跳），按 `thr` 切亮/缝，报段数、缝隙占比与最长缝。
 */
export function skirtStats(geometry, time = 0, thr = 0.5, drift = 0.35, brk = 1) {
  const arc = geometry?.getAttribute?.('aArc');
  const aA = geometry?.getAttribute?.('aA');
  if (!arc || !aA) return { loops: 0, runs: 0, gaps: 0, gapShare: 0, longestGapDeg: 0, coveredShare: 0 };
  const step = arc.count / aA.count === 1 ? 1 : 4;   // 每个岸点 4 个顶点（rim in/out + halo in/out）
  const loops = [];
  let cur = null, prev = -1;
  for (let i = 0; i < arc.count; i += step) {
    const u = arc.getX(i);
    if (u < prev - 1e-6) { cur = []; loops.push(cur); }
    else if (!cur) { cur = []; loops.push(cur); }
    cur.push(u); prev = u;
  }
  let runs = 0, gaps = 0, covered = 0, total = 0, longest = 0;
  for (const loop of loops) {
    // 亮段 = 覆盖串；绕一圈因此要看「首尾是否都亮」（否则跨接缝的那一段会被切成两段）
    let inGap = false, gapStart = 0, gapSpan = 0, anyGap = false, firstCovered = false;
    for (let i = 0; i < loop.length; i++) {
      // 与顶点着色器同口径：相位先减去 uTime·uSkirtDrift（缝隙沿岸扫过），再按 uSkirtBreak 混回常亮
      const c = 1 - brk * (1 - skirtCoverage(loop[i] - time * drift, time));
      total++;
      if (c >= thr) covered++;
      const g = c < thr;
      if (i === 0) firstCovered = !g;
      if (g && !inGap) { inGap = true; anyGap = true; gaps++; gapStart = loop[i]; gapSpan = 0; }
      if (g) gapSpan = loop[i] - gapStart;
      if (!g && inGap) { inGap = false; runs++; }
      if (g) longest = Math.max(longest, gapSpan);
    }
    if (!anyGap) runs++;            // 整圈常亮 = 1 段
    else if (firstCovered && inGap) runs++;   // 首端亮、末端缝：跨接缝那段单独算一段
  }
  return {
    loops: loops.length, runs, gaps,
    gapShare: total ? +(1 - covered / total).toFixed(4) : 0,
    coveredShare: total ? +(covered / total).toFixed(4) : 0,
    longestGapDeg: +(longest * 180 / Math.PI).toFixed(1),
  };
}

/**
 * Looping vertex shader. t walks 0..1 on the vertex's own clock:
 *   0 .. tIn   the wave runs in from the blue line to the yellow line,
 *              accelerating and narrowing as it shoals;
 *   tIn .. 1   it bounces back a little and dissolves.
 * Because the wave is invisible at both ends of the loop, the wrap is seamless.
 */
export function makeWaveMaterial({ period = 4.6 } = {}) {
  if (!Number.isFinite(period) || period <= 0) throw new RangeError('wave period');
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uPeriod: { value: period },
      uCrestBreakup: { value: 1 },
      uFoam: { value: new THREE.Color('#fbfeff') },
    },
    vertexShader: /* glsl */ `
      attribute vec2 aShore;
      attribute vec2 aSea;
      attribute float aPhase;
      attribute float aRow;
      attribute vec2 aIn;
      attribute vec2 aOut;
      attribute float aPeriod;
      attribute float aCrest;
      attribute float aWidth;
      uniform float uCrestBreakup;
      uniform float uTime;
      uniform float uPeriod;
      varying float vA;
      ${waveCycleGLSL}
      void main() {
        float t = fract(uTime / (uPeriod * aPeriod) + aPhase);
        vec3 cycle = shoreCycle(t);
        float f = cycle.x + cycle.y;
        float a = cycle.z;
        vec2 center = aShore + aIn * cycle.x + aOut * cycle.y;
        float len = max(length(aIn), 1e-4);
        float w = mix(0.07, 0.24, f) * mix(1.0, aWidth, uCrestBreakup) / len;
        vec2 p = center + aIn * (aRow * w);
        vA = a * (1.0 - aRow) * 0.62 * mix(1.0, aCrest, uCrestBreakup);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, 0.012 + 0.004 * (1.0 - f), p.y, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uFoam;
      varying float vA;
      void main() {
        if (vA < 0.004) discard;
        gl_FragColor = vec4(uFoam, vA);
        #include <colorspace_fragment>
      }`,
  });
}
