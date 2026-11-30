/**
 * meshmerge.js — 自己写 merge：把一堆小网格焊成一张，draw call 从 N 降到 1。
 * 重构自 REACode/src/meshmerge.js（实验页 REACode/meshmergelab.html）。
 *
 * 依据：
 *   1401145625572425728（2021-06-05）"Meshes in Townscaper are kept small to rely on Unity's dynamic mesh
 *     batching. This approach was not performant enough on the Switch though, so I wrote a **mesh merger** to do
 *     my own batching... **tripling the rendering speed**."
 *   1430224300003545091（2021-08-24）mesh exporter 是同一个合并器反过来用（本仓 src/tools/objexport.js）。
 *
 * 帧实测（512×512，f006）：线框帧里每个模块各自一套三角线（盒 6 面 + 屋顶坡面，白线 ~1px），
 *   底下的着色画面在合并前后完全一样 → 验收 = 零像素差 + draw call 降低。三角化 = 每面从面中心扇形。
 *
 * 规则（原模块"为什么这样写"）：
 *   ① 焊点键 = 位置 / 法线 / UV 三者量化后的元组；只焊位置会把屋脊硬边焊成圆角。
 *   ② 量化（默认 1e4 ≈ 0.1mm）而不是精确比较，浮点 1e-7 的差也能焊上。
 *   ③ 输出三角形顺序 = 输入顺序，A/B 才是纯像素比较。
 *   ④ 量的不只是 draw call，还有每帧 CPU 时间（src/tools/merge-bench-c06.js 量 view 里的整城）。
 *
 * 本文件纯数据（不 import three）；需要 BufferGeometry 的函数把 THREE 作为参数传入（与原模块同签名）。
 * worldModules() 是重构版新增的接线：把共享 World 的建筑体素按"一格一层一个模块"拆成小网格，
 * 用于在真实场景上复现"未合并基线"与合并结果（能力 build.mesh-merge）。
 */

export const MEASURED = {
  src: '1401145625572425728',
  claimedSpeedup: 3.0,     // 原文 "tripling the rendering speed"
  wireColor: '#ffffff',
  wireWidthPx: 1,
  fanTriangulated: true,
};

const Q = (v, q) => Math.round(v * q);

/**
 * 合并若干 { position, normal, uv, index } 成一份（原模块 mergeGeometries，行为逐行一致）。
 * opts.weld 默认 true；false 只拼接（复现"没合并"的顶点数）。opts.quant 默认 1e4。
 */
export function mergeGeometries(list, opts = {}) {
  const weld = opts.weld !== false;
  const quant = opts.quant ?? 1e4;
  const pos = [], nrm = [], uvs = [], idx = [];
  const map = new Map();
  let vIn = 0, tris = 0, welded = 0;
  for (const g of list) {
    const p = g.position, n = g.normal, u = g.uv, ind = g.index;
    const count = p.length / 3;
    vIn += count;
    const local = new Array(count);
    for (let i = 0; i < count; i++) {
      const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
      const nx = n ? n[i * 3] : 0, ny = n ? n[i * 3 + 1] : 0, nz = n ? n[i * 3 + 2] : 1;
      const tu = u ? u[i * 2] : 0, tv = u ? u[i * 2 + 1] : 0;
      if (!weld) {
        local[i] = pos.length / 3;
        pos.push(x, y, z); nrm.push(nx, ny, nz); uvs.push(tu, tv);
        continue;
      }
      // ① 三件套一起进键：同位置不同法线 / UV 的点必须分开
      const key = `${Q(x, quant)},${Q(y, quant)},${Q(z, quant)}|${Q(nx, quant)},${Q(ny, quant)},${Q(nz, quant)}|${Q(tu, quant)},${Q(tv, quant)}`;
      let out = map.get(key);
      if (out === undefined) {
        out = pos.length / 3;
        map.set(key, out);
        pos.push(x, y, z); nrm.push(nx, ny, nz); uvs.push(tu, tv);
      } else welded++;
      local[i] = out;
    }
    // ③ 三角形顺序照抄输入
    if (ind) { for (let i = 0; i < ind.length; i++) idx.push(local[ind[i]]); tris += ind.length / 3; }
    else { for (let i = 0; i < count; i++) idx.push(local[i]); tris += count / 3; }
  }
  return {
    position: new Float32Array(pos),
    normal: new Float32Array(nrm),
    uv: new Float32Array(uvs),
    index: new Uint32Array(idx),
    stats: {
      modules: list.length, drawsBefore: list.length, drawsAfter: 1,
      vertsIn: vIn, vertsOut: pos.length / 3, welded,
      weldRatio: vIn ? +(welded / vIn).toFixed(3) : 0, tris,
    },
  };
}

/** 合并结果逐三角展开成"非索引"坐标：用来断言合并前后画的是同一组三角形（零像素差的几何前提）。 */
export function expandTriangles(g) {
  const out = [];
  const tri = (i) => [g.position[i * 3], g.position[i * 3 + 1], g.position[i * 3 + 2]];
  if (g.index) for (let i = 0; i < g.index.length; i++) out.push(...tri(g.index[i]));
  else for (let i = 0; i < g.position.length / 3; i++) out.push(...tri(i));
  return out;
}

/**
 * 纯数据版"一个模块"：盒身（6 面，每面中心扇形 4 三角）+ 双坡屋顶两片（片子里屋子的构成）。
 * 原模块用 THREE.BoxGeometry 拼；这里给 Node / 能力层用的同构几何。
 */
export function moduleArrays({ w = 1, h = 0.9, d = 1, roof = 0.45, at = [0, 0, 0] } = {}) {
  const P = [], N = [], U = [], I = [];
  const hw = w / 2, hd = d / 2;
  const face = (corners, n) => {
    // 面中心扇形（MEASURED.fanTriangulated）
    const base = P.length / 3;
    const c = [0, 1, 2].map((k) => corners.reduce((s, p) => s + p[k], 0) / corners.length);
    P.push(...c); N.push(...n); U.push(0.5, 0.5);
    corners.forEach((p, i) => { P.push(...p); N.push(...n); U.push([0, 1, 1, 0][i], [0, 0, 1, 1][i]); });
    for (let i = 0; i < corners.length; i++) I.push(base, base + 1 + i, base + 1 + ((i + 1) % corners.length));
  };
  face([[-hw, 0, hd], [hw, 0, hd], [hw, h, hd], [-hw, h, hd]], [0, 0, 1]);
  face([[hw, 0, -hd], [-hw, 0, -hd], [-hw, h, -hd], [hw, h, -hd]], [0, 0, -1]);
  face([[hw, 0, hd], [hw, 0, -hd], [hw, h, -hd], [hw, h, hd]], [1, 0, 0]);
  face([[-hw, 0, -hd], [-hw, 0, hd], [-hw, h, hd], [-hw, h, -hd]], [-1, 0, 0]);
  face([[-hw, h, hd], [hw, h, hd], [hw, h, -hd], [-hw, h, -hd]], [0, 1, 0]);
  face([[-hw, 0, -hd], [hw, 0, -hd], [hw, 0, hd], [-hw, 0, hd]], [0, -1, 0]);
  // 双坡屋顶：两片斜四边形（每片两个三角），法线与原模块一致 (0, .7, ±.7)
  const rw = w * 0.58, rd = d * 0.55, y0 = h, y1 = h + roof;
  for (const s of [-1, 1]) {
    const base = P.length / 3;
    P.push(-rw, y0, s * rd, rw, y0, s * rd, rw, y1, 0, -rw, y1, 0);
    for (let i = 0; i < 4; i++) N.push(0, 0.7, s * 0.7);
    U.push(0, 0, 1, 0, 1, 1, 0, 1);
    I.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  for (let i = 0; i < P.length; i += 3) { P[i] += at[0]; P[i + 1] += at[1]; P[i + 2] += at[2]; }
  return { position: new Float32Array(P), normal: new Float32Array(N), uv: new Float32Array(U), index: new Uint32Array(I) };
}

/** 原模块 moduleGeometry：THREE.BoxGeometry 盒身 + 两片坡面，合成一个模块的 BufferGeometry。 */
export function moduleGeometry(THREE, { w = 1, h = 0.9, d = 1, roof = 0.45 } = {}) {
  const geos = [];
  const box = new THREE.BoxGeometry(w, h, d);
  box.translate(0, h / 2, 0);
  geos.push(box);
  const rw = w * 0.58, rd = d * 0.55;
  for (const s of [-1, 1]) {
    const g = new THREE.BufferGeometry();
    const y0 = h, y1 = h + roof;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-rw, y0, s * rd, rw, y0, s * rd, rw, y1, 0, -rw, y0, s * rd, rw, y1, 0, -rw, y1, 0]), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(Array.from({ length: 6 }, () => [0, 0.7, s * 0.7]).flat()), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]), 2));
    geos.push(g);
  }
  const m = mergeGeometries(geos.map(fromBufferGeometry));
  geos.forEach((g) => g.dispose && g.dispose());
  return toBufferGeometry(THREE, m);
}

/** THREE.BufferGeometry → { position, normal, uv, index }（合并器的输入格式）。 */
export function fromBufferGeometry(g) {
  return {
    position: g.attributes.position.array,
    normal: g.attributes.normal ? g.attributes.normal.array : null,
    uv: g.attributes.uv ? g.attributes.uv.array : null,
    index: g.index ? g.index.array : null,
  };
}

/** 把合并结果包成 THREE.BufferGeometry（原模块 toBufferGeometry）。 */
export function toBufferGeometry(THREE, merged) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(merged.position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(merged.normal, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(merged.uv, 2));
  g.setIndex(new THREE.BufferAttribute(merged.index, 1));
  return g;
}

/** 一张网格里的 (x,z) 布局：cols×rows 个模块，留点空地（原模块 townLayout）。 */
export function townLayout(cols = 30, rows = 30, spacing = 1.06) {
  const out = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if ((c * 7 + r * 13) % 11 === 0) continue;
      out.push([(c - cols / 2) * spacing, 0, (r - rows / 2) * spacing]);
    }
  }
  return out;
}

/**
 * 共享 World → 一格一层一个小网格（未合并基线）。每个建筑体素 = 不规则棱柱：
 *   外露侧墙（邻格同层不是实心）每面中心扇形；顶面 / 底面按格心扇形（同原片"面中心扇形分三角"）。
 * UV 用世界坐标（u = 沿边长度，v = 高度），上下相邻模块共边处 UV 一致 → 合并时才焊得上。
 * 返回 [{ position, normal, uv, index, cell, lv }]。
 */
export function worldModules(world, { L = 0.5, builtOnly = true } = {}) {
  const out = [];
  const cells = world.grid.cells;
  const solid = (id, lv) => id >= 0 && lv >= 1 && ((world.solid[id] >> (lv - 1)) & 1) === 1;
  const rock = (id, lv) => ((world.rock[id] >> (lv - 1)) & 1) === 1;
  for (const c of cells) {
    const m = world.solid[c.id];
    if (!m) continue;
    const t = 32 - Math.clz32(m);
    for (let lv = 1; lv <= t; lv++) {
      if (!solid(c.id, lv) || (builtOnly && rock(c.id, lv))) continue;
      const P = [], N = [], U = [], I = [];
      const y0 = (lv - 1) * L, y1 = lv * L, n = c.pts.length;
      const fan = (ring, nrm, uvOf) => {
        const base = P.length / 3;
        const ctr = [0, 1, 2].map((k) => ring.reduce((s, p) => s + p[k], 0) / ring.length);
        // 绕向按法线自动定：(ctr, r0, r1) 的叉积与法线同向，正面朝外
        const u = [0, 1, 2].map((k) => ring[0][k] - ctr[k]), v = [0, 1, 2].map((k) => ring[1][k] - ctr[k]);
        const cn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        if (cn[0] * nrm[0] + cn[1] * nrm[1] + cn[2] * nrm[2] < 0) ring = ring.slice().reverse();
        P.push(...ctr); N.push(...nrm); U.push(...uvOf(ctr));
        ring.forEach((p) => { P.push(...p); N.push(...nrm); U.push(...uvOf(p)); });
        for (let i = 0; i < ring.length; i++) I.push(base, base + 1 + i, base + 1 + ((i + 1) % ring.length));
      };
      for (let i = 0; i < n; i++) {
        const a = c.pts[i], b = c.pts[(i + 1) % n];
        if (solid(c.edgeNeighbors[i], lv)) continue;
        const ex = b.x - a.x, ez = b.z - a.z, el = Math.hypot(ex, ez) || 1;
        const nrm = [ez / el, 0, -ex / el];
        const sgn = (c.cx - a.x) * nrm[0] + (c.cz - a.z) * nrm[2] > 0 ? -1 : 1;
        const nn = [nrm[0] * sgn, 0, nrm[2] * sgn];
        fan([[a.x, y0, a.z], [b.x, y0, b.z], [b.x, y1, b.z], [a.x, y1, a.z]], nn, (p) => [(p[0] - a.x) * ex / el + (p[2] - a.z) * ez / el, p[1]]);
      }
      const top = c.pts.map((p) => [p.x, y1, p.z]);
      if (!solid(c.id, lv + 1)) fan(top, [0, 1, 0], (p) => [p[0], p[2]]);
      if (lv === 1 || !solid(c.id, lv - 1)) fan(c.pts.map((p) => [p.x, y0, p.z]), [0, -1, 0], (p) => [p[0], p[2]]);
      if (!I.length) continue;
      out.push({ position: new Float32Array(P), normal: new Float32Array(N), uv: new Float32Array(U), index: new Uint32Array(I), cell: c.id, lv });
    }
  }
  return out;
}

/** 每个模块各自一套三角线（线框帧）：返回线段端点数组 [x0,y0,z0,x1,y1,z1,...]，三角边去重。 */
export function wireSegments(g) {
  const seen = new Set(), out = [];
  const tri = g.index || Uint32Array.from({ length: g.position.length / 3 }, (_, i) => i);
  for (let t = 0; t < tri.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const a = tri[t + e], b = tri[t + ((e + 1) % 3)];
      const k = a < b ? a + ',' + b : b + ',' + a;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(g.position[a * 3], g.position[a * 3 + 1], g.position[a * 3 + 2], g.position[b * 3], g.position[b * 3 + 1], g.position[b * 3 + 2]);
    }
  }
  return out;
}
