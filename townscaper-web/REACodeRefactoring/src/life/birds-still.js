// birds-still.js —「先静后动」静层：海鸥（REACode src/birds.js 移植）里与时间无关的部分。
//   停着 / 飞着两套低多边形几何（带顶点色与展向距离 aSpan）、五份材质（停 / 轮廓 / 飞 / 停倒影 / 飞倒影，着色器补丁）、
//   屋脊栖位（findRoofPerches）、没有烘焙网格时的最小屋顶几何（ridgeGeometryFromWorld）、
//   城镇 → 栖位 + 飞行大圈中心 / 半径（buildPerchLayout）。交给动层（birds-motion.js）的数据全部冻结；本文件不读时间。

import * as THREE from 'three';
import { attachRenderMode } from '../core/render-mode.js';
import { pointInQuad } from '../core/spatial.js';

/* ---------------------------------------------------------------- 几何 */

function pushTri(arr, cols, a, b, c, col) {
  arr.push(...a, ...b, ...c);
  for (let i = 0; i < 3; i++) cols.push(...col);
}

/** 停着的海鸥：+z 朝前。由几个低多边形椭球拼成，带顶点色。 */
function sittingGeometry() {
  const pos = [], col = [];
  const WHITE = [0.97, 0.96, 0.93], GREY = [0.74, 0.76, 0.79], DARK = [0.36, 0.38, 0.42], BEAK = [0.93, 0.72, 0.32];
  const blob = (cx, cy, cz, rx, ry, rz, color, colorTop = color, seg = 10, rows = 7) => {
    for (let i = 0; i < rows; i++) {
      const t0 = (i / rows) * Math.PI, t1 = ((i + 1) / rows) * Math.PI;
      for (let j = 0; j < seg; j++) {
        const p0 = (j / seg) * Math.PI * 2, p1 = ((j + 1) / seg) * Math.PI * 2;
        const P = (t, p) => [cx + Math.sin(t) * Math.cos(p) * rx, cy + Math.cos(t) * ry, cz + Math.sin(t) * Math.sin(p) * rz];
        const c = i < rows / 2 ? colorTop : color;
        pushTri(pos, col, P(t0, p0), P(t1, p1), P(t1, p0), c);   // 外法线朝外（轮廓外壳要靠它）
        pushTri(pos, col, P(t0, p0), P(t0, p1), P(t1, p1), c);
      }
    }
  };
  // 身体：前低后高的水滴
  blob(0, 0.045, 0.0, 0.040, 0.036, 0.062, WHITE);
  // 头
  blob(0, 0.090, 0.046, 0.024, 0.023, 0.026, WHITE);
  // 收起的翅膀：贴在两侧、偏后、浅灰，翅尖深灰
  blob(0.027, 0.058, -0.014, 0.015, 0.021, 0.054, GREY, GREY);
  blob(-0.027, 0.058, -0.014, 0.015, 0.021, 0.054, GREY, GREY);
  blob(0, 0.060, -0.072, 0.016, 0.010, 0.030, DARK, DARK, 5, 3);
  // 喙
  pushTri(pos, col, [-0.006, 0.090, 0.066], [0.006, 0.090, 0.066], [0, 0.086, 0.090], BEAK);
  pushTri(pos, col, [-0.006, 0.090, 0.066], [0, 0.082, 0.068], [0.006, 0.090, 0.066], BEAK);
  // 小黑眼睛（两个小三角）
  pushTri(pos, col, [0.021, 0.096, 0.056], [0.022, 0.092, 0.060], [0.022, 0.099, 0.061], [0.1, 0.1, 0.1]);
  pushTri(pos, col, [-0.021, 0.096, 0.056], [-0.022, 0.099, 0.061], [-0.022, 0.092, 0.060], [0.1, 0.1, 0.1]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * 飞着的海鸥：俯视是一个"M"形 —— 身体细长，翅膀在肘部略向后折，翅尖深灰。
 * aSpan：顶点离身体轴的距离（0 = 身体），着色器按它把翅膀绕身体轴转起来。
 */
function flyingGeometry() {
  const pos = [], col = [], span = [];
  const WHITE = [0.98, 0.97, 0.95], TIP = [0.46, 0.48, 0.52];
  const tri = (a, b, c, color) => {
    pushTri(pos, col, a, b, c, color);
    span.push(Math.abs(a[0]), Math.abs(b[0]), Math.abs(c[0]));
  };
  // 身体（菱形截面的细长体）
  const nose = [0, 0.004, 0.085], tail = [0, 0.006, -0.075], l = [-0.016, 0, 0], r = [0.016, 0, 0], top = [0, 0.016, 0.005], bot = [0, -0.012, 0.005];
  for (const [a, b] of [[l, top], [top, r], [r, bot], [bot, l]]) { tri(nose, a, b, WHITE); tri(tail, b, a, WHITE); }
  // 尾扇
  tri([0, 0.006, -0.06], [-0.026, 0.006, -0.105], [0.026, 0.006, -0.105], WHITE);
  // 两只翅膀：肩 → 肘（前缘向前）→ 腕（向后折）→ 翅尖
  for (const s of [1, -1]) {
    const sh0 = [0.012 * s, 0.004, 0.030], sh1 = [0.012 * s, 0.004, -0.018];
    const el0 = [0.085 * s, 0.006, 0.026], el1 = [0.085 * s, 0.006, -0.026];
    const wr0 = [0.150 * s, 0.004, 0.000], wr1 = [0.150 * s, 0.004, -0.034];
    const tip = [0.215 * s, 0.002, -0.058];
    // 镜像的一侧要反转绕序，否则左翅的上表面会被当成"下侧"压暗
    const T = s > 0 ? tri : (a, b, c, k) => tri(a, c, b, k);
    T(sh0, el0, el1, WHITE); T(sh0, el1, sh1, WHITE);
    T(el0, wr0, wr1, WHITE); T(el0, wr1, el1, WHITE);
    T(wr0, tip, wr1, TIP);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aSpan', new THREE.Float32BufferAttribute(span, 1));
  g.computeVertexNormals();
  return g;
}

/* ------------------------------------------------------------- 材质 */

/** 翅膀转动 + 下侧压暗。aWing：每只鸟的翅膀角度（弧度，正 = 上扬）。 */
function wingMaterial(base, { reflect = false, water = null } = {}) {
  const m = reflect
    ? new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, depthWrite: false })
    : new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (shader) => {
    if (water) shader.uniforms.uWater = water;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSpan;\nattribute float aWing;\nvarying float vDepth;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float ang = aWing * smoothstep(0.0, 0.03, aSpan);
        float sx = sign(transformed.x);
        // 翅膀绕身体轴（z）转：外侧越远抬得越高；翅尖再多弯一点
        float bend = ang * (1.0 + 0.6 * smoothstep(0.12, 0.21, aSpan));
        transformed.y += sin(bend) * aSpan;
        transformed.x = sx * (aSpan * cos(bend)) + (aSpan < 0.0001 ? transformed.x : 0.0);`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvDepth = -(modelMatrix * instanceMatrix * vec4(transformed, 1.0)).y;');
    patchFragment(shader, reflect);
  };
  return attachRenderMode(m);
}

function patchFragment(shader, reflect) {
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vDepth;' + (reflect ? '\nuniform vec3 uWater;' : ''));
  if (reflect) {
    // 倒影：鸟色和水色的中点，随深度淡出（与城镇倒影 1215644531221311488 同一思路）
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
      `#include <opaque_fragment>
       vec3 mid = mix(uWater, gl_FragColor.rgb * 1.15 + 0.04, 0.5);
       gl_FragColor = vec4(mid, 0.75 * exp(-max(vDepth, 0.0) * 0.6));`);
  } else {
    // 下侧（背面）压暗：上白下灰
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb *= 0.78;');
  }
}

function sittingMaterial({ reflect = false, water = null } = {}) {
  const m = reflect
    ? new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })
    : new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (shader) => {
    if (water) shader.uniforms.uWater = water;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vDepth;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvDepth = -(modelMatrix * instanceMatrix * vec4(transformed, 1.0)).y;');
    if (reflect) patchFragment(shader, true);
    else shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vDepth;');
  };
  return attachRenderMode(m);
}

/** 停着的鸟的轮廓：反向外壳，沿法线外扩固定世界宽度。 */
function outlineMaterial() {
  const m = new THREE.MeshBasicMaterial({ color: '#3a3833', side: THREE.BackSide });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal) * 0.0038;');
  };
  return m;
}

/* -------------------------------------------------------------- 工具 */

export function rng32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/**
 * 屋脊栖位：每个屋顶格里最高的那些网格顶点（屋脊 / 山墙尖），相邻的连成线段，沿线段均匀取点。
 * @param geometry 烘好的城镇几何（position 属性，非索引）
 * @param cellAt (x, z) → cell | null
 * @param minY   只看高于这个高度的顶点（第 2 层以上，排除码头）
 */
export function findRoofPerches(geometry, { cellAt, isRoofCell, minY = 0.6, spacing = 0.13 }) {
  const P = geometry.getAttribute('position');
  if (!P) return [];
  const best = new Map();      // cell.id → { y, pts: Map(key → [x,y,z]) }
  for (let i = 0; i < P.count; i++) {
    const y = P.getY(i);
    if (y < minY) continue;
    const x = P.getX(i), z = P.getZ(i);
    const c = cellAt(x, z);
    if (!c || !isRoofCell(c)) continue;
    let b = best.get(c.id);
    if (!b || y > b.y + 0.004) { b = { y, cell: c, pts: new Map() }; best.set(c.id, b); }
    if (y >= b.y - 0.004) b.pts.set(`${Math.round(x * 500)},${Math.round(z * 500)}`, [x, y, z]);
  }
  const out = [];
  for (const b of best.values()) {
    const pts = [...b.pts.values()];
    if (pts.length === 1) { out.push({ x: pts[0][0], y: pts[0][1], z: pts[0][2], dir: 0, cell: b.cell, peak: true }); continue; }
    // 屋脊线：取相距最远的两个顶点作为线段两端（屋脊顶点共线）
    let A = pts[0], B = pts[1], dmax = -1;
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
      const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][2] - pts[j][2]);
      if (d > dmax) { dmax = d; A = pts[i]; B = pts[j]; }
    }
    const n = Math.max(1, Math.floor(dmax / spacing));
    const dir = Math.atan2(B[0] - A[0], B[2] - A[2]);
    for (let k = 0; k <= n; k++) {
      const t = n === 0 ? 0.5 : (k + 0.5) / (n + 1);
      out.push({ x: A[0] + (B[0] - A[0]) * t, y: A[1] + (B[1] - A[1]) * t, z: A[2] + (B[2] - A[2]) * t, dir, cell: b.cell, peak: false });
    }
  }
  return out;
}

/* ------------------------------------------------------------- 静层构建 */

/**
 * 几何 + 材质套件（冻结）。材质创建顺序与原版构造函数相同：停 → 轮廓 → 飞 → 停倒影 → 飞倒影。
 * flyGeo 本身不带 aWing：每只鸟的翅膀角度是动层的实例属性，挂在动层自己的包装几何上，静层几何不被改动。
 */
export function buildBirdKit({ water } = {}) {
  const sitGeo = sittingGeometry();
  const flyGeo = flyingGeometry();
  const mats = Object.freeze({
    sit: sittingMaterial(),
    sitOutline: outlineMaterial(),
    fly: wingMaterial(),
    sitRef: sittingMaterial({ reflect: true, water }),
    flyRef: wingMaterial(null, { reflect: true, water }),
  });
  return Object.freeze({ sitGeo, flyGeo, mats });
}

/** 城镇网格 → 屋脊栖位（逐个冻结）+ 飞行大圈的中心与半径。只停在房顶上，不停在岩石台地上。 */
export function buildPerchLayout({ town, grid, index, levelHeight }, geometry) {
  const cellAt = (x, z) => {
    for (const c of index.at(x, z)) if (pointInQuad(c.pts, x, z)) return c;
    return null;
  };
  const perches = findRoofPerches(geometry, { cellAt, isRoofCell: (c) => town.top(c) >= 2 && town.topIsBuilt(c), minY: levelHeight * 1.5 });
  for (const p of perches) Object.freeze(p);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const c of grid.cells) {
    if (!town.top(c)) continue;
    minX = Math.min(minX, c.cx); maxX = Math.max(maxX, c.cx); minZ = Math.min(minZ, c.cz); maxZ = Math.max(maxZ, c.cz);
  }
  if (!Number.isFinite(minX)) { minX = maxX = minZ = maxZ = 0; }
  const center = Object.freeze(new THREE.Vector3((minX + maxX) / 2, 0, (minZ + maxZ) / 2));
  return Object.freeze({ perches: Object.freeze(perches), center, radius: Math.max(3, Math.max(maxX - minX, maxZ - minZ) * 0.55) });
}

/**
 * 第 58 批 c2 补：没有烘好的城镇网格时（能力管线 / 实验页 / node 测试），按 World 的屋顶格造一份
 * 最小屋顶几何喂给 findRoofPerches：四边形格 = 两坡顶（屋脊从 0-1 边中点到 2-3 边中点，各向格心收 15%），
 * 其他格 = 尖顶（格心一点）。只读 World.top / topIsBuilt，不改 World。
 */
export function ridgeGeometryFromWorld(world, { levelHeight = 0.5, rise = 0.6 } = {}) {
  const pos = [];
  const tri = (a, b, c) => pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  for (const c of world.grid.cells) {
    const t = world.top(c);
    if (t < 2 || (world.topIsBuilt && !world.topIsBuilt(c))) continue;
    const y0 = t * levelHeight, y1 = y0 + rise * levelHeight;
    const P = c.pts.map((p) => [p.x, y0, p.z]);
    const cx = c.cx ?? P.reduce((s, p) => s + p[0], 0) / P.length, cz = c.cz ?? P.reduce((s, p) => s + p[2], 0) / P.length;
    if (P.length === 4) {
      const mid = (a, b) => [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2];
      const r = (m) => [m[0] + (cx - m[0]) * 0.15, y1, m[1] + (cz - m[1]) * 0.15];
      const r0 = r(mid(P[0], P[1])), r1 = r(mid(P[2], P[3]));
      tri(P[0], P[1], r0); tri(P[1], P[2], r1); tri(P[1], r1, r0); tri(P[2], P[3], r1); tri(P[3], P[0], r0); tri(P[3], r0, r1);
    } else {
      const apex = [cx, y1, cz];
      for (let i = 0; i < P.length; i++) tri(P[i], P[(i + 1) % P.length], apex);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}
