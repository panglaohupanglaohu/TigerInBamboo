/**
 * decal-field.js — 贴花不是"贴上去一层"就完事：它**每帧继续往上叠**，所以会长出抖动（boil）。
 * （重构自 REACode/src/decalfield.js）
 *
 * 来源 1427721874490933250（2021-08-17，texture）：
 *   "Here's a very quick technical test. Though this one is continuously adding decals,
 *    so it looks a bit like claymation or line boil. ... And obviously you'd need
 *    some padding for the seams."
 *
 * 画面观察（24 帧总览，512²，镜头不动）：
 *   · 前 8 帧：黄绿地面上一片灰紫小方块，**按格贴**（块 ≈34px、格距 ≈40px），块间留黄缝；
 *   · 12 帧之后块变细变碎、位置在挪 —— 每帧加新的、旧的不删；
 *   · 相机和几何都不动，画面却在"呼吸"：claymation / line boil。
 * 为什么持续加会 boil 而不是越叠越黑：每张新贴花带自己的随机相位（位置/角度/软硬/不透明度），
 *   只改它覆盖的几十个像素，整片颜色分布在慢慢"换人"。旋钮 = 每帧加多少（rate）+ 每张抖多少（jitter）。
 * "you'd need some padding for the seams"：按格贴必然在格界被裁一刀 → 边界上一条亮度阶跃；
 *   修法是每格允许画到格外（出血 pad），边界两侧覆盖率因此连续。seamStep() 量的就是这条阶跃。
 *
 * 与本仓已有实现的分工：src/core/decal-accum.js 是"图集 + chart padding"的累积贴花（另一条帖子口径），
 * 本文件是 1427721874490933250 的**逐格持续叠加 + boil/接缝量测**。
 *
 * 重构差异：原作的笔刷、染色、量测全部依赖 DOM canvas，Node 里跑不了。这里补了一条**纯软件光栅**：
 *   stampMask()（笔刷 alpha 场）+ DecalField.renderToBuffer()（旋转双线性采样 + source-over 混合），
 *   boil()/seamStep()/audit() 都接受 canvas 或 {width,height,data} 缓冲，浏览器与 Node 结果同口径。
 *   原作的 DOM 路径（makeStamp/render）原样保留，实验页用它对照。
 */

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** '#rrggbb' → [r,g,b] */
export function hexRgb(hex) {
  const s = hex.replace('#', '');
  const n = parseInt(s.length === 3 ? s.split('').map((c) => c + c).join('') : s, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** 笔刷轮廓（与 makeStamp 同一套随机序列）：方片 = 四边各两个抖动点；lobes = 极坐标噪声轮廓 */
function stampOutline(size, { seed = 7, lobes = 7, shape = 'square' } = {}) {
  const rnd = mulberry32(seed);
  const cx = size / 2, cy = size / 2, R = size / 2;
  const pts = [];
  if (shape === 'square') {
    const k = 0.94;
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let e = 0; e < 4; e++) {
      const a = corners[e], b = corners[(e + 1) % 4];
      for (let t = 0; t <= 2; t++) {
        const f = t / 2;
        const jx = (1 - Math.abs(f - 0.5) * 2) * (rnd() - 0.5) * 0.22;
        const jy = (1 - Math.abs(f - 0.5) * 2) * (rnd() - 0.5) * 0.22;
        pts.push([cx + ((a[0] * (1 - f) + b[0] * f) + jx) * R * k, cy + ((a[1] * (1 - f) + b[1] * f) + jy) * R * k]);
      }
    }
    return pts;
  }
  const n = lobes + 2;
  const radii = Array.from({ length: n }, () => 0.62 + rnd() * 0.38);
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const t = ((a / (Math.PI * 2)) * n) % n;
    const i0 = Math.floor(t), f = t - i0;
    const r = radii[i0] * (1 - f) + radii[(i0 + 1) % n] * f;
    pts.push([cx + Math.cos(a) * R * r, cy + Math.sin(a) * R * r]);
  }
  return pts;
}

function inPoly(pts, x, y) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function boxBlur(src, size, r) {
  if (r < 1) return src;
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
  const w = 2 * r + 1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let s = 0;
      for (let k = -r; k <= r; k++) { const xx = x + k; if (xx >= 0 && xx < size) s += src[y * size + xx]; }
      tmp[y * size + x] = s / w;
    }
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let s = 0;
      for (let k = -r; k <= r; k++) { const yy = y + k; if (yy >= 0 && yy < size) s += tmp[yy * size + x]; }
      out[y * size + x] = s / w;
    }
  }
  return out;
}

/**
 * 纯数据笔刷：size² 的 alpha 场（Float32Array，0..1），与 makeStamp 同轮廓。
 * 方片：多边形覆盖后做三次盒式模糊，近似 canvas `blur((1-edge)·7 px)`（σ² ≈ 3·((2r+1)²−1)/12）；
 * lobes：径向渐变 0.05R→1、edge·0.92→0.92、R→0。
 */
export function stampMask(size = 64, { edge = 0.62, seed = 7, lobes = 7, shape = 'square' } = {}) {
  const pts = stampOutline(size, { seed, lobes, shape });
  let m = new Float32Array(size * size);
  const R = size / 2;
  const s1 = Math.max(0.05, edge * 0.92);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!inPoly(pts, x + 0.5, y + 0.5)) continue;
      if (shape === 'square') { m[y * size + x] = 1; continue; }
      const r = Math.hypot(x + 0.5 - R, y + 0.5 - R) / R;
      const t = r <= 0.05 ? 0 : (r - 0.05) / 0.95;
      m[y * size + x] = t < s1 ? 1 - 0.08 * (t / s1) : 0.92 * (1 - (t - s1) / (1 - s1));
    }
  }
  if (shape === 'square') {
    const sigma = (1 - edge) * 7;
    if (sigma > 0.4) {
      const r = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2));
      for (let k = 0; k < 3; k++) m = boxBlur(m, size, r);
    }
  }
  return m;
}

/**
 * 原作 DOM 笔刷（浏览器实验页用）：白色不规则软斑 canvas。
 * edge→1 硬边色块（前 8 帧那种），edge→0 一团雾（12 帧之后那种）。
 */
export function makeStamp(size = 64, { edge = 0.62, seed = 7, lobes = 7, shape = 'square' } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const pts = stampOutline(size, { seed, lobes, shape });
  const cx = size / 2, cy = size / 2, R = size / 2;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  if (shape === 'square') {
    g.fillStyle = '#fff';
    g.fill();
    const px = (1 - edge) * 7;
    if (px > 0.4 && 'filter' in g) {
      const tmp = document.createElement('canvas');
      tmp.width = tmp.height = size;
      const tg = tmp.getContext('2d');
      tg.filter = `blur(${px.toFixed(2)}px)`;
      tg.drawImage(c, 0, 0);
      g.clearRect(0, 0, size, size);
      g.drawImage(tmp, 0, 0);
    }
    return c;
  }
  const grd = g.createRadialGradient(cx, cy, R * 0.05, cx, cy, R);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(Math.max(0.05, edge * 0.92), 'rgba(255,255,255,0.92)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fill();
  return c;
}

/**
 * 逐格贴花场。坐标是**世界格子坐标**（cols×rows 个 tile，每格 tilePx）。
 * 每帧 step() 加 rate 张新贴花并微抖所有旧贴花；贴花存"格内相对坐标"（格子挪了它跟着走 —— 这才是"贴在格上"）。
 * maxDecals：原作不删（Infinity）；显示层长期运行时给一个上限，淘汰最老的。
 */
export class DecalField {
  constructor({
    cols = 8, rows = 6, tilePx = 64,
    seed = 1427721, edge = 0.62, stampSize = 96,
    jitter = 0.09, rate = 3, scale = 0.55,
    palette = ['#8b8798', '#a09aad', '#7d7a8c', '#b3adba'],
    background = '#d8d27a',
    maxDecals = Infinity,
    shape = 'square',
  } = {}) {
    this.cols = cols; this.rows = rows; this.tilePx = tilePx;
    this.w = cols * tilePx; this.h = rows * tilePx;
    this.rnd = mulberry32(seed);
    this.edge = edge; this.seed = seed; this.shape = shape;
    this.stampSize = stampSize;
    this.decals = [];
    this.jitter = jitter;
    this.rate = rate;
    this.scale = scale;
    this.palette = palette;
    this.background = background;
    this.maxDecals = maxDecals;
    this.frame = 0;
    this.addedTotal = 0;
  }

  /** DOM 笔刷懒加载（Node 里不触发） */
  get stamp() {
    if (!this._stamp) this._stamp = makeStamp(this.stampSize, { edge: this.edge, seed: this.seed, shape: this.shape });
    return this._stamp;
  }

  get mask() {
    if (!this._mask) this._mask = stampMask(this.stampSize, { edge: this.edge, seed: this.seed, shape: this.shape });
    return this._mask;
  }

  add(n = 1) {
    for (let k = 0; k < n; k++) {
      const cell = Math.floor(this.rnd() * this.cols * this.rows);
      const cx = cell % this.cols, cz = Math.floor(cell / this.cols);
      this.decals.push({
        cx, cz,
        u: this.rnd(), v: this.rnd(),
        rot: this.rnd() * Math.PI * 2,
        size: this.stampSize * this.scale * (0.6 + this.rnd() * 0.8),
        alpha: 0.28 + this.rnd() * 0.42,
        color: this.palette[Math.floor(this.rnd() * this.palette.length)],
        seed: this.rnd(),
      });
      this.addedTotal++;
    }
    while (this.decals.length > this.maxDecals) this.decals.shift();
  }

  /** 一帧：加 rate 张，然后每张"微抖"一下 —— 抖的是贴花自己的局部量，不是整幅图。 */
  step() {
    this.frame++;
    this.add(this.rate);
    const j = this.jitter;
    for (const d of this.decals) {
      d.u = clamp01(d.u + (this.rnd() - 0.5) * j * 0.35);
      d.v = clamp01(d.v + (this.rnd() - 0.5) * j * 0.35);
      d.rot += (this.rnd() - 0.5) * j * 1.2;
      d.size *= 1 + (this.rnd() - 0.5) * j * 0.5;
      d.alpha = clamp01(d.alpha + (this.rnd() - 0.5) * j * 0.5);
    }
  }

  /** 原作 DOM 渲染：pad=0 每格先 clip 到自己的矩形（接缝硬边）；pad>0 不裁（出血） */
  render(ctx, { pad = 0, showSeams = false } = {}) {
    const { tilePx, cols, rows } = this;
    ctx.save();
    ctx.fillStyle = this.background;
    ctx.fillRect(0, 0, this.w, this.h);
    for (const d of this.decals) {
      const cx = d.cx * tilePx, cz = d.cz * tilePx;
      if (pad > 0) {
        this._blit(ctx, cx + d.u * tilePx, cz + d.v * tilePx, d);
      } else {
        ctx.save();
        ctx.beginPath();
        ctx.rect(cx, cz, tilePx, tilePx);
        ctx.clip();
        this._blit(ctx, cx + d.u * tilePx, cz + d.v * tilePx, d);
        ctx.restore();
      }
    }
    if (showSeams) {
      ctx.strokeStyle = 'rgba(255,80,80,.55)';
      ctx.lineWidth = 1;
      for (let i = 1; i < cols; i++) { ctx.beginPath(); ctx.moveTo(i * tilePx + 0.5, 0); ctx.lineTo(i * tilePx + 0.5, this.h); ctx.stroke(); }
      for (let j = 1; j < rows; j++) { ctx.beginPath(); ctx.moveTo(0, j * tilePx + 0.5); ctx.lineTo(this.w, j * tilePx + 0.5); ctx.stroke(); }
    }
    ctx.restore();
  }

  /** 染色笔刷：离屏 source-in（原作第一版在主画布 destination-in 把整张图擦成灰 —— 染色必须离屏） */
  _tinted(color) {
    this._cache = this._cache || new Map();
    if (this._cache.has(color)) return this._cache.get(color);
    const c = document.createElement('canvas');
    c.width = c.height = this.stampSize;
    const g = c.getContext('2d');
    g.drawImage(this.stamp, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    this._cache.set(color, c);
    return c;
  }

  _blit(ctx, x, y, d) {
    ctx.save();
    ctx.globalAlpha = d.alpha;
    ctx.translate(x, y);
    ctx.rotate(d.rot);
    ctx.drawImage(this._tinted(d.color), -d.size / 2, -d.size / 2, d.size, d.size);
    ctx.restore();
  }

  /**
   * 纯软件渲染（与 render 同语义）：返回/写入 {width,height,data:Uint8ClampedArray RGBA}。
   * 每张贴花：目标像素逆旋转回笔刷坐标、双线性取 alpha，a = mask·alpha，source-over 混合；
   * pad=0 时裁到所在格的矩形。
   * wrap=true（第 58 批补）：整张图当成**周期平铺**的一块（显示层 RepeatWrapping 每 cols 格重复一次），
   *   贴花出了图边就从对边接着画（坐标取模），平铺边界两侧像素来自同一批贴花 → 无缝。
   *   这正是原帖 1427721874490933250 "you'd need some padding for the seams" 在"整图重复"这一层的补法。
   */
  renderToBuffer({ pad = 0, out, wrap = false } = {}) {
    const { w, h, tilePx, stampSize: S } = this;
    const img = out ?? { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
    const px = img.data;
    const bg = hexRgb(this.background);
    for (let p = 0; p < px.length; p += 4) { px[p] = bg[0]; px[p + 1] = bg[1]; px[p + 2] = bg[2]; px[p + 3] = 255; }
    const mask = this.mask;
    const rgbCache = new Map();
    const sampleMask = (sx, sy) => {
      if (sx < 0 || sy < 0 || sx > S - 1 || sy > S - 1) return 0;
      const x0 = Math.floor(sx), y0 = Math.floor(sy), fx = sx - x0, fy = sy - y0;
      const x1 = Math.min(S - 1, x0 + 1), y1 = Math.min(S - 1, y0 + 1);
      const a = mask[y0 * S + x0], b = mask[y0 * S + x1], c = mask[y1 * S + x0], d = mask[y1 * S + x1];
      return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
    };
    for (const d of this.decals) {
      let col = rgbCache.get(d.color);
      if (!col) { col = hexRgb(d.color); rgbCache.set(d.color, col); }
      const ox = d.cx * tilePx + d.u * tilePx, oy = d.cz * tilePx + d.v * tilePx;
      const half = d.size * 0.7072;
      let bx0 = Math.floor(ox - half), bx1 = Math.ceil(ox + half), by0 = Math.floor(oy - half), by1 = Math.ceil(oy + half);
      if (pad > 0 && wrap) {
        // 周期边界：不裁，写入时取模；包围盒最多一整幅，避免大贴花自己叠自己
        bx1 = Math.min(bx1, bx0 + w - 1); by1 = Math.min(by1, by0 + h - 1);
      } else if (pad > 0) {
        bx0 = Math.max(0, bx0); by0 = Math.max(0, by0); bx1 = Math.min(w - 1, bx1); by1 = Math.min(h - 1, by1);
      } else {
        bx0 = Math.max(d.cx * tilePx, bx0); by0 = Math.max(d.cz * tilePx, by0);
        bx1 = Math.min((d.cx + 1) * tilePx - 1, bx1); by1 = Math.min((d.cz + 1) * tilePx - 1, by1);
      }
      const ca = Math.cos(-d.rot), sa = Math.sin(-d.rot), k = S / d.size;
      for (let y = by0; y <= by1; y++) {
        for (let x = bx0; x <= bx1; x++) {
          const dx = x + 0.5 - ox, dy = y + 0.5 - oy;
          const lx = (dx * ca - dy * sa) * k + S / 2 - 0.5;
          const ly = (dx * sa + dy * ca) * k + S / 2 - 0.5;
          const a = sampleMask(lx, ly) * d.alpha;
          if (a <= 0.002) continue;
          const p = wrap ? ((((y % h) + h) % h) * w + (((x % w) + w) % w)) * 4 : (y * w + x) * 4;
          px[p] = px[p] + (col[0] - px[p]) * a;
          px[p + 1] = px[p + 1] + (col[1] - px[p + 1]) * a;
          px[p + 2] = px[p + 2] + (col[2] - px[p + 2]) * a;
        }
      }
    }
    return img;
  }
}

/* ------------------------------------------------------------ 量测（canvas 或 {width,height,data} 皆可） */

function pixels(src) {
  if (src.data) return src.data;
  return src.getContext('2d').getImageData(0, 0, src.width, src.height).data;
}

/** 两帧之间的差异（0..255 平均差 + 变动像素占比，阈值 6）。boil 的大小。 */
export function boil(a, b) {
  const da = pixels(a), db = pixels(b);
  let sum = 0, moved = 0, n = 0;
  for (let i = 0; i < da.length; i += 4) {
    const d = (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2])) / 3;
    sum += d; if (d > 6) moved++; n++;
  }
  return { mean: sum / n, movedPct: (moved / n) * 100 };
}

/**
 * 接缝可见度：竖直格界列的水平梯度 ÷ 内部列（离任何格界 ≥10px）的水平梯度。
 * ≈1 看不见接缝；>2 能看见一条线。
 */
export function seamStep(src, { tilePx, cols } = {}) {
  const w = src.width, h = src.height;
  const d = pixels(src);
  const lum = (x, y) => { const i = (y * w + x) * 4; return 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; };
  const gradX = (x, y) => Math.abs(lum(x + 1, y) - lum(x - 1, y));
  const boundary = [];
  for (let i = 1; i < cols; i++) boundary.push(i * tilePx);
  const inner = [];
  for (let x = 10; x < w - 10; x++) if (!boundary.some((b) => Math.abs(b - x) < 10)) inner.push(x);
  let gb = 0, nb = 0, gi = 0, ni = 0;
  for (let y = 4; y < h - 4; y++) {
    for (const x of boundary) { gb += gradX(x, y); nb++; }
    for (const x of inner) { gi += gradX(x, y); ni++; }
  }
  const b = gb / Math.max(1, nb), i2 = gi / Math.max(1, ni);
  return { boundaryGrad: b, innerGrad: i2, ratio: b / Math.max(1e-6, i2) };
}

/**
 * 第 58 批：整图平铺接缝（显示层 RepeatWrapping，每 cols×rows 格重复一次）。
 * 把图首尾相接：边界差 = 第 w−1 列与第 0 列（以及第 h−1 行与第 0 行）相邻像素的亮度差均值；
 * 内部差 = 图内所有相邻像素对的亮度差均值。ratio ≈1 无缝；明显 >1 = 重复处能看见一条线。
 */
export function tileSeam(src) {
  const w = src.width, h = src.height, d = pixels(src);
  const lum = (x, y) => { const i = (y * w + x) * 4; return 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; };
  let eb = 0, nb = 0, ei = 0, ni = 0;
  for (let y = 0; y < h; y++) { eb += Math.abs(lum(w - 1, y) - lum(0, y)); nb++; }
  for (let x = 0; x < w; x++) { eb += Math.abs(lum(x, h - 1) - lum(x, 0)); nb++; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w - 1; x++) { ei += Math.abs(lum(x + 1, y) - lum(x, y)); ni++; }
  for (let y = 0; y < h - 1; y++) for (let x = 0; x < w; x++) { ei += Math.abs(lum(x, y + 1) - lum(x, y)); ni++; }
  const b = eb / nb, i2 = ei / ni;
  return { boundaryDiff: b, innerDiff: i2, ratio: b / Math.max(1e-6, i2) };
}

/** 覆盖率：与背景色距离 > 30 的像素占比（%） */
export function coverPct(src, background = '#d8d27a') {
  const d = pixels(src), bg = hexRgb(background);
  let covered = 0;
  for (let i = 0; i < d.length; i += 4) {
    const dr = d[i] - bg[0], dg = d[i + 1] - bg[1], db = d[i + 2] - bg[2];
    if (dr * dr + dg * dg + db * db > 900) covered++;
  }
  return (covered / (d.length / 4)) * 100;
}

/**
 * 一轮完整测量：boil（相邻帧动了多少像素 = claymation 手感）、seam（pad=0 vs pad>0 的边界梯度比 =
 * "you'd need some padding"）、cover（贴花铺了多少地面）。
 * backend：'buffer'（纯软件，Node 可跑，默认）或 'canvas'（原作 DOM 路径）。
 */
export function audit({ frames = 12, pad = 2, cols = 8, rows = 6, tilePx = 64, jitter = 0.09, rate = 3, backend } = {}) {
  const useCanvas = (backend ?? (typeof document === 'undefined' ? 'buffer' : 'canvas')) === 'canvas';
  const field = new DecalField({ cols, rows, tilePx, jitter, rate });
  const draw = (f, p) => {
    if (!useCanvas) return f.renderToBuffer({ pad: p });
    const c = document.createElement('canvas');
    c.width = f.w; c.height = f.h;
    f.render(c.getContext('2d'), { pad: p });
    return c;
  };
  let a = draw(field, pad);
  const diffs = [];
  for (let f = 0; f < frames; f++) {
    field.step();
    const b = draw(field, pad);
    diffs.push(boil(a, b));
    a = b;
  }
  const seamPadded = seamStep(a, { tilePx, cols, rows });
  // 同一批贴花再画一遍，pad=0
  const f0 = new DecalField({ cols, rows, tilePx, jitter: 0, rate: 0 });
  f0.decals = field.decals.map((d) => ({ ...d }));
  const seamRaw = seamStep(draw(f0, 0), { tilePx, cols, rows });
  return {
    backend: useCanvas ? 'canvas' : 'buffer',
    frames: diffs.length,
    boilMean: diffs.reduce((s, x) => s + x.mean, 0) / Math.max(1, diffs.length),
    boilMovedPct: diffs.reduce((s, x) => s + x.movedPct, 0) / Math.max(1, diffs.length),
    boilSeries: diffs.map((x) => +x.movedPct.toFixed(2)),
    seamRaw, seamPadded,
    coverPct: coverPct(a, field.background),
    decals: field.decals.length,
    size: [field.w, field.h],
  };
}
