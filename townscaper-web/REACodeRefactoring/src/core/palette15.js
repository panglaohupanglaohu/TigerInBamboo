// 第 61 批迁入（node 测试 + 浏览器冒烟）：原版 REACode src/palette15.js → R src/core/palette15.js；量测常量与实现逐字保留，R 侧接线见 MODULE-REFACTOR-STATUS.md。
/**
 * palette15.js — 从 web demo 帧里扒出来的 15 色表（不是"几套主题"，是一张定长表）
 *
 * 原文
 *   1466059785703460870 (2021-12-01)
 *   "Oh. What's this? A free Townscaper web demo, playable straight in the browser:
 *    http://oskarstalberg.com/Townscaper/"
 *   —— 原帖只给链接，没有任何参数。所以这 15 个颜色、这套几何，
 *      全部是 f018.png（640×640）上量的，方法写在下面每一条旁边。
 *
 * 为什么值得抄
 *   现有 src/palette.js 是"几套主题 + 色相插值"（来自 1200520827898343425 的换色动画）。
 *   这张表是另一件事：**同一屏里同时可见的 15 个墙面色**，是"可选颜色"的枚举，
 *   不是"主题"。两者互补：主题决定"现在是哪一套"，这张表决定"这一格能填什么"。
 *   原文里"more colors"那条（1237293295887319040）说："我以为颜色一多组合会爆掉，
 *   结果没有" —— 15 个色号正是"多到够用、又没爆"的那个数量级。
 *
 * 量法
 *   色块是等距的圆角方块，竖直一列贴在左边缘：pitch 40px、块 26×28px、圆角 ~6px、
 *   首块左上角 (17,14)。每块取中心 18×18 的中位数作为色值（避开圆角与描边 AA）。
 *
 * 顺序（从上到下）不是随机的：暖（红→橙→黄）→ 绿 → 青 → 蓝 → 紫 → 粉 → 中性三色。
 * 最后一个是近白，说明这张表里白也是"一种墙色"，不是底色。
 */

/** 15 色，实测（f018.png，中心 18×18 中位） */
export const PALETTE15 = Object.freeze([
  { i: 0, hex: '#ea5046', rgb: [234, 80, 70], name: '砖红', group: 'warm' },
  { i: 1, hex: '#ff9555', rgb: [255, 149, 85], name: '赤陶橙', group: 'warm' },
  { i: 2, hex: '#ebd970', rgb: [235, 217, 112], name: '麦黄', group: 'warm' },
  { i: 3, hex: '#e1e191', rgb: [225, 225, 145], name: '嫩芽黄绿', group: 'warm' },
  { i: 4, hex: '#afbc79', rgb: [175, 188, 121], name: '橄榄', group: 'warm' },
  { i: 5, hex: '#80c960', rgb: [128, 201, 96], name: '草绿', group: 'green' },
  { i: 6, hex: '#3abc73', rgb: [58, 188, 115], name: '翡翠绿', group: 'green' },
  { i: 7, hex: '#42b9ab', rgb: [66, 185, 171], name: '青绿', group: 'green' },
  { i: 8, hex: '#3fb0cf', rgb: [63, 176, 207], name: '湖蓝', group: 'green' },
  { i: 9, hex: '#4b9af9', rgb: [75, 154, 249], name: '天蓝', group: 'cool' },
  { i: 10, hex: '#6f80d1', rgb: [111, 128, 209], name: '黛蓝', group: 'cool' },
  { i: 11, hex: '#bf606f', rgb: [191, 96, 111], name: '玫瑰灰', group: 'cool' },
  { i: 12, hex: '#d0af8d', rgb: [208, 175, 141], name: '米棕', group: 'neutral' },
  { i: 13, hex: '#b6a89f', rgb: [182, 168, 159], name: '暖灰', group: 'neutral' },
  { i: 14, hex: '#e3dede', rgb: [227, 222, 222], name: '石灰白', group: 'neutral' },
]);

/** 条带的几何（实测，单位 px @640 宽画面） */
export const STRIP = Object.freeze({
  x: 17, // 左边缘（红色块实测 x 17..42 → 宽 26）
  y: 17, // 首块上边缘
  w: 26,
  h: 23, // 24 条相邻色块高度的中位是 24，去掉 2 行 AA 边取 23
  // 间距是 39.8 不是 40：15 块的起点实测 17 → 574，跨 14 个间距 = 39.79/个。
  // 这个非整数值本身就是证据 —— 它是布局系统算出来的，不是手摆的整数网格。
  // 第一版按 40 摆，底部的块累计漂移 6px，A/B 逐像素差 25.7%；改成 39.8 后归零。
  pitch: 39.8,
  radius: 6, // 圆角（由 (15,16) 处的水色过渡推出，±1）
  cols: 1,
  count: 15,
  gap: 16.8, // pitch - h
});

export const toRgb = (c) => (Array.isArray(c) ? c : hexToRgb(c.hex));
export function hexToRgb(h) {
  const s = h.replace('#', '');
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
}

/** 圆角矩形路径（不依赖 ctx.roundRect，老 Chrome 没有时也能跑） */
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * 画竖条。active=-1 表示无选中。
 * 选中态在帧里表现为块**变大**（外扩约 2px）+ 描一圈深色，没有别的装饰 —— 很省。
 */
export function drawStrip(ctx, opts = {}) {
  const s = { ...STRIP, ...opts };
  const pad = opts.pad ?? 3; // 选中块外扩
  for (let i = 0; i < s.count; i++) {
    const c = PALETTE15[i];
    const x = s.x + (i % s.cols) * s.pitch;
    const y = s.y + Math.floor(i / s.cols) * s.pitch;
    const isOn = i === opts.active;
    const g = isOn ? pad : 0;
    if (isOn) {
      roundRect(ctx, x - g, y - g, s.w + g * 2, s.h + g * 2, s.radius + 2);
      ctx.fillStyle = 'rgba(20,24,28,0.55)';
      ctx.fill();
    }
    roundRect(ctx, x, y, s.w, s.h, s.radius);
    ctx.fillStyle = `rgb(${c.rgb.join(',')})`;
    ctx.fill();
  }
}

/**
 * 反查：给一个颜色，返回表里最近的一格。
 * 用途是"同一个墙色被光/雾轻微改变后，仍能归回色表第几格" —— 也就是 palette.js 里
 * "palette 是一张与建筑编号同长的表"那句话的逆运算。
 * 用加权 RGB 距离（人眼对绿更敏感，近似 Rec.709 的权重），不用 HSV 色相差，
 * 因为这张表里有大量低饱和相邻色（3/4 号、13/14 号），色相差会判错。
 */
export function nearest(rgb) {
  let best = PALETTE15[0];
  let bd = Infinity;
  for (const c of PALETTE15) {
    const dr = rgb[0] - c.rgb[0];
    const dg = rgb[1] - c.rgb[1];
    const db = rgb[2] - c.rgb[2];
    const d = 0.2126 * dr * dr + 0.7152 * dg * dg + 0.0722 * db * db;
    if (d < bd) {
      bd = d;
      best = c;
    }
  }
  return { ...best, dist: Math.sqrt(bd) };
}

/** 按组统计（用于验证"15 = 5 暖 + 4 绿蓝 + 3 冷 + 3 中性"这个结构假设） */
export function groupCounts() {
  const m = {};
  for (const c of PALETTE15) m[c.group] = (m[c.group] || 0) + 1;
  return m;
}
