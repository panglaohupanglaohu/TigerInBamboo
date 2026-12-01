/**
 * blood-field.js — 地面血迹是**一层层叠上去的密度场**，不是贴一张图（重构自 REACode/src/bloodfield.js）。
 *
 * 来源 912691357440978945（2018-11-14）："Long time no combat gifs" —— 只有一句话，全部依据是画面：
 *   · 岛是淡紫灰岩台 (157,145,160)，血是**偏紫的暗红**：核 (59,18,72)、中间档 (128,80,112)、几乎看不出的浅边
 *     → 它是密度，不是"贴花开/关"；
 *   · 重叠处更深、趋近核色 → min(1, d1+d2) 式累加；
 *   · 23 秒里没有任何淡出 → 默认不衰减，只做数量上限淘汰。
 * 为什么不用"每滩一张半透明 quad"：alpha 线性混合在重叠区会露出两圈边界，而片子里重叠处是一团连着的深色块。
 * 参数：三档颜色拟合成逐通道 "1 − (1−full)·d^gamma"，d=0.3 还原中间档、d=1 还原核心档。
 *
 * 与本仓已有实现的分工：
 *   · src/badnorth/battle-c01.js bloodLook/bloodStack —— 837027901853810688 / 984813819280191488 的逐实例血斑（鲜红→暗红、
 *     同点叠层变暗），是"每滩一个实例"的口径；
 *   · src/badnorth/ground-stain.js —— 整岛乘性泛粉（全局进度，不分位置）。
 *   · 本文件 —— 912691357440978945 的**逐像素密度场**（同一块地只有一个标量），并提供 worldBloodField()
 *     把密度场铺到共享 World 的格子上（岸边→岛心那条路聚集），供显示层乘到地面上。
 *
 * 第 58 批（approxa）：补时间演化（原来显示层一次性铺满、静态）。
 *   · 原版 REACode/src/bloodfield.js 只给"终态"：min(1,Σ) 累加、23.3s 全程无淡出、只做记录上限淘汰；
 *     片子 912691357440978945 里血是**一摊一摊随打斗落下**的（覆盖率随时间单调涨），落地后往外渗开。
 *   · 渗开曲线沿用本仓已从片子量过的口径，不另拍：
 *       主盘 —— 984813819280191488（battle.js poolGrow）：2.4s 内 ease-out 扩到 1.42 倍 → 这里半径从 1/1.42 涨到 1；
 *       墨色 —— battle-c01 BLOOD.aging 0.335s（鲜血→定色）→ 这里密度从 0 ease-out 涨到满；
 *       卫星滴 —— 912691357440978945 第 56 批 battle-c02 #satellites：错开 0.15+k·0.35s 起步、2s 内从 0.35 倍距离鼓到 1 倍、
 *       大小 0→1（前沿是一瓣瓣鼓出去的，不是整圈等比放大）。
 *   · 淡出：原版量过 23.3s 无淡出 → 默认 fadeAfter=Infinity（不淡）；需要时可传 fadeAfter/fadeSpan 线性淡到 0。
 *   · 终态与原版逐像素一致：每滩随机量在 spawn 时按 splat 同序取，age ≥ settleSeconds 时按满半径/满强度落进底图。
 */
// 只读 World 的位掩码（solid/rock），游戏副本与库里的 World 都能用；不反向依赖 capabilities/
const top = (w, id) => { const m = w.solid[id]; return m === 0 ? 0 : 32 - Math.clz32(m); };
const topIsBuilt = (w, id) => { const t = top(w, id); return t > 0 && ((w.rock[id] >> (t - 1)) & 1) === 0; };

export const BLOOD = Object.freeze({
  full: Object.freeze([0.376, 0.124, 0.450]),   // 满密度乘性因子（核心 ÷ 干净地面）
  gamma: Object.freeze([1.00, 0.62, 0.50]),     // 逐通道指数：绿掉得最快，红/蓝保住"偏紫"
  midDensity: 0.30,                              // 中间档 (128,80,112) 对应 d≈0.3
  satellites: 7,                                 // 一滩 = 1 主盘 + 7 卫星点（边缘是碎的）
  maxStamps: 240,
  edgeSoftness: 1.6,                             // 主盘衰减指数
  // 第 58 批时间演化（来源见文件头）
  growSeconds: 2.4, growScale: 1.42,             // 984813819280191488 poolGrow
  inkSeconds: 0.335,                             // battle-c01 BLOOD.aging
  satDelay: 0.15, satStagger: 0.35, satLife: 2,  // 912691357440978945 第 56 批卫星滴
  settleSeconds: 4.6,                            // ≥ 卫星最晚完成 0.15+6·0.35+2=4.25s，之后落进底图
  fadeAfter: Infinity, fadeSpan: 20,             // 原版 23.3s 无淡出 → 默认不淡
});

const easeOut = (k) => { const c = k <= 0 ? 0 : k >= 1 ? 1 : k; return 1 - (1 - c) * (1 - c); };

/**
 * 一滩血在 age 秒时的演化系数（纯函数，测试直接用）：
 *   kr 主盘半径系数（1/growScale → 1）、ks 强度系数（墨色 ease-out × 淡出）、sat(s) 第 s 颗卫星的展开度 0..1。
 */
export function bloodEvolution(age, cfg = BLOOD) {
  if (age < 0) return { kr: 0, ks: 0, sat: () => 0 };
  const g = easeOut(age / cfg.growSeconds);
  const kr = (1 + (cfg.growScale - 1) * g) / cfg.growScale;
  let ks = easeOut(age / cfg.inkSeconds);
  if (Number.isFinite(cfg.fadeAfter) && age > cfg.fadeAfter) ks *= Math.max(0, 1 - (age - cfg.fadeAfter) / cfg.fadeSpan);
  return { kr, ks, sat: (s) => easeOut((age - (cfg.satDelay + s * cfg.satStagger)) / cfg.satLife) };
}

/** 空地颜色（f018 岩台） */
export const GROUND = Object.freeze([157, 145, 160]);
export const TARGET_MID = Object.freeze([128, 80, 112]);
export const TARGET_CORE = Object.freeze([59, 18, 72]);

/** 固定种子，重放同一场仗时血迹位置一致 */
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function maxErr(a, b) {
  return Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
}

/** 密度场：一张 Float32Array，和地面同尺寸（贴 3D 地面时当 UV 采样）。 */
export class BloodField {
  constructor(w, h, opts = {}) {
    this.w = w;
    this.h = h;
    this.d = new Float32Array(w * h);
    this.cfg = { ...BLOOD, ...opts };
    this.stamps = [];
    this.rng = mulberry32(opts.seed ?? 0x5eed);
    this.time = 0; this.base = null; this.live = null;   // 第 58 批时间演化状态
  }

  clear() {
    this.d.fill(0);
    this.stamps.length = 0;
    this.base = null; this.live = null; this.time = 0;
  }

  /** 按 splat 同样的顺序取一滩的随机量（主盘偏心/旋转 + 卫星点），不落笔 */
  _shape(cx, cy, r, strength) {
    const ax = r * (0.82 + this.rng() * 0.4);
    const ay = r * (0.82 + this.rng() * 0.4);
    const rot = this.rng() * Math.PI;
    const sats = [];
    for (let s = 0; s < this.cfg.satellites; s++) {
      const ang = this.rng() * Math.PI * 2;
      const dist = r * (0.75 + this.rng() * 0.55);
      const rr = r * (0.06 + this.rng() * 0.16);
      sats.push({ ang, dist, rr });
    }
    return { cx, cy, r, strength, ax, ay, ca: Math.cos(rot), sa: Math.sin(rot), sats };
  }

  /** 把一滩画进 target（min(1,·) 累加）；ev 为 bloodEvolution 结果，缺省 = 终态 */
  _raster(sh, target, ev = null) {
    const { w, h, cfg } = this;
    const g = cfg.edgeSoftness;
    const { cx, cy, ca, sa } = sh;
    const kr = ev ? ev.kr : 1, strength = ev ? sh.strength * ev.ks : sh.strength;
    if (strength <= 0) return;
    const r = sh.r * kr, ax = sh.ax * kr, ay = sh.ay * kr;
    const x0 = Math.max(0, Math.floor(cx - r * 1.25));
    const x1 = Math.min(w - 1, Math.ceil(cx + r * 1.25));
    const y0 = Math.max(0, Math.floor(cy - r * 1.25));
    const y1 = Math.min(h - 1, Math.ceil(cy + r * 1.25));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx, dy = y - cy;
        const u = (dx * ca + dy * sa) / ax;
        const v = (-dx * sa + dy * ca) / ay;
        const t = u * u + v * v;
        if (t >= 1) continue;
        const a = strength * Math.pow(1 - t, g);
        const i = y * w + x;
        const nv = target[i] + a;
        target[i] = nv > 1 ? 1 : nv;
      }
    }
    for (let s = 0; s < sh.sats.length; s++) {
      const e = ev ? ev.sat(s) : 1;
      if (e <= 0) continue;
      const { ang, dist } = sh.sats[s];
      const off = ev ? dist * (0.35 + 0.65 * e) : dist;
      const rr = ev ? sh.sats[s].rr * e : sh.sats[s].rr;
      const sx = cx + Math.cos(ang) * off;
      const sy = cy + Math.sin(ang) * off * 0.75;
      const ss = Math.max(1, Math.ceil(rr));
      for (let y = Math.max(0, sy - ss | 0); y <= Math.min(h - 1, sy + ss); y++) {
        for (let x = Math.max(0, sx - ss | 0); x <= Math.min(w - 1, sx + ss); x++) {
          const dx = (x - sx) / rr, dy = (y - sy) / rr;
          const t = dx * dx + dy * dy;
          if (t >= 1) continue;
          const i = y * w + x;
          const nv = target[i] + strength * 0.7 * (1 - t);
          target[i] = nv > 1 ? 1 : nv;
        }
      }
    }
  }

  _record(cx, cy, r, strength) {
    this.stamps.push({ cx, cy, r, strength });
    // 上限淘汰：血从不淡出，淘汰是"挪掉最老那滩的记录"而不是淡化
    while (this.stamps.length > this.cfg.maxStamps) this.stamps.shift();
  }

  /** 叠一滩（立即到终态）：椭圆主盘（随机偏心/旋转）+ 卫星点；strength=1 为满密度核心。 */
  splat(cx, cy, r, strength = 1) {
    const sh = this._shape(cx, cy, r, strength);
    this._raster(sh, this.d);
    if (this.base) this._raster(sh, this.base);
    this._record(cx, cy, r, strength);
    return this;
  }

  /**
   * 第 58 批：在时刻 t（缺省 = 当前时间）落一滩，之后随 advance(dt) 渗开/上色；随机量与 splat 同序，
   * 所以同种子下"全部 spawn 再放够久"与"全部 splat"逐像素相同。
   */
  spawn(cx, cy, r, strength = 1, t = this.time) {
    if (!this.base) { this.base = this.d.slice(); this.live = []; }
    const sh = this._shape(cx, cy, r, strength);
    sh.birth = t;
    this.live.push(sh);
    this._record(cx, cy, r, strength);
    return this;
  }

  /** 推进 dt 秒并重算密度：已落定的滩在底图里，演化中的按 bloodEvolution 现画。返回演化中的滩数。 */
  advance(dt = 0) {
    this.time += dt;
    if (!this.live) return 0;
    const { cfg } = this, fades = Number.isFinite(cfg.fadeAfter), keep = [];
    for (const sh of this.live) {
      const age = this.time - sh.birth;
      if (!fades && age >= cfg.settleSeconds) this._raster(sh, this.base);
      else if (fades && age >= cfg.fadeAfter + cfg.fadeSpan) continue;
      else keep.push(sh);
    }
    this.live = keep;
    this.d.set(this.base);
    let active = 0;
    for (const sh of keep) {
      const age = this.time - sh.birth;
      if (age < 0) continue;
      active++;
      this._raster(sh, this.d, bloodEvolution(age, cfg));
    }
    return active;
  }

  at(x, y) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0;
    return this.d[y * this.w + x];
  }

  /** 双线性采样（u,v ∈ [0,1]），3D 地面按 UV 取用 */
  sample(u, v) {
    const x = u * (this.w - 1), y = v * (this.h - 1);
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const a = this.at(x0, y0), b = this.at(x0 + 1, y0), c = this.at(x0, y0 + 1), e = this.at(x0 + 1, y0 + 1);
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + e * fx) * fy;
  }

  /** 密度 → 逐通道乘性因子（d=0 干净，d=1 核心） */
  factor(d) {
    const { full, gamma } = this.cfg;
    const t = d <= 0 ? 0 : d > 1 ? 1 : d;
    return [
      1 - (1 - full[0]) * Math.pow(t, gamma[0]),
      1 - (1 - full[1]) * Math.pow(t, gamma[1]),
      1 - (1 - full[2]) * Math.pow(t, gamma[2]),
    ];
  }

  /** 把密度场乘到一块 ImageData（或 {data}）上，原地改 */
  applyTo(imgData, skipThreshold = 0.012) {
    const px = imgData.data;
    const { d } = this;
    for (let i = 0, p = 0; i < d.length; i++, p += 4) {
      const v = d[i];
      if (v <= skipThreshold) continue;
      const f = this.factor(v);
      px[p] = px[p] * f[0];
      px[p + 1] = px[p + 1] * f[1];
      px[p + 2] = px[p + 2] * f[2];
    }
  }

  /** 覆盖率：密度超过阈值的格子占比（跨片子可比的那个数） */
  coverage(threshold = 0.08) {
    let n = 0;
    for (let i = 0; i < this.d.length; i++) if (this.d[i] > threshold) n++;
    return n / this.d.length;
  }

  /** 自检：把量到的两档还原出来，跟片子像素比 */
  audit() {
    const mix = (f) => f.map((k, i) => Math.round(GROUND[i] * k));
    const mid = mix(this.factor(this.cfg.midDensity)), core = mix(this.factor(1));
    return {
      ground: [...GROUND], mid, core,
      targetMid: [...TARGET_MID], targetCore: [...TARGET_CORE],
      errMid: maxErr(mid, TARGET_MID), errCore: maxErr(core, TARGET_CORE),
      coverage: this.coverage(), stamps: this.stamps.length,
    };
  }
}

/**
 * 一场仗的落点：血集中在岸边到岛心那条路上（高斯散布，Box-Muller），空地几乎没有。
 * opts.cx/cy/spread 为相对坐标（0..1）。
 * 第 58 批：opts.at = (i) => 秒 时改用 spawn 按时刻落下（随机序列与 splat 相同），否则立即到终态。
 */
export function scatterFight(field, n, opts = {}) {
  const { w, h } = field;
  const cx = (opts.cx ?? 0.62) * w;
  const cy = (opts.cy ?? 0.70) * h;
  const spread = (opts.spread ?? 0.18) * w;
  for (let i = 0; i < n; i++) {
    const u = Math.max(1e-6, field.rng());
    const v = field.rng();
    const g = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    const x = cx + g * spread;
    const y = cy + g * spread * 0.55;
    if (x < 0 || y < 0 || x >= w || y >= h) continue;
    const r = w * (0.012 + field.rng() * 0.022), st = 0.45 + field.rng() * 0.55;
    if (opts.at) field.spawn(x, y, r, st, opts.at(i)); else field.splat(x, y, r, st);
  }
  return field;
}

/**
 * 共享 World 接入：在岛的包围盒上建密度场（res 像素/格），从若干岸格沿直线朝岛心各打一场（fights），
 * 每格取格心密度。返回 { field, bounds, cellDensity: Float32Array, fights:[{from,to}] }。
 * 只算裸露地面（建筑顶不染）；纯函数，Worker/Node 都可跑。
 * 第 58 批：battleSeconds > 0 时不立即铺满，而是把 fights×perFight 滩按序均匀排到 [0, battleSeconds) 落下
 * （片子 23.3s 打完），field.advance(dt) 推进；cellDensity 仍给终态（与不排时间逐像素相同）。
 */
export function worldBloodField(world, { res = 4, fights = 3, perFight = 40, seed = 912691, battleSeconds = 0 } = {}) {
  const cells = world.grid.cells;
  const land = cells.filter((c) => top(world, c.id) > 0);
  const cellDensity = new Float32Array(cells.length);
  if (!land.length) return { field: null, bounds: null, cellDensity, fights: [] };
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const c of land) { x0 = Math.min(x0, c.cx); z0 = Math.min(z0, c.cz); x1 = Math.max(x1, c.cx); z1 = Math.max(z1, c.cz); }
  x0 -= 1; z0 -= 1; x1 += 1; z1 += 1;
  const W = Math.max(8, Math.ceil((x1 - x0) * res)), H = Math.max(8, Math.ceil((z1 - z0) * res));
  const field = new BloodField(W, H, { seed });
  let mx = 0, mz = 0; for (const c of land) { mx += c.cx; mz += c.cz; } mx /= land.length; mz /= land.length;
  const coast = land.filter((c) => c.edgeNeighbors.some((id) => id < 0 || top(world, id) === 0));
  const rng = mulberry32(seed ^ 0x9e37);
  const out = [];
  for (let f = 0; f < fights && coast.length; f++) {
    const from = coast[Math.floor(rng() * coast.length)];
    // 落点沿"岸 → 岛心"直线高斯聚集（scatterFight 的中心取这条路的 40% 处）
    const tx = from.cx + (mx - from.cx) * 0.4, tz = from.cz + (mz - from.cz) * 0.4;
    const at = battleSeconds > 0 ? ((ff) => (i) => ((ff * perFight + i) / (fights * perFight)) * battleSeconds)(f) : null;
    scatterFight(field, perFight, { cx: (tx - x0) / (x1 - x0), cy: (tz - z0) / (z1 - z0), spread: 0.06, at });
    out.push({ from: from.id, to: [tx, tz] });
  }
  if (battleSeconds > 0) {
    // 终态 = 同参数立即铺满的那张场（逐像素相同），cellDensity 与 finalField 都取它
    const fin = worldBloodField(world, { res, fights, perFight, seed });
    return { field, finalField: fin.field, bounds: { x0, z0, x1, z1 }, cellDensity: fin.cellDensity, fights: out, battleSeconds };
  }
  for (const c of land) {
    if (topIsBuilt(world, c.id)) continue;
    cellDensity[c.id] = field.sample((c.cx - x0) / (x1 - x0), (c.cz - z0) / (z1 - z0));
  }
  return { field, bounds: { x0, z0, x1, z1 }, cellDensity, fights: out };
}

/** worldBloodField 结果上按世界 (x,z) 取密度（显示层逐顶点着色用，格与格之间连续） */
export function densityAt(result, x, z) {
  const { field, bounds: b } = result;
  if (!field) return 0;
  return field.sample((x - b.x0) / (b.x1 - b.x0), (z - b.z0) / (b.z1 - b.z0));
}
