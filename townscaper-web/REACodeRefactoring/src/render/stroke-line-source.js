/**
 * stroke-line-source.js — REACode engine/outline.js 缺口：「程序化笔触法线图 / 反差图作为描线源」。
 *
 * 1482011744843223042 原文："I'm creating pixel thin lines from contrasts in my procedural normal map."
 *   → 线源不是几何折痕，而是**程序化笔触法线图**里相邻两块笔触的法线反差；线宽恒为一像素。
 * 1481661852887265288 原文："Normals (procedurally painted in big chunky strokes)"
 *   → 法线图本身：周期抖动 Voronoi 大块笔触、每块一个随机倾角（core/paint-normal.js 已迁）。
 * engine/outline.js 原注释：线色取场景环境色压暗 #193a4a 一带，"never reads as comic ink"。
 *
 * 原版 outline.js 只在 GPU 上做（Sobel 法线 + 线性深度），对称邻域取 max → 每条边两侧各一像素（两像素宽）。
 * 这里给出纯函数 CPU 参考实现，可 node 测试：
 *   strokeNormals      G 缓冲（世界位置 + 几何法线）→ 按主轴平面世界投影采样笔触法线图，扰动法线（不动顶点）
 *   shadeLuma          扰动法线 × 方向光 → 亮度图（「反差图」的来源：笔触块之间的明暗反差）
 *   pixelThinLines     三种线源可切换：normal（笔触法线反差）/ contrast（亮度反差）/ depth（相对深度差，剪影）；
 *                      只向 +x / +y 单侧比较并只标近侧像素 → 每条边恰好一像素宽（原文 "pixel thin"）
 *   lineRunStats       量线宽：沿行 / 列连续墨像素的最大游程
 *   worldStrokeLines   共享 World 上的世界空间版本：每个陆地格顶面在笔触法线图纹素格上采样，
 *                      相邻纹素属于不同笔触块且法线夹角超过阈值 → 一段贴顶面的细线；台阶边（深度反差）另记一组。
 * 不 import three；显示层在 capabilities/r57-partial-layers.js（strokelines）。
 */
import { paintNormal, sampleWorldPlanar, perturbNormal } from '../core/paint-normal.js';

export const STROKE_LINE_CFG = Object.freeze({
  ink: '#193a4a',          // outline.js：线色是环境色压暗，不是纯黑
  normalAngleDeg: 9,       // 笔触法线反差阈值（两块笔触倾角 0.35–1 × 26°，相邻块差多在 5°–50°）
  contrast: 0.06,          // 亮度反差阈值（0..1）
  depthRel: 0.03,          // 相对深度差阈值：与 outline.js smoothstep(0.03, 0.13, dz / z) 的下沿一致
  scale: 4,                // 法线图在世界中的平铺尺寸（paintMeshNormals 默认）
});

export const SOURCE_BITS = Object.freeze({ normal: 1, contrast: 2, depth: 4 });

const planeUV = (n, x, y, z) => {
  const ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]);
  // 与 world/outline-painted-normal.js 着色器、paintMeshNormals 同一套主轴平面投影
  return ay >= ax && ay >= az ? [x, z] : ax >= az ? [z, y] : [x, y];
};
const texelOf = (map, u, v, scale) => {
  const s = map.size, px = ((Math.floor((u / scale) * s) % s) + s) % s, pz = ((Math.floor((v / scale) * s) % s) + s) % s;
  return pz * s + px;
};

/**
 * G 缓冲 → 笔触扰动法线。positions/normals: Float32Array(w*h*3)，法线为零向量的像素视为背景（天空）。
 * 返回 { normals: Float32Array, chunk: Int32Array（每像素所在笔触块 id，背景 -1） }。
 */
export function strokeNormals({ positions, normals, w, h }, map, { scale = STROKE_LINE_CFG.scale, strength = 1 } = {}) {
  if (!(w > 0 && h > 0) || positions?.length !== w * h * 3 || normals?.length !== w * h * 3) throw new RangeError('G 缓冲尺寸不符');
  if (!map?.rgb || !map?.chunkId) throw new TypeError('需要 paintNormal() 的笔触法线图');
  if (!(scale > 0) || !(strength >= 0 && strength <= 1)) throw new RangeError('scale / strength');
  const out = new Float32Array(w * h * 3), chunk = new Int32Array(w * h).fill(-1);
  for (let i = 0; i < w * h; i++) {
    const n = [normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]], l = Math.hypot(n[0], n[1], n[2]);
    if (l < 1e-9) continue;
    const [u, v] = planeUV(n, positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
    const p = perturbNormal(n, sampleWorldPlanar(map, u, v, scale));
    const m = [n[0] / l + (p[0] - n[0] / l) * strength, n[1] / l + (p[1] - n[1] / l) * strength, n[2] / l + (p[2] - n[2] / l) * strength], ml = Math.hypot(...m) || 1;
    out[i * 3] = m[0] / ml; out[i * 3 + 1] = m[1] / ml; out[i * 3 + 2] = m[2] / ml;
    chunk[i] = map.chunkId[texelOf(map, u, v, scale)];
  }
  return { normals: out, chunk };
}

/** 扰动法线 × 方向光 → 亮度（0..1，背景 = sky）。这就是"反差图"：同一平面上笔触块因倾角不同而明暗不同。 */
export function shadeLuma(normals, w, h, { sun = [-0.55, 0.62, 0.56], ambient = 0.35, sky = 1 } = {}) {
  if (normals?.length !== w * h * 3) throw new RangeError('法线缓冲尺寸不符');
  const L = Math.hypot(...sun), s = sun.map((v) => v / L), out = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const x = normals[i * 3], y = normals[i * 3 + 1], z = normals[i * 3 + 2];
    out[i] = x || y || z ? ambient + (1 - ambient) * Math.max(0, x * s[0] + y * s[1] + z * s[2]) : sky;
  }
  return out;
}

/**
 * 一像素细线。buf: { normals?, luma?, depth?, w, h }；sources: 'normal' | 'contrast' | 'depth' 的数组或 '+' 连接串。
 * 每个像素只和 +x、+y 邻居比较，越阈值时只标**一个**像素（深度源标更近的那个，剪影线落在物体上不落在天空上），
 * 所以同一条边只会出一像素宽的线 —— 对照原版对称 Sobel（两侧都标）是两像素。
 * 返回 { ink: Uint8Array（SOURCE_BITS 位或）, counts: {normal, contrast, depth, any} }。
 */
export function pixelThinLines({ normals = null, luma = null, depth = null, w, h }, { sources = 'normal', normalAngleDeg = STROKE_LINE_CFG.normalAngleDeg, contrast = STROKE_LINE_CFG.contrast, depthRel = STROKE_LINE_CFG.depthRel } = {}) {
  const src = new Set(Array.isArray(sources) ? sources : String(sources).split('+'));
  for (const s of src) if (!(s in SOURCE_BITS)) throw new RangeError('未知线源：' + s);
  if (src.has('normal') && normals?.length !== w * h * 3) throw new RangeError('normal 线源需要法线缓冲');
  if (src.has('contrast') && luma?.length !== w * h) throw new RangeError('contrast 线源需要亮度图');
  if (src.has('depth') && depth?.length !== w * h) throw new RangeError('depth 线源需要深度缓冲');
  const cosMax = Math.cos((normalAngleDeg * Math.PI) / 180), ink = new Uint8Array(w * h), counts = { normal: 0, contrast: 0, depth: 0, any: 0 };
  const bg = (i) => normals ? !(normals[i * 3] || normals[i * 3 + 1] || normals[i * 3 + 2]) : false;
  const mark = (i, bit, name) => { if (!(ink[i] & bit)) { ink[i] |= bit; counts[name]++; } };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    for (const j of [x + 1 < w ? i + 1 : -1, y + 1 < h ? i + w : -1]) {
      if (j < 0) continue;
      if (src.has('depth')) {
        const a = depth[i], b = depth[j], near = Math.min(a, b);
        if (Math.abs(a - b) / Math.max(near, 1e-3) > depthRel) mark(a <= b ? i : j, SOURCE_BITS.depth, 'depth');
      }
      if (bg(i) || bg(j)) continue;   // 天空没有法线 / 笔触，剪影只归深度源
      if (src.has('normal')) {
        const d = normals[i * 3] * normals[j * 3] + normals[i * 3 + 1] * normals[j * 3 + 1] + normals[i * 3 + 2] * normals[j * 3 + 2];
        if (d < cosMax) mark(i, SOURCE_BITS.normal, 'normal');
      }
      if (src.has('contrast') && Math.abs(luma[i] - luma[j]) > contrast) mark(i, SOURCE_BITS.contrast, 'contrast');
    }
  }
  for (let i = 0; i < ink.length; i++) if (ink[i]) counts.any++;
  return { ink, counts };
}

/** 线宽：横向 / 纵向连续墨像素的最大游程（一像素细线对竖边 = 1）。只统计给定 mask 位。 */
export function lineRunStats(ink, w, h, mask = 0xff) {
  let maxRow = 0, maxCol = 0;
  for (let y = 0; y < h; y++) { let r = 0; for (let x = 0; x < w; x++) { r = ink[y * w + x] & mask ? r + 1 : 0; maxRow = Math.max(maxRow, r); } }
  for (let x = 0; x < w; x++) { let r = 0; for (let y = 0; y < h; y++) { r = ink[y * w + x] & mask ? r + 1 : 0; maxCol = Math.max(maxCol, r); } }
  return { maxRow, maxCol };
}

/** 一条龙：G 缓冲 → 笔触法线 → 亮度反差图 → 一像素细线。gbuf 额外要 depth（线性深度）。 */
export function strokeLineSource(gbuf, { map = paintNormal({ size: 64, chunks: 16, seed: 7 }), sources = 'normal+depth', scale, strength, sun, ...th } = {}) {
  const { normals, chunk } = strokeNormals(gbuf, map, { scale, strength });
  const luma = shadeLuma(normals, gbuf.w, gbuf.h, { sun });
  const lines = pixelThinLines({ normals, luma, depth: gbuf.depth, w: gbuf.w, h: gbuf.h }, { sources, ...th });
  return { ...lines, normals, luma, chunk, map };
}

const inPoly = (pts, x, z) => {
  let s = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) s = !s;
  }
  return s;
};

/**
 * 共享 World 上的世界空间笔触细线（显示层用）。顶面在法线图纹素网格上采样（纹素 = scale/size 世界单位），
 * 相邻纹素：同在本格顶面内、笔触块不同、扰动后法线夹角 > normalAngleDeg → 在两纹素的公共纹素边上出一段线。
 * steps：本格比邻格高的格边（深度反差 = 剪影 / 台沿）。只读 World。
 * 返回 { strokes: [[x0,y0,z0,x1,y1,z1]…], steps: […], cells, version }。
 */
export function worldStrokeLines(world, { map = paintNormal({ size: 64, chunks: 16, seed: 7 }), L = 0.5, scale = STROKE_LINE_CFG.scale, normalAngleDeg = STROKE_LINE_CFG.normalAngleDeg, topOf = (c) => world.top(c), lift = 0.01, maxSegments = 200000 } = {}) {
  const cells = world.cells ?? world.grid.cells, byId = new Map(cells.map((c) => [c.id, c]));
  const t = scale / map.size, cosMax = Math.cos((normalAngleDeg * Math.PI) / 180), strokes = [], steps = [];
  let land = 0;
  const nAt = (x, z) => perturbNormal([0, 1, 0], sampleWorldPlanar(map, x, z, scale));
  const chunkAt = (x, z) => map.chunkId[texelOf(map, x, z, scale)];
  for (const c of cells) {
    const top = topOf(c); if (!(top > 0)) continue;
    land++;
    const y = top * L + lift, xs = c.pts.map((p) => p.x), zs = c.pts.map((p) => p.z);
    const i0 = Math.floor(Math.min(...xs) / t), i1 = Math.floor(Math.max(...xs) / t), k0 = Math.floor(Math.min(...zs) / t), k1 = Math.floor(Math.max(...zs) / t);
    for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) {
      const cx = (i + 0.5) * t, cz = (k + 0.5) * t;
      if (!inPoly(c.pts, cx, cz)) continue;
      const ch = chunkAt(cx, cz);
      for (const [di, dk] of [[1, 0], [0, 1]]) {
        const ox = cx + di * t, oz = cz + dk * t;
        if (!inPoly(c.pts, ox, oz) || chunkAt(ox, oz) === ch) continue;
        const a = nAt(cx, cz), b = nAt(ox, oz);
        if (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] >= cosMax) continue;
        const ex = (i + 1) * t, ez = (k + 1) * t;
        strokes.push(di ? [ex, y, k * t, ex, y, ez] : [i * t, y, ez, ex, y, ez]);
        if (strokes.length >= maxSegments) break;
      }
    }
    for (let e = 0; e < c.n; e++) {
      const o = byId.get(c.edgeNeighbors[e]), ot = o ? topOf(o) : 0;
      if (ot >= top) continue;
      const a = c.pts[e], b = c.pts[(e + 1) % c.n];
      steps.push([a.x, y, a.z, b.x, y, b.z]);
    }
  }
  return { strokes, steps, cells: land, version: world.version };
}
