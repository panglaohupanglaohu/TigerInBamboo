// 第 61 批迁入（node 测试 + 浏览器冒烟）：原版 REACode src/groundpatches.js → R src/terrain/ground-patches.js；量测常量与实现逐字保留，R 侧接线见 MODULE-REFACTOR-STATUS.md。
/**
 * groundpatches.js — 平地的「色块拼图 + 细缝」（Townscaper 大块地面的观感）
 *
 * 原文
 *   1671840905957978113 (2023-06-22) "Hmm.. I thought it was gonna be too wacky but maybe it's kinda cool"
 *   —— 一句"没想到这么怪但还挺酷"，没有任何技术说明。所以全部数从
 *   1671840905957978113/f010.png（640×640）上量。
 *
 * 为什么是「一块块色斑 + 缝」而不是「裂纹/噪声」
 *   把 f010 放大 3 倍看（crop_crack.png），平地不是往一个色上铺噪点，而是
 *   **一整块一整块不同色相的斑**（奶油 rgb(253,247,190) / 姜黄 rgb(240,220,100)），
 *   斑与斑之间是一条**1–2px 的暗橄榄缝**：沿 y=300/320/340/360 逐行扫，
 *   缝的游程集中 1–3px（少数 5–6px 是两条缝并到一起），
 *   而缝在区域里的**像素占比 10.2%（x350-560,y380-470）/ 12.4%（x370-520,y300-360）**。
 *   → 2px 缝 / 40px 格 ≈ 10% 覆盖率，两者自洽，所以取「格 40、缝 2」。
 *   如果把缝做成 1px，覆盖率会掉到 5%，画面立刻变"平"（第 42 轮那条渐变带的坑是同型）。
 *
 * 色相跨度是这套观感的主体
 *   两族色的明度差很大（L≈236 vs L≈200，Δ≈36），色相都是黄（h≈50–54°），
 *   只是饱和度差（0.61 vs 0.58）。所以不是"随机噪点"，是**两族色按块分配**，
 *   块内基本恒定、块间跳变。块内再叠一点极轻的径向暗化（贴边更暗），
 *   这解释了为什么缝看起来"软"：缝外侧还有一圈 ~4px 的暗化。
 */

/** 实测常量（取自 1671840905957978113/f010.png） */
export const PATCH = Object.freeze({
  cream: [253, 247, 190], // 亮族
  ochre: [240, 220, 100], // 姜黄族
  seam: [118, 112, 55], // 缝：实测 (117,119,61) —— g 略大于 r，是**橄榄**不是棕色
  // （第一版写成 (120,100,45) 是棕，放大后整片地面发暖，与 f010 的冷橄榄缝不符）
  cell: 40, // 格（缝的间距），由 2px 缝 / 10.2% 覆盖率反推
  seamW: 1.5, // 缝宽（游程 1–3px，中位 2；2.0 会扫出 3px，偏粗）
  innerDarken: 0.07, // 贴边 4px 内的暗化量（让缝"软"下来）
  target: { seamPct: 10.2, seamRun: 2 },
});

const h1 = (x) => {
  const s = Math.sin(x * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** 矩形半平面裁剪（Voronoi 单元 = 矩形被各条中垂线切） */
function clipHalfPlane(poly, ax, ay, bx, by) {
  // 保留离 a 更近的一侧
  const nx = bx - ax;
  const ny = by - ay;
  const mx = (ax + bx) / 2;
  const my = (ay + by) / 2;
  const side = (p) => (p.x - mx) * nx + (p.y - my) * ny;
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const sp = side(p);
    const sq = side(q);
    if (sp <= 0) out.push(p);
    if (sp * sq < 0) {
      const t = sp / (sp - sq);
      out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
    }
  }
  return out;
}

/**
 * 生成色块。
 * @param {{x0,y0,x1,y1}} box
 * @param {object} opts {cell,seed,jitter,tones}
 */
export function buildPatches(box, opts = {}) {
  const cell = opts.cell ?? PATCH.cell;
  const jitter = opts.jitter ?? 0.34;
  const seed = opts.seed ?? 5;
  const W = box.x1 - box.x0;
  const H = box.y1 - box.y0;
  const nx = Math.ceil(W / cell) + 1;
  const ny = Math.ceil(H / cell) + 1;
  const sites = [];
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      const c = { x: box.x0 + (i + 0.5) * cell, y: box.y0 + (j + 0.5) * cell };
      const jx = (h1(k * 3.1 + seed) - 0.5) * cell * jitter * 2;
      const jy = (h1(k * 7.7 + seed + 13) - 0.5) * cell * jitter * 2;
      sites.push({
        x: c.x + jx,
        y: c.y + jy,
        // 两族色按块分配：不是逐像素噪声，是整块跳变
        warm: h1(k * 1.7 + seed * 2.3),
        k,
      });
    }
  }
  const rect = [
    { x: box.x0 - 2, y: box.y0 - 2 },
    { x: box.x1 + 2, y: box.y0 - 2 },
    { x: box.x1 + 2, y: box.y1 + 2 },
    { x: box.x0 - 2, y: box.y1 + 2 },
  ];
  const patches = [];
  for (const s of sites) {
    let poly = rect;
    for (const o of sites) {
      if (o === s) continue;
      // 只切近邻（远邻的裁剪结果会被其他近邻切掉，省 60% 时间）
      if (Math.hypot(o.x - s.x, o.y - s.y) > cell * 3.2) continue;
      poly = clipHalfPlane(poly, s.x, s.y, o.x, o.y);
      if (poly.length < 3) break;
    }
    if (poly.length < 3) continue;
    const tone = s.warm > 0.45 ? PATCH.cream : PATCH.ochre;
    const jit = (h1(s.k * 5.3 + seed) - 0.5) * 10;
    patches.push({
      poly,
      color: tone.map((v) => Math.max(0, Math.min(255, Math.round(v + jit)))),
      warm: s.warm,
      cx: s.x,
      cy: s.y,
    });
  }
  return patches;
}

/** 画：先铺色块，再描缝，再叠贴边暗化（顺序反了缝会被暗化盖糊） */
export function drawPatches(ctx, patches, opts = {}) {
  const seamW = opts.seamW ?? PATCH.seamW;
  const seam = opts.seam ?? PATCH.seam;
  const shade = opts.shade ?? PATCH.innerDarken;
  for (const p of patches) {
    ctx.beginPath();
    p.poly.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
    ctx.closePath();
    ctx.fillStyle = `rgb(${p.color.join(',')})`;
    ctx.fill();
  }
  if (shade > 0) {
    // 贴边暗化：用同一条路径先描粗一点、半透明的暗色，再描缝 —— 得到"软缝"
    ctx.save();
    ctx.globalAlpha = shade;
    ctx.strokeStyle = `rgb(${seam.join(',')})`;
    ctx.lineWidth = seamW + 3;
    ctx.lineJoin = 'round';
    for (const p of patches) {
      ctx.beginPath();
      p.poly.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.save();
  ctx.strokeStyle = `rgb(${seam.join(',')})`;
  ctx.lineWidth = seamW;
  ctx.lineJoin = 'round';
  for (const p of patches) {
    ctx.beginPath();
    p.poly.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * 覆盖率与缝宽统计。判据与量 f010 时一致：
 * 缝 = r-b>55 且 L<170（在姜黄族上就是这个特征）。
 */
export function seamStats(imageData) {
  const { data, width, height } = imageData;
  let seam = 0;
  let tot = 0;
  const runs = [];
  for (let y = 0; y < height; y++) {
    let cur = false;
    let n = 0;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const r = data[i];
      const b = data[i + 2];
      const l = 0.299 * r + 0.587 * data[i + 1] + 0.114 * b;
      const s = r - b > 55 && l < 170;
      tot++;
      if (s) seam++;
      if (s === cur) n++;
      else {
        if (cur && n > 0 && n < 40) runs.push(n);
        cur = s;
        n = 1;
      }
    }
  }
  runs.sort((a, b) => a - b);
  return {
    seamPct: (100 * seam) / tot,
    runMedian: runs.length ? runs[runs.length >> 1] : 0,
    runN: runs.length,
  };
}

export function pixelDiff(a, b) {
  let d = 0;
  for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > 6) d++;
  return (100 * d) / (a.length / 4);
}
