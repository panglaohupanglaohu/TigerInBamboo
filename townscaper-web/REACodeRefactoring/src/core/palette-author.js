/**
 * paletteauthor.js — "给每个特征定义一整个颜色可能空间"：四角色标 + 三角面带抖动的色带
 * 重构自 REACode/src/paletteauthor.js（实验页 REACode/paletteauthorlab.html）。
 * 本仓 src/core/color-volume.js / palette-graph.js / okhsl.js 处理"体积怎么取色 / 调色板怎么连"；
 * 这里是同帖的作者工具本体：四角色标 + 三角面抖动色带 + 截断读数。重构差异：光栅化拆成纯像素 rasterizeData（Node 可测），
 * 另补 sampleVolume / stripStats（把片中残差统计量回去）与 World 接线 worldVolumeColors。
 *
 * ── 原文 ─────────────────────────────────────────────────────────────────
 *   1712088611934371876（2023-10-11）：
 *     "Another take on a palette authoring tool"
 *   同一天前后两条（1710031224838771027 / 1714613599035863191）把意图说全了：
 *     "The idea is to properly define the whole color possibility space for each feature"
 *     "a mix where some areas are more man made and others more natural"
 *   所以这不是取色器，是**给一个特征（草/石/屋顶）定义一个体积**：角点是允许的极值色，
 *   里面每一点都是这个特征可以取到的颜色。工具的作用是让你看见这个体积长什么样。
 *
 * ── 帧实测（640×640，f014 / f020）────────────────────────────────────────
 *   色带 bbox：**88 × 328**（f014）/ 88 × 348（f020）→ 宽度定死 88，长度由滑杆改。
 *   底色 rgb(56,56,56)。四角小方块（角标 = 体积的四个极值色）实测：
 *      左上 (93,142,100)   右上 (228,165,83)
 *      左下 (58,131,162)   右下 (171,94,113)
 *   竖切（中列，t = 0.1 … 0.9）：
 *      (166,153,95) (155,144,104) (146,133,102) (146,133,103) (159,134,113)
 *      (135,121,115) (134,121,115) (134,118,125) (130,116,133)
 *
 *   ★ 关键：把四角当双线性模型的四个角，对带内 6400 个采样点做残差 ──
 *      均值 (−7.3, −12.0, −9.2)   标准差 **(34.4, 27.9, 22.5)**
 *     均值小、标准差大 = **底面确实是双线性，但每个顶点各带一份噪声**。
 *     如果它只是一张平滑渐变，标准差应该在个位数；34 的抖动量级说明带子内部是
 *     "三角面 + 每顶点抖动色"，面内仿射、面与面之间有折 —— 片子上一块块三角形就是这么来的。
 *
 *   ★ 抖动幅度可以反推：Gouraud 面内一个像素的颜色是三个顶点按重心坐标的加权和，
 *     独立同分布抖动时 Var(像素) = Var(顶点)/3，所以
 *       σ_顶点 ≈ σ_像素 × √3 = (59.6, 48.3, 39.0)
 *     本模块的 jitter 用的就是这三个数（不是拍的）。
 *
 * ── 左栏读数（另一个可反推的细节）────────────────────────────────────────
 *   四个滑杆的读数：0.61176 / 0.59607 / 0.52549 / 0，以及 0.49019 / 0.48235。
 *   乘 255：156.0 / 152.0 / 134.0 / 0 / 125.0 / 123.0 —— **全是整数**。
 *   也就是说这些值本来就是 8bit 通道除以 255 的浮点（Unity 的 Color）。
 *   再往下还能判出它是**截断**而不是四舍五入：
 *     152/255 = 0.59607843… → 截断 0.59607 ✅（片子里就是这个），四舍五入会得 0.59608 ✗
 *   注意别拿 156/255 去判：0.61176470… 第 6 位是 4，两种取法同值，判不出东西
 *   （第一版就是这么写的，结论"恰好"没暴露错误）。
 *   本模块的 truncReadout() 就是按截断写的，lab 里专门测这一条。
 */

/** 片中实测 */
export const MEASURED = {
  strip: { w: 88, h: 328, h2: 348 },      // f014 / f020
  bg: [56, 56, 56],
  corners: {                              // 角标色（TL/TR/BL/BR），5×5 均值
    TL: [93, 142, 100],
    TR: [228, 165, 83],
    BL: [58, 131, 162],
    BR: [171, 94, 113],
  },
  centerProfile: [                        // 中列竖切 t=0.1..0.9
    [166, 153, 95], [155, 144, 104], [146, 133, 102], [146, 133, 103],
    [159, 134, 113], [135, 121, 115], [134, 121, 115], [134, 118, 125], [130, 116, 133],
  ],
  residSD: [34.4, 27.9, 22.5],            // 片中：像素相对双线性的标准差
  /**
   * 顶点抖动的半宽 a。推导（这一步第一次写错过，记下来）：
   *   均匀分布 ±a 的标准差是 a/√3；
   *   Gouraud 面内像素 = 三顶点按重心坐标加权，独立抖动时 Var(像素) ≈ Var(顶点)/3；
   *   所以 σ_像素 = (a/√3)/√3 = **a/3** → a = 3 × σ_像素。
   * 一开始写成 σ×√3，渲出来的 sd 只有片子的一半（18 vs 34），就是这么来的。
   */
  jitter: [103.2, 83.7, 67.5],            // = residSD × 3
  // 片中底面整体比纯双线性暗约 10 级。成因不明（可能是 sRGB↔线性空间转了一次），
  // 这里当成常数偏置记下来，不假装知道为什么。
  bias: [-7.3, -12.0, -9.2],
  readouts: [0.61176, 0.59607, 0.52549, 0, 0.49019, 0.48235],
  readoutBytes: [156, 152, 134, 0, 125, 123],   // 读数 × 255，全为整数 → 8bit 通道
  /**
   * ★ 第 58 批重量（1712088611934371876.mp4，640×640，Chrome <video> 逐帧解码 + tools/pixprobe.mjs 的 decodePNG）：
   *   t=2.25s 色带 bbox 88×328（= 原版 f014）、t=2.5s 88×348（= 原版 f020）。
   *   上面的 residSD (34.4,27.9,22.5) / bias (−7.3,−12.0,−9.2) 复现得出来，但只在**把整个 bbox 当色带**时：
   *     bbox 88×328 含左右各 ~10px 底色 (56,56,56) 与四个带黑框的角标 → σ (44.6,33.5,26.8)、均值 (−14.7,−17.8,−13.5)。
   *   底色像素把残差往"暗"拉、把 σ 撑大 —— 原版的"暗约 10 级"和"σ=34"都来自这里，不是色带本身。
   *   只量色带本体（角标中心之间 68×308 / 68×328，跳过 20px 角标方块，80×80 网格 6244 点）：
   *     t=2.25s σ (13.0,4.1,5.0) 均值 (4.4,−2.4,−0.7)；t=2.5s σ (11.9,3.9,4.6) 均值 (4.4,−2.9,−0.8)。
   *   角标重量 TL(94,142,102) TR(226,166,81) BL(57,132,158) BR(170,94,113)，与上面 corners 差 ≤ 4 级 → 角标没量错，错的是带子范围。
   *   R 通道明显最抖（暖色面一块块跳），G/B 只有 4–5：片里三角面的"折"主要是红量变化。
   */
  film: {
    src: '1712088611934371876.mp4 t=2.25s/2.5s',
    residSD: [12.45, 4.0, 4.8],           // 两帧均值
    residMean: [4.4, -2.65, -0.75],
    contaminated: { sd: [44.6, 33.5, 26.8], mean: [-14.7, -17.8, -13.5] },   // 同帧按原版范围（整个 bbox）量
  },
  /**
   * 按片中本体 σ 反推的顶点抖动半宽与偏置：在 rows=14 / cols=3 / 88×328 下对种子 1..32 取均值迭代到
   * stripStats σ = film.residSD、均值 = film.residMean（抖动哈希均值不为 0，偏置要扣掉它）。
   * 不再用 a = 3σ 的解析式：边界顶点不抖、面积加权都让它偏离，直接数值标定更诚实。
   */
  jitterFilm: [41.13, 13.17, 15.84],
  biasFilm: [5.42, -2.63, -0.72],
};

/** 片中标定版体积（1712088611934371876 第 58 批重量）；buildVolume() 默认仍是原版参数，向后兼容。 */
export function buildFilmVolume(opts = {}) {
  return buildVolume({ jitter: MEASURED.jitterFilm, bias: MEASURED.biasFilm, ...opts });
}

/** 双线性取体积里的颜色，u 横、v 纵（v=0 是顶） */
export function bilinear(c, u, v) {
  const w00 = (1 - u) * (1 - v), w10 = u * (1 - v), w01 = (1 - u) * v, w11 = u * v;
  return [
    w00 * c.TL[0] + w10 * c.TR[0] + w01 * c.BL[0] + w11 * c.BR[0],
    w00 * c.TL[1] + w10 * c.TR[1] + w01 * c.BL[1] + w11 * c.BR[1],
    w00 * c.TL[2] + w10 * c.TR[2] + w01 * c.BL[2] + w11 * c.BR[2],
  ];
}

/** 确定性哈希（不用 Math.random：截图要可复现，两次跑必须一模一样） */
function hash2(i, j, seed = 1337) {
  let h = (i * 374761393 + j * 668265263 + seed * 2246822519) | 0;
  h = (h ^ (h >>> 13)) * 1274126177 | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;   // 0..1
}

/**
 * 建色带网格：2 列 × rows 行，每格拆两个三角形（对角线交替）。
 * 为什么交替：全用同一方向的对角线会形成一条贯穿的斜向纹理，
 *   片子里三角形的斜边是**左右交替**的（放大 f014 可见）。
 */
export function buildVolume({ corners = MEASURED.corners, rows = 14, cols = 3, jitter = MEASURED.jitter, bias = MEASURED.bias, seed = 7 } = {}) {
  const verts = [];
  const idx = (j, i) => j * (cols + 1) + i;
  for (let j = 0; j <= rows; j++) {
    const v = j / rows;
    for (let i = 0; i <= cols; i++) {
      const u = i / cols;
      const raw = bilinear(corners, u, v);
      const base = [0, 1, 2].map((ch) => raw[ch] + (bias ? bias[ch] : 0));
      // 边界顶点不抖：角点就是"极值色"（角标），抖了就不是极值；
      // 左右两条边不抖，带子边缘才不会啃出毛边（片子里边缘是干净的直边）。
      const border = j === 0 || j === rows || i === 0 || i === cols;
      /**
       * ★ 抖动必须是**一个标量乘三个通道**，不能让每个通道各抖各的。
       *   各抖各的 = 色相乱飞（第一版渲出来是霓虹彩虹，片子里是"同一色相明暗变化 + 少量串色"）。
       *   共用一个 s 时，三通道的像素标准差仍分别是 residSD，因为幅度按通道配比：
       *     A_ch = 3 × residSD_ch（推导见 MEASURED.jitter）
       */
      const sPar = border ? 0 : (hash2(i, j, seed) * 2 - 1);
      verts.push({ u, v, c: [0, 1, 2].map((ch) => clamp255(base[ch] + sPar * jitter[ch])) });
    }
  }
  const tris = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = idx(j, i), b = idx(j, i + 1), c = idx(j + 1, i), d = idx(j + 1, i + 1);
      // 对角线左右交替：全用同一方向会出现一条贯穿整条带子的斜纹，
      // 片子里三角形斜边是交错的（放大 f014 可见）
      if ((i + j) % 2 === 0) { tris.push([a, b, d], [a, d, c]); }
      else { tris.push([a, b, c], [b, d, c]); }
    }
  }
  return { verts, tris, rows, cols };
}

const clamp255 = (x) => Math.max(0, Math.min(255, x));

/**
 * 逐像素重心坐标填充（Gouraud）。
 * 为什么不用 ctx.fillStyle 逐三角填平均色：那样面内是常数，看不出片中
 * "面内有渐变、面间有折"的样子；而 canvas 也没有原生的顶点色渐变。
 */
export function rasterizeData(vol, { w = 88, h = 328 } = {}) {
  const W = Math.round(w), H = Math.round(h);
  const d = new Uint8ClampedArray(W * H * 4);
  const P = (k) => [vol.verts[k].u * w, vol.verts[k].v * h];
  for (let t = 0; t < vol.tris.length; t++) {
    const [i0, i1, i2] = vol.tris[t];
    const p0 = P(i0), p1 = P(i1), p2 = P(i2);
    const c0 = vol.verts[i0].c, c1 = vol.verts[i1].c, c2 = vol.verts[i2].c;
    // 裁到**图像局部坐标**（原模块第一版用画布坐标去夹，minX > img.width，整个循环不跑 → 白屏）
    const minX = Math.max(0, Math.floor(Math.min(p0[0], p1[0], p2[0])));
    const maxX = Math.min(W - 1, Math.ceil(Math.max(p0[0], p1[0], p2[0])));
    const minY = Math.max(0, Math.floor(Math.min(p0[1], p1[1], p2[1])));
    const maxY = Math.min(H - 1, Math.ceil(Math.max(p0[1], p1[1], p2[1])));
    const den = (p1[1] - p2[1]) * (p0[0] - p2[0]) + (p2[0] - p1[0]) * (p0[1] - p2[1]);
    if (Math.abs(den) < 1e-6) continue;         // 退化三角形（rows 很大时会出现）
    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const l0 = ((p1[1] - p2[1]) * (px - p2[0]) + (p2[0] - p1[0]) * (py - p2[1])) / den;
        const l1 = ((p2[1] - p0[1]) * (px - p2[0]) + (p0[0] - p2[0]) * (py - p2[1])) / den;
        const l2 = 1 - l0 - l1;
        if (l0 < -1e-4 || l1 < -1e-4 || l2 < -1e-4) continue;
        const o = (py * W + px) * 4;
        d[o] = clamp255(l0 * c0[0] + l1 * c1[0] + l2 * c2[0]);
        d[o + 1] = clamp255(l0 * c0[1] + l1 * c1[1] + l2 * c2[1]);
        d[o + 2] = clamp255(l0 * c0[2] + l1 * c1[2] + l2 * c2[2]);
        d[o + 3] = 255;
      }
    }
  }
  return { width: W, height: H, data: d };
}

/** 原模块同名接口：画到 canvas 的 (x, y)。 */
export function rasterize(ctx, vol, { x = 0, y = 0, w = 88, h = 328 } = {}) {
  const px = rasterizeData(vol, { w, h });
  const img = ctx.createImageData(px.width, px.height);
  img.data.set(px.data);
  ctx.putImageData(img, x, y);
  return px;
}

/** 体积内一点 (u, v) 的 Gouraud 颜色（不经过像素，直接按三角形重心插值）。 */
export function sampleVolume(vol, u, v) {
  const uu = Math.min(1, Math.max(0, u)), vv = Math.min(1, Math.max(0, v));
  for (const [i0, i1, i2] of vol.tris) {
    const a = vol.verts[i0], b = vol.verts[i1], c = vol.verts[i2];
    const den = (b.v - c.v) * (a.u - c.u) + (c.u - b.u) * (a.v - c.v);
    if (Math.abs(den) < 1e-12) continue;
    const l0 = ((b.v - c.v) * (uu - c.u) + (c.u - b.u) * (vv - c.v)) / den;
    const l1 = ((c.v - a.v) * (uu - c.u) + (a.u - c.u) * (vv - c.v)) / den;
    const l2 = 1 - l0 - l1;
    if (l0 < -1e-9 || l1 < -1e-9 || l2 < -1e-9) continue;
    return [0, 1, 2].map((k) => l0 * a.c[k] + l1 * b.c[k] + l2 * c.c[k]);
  }
  return bilinear(MEASURED.corners, uu, vv);
}

/**
 * 反测：色带像素相对"四角双线性"的残差均值 / 标准差（片中 均值 (−7.3,−12.0,−9.2)、标准差 (34.4,27.9,22.5)）。
 * 用 vol 的角点色（= 角标）当双线性四角，与原 lab 的量法一致。
 */
export function stripStats(img, corners = MEASURED.corners) {
  const { width: W, height: H, data } = img;
  const sum = [0, 0, 0], sq = [0, 0, 0];
  let n = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 4; if (!data[o + 3]) continue;
    const b = bilinear(corners, W > 1 ? x / (W - 1) : 0, H > 1 ? y / (H - 1) : 0);
    for (let k = 0; k < 3; k++) { const r = data[o + k] - b[k]; sum[k] += r; sq[k] += r * r; }
    n++;
  }
  const mean = sum.map((s) => s / (n || 1));
  const sd = sq.map((s, k) => Math.sqrt(Math.max(0, s / (n || 1) - mean[k] * mean[k])));
  return { mean, sd, n };
}

/**
 * 读数格式化：**截断**到 n 位（片子里 0.6117647 → 0.61176）。
 * 注意 JS 的 toFixed 是四舍五入，会得 0.61177 —— 差一位就是判错片子。
 */
export function truncReadout(v, n = 5) {
  const k = 10 ** n;
  return (Math.floor(v * k + 1e-9) / k).toFixed(n);
}

/** 8bit/255 → 片中那几个读数的来源 */
export const byteFloat = (b) => b / 255;

/* ── 颜色空间互转（左栏 RGB ⇄ HSL 那个开关）───────────────────────────── */
export function rgbToHsl([r, g, b]) {
  const R = r / 255, G = g / 255, B = b / 255;
  const mx = Math.max(R, G, B), mn = Math.min(R, G, B), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn;
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h;
  if (mx === R) h = ((G - B) / d + (G < B ? 6 : 0)) / 6;
  else if (mx === G) h = ((B - R) / d + 2) / 6;
  else h = ((R - G) / d + 4) / 6;
  return [h, s, l];
}

export function hslToRgb([h, s, l]) {
  if (s === 0) { const v = Math.round(l * 255); return [v, v, v]; }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t) => {
    if (t < 0) t += 1; if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [Math.round(f(h + 1 / 3) * 255), Math.round(f(h) * 255), Math.round(f(h - 1 / 3) * 255)];
}

/** 四个通道的读数（前三个随空间变，第四个在原片里恒为 0，用途未知 —— 如实记） */
export function readChannels(rgb, space = 'rgb') {
  if (space === 'hsl') {
    const [h, s, l] = rgbToHsl(rgb);
    return [truncReadout(h), truncReadout(s), truncReadout(l), truncReadout(0)];
  }
  return [truncReadout(byteFloat(rgb[0])), truncReadout(byteFloat(rgb[1])), truncReadout(byteFloat(rgb[2])), truncReadout(0)];
}


/**
 * 共享 World → 每个建筑顶格从体积里取一个颜色（重构版接线）。
 * u = 格心 x 在岛包围盒里的比例，v = 顶层 / 最高层（越高越靠 v=0 的"人造"一端）——
 * 对上 1714613599035863191 "a mix where some areas are more man made and others more natural"：
 * 体积给的是允许空间，位置决定取哪一点。返回 Map<cellId, [r,g,b]>。
 */
export function worldVolumeColors(world, vol = buildFilmVolume(), { builtOnly = true } = {}) {
  const cells = world.grid.cells;
  let x0 = Infinity, x1 = -Infinity, maxTop = 1;
  for (const c of cells) { x0 = Math.min(x0, c.cx); x1 = Math.max(x1, c.cx); const m = world.solid[c.id]; if (m) maxTop = Math.max(maxTop, 32 - Math.clz32(m)); }
  const out = new Map();
  for (const c of cells) {
    const m = world.solid[c.id]; if (!m) continue;
    const t = 32 - Math.clz32(m);
    if (builtOnly && ((world.rock[c.id] >> (t - 1)) & 1)) continue;
    out.set(c.id, sampleVolume(vol, (c.cx - x0) / ((x1 - x0) || 1), 1 - t / maxTop).map(Math.round));
  }
  return out;
}
