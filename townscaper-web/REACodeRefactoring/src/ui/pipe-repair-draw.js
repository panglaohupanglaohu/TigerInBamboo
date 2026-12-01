/**
 * pipe-repair-draw.js — 原版 REACode/src/piperepair.js 的等距投影画图部分（第 58 批 c3 拆出：算法在 core/pipe-repair.js，
 * 这里只管 canvas 2D）。793806535898136576 帧里白色圆管 + 灰色法兰、红色线框盒 = 漏口格、黄色 = 选中格。
 */
import { DIRS, idx, bit } from '../core/pipe-repair.js';

/* ------------------------------------------------------------ 画（等距投影） */

/** 等距投影：世界 (x,y,z) → 屏幕。y 向上。 */
export function project(x, y, z, s = 24) {
  return { sx: (x - z) * s * 0.866, sy: (x + z) * s * 0.5 - y * s };
}

/**
 * 把网格画成"管子 + 线框盒"。红色盒 = 有 leak 的格子，黄色 = 当前选中的格子。
 * 管子用粗线近似（帧里就是白色圆管 + 灰色法兰），这里只求"读得出拓扑"。
 */
export function drawPipes(ctx, g, lib, { s = 24, ox = 0, oy = 0, leaks = [], select = -1, showBoxes = true } = {}) {
  const leakSet = new Set();
  for (const l of leaks) { leakSet.add(l.a); if (l.b >= 0) leakSet.add(l.b); }
  // 画家算法：按 (x+z+y) 从远到近
  const order = [];
  for (let y = 0; y < g.H; y++) {
    for (let z = 0; z < g.D; z++) {
      for (let x = 0; x < g.W; x++) {
        const i = idx(g, x, y, z);
        if (g.cells[i]) order.push({ i, x, y, z, key: x + z + y * 0.4 });
      }
    }
  }
  order.sort((a, b) => a.key - b.key);

  for (const o of order) {
    const p = project(o.x + 0.5, o.y + 0.5, o.z + 0.5, s);
    const cx = ox + p.sx, cy = oy + p.sy;
    const mask = g.mod[o.i] >= 0 ? lib[g.mod[o.i]].mask : 0;
    // 管身：每个开口画一段朝外的粗线
    ctx.lineCap = 'round';
    for (let d = 0; d < 6; d++) {
      if (!(mask & bit(d))) continue;
      if (d === 2 || d === 3) continue;      // 竖直口用竖线段表示
      const v = DIRS[d];
      const q = project(o.x + 0.5 + v.x * 0.5, o.y + 0.5, o.z + 0.5 + v.z * 0.5, s);
      ctx.strokeStyle = 'rgba(30,32,36,0.55)';
      ctx.lineWidth = 13;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ox + q.sx, oy + q.sy); ctx.stroke();
      ctx.strokeStyle = '#dfe3e8';
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ox + q.sx, oy + q.sy); ctx.stroke();
    }
    if (mask & (bit(2) | bit(3))) {
      const h = mask & bit(3) ? -0.5 : 0.5;
      const q = project(o.x + 0.5, o.y + 0.5 + h, o.z + 0.5, s);
      ctx.strokeStyle = 'rgba(30,32,36,0.55)'; ctx.lineWidth = 13;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ox + q.sx, oy + q.sy); ctx.stroke();
      ctx.strokeStyle = '#dfe3e8'; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ox + q.sx, oy + q.sy); ctx.stroke();
    }
    // 法兰
    ctx.fillStyle = '#c8ccd2';
    ctx.beginPath(); ctx.arc(cx, cy, 7.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#eef1f4';
    ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, 7); ctx.fill();

    if (showBoxes && (leakSet.has(o.i) || o.i === select)) {
      drawCellBox(ctx, o.x, o.y, o.z, s, ox, oy, o.i === select ? '#e8d24a' : '#d6483c');
    }
  }
}

/** 一个格子的线框立方体（帧里那些红色网格盒）。 */
export function drawCellBox(ctx, x, y, z, s, ox, oy, color) {
  const pts = [];
  for (let k = 0; k < 8; k++) {
    const px = x + (k & 1 ? 1 : 0), py = y + (k & 2 ? 1 : 0), pz = z + (k & 4 ? 1 : 0);
    const q = project(px, py, pz, s);
    pts.push({ x: ox + q.sx, y: oy + q.sy });
  }
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (const [a, b] of E) { ctx.moveTo(pts[a].x, pts[a].y); ctx.lineTo(pts[b].x, pts[b].y); }
  ctx.stroke();
}

