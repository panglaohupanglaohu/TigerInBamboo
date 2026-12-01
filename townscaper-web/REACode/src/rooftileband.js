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
