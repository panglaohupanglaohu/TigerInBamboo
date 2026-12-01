// 第 61 批迁入（node 测试 + 浏览器冒烟）：原版 REACode src/portraitcard.js → R src/ui/portrait-card.js；量测常量与实现逐字保留，R 侧接线见 MODULE-REFACTOR-STATUS.md。
/**
 * portraitcard.js — Bad North 头像牌：双段切角牌匾 + 三层描边 + 派系底景 + 参数化脸
 *
 * ── 原文 ─────────────────────────────────────────────────────────────────
 *   1010979395719319552（2018-06-24）：
 *     "A selection of the many handsome faces you might come across in @BadNorthGame"
 *
 *   原文只有这一句 —— 没有一句讲怎么画。所以这条**全部靠逐像素反推**。
 *   好在这条片子本身就是一张"规格表"：24 帧 = 24 张卡，每帧一张、
 *   背景是纯灰 (74,69,68)、卡的位置固定 ⇒ 可以逐帧量同一套几何。
 *
 * ── 为什么这块值得单独成模块 ───────────────────────────────────────────
 *   第 46 轮（2026-11-28）已经量过 178×174 / 切角 13.2%W / 白边 3.4%W，
 *   当时记的落点是 "`src/portrait.js` 缺外框"。这一轮把三件事补齐：
 *     ① 切角不是单段 45°，是**双段**（45° 收 11 行后转 ~50°，见下）；
 *     ② 描边是**三层**：外 1px 深线 → 7px 白 → 内 2px 黑线（之前只记了白边）；
 *     ③ 牌面不是纯色底：底景里有**比底色暗一档的道具剪影**（树/房子/兵器），
 *        而且剪影只出现在脸的左右两侧，脸本身就压在剪影上。
 *
 * ── 帧实测（帧 360×360，卡在画面正中；f000/f002/f005/f010 四帧同几何）────
 *   牌匾外沿（近白区左右边界，逐行扫；f010 是光头，牌匾上沿不挨头盔，最干净）：
 *     左 92 / 右 269  恒定             → 宽 **178 px**
 *     上沿 y 94 / 下沿 y 267           → 高 **174 px**
 *
 *   ★ 角是**圆角，不是切角**（推翻第 46 轮记的"切角 13.2%W"）。
 *     逐行扫 f010 的左上角（y 94→114，左边 x 从 117 走到 92）：
 *       94:117 95:117 96:116 97:115 98:115 99:113 100:113 101:111 102:110 103:109
 *       104:108 105:107 106:106 107:105 108:104 109:103 110:101 111:99 112:98 113:95 114:93
 *     dx 每行从 0 → 1 → 2 → 3 平滑加速，最后 3px/行 —— 这是**圆弧**的特征
 *     （斜切角每行 dx 恒定，会得到一条笔直的斜线）。拟合半径 **r ≈ 24 px = 13.5%W**。
 *     ⚠ 第 46 轮之所以记成"切角 13.2%"，是因为只量了 bbox 差值、没逐行看曲率；
 *       13.2% 这个数字本身没错（就是圆角半径），错的是形状名。
 *   描边（水平扫描线 y=190，从外往里）：
 *     x 90      (26,24,22)     **1px 外深线**
 *     x 91..97  (216,214,212)  **7px 白**（= 3.9%W）
 *     x 98..99  (0,5,0)        **2px 内黑线**
 *     x 100+    底景/脸
 *   牌面占比（牌匾内部 140×120 窗口，8 帧统计）：
 *     皮肤 10.7–21.6%（中位 16.6%）  暗部（线稿/锁甲/头发）22.8–36.9%
 *     腮红中位 **rgb(222,149,158)**；皮肤中位 **rgb(251,230,219)**
 *   底景色（每帧一个派系色，中位采样）：
 *     (130,190,117) (207,83,83) (188,194,88) (77,139,116)
 *     (235,138,134) (181,188,200) (62,62,81) (150,111,128)
 *
 * ── 踩过的坑 ─────────────────────────────────────────────────────────────
 *   · 用"与背景色差 > 25"找卡轮廓 → 背景有暗角噪声，bbox 直接吃掉整幅画面。
 *     必须先按**近白**取卡，再把头盔的白和牌匾的白分开（头盔在 y<114）。
 *   · 切角如果按单段 45° 画，底角会**多切 4px**，牌匾看着比片子"瘦"一圈；
 *     量出来的 dx24/dy20 逼着必须做两段。
 *   · 腮红不能是纯色块：片子里的腮红是**贴在皮肤上的一层半透明玫红**，
 *     alpha ≈ 0.55，直接填 #de959e 会显得像贴纸。
 */

/** 片子里量到的几何，全部以 178px 边长归一（用 S 缩放）。 */
export const PLAQUE = {
  S: 178,                 // 边长基准（量到的宽）
  aspect: 174 / 178,      // 高/宽 = 0.978
  radius: 24 / 178,       // 圆角半径 13.5%W（逐行曲率拟合，不是切角）
  border: {
    outer: 1 / 178,       // 1px 外深线
    white: 7 / 178,       // 7px 白
    inner: 2 / 178,       // 2px 内黑线
  },
  colors: {
    white: '#d8d6d4',     // 片子白不是纯白：实测 (216,214,212)
    outer: '#1a1816',
    inner: '#000000',
    skin: '#fbe6db',      // (251,230,219)
    blush: '#de959e',     // (222,149,158)
    blushAlpha: 0.92,     // 片子里的腮红读数 = 纯色本身（222,149,158）→ 接近不透明
    ink: '#0b0d12',       // 线稿
  },
};

/** 8 个派系底景色（从 8 张卡的牌面角落采中位）。 */
export const FACTIONS = [
  { id: 'green', bg: '#82be75', prop: '#5c9455' },
  { id: 'red', bg: '#cf5353', prop: '#a03b3b' },
  { id: 'olive', bg: '#bcc258', prop: '#8d9440' },
  { id: 'teal', bg: '#4d8b74', prop: '#2f6b57' },
  { id: 'rose', bg: '#eb8a86', prop: '#c4625f' },
  { id: 'lilac', bg: '#b5bcc8', prop: '#8c95a5' },
  { id: 'indigo', bg: '#3e3e51', prop: '#2a2a3a' },
  { id: 'mauve', bg: '#966f80', prop: '#6d4f5d' },
];

/**
 * 牌匾路径：**圆角矩形**。
 *
 * 为什么不是切角：片子里四个角的逐行剖面是"dx 每行 0→1→2→3 加速"的弧，
 * 而不是恒定斜率的直线（见文件头实测表）。切角画出来在 178px 下会明显"方"一圈。
 * 用 arcTo 四段拼，半径按短边归一（片子里 r/S = 13.5%）。
 * x/y 是牌匾外沿左上角，w/h 是外沿尺寸。
 */
export function plaquePath(ctx, x, y, w, h, opts = {}) {
  const S = Math.min(w, h);
  // 内缩时半径不能超过半边长，否则 arcTo 会翻面
  const r = Math.min((opts.radius ?? PLAQUE.radius) * S, Math.min(w, h) / 2 - 0.01);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);       // 右上
  ctx.arcTo(x + w, y + h, x, y + h, r);       // 右下
  ctx.arcTo(x, y + h, x, y, r);               // 左下
  ctx.arcTo(x, y, x + w, y, r);               // 左上
  ctx.closePath();
  return { r };
}

/** 只用白边轮廓（不含描边），给"贴一层白"用。半径同样跟着内缩。 */
function insetPath(ctx, x, y, w, h, d, opts = {}) {
  return plaquePath(ctx, x + d, y + d, w - 2 * d, h - 2 * d, opts);
}

/**
 * 画牌匾外壳：外深线 → 白 → 内黑线。
 * 三层各自是一圈"描边"，所以用三次 fill 叠：先填最大的一圈深色，
 * 再填小一圈的白，再填更小一圈的黑，最后返回内框供裁切内容。
 */
export function drawPlaque(ctx, x, y, w, h, opts = {}) {
  const col = { ...PLAQUE.colors, ...(opts.colors || {}) };
  const S = Math.min(w, h);
  const bw = (opts.borderWhite ?? PLAQUE.border.white) * S;
  const bo = (opts.borderOuter ?? PLAQUE.border.outer) * S;
  const bi = (opts.borderInner ?? PLAQUE.border.inner) * S;
  const rad = opts.radius ?? PLAQUE.radius;

  // ① 外深线（整块填深色，后面靠白覆盖中间）
  plaquePath(ctx, x, y, w, h, { radius: rad });
  ctx.fillStyle = col.outer;
  ctx.fill();

  // ② 白
  insetPath(ctx, x, y, w, h, bo, { radius: rad });
  ctx.fillStyle = col.white;
  ctx.fill();

  // ③ 内黑线 = 挖掉再填白框内侧；用 evenodd 双路径一次成型
  const innerD = bo + bw;
  plaquePath(ctx, x + innerD, y + innerD, w - 2 * innerD, h - 2 * innerD, { radius: rad });
  ctx.fillStyle = col.inner;
  ctx.fill();

  // ④ 内容区（内黑线以内）
  const content = innerD + bi;
  return {
    x: x + content, y: y + content,
    w: w - 2 * content, h: h - 2 * content,
  };
}

/** 底景：底色 + 左右两侧的道具剪影（片子里的树/房子/兵器都在脸后面）。 */
export function drawBackdrop(ctx, box, faction, rnd = Math.random) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();
  ctx.fillStyle = faction.bg;
  ctx.fillRect(box.x, box.y, box.w, box.h);

  // 道具剪影：左一簇树、右一间小屋 + 一根竖杆（片子里几乎每张卡都有这三样）
  ctx.fillStyle = faction.prop;
  const s = box.w;
  // 左：2–3 棵圆冠树
  for (let i = 0; i < 3; i++) {
    const cx = box.x + s * (0.10 + i * 0.11);
    const cy = box.y + box.h * (0.62 - i * 0.06);
    const r = s * (0.075 - i * 0.012);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx - r * 0.12, cy, r * 0.24, box.h * 0.18);
  }
  // 右：小屋（方块 + 三角顶）+ 竖杆
  const hx = box.x + s * 0.78, hy = box.y + box.h * 0.68, hw = s * 0.13;
  ctx.fillRect(hx, hy, hw, box.h * 0.22);
  ctx.beginPath();
  ctx.moveTo(hx - hw * 0.12, hy);
  ctx.lineTo(hx + hw * 0.5, hy - hw * 0.55);
  ctx.lineTo(hx + hw * 1.12, hy);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(box.x + s * 0.64, box.y + box.h * 0.30, s * 0.022, box.h * 0.62);
  ctx.restore();
}

/** 一顶头盔/兜帽的参数：片子里的 24 张卡基本只在这几个开关上变化。 */
export const HEADGEAR = ['none', 'coneHelmet', 'roundHelmet', 'hood', 'cap', 'band'];

/** 随机（但受种子控制）生成一张脸的特征表。 */
export function makeFace(seed, opts = {}) {
  let s = seed >>> 0 || 1;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  return {
    headgear: opts.headgear ?? HEADGEAR[Math.floor(rnd() * HEADGEAR.length)],
    browDrop: 0.02 + rnd() * 0.05,        // 眉压低多少（片子里的脸都"困"）
    eyeOpen: 0.35 + rnd() * 0.35,         // 眼皮开合：片子里几乎都是半闭
    noseLen: 0.20 + rnd() * 0.10,         // 鼻长占脸高
    mustache: rnd() > 0.45,
    beard: rnd() > 0.5,
    chainmail: rnd() > 0.4,               // 锁甲兜帽（片子里最常见的领口）
    blush: 0.9 + rnd() * 0.2,   // 片子里的腮红一直很明显，弱了就量不出来
    hair: ['#2a201c', '#4a2f22', '#7a4526', '#c9b9a6', '#8c8c8c'][Math.floor(rnd() * 5)],
    faction: FACTIONS[Math.floor(rnd() * FACTIONS.length)],
  };
}

/**
 * 画脸。脸压在底景上，轮廓一律 1.5–2px 墨线（片子里所有边界都是线稿，没有软过渡）。
 * box 是内容区，faceParams 来自 makeFace()。
 */
export function drawFace(ctx, box, f) {
  const col = PLAQUE.colors;
  const cx = box.x + box.w * 0.5;
  const top = box.y + box.h * 0.10;
  const fh = box.h * 0.86;               // 脸（含须发）总高
  const fw = box.w * 0.46;               // 脸宽
  const lw = Math.max(1.2, box.w * 0.011);

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // ── 锁甲兜帽：一圈深色鳞片，压在脸的下半外圈
  if (f.chainmail) {
    ctx.fillStyle = '#1b2536';
    ctx.beginPath();
    ctx.ellipse(cx, top + fh * 0.62, fw * 0.78, fh * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    // 鳞片：只画朝向镜头的半圈，行距 0.055fh —— 片子里的锁甲是"横排小弧"
    ctx.strokeStyle = '#3d5a7a';
    ctx.lineWidth = lw * 0.7;
    for (let r = 0; r < 7; r++) {
      const yy = top + fh * (0.55 + r * 0.055);
      const span = fw * (0.62 - r * 0.02);
      for (let k = 0; k < 6; k++) {
        const xx = cx - span + (k * span * 2) / 5;
        ctx.beginPath();
        ctx.arc(xx, yy, span * 0.16, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }
    }
  }

  // ── 脖子/脸底色
  ctx.fillStyle = col.skin;
  ctx.beginPath();
  ctx.ellipse(cx, top + fh * 0.42, fw * 0.52, fh * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = col.ink;
  ctx.lineWidth = lw;
  ctx.stroke();

  // ── 腮红：半透明玫红两块，压在颧骨位置（不是纯色块，见文件头"踩过的坑"）
  ctx.globalAlpha = col.blushAlpha * f.blush;
  ctx.fillStyle = col.blush;
  for (const sgn of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + sgn * fw * 0.30, top + fh * 0.50, fw * 0.16, fh * 0.055, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // ── 眉毛（片子里的眉是两条粗横杠，几乎贴着眼）
  ctx.strokeStyle = f.hair;
  ctx.lineWidth = lw * 2.1;
  for (const sgn of [-1, 1]) {
    const bx = cx + sgn * fw * 0.27;
    const by = top + fh * (0.28 + f.browDrop);
    ctx.beginPath();
    ctx.moveTo(bx - sgn * fw * 0.14, by);
    ctx.lineTo(bx + sgn * fw * 0.12, by - fh * 0.012);
    ctx.stroke();
  }

  // ── 眼：半闭 → 上眼皮一条厚弧 + 下面一条细缝，眼白几乎不露
  ctx.strokeStyle = col.ink;
  ctx.lineWidth = lw;
  for (const sgn of [-1, 1]) {
    const ex = cx + sgn * fw * 0.28;
    const ey = top + fh * 0.345;
    const open = fh * 0.030 * f.eyeOpen;
    ctx.beginPath();
    ctx.moveTo(ex - fw * 0.11, ey);
    ctx.quadraticCurveTo(ex, ey - open, ex + fw * 0.11, ey);
    ctx.stroke();
    // 上眼睑：一条更粗的压边，让眼睛显得"垂"
    ctx.lineWidth = lw * 1.7;
    ctx.beginPath();
    ctx.moveTo(ex - fw * 0.11, ey);
    ctx.quadraticCurveTo(ex, ey - open * 0.2, ex + fw * 0.11, ey);
    ctx.stroke();
    ctx.lineWidth = lw;
    // 瞳（半闭时只露一条）
    ctx.fillStyle = col.ink;
    ctx.beginPath();
    ctx.ellipse(ex, ey + open * 0.28, fw * 0.045, Math.max(0.8, open * 0.34), 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // ── 鼻：一条长直线 + 鼻头小钩 + 一个鼻孔点。这是这套脸最标志的一笔
  const noseTop = top + fh * 0.30;
  const noseBot = top + fh * (0.30 + f.noseLen);
  ctx.strokeStyle = col.ink;
  ctx.lineWidth = lw * 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - fw * 0.03, noseTop);
  ctx.lineTo(cx - fw * 0.04, noseBot);
  ctx.quadraticCurveTo(cx + fw * 0.06, noseBot + fh * 0.02, cx + fw * 0.075, noseBot - fh * 0.01);
  ctx.stroke();
  ctx.fillStyle = col.ink;
  ctx.beginPath();
  ctx.ellipse(cx - fw * 0.075, noseBot - fh * 0.004, fw * 0.028, fh * 0.010, 0, 0, Math.PI * 2);
  ctx.fill();

  // ── 嘴：一条横线，位置压在鼻子下面
  ctx.strokeStyle = col.ink;
  ctx.lineWidth = lw;
  ctx.beginPath();
  const my = top + fh * (0.30 + f.noseLen + 0.075);
  ctx.moveTo(cx - fw * 0.11, my);
  ctx.quadraticCurveTo(cx, my + fh * 0.012, cx + fw * 0.11, my);
  ctx.stroke();

  // ── 胡子
  if (f.mustache) {
    ctx.fillStyle = f.hair;
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + sgn * fw * 0.10, my - fh * 0.018, fw * 0.11, fh * 0.016, sgn * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (f.beard) {
    ctx.fillStyle = f.hair;
    ctx.beginPath();
    ctx.ellipse(cx, top + fh * 0.72, fw * 0.34, fh * 0.12, 0, 0, Math.PI);
    ctx.fill();
  }

  // ── 头盔/兜帽
  drawHeadgear(ctx, cx, top, fw, fh, f.headgear, lw, f);

  ctx.restore();
}

function drawHeadgear(ctx, cx, top, fw, fh, kind, lw, f) {
  if (kind === 'none') return;
  ctx.strokeStyle = '#0b0d12';
  ctx.lineWidth = lw;
  if (kind === 'coneHelmet') {
    // 尖顶盔：片子里的白盔 = 银白 + 顶上一颗小球 + 鼻梁护片
    ctx.fillStyle = '#d9d7d4';
    ctx.beginPath();
    ctx.moveTo(cx - fw * 0.56, top + fh * 0.30);
    ctx.quadraticCurveTo(cx, top - fh * 0.14, cx + fw * 0.56, top + fh * 0.30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#eceae7';
    ctx.beginPath();
    ctx.arc(cx, top - fh * 0.14, fw * 0.075, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 鼻梁护片
    ctx.fillStyle = '#cfccc8';
    ctx.fillRect(cx - fw * 0.05, top + fh * 0.26, fw * 0.10, fh * 0.20);
    ctx.strokeRect(cx - fw * 0.05, top + fh * 0.26, fw * 0.10, fh * 0.20);
  } else if (kind === 'roundHelmet') {
    ctx.fillStyle = '#b9bcc4';
    ctx.beginPath();
    ctx.arc(cx, top + fh * 0.24, fw * 0.54, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'hood') {
    ctx.fillStyle = '#18202e';
    ctx.beginPath();
    ctx.moveTo(cx - fw * 0.62, top + fh * 0.34);
    ctx.quadraticCurveTo(cx, top - fh * 0.10, cx + fw * 0.62, top + fh * 0.34);
    ctx.lineTo(cx + fw * 0.52, top + fh * 0.86);
    ctx.lineTo(cx - fw * 0.52, top + fh * 0.86);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'cap') {
    ctx.fillStyle = f.hair;
    ctx.beginPath();
    ctx.moveTo(cx - fw * 0.5, top + fh * 0.22);
    ctx.quadraticCurveTo(cx, top + fh * 0.02, cx + fw * 0.5, top + fh * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'band') {
    ctx.strokeStyle = '#c9b06a';
    ctx.lineWidth = lw * 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - fw * 0.46, top + fh * 0.22);
    ctx.quadraticCurveTo(cx, top + fh * 0.14, cx + fw * 0.46, top + fh * 0.22);
    ctx.stroke();
  }
}

/**
 * 整张卡。返回内部各层尺寸，lab 用它做自检。
 * size = 边长（片子里是 178）。
 */
export function compose(ctx, x, y, size, face, opts = {}) {
  const h = size * (opts.aspect ?? PLAQUE.aspect);
  const box = drawPlaque(ctx, x, y, size, h, opts);
  drawBackdrop(ctx, box, face.faction, opts.rnd);
  drawFace(ctx, box, face);
  return { box, w: size, h };
}

/**
 * 自检：把片子量到的数算成"我方渲染的对应数"，返回比值。
 * 这些数和片子的目标值一起喂给 lab 表格（不要拿模型测模型）。
 */
export function selfTest(size = 178) {
  const S = size;
  const h = S * PLAQUE.aspect;
  const bw = PLAQUE.border.white * S;
  const bo = PLAQUE.border.outer * S;
  const bi = PLAQUE.border.inner * S;
  const r = PLAQUE.radius * S;
  return {
    size: S, height: +h.toFixed(1),
    whitePx: +bw.toFixed(1),
    whitePctW: +((bw / S) * 100).toFixed(2),
    outerPx: +bo.toFixed(1), innerPx: +bi.toFixed(1),
    radiusPx: +r.toFixed(1),
    radiusPctW: +((r / S) * 100).toFixed(2),
    // 片子量到（白区）：178×174、白边 7px / 3.9%W、圆角 r≈24px / 13.5%W
    // 三条描边：外 1px（(26,24,22)）/ 白 7px（(216,214,212)）/ 内 2px（(0,5,0)）
    targets: { whitePx: 7, whitePctW: 3.9, radiusPx: 24, radiusPctW: 13.5, height: 174, w: 178 },
  };
}
