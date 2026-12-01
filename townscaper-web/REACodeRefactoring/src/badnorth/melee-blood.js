// 第 61 批迁入（node 测试 + 浏览器冒烟）：原版 REACode src/meleeblood.js → R src/badnorth/melee-blood.js；量测常量与实现逐字保留，R 侧接线见 MODULE-REFACTOR-STATUS.md。
// meleeblood.js — Bad North 肉搏的"血溅是贴花，不是粒子"
//
// 素材 1022573208590057472（2018-07-26）：
//   "The look and feel of the basic meat and potato melee combat is one of the things
//    I'm most proud of in Bad North"
// 原文只谈手感，不给实现。画面里能拿走的只有两条硬事实（f000→f022，2.93s）：
//   ①血溅画在**白色崖面/地面**上，是一块中心浓、边缘化为小点的粉红渐隐斑，
//     且 24 帧里面积几乎不变（红色像素占比 0.04%→0.04%）→ 它是一次性贴上去的静态贴花；
//     若做成粒子，逐帧覆盖率会抖，实测没有 → 所以这里写 decal，不写 particle。
//   ②小队是两排 7 人、蓝衣 rgb(116,171,192)、每人约 10px 高、脚下有 1px 深色接触影。
//   为什么贴花要"中心浓 + 边缘散点"：白崖面亮度 L≈200，血若纯色平涂会像油漆；
//   作者用密集小点把边缘打碎，才能在低分辨率下读出"溅"。
//
// 参数量取自 f008.png（400×288）：
//   血迹主色 rgb(198,132,128)（在白色 L200 底上），核心 rgb(158,86,80)
//   主团半径 ≈ 0.10 画幅宽；卫星点 1–3px；血块沿喷溅方向拉长 1.6×

export const MELEE = {
  bloodCore: [158, 86, 80],
  bloodMid: [198, 132, 128],
  bloodEdge: [222, 178, 174],
  coreAlpha: 0.72,
  midAlpha: 0.34,
  edgeAlpha: 0.16,
  mainR: 0.10,      // 相对画幅宽
  satellites: 14,
  stretch: 1.6,     // 沿喷溅方向拉长
  unitScale: 10,    // px @400 宽
  teamBlue: [116, 171, 192],
  teamBlueDark: [78, 128, 152],
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/**
 * 血迹贴花。dir 是喷溅方向（弧度）——主团沿它拉长，卫星点优先落在它前方。
 * 三层：核心团（不透明高）→ 中间团（多个偏移椭圆）→ 边缘卫星点。
 */
export function bloodDecal(ctx, { x, y, r, dir = -0.6, seed = 3, alpha = 1, mode = 'source-over' }) {
  const rand = rng(seed);
  ctx.save();
  ctx.globalCompositeOperation = mode === 'multiply' ? 'multiply' : 'source-over';

  // ① 主团：径向渐变 + 沿喷溅方向拉长。
  //    上一版用一堆半透明椭圆硬叠 → 叠出"粉色葡萄串"，边界是硬圆。
  //    素材是喷上去的雾状斑：中心浓、向外连续稀薄，所以这里必须用 gradient 打底。
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(dir);
  ctx.scale(MELEE.stretch, 1);
  const R = r * 0.50;   // 主团收紧：0.62r 时两团糊成"粉色气球"，边界离溅点太远
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
  g.addColorStop(0.00, `rgba(${MELEE.bloodCore.join(',')},${0.74 * alpha})`);
  g.addColorStop(0.38, `rgba(${MELEE.bloodMid.join(',')},${0.46 * alpha})`);
  g.addColorStop(0.72, `rgba(${MELEE.bloodMid.join(',')},${0.16 * alpha})`);
  g.addColorStop(1.00, `rgba(${MELEE.bloodEdge.join(',')},0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // ② 外沿不规则团：贴着主团边缘的半透明小块，把圆形轮廓打碎
  const lobes = 6 + Math.floor(rand() * 4);
  for (let i = 0; i < lobes; i++) {
    const a = rand() * Math.PI * 2;
    const d = r * (0.30 + rand() * 0.40);
    const rr = r * (0.10 + rand() * 0.16);
    ctx.globalAlpha = 0.22 * alpha * (0.5 + rand() * 0.7);
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * d * MELEE.stretch, y + Math.sin(a) * d,
                rr * (1 + rand() * 0.6), rr * (0.55 + rand() * 0.45), a, 0, Math.PI * 2);
    ctx.fillStyle = rgb(MELEE.bloodMid);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // ③ 卫星点：把边缘打碎，避免"油漆感"。60% 落在喷溅方向 ±70° 内
  const sat = 26 + Math.floor(rand() * 10);
  for (let j = 0; j < sat; j++) {
    const fwd = rand() < 0.6;
    const a = fwd ? dir + (rand() - 0.5) * 2.4 : rand() * Math.PI * 2;
    const d = r * (0.45 + rand() * 1.0);
    const sr = 0.4 + rand() * 1.1;     // 素材卫星点 1–3px；上一版最大 1.9 放大看像圆球
    ctx.globalAlpha = MELEE.edgeAlpha * alpha * (0.5 + rand() * 0.9);
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * d * MELEE.stretch, y + Math.sin(a) * d, sr, 0, Math.PI * 2);
    ctx.fillStyle = rgb(MELEE.bloodEdge);
    ctx.fill();
  }
  ctx.restore();
}

/** 两排队形（素材：7 人 × 2 排，排距 0.9 单位，列距 1 单位） */
export function formation(n = 7, rows = 2, gap = 13) {
  const out = [];
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < n; i++) {
      out.push({
        x: (i - (n - 1) / 2) * gap + (r % 2 ? gap * 0.18 : 0),
        y: (r - (rows - 1) / 2) * gap * 0.9,
        row: r,
      });
    }
  }
  return out;
}

/** 单位剪影：蓝衣 + 灰枪 + 深色头盔 + 1px 接触影（10px 高时只能读成色块） */
export function drawUnit(ctx, x, y, s, { team = 'blue', spear = true } = {}) {
  const body = team === 'blue' ? MELEE.teamBlue : [200, 96, 88];
  const dark = team === 'blue' ? MELEE.teamBlueDark : [150, 60, 56];
  ctx.save();
  // 接触影：没有它单位会浮在地上（素材每只脚下都有一条 1px 深线）
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.ellipse(x, y + s * 0.44, s * 0.26, s * 0.09, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#2b3a33';
  ctx.fill();
  ctx.globalAlpha = 1;
  // 衣
  ctx.beginPath();
  ctx.moveTo(x - s * 0.20, y + s * 0.40);
  ctx.lineTo(x - s * 0.16, y - s * 0.08);
  ctx.lineTo(x + s * 0.16, y - s * 0.08);
  ctx.lineTo(x + s * 0.20, y + s * 0.40);
  ctx.closePath();
  ctx.fillStyle = rgb(body);
  ctx.fill();
  // 暗侧
  ctx.beginPath();
  ctx.moveTo(x + s * 0.04, y + s * 0.40);
  ctx.lineTo(x + s * 0.02, y - s * 0.08);
  ctx.lineTo(x + s * 0.16, y - s * 0.08);
  ctx.lineTo(x + s * 0.20, y + s * 0.40);
  ctx.closePath();
  ctx.fillStyle = rgb(dark, 0.55);
  ctx.fill();
  // 头
  ctx.beginPath();
  ctx.arc(x, y - s * 0.18, s * 0.13, 0, Math.PI * 2);
  ctx.fillStyle = rgb(dark);
  ctx.fill();
  if (spear) {
    ctx.strokeStyle = '#8d8a7a';
    ctx.lineWidth = Math.max(0.8, s * 0.055);
    ctx.beginPath();
    ctx.moveTo(x + s * 0.26, y + s * 0.42);
    ctx.lineTo(x + s * 0.20, y - s * 0.62);
    ctx.stroke();
  }
  ctx.restore();
}

/** 血量覆盖率（和素材同判据：粉红低饱和） */
export function bloodStats(data) {
  let n = 0, tot = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    // 判据放宽到 r-g>18：血在白崖上平均后是 (222,178,174)，r-g 只有 44，
    // 边缘半透明处更低；上一版用 r-g>30 把大片淡边漏掉了（覆盖 0.76% 偏低）。
    if (r > 165 && r - g > 18 && r - g < 110 && Math.abs(g - b) < 26 && b > 55) n++;
  }
  return n / tot * 100;
}
