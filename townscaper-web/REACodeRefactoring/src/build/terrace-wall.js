// 第 61 批迁入（node 测试 + 浏览器冒烟）：原版 REACode src/terracewall.js → R src/build/terrace-wall.js；量测常量与实现逐字保留，R 侧接线见 MODULE-REFACTOR-STATUS.md。
/**
 * terracewall.js — 台地挡土墙：一级一级的矮墙 + 错缝砌块 + 台面上撒的深色石板
 *
 * ── 原文 ─────────────────────────────────────────────────────────────────
 *   1489193847422865410（2022-02-03）：**帖子无文字说明**。
 *   归类「仅展示」—— 但这片画面本身信息密度很高，能反解的东西不比有文字的那些少。
 *   所以本模块全部参数来自帧实测，没有一句原文可引用，注释里不编原文。
 *
 * ── 帧实测（512², f012 = 2.867s，镜头已定住）──────────────────────────
 *   4× 网格读坐标（grid_isl.png）：
 *     挡土墙正面高     y 402（压顶下沿）→ 452（被沙滩吃掉处）≈ **50 px**
 *     压顶（cap）厚    y 396 → 402  ≈ **6 px**，比墙面亮（见亮度阶梯）
 *     石缝间距         y ≈ 410 / 425 / 440 → **15 px**  ⇒ 缝距 = 0.30 × 墙高
 *     砌块长           **35~45 px**（≈ 0.28 × 墙高 …）→ running bond，隔层错半块
 *     散石板（台面上） 长约 **28 px**、宽约 **8 px** → 长宽比 **3.5**
 *                      两两不平行，yaw 散布在 ±35°，是**撒**的不是排的
 *     房子            宽 ≈ 190 px、高（含屋顶）≈ 145 px
 *     沙滩带宽          ≈ **20 px**（橙沙 → 米白的过渡带）
 *
 * ── 亮度阶梯（f012 逐点 5×5 均值，sRGB）────────────────────────────────
 *     沙地台面 rgb(255,183,115)  L 196.8   ← 最亮：朝上的面吃满天光
 *     压顶     rgb(188,162,137)  L 166.9   ← 0.85
 *     墙面     rgb(130,124,118)  L 125.1   ← 0.64
 *     散石板   rgb( 72, 77, 90)  L  79.0   ← 0.40  ★ 比墙面还暗
 *   ★ 石板比挡土墙还暗，这条是反直觉的，也是本模块最值钱的一条：
 *     它不是"石头就灰"，而是**贴地放置的深色平片**——朝上的面却比竖直的墙面暗，
 *     说明这些不是石料而是**深色地衣/阴影补丁/苔**一类的东西（或者干脆是 AO 贴花）。
 *     初版实现按"石头应该是灰白"画的，一上画面就和沙地糊在一起（对比度只有 0.09），
 *     改成深板后对比度 0.57。lab 里 A/B 就是复现这个翻车。
 */

export const MEASURED = {
  wallH: 50,            // px，挡土墙正面高
  capH: 6,              // px，压顶厚
  coursePitch: 15,      // px，石缝间距
  courseRatio: 0.30,    // 15/50
  blockLen: 40,         // px
  slabLen: 28,
  slabWid: 8,
  slabAspect: 3.5,      // 28/8
  slabYawSpread: 35,    // ±度
  beachW: 20,
  houseW: 190,
  houseH: 145,
  lum: { sand: 196.8, cap: 166.9, wall: 125.1, slab: 79.0 },
  rgb: { sand: [255, 183, 115], cap: [188, 162, 137], wall: [130, 124, 118], slab: [72, 77, 90] },
};

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const rgbOf = (c) => `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`;
export const lumOf = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];

/** 确定性伪随机：同一个 seed 每次画出来一样，方便截图对账 */
export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

/**
 * 挡土墙的砌缝：返回每条横缝的 y（从墙顶往下 0 起算）与每条竖缝。
 * 错缝（running bond）：奇数层向右偏半块 —— 帧里能直接看到隔层竖缝不对齐。
 */
export function wallCourses(h = MEASURED.wallH, pitch = MEASURED.coursePitch, blockLen = MEASURED.blockLen, len = 400) {
  const rows = [];
  for (let y = pitch; y < h - 1; y += pitch) rows.push({ y, joints: [] });
  // 竖缝按层：层号 = 从上往下数
  const nRows = Math.ceil(h / pitch);
  for (let r = 0; r < nRows; r++) {
    const yTop = r * pitch;
    const off = (r % 2) * blockLen * 0.5;
    const xs = [];
    for (let x = off; x < len; x += blockLen) xs.push(x);
    rows.push({ y: yTop, xs, off, top: true });
  }
  return rows.filter(r => r.top === undefined || r.joints);
}

/**
 * 一段挡土墙的轮廓：正面（竖直，**挂在台地边缘下方**）+ 压顶（边缘那条 6px 的亮带）。
 * pts 是台地边缘在屏幕上的走向，按折线逐段生成。
 *
 * ★ 第一版把墙画在台面**上方**（y-h），结果是一道横在沙地中间灰条 ——
 *   挡土墙是"把土挡住"，可见面一定在边缘**下方**，压顶就在边缘线上。
 *   这个错在 lab 截图里一眼就看出来了（墙浮在台面中间），已改成 +h。
 */
export function wallFaces(path, { h = MEASURED.wallH, capH = MEASURED.capH, capDepth = 0 } = {}) {
  const faces = [];
  for (let i = 0; i < path.length - 1; i++) {
    const [x1, y1] = path[i], [x2, y2] = path[i + 1];
    const dx = x2 - x1, dy = y2 - y1;
    const L = Math.hypot(dx, dy) || 1;
    const nx = -dy / L, ny = dx / L;          // 屏幕上"朝外"的偏移方向
    faces.push({
      i,
      face: [[x1, y1], [x2, y2], [x2, y2 + h], [x1, y1 + h]],
      cap: [[x1, y1 - capH], [x2, y2 - capH], [x2 + nx * capDepth, y2 - capH + ny * capDepth], [x1 + nx * capDepth, y1 - capH + ny * capDepth]],
      capEdge: [[x1, y1], [x2, y2], [x2, y2 + capH], [x1, y1 + capH]],
      len: L, dir: Math.atan2(dy, dx),
    });
  }
  return faces;
}

/**
 * 台面上的散石板：长宽比 3.5、yaw ±35°、互不重叠优先。
 * 帧里是"撒"的：密度不高（这块台面约 10~14 片），而且**顺着台地长边走**的那几片
 * 和垂直于长边的混在一起 —— 所以 yaw 用 world-ish 均匀分布再加一点沿路偏置。
 */
export function scatterSlabs(region, { count = 12, seed = 7, aspect = MEASURED.slabAspect, yawSpread = MEASURED.slabYawSpread } = {}) {
  const R = rng(seed);
  const out = [];
  let guard = 0;
  while (out.length < count && guard++ < count * 40) {
    const x = lerp(region.x0, region.x1, R());
    const y = lerp(region.y0, region.y1, R());
    const len = 22 + R() * 14;                 // 22~36，均值≈28（实测 28）
    const wid = len / aspect;
    const yaw = (R() * 2 - 1) * yawSpread * Math.PI / 180;
    let ok = true;
    for (const s of out) if (Math.hypot(s.x - x, s.y - y) < 12) { ok = false; break; }
    if (!ok) continue;
    out.push({ x, y, len, wid, yaw });
  }
  return out;
}

/** 石板画成平行四边形（俯视 + 斜投影下就是被压扁的矩形） */
export function slabQuad(s, squash = 0.45) {
  const c = Math.cos(s.yaw), n = Math.sin(s.yaw);
  const hx = s.len / 2, hy = s.wid / 2 * squash;
  const pts = [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]];
  return pts.map(([u, v]) => [s.x + u * c - v * n, s.y + u * n + v * c]);
}

/**
 * 画一整片台地：沙面 + 挡土墙（带砌缝/压顶）+ 散石板 + 沙滩带。
 * opts.slabStyle: 'stone'（错：灰白）| 'dark'（对：深板）
 * 返回读数供 lab 对账：{ slabContrast, courseCount, slabCount }
 */
export function drawTerrace(ctx, opts = {}) {
  const {
    x = 0, y = 0, w = 340, h = 200, seed = 7, count = 12,
    slabStyle = 'dark', showCourses = true, showCap = true, beach = MEASURED.beachW,
  } = opts;
  const M = MEASURED;

  // 沙滩带（先画，垫在最外圈）
  ctx.fillStyle = rgbOf([247, 226, 193]);
  ctx.fillRect(x - beach, y - beach, w + beach * 2, h + beach * 2);

  // 沙地台面
  ctx.fillStyle = rgbOf(M.rgb.sand);
  ctx.fillRect(x, y, w, h);

  // 台地边缘的挡土墙：底边 + 右边（斜投影下看得到的两面）
  // 只画正对的那一面。右立面用"+h 向下"这套近似会糊在一起 ——
  // 侧面要看得到必须沿边缘法线斜着挤，那是另一件事，不在这一片画面里。
  const front = wallFaces([[x, y + h], [x + w, y + h]], { h: 50, capH: 6, capDepth: 0 });
  for (const f of front) {
    // 正面
    ctx.fillStyle = rgbOf(M.rgb.wall);
    ctx.beginPath();
    f.face.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
    ctx.closePath(); ctx.fill();
    // 砌缝
    if (showCourses) {
      ctx.save();
      ctx.beginPath();
      f.face.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
      ctx.closePath(); ctx.clip();
      ctx.strokeStyle = 'rgba(70,72,70,0.45)';
      ctx.lineWidth = 1;
      for (let yy = M.coursePitch; yy < 50; yy += M.coursePitch) {
        ctx.beginPath();
        ctx.moveTo(f.face[0][0], f.face[0][1] + yy);
        ctx.lineTo(f.face[1][0], f.face[1][1] + yy);
        ctx.stroke();
      }
      for (let r = 0; r < 4; r++) {
        const yy = r * M.coursePitch;
        const off = (r % 2) * M.blockLen * 0.5;
        for (let xx = off; xx < f.len; xx += M.blockLen) {
          const px = lerp(f.face[0][0], f.face[1][0], xx / f.len);
          const py = lerp(f.face[0][1], f.face[1][1], xx / f.len);
          ctx.beginPath(); ctx.moveTo(px, py + yy); ctx.lineTo(px, py + yy + M.coursePitch); ctx.stroke();
        }
      }
      ctx.restore();
    }
    // 压顶
    if (showCap) {
      ctx.fillStyle = rgbOf(M.rgb.cap);
      ctx.beginPath();
      f.capEdge.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
      ctx.closePath(); ctx.fill();
    }
  }

  // 散石板
  const slabs = scatterSlabs({ x0: x + 14, x1: x + w - 14, y0: y + 14, y1: y + h - 14 }, { count, seed });
  const slabCol = slabStyle === 'dark' ? M.rgb.slab : [176, 176, 172];
  for (const s of slabs) {
    const q = slabQuad(s);
    ctx.fillStyle = rgbOf(slabCol);
    ctx.beginPath();
    q.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
    ctx.closePath(); ctx.fill();
  }

  const Ls = lumOf(slabCol), Lsand = lumOf(M.rgb.sand);
  return {
    slabCount: slabs.length,
    slabContrast: +((Math.max(Ls, Lsand) - Math.min(Ls, Lsand)) / 255).toFixed(3),
    courseCount: Math.floor(50 / M.coursePitch),
    wallContrast: +((Lsand - lumOf(M.rgb.wall)) / 255).toFixed(3),
    slabs,
  };
}
