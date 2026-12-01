// 第 61 批迁入（node 测试 + 浏览器冒烟）：原版 REACode src/hitfx.js → R src/badnorth/hit-fx.js；量测常量与实现逐字保留，R 侧接线见 MODULE-REFACTOR-STATUS.md。
/**
 * hitfx.js — 战斗反馈两件套：整队受击闪红（flat red flash）+ 命中白尘团（dust puff）
 *
 * ── 原文 ─────────────────────────────────────────────────────────────────
 *   1092709665199345664（2019-02-05）：  "k-pow !!"
 *   870558914345041921（2017-06-02）：  "I think we've all had days like this"
 *
 *   两条都**没有一个字的技术描述**。所以这一整个模块是从画面反解的，
 *   而且反解出来的两个效果刚好是同一套战斗反馈的两半：
 *     · 打中的那一瞬间，**整队**（连盾牌、连旗）一起变成纯红 —— 不是受击的那个人，
 *       是整队一起，而且没有任何淡入；
 *     · 同一瞬间在命中点炸出一团**白色圆瓣尘团**，0.5s 内长到 1.5 倍然后消失。
 *
 * ── 帧实测 A：闪红（1092709665199345664，420²，24 帧 / 1.655s）────────────
 *   取一队人的包围盒 (205,58)-(300,155) 逐帧统计"红像素占比"：
 *     f000–f008（0.03–0.36s）  52.02%   ← **八帧一模一样**（连均值 RGB 都只差 0.1）
 *     f009（0.72s）            29.05%
 *     f010（0.79s）             4.12%
 *     f012（0.94s）             0.42%  → 之后归零
 *   ⇒ 时间轴：**没有淡入**（第一帧就是满值），满值保持 ≥0.36s，
 *     0.36→0.79s 之间指数式掉到 0。包络按这个反推：
 *       amt(t) = 1 (t≤0.36) ； amt(t) = (1 - (t-0.36)/0.43)^0.7 (t>0.36)
 *     代入 t=0.72 → 0.28，和量到的 29.05% 对上（这是唯一一个"验回来"的数）。
 *   闪红颜色（在"变红的像素"上取分位，n=4252）：
 *     H 中位 **6.1°**（片子的红是偏橙的红，不是 #ff0000 的 0°）
 *     S 中位 **0.60**
 *     R p5/p50/p95 = **166 / 228 / 255**
 *     G             = **50 / 90 / 130**
 *     B             = **37 / 75 / 113**
 *   ⇒ 颜色不是"换成固定色"，而是"保留明暗：亮的更亮、暗的更暗"。
 *     三个通道的分位跨度不同（R 跨 89、G 跨 80、B 跨 76）说明是**按亮度比例**推的。
 *   覆盖：包围盒里 61.9% 的像素改了颜色，且**改的都是人物本身**（连盾面、连旗一起），
 *     山体阴影没变 → 效果作用在"队伍子网格"上，不是全屏后处理。
 *
 * ── 帧实测 B：白尘团（870558914345041921，420²）──────────────────────────
 *   命中区 (250,150)-(360,232) 里取"近白"像素（三通道都 >215）：
 *     t=0.02s  27×26 px   fill 0.03（刚出现，还没成形）
 *     t=0.21s  28×32      fill 0.25
 *     t=0.36s  32×45      fill 0.19
 *     t=0.44s  35×52      fill 0.30
 *     t=0.46s  40×37      **fill 0.44** ← 最大
 *     t=0.51s  34×52      fill 0.15（开始散）
 *     t=0.58s  21×21      fill 0.56（只剩核心）
 *   ⇒ 直径 **27 → 40 px（1.48×）**，寿命 **≈0.50s**，全程 fill 0.15–0.44。
 *     fill 远低于 0.785（实心圆）说明它**不是一张圆贴图**，是一簇互相咬住的圆瓣：
 *     圆瓣并起来中间会留缺口，这正是 fill 只有 0.3 的原因，也是"烟"的观感来源。
 *   放大看（combat_f006，7×）：边缘是**软的**（没有线稿、没有描边），
 *     而同一帧里的人物是有黑描边的 —— 说明尘团是单独的 additive/normal 半透明层。
 *
 * ── 踩过的坑 ─────────────────────────────────────────────────────────────
 *   · 先按"红像素包围盒"判寿命会判错：红像素在两帧之间会**平移**（队伍在走路），
 *     包围盒跟着动，面积却是恒定的。必须先固定窗口再统计。
 *   · 白尘团阈值取 232（纯白）时整团只剩核心，量出的直径只有 12px；
 *     取 215 才是片的真实外沿（软边让最外圈掉到 215 左右）。
 *   · 尘团如果画成"一个圆 + 模糊"，fill 会是 0.7+，一眼就能看出不像；
 *     必须是 **n 个圆瓣**，且圆瓣中心落在 0.45R 的环上。
 */

/** 闪红：颜色与包络。targets 是片子量到的分位，lab 拿它做 A/B。 */
export const FLASH = {
  hue: 6.1,            // 度
  sat: 0.60,
  hold: 0.36,          // 满值保持（s）
  tail: 0.43,          // 满值之后到归零的时长（s）
  tailPow: 0.7,
  // 通道基准（k=1 时的值）与"随亮度变化的速度"
  base: { r: 233, g: 90, b: 75 },
  spread: { r: 0.35, g: 0.55, b: 0.65 },
  // k 的分母。唯一一个自由参数：标定目标是「渲染出来的分位 = 片子量到的分位」，
  // 而不是从片子里反解出来的（闪红前的人物已经走位，采不到同一批像素）。
  refLuma: 0.36,
  targets: { r: [166, 228, 255], g: [50, 90, 130], b: [37, 75, 113], cover: 0.619, flatHold: 0.36, at072: 0.28 },
};

const clamp255 = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);

/** 队伍像素的亮度（rec709）。 */
export function luma(r, g, b) {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/**
 * 把一格基础色变成"受击红"。
 * 关键：**不是 lerp 到一个固定色**，而是按该像素的亮度相对 refLuma 的比例
 * 分别放大三个通道 —— 这样亮面更亮、暗面更暗，和片子里 R 跨 89 / G 跨 80 的分布一致。
 */
export function flashTint(r, g, b, amt = 1) {
  const k = luma(r, g, b) / FLASH.refLuma;
  const out = [];
  for (const [ch, key] of [[r, 'r'], [g, 'g'], [b, 'b']]) {
    const base = FLASH.base[key];
    const sp = FLASH.spread[key];
    const targetCh = clamp255(base * (1 + sp * (k - 1)));
    out.push(clamp255(ch + (targetCh - ch) * amt));
  }
  return out;
}

/** 闪红包络：0 = 不生效，1 = 满值。t 单位秒。 */
export function flashAmount(t) {
  if (t <= FLASH.hold) return 1;
  const u = (t - FLASH.hold) / FLASH.tail;
  if (u >= 1) return 0;
  return Math.pow(1 - u, FLASH.tailPow);
}

/* ─────────────────────────────────────────────────────────────────────────── */

/** 白尘团：几何与时间。直径 27→40px 是 420² 画幅下的读数。 */
export const DUST = {
  // d0/d1 是**包围盒**边长，不是 2R —— 片子里能直接量的就是包围盒。
  // bboxPerR 是"包围盒 / 圆瓣环半径"的经验系数（环 0.52R + 瓣 0.36R → 1.76R），
  // 用它把包围盒换算成画图用的 R。
  d0: 27, d1: 40, bboxPerR: 1.55,
  life: 0.50,
  lobes: 8,             // 总圆瓣数（分给下面 clumps 团）
  clumps: 2,            // 竖向错开的两团（f007 的 34×52 逼出来的）
  // ringR 越大、lobeR 越小 → 瓣之间缺口越大 → fill 越低。
  // 这组值是把 fill 从 0.70（像一张圆贴图）压到 0.30 量出来的
  ringR: 0.52,          // 圆瓣中心所在的环半径 / 当前半径
  lobeR: 0.36,          // 单个圆瓣半径 / 当前半径
  soft: 0.40,           // 软边宽度 / 圆瓣半径
  targets: { d0: 27, d1: 40, life: 0.50, fill: [0.30, 0.44] },
};

/** 尘团当前直径（px）。t 超过寿命返回 0。 */
export function dustDiameter(t) {
  if (t <= 0 || t >= DUST.life) return 0;
  const u = t / DUST.life;
  // 片子是"先慢后快"：0.21s 时 28px、0.46s 时 40px → 用 u^1.6 能对上
  return DUST.d0 + (DUST.d1 - DUST.d0) * Math.pow(u, 1.6);
}

/**
 * 画一团命中白尘。
 * scale 是"当前画布 / 420"的换算（lab 里 1:1 就是 1）。
 */
export function drawDustPuff(ctx, cx, cy, t, opts = {}) {
  const d = dustDiameter(t);
  if (!d) return null;
  const scale = opts.scale ?? 1;
  const R = (d / DUST.bboxPerR) * scale;
  // 淡出只在最后 45% 发生：片子 0.46s 时是最白的一帧，早淡就把"峰值"弄丢了
  const u = t / DUST.life;
  const alpha = opts.alpha ?? (u < 0.95 ? 1 : Math.max(0, 1 - (u - 0.95) / 0.05));
  const n = opts.lobes ?? DUST.lobes;
  const seed = opts.seed ?? 3;

  ctx.save();
  ctx.globalAlpha = alpha;
  // ★ 片子里的尘团其实**不止一团**：f007 的 bbox 是 34×52（很瘦很高），
  //   单团做不到这个比例。所以这里画 2 团、竖向错开 0.45R —— 两团之间那条缝
  //   同时也是 fill 掉到 0.44 的原因（单团怎么调都只有 0.6+）。
  const clumps = opts.clumps ?? DUST.clumps;
  const drawLobeSet = (ox, oy, rScale, phase, count) => {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + phase;
    // 半径与相位带确定性抖动（用 i 和 seed 推，不要 Math.random，否则每帧都在跳）
    const jr = 1 + 0.16 * Math.sin(i * 2.3 + seed);
    const rr = R * DUST.ringR * jr * rScale;
    const lx = cx + ox + Math.cos(a) * rr;
    const ly = cy + oy + Math.sin(a) * rr * 0.86;   // 略扁：片子宽高比 ~1.1–1.3
    const lr = R * DUST.lobeR * rScale * (0.85 + 0.25 * Math.sin(i * 1.7 + seed * 0.5));
    const g = ctx.createRadialGradient(lx, ly, lr * (1 - DUST.soft), lx, ly, lr);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(1 - DUST.soft, 'rgba(255,255,255,0.95)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0, Math.PI * 2);
    ctx.fill();
  }
  };
  const per = Math.max(3, Math.round(n / clumps));
  for (let c = 0; c < clumps; c++) {
    const oy = (c - (clumps - 1) / 2) * R * 0.45;
    const ox = (c % 2 ? 1 : -1) * R * 0.10;
    drawLobeSet(ox, oy, c === 0 ? 1 : 0.86, (seed % 7) * 0.21 + c * 0.7, per);
  }
  // 核心：一片更实的白，保证 fill 落在 0.30–0.44 而不是纯圆
  const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.20);
  cg.addColorStop(0, 'rgba(255,255,255,0.95)');
  cg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.20, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return { d, R, alpha };
}

/**
 * 一次性把两个效果套到同一队人上（lab 用；engine 里接的是 mesh 的顶点色）。
 * units: [{x,y,r,base:[r,g,b]}]，t 是命中后经过的秒数。
 */
export function applyHit(ctx, units, cx, cy, t, opts = {}) {
  const amt = flashAmount(t);
  const out = [];
  for (const u of units) {
    if (amt > 0) {
      const c = flashTint(u.base[0], u.base[1], u.base[2], amt);
      ctx.fillStyle = `rgb(${c.map(Math.round).join(',')})`;
      out.push(c);
    } else {
      ctx.fillStyle = `rgb(${u.base.join(',')})`;
      out.push(u.base);
    }
    ctx.beginPath();
    ctx.arc(u.x, u.y, u.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(10,12,18,0.85)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  const puff = drawDustPuff(ctx, cx, cy, t, opts);
  return { amt, puff };
}

/** 一队人的缩样（币色取自片子：深蓝衣 + 铁盔 + 棕盾）。 */
export const DEMO_UNITS = [
  { x: 0, y: 0, r: 5, base: [40, 52, 70] },     // 阴影面
  { x: 11, y: 2, r: 5, base: [92, 74, 58] },    // 棕盾
  { x: -11, y: 3, r: 5, base: [70, 86, 110] },  // 深蓝衣
  { x: 5, y: 12, r: 5, base: [168, 166, 160] }, // 铁盔（接近满值）
  { x: -6, y: 13, r: 5, base: [92, 74, 58] },
  { x: 16, y: 12, r: 5, base: [70, 86, 110] },
  { x: -17, y: 13, r: 5, base: [120, 116, 108] },
];
