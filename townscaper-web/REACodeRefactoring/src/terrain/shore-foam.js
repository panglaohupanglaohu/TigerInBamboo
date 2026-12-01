// 第 61 批迁入（node 测试 + 浏览器冒烟）：原版 REACode src/shorefoam.js → R src/terrain/shore-foam.js；量测常量与实现逐字保留，R 侧接线见 MODULE-REFACTOR-STATUS.md。
/**
 * shorefoam.js — 岸浪：两层泡沫（连续细亮线 + 离散厚团块）
 *
 * 原文
 *   1991099314714902634 (2025-11-19) "Got some pretty sweet new shore waves going"
 *   —— 只有一句话，"新的岸浪"，没有任何参数。所以下面每个数都是从
 *   f010.png（640×640，深水 rgb(43,83,101)）上量出来的；量不到的显式写"估计"。
 *
 * 为什么是「两层」而不是一条渐变带
 *   把 f010 的亮色像素（b-r>12 且 lum>133 且 b>135）做水平/垂直游程统计：
 *     262 条行游程：115 条宽 1px、55 条宽 2px（合计 65%），
 *     另有 26 条落在 9–11px（10%），中间 3–4px 反而少。
 *   双峰分布 → 画面里不是"高斯软边带"，而是
 *     (a) 贴着水线的 1–2px 连续亮线（rim），
 *     (b) 一圈 8–11px 的厚团块（blob），被暗色缺口切断。
 *   所以本模块画 rim + blob，**不画**渐变带。
 *   （对照：STUDY-INDEX 第 42 轮量过另一版岸线，浅水渐变带 = 0px，水面全幅恒等色，
 *    那圈"浅"其实是陆地沙坡。给这版加渐变会直接跑偏 → 这里只做加法式的白。）
 *
 * 位置关系（实测，f010 y=420 横切左岸）
 *   水 rgb(43,83,101) → 12px 亮带 rgb(120,158,172) → 1–2px 深色描边 rgb(14,44,54)
 *   → 背光崖面 rgb(88,109,115) → 受光面 rgb(180,144,110)
 *   也就是说泡沫**完全在水侧**，且紧贴岛的描边外侧，不侵入陆地。
 *
 * 岸外暗环（容易被误当成"浅水"）
 *   f010 y=500：深水 (43,83,101) 在离岸 ~80px 处变暗到 (31,61,77)，再回头。
 *   这是水下的浅滩/折射遮蔽，比水更**暗**，不是更亮。所以水和岸之间是"暗环 + 白线"，
 *   而不是"亮环"。搞反了会得到一条灰带（第 42 轮的坑）。
 */

/** 实测色值（sRGB，全部取自 1991099314714902634/f010.png） */
export const FOAM = Object.freeze({
  water: [43, 83, 101], // 四角深水取样，标准差 <1
  // 岸外变暗 = 岛的**投影**，不是环形浅水（实测：y=420 左上侧水面 lum 恒定 73.1 到岸边，
  // y=500 左下侧在离岸 30–80px 掉到 54 → 只有下/左有，方向性）。乘以 0.74 的暗化。
  shadow: [31, 61, 77], // 阴影里的水色 = water × 0.74
  shadowOffset: [-55, 18], // px，光从右上打来
  shadowBlur: 26, // px
  shadowDarken: 0.26, // 1 - 0.74
  rim: [143, 174, 188], // 最亮的连续细线
  blob: [121, 158, 171], // 团块均值（926 个亮像素的均值 131.7/161.9/172.1，取略降避免过曝）
  rimPx: 1.5, // 行/列游程中位 2px，AA 下取 1.5
  blobPx: 9.5, // 9px 与 11px 两个众数的中值
  blobArcPx: 18, // 团块沿弧长（估计值：行游程会把团块切碎，单帧无法直接量）
  blobDuty: 0.55, // 弧长占空比（估计值，同上；实测只能给出"厚/总面积 = 0.72"）
  rimAlpha: 1.0,
  blobAlpha: 0.85,
});

/** 稳定哈希：同一条岸线每帧都长出同一批团块，不能每帧随机（否则会"沸腾"）。 */
function hash1(i) {
  let x = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

/** 把多边形按固定弧长重采样成点列（默认 2px 一步）。 */
export function resample(poly, step = 2) {
  const pts = [];
  let carry = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) continue;
    let t = carry;
    while (t < len) {
      pts.push({ x: a.x + (dx * t) / len, y: a.y + (dy * t) / len, nx: dy / len, ny: -dx / len });
      t += step;
    }
    carry = t - len;
  }
  return pts;
}

/**
 * 生成泡沫元素。normal 朝向由多边形绕向 + 质心判定，保证一律朝**水侧**。
 * 返回 { rim:[{x,y}], blobs:[{x,y,r,len,rot}], band, shadow }
 */
export function buildFoam(poly, opts = {}) {
  const o = { ...FOAM, ...opts };
  const cx = poly.reduce((s, p) => s + p.x, 0) / poly.length;
  const cy = poly.reduce((s, p) => s + p.y, 0) / poly.length;
  const pts = resample(poly, 2);

  // 统一法线朝外
  for (const p of pts) {
    const ox = p.x - cx;
    const oy = p.y - cy;
    if (p.nx * ox + p.ny * oy < 0) {
      p.nx = -p.nx;
      p.ny = -p.ny;
    }
  }

  const rim = [];
  const blobs = [];
  let inBlob = false;
  let blob = null;

  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    // 细线：贴在水线外侧 rimPx/2 处，连续不断（帧里 65% 的游程是 1–2px 且几乎处处都有）
    rim.push({ x: p.x + p.nx * (o.rimPx * 0.5), y: p.y + p.ny * (o.rimPx * 0.5) });

    // 团块：沿弧长按"占空比"开关，避免每帧随机
    if (!inBlob) {
      const h = hash1(Math.floor(i / 7) * 2654435761);
      if (h < o.blobDuty) {
        inBlob = true;
        blob = { pts: [], len: 0, seed: h };
      }
    }
    if (inBlob) {
      blob.pts.push(p);
      blob.len += 2;
      if (blob.len >= o.blobArcPx) {
        const mid = blob.pts[Math.floor(blob.pts.length / 2)];
        blobs.push({
          x: mid.x + mid.nx * (o.blobPx * 0.45),
          y: mid.y + mid.ny * (o.blobPx * 0.45),
          r: o.blobPx * (0.5 + 0.16 * hash1(blob.pts.length + 7)),
          len: blob.len * (0.75 + 0.4 * hash1(blob.pts.length + 13)),
          rot: Math.atan2(mid.ny, mid.nx),
        });
        inBlob = false;
        blob = null;
      }
    }
  }

  return { rim, blobs, band: { rimPx: o.rimPx, blobPx: o.blobPx, duty: o.blobDuty }, shadowPx: o.shadowPx };
}

/**
 * 画：先暗环 → 陆地（由调用方画）→ rim 细线 → 团块。
 * ctx 用 2D 即可（lab 里就是 canvas2d）；WebGL 版把同一组点丢进点精灵也行。
 */
/**
 * 岸外投影：把岛的轮廓沿光照反方向平移后模糊，用 26% 的暗化盖在水上。
 * 为什么不是"环"：见 FOAM.shadow 注释 —— 左上侧水面亮度恒定到岸边，只有下/左有暗带。
 * 做成环会让整圈水发暗，画面立刻发灰（这正是以前把"浅滩"读错的那类错误）。
 */
export function castShadow(ctx, poly, opts = {}) {
  const o = { ...FOAM, ...opts };
  const [ox, oy] = o.shadowOffset;
  ctx.save();
  ctx.filter = `blur(${o.shadowBlur}px)`;
  ctx.fillStyle = `rgba(0,0,0,${o.shadowDarken})`;
  ctx.beginPath();
  poly.forEach((p, i) => (i ? ctx.lineTo(p.x + ox, p.y + oy) : ctx.moveTo(p.x + ox, p.y + oy)));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawFoam(ctx, poly, foam, opts = {}) {
  const o = { ...FOAM, ...opts };
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 1) 岸外暗环：比水更暗，向外衰减（实测 0→80px 从 (43,83,101) 到 (31,61,77)）
  if (o.shadow !== false) castShadow(ctx, poly, o);

  // 2) 连续细亮线（1.5px）
  ctx.beginPath();
  foam.rim.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.strokeStyle = `rgba(${FOAM.rim.join(',')},${o.rimAlpha})`;
  ctx.lineWidth = o.rimPx;
  ctx.stroke();

  // 3) 团块（8–11px 厚）
  ctx.fillStyle = `rgba(${FOAM.blob.join(',')},${o.blobAlpha})`;
  for (const b of foam.blobs) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, b.r, b.len * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/**
 * 自检：对 canvas 的 ImageData 做同样的游程统计，返回直方图。
 * 目的是"用量的方法验自己画出来的东西"，而不是肉眼看"挺像"。
 */
export function measureRuns(imageData, pred) {
  const { data, width, height } = imageData;
  const isFoam = (x, y) => {
    const i = (y * width + x) * 4;
    return pred(data[i], data[i + 1], data[i + 2], data[i + 3]);
  };
  const rows = [];
  for (let y = 0; y < height; y++) {
    let x = 0;
    while (x < width) {
      if (isFoam(x, y)) {
        const s = x;
        while (x < width && isFoam(x, y)) x++;
        rows.push(x - s);
      } else x++;
    }
  }
  rows.sort((a, b) => a - b);
  const q = (p) => (rows.length ? rows[Math.min(rows.length - 1, Math.floor(p * rows.length))] : 0);
  return { n: rows.length, median: q(0.5), p90: q(0.9), max: rows[rows.length - 1] || 0, rows };
}

/** 判据：亮 + 偏蓝（和 f010 的亮像素同一判据，避免把陆地沙色算进去） */
export const isFoamPixel = (r, g, b) => b - r > 12 && 0.299 * r + 0.587 * g + 0.114 * b > 133;

/** 一个用于 lab 的确定性小岛轮廓（半径为基准的抖动圆，模拟 Townscaper 的凹凸岸线） */
export function demoIsland(cx, cy, R, n = 46, seed = 7) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const h = hash1(i * 97 + seed);
    const r = R * (0.82 + 0.3 * h + 0.08 * Math.sin(a * 3.1 + seed));
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.62 });
  }
  return pts;
}
