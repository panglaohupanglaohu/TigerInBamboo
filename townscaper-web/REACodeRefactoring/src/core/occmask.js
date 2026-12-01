/**
 * occmask.js — 体素占据 / 合法性用**位集**做，再用两级（粗格 / 叶子）画出来看。
 * 重构自 REACode/src/occmask.js（实验页 REACode/occmasklab.html）。
 * 本仓相关：src/world/voxel-ghost.js（同帖的建造回放）、src/build/wfc-bitset.js（WFC 候选的位集）。
 * 这里是占据表本身：纯函数、只依赖 World 的位掩码字段。
 *
 * 依据 794993371261665280：无文字，18.1 秒屏幕录制（508×506，24 帧全看）：
 *   · 岛上与空气中散布白色细线框方盒，大小不一 —— 两级尺度：大盒子套小盒子，越往上越稀；
 *   · 黄色小四边形密排在规则栅格上但有缺格，缺的格和白盒对得上 → 白盒 = 被占 / 不合法，黄片 = 空着 / 可放；
 *   · 3.2s 后上方出现悬空白方块串，黄格随之变少 —— 先有占用后有合法性，不是两套数据。
 * 所以落地成：3 维位集占据表 + 粗化层。粗化层是为"先问大格、再问小格"，一次排除 8 格。
 * 为什么不用 Set<string>：24×16×24 = 9216 格，字符串键的分配比查询本身贵（bench() 对照）。
 */

const POP = new Uint8Array(256);
for (let i = 0; i < 256; i++) POP[i] = (i & 1) + POP[i >> 1];

export class OccMask {
  /** @param nx,ny,nz 叶子格数；coarse 粗化倍数（默认 2 → 每 8 个叶子一格） */
  constructor(nx, ny, nz, coarse = 2) {
    this.nx = nx; this.ny = ny; this.nz = nz;
    this.coarse = coarse;
    this.wx = Math.ceil(nz / 32);
    this.bits = new Uint32Array(this.wx * nx * ny);
    this.cx = Math.ceil(nx / coarse); this.cy = Math.ceil(ny / coarse); this.cz = Math.ceil(nz / coarse);
    this.cwx = Math.ceil(this.cz / 32);
    this.cbits = new Uint32Array(this.cwx * this.cx * this.cy);
    this.n = 0; this.cn = 0;
    this.coarseHits = 0; this.queries = 0;
  }
  // 字下标：k 是位方向（原模块 wx 按 nx 算字数，nx≠nz 时会越界 / 串位；这里按 nz 算，修正）
  _w(i, j, k) { return (i * this.ny + j) * this.wx + (k >> 5); }
  _b(k) { return 1 << (k & 31); }
  _cw(i, j, k) { return (i * this.cy + j) * this.cwx + (k >> 5); }
  inside(i, j, k) { return i >= 0 && j >= 0 && k >= 0 && i < this.nx && j < this.ny && k < this.nz; }

  has(i, j, k) { return this.inside(i, j, k) && (this.bits[this._w(i, j, k)] & this._b(k)) !== 0; }

  set(i, j, k, v = true) {
    if (!this.inside(i, j, k)) return this;
    const w = this._w(i, j, k), b = this._b(k), c = this.coarse;
    const ci = (i / c) | 0, cj = (j / c) | 0, ck = (k / c) | 0;
    const cw = this._cw(ci, cj, ck), cb = this._b(ck);
    if (v) {
      if (this.bits[w] & b) return this;
      this.bits[w] |= b; this.n++;
      if (!(this.cbits[cw] & cb)) { this.cbits[cw] |= cb; this.cn++; }
    } else {
      if (!(this.bits[w] & b)) return this;
      this.bits[w] &= ~b; this.n--;
      // 粗格只有整块 c³ 个叶子都空了才降级
      let any = false;
      for (let a = 0; a < c && !any; a++) for (let b2 = 0; b2 < c && !any; b2++) for (let d = 0; d < c; d++) if (this.has(ci * c + a, cj * c + b2, ck * c + d)) { any = true; break; }
      if (!any && (this.cbits[cw] & cb)) { this.cbits[cw] &= ~cb; this.cn--; }
    }
    return this;
  }

  /** 粗格是否有占用 */
  hasCoarse(ci, cj, ck) { return ci >= 0 && cj >= 0 && ck >= 0 && ci < this.cx && cj < this.cy && ck < this.cz && (this.cbits[this._cw(ci, cj, ck)] & this._b(ck)) !== 0; }

  /** 两级查询：先粗后细。粗格空 → 直接 false；coarseHits / queries = 排除率（片子唯一能量的一点）。 */
  has2(i, j, k) {
    this.queries++;
    if (!this.inside(i, j, k)) return false;
    const c = this.coarse, ci = (i / c) | 0, cj = (j / c) | 0, ck = (k / c) | 0;
    if (!(this.cbits[this._cw(ci, cj, ck)] & this._b(ck))) { this.coarseHits++; return false; }
    return (this.bits[this._w(i, j, k)] & this._b(k)) !== 0;
  }

  /** 32 位整字 popcount（POP 表）。 */
  count() {
    let n = 0;
    for (let i = 0; i < this.bits.length; i++) { const v = this.bits[i]; n += POP[v & 255] + POP[(v >> 8) & 255] + POP[(v >> 16) & 255] + POP[v >>> 24]; }
    return n;
  }

  /** 粗格列表 —— 片子里那批"白色线框大盒"。 */
  coarseCells() {
    const out = [];
    for (let i = 0; i < this.cx; i++) for (let j = 0; j < this.cy; j++) for (let k = 0; k < this.cz; k++)
      if (this.cbits[this._cw(i, j, k)] & this._b(k)) out.push({ i, j, k, s: this.coarse });
    return out;
  }

  /** 叶子格列表（占用），max 防止一次画太多。 */
  leafCells(max = 4000) {
    const out = [];
    for (let i = 0; i < this.nx; i++) for (let j = 0; j < this.ny; j++) for (let k = 0; k < this.nz; k++)
      if (this.bits[this._w(i, j, k)] & this._b(k)) { out.push({ i, j, k }); if (out.length >= max) return out; }
    return out;
  }

  /** 空位 —— 黄片画的是"空的"那半边。 */
  freeCells(max = 4000) {
    const out = [];
    for (let i = 0; i < this.nx; i++) for (let j = 0; j < this.ny; j++) for (let k = 0; k < this.nz; k++)
      if (!(this.bits[this._w(i, j, k)] & this._b(k))) { out.push({ i, j, k }); if (out.length >= max) return out; }
    return out;
  }

  /** 可放位（重构版补充）：空、且正下方被占或在底层 —— 片子里黄片贴着地表 / 顶面排。 */
  placeableCells(max = 4000) {
    const out = [];
    for (let i = 0; i < this.nx; i++) for (let k = 0; k < this.nz; k++) for (let j = 0; j < this.ny; j++) {
      if (this.has(i, j, k) || (j > 0 && !this.has(i, j - 1, k))) continue;
      if (j === 0 && this.ny > 1 && !this.has(i, 0, k)) continue;  // 底层空柱（海）不算可放
      out.push({ i, j, k }); if (out.length >= max) return out;
    }
    return out;
  }
}

/** 同内容用 Set<string> 存一份，只为在 lab 里做同机位对照。 */
export function buildSetMirror(mask) {
  const s = new Set();
  for (const c of mask.leafCells(1e9)) s.add(c.i + ',' + c.j + ',' + c.k);
  return s;
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** 随机查询 N 次，返回 ns/次。两边用同一批坐标。 */
export function bench(mask, set, n = 200000) {
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const q = new Int32Array(n * 3);
  for (let t = 0; t < n; t++) { q[t * 3] = (rnd() * mask.nx) | 0; q[t * 3 + 1] = (rnd() * mask.ny) | 0; q[t * 3 + 2] = (rnd() * mask.nz) | 0; }
  for (let t = 0; t < Math.min(n, 2000); t++) mask.has2(q[t * 3], q[t * 3 + 1], q[t * 3 + 2]);
  const t0 = now(); let hit1 = 0;
  for (let t = 0; t < n; t++) if (mask.has2(q[t * 3], q[t * 3 + 1], q[t * 3 + 2])) hit1++;
  const t1 = now(), t2 = now(); let hit2 = 0;
  for (let t = 0; t < n; t++) if (set.has(q[t * 3] + ',' + q[t * 3 + 1] + ',' + q[t * 3 + 2])) hit2++;
  const t3 = now();
  return { bitsetNs: ((t1 - t0) * 1e6) / n, setNs: ((t3 - t2) * 1e6) / n, hits: [hit1, hit2], exclude: mask.queries ? mask.coarseHits / mask.queries : 0 };
}

/** 造一座"岛"的占据：高度场底座 + 两根塔（让粗格排除率落在真实区间）。 */
export function makeIsland(nx, ny, nz, rng = Math.random) {
  void rng;
  const m = new OccMask(nx, ny, nz, 2);
  const cx = nx / 2, cz = nz / 2;
  const hAt = (i, k) => {
    const dx = (i - cx) / (nx * 0.34), dz = (k - cz) / (nz * 0.30);
    const base = Math.max(0, 1 - (dx * dx + dz * dz)) * ny * 0.42;
    return Math.round(base + Math.sin(i * 0.7) * 0.5 + Math.cos(k * 0.55) * 0.5);
  };
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const h = hAt(i, k); for (let j = 0; j < Math.min(ny, h); j++) m.set(i, j, k); }
  for (const [ui, uk, hh] of [[0.42, 0.38, 6], [0.62, 0.62, 8]]) {
    const ti = Math.round(ui * nx), tk = Math.round(uk * nz);
    for (let i = ti; i < ti + 3; i++) for (let k = tk; k < tk + 3; k++) for (let j = 0; j < Math.min(ny, hh); j++) m.set(i, j, k);
  }
  return m;
}

/**
 * 共享 World → 占据位集（重构版接线）。不规则格按格心落到 step 方格上（i = x, k = z, j = 层 - 1），
 * 一格多点取并集；返回 { mask, origin:[x0,z0], step, L, toWorld(i,j,k) }。
 */
export function occMaskFromWorld(world, { step = 0.5, L = 0.5, coarse = 2, maxLevel = 12 } = {}) {
  const cells = world.grid.cells;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity, top = 1;
  for (const c of cells) {
    for (const p of c.pts) { x0 = Math.min(x0, p.x); z0 = Math.min(z0, p.z); x1 = Math.max(x1, p.x); z1 = Math.max(z1, p.z); }
    const m = world.solid[c.id]; if (m) top = Math.max(top, 32 - Math.clz32(m));
  }
  const nx = Math.ceil((x1 - x0) / step) + 1, nz = Math.ceil((z1 - z0) / step) + 1, ny = Math.min(maxLevel, top + 2);
  const mask = new OccMask(nx, ny, nz, coarse);
  // 每格覆盖：格包围盒里落在格内的方格中心都算这一格（不只格心，避免大格漏洞）
  const inPoly = (pts, x, z) => { let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; const k = (b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x); if (Math.abs(k) < 1e-9) continue; const g = Math.sign(k); if (!s) s = g; else if (g !== s) return false; } return true; };
  for (const c of cells) {
    const m = world.solid[c.id]; if (!m) continue;
    const xs = c.pts.map((p) => p.x), zs = c.pts.map((p) => p.z);
    const ia = Math.floor((Math.min(...xs) - x0) / step), ib = Math.ceil((Math.max(...xs) - x0) / step);
    const ka = Math.floor((Math.min(...zs) - z0) / step), kb = Math.ceil((Math.max(...zs) - z0) / step);
    const hit = [];
    for (let i = ia; i <= ib; i++) for (let k = ka; k <= kb; k++) if (inPoly(c.pts, x0 + i * step, z0 + k * step)) hit.push([i, k]);
    if (!hit.length) hit.push([Math.round((c.cx - x0) / step), Math.round((c.cz - z0) / step)]);
    for (let lv = 1; lv <= 32 - Math.clz32(m); lv++) if ((m >> (lv - 1)) & 1) for (const [i, k] of hit) mask.set(i, lv - 1, k);
  }
  return { mask, origin: [x0, z0], step, L, toWorld: (i, j, k) => [x0 + i * step, j * L, z0 + k * step] };
}
