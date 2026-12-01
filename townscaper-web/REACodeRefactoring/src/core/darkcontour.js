/**
 * darkcontour.js — 2023 版式的深色轮廓线：1px 暗边 + 背光折缝，靠蒙版 + 深度做
 * （第 57 批 lines 组，迁自 REACode src/darkcontour.js；纯函数，只依赖画布接口，不依赖 three）。
 *
 * 来源 1707497006640365880（2023-09-28）原文只有 "And here's a couple more being generated"，没有讲实现；
 * 全部结论来自 640×640 逐像素量测：
 *   · 岛上没有"橙红轮廓光"——那是屋顶瓦色 (255,155,118) 与晒到的沙坡；
 *   · 贴着轮廓走的是一条深褐色暗线 (132,117,84)，1px 核心 + 1px AA，比沙地 (198,188,152) 暗 0.68×；
 *   · f002 是纯黑剪影（全幅 52.67% 为 #000）→ 管线里有一张 footprint mask，暗线从它的边界提出；
 *   · 暗线同时出现在 ①外轮廓 ②台地顶面与崖面的折缝，且折缝只在背光侧明显（f014 左上崖顶几乎看不见）。
 *
 * 做法（原模块四条，照搬）：
 *   ① 从 mask（id/深度图）提边界，不从几何提——轮廓要贴"看得见的边"，包括被房子挡出的缺口；
 *   ② 线宽写死 1px（屏幕定宽，不随 scale）；
 *   ③ 折缝单独一遍：相邻面法线夹角 > 18° 且背光（dot(n,L) ≤ 0）才画；
 *   ④ 必须逐像素深度测试，不能只靠画家算法。
 *
 * 共享 World 接入（R 新增）：worldFaces(world) 把共享体素世界的顶面与外露崖壁按本模块的面格式导出
 * （坐标 [x, z, 高]，高 = 层 × L，Z 朝上——与原模块同一坐标系，法线与光向量可直接复用），
 * 于是 creaseSegments / boundarySegments 可以直接作用在管线场景上；三维显示层见
 * capabilities/r57-lines-layers.js 的 darkcontour 工厂（屏幕定宽 1px 线 + 深度测试，对应 ②④）。
 */

export const MEASURED = {
  ref: 640,             // 主量测片画幅
  width: 1,             // 核心线宽（屏幕 px）
  aa: 1,                // 抗锯齿边
  color: [132, 117, 84],// 暗线色（量到两档之一）
  color2: [133, 123, 116],
  darkGain: 0.68,       // 相对沙地的亮度比（(132+117+84)/(198+188+152) ≈ 0.62~0.68）
  maskCoverage: 52.67,  // f002 剪影占全幅百分比
  creaseAngle: 18,      // 折缝判定：相邻面法线夹角阈值（度）
  litSkip: 0.0,         // 折缝只在背光侧：dot(n, L) > 此值则跳过
};

/** 默认光向（Z 朝上）：原模块 creaseSegments 的缺省值。 */
export const LIGHT = [-0.4, -0.55, 0.73];

/** 确定性 LCG，所有随机都走它（Math.random 没法复测）。 */
export function lcg(seed) {
  let s = (seed >>> 0) || 1;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

/** 等距相机：与 tideflat / rimline 同一套（地面圆 R → 半轴 1.2247R / 0.7071R）。 */
export function makeCam({ cx, cy, w = 24, h = 13.86, zh = 20 }) {
  return {
    cx, cy, w, h, zh,
    p(x, y, z) { return [cx + (x - y) * w, cy + (x + y) * h * 0.5 - z * zh]; },
    depth(x, y, z) { return x + y + z * 1.35; }, // 画家序用的近似视深
  };
}

/**
 * 把一组面（{pts:[[x,y,z]...], center, color}）画进 canvas（ctx 可为 null：只出缓冲，node 测试用），
 * 同时产出 ①深度图 ②id 图。暗线/折缝都从这两张图里读，不从几何重算。
 */
export function rasterize(ctx, faces, cam, W, H) {
  const idbuf = new Int32Array(W * H).fill(-1);
  const zbuf = new Float32Array(W * H).fill(1e9);
  const order = faces.map((f, i) => ({ f, i, d: cam.depth(...f.center) }))
    .sort((a, b) => b.d - a.d);           // 远 → 近

  for (const { f, i } of order) {
    const sp = f.pts.map((p) => cam.p(...p));
    if (ctx) {
      ctx.beginPath();
      ctx.moveTo(sp[0][0], sp[0][1]);
      for (let k = 1; k < sp.length; k++) ctx.lineTo(sp[k][0], sp[k][1]);
      ctx.closePath();
      ctx.fillStyle = f.color;
      ctx.fill();
    }
    // 栅格化进 id/z（多边形扫描线，逐行求交，省一个 WebGL 上下文）
    let minY = 1e9, maxY = -1e9;
    for (const p of sp) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
    const d = f.depth ?? cam.depth(...f.center);
    for (let y = Math.max(0, Math.floor(minY)); y <= Math.min(H - 1, Math.ceil(maxY)); y++) {
      const xs = [];
      for (let k = 0; k < sp.length; k++) {
        const a = sp[k], b = sp[(k + 1) % sp.length];
        if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) xs.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      }
      xs.sort((a, b) => a - b);
      for (let n = 0; n + 1 < xs.length; n += 2) {
        for (let x = Math.max(0, Math.ceil(xs[n])); x <= Math.min(W - 1, Math.floor(xs[n + 1])); x++) {
          const idx = y * W + x;
          if (d < zbuf[idx]) { zbuf[idx] = d; idbuf[idx] = i; }
        }
      }
    }
  }
  return { idbuf, zbuf };
}

/** 剪影覆盖率（%）——对照 f002 的 52.67%。 */
export function maskCoverage(idbuf) {
  let n = 0;
  for (let i = 0; i < idbuf.length; i++) if (idbuf[i] >= 0) n++;
  return (100 * n) / (idbuf.length || 1);
}

/**
 * 从 id 图取轮廓像素：有 id 且四邻有任一无 id。
 * 只取不重复的像素（每个边界像素只画一个 1px 方块），否则同一条边被两侧各画一次会变成 2px。
 */
export function contourPixels(idbuf, W, H) {
  const out = [];
  const solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && idbuf[y * W + x] >= 0;
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      if (!solid(x, y)) continue;
      if (!solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1)) out.push([x, y]);
    }
  }
  return out;
}

/** 把轮廓像素按 1px 定宽画上去；color 用实测色，alpha 由 AA 折半模拟。 */
export function paintContour(ctx, pixels, { color = MEASURED.color, alpha = 0.92 } = {}) {
  ctx.save();
  ctx.fillStyle = `rgba(${color[0]},${color[1]},${color[2]},${alpha})`;
  for (const [x, y] of pixels) ctx.fillRect(x, y, 1, 1);
  ctx.restore();
  return pixels.length;
}

/** 面法线（取前三个点；面都是凸多边形）。 */
export function normalOf(pts) {
  const [a, b, c] = pts;
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const l = Math.hypot(...n) || 1;
  return n.map((q) => q / l);
}

function edgeMap(faces) {
  const key = (p) => p.map((v) => v.toFixed(3)).join(',');
  const map = new Map();
  for (const f of faces) {
    const n = f.n || normalOf(f.pts);
    for (let k = 0; k < f.pts.length; k++) {
      const a = f.pts[k], b = f.pts[(k + 1) % f.pts.length];
      const kk = [key(a), key(b)].sort().join('|');
      if (!map.has(kk)) map.set(kk, []);
      map.get(kk).push({ a, b, n, f });
    }
  }
  return map;
}

/**
 * 折缝：共边的两个面夹角 > creaseAngle 时输出该边。
 * 只在背光侧画（dot(n, L) <= litSkip），对应 f014 里朝光侧折缝几乎看不见。
 */
export function creaseSegments(faces, { creaseAngle = MEASURED.creaseAngle, light = LIGHT, litSkip = MEASURED.litSkip } = {}) {
  const cosT = Math.cos((creaseAngle * Math.PI) / 180);
  const segs = [];
  for (const [, list] of edgeMap(faces)) {
    if (list.length !== 2) continue;
    const [p, q] = list;
    const dot = p.n[0] * q.n[0] + p.n[1] * q.n[1] + p.n[2] * q.n[2];
    if (dot > cosT) continue;                                  // 太顺，不是折缝
    const lit = p.n[0] * light[0] + p.n[1] * light[1] + p.n[2] * light[2];
    if (lit > litSkip) continue;                               // 朝光侧的缝不画
    segs.push({ a: p.a, b: p.b });
  }
  return segs;
}

/**
 * 几何上的 mask 边界：只属于一个面的边（三维显示层里对应剪影外缘，屏幕上再由深度测试切碎）。
 * 原模块是在 id 图上取（contourPixels）；三维场景里没有现成 id 图，用"开放边"近似同一条边界。
 */
export function boundarySegments(faces) {
  const segs = [];
  for (const [, list] of edgeMap(faces)) if (list.length === 1) segs.push({ a: list[0].a, b: list[0].b });
  return segs;
}

/**
 * 一座"三层台地"的小岛，专供反测：层数少、折缝数得清。
 * 高度 = 椭圆半径分档 + 只在分档边界上抖动（片子里不规则海岸线）；再平滑两遍去掉单格锯齿
 * （第一版逐格抖动，台地中间被打出一堆洞，渲出来是"迷宫板"）。
 */
export function makeIsland({ n = 13, seed = 7 } = {}) {
  const rnd = lcg(seed);
  const h = [];
  for (let y = 0; y < n; y++) {
    h.push([]);
    for (let x = 0; x < n; x++) {
      const dx = (x - n / 2 + 0.5) / (n / 2), dy = (y - n / 2 + 0.5) / (n / 2);
      const d = Math.hypot(dx, dy * 1.12);
      const dd = d + (rnd() - 0.5) * 0.16;
      h[y][x] = dd < 0.46 ? 3 : dd < 0.74 ? 2 : dd < 0.96 ? 1 : 0;
    }
  }
  for (let pass = 0; pass < 2; pass++) {
    const cp = h.map((r) => r.slice());
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]]
          .map(([dx, dy]) => (x + dx < 0 || y + dy < 0 || x + dx >= n || y + dy >= n) ? 0 : cp[y + dy][x + dx]);
        const tally = {};
        for (const v of nb) tally[v] = (tally[v] || 0) + 1;
        const [best, cnt] = Object.entries(tally).sort((a, b) => b[1] - a[1])[0];
        if (cnt >= 3 && Number(best) !== cp[y][x]) h[y][x] = Number(best);
      }
    }
  }
  return { n, h };
}

export function shade(hex, k) {
  const v = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((v >> 16) & 255) * k));
  const g = Math.min(255, Math.round(((v >> 8) & 255) * k));
  const b = Math.min(255, Math.round((v & 255) * k));
  return `rgb(${r},${g},${b})`;
}

/** 把高度场拆成朝上的顶面；侧壁只在高度差处生成（片子里"柱状崖面"）。 */
export function islandFaces(isl, palette = {}, step = 0.7) {
  const { n, h } = isl;
  const top = palette.top || ['#c9c08a', '#cdc68f', '#c2bd86'];
  const cliff = palette.cliff || ['#8d7f63', '#98876a'];
  const faces = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const v = h[y][x];
      if (!v) continue;
      const z = v * step;
      faces.push({
        pts: [[x, y, z], [x + 1, y, z], [x + 1, y + 1, z], [x, y + 1, z]],
        center: [x + 0.5, y + 0.5, z],
        // 层级提亮：每层台地顶面亮度不同（越高越亮），全靠这一档差 + 轮廓线台阶才读得出来
        color: shade(top[(x * 3 + y * 5) % top.length], 0.88 + v * 0.045),
      });
      const nb = [[1, 0, [[x + 1, y, z], [x + 1, y + 1, z]]], [-1, 0, [[x, y + 1, z], [x, y, z]]],
        [0, 1, [[x + 1, y + 1, z], [x, y + 1, z]]], [0, -1, [[x, y, z], [x + 1, y, z]]]];
      for (const [dx, dy, edge] of nb) {
        const nx = x + dx, ny = y + dy;
        const nv = (nx < 0 || ny < 0 || nx >= n || ny >= n) ? 0 : h[ny][nx];
        if (nv >= v) continue;
        const z0 = nv * step;
        faces.push({
          pts: [...edge.map((p) => [p[0], p[1], z]), ...edge.map((p) => [p[0], p[1], z0]).reverse()],
          center: [(edge[0][0] + edge[1][0]) / 2 + dx * 0.01, (edge[0][1] + edge[1][1]) / 2 + dy * 0.01, (z + z0) / 2],
          color: shade(cliff[(x + y) % cliff.length], 0.84),
        });
      }
    }
  }
  return faces;
}

/** 房子：白墙 + 珊瑚红屋顶（片中 (255,155,118)，即被误认成"轮廓光"的那个色）。 */
export function houseFaces(x, y, z, s = 0.62, roof = '#ff9b76') {
  const w = s / 2, wallH = s * 0.9, f = [];
  const quad = (pts, color) => f.push({ pts, center: pts.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4, a[2] + p[2] / 4], [0, 0, 0]), color });
  const p = (dx, dy, dz) => [x + dx, y + dy, z + dz];
  quad([p(-w, w, 0), p(w, w, 0), p(w, w, wallH), p(-w, w, wallH)], '#dfe6e0');
  quad([p(w, -w, 0), p(w, w, 0), p(w, w, wallH), p(w, -w, wallH)], '#e8ede6');
  quad([p(-w, -w, 0), p(w, -w, 0), p(w, -w, wallH), p(-w, -w, wallH)], '#d6ded7');
  quad([p(-w - 0.06, w + 0.06, wallH), p(w + 0.06, w + 0.06, wallH), p(w + 0.06, 0, wallH + s * 0.5), p(-w - 0.06, 0, wallH + s * 0.5)], roof);
  quad([p(-w - 0.06, -w - 0.06, wallH), p(w + 0.06, -w - 0.06, wallH), p(w + 0.06, 0, wallH + s * 0.5), p(-w - 0.06, 0, wallH + s * 0.5)], roof);
  return f;
}

const pixelData = (src, W, H) => (src.data ? src.data : src.getImageData(0, 0, W, H).data);

/**
 * 反测线宽：厚度 = min(行游程, 列游程)，只统计 <9px 的暗段。
 * 坑①：按"颜色接近暗线"认线会把整片崖壁（#8d7f63 只差 15）认成线 → 给 ref（不画线的同一帧）逐像素做差。
 * 坑②：只取行游程会把水平段长度当线宽 → 取行/列较小值，与朝向无关。
 * src 可以是 CanvasRenderingContext2D，也可以是 {data} 形式的 ImageData。
 */
export function measureContourWidth(src, W, H, ref, color = MEASURED.color, tol = 26) {
  const d = pixelData(src, W, H);
  const isInk = ref
    ? (i, j) => { const k = (j * W + i) * 4; return Math.abs(d[k] - ref[k]) + Math.abs(d[k + 1] - ref[k + 1]) + Math.abs(d[k + 2] - ref[k + 2]) > 18; }
    : (i, j) => { const k = (j * W + i) * 4; return Math.abs(d[k] - color[0]) < tol && Math.abs(d[k + 1] - color[1]) < tol && Math.abs(d[k + 2] - color[2]) < tol; };
  const rowLen = new Int32Array(W * H), colLen = new Int32Array(W * H);
  for (let j = 0; j < H; j++) {
    let i = 0;
    while (i < W) {
      if (!isInk(i, j)) { i++; continue; }
      let k = i; while (k < W && isInk(k, j)) k++;
      for (let q = i; q < k; q++) rowLen[j * W + q] = k - i;
      i = k;
    }
  }
  for (let i = 0; i < W; i++) {
    let j = 0;
    while (j < H) {
      if (!isInk(i, j)) { j++; continue; }
      let k = j; while (k < H && isInk(i, k)) k++;
      for (let q = j; q < k; q++) colLen[q * W + i] = k - j;
      j = k;
    }
  }
  const runs = [];
  for (let idx = 0; idx < W * H; idx++) {
    if (!rowLen[idx]) continue;
    const t = Math.min(rowLen[idx], colLen[idx] || 999);
    if (t < 9) runs.push(t);
  }
  runs.sort((a, b) => a - b);
  if (!runs.length) return { n: 0 };
  return { n: runs.length, p50: runs[runs.length >> 1], p90: runs[Math.floor(runs.length * 0.9)], max: runs[runs.length - 1] };
}

/* ── 共享 World 接入 ─────────────────────────────────────────────────── */

const area2 = (pts) => { let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a.x * b.z - b.x * a.z; } return s; };

/**
 * 共享 World → 本模块的面列表（坐标 [x, z, 高]，Z 朝上）。
 * 顶面：每个陆地格顶层一块（法线朝上）；崖壁：邻格更低（或界外/水）的边各一块（法线朝外），
 * 底边落到邻格顶高——与原模块 islandFaces 的"只在高度差处生成侧壁"一致。
 * @returns {Array<{pts:number[][], center:number[], n:number[], cell:number, kind:'top'|'wall', color:string}>}
 */
export function worldFaces(world, { L = 0.5, topOf = null, closed = false } = {}) {
  const cells = world.grid ? world.grid.cells : world.cells;
  const T = topOf || ((c) => (world.top ? world.top(c) : 0));
  const faces = [];
  for (const c of cells) {
    const t = T(c);
    if (t <= 0) continue;
    const y = t * L;
    const pts = area2(c.pts) < 0 ? [...c.pts].reverse() : c.pts;
    const rev = pts !== c.pts;
    const top = { pts: pts.map((p) => [p.x, p.z, y]), center: [c.cx, c.cz, y], cell: c.id, kind: 'top', color: shade('#c9c08a', 0.88 + Math.min(t, 8) * 0.03) };
    top.n = normalOf(top.pts);
    faces.push(top);
    const n = c.pts.length;
    for (let i = 0; i < n; i++) {
      const nid = c.edgeNeighbors[i];
      const nt = nid >= 0 ? T(cells[nid]) : 0;
      if (nt >= t) continue;
      // 逆时针环上的边 a→b，外侧在右手：墙按 [b上, a上, a下, b下] 排，法线朝外
      let a = c.pts[i], b = c.pts[(i + 1) % n];
      if (rev) [a, b] = [b, a];
      // closed：墙按层切片（竖边与相邻墙片逐层对上）、界外 / 水边一直落到 0
      const slices = closed ? Array.from({ length: t - nt }, (_, j) => [(nt + j + 1) * L, (nt + j) * L]) : [[y, nt * L]];
      for (const [ya, y0] of slices) {
        const wall = { pts: [[b.x, b.z, ya], [a.x, a.z, ya], [a.x, a.z, y0], [b.x, b.z, y0]], center: [(a.x + b.x) / 2, (a.z + b.z) / 2, (ya + y0) / 2], cell: c.id, kind: 'wall', color: shade('#8d7f63', 0.84) };
        wall.n = normalOf(wall.pts);
        faces.push(wall);
      }
    }
    if (closed) {
      // 底面封口（法线朝下）：整块地形成封闭体，剪影才是真正的「正面 / 背面交界」
      const bot = { pts: [...pts].reverse().map((p) => [p.x, p.z, 0]), center: [c.cx, c.cz, 0], cell: c.id, kind: 'bottom', color: '#000000' };
      bot.n = normalOf(bot.pts);
      faces.push(bot);
    }
  }
  return faces;
}

/** 共边表：每条无向边 + 共用它的面（预先算好，换相机时只重做朝向判断）。 */
export function edgePairs(faces) {
  return [...edgeMap(faces).values()].map((list) => ({ a: list[0].a, b: list[0].b, fs: list.map((e) => e.f) }));
}

/**
 * 真剪影边：共边面里有朝相机的、也有背相机的（两面时就是"恰好一侧朝相机"）。
 * 相机用 eye（透视，面坐标 [x, z, 高]）或 dir（正交视线方向，从相机指向场景）。
 * 只属于一个面的开放边不算剪影（封闭网格没有开放边）。
 * @param {Array|Object[]} facesOrPairs 面列表或 edgePairs 的结果
 */
export function silhouetteSegments(facesOrPairs, { eye = null, dir = null } = {}) {
  const pairs = facesOrPairs.length && facesOrPairs[0].fs ? facesOrPairs : edgePairs(facesOrPairs);
  const front = new Map();
  const faces = (f) => {
    let v = front.get(f);
    if (v === undefined) {
      const n = f.n || (f.n = normalOf(f.pts));
      const d = eye ? (eye[0] - f.center[0]) * n[0] + (eye[1] - f.center[1]) * n[1] + (eye[2] - f.center[2]) * n[2]
        : -(dir[0] * n[0] + dir[1] * n[1] + dir[2] * n[2]);
      front.set(f, (v = d > 0));
    }
    return v;
  };
  const segs = [];
  for (const e of pairs) {
    if (e.fs.length < 2) continue;
    let nf = 0;
    for (const f of e.fs) if (faces(f)) nf++;
    if (nf > 0 && nf < e.fs.length) segs.push({ a: e.a, b: e.b });
  }
  return segs;
}

/**
 * World 上的暗线全集：背光折缝 + 外轮廓，供三维显示层与能力 match 使用。
 * 默认（向后兼容）外轮廓 = 开放边近似；传 eye 或 dir 时用封闭网格的真剪影（第 58 批，1707497006640365880
 * 原模块在 id 图上提 mask 边，三维里等价于正 / 背面交界）。返回的 pairs 可在换相机时传给 silhouetteSegments 复用。
 */
export function worldDarkLines(world, opts = {}) {
  const sil = !!(opts.eye || opts.dir);
  const faces = worldFaces(world, { ...opts, closed: sil || opts.closed });
  const creases = creaseSegments(faces.filter((f) => f.kind !== 'bottom'), opts);   // 底面不参与折缝（沿海岸线会多出一圈）
  if (!sil) return { faces, creases, outline: boundarySegments(faces) };
  const pairs = edgePairs(faces);
  return { faces, creases, outline: silhouetteSegments(pairs, opts), pairs };
}
