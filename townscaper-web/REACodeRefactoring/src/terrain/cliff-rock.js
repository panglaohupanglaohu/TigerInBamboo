// 第 61 批迁入（node 测试 + 浏览器冒烟）：原版 REACode src/cliffrock.js → R src/terrain/cliff-rock.js；量测常量与实现逐字保留，R 侧接线见 MODULE-REFACTOR-STATUS.md。
/**
 * cliffrock.js — Bad North 的台地岛：纯白石灰岩崖面 + 亮唇 + 草台（无贴图）
 *
 * 原文
 *   1239901715266244609 (2020-03-17) 原文是给 Bad North 打广告的一段推广语
 *   （"shameless enough to plug our last project…"），没有任何技术说明。
 *   但画面本身就是 Bad North 的招牌：**白崖 + 台地 + 鼠尾草绿草顶**。
 *   所以这条按「仅展示」取题、按画面实现。所有数从 f000.png（400×288）量。
 *
 * 为什么崖面必须是「近白」而不是「岩石灰」
 *   沿 x=60 / x=90 两列逐像素分类（G=草、W=亮面、M=中、D=暗）：
 *     x=60：G33 W10 M3 G19 D2 M1 W10 M1 G37 W5 G8 W8 G76 W3 G8 W1 G15
 *     x=90：G56 W9 G15 D1 W8 G28 D1 W9 M1 D1 W4 M4 …
 *   崖面像素 rgb(236,255,255)/(231,255,227)，L≈247；草顶 rgb(180,222,172)，L≈200。
 *   **崖面比草顶亮 47 级**，而且是往青/绿偏（g、b 都顶到 255，r 略低）。
 *   → 崖面 = 近白的偏青白（236,252,248），不是灰（灰会让整岛显脏，
 *     对照第 47 轮"灰模"那条：饱和度中位 4、亮度 168，那是另一种观感）。
 *
 * 为什么台阶必须「白面 + 亮唇 + 底部一道暗线」三件套
 *   上面两列里 W 段（3–10px）是台阶立面，W 之前紧挨着 1–2px 的 D 段：
 *   立面底部有一道暗线（实测 1–2px，来自台地投影 + 描边），
 *   立面顶部与草面交界处是一条**更亮的唇**（近 255，1–2px）。
 *   只有白面没有唇 → 台阶会糊成一片；只有唇没有暗线 → 台地之间没有层级。
 *
 * 台阶尺寸（iso 压缩后）
 *   立面高 3–10px（草面跨度 8–76px）：400px 宽的画布里，立面高度
 *   大概只有台地跨度的 1/5–1/8。iso 下真实高度还要再除以 cos(30°)，
 *   所以这里**不换算真实高度**，直接按屏幕像素出（本模块就是屏幕空间的）。
 */

/** 实测色值（取自 1239901715266244609/f000.png） */
export const CLIFF = Object.freeze({
  grass: [180, 222, 172], // 草顶（L≈200）
  face: [236, 252, 248], // 崖面（L≈247，比草顶亮 47）
  // 立面底部压暗。实测最深 ~214，但那只是转折处的一小段；整段渐变到底会让
  // 崖面中位掉到 239.6（目标 247）。这里取 230 —— 渐变只负责做出"形"，不要脏。
  faceDeep: [230, 246, 242],
  lip: [246, 255, 250], // 顶部亮唇（近 255，1–2px）
  base: [150, 172, 168], // 立面底部暗线（1–2px，青灰）
  water: [140, 173, 180], // 海
  target: { faceL: 247, grassL: 200, lipPx: 1.5, basePx: 1.5 },
});

const lum = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
const rgb = (c) => `rgb(${c.map((v) => Math.round(v)).join(',')})`;

/** iso 压扁系数：Bad North 的地面圆在某方向上 0.62 压缩（与本项目其它岛一致） */
export const ISO_Y = 0.62;

/**
 * 造一圈台地：第 0 层最大（底），越往上越小。
 * @param {number} cx,cy 中心
 * @param {number[]} radii 每层半径（从底到顶）
 * @param {number[]} heights 每层立面高度（屏幕像素）
 * @param {object} opts {n,seed,jitter}
 */
export function buildTerraces(cx, cy, radii, heights, opts = {}) {
  const n = opts.n ?? 34;
  const seed = opts.seed ?? 3;
  const jitter = opts.jitter ?? 0.1;
  const h1 = (x) => {
    const s = Math.sin(x * 12.9898 + seed * 78.233) * 43758.5453;
    return s - Math.floor(s);
  };
  const plates = [];
  let yBase = cy;
  for (let k = 0; k < radii.length; k++) {
    const R = radii[k];
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = R * (1 - jitter / 2 + jitter * h1(i * 31 + k * 17));
      // offsets[k]：整层平移。f000 的岛不是同心圆台，上层整体往右下偏，
      // 左边才会露出一整面高白崖（同心圆台只能得到"生日蛋糕"）。
      const off = (opts.offsets && opts.offsets[k]) || { x: 0, y: 0 };
      pts.push({ x: cx + off.x + Math.cos(a) * r, y: yBase + off.y + Math.sin(a) * r * ISO_Y });
    }
    plates.push({ k, pts, h: heights[k], yTop: yBase - heights[k] });
    // 上一层坐在这一层的顶上，且往里缩（radii 已给）
    yBase = yBase - heights[k];
  }
  return plates;
}

/**
 * 画台地。按「从下层到上层」画：每层先画立面（侧面四边形），
 * 再画顶面草，最后是唇与底部暗线 —— 顺序错了唇会被下一层的草盖住。
 */
export function drawTerraces(ctx, plates, opts = {}) {
  const g = opts.grass ?? CLIFF.grass;
  const f = opts.face ?? CLIFF.face;
  const fd = opts.faceDeep ?? CLIFF.faceDeep;
  const lip = opts.lip ?? CLIFF.lip;
  const base = opts.base ?? CLIFF.base;
  const lipPx = opts.lipPx ?? CLIFF.target.lipPx;
  const basePx = opts.basePx ?? CLIFF.target.basePx;
  for (const p of plates) {
    // 立面：每个点向下延伸 h，按 y 排序（后面的先画）
    const quads = p.pts.map((q, i) => {
      const r = p.pts[(i + 1) % p.pts.length];
      return { q, r, d: (q.y + r.y) / 2 };
    });
    quads.sort((a, b) => a.d - b.d);
    for (const { q, r } of quads) {
      // 渐变必须按**这一段立面自己的 y 范围**建：第一版用 p.yTop..p.yTop+h，
      // 而立面画在 q.y..q.y+h（q.y 就是 yTop+h），整段落在渐变终点之外 →
      // 全部取到最深那一档，崖面亮度掉到 226，判据（L>228）直接把它算成"非崖面"，
      // 面占比从 12% 掉到 3.7%（画面看着还是白的，只有数字塌了）。
      const grad = ctx.createLinearGradient(0, Math.min(q.y, r.y), 0, Math.max(q.y, r.y) + p.h);
      grad.addColorStop(0, rgb(f));
      grad.addColorStop(1, rgb(fd));
      ctx.beginPath();
      ctx.moveTo(q.x, q.y);
      ctx.lineTo(r.x, r.y);
      ctx.lineTo(r.x, r.y + p.h);
      ctx.lineTo(q.x, q.y + p.h);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
    }
    // 立面底部暗线（1.5px）
    ctx.beginPath();
    p.pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y + p.h) : ctx.moveTo(q.x, q.y + p.h)));
    ctx.closePath();
    ctx.strokeStyle = rgb(base);
    ctx.lineWidth = basePx;
    ctx.stroke();
    // 顶面草
    ctx.beginPath();
    p.pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
    ctx.closePath();
    ctx.fillStyle = rgb(g);
    ctx.fill();
    // 顶部亮唇（压在草面上沿）
    ctx.strokeStyle = rgb(lip);
    ctx.lineWidth = lipPx;
    ctx.stroke();
  }
}

/** 亮度直方图分档统计：分别给出草/面的中位亮度，和唇/暗线的最亮最暗 */
export function layerStats(imageData, opts = {}) {
  const { data, width, height } = imageData;
  const water = opts.water ?? CLIFF.water;
  const faceL = [];
  const grassL = [];
  const lips = [];
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const l = lum([r, g, b]);
    // 排除海（b>r 且 l<200）
    if (b > r + 10 && l < 205) continue;
    if (l > 228) faceL.push(l);
    else if (g > r + 20 && l < 228) grassL.push(l);
    if (l > 248) lips.push(l);
  }
  const med = (a) => (a.length ? a.slice().sort((p, q) => p - q)[a.length >> 1] : 0);
  return {
    faceL: +med(faceL).toFixed(1),
    grassL: +med(grassL).toFixed(1),
    lipMax: lips.length ? Math.max(...lips).toFixed(0) : 0,
    facePct: +((100 * faceL.length) / (width * height)).toFixed(1),
    grassPct: +((100 * grassL.length) / (width * height)).toFixed(1),
  };
}

export function pixelDiff(a, b) {
  let d = 0;
  for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > 6) d++;
  return (100 * d) / (a.length / 4);
}

export { lum };
