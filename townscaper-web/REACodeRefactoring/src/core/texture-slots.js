/**
 * texture-slots.js — 一张图集 + 命名槽位：换贴图只换像素，不动几何。
 * 重构自 REACode/src/textureslots.js（实验页 REACode/textureslotslab.html）。
 * 本仓 src/core/atlas.js / town-skin.js 管的是"程序化画出一套皮肤"；这里管"皮肤可以整张换掉"这条不变量。
 * 重构差异：图集先在**纯像素**层画（makeAtlasData，Node 可跑、可逐像素断言），canvas 只是最后 putImageData 的外壳。
 *
 * ── 原文 ──────────────────────────────────────────────────────────────
 *   1430227487376781317（2021-08-24）："Plus you can change the in-game textures now! So I guess the game is now
 *     (in the most liberal use of the word) 'moddable'"
 *   原文没给参数，只给了一个能力：贴图可以在游戏里换。要落地的是"换的时候不许动别的"这条不变量。
 *
 * ── 帧实测（512²，f030 编辑器窗口是唯一直接证据）─────────────────────────
 *   · 窗口里是**一张图集**：木纹横板、砖行、窗、石灰墙、深灰块、草各自成小块排在一张图上；
 *   · 用大号蓝笔刷在图集上涂；回到游戏（f070）墙面变成蓝底 + 深蓝斑块，岛的轮廓、描边、窗洞全都没变；
 *   · 单块约 32px（编辑窗 96px / 3× 缩略，**估计值**）；槽间距一致，无 padding。
 *   · 墙面之外颜色分布几乎不变（f000 蓝带 131092 px vs f070 199581 px，差的是墙那一片）→ 改的是墙槽。
 *
 * ── 为什么这样写 ────────────────────────────────────────────────────
 *   ① 槽位 = 一块矩形 + 平铺尺度，不是"一个材质对象"；换图集只重取 pattern，几何 / UV 一律不碰。
 *   ② 必须能证明"没重建"：geometryBuilds 计数，换前 1、换后还是 1。
 *   ③ 槽位要能单独认出被改的范围：diffOutsideSlots 断言"允许槽之外的像素差 = 0"。
 *   ④ pattern 缓存按**图集身份**分桶（第一版只按 slot+scale，A/B 两图集命中同一缓存、差异 0.00%）。
 */

export const MEASURED = {
  cellPx: 32, editorPx: 96, editorScale: 3, wallBandBefore: 131092, wallBandAfter: 199581, src: '1430227487376781317',
  /**
   * ★ 第 58 批实测（1430227487376781317.mp4，512×512，Chrome <video> 逐帧解码 t=1.5s / 2.0s，tools/pixprobe.mjs decodePNG）：
   *   · 窗口标题读作 "TownColor.png @ 200%"：缩放是 **200%**，不是原版写的"3× 缩略"。
   *   · 图集在视频里的显示范围 x 181..437、y 110..366 → **256×256 视频像素**（四周是更暗的画布底 40 级）。
   *   · 录屏是 1:1：Windows 标题栏的 —/□ 按钮字形各 10 px 宽（100% DPI 下就是 10 px）。
   *   · 纹素 = 2 视频像素：竖/横边能量 79% / 83% 落在同一奇偶相位上（最近邻 2× 放大的指纹），窗框条都是 "##..##" 2px 宽 2px 间隔。
   *   → TownColor.png = 256 / 2 = **128×128 纹素**。
   *   · 图集**不是均匀格子**：按底色 (76,72,72) 做连通域，窗块宽一律 **9 纹素**（7 块：9×34、9×35、9×26、9×33、9×18、9×18、9×14），
   *     右上紫绿块 **33×34**（32 纹素 + 1 描边），左侧大块 68×94。边能量按周期归并，只有 32 纹素周期有抬升（1.25，4/8/16 ≤ 1.06）。
   *   所以能量到的"槽"是：128 纹素图集上的 **32 纹素粗块**（= 图集 1/4），窗是 9 纹素细模块。
   *   原版 cellPx 32 数值碰巧相同，但它是"256 图集 ÷ 8"（UV 跨度 1/8），实测是"128 图集 ÷ 4"（UV 跨度 1/4）。
   */
  film: { atlasPx: 256, zoom: 2, captureScale: 1, atlasTexels: 128, block: 32, windowW: 9, cornerBlock: [33, 34], periodLift32: 1.25, frames: 't=1.5s,2.0s' },
};

export const SLOTS = ['stone', 'plaster', 'roof', 'glass', 'wood', 'grass'];

/** 图集布局：256×256，8 列 × 8 行，每格 32px。槽位 = 格坐标；换图集时布局不变 → UV 不变。 */
export const ATLAS = {
  size: 256,
  cell: 32,
  cols: 8,
  rect: { stone: [0, 0], plaster: [1, 0], roof: [2, 0], glass: [3, 0], wood: [4, 0], grass: [5, 0] },
};

/** 片中实测布局（MEASURED.film）：128 纹素图集、32 纹素粗块 4×4；六个槽排两行。UV 跨度 1/4。 */
export const FILM_ATLAS = {
  size: MEASURED.film.atlasPx / (MEASURED.film.zoom * MEASURED.film.captureScale),
  cell: MEASURED.film.block,
  cols: MEASURED.film.atlasPx / (MEASURED.film.zoom * MEASURED.film.captureScale) / MEASURED.film.block,
  rect: { stone: [0, 0], plaster: [1, 0], roof: [2, 0], glass: [3, 0], wood: [0, 1], grass: [1, 1] },
};

/** mod 版只允许改这两个槽（"只改了墙"）。 */
export const MOD_SLOTS = ['stone', 'plaster'];

/** 槽位 → UV 矩形 [u0, v0, u1, v1]（v 向下，与图集像素行一致）。几何只认这个，图集换了它也不变。 */
export function slotUV(slot, layout = ATLAS) {
  if (!layout || typeof layout !== 'object') layout = ATLAS;     // 兼容 SLOTS.map(slotUV)（第二参是下标）
  const [cx, cy] = layout.rect[slot] || [0, 0];
  const s = layout.cell / layout.size;
  return [cx * s, cy * s, (cx + 1) * s, (cy + 1) * s];
}

/* ── 纯像素画布：只做本模块用到的几样（alpha 混合 fillRect / 横竖线 / 椭圆 / 凸多边形）── */
function pixelCanvas(size) {
  const data = new Uint8ClampedArray(size * size * 4);
  let clip = [0, 0, size, size], ox = 0, oy = 0;
  const blend = (x, y, c) => {
    if (x < clip[0] || y < clip[1] || x >= clip[2] || y >= clip[3]) return;
    const i = (y * size + x) * 4, a = c[3] ?? 1;
    data[i] = data[i] * (1 - a) + c[0] * a;
    data[i + 1] = data[i + 1] * (1 - a) + c[1] * a;
    data[i + 2] = data[i + 2] * (1 - a) + c[2] * a;
    data[i + 3] = 255;
  };
  return {
    data, size,
    region(x, y, w, h) { ox = x; oy = y; clip = [x, y, x + w, y + h]; },
    rect(x, y, w, h, c) {
      const x0 = Math.round(ox + x), y0 = Math.round(oy + y), x1 = Math.round(ox + x + w), y1 = Math.round(oy + y + h);
      for (let yy = y0; yy < Math.max(y1, y0 + 1); yy++) for (let xx = x0; xx < Math.max(x1, x0 + 1); xx++) blend(xx, yy, c);
    },
    hline(y, c) { const yy = Math.floor(oy + y); for (let x = clip[0]; x < clip[2]; x++) blend(x, yy, c); },
    vline(x, y0, y1, c) { const xx = Math.floor(ox + x); for (let y = Math.floor(oy + y0); y < Math.floor(oy + y1); y++) blend(xx, y, c); },
    ellipse(x, y, rx, ry, rot, c) {
      const cs = Math.cos(rot), sn = Math.sin(rot), R = Math.max(rx, ry);
      for (let yy = Math.floor(oy + y - R); yy <= Math.ceil(oy + y + R); yy++) for (let xx = Math.floor(ox + x - R); xx <= Math.ceil(ox + x + R); xx++) {
        const dx = xx + 0.5 - ox - x, dy = yy + 0.5 - oy - y;
        const u = (dx * cs + dy * sn) / rx, v = (-dx * sn + dy * cs) / ry;
        if (u * u + v * v <= 1) blend(xx, yy, c);
      }
    },
    poly(pts, c) {
      for (let yy = clip[1]; yy < clip[3]; yy++) for (let xx = clip[0]; xx < clip[2]; xx++) {
        const px = xx + 0.5 - ox, py = yy + 0.5 - oy;
        let s = 0, ok = true;
        for (let i = 0; i < pts.length && ok; i++) {
          const a = pts[i], b = pts[(i + 1) % pts.length];
          const k = (b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0]);
          const g = Math.sign(k); if (!g) continue;
          if (!s) s = g; else if (g !== s) ok = false;
        }
        if (ok) blend(xx, yy, c);
      }
    },
  };
}

const lcgRnd = (seed, mul = 1664525, add = 1013904223) => { let s = seed >>> 0; return () => ((s = (Math.imul(s, mul) + add) >>> 0) / 4294967296); };
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 1];

/**
 * 纯像素图集（RGBA, size²）。kind = 'default' | 'mod'。
 * ⚠ roof / glass / wood / grass 两版必须**逐像素一致**（原模块第一版顺手改了 mod 屋瓦色，反测"允许区外改动"降不到 0，差 0.50%）。
 */
export function makeAtlasData(kind = 'default', { layout = ATLAS, size = layout.size } = {}) {
  const g = pixelCanvas(size), C = layout.cell, mod = kind === 'mod';
  g.rect(0, 0, size, size, hex('#3b3b3b'));
  const put = (slot, fn) => { const [cx, cy] = layout.rect[slot]; g.region(cx * C, cy * C, C, C); fn(); g.region(0, 0, size, size); };
  const noise = (c, amp, n, seed = 7) => {
    const rnd = lcgRnd(seed);
    for (let i = 0; i < n; i++) { const d = (rnd() * 2 - 1) * amp; g.rect(rnd() * C, rnd() * C, 1 + rnd() * 2, 1 + rnd() * 2, [c[0] + d, c[1] + d, c[2] + d, 0.55]); }
  };
  put('stone', () => {
    g.rect(0, 0, C, C, hex(mod ? '#4a7ea0' : '#c9c4b6'));
    const line = mod ? [28, 60, 86, 0.55] : [120, 112, 96, 0.55];
    for (let r = 1; r < 4; r++) g.hline((r * C) / 4, line);                       // 横向砖缝 4 行
    for (let r = 0; r < 4; r++) { const off = ((r % 2) * C) / 4; g.vline(off + C / 4, (r * C) / 4, ((r + 1) * C) / 4, line); }  // 交错半格
    noise(mod ? [74, 126, 160] : [201, 196, 182], 8, 160);
    if (mod) {
      // 叠深蓝斑块 —— 对应 f070 墙上"蓝底 + 深蓝团"
      const rnd = lcgRnd(991, 1103515245, 12345);
      for (let i = 0; i < 7; i++) { const x = rnd() * C, y = rnd() * C, w = 5 + rnd() * 11, h = 3 + rnd() * 6; g.ellipse(x, y, w / 2, h / 2, rnd() * 3.14, [22, 74, 132, 0.72]); }
    }
  });
  put('plaster', () => { g.rect(0, 0, C, C, hex(mod ? '#3f7290' : '#e8e3d6')); noise(mod ? [63, 114, 144] : [232, 227, 214], 5, 220, 13); });
  put('roof', () => { g.rect(0, 0, C, C, hex('#c9752f')); for (let r = 1; r < 6; r++) g.hline((r * C) / 6, [90, 40, 20, 0.5]); noise([200, 120, 50], 12, 140, 31); });
  put('glass', () => { g.rect(0, 0, C, C, hex('#4c6f79')); g.poly([[0, C * 0.7], [C * 0.7, 0], [C, 0], [0, C]], [180, 220, 225, 0.28]); });
  put('wood', () => { g.rect(0, 0, C, C, hex('#9a6a3c')); for (let r = 1; r < 5; r++) g.hline((r * C) / 5, [60, 36, 18, 0.45]); noise([154, 106, 60], 10, 120, 47); });
  put('grass', () => { g.rect(0, 0, C, C, hex('#73734f')); noise([115, 115, 80], 13, 260, 59); });
  return { width: size, height: size, data: g.data, kind, layout };
}

const defaultCreateCanvas = () => (typeof document !== 'undefined' ? document.createElement('canvas') : null);

/** 原模块同名接口：返回一张画好的 canvas（像素来自 makeAtlasData）。无 DOM 时返回像素对象本身。 */
export function makeAtlas(kind = 'default', { layout = ATLAS, size = layout.size, createCanvas = defaultCreateCanvas } = {}) {
  const px = makeAtlasData(kind, { layout, size });
  const cv = createCanvas?.();
  if (!cv) return px;
  cv.width = cv.height = size;
  const g = cv.getContext('2d');
  const img = g.createImageData(size, size);
  img.data.set(px.data);
  g.putImageData(img, 0, 0);
  cv.pixels = px;
  return cv;
}

/** 取像素（canvas 或 makeAtlasData 的对象都行）。 */
export function atlasPixels(atlas) {
  if (!atlas) return null;
  if (atlas.data && atlas.width) return atlas;
  if (atlas.pixels) return atlas.pixels;
  const g = atlas.getContext('2d', { willReadFrequently: true });
  return g.getImageData(0, 0, atlas.width, atlas.height);
}

/** 两张图集的逐像素差：{ inside, outside, bySlot }；allowed 槽之外 outside 必须为 0（原则 ③）。 */
export function diffOutsideSlots(a, b, allowed = MOD_SLOTS, layout = atlasPixels(a).layout || ATLAS) {
  const A = atlasPixels(a), B = atlasPixels(b), S = A.width, C = layout.cell;
  const allowedRect = allowed.map((s) => layout.rect[s]);
  const bySlot = Object.fromEntries(SLOTS.map((s) => [s, 0]));
  let inside = 0, outside = 0;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4;
    if (A.data[i] === B.data[i] && A.data[i + 1] === B.data[i + 1] && A.data[i + 2] === B.data[i + 2]) continue;
    const col = Math.floor(x / C), row = Math.floor(y / C);
    const slot = SLOTS.find((s) => layout.rect[s][0] === col && layout.rect[s][1] === row);
    if (slot) bySlot[slot]++;
    if (allowedRect.some(([cx, cy]) => cx === col && cy === row)) inside++; else outside++;
  }
  return { inside, outside, bySlot, outsidePct: (outside / (S * S)) * 100 };
}

/**
 * 槽位表：持有图集与"哪些槽被改过"的记录。换图集 = setAtlas()：只清 pattern 缓存 + bump version，不碰几何。
 */
export class TextureSlots {
  constructor(atlas, { createCanvas = defaultCreateCanvas, layout = atlasPixels(atlas)?.layout || ATLAS } = {}) {
    this.atlas = atlas || null;
    this.layout = layout;
    this.patterns = new Map();
    this.version = 1;
    this._ids = new WeakMap();
    this._nextId = 1;
    this.geometryBuilds = 0;      // 只有 buildGeometry() 会加
    this.swaps = 0;
    this._dirtySlots = new Set();
    this.createCanvas = createCanvas;
  }
  setAtlas(atlas, { dirty = SLOTS } = {}) {
    this.atlas = atlas;
    this.patterns.clear();        // 只丢 pattern，UV / 索引表一个都没动
    this.version++;
    this.swaps++;
    this._dirtySlots = new Set(dirty);
    return this.version;
  }
  get dirtySlots() { return [...this._dirtySlots]; }
  buildGeometry() { this.geometryBuilds++; }
  idOf(atlas) {
    if (!atlas) return 0;
    if (!this._ids.has(atlas)) this._ids.set(atlas, this._nextId++);
    return this._ids.get(atlas);
  }
  /** 取槽位的平铺 pattern（需要 2D canvas）；scale 把 32px 的格子铺成需要的世界尺度。 */
  pattern(ctx, slot, scale = 1, atlas = this.atlas) {
    const key = this.idOf(atlas) + ':' + slot + '@' + scale;
    if (this.patterns.has(key)) return this.patterns.get(key);
    const [cx, cy] = this.layout.rect[slot] || [0, 0];
    const C = this.layout.cell;
    const sub = this.createCanvas();
    sub.width = sub.height = C;
    const sg = sub.getContext('2d');
    if (atlas.getContext) sg.drawImage(atlas, cx * C, cy * C, C, C, 0, 0, C, C);
    else {
      const px = atlasPixels(atlas), img = sg.createImageData(C, C);
      for (let y = 0; y < C; y++) img.data.set(px.data.subarray(((cy * C + y) * px.width + cx * C) * 4, ((cy * C + y) * px.width + cx * C + C) * 4), y * C * 4);
      sg.putImageData(img, 0, 0);
    }
    const p = ctx.createPattern(sub, 'repeat');
    if (p && p.setTransform && typeof DOMMatrix !== 'undefined') p.setTransform(new DOMMatrix([scale, 0, 0, scale, 0, 0]));
    this.patterns.set(key, p);
    return p;
  }
  /** 某个槽在当前图集里的平均色（纯像素，Node 可用）。 */
  slotAvg(slot, atlas = this.atlas) {
    const px = atlasPixels(atlas);
    const [cx, cy] = this.layout.rect[slot] || [0, 0];
    const C = this.layout.cell;
    let r = 0, g = 0, b = 0;
    for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { const i = ((cy * C + y) * px.width + cx * C + x) * 4; r += px.data[i]; g += px.data[i + 1]; b += px.data[i + 2]; }
    const n = C * C;
    return [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
  }
  get stats() { return { version: this.version, swaps: this.swaps, geometryBuilds: this.geometryBuilds }; }
}

/**
 * 共享 World → 槽位分配（重构版接线）：每个实心体素的顶面 / 侧面该用哪个槽。
 * 岩石顶 = grass、岩石侧 = stone、建筑顶 = roof、建筑侧 = plaster（每 3 格一扇 glass 窗、底层门洞 wood）。
 * 只依赖 World 的位掩码；返回 { faces:[{id, lv, side:'top'|'wall', slot}], counts }。
 */
export function worldSlots(world) {
  const faces = [], counts = Object.fromEntries(SLOTS.map((s) => [s, 0]));
  for (const c of world.grid.cells) {
    const m = world.solid[c.id]; if (!m) continue;
    const t = 32 - Math.clz32(m);
    for (let lv = 1; lv <= t; lv++) {
      if (!((m >> (lv - 1)) & 1)) continue;
      const rock = ((world.rock[c.id] >> (lv - 1)) & 1) === 1;
      const above = ((m >> lv) & 1) === 1;
      if (!above) { const slot = rock ? 'grass' : 'roof'; faces.push({ id: c.id, lv, side: 'top', slot }); counts[slot]++; }
      const exposed = c.edgeNeighbors.some((j) => j < 0 || !((world.solid[j] >> (lv - 1)) & 1));
      if (!exposed) continue;
      const groundFloor = lv === 1 || ((world.rock[c.id] >> (lv - 2)) & 1) === 1;   // 建筑最底一层 → 门洞木
      const slot = rock ? 'stone' : groundFloor ? 'wood' : (c.id + lv) % 3 === 0 ? 'glass' : 'plaster';
      faces.push({ id: c.id, lv, side: 'wall', slot }); counts[slot]++;
    }
  }
  return { faces, counts };
}
