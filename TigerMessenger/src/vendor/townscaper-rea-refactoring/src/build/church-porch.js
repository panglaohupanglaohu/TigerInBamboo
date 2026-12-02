// 第 61 批迁入（node 测试 + 浏览器冒烟）：原版 REACode src/churchporch.js → R src/build/church-porch.js；量测常量与实现逐字保留，R 侧接线见 MODULE-REFACTOR-STATUS.md。
/**
 * churchporch.js — 教堂门廊：有真实进深的拱形凹龛 + 扇形窗双开门 + 石缝
 *
 * ── 原文 ─────────────────────────────────────────────────────────────────
 *   1275089608758484992（2020-06-22）：
 *     "It has not escaped some of you that I have yet to release Townscaper. I have an
 *      important (secret) business thing to consider, and instead of making a decision
 *      I've been making church doors and ladders."
 *
 *   这条没有一句技术描述 —— 只有"我在做教堂门和梯子"。所以它完全是画面活儿：
 *   唯一能反解的就是**门廊在屏幕上的比例**。同一天的姊妹帖给了关键线索（1205422438437273601）：
 *     "For doors and windows, I use some stencil buffer shenanigans to punch holes in the
 *      zbuffer."
 *   这句很重要：门不是贴片，是**在 z-buffer 上打洞** → 门上必须有真实进深能透进去。
 *   所以下面 "flat decal" 那个 A/B 不是审美选择，是**错的**：
 *   平面贴片在正对镜头时和真凹龛一模一样，一旦视角一转就塌。
 *
 * ── 帧实测（512², f023 = 2.018s，门廊已完全长成）──────────────────────
 *   用 4× 最近邻放大 + 20px 网格逐点读坐标（grid_church.png，可复算）：
 *
 *     门廊外轮廓     x 172 → 270   →  宽 **96 px**
 *                    y 194（拱顶）→ 370（落地） →  高 **176 px**
 *                   ⇒ 宽高比 **0.545**
 *     拱顶→起拱线    y 194 → 232   →  矢高 **38 px**，半宽 48 px
 *                   ⇒ 矢高/半宽 = **0.79**
 *     拱肩内退带     左侧可见带宽 **10~12 px** → 进深 ≈ 0.11 × 96 ≈ **10.6 px**
 *     门洞           x 205 → 250（宽 **45**），y 300 → 368（高 **68**）
 *                   ⇒ 门占龛宽 **47%**，门自身 45:68 = **0.66**
 *     扇形窗         门顶上为半圆头，横档（transom）在 y≈332，
 *                   放射状窗棂**可见 7 根**（+ 两侧各半格）
 *     石缝           y ≈ 250 / 275 / 300 / 325 / 350 → 间距 **25 px**
 *                   ⇒ 缝距 = **0.26 × 龛宽**；砌块长 ~40 px（横缝上可见竖缝间隔）
 *     台阶           3 级，每级 ≈ **12 px**
 *     栏杆           黑色，高 ≈ 40 px，2 根立柱，立在台阶左侧
 *
 *   ★ "0.79" 这个数是本模块唯一能反解 3D 的地方，但**必须带假设**：
 *     正圆拱在正交投影下，屏幕上的 矢高/半宽 = cos(pitch) / cos(yaw)。
 *       · 若这门廊几乎正对镜头（yaw≈0）→ cos(pitch) = 0.79 → pitch ≈ **37.8°**
 *       · 若是 Townscaper 常见的 45° 角（yaw=45°）→ cos(pitch) = 0.79×0.707=0.559
 *         → pitch ≈ **56.0°**
 *     片子拍的是**几乎正对的一面**（侧墙只露一条边），所以取 37.8° 那一支；
 *     但这是**假设不是测量**，lab 里把两支都画出来对照。
 *
 * ── 亮度阶梯（A/B 的基准，f023 区域均值，sRGB）──────────────────────────
 *     外墙面  rgb(251,248,234)  L 247.3   ← 基准 1.00
 *     拱内上部 rgb(214,208,198)  L 208.7   ← 0.84
 *     拱内右侧 rgb(192,192,184)  L 191.1   ← 0.77  ★ 右侧比左侧暗
 *     门板    rgb(143,151,153)  L 148.8   ← 0.60
 *     台阶石  rgb(106,120,127)  L 116.6   ← 0.47
 *     栏杆    rgb( 66, 82,100)  L  79.3   ← 0.32
 *   ★ 关键观察：龛内**右侧**（191）比**左侧**（225）暗 34 级。左侧那条亮的是
 *     **被照亮的拱肩内表面**，右侧是同一张内表面的背光端 —— 这正是"有进深"的证据。
 *     平面贴片做不出左亮右暗的单侧渐变，因为它没有可以做 N·L 的内表面。
 */

/** 片中实测（px，512² 画布） */
export const MEASURED = {
  pxPerUnit: 96,          // 龛宽 = 96px，当作 1 个"门廊宽"单位
  nicheW: 96,
  nicheH: 176,
  aspectWH: 0.545,        // 96/176
  riseOverHalf: 0.79,     // 38/48
  recessBand: 11,         // 左拱肩可见带宽 px
  recessRatio: 0.11,      // 11/96
  doorW: 45,
  doorH: 68,
  doorAspect: 0.66,
  doorOverNiche: 0.469,   // 45/96
  transomY: 332,
  fanMuntins: 7,
  coursePitch: 25,        // px
  coursePitchRatio: 0.26, // 25/96
  blockLen: 40,
  steps: 3,
  stepH: 12,
  railH: 40,
  railPosts: 2,
  lum: { wall: 247.3, nicheTop: 208.7, nicheRight: 191.1, door: 148.8, step: 116.6, rail: 79.3 },
  rgb: {
    wall: [251, 248, 234], nicheTop: [214, 208, 198], nicheRight: [192, 192, 184],
    door: [143, 151, 153], step: [106, 120, 127], rail: [66, 82, 100],
    glass: [171, 177, 170],
  },
};

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const mix = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
export const rgb = (c) => `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`;
export const lum = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];

/** 由屏幕上的 矢高/半宽 反解视角。yaw 是立面相对镜头的偏角（弧度）。 */
export function pitchFromRise(riseOverHalf = MEASURED.riseOverHalf, yaw = 0) {
  const c = riseOverHalf * Math.cos(yaw);
  return Math.acos(clamp(c, -1, 1));
}

/**
 * 半圆拱在正交投影下的屏幕形状：横向半宽 a，纵向矢高 b。
 * 3D 里 a3D = b3D（正圆），屏幕上 a = a3D·cos(yaw)，b = a3D·cos(pitch)。
 */
export function archScreen(widePx, pitch, yaw = 0) {
  const a3 = widePx / 2 / Math.cos(yaw);
  return { a: widePx / 2, b: a3 * Math.cos(pitch), a3d: a3 };
}

/**
 * 拱形凹龛的 2D 轮廓（屏幕坐标，原点在龛底中线，y 向上为正）。
 * 返回 { outer, inner } 两条路径：outer = 洞口，inner = 龛内底面（后退 recess 之后）。
 * 进深方向在屏幕上表现为**向内偏移 recess·sin(yaw)**，yaw→0 时偏移为 0，
 * 此时"有没有进深"只能靠左右亮度差看出来 —— 这就是为什么要给单侧渐变。
 */
export function porchOutline({ w = MEASURED.nicheW, h = MEASURED.nicheH, pitch = pitchFromRise(), yaw = 0, recess = MEASURED.recessRatio * MEASURED.nicheW } = {}) {
  const { a, b } = archScreen(w, pitch, yaw);
  const spring = h - b;               // 起拱线高度（从底算）
  const shift = recess * Math.sin(yaw); // 屏幕上可见的进深位移
  const arch = (cx, ay, s) => {
    const pts = [];
    const N = 28;
    for (let i = 0; i <= N; i++) {
      const t = Math.PI * (1 - i / N);
      pts.push([cx + s * a * Math.cos(t), ay + s * b * Math.sin(t)]);
    }
    return pts;
  };
  const outer = [[-a, 0], ...arch(0, spring, 1), [a, 0]];
  const inner = [[-a + shift, 0], ...arch(shift, spring, 1), [a + shift, 0]];
  return { outer, inner, spring, a, b, recess, shift, w, h };
}

/** 石缝：返回 N 条水平缝的 y 位置（底=0）。间距固定，缝对齐到龛底。 */
export function courses(h = MEASURED.nicheH, pitch = MEASURED.coursePitch) {
  const out = [];
  for (let y = pitch; y < h - 2; y += pitch) out.push(y);
  return out;
}

/** 每层砖的竖缝位置：错缝（running bond），隔层偏移半块 */
export function blockJoints(w, blockLen = MEASURED.blockLen, coursePitch = MEASURED.coursePitch, h = MEASURED.nicheH) {
  const rows = Math.max(1, Math.floor(h / coursePitch));
  const out = [];
  for (let r = 0; r < rows; r++) {
    const y = r * coursePitch;
    const off = (r % 2) * blockLen * 0.5;
    const xs = [];
    for (let x = -w / 2 + off + blockLen; x < w / 2 - 4; x += blockLen) xs.push(x);
    out.push({ y, xs, off });
  }
  return out;
}

/** 扇形窗：n 根放射窗棂 + 一根横档。返回线段（原点在门中线、横档处） */
export function fanlight(n = MEASURED.fanMuntins, halfW = 22, rise = 22) {
  const segs = [];
  segs.push({ kind: 'transom', x1: -halfW, y1: 0, x2: halfW, y2: 0 });
  for (let i = 0; i <= n; i++) {
    const t = Math.PI * (i / n);
    segs.push({ kind: 'spoke', x1: 0, y1: 0, x2: halfW * Math.cos(t), y2: rise * Math.sin(t) });
  }
  // 半圆头外框
  const arc = [];
  for (let i = 0; i <= 24; i++) {
    const t = Math.PI * (1 - i / 24);
    arc.push([halfW * Math.cos(t), rise * Math.sin(t)]);
  }
  segs.push({ kind: 'arc', pts: arc });
  return segs;
}

/**
 * 龛内表面的单侧亮度：左亮右暗，差 34 级（实测 225 → 191）。
 * 这不是"画个渐变"那么简单 —— 左端是 N·L>0 的受光内表面，右端背光，
 * 中间是余弦过渡，所以用 cos 而不是线性。s∈[0,1] 从左到右。
 */
export function soffitShade(s, leftLum = 225, rightLum = MEASURED.lum.nicheRight) {
  const t = 0.5 - 0.5 * Math.cos(Math.PI * clamp(s, 0, 1));
  return lerp(leftLum, rightLum, t);
}

/**
 * 画一个门廊。opts.flat=true 时画成平面贴片（错误示范），
 * opts.recess>0 时画真凹龛（左亮右暗自侧渐变 + 拱肩带）。
 * 返回 { nicheArea, doorArea, soffitLum: [左, 右] } 供 lab 读数。
 */
export function drawPorch(ctx, opts = {}) {
  const {
    cx = 0, baseY = 0, scale = 1,
    pitch = pitchFromRise(), yaw = 0,
    flat = false, recess = MEASURED.recessRatio * MEASURED.nicheW,
    showCourses = true, showDoor = true, showSteps = true,
  } = opts;
  const M = MEASURED;
  const w = M.nicheW * scale, h = M.nicheH * scale;
  const P = porchOutline({ w, h, pitch, yaw, recess: recess * scale });
  const y0 = baseY;
  const X = (x) => cx + x;
  const Y = (y) => y0 - y;

  // 1) 龛内：先铺右端暗色底，再叠左亮右暗的自侧渐变
  ctx.save();
  ctx.beginPath();
  P.outer.forEach(([x, y], i) => i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)));
  ctx.closePath();
  if (flat) {
    // 平面贴片：**轮廓必须和真凹龛一模一样**，只有内部不同 ——
    // 否则 A/B 比的是两件事（形状 + 明暗），结论就不干净了。
    // 整块一个色，左右同亮度，观察不到内表面。
    ctx.fillStyle = rgb(M.rgb.nicheTop);
    ctx.fill();
  } else {
    const g = ctx.createLinearGradient(X(-P.a), 0, X(P.a), 0);
    for (let i = 0; i <= 8; i++) {
      const s = i / 8, L = soffitShade(s);
      g.addColorStop(s, rgb([L, L * 0.985, L * 0.93]));
    }
    ctx.fillStyle = g;
    ctx.fill();
    // 拱肩内表面：被进深 cut 出来的那条带，亮度在 carve 之外再提一档
    const band = (recess * scale) * Math.sin(yaw || 0.16);
    if (band > 0.4) {
      ctx.save();
      ctx.clip();
      ctx.beginPath();
      ctx.moveTo(X(-P.a), Y(0));
      for (let i = 0; i <= 24; i++) {
        const t = Math.PI * (1 - i / 24);
        ctx.lineTo(X(-P.a + P.a * Math.cos(t)), Y(P.spring + P.b * Math.sin(t)));
      }
      ctx.lineTo(X(-P.a + band), Y(0));
      ctx.closePath();
      ctx.fillStyle = rgb(mix(M.rgb.nicheTop, [255, 255, 250], 0.45));
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();

  // 2) 石缝（只在龛内，且不越过门洞）
  if (showCourses) {
    ctx.save();
    ctx.beginPath();
    P.outer.forEach(([x, y], i) => i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)));
    ctx.closePath(); ctx.clip();
    ctx.strokeStyle = 'rgba(150,146,132,0.55)';
    ctx.lineWidth = Math.max(0.6, 0.9 * scale);
    for (const y of courses(h, M.coursePitch * scale)) {
      ctx.beginPath(); ctx.moveTo(X(-P.a), Y(y)); ctx.lineTo(X(P.a), Y(y)); ctx.stroke();
    }
    for (const row of blockJoints(P.a * 2, M.blockLen * scale, M.coursePitch * scale, h)) {
      for (const x of row.xs) {
        ctx.beginPath(); ctx.moveTo(X(x), Y(row.y)); ctx.lineTo(X(x), Y(row.y + M.coursePitch * scale)); ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 3) 门：双开 + 扇形窗
  let doorArea = 0;
  if (showDoor) {
    const dw = M.doorW * scale, dh = M.doorH * scale;
    const dx = X(-dw / 2), dy = Y(dh);
    // 门套
    ctx.fillStyle = rgb(mix(M.rgb.nicheTop, [255, 255, 255], 0.5));
    ctx.fillRect(dx - 2 * scale, dy - 2 * scale, dw + 4 * scale, dh + 4 * scale);
    // 门板
    ctx.fillStyle = rgb(M.rgb.door);
    ctx.fillRect(dx, dy, dw, dh);
    // 扇形窗（上半）
    const transom = (M.nicheH - M.transomY);
    const fh = dh - (M.nicheH - M.transomY) * 0;
    const halfW = dw / 2, rise = 10 * scale;
    ctx.save();
    ctx.fillStyle = rgb(M.rgb.glass);
    ctx.beginPath();
    ctx.moveTo(dx, Y(dh));
    ctx.lineTo(dx + dw, Y(dh));
    let rise2 = 0;
    for (let i = 0; i <= 20; i++) {
      const t = Math.PI * (i / 20);
      const px = dx + halfW + halfW * Math.cos(t);
      const py = Y(dh + rise * Math.sin(t));
      if (i === 0) { ctx.lineTo(px, py); } else { ctx.lineTo(px, py); }
      rise2 = rise;
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(120,132,132,0.85)';
    ctx.lineWidth = Math.max(0.5, 0.7 * scale);
    for (const s of fanlight(M.fanMuntins, halfW, rise)) {
      if (s.kind === 'spoke') {
        ctx.beginPath(); ctx.moveTo(dx + halfW + s.x1, Y(dh + s.y1));
        ctx.lineTo(dx + halfW + s.x2, Y(dh + s.y2)); ctx.stroke();
      } else if (s.kind === 'arc') {
        ctx.beginPath();
        s.pts.forEach(([x, y], i) => {
          const px = dx + halfW + x, py = Y(dh + y);
          i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        });
        ctx.stroke();
      }
    }
    ctx.restore();
    // 门扇中缝 + 2 列窗格
    ctx.strokeStyle = 'rgba(90,102,104,0.8)';
    ctx.beginPath(); ctx.moveTo(dx + dw / 2, dy); ctx.lineTo(dx + dw / 2, dy + dh * 0.62); ctx.stroke();
    for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) {
      ctx.fillStyle = 'rgba(206,214,208,0.75)';
      ctx.fillRect(dx + dw * (0.14 + c * 0.42), dy + dh * (0.30 + r * 0.11), dw * 0.28, dh * 0.07);
    }
    doorArea = dw * dh;
  }

  // 4) 台阶 + 栏杆
  if (showSteps) {
    for (let i = 0; i < M.steps; i++) {
      const sh = M.stepH * scale;
      const inset = (M.steps - i) * 3 * scale;
      ctx.fillStyle = rgb(mix(M.rgb.step, [255, 255, 255], i * 0.10));
      ctx.fillRect(X(-P.a + inset), Y(-i * sh), P.a * 2 - inset * 2, sh);
    }
    ctx.strokeStyle = rgb(M.rgb.rail);
    ctx.lineWidth = Math.max(1, 1.6 * scale);
    const rx = X(-P.a + 6 * scale), rh = M.railH * scale;
    ctx.beginPath(); ctx.moveTo(rx, Y(M.steps * M.stepH * scale));
    ctx.lineTo(rx + rh * 0.5, Y(M.steps * M.stepH * scale + rh)); ctx.stroke();
    for (const p of [0, 1]) {
      ctx.beginPath();
      ctx.moveTo(rx + rh * 0.5 * p, Y(M.steps * M.stepH * scale + rh * p));
      ctx.lineTo(rx + rh * 0.5 * p, Y(M.steps * M.stepH * scale + rh * p - 10 * scale));
      ctx.stroke();
    }
  }

  return { nicheArea: P.a * 2 * h, doorArea, soffit: [soffitShade(0), soffitShade(1)], P };
}

/** 龛内平均亮度 —— lab 用它和片子的 208.7 对账 */
export function nicheMeanLum(flat) {
  let s = 0, n = 0;
  for (let i = 0; i <= 40; i++) { s += flat ? MEASURED.lum.nicheTop : soffitShade(i / 40); n++; }
  return s / n;
}
