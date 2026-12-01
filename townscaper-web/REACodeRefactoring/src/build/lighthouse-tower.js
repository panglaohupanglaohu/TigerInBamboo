// 第 61 批迁入（node 测试 + 浏览器冒烟）：原版 REACode src/lighthouse.js → R src/build/lighthouse-tower.js；量测常量与实现逐字保留，R 侧接线见 MODULE-REFACTOR-STATUS.md。
// lighthouse.js — 洋红小屋 + 白塔灯塔（分节塔身 / 蓝窗灯室 / 橙锥顶）
//
// 素材 1371191380773629956（2021-03-14，原文只有一句 "Yeah this is gonna be pretty good"）。
// 这条不是 UI，是孤岛上一组洋红墙 + 橙黄屋顶的小屋，中间立一座**白塔**：
//   塔身被横向"腰线"切成 4 节（每节下缘一道白环投出 2px 暗缝），
//   顶部灯室比塔身宽、八格蓝色玻璃、外圈白栏杆，锥形橙红顶。
// → 为什么塔身要分节而不是一整根白柱：素材里塔高 ≈ 310px（60.5%H），
//   一整根白柱在低分辨率下会糊成一根棍；分节 + 每节底部暗缝才读得出"高度"。
//   这也是画面里唯一能拿到尺度的东西（腰线间距就是层高）。
//
// 参数量取自 f010.png（512×512）：
//   塔身宽 35px（6.8%W），高 310px（60.5%H），4 节；腰线白环 3px + 暗缝 2px
//   灯室宽 55px（1.57×塔身），蓝窗 rgb(78,120,150)，橙锥顶 rgb(232,118,74)
//   屋墙洋红 rgb(200,34,62)，屋顶橙黄 rgb(232,170,90)，水面 rgb(100,140,145)
//   墨线 rgb(58,32,40)

export const LH = {
  towerW: 0.068,     // 相对画幅宽
  towerH: 0.605,
  segs: 4,
  bandW: 3,          // 腰线白环 px @512
  bandGap: 2,        // 环球下的暗缝
  lampW: 1.57,       // 灯室宽 / 塔身宽
  lampH: 0.115,      // 相对塔高
  coneH: 0.075,
  white: [242, 238, 232],
  whiteShade: [206, 200, 192],
  glass: [78, 120, 150],
  cone: [232, 118, 74],
  coneDark: [186, 84, 52],
  wall: [200, 34, 62],
  wallDark: [156, 22, 46],
  roof: [232, 170, 90],
  roofDark: [196, 136, 66],
  water: [100, 140, 145],
  ink: [58, 32, 40],
};

const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/**
 * 灯塔。坐标以塔脚为原点 (x,y)，向上为负。
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number,y:number,s?:number,segs?:number,lamps?:number}} o  s = 塔身宽 px
 */
export function drawLighthouse(ctx, o) {
  const s = o.s ?? 35;
  const x = o.x, y = o.y;
  const th = (o.h ?? 310 / 35 * s);       // 塔高按素材比 310/35 ≈ 8.86 个身宽
  const segs = o.segs ?? LH.segs;
  const w = s;
  const top = y - th;
  const ink = Math.max(1, s * 0.048);

  ctx.save();

  // ---- 塔身：一节一节往上收 6%（透视收分，素材里从 35px 收到 30px）----
  const segH = th / segs;
  for (let i = 0; i < segs; i++) {
    const y0 = y - segH * (i + 1), y1 = y - segH * i;
    const wTop = w * (1 - 0.02 * i);
    const wBot = w * (1 - 0.02 * (i + 1));
    // 正立面
    ctx.beginPath();
    ctx.moveTo(x - wBot / 2, y1);
    ctx.lineTo(x - wTop / 2, y0);
    ctx.lineTo(x + wTop / 2, y0);
    ctx.lineTo(x + wBot / 2, y1);
    ctx.closePath();
    const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    g.addColorStop(0, rgb(LH.whiteShade));   // 左侧背光（素材光源在右上）
    g.addColorStop(0.62, rgb(LH.white));
    g.addColorStop(1, rgb(LH.white));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = rgb(LH.ink, 0.35);
    ctx.lineWidth = ink * 0.6;
    ctx.stroke();

    // 腰线：白环 + 环下暗缝。这就是"分节"的全部奥义
    ctx.beginPath();
    ctx.moveTo(x - wTop / 2 - 1, y0);
    ctx.lineTo(x + wTop / 2 + 1, y0);
    ctx.strokeStyle = rgb(LH.ink, 0.55);
    ctx.lineWidth = ink * 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - wTop / 2 - 1, y0 - ink * 1.2);
    ctx.lineTo(x + wTop / 2 + 1, y0 - ink * 1.2);
    ctx.strokeStyle = rgb(LH.white);
    ctx.lineWidth = ink * 1.4;
    ctx.stroke();
  }

  // ---- 塔身小窗：每节一扇 2×3 格竖窗（素材每节都有一扇）----
  for (let i = 0; i < segs; i++) {
    const yc = y - segH * (i + 0.55);
    const ww = s * 0.20, wh = s * 0.30;
    ctx.fillStyle = rgb(LH.glass, 0.85);
    ctx.fillRect(x - ww / 2, yc - wh / 2, ww, wh);
    ctx.strokeStyle = rgb(LH.ink, 0.7);
    ctx.lineWidth = ink * 0.5;
    ctx.strokeRect(x - ww / 2, yc - wh / 2, ww, wh);
    ctx.beginPath();
    ctx.moveTo(x, yc - wh / 2); ctx.lineTo(x, yc + wh / 2);
    ctx.stroke();
  }

  // ---- 灯室平台：比塔身宽，白色挑檐 ----
  const lampW = s * LH.lampW;
  const lampH = th * LH.lampH;
  const lampY = top + lampH;
  ctx.beginPath();
  ctx.ellipse(x, top + lampH * 0.12, lampW * 0.58, s * 0.10, 0, 0, Math.PI * 2);
  ctx.fillStyle = rgb(LH.white);
  ctx.fill();
  ctx.strokeStyle = rgb(LH.ink, 0.5);
  ctx.lineWidth = ink * 0.6;
  ctx.stroke();

  // 灯室主体：蓝色玻璃 + 竖向窗棂（素材 8 格）
  ctx.beginPath();
  ctx.moveTo(x - lampW * 0.42, top + lampH * 0.1);
  ctx.lineTo(x - lampW * 0.38, top - lampH * 0.55);
  ctx.lineTo(x + lampW * 0.38, top - lampH * 0.55);
  ctx.lineTo(x + lampW * 0.42, top + lampH * 0.1);
  ctx.closePath();
  ctx.fillStyle = rgb(LH.glass);
  ctx.fill();
  const lamps = o.lamps ?? 8;
  for (let i = 1; i < lamps; i++) {
    const t = i / lamps;
    const xa = x - lampW * 0.40 + lampW * 0.80 * t;
    const xb = x - lampW * 0.42 + lampW * 0.84 * t;
    ctx.beginPath();
    ctx.moveTo(xa, top - lampH * 0.55);
    ctx.lineTo(xb, top + lampH * 0.1);
    ctx.strokeStyle = rgb(LH.white, 0.92);
    ctx.lineWidth = Math.max(1, s * 0.05);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(x - lampW * 0.40, top - lampH * 0.22);
  ctx.lineTo(x + lampW * 0.40, top - lampH * 0.22);
  ctx.strokeStyle = rgb(LH.white, 0.9);
  ctx.lineWidth = Math.max(1, s * 0.045);
  ctx.stroke();

  // 栏杆：立柱 + 横杆
  ctx.strokeStyle = rgb(LH.white, 0.95);
  ctx.lineWidth = Math.max(1, s * 0.045);
  const ry = top + lampH * 0.02;
  ctx.beginPath();
  ctx.moveTo(x - lampW * 0.55, ry); ctx.lineTo(x + lampW * 0.55, ry);
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const rx = x - lampW * 0.52 + lampW * 1.04 * (i / 5);
    ctx.beginPath();
    ctx.moveTo(rx, ry); ctx.lineTo(rx, ry - s * 0.09);
    ctx.stroke();
  }

  // ---- 锥顶：橙红三角 + 顶部小球 + 左侧暗面 ----
  const coneTop = top - lampH * 0.55 - th * LH.coneH;
  ctx.beginPath();
  ctx.moveTo(x - lampW * 0.55, top - lampH * 0.55);
  ctx.lineTo(x, coneTop);
  ctx.lineTo(x + lampW * 0.55, top - lampH * 0.55);
  ctx.closePath();
  const cg = ctx.createLinearGradient(x - lampW * 0.55, 0, x + lampW * 0.55, 0);
  cg.addColorStop(0, rgb(LH.coneDark));
  cg.addColorStop(0.55, rgb(LH.cone));
  cg.addColorStop(1, rgb(LH.coneDark));
  ctx.fillStyle = cg;
  ctx.fill();
  ctx.strokeStyle = rgb(LH.ink, 0.6);
  ctx.lineWidth = ink * 0.7;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, coneTop - s * 0.08, s * 0.09, 0, Math.PI * 2);
  ctx.fillStyle = rgb(LH.white);
  ctx.fill();

  ctx.restore();
}

/** 基座红屋（iso：正面 + 右侧面 + 两面坡屋顶） */
export function drawHouse(ctx, { x, y, w = 90, h = 70, d = 0.30 }) {
  const ink = 1.4;
  const roofH = h * 0.30;
  const dx = w * d, dy = w * d * 0.42;
  const xl = x - w / 2, xr = x + w / 2;
  const yt = y - h, yb = y;

  ctx.save();
  // 右侧墙（暗）
  ctx.beginPath();
  ctx.moveTo(xr, yt); ctx.lineTo(xr + dx, yt - dy); ctx.lineTo(xr + dx, yb - dy); ctx.lineTo(xr, yb);
  ctx.closePath();
  ctx.fillStyle = rgb(LH.wallDark);
  ctx.fill();
  // 正面墙
  ctx.fillStyle = rgb(LH.wall);
  ctx.fillRect(xl, yt, w, h);
  // 前坡屋顶（梯形：檐口宽、屋脊窄，向右上方移位）
  ctx.beginPath();
  ctx.moveTo(xl - 4, yt);
  ctx.lineTo(xl + w * 0.18, yt - roofH);
  ctx.lineTo(xr + dx - w * 0.10, yt - dy - roofH);
  ctx.lineTo(xr + 4, yt);
  ctx.closePath();
  ctx.fillStyle = rgb(LH.roof);
  ctx.fill();
  // 侧坡屋顶（更暗，贴着右墙）
  ctx.beginPath();
  ctx.moveTo(xr + 4, yt);
  ctx.lineTo(xr + dx - w * 0.10, yt - dy - roofH);
  ctx.lineTo(xr + dx, yt - dy);
  ctx.closePath();
  ctx.fillStyle = rgb(LH.roofDark);
  ctx.fill();
  // 正面窗（两扇，深色竖条）
  ctx.fillStyle = rgb(LH.ink, 0.72);
  ctx.fillRect(xl + w * 0.16, yt + h * 0.26, w * 0.13, h * 0.24);
  ctx.fillRect(xl + w * 0.62, yt + h * 0.26, w * 0.13, h * 0.24);
  // 轮廓
  ctx.strokeStyle = rgb(LH.ink, 0.65);
  ctx.lineWidth = ink;
  ctx.strokeRect(xl, yt, w, h);
  ctx.beginPath();
  ctx.moveTo(xr, yt); ctx.lineTo(xr + dx, yt - dy); ctx.lineTo(xr + dx, yb - dy); ctx.lineTo(xr, yb);
  ctx.stroke();
  ctx.restore();
}
