/**
 * roof-band.js — 第 61 批：屋顶瓦带（横向分带 + 瓦缝墨线 + 抽象平色中点）。
 * 迁自 REACode src/rooftileband.js（2D 量测：1210969316071477248 f020 红顶 42.17%、墨线 3.64%、带 12px）
 * 与 src/roofband3d.js（3D：沿坡向高度把屋顶三角切成厚板，带边界一层窄板压暗成墨线；轮廓不变）。
 * R 接入点：build/buildings.js buildRoofs 的主坡顶三角（world.roofBands !== false 且 globalThis.reaPaint?.roofBand !== false，默认开）。
 * 常量与原版同源（ROOF / BAND3D 数值逐字保留）；下面两段为原版注释与实现。
 */

// ===== rooftileband.js =====
// rooftileband.js — Townscaper 红瓦坡面的"分带 + 墨线 + 抽象平色中点"
//
// 素材 1210969316071477248（2019-12-28，"爸妈来家里看孙子，轮流建这座小镇"）：
// 原文只有生活描述，没有实现说明 —— 但画面是整座镇子的红顶（RED 像素占 42.17%），
// 瓦面靠**横向分带**读出坡向，带与带之间压一条近黑墨线（暗像素 <60 占 3.64%）。
//
// 同一坐小镇的另一条 1215644531221311488（2020-01-10）给了唯一一句实现说明：
//   "the bright colors wouldn't let me get away with a monochrome reflection,
//    so I had to figure out this somewhat abstract flat colored mid point."
// → 为什么这里的中间色不是 hi/lo 的线性插值：亮饱和红直接 lerp 会掉进灰粉，
//   作者的做法是造一个"抽象的平色中点"（保住饱和度、只压明度），本模块的
//   flatMid() 就是这件事：先按比例插值，再把 S 拉回两者较大者的 midPoint 比例。
//
// 参数量取自 f020.png（512×512）：
//   亮面 rgb(251,99,110) / 均值 rgb(224,98,107) / 背光 rgb(154,16,26)
//   瓦层周期 12px（col330 亮度剖面局部极小间距 12），墨线 2px
//   红顶占画面 42.17%，墨线（L<60）占 3.64%

export const ROOF = {
  hi: [251, 99, 110],
  mid: [224, 98, 107],
  lo: [154, 16, 26],
  ink: [58, 28, 34],   // 瓦缝色：素材 f020 里 (r+g+b)/3<60 的暗像素占 3.64%，缝确实是近黑；
                       // 看起来像百叶是因为层太密（坡长/带=20 层），不是颜色问题
  band: 12,      // 层高 px @512
  inkW: 1.2,     // 瓦缝宽 px @512（3.64% 的墨线占比 → 缝宽/带宽 ≈ 1/10）
  midPoint: 0.52, // flat colored mid point 的位置（0=lo, 1=hi）
  targetRedPct: 42.17,
  targetInkPct: 3.64,
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

export function rgb(c) { return `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`; }

function toHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) {
    if (mx === r) h = ((g - b) / d) % 6;
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
  }
  const l = (mx + mn) / 2;
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  return [h, s, l];
}

function fromHsl(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const seg = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor(h / 60) % 6];
  return seg.map((v) => clamp(Math.round((v + m) * 255), 0, 255));
}

// 抽象的"平色中点"：保住饱和度，只压明度。
// 直接 lerp(hi,lo,0.52) 会得到 rgb(203,58,70)（S 掉到 0.55、L 0.51，看着发灰）；
// 这里以 hi 的 H/S 为基底，明度取插值结果 → rgb 更接近实测均值 (224,98,107)。
export function flatMid(hi = ROOF.hi, lo = ROOF.lo, t = ROOF.midPoint) {
  const [h1, s1, l1] = toHsl(hi);
  const [, s2, l2] = toHsl(lo);
  const l = lerp(l2, l1, t);
  const s = lerp(s2, s1, t) * 0.92 + Math.max(s1, s2) * 0.08; // 轻微往高饱和端拉
  return fromHsl(h1, clamp(s, 0, 1), l);
}

// 一层瓦：带内上半亮、下半暗，底边一条墨线（瓦的投影缝）
function bandColor(t) {
  const c = flatMid();
  // 明度沿坡向**连续**变化（0.86 → 1.04），层与层的跳变交给那条 1px 瓦缝。
  // 上一版每层交替 ±12%（Math.round(t*12)%2）→ 规则明暗相间，读成"瓦楞铁皮"。
  // 素材是一整片瓦从脊到檐渐暗，只有缝处一条细线。
  const k = 0.86 + 0.18 * t;
  return c.map((v) => clamp(v * k, 0, 255));
}

/**
 * 在任意四边形坡面（tl,tr,br,bl）上铺瓦带。
 * @param {CanvasRenderingContext2D} ctx
 * @param {[number,number][]} quad  [tl,tr,br,bl]
 * @param {{band?:number, inkW?:number, scale?:number, outline?:boolean}} o
 */
export function paintSlope(ctx, quad, o = {}) {
  const scale = o.scale ?? 1;
  const band = (o.band ?? ROOF.band) * scale;
  const inkW = Math.max(1, (o.inkW ?? ROOF.inkW) * scale);
  const [tl, tr, br, bl] = quad;
  const edgeL = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

  // 坡长按左侧边长度算层数（近大远小由 quad 自己决定，这里只做均匀分带）
  const len = Math.hypot(bl[0] - tl[0], bl[1] - tl[1]);
  const n = Math.max(2, Math.round(len / band));

  ctx.save();
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n;
    const y0 = (i + 0.5) / n;
    const A = edgeL(tl, bl, t0), B = edgeL(tr, br, t0);
    const C = edgeL(tr, br, t1), D = edgeL(tl, bl, t1);
    ctx.beginPath();
    ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(C[0], C[1]); ctx.lineTo(D[0], D[1]);
    ctx.closePath();
    ctx.fillStyle = rgb(bandColor(1 - y0));
    ctx.fill();
    // 带底墨线：把"层"读出来。线必须压在带的下缘而不是盖住整条带。
    ctx.beginPath();
    ctx.moveTo(D[0], D[1]); ctx.lineTo(C[0], C[1]);
    ctx.strokeStyle = rgb(ROOF.ink);
    ctx.globalAlpha = 0.78;
    ctx.lineWidth = inkW;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (o.outline !== false) {
    ctx.beginPath();
    quad.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.closePath();
    ctx.strokeStyle = rgb(ROOF.ink);
    ctx.lineWidth = inkW * 1.3;
    ctx.stroke();
  }
  ctx.restore();
}

/** 统计：红顶占比 + 墨线占比（对整幅 imageData） */
export function roofStats(data) {
  let red = 0, ink = 0, n = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (r > 150 && r - g > 50 && r - b > 30) red++;
    if ((r + g + b) / 3 < 60) ink++;
  }
  return { red: red / n * 100, ink: ink / n * 100 };
}

export function pixelDiff(a, b) {
  let d = 0, n = a.length / 4;
  for (let i = 0; i < a.length; i += 4) {
    if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 12) d++;
  }
  return d / n * 100;
}

// ===== roofband3d.js =====
// roofband3d.js — 把 rooftileband 的「横向分带 + 瓦缝墨线」落到真 3D 屋顶上
//
// 素材与量测全部来自 src/rooftileband.js（那里是从 1210969316071477248 的
// f020.png 上量的，2D 版已经跑通）。本文件只负责**那套数字在三维坡面上的等价物**，
// 所以两边的常数必须同源：直接 import 过来，不复制一份新的魔数。
//
// 原文说了什么 → 为什么这样做
//   ① 1215644531221311488 唯一一句实现说明：
//      "the bright colors wouldn't let me get away with a monochrome reflection,
//       so I had to figure out this somewhat abstract flat colored mid point."
//      → 中间色不是 hi/lo 的线性插值，而是「保住饱和度、只压明度」的抽象中点。
//        3D 里没有"中间色"这个概念（顶点色 × 光照），所以我把这件事落成
//        **明度沿坡向连续变化**：k = 0.86 → 1.04，脊亮檐暗。等价于一条连续的颜色中点带，
//        而不是"每层交替明暗"（交替在实机上就是瓦楞铁皮，第 49 轮踩过）。
//   ② 画面里红顶靠**横向分带**读出坡向，带与带之间压一条近黑墨线
//      （f020: L<60 的像素占 3.64%、瓦层周期 12px）。
//      → 只给 4 个顶点做明度插值只能得到一片平滑渐变，读不出"层"。所以这里把
//        每个坡面**双线性细分成 BAND3D.subdiv × BAND3D.subdiv 格**，按每格中心高度
//        落在第几条带决定明度，带边界那一格压成墨线的暗度。这就是"横向分带"的几何版。
//   ③ 为什么 subdivision 是 4×4 而不是 16×16：77 个 h≥2 的格子 × 32 三角（4×4 拆成
//      16 个 quad = 32 tri）≈ +2.3k 三角，占全场景 10994 的 21%；再细一档就翻倍，
//      而 640px 的片子上一条带也才 12px，4×4 已经能把一条带铺到 2~3 格。
//
// 参数来源表（全部可追溯）
//   kEave/kRidge ← rooftileband.js bandColor(): 0.86 + 0.18*t
//   inkDarken    ← 墨线 rgb(58,28,34) 与背光面 rgb(154,16,26) 的明度比 ≈ 0.55
//   inkFrac      ← 墨线像素占比 3.64% / 一条带内的格数 → 取 0.12（一格宽的墨线）
//   bands        ← 坡长/带宽：640px 片子里一条带 12px、一整个坡约 60px → 5 条


export const BAND3D = Object.freeze({
  bands: 5,        // 一条坡上的带数（坡长 60px / 带 12px）
  subdiv: 4,       // 每边细分数（16 格 → 32 三角/坡面）
  kEave: 0.86,     // 檐口（t=0）
  kRidge: 1.04,    // 屋脊（t=1）
  inkDarken: 0.55, // 带边界那一格的压暗比（墨线 / 背光面）
  inkFrac: 0.12,   // 一格宽 ÷ 一条带 = 墨线占比
  minSlope: 1e-3,  // 高差小于这个数就当作平顶，不做分带
});

/** 坡面四角的高差范围；returns {yMin,yMax,slope} */
export function heightRange(corners) {
  let yMin = Infinity;
  let yMax = -Infinity;
  for (const c of corners) {
    if (c[1] < yMin) yMin = c[1];
    if (c[1] > yMax) yMax = c[1];
  }
  return { yMin, yMax, slope: yMax - yMin };
}

/**
 * 一格的明度系数。
 * t=0 在檐口、t=1 在屋脊；带边界（t*bands 的小数部分 < inkFrac）压成墨线。
 * @returns {{k:number, ink:boolean, band:number}}
 */
export function bandShade(t, o = BAND3D) {
  const bands = o.bands ?? BAND3D.bands;
  const kk = o.kEave ?? BAND3D.kEave;
  const kr = o.kRidge ?? BAND3D.kRidge;
  const clamped = Math.max(0, Math.min(1, t));
  let k = kk + (kr - kk) * clamped;
  const pos = clamped * bands;
  const frac = pos - Math.floor(pos);
  const ink = frac < (o.inkFrac ?? BAND3D.inkFrac);
  if (ink) k *= o.inkDarken ?? BAND3D.inkDarken;
  return { k, ink, band: Math.min(bands - 1, Math.floor(pos)) };
}

/** 双线性取点，与 mesh.js 里 quad(a,b,c,d) 的 a-b / d-c 走向一致 */
function bilinear(a, b, c, d, u, v) {
  const top = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
  const bot = [d[0] + (c[0] - d[0]) * u, d[1] + (c[1] - d[1]) * u, d[2] + (c[2] - d[2]) * u];
  return [
    top[0] + (bot[0] - top[0]) * v,
    top[1] + (bot[1] - top[1]) * v,
    top[2] + (bot[2] - top[2]) * v,
  ];
}

/**
 * 把一个坡面 quad 画成「分带 + 墨线」。
 *
 * @param {(a,b,c,d,color,shades)=>void} quad  mesh.js 里的 quad 原语
 * @param {number[][]} corners  4 个 [x,y,z]，顺序与 quad 的 a,b,c,d 相同
 * @param {{r,g,b}} color       THREE.Color（quad 要的是 .r/.g/.b）
 * @param {{shade?:number, level?:number, enabled?:boolean, bands?:number}} opts
 * @returns {number} 实际写进去的 quad 数（给统计用）
 */
export function emitBandedRoof(quad, corners, color, opts = {}) {
  const base = opts.shade ?? 1;
  const level = opts.level ?? 0.5;
  const enabled = opts.enabled !== false;
  const n = Math.max(1, Math.min(8, opts.subdiv ?? BAND3D.subdiv));
  const { slope } = heightRange(corners);

  // 平顶（整格的四个角同高）：分带没有意义，保持原来的一片色，别把平屋顶画成百叶。
  if (!enabled || slope < (opts.minSlope ?? BAND3D.minSlope) * level) {
    quad(corners[0], corners[1], corners[2], corners[3], color,
      [base, base, base, base]);
    return 1;
  }

  const { yMin } = heightRange(corners);
  const inv = 1 / slope;
  let written = 0;
  for (let i = 0; i < n; i++) {
    const u0 = i / n;
    const u1 = (i + 1) / n;
    for (let j = 0; j < n; j++) {
      const v0 = j / n;
      const v1 = (j + 1) / n;
      const p00 = bilinear(corners[0], corners[1], corners[2], corners[3], u0, v0);
      const p10 = bilinear(corners[0], corners[1], corners[2], corners[3], u1, v0);
      const p11 = bilinear(corners[0], corners[1], corners[2], corners[3], u1, v1);
      const p01 = bilinear(corners[0], corners[1], corners[2], corners[3], u0, v1);
      const midY = (p00[1] + p10[1] + p11[1] + p01[1]) / 4;
      const t = (midY - yMin) * inv;
      const { k } = bandShade(t, { bands: opts.bands ?? BAND3D.bands });
      const s = base * k;
      quad(p00, p10, p11, p01, color, [s, s, s, s]);
      written++;
    }
  }
  return written;
}

/** 坡面统计：给定 corners 与分带设置，打印每条带的 t 区间与明度，方便 lab 对照 */
export function bandProfile(corners, o = BAND3D) {
  const { slope } = heightRange(corners);
  const out = [];
  for (let b = 0; b < o.bands; b++) {
    const t0 = b / o.bands;
    const t1 = (b + 1) / o.bands;
    out.push({
      band: b,
      t: [+t0.toFixed(3), +t1.toFixed(3)],
      k: [+(o.kEave + (o.kRidge - o.kEave) * ((t0 + t1) / 2)).toFixed(3)],
      height: [+(t0 * slope).toFixed(3), +(t1 * slope).toFixed(3)],
    });
  }
  return out;
}

/* ------------------------------------------------------------------ *
 * townmesh.js 走的是另一条路：屋顶不是 quad，是「檐环 c[4] + 边中点 m[4]
 * + 顶点 ctr」拼出来的 8 个三角。那里不能整块细分（会把轮廓切掉），
 * 只能**沿高度方向把三角切成厚板**，轮廓保持不变。
 * ------------------------------------------------------------------ */

/** 带切点表：返回 [{a,b,ink}]，ink=true 的那层就是瓦缝墨线 */
export function bandCuts(bands = BAND3D.bands, inkFrac = BAND3D.inkFrac) {
  // inkFrac 是「一条带里墨线占的比例」（实测 1.2px / 12px = 0.10~0.12），
  // 换算成 t 要再除以带数：一条带的 t 宽度是 1/bands。
  const inkT = inkFrac / bands;
  const cuts = [0];
  for (let k = 1; k < bands; k++) {
    const bk = k / bands;
    cuts.push(Math.max(0, bk - inkT / 2), Math.min(1, bk + inkT / 2));
  }
  cuts.push(1);
  const out = [];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const a = cuts[i];
    const b = cuts[i + 1];
    if (b - a < 1e-6) continue;
    // 墨线层就是被两条切点夹出来的那层窄板：宽度 ≈ inkFrac/bands
    const ink = b - a <= (inkFrac / bands) * 1.5 + 1e-9;
    out.push({ a, b, ink });
  }
  return out;
}

// 切点表本来每个三角都重算一次（每个屋顶格 8 个三角 × 77 格 ≈ 600 次/重建，
// 每次都新建两个数组）。参数只有 (bands, inkFrac) 两个整数级常量 → 直接缓存。
let _cutKey = '';
let _cutCache = null;
function cutTable(bands, inkFrac) {
  const key = bands + '|' + inkFrac;
  if (key !== _cutKey) { _cutCache = bandCuts(bands, inkFrac); _cutKey = key; }
  return _cutCache;
}

/**
 * 多边形按 t 半平面裁剪（Sutherland–Hodgman）。
 * 必须**两次**裁剪（先切下界再切上界）：一次循环里同时处理两条边界时，
 * 一条边同时穿过两条边界只补一个交点，面积会凭空少掉一半 —— 第 50 轮踩过，
 * 屋顶整片消失就是这么来的。
 */
function clipHalf(pts, ts, bound, keepAbove) {
  const inner = (t) => (keepAbove ? t >= bound - 1e-9 : t <= bound + 1e-9);
  const outP = [];
  const outT = [];
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    const ti = ts[i];
    const tj = ts[j];
    const pi = pts[i];
    const pj = pts[j];
    const ii = inner(ti);
    const ij = inner(tj);
    if (ii) { outP.push(pi); outT.push(ti); }
    if (ii !== ij) {
      const d = tj - ti;
      if (Math.abs(d) > 1e-12) {
        const s = (bound - ti) / d;
        if (s > 1e-9 && s < 1 - 1e-9) {
          outP.push([pi[0] + (pj[0] - pi[0]) * s, pi[1] + (pj[1] - pi[1]) * s, pi[2] + (pj[2] - pi[2]) * s]);
          outT.push(bound);
        }
      }
    }
  }
  return { pts: outP, ts: outT };
}

/** 三角 → 夹在 [lo,hi] 之间的凸多边形 */
function clipByT(pts, ts, lo, hi) {
  const low = clipHalf(pts, ts, lo, true);
  if (low.pts.length < 3) return low;
  return clipHalf(low.pts, low.ts, hi, false);
}

/**
 * 把「檐环 → 顶点」这一个三角沿高度切成带。
 *
 * @param {(a,b,c,dir,color,s0,s1,s2)=>void} tri  townmesh 的三角原语
 * @param {number[][]} verts  3 个 [x,y,z]
 * @param {number[]} ts       3 个顶点各自的归一化高度 0..1
 * @param {number[]} dir      面朝向（UPV 之类）
 * @param {{r,g,b}} color
 * @param {number} shade      这一格的基础明度（含 mosaic）
 * @returns {number} 写入的三角数
 */
export function emitBandedTri(tri, verts, ts, dir, color, shade, opts = {}) {
  const bands = opts.bands ?? BAND3D.bands;
  const inkFrac = opts.inkFrac ?? BAND3D.inkFrac;
  const kMin = Math.min(...ts);
  const kMax = Math.max(...ts);
  // 几乎水平的一片：不切，保持原样（切了也看不出带，只是徒增三角）
  if (kMax - kMin < 1 / (bands * 6)) {
    tri(verts[0], verts[1], verts[2], dir, color, shade);
    return 1;
  }
  const slabs = cutTable(bands, inkFrac);
  let written = 0;
  for (let si = 0; si < slabs.length; si++) {
    const slab = slabs[si];
    if (slab.b <= kMin || slab.a >= kMax) continue;
    // 快路：整块三角都在这一层里 → 不用裁剪，直接发这个三角。
    // 屋顶三角大多只跨 1–2 条带（一条带 = 1/5 坡长），这条分支吃掉一半以上的裁剪调用。
    const inside = slab.a <= kMin + 1e-9 && slab.b >= kMax - 1e-9;
    const tMid = (slab.a + slab.b) / 2;
    // 墨线只由这层窄板决定（bandShade 的 inkFrac 关掉），否则同一层会被压暗两次
    const { k } = bandShade(tMid, { bands, inkFrac: -1 });
    const s = shade * k * (slab.ink ? (opts.inkDarken ?? BAND3D.inkDarken) : 1);
    if (inside) {
      tri(verts[0], verts[1], verts[2], dir, color, s, s, s);
      written++;
      continue;
    }
    const cut = clipByT(verts, ts, Math.max(slab.a, kMin), Math.min(slab.b, kMax));
    if (cut.pts.length < 3) continue;
    const p = cut.pts;
    if (p.length === 3) { tri(p[0], p[1], p[2], dir, color, s, s, s); written++; continue; }
    for (let i = 1; i + 1 < p.length; i++) {
      tri(p[0], p[i], p[i + 1], dir, color, s, s, s);
      written++;
    }
  }
  return written || (tri(verts[0], verts[1], verts[2], dir, color, shade), 1);
}

/** 与 2D 版对照用：把 flatMid() 的结果按同样 k 区间铺开，验证"抽象中点"没丢饱和度 */
export function midRamp(t = 0.5) {
  const m = flatMid(ROOF.hi, ROOF.lo, t);
  return m;
}
