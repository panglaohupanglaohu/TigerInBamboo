/**
 * order-badge.js — 小队头顶那面「待命」小盾旗：屏幕空间定尺 + 竖向避让（重构自 REACode/src/orderbadge.js）。
 *
 * 来源 827561690896162816（2017-02-03）："I'm trying to figure out spears. Anyone know of a game that does spears well?"
 *   —— 原文讲的是矛不是 HUD，旗子完全从画面读出（仅展示 + 观察）。
 * 画面（410×414，24 帧）：每队头顶一面蓝底白边 heater 盾，盾心深蓝「!」，顶上压一根深色横杆；
 *   6× 裁剪量到 26×34（宽高比 0.76），近队 29×35、坡上 30×36 —— **远处那面没有变小** → 屏幕空间定尺精灵；
 *   压在山脊上也不被裁 → 最后一遍画的 HUD 层；一队一面（20+ 兵只有 4–5 面）。
 * 定尺的代价是扎堆时重叠 → layoutBadges 做竖向避让：同列重叠往上顶（下面是小队本身）。
 *
 * 本仓此前没有对应实现（squad-hud.js / squad-standard.js 是血条与军旗，不是待命盾旗）。
 * 2D canvas 绘制（drawBadge/drawBadgeLayer）与原模块一致；另加纯软件光栅 rasterBadge()，
 * 让 three 显示层（Sprite sizeAttenuation:false = 定尺）与 node 测试都不依赖 DOM。
 */

export const BADGE = Object.freeze({
  w: 26, h: 34,          // 410×414 片子里量到的像素尺寸（6× 裁剪反算）
  aspect: 0.76,          // 26/34
  barH: 3,               // 顶上深色横杆
  barOverhang: 0.16,     // 横杆每边比盾宽出的比例
  gap: 3,                // 避让最小间距
  colors: Object.freeze({
    field: '#6fa9d8',    // 盾面（片子蓝簇均值 #6193b3，取偏亮一档）
    edge: '#f9fdfe',     // 白描边
    glyph: '#22334d',    // 感叹号
    bar: '#2f3b4d',      // 横杆
  }),
});

/** 状态 → 字形。片子只拍到「!」；另两种是同系统推断。 */
export const GLYPHS = Object.freeze({
  order: '!',    // 实测：还没下令
  routed: '×',   // 推断：溃败
  rally: '+',    // 推断：集合
});

/** 定尺：不管深度永远 BADGE.w × BADGE.h（保留成函数，让"定尺"在代码里显式可见） */
export function badgeSize() {
  return { w: BADGE.w, h: BADGE.h };
}

/** 反例：按世界尺寸投影（depth = 相机距离 / 参考距离），仅做 A/B。 */
export function naiveSize(depth) {
  const k = 1 / Math.max(0.15, depth);
  return { w: BADGE.w * k, h: BADGE.h * k };
}

/**
 * 布局：squads [{x,y,state}]（屏幕像素，y 向下；x,y 为小队包围盒顶中点）→ 每面旗左上角 bx,by。
 * 锚点抬高 0.45×旗高；同列（横向重叠）往上顶。state 为空或 'none' 的不画。
 * 与原模块（REACode/src/orderbadge.js）的差异：原作按 by 升序、`b.by -= need` —— 下面那面旗被挪到
 * 2·b.by − a.by − h − gap，仍可能压着 a（6 个小队挤一处时实测 4 对重叠）。这里改为从最下面那面起放，
 * 往上的每面若与已放好的任一面横向重叠且竖向相交，就顶到它上方 gap 处，反复直到不再相交——"往上顶"的原意。
 */
export function layoutBadges(squads) {
  const { w, h } = badgeSize();
  const list = squads
    .filter((s) => s.state && s.state !== 'none')
    .map((s) => ({ ...s, bx: s.x - w / 2, by: s.y - h * 1.45 }))
    .sort((a, b) => b.by - a.by);

  const placed = [];
  for (const b of list) {
    for (let moved = true; moved;) {
      moved = false;
      for (const a of placed) {
        if (Math.abs(a.bx - b.bx) >= w + 2) continue;
        if (b.by + h + BADGE.gap <= a.by || a.by + h + BADGE.gap <= b.by) continue;
        b.by = a.by - h - BADGE.gap;
        moved = true;
      }
    }
    placed.push(b);
  }
  return list.sort((a, b) => a.by - b.by);
}

/** 两两检查布局后的旗是否互相重叠（测试/页面统计用） */
export function overlaps(list) {
  const { w, h } = badgeSize();
  let n = 0;
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j];
    if (Math.abs(a.bx - b.bx) < w && Math.abs(a.by - b.by) < h) n++;
  }
  return n;
}

/** 盾形路径（heater shield：直上边 + 收尖下摆） */
export function shieldPath(ctx, x, y, w, h) {
  const shoulder = y + h * 0.62;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, shoulder);
  ctx.quadraticCurveTo(x + w, y + h * 0.84, x + w / 2, y + h);
  ctx.quadraticCurveTo(x, y + h * 0.84, x, shoulder);
  ctx.closePath();
}

/** 画一面旗（ctx 已是屏幕像素坐标系） */
export function drawBadge(ctx, x, y, state = 'order', opts = {}) {
  const { w, h } = badgeSize();
  const c = { ...BADGE.colors, ...(opts.colors || {}) };
  const bw = w * (1 + BADGE.barOverhang * 2);
  ctx.fillStyle = c.bar;
  ctx.fillRect(x - w * BADGE.barOverhang, y - BADGE.barH - 1, bw, BADGE.barH + 1);
  shieldPath(ctx, x, y, w, h);
  ctx.fillStyle = c.field;
  ctx.fill();
  ctx.strokeStyle = c.edge;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  const inset = Math.max(2.2, w * 0.16);
  shieldPath(ctx, x + inset, y + inset, w - inset * 2, h - inset * 2);
  ctx.lineWidth = 1.1;
  ctx.stroke();
  const g = GLYPHS[state];
  if (g) {
    ctx.fillStyle = c.glyph;
    ctx.font = `700 ${Math.round(h * 0.5)}px ui-sans-serif,-apple-system,"Helvetica Neue",sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(g, x + w / 2, y + h * 0.44);
  }
  return { x, y, w, h };
}

/** 画整层（调用方保证最后一遍画、不被遮挡），返回每面旗矩形 */
export function drawBadgeLayer(ctx, squads) {
  const out = [];
  for (const b of layoutBadges(squads)) out.push(drawBadge(ctx, b.bx, b.by, b.state));
  return out;
}

const hex = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];

/** 盾形内部判定（与 shieldPath 同一轮廓：二次曲线下摆按参数解析） */
function insideShield(px, py, x, y, w, h) {
  if (py < y || py > y + h || px < x || px > x + w) return false;
  const shoulder = y + h * 0.62;
  if (py <= shoulder) return true;
  // 下摆：右侧曲线 P0=(x+w,shoulder) P1=(x+w,y+.84h) P2=(x+w/2,y+h)；解 t 使 Y(t)=py，再比较半宽
  const y0 = shoulder, y1 = y + h * 0.84, y2 = y + h;
  const a = y0 - 2 * y1 + y2, b = 2 * (y1 - y0), c = y0 - py;
  let t;
  if (Math.abs(a) < 1e-9) t = -c / b; else { const disc = Math.max(0, b * b - 4 * a * c); t = (-b + Math.sqrt(disc)) / (2 * a); if (t < 0 || t > 1) t = (-b - Math.sqrt(disc)) / (2 * a); }
  t = Math.max(0, Math.min(1, t));
  const half = (1 - t) * (1 - t) * (w / 2) + 2 * (1 - t) * t * (w / 2);   // 相对中线的半宽
  return Math.abs(px - (x + w / 2)) <= half;
}

/**
 * 纯软件光栅：一面旗画进 RGBA 缓冲（宽 W 高 H，像素缩放 scale），不依赖 DOM。
 * 横杆在上方 barH+1 像素，盾体在下；描边与内框各 ~1.5px；字形用矩形笔画（! / × / +）。
 * 返回 { width, height, data, rect }，rect 是盾体在缓冲里的位置。
 */
export function rasterBadge(state = 'order', { scale = 2, colors = {} } = {}) {
  const { w, h } = badgeSize();
  const c = { ...BADGE.colors, ...colors };
  const pad = Math.ceil(w * BADGE.barOverhang) + 1;
  const W = Math.round((w + pad * 2) * scale), H = Math.round((h + BADGE.barH + 3) * scale);
  const data = new Uint8ClampedArray(W * H * 4);
  const ox = pad, oy = BADGE.barH + 2;
  const put = (i, rgb) => { data[i] = rgb[0]; data[i + 1] = rgb[1]; data[i + 2] = rgb[2]; data[i + 3] = 255; };
  const field = hex(c.field), edge = hex(c.edge), glyph = hex(c.glyph), bar = hex(c.bar);
  const inset = Math.max(2.2, w * 0.16);
  const g = GLYPHS[state];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const px = (i + 0.5) / scale, py = (j + 0.5) / scale, k = (j * W + i) * 4;
    if (py >= oy - BADGE.barH - 1 && py < oy && px >= ox - w * BADGE.barOverhang && px <= ox + w * (1 + BADGE.barOverhang)) { put(k, bar); continue; }
    if (!insideShield(px, py, ox, oy, w, h)) continue;
    const outer = !insideShield(px, py, ox + 1.3, oy + 1.3, w - 2.6, h - 2.6);
    const inIn = insideShield(px, py, ox + inset, oy + inset, w - inset * 2, h - inset * 2);
    const inRing = !inIn && insideShield(px, py, ox + inset - 1.1, oy + inset - 1.1, w - inset * 2 + 2.2, h - inset * 2 + 2.2);
    let col = outer || inRing ? edge : field;
    if (g && !outer && !inRing) {
      const u = (px - ox) / w - 0.5, v = (py - oy) / h;   // u ∈ [-.5,.5]，v ∈ [0,1]
      const sw = 0.075;
      let hitG = false;
      if (g === '!') hitG = (Math.abs(u) < sw && v > 0.2 && v < 0.5) || (Math.abs(u) < sw && v > 0.57 && v < 0.67);
      else if (g === '+') hitG = (Math.abs(u) < sw && v > 0.24 && v < 0.64) || (Math.abs(v - 0.44) < sw * 0.8 && Math.abs(u) < 0.26);
      else if (g === '×') { const d1 = Math.abs(u - (v - 0.44) * 1.3), d2 = Math.abs(u + (v - 0.44) * 1.3); hitG = (d1 < sw || d2 < sw) && Math.abs(v - 0.44) < 0.2; }
      if (hitG) col = glyph;
    }
    put(k, col);
  }
  return { width: W, height: H, data, rect: { x: ox * scale, y: oy * scale, w: w * scale, h: h * scale } };
}

/**
 * 像素验证：找旗面颜色（蓝色域）的连通块，返回包围盒 —— "定尺"靠在渲染结果里量出来，不是靠说。
 * imgData 为 {data,width?,height?}（ImageData 或 rasterBadge 的输出）。
 */
export function measureBadges(imgData, W, H, field = BADGE.colors.field) {
  const [fr, fg, fb] = hex(field);
  const hit = (i) => Math.abs(imgData.data[i] - fr) < 26 && Math.abs(imgData.data[i + 1] - fg) < 26 && Math.abs(imgData.data[i + 2] - fb) < 26;
  const seen = new Uint8Array(W * H);
  const boxes = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = y * W + x;
    if (seen[p] || !hit(p * 4)) continue;
    const st = [p]; seen[p] = 1;
    let minx = x, maxx = x, miny = y, maxy = y, n = 0;
    while (st.length) {
      const q = st.pop(); const qx = q % W, qy = (q - qx) / W; n++;
      if (qx < minx) minx = qx; if (qx > maxx) maxx = qx;
      if (qy < miny) miny = qy; if (qy > maxy) maxy = qy;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = qx + dx, ny = qy + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const r = ny * W + nx;
        if (!seen[r] && hit(r * 4)) { seen[r] = 1; st.push(r); }
      }
    }
    if (n > 60) boxes.push({ x: minx, y: miny, w: maxx - minx + 1, h: maxy - miny + 1, px: n });
  }
  return boxes;
}

/**
 * Sprite（sizeAttenuation:false）定尺换算：要在视口高 viewportH 像素里显示 px 像素高，
 * 透视相机下 sprite.scale = px·2 / (P11·viewportH)，P11 = 1/tan(fov/2)。
 */
export function spriteScaleForPixels(px, viewportH, fovDeg = 50) {
  const p11 = 1 / Math.tan((fovDeg * Math.PI / 180) / 2);
  return (px * 2) / (p11 * viewportH);
}
