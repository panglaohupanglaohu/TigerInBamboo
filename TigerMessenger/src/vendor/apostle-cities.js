// ../townscaper-web/REACodeRefactoring/src/life/seasons.js
var seasons = {
  spring: { land: ["#64ac9e", "#a5c795", "#9baba2", "#e4d3bb", "#ebdcb5"], leaf: ["#6d9586", "#91b29a", "#a9c194"], lawn: ["#9eb68e", "#afc397", "#99b695"] },
  summer: { land: ["#63b1af", "#8ead81", "#89999b", "#d9cfbe", "#e3d4ad"], leaf: ["#538279", "#689887", "#7ba396"], lawn: ["#91aa80", "#9eb68e", "#88aa8c"] },
  autumn: { land: ["#cf8b71", "#ffb271", "#dc9379", "#ffddac", "#ffe1ae"], leaf: ["#5c827c", "#77a094", "#9bb398"], lawn: ["#e6ba8b", "#dbab70", "#d29466"] },
  winter: { land: ["#7e9ba9", "#d7ded2", "#828fa0", "#c0c7cb", "#d8d4c5"], leaf: ["#718b90", "#9aafb0", "#bbcaca"], lawn: ["#b8c8c5", "#a0b7b9", "#d1d7ce"] }
};
function seasonalFoliage(key) {
  const theme = seasons[key] ?? seasons.summer;
  return {
    grass: theme.lawn,
    dry: theme.lawn,
    crown: theme.leaf,
    hedge: theme.leaf,
    shrub: theme.leaf,
    shrubWarm: [theme.leaf[1], theme.leaf[0], theme.leaf[2], theme.leaf[1], theme.leaf[0]]
  };
}

// ../townscaper-web/REACodeRefactoring/src/life/shrubPalette.js
function shrubPalette(season = "summer") {
  const { leaf } = seasons[season] ?? seasons.summer;
  return seasonalFoliage(season).shrubWarm.map((tone, i) => [leaf[i % 2], tone]);
}
var shrubBank = seasonalFoliage("summer").shrubWarm;

// ../townscaper-web/REACodeRefactoring/src/life/plantMesh.js
import * as T from "three";

// ../townscaper-web/REACodeRefactoring/src/core/world.js
var MAX_LEVEL = 12;
var World = class {
  constructor(grid) {
    this.grid = grid;
    const n = grid.cells.length;
    this.solid = new Uint16Array(n);
    this.rock = new Uint16Array(n);
    this.color = new Int8Array(n).fill(-1);
    this.river = new Uint8Array(n);
    this.palette = null;
    this.version = 0;
    this._regions = null;
    this._regionsVersion = -1;
  }
  get cells() {
    return this.grid.cells;
  }
  touch() {
    this.version++;
  }
  reset() {
    if (this.mixedStyles) this.finishes.clear();
    this.plants = null;
    this.solid.fill(0);
    this.rock.fill(0);
    this.color.fill(-1);
    this.river.fill(0);
    if (this.splicedHouses) this.splicedHouses.clear();
    if (this.houseInstances) this.houseInstances.clear();
    this.saveMeta = null;
    this.touch();
  }
  /* ---- 体素 ------------------------------------------------------------ */
  isSolid(cell, lv) {
    return lv >= 1 && lv <= MAX_LEVEL && this.solid[cell.id] >> lv - 1 & 1;
  }
  isRock(cell, lv) {
    return lv >= 1 && lv <= MAX_LEVEL && this.rock[cell.id] >> lv - 1 & 1;
  }
  isBuilt(cell, lv) {
    return this.isSolid(cell, lv) && !this.isRock(cell, lv);
  }
  setSolid(cell, lv, on, { rock = false } = {}) {
    if (lv < 1 || lv > MAX_LEVEL) return false;
    const bit = 1 << lv - 1;
    const s0 = this.solid[cell.id], r0 = this.rock[cell.id];
    const s1 = on ? s0 | bit : s0 & ~bit;
    const r1 = on && rock ? r0 | bit : r0 & ~bit;
    if (s0 === s1 && r0 === r1) return false;
    this.solid[cell.id] = s1;
    this.rock[cell.id] = r1;
    this.touch();
    return true;
  }
  /** 把一列填到 h 层（地形用 rock=true）。 */
  fill(cell, h, { rock = false } = {}) {
    const v = Math.max(0, Math.min(MAX_LEVEL, h | 0));
    const mask = v === 0 ? 0 : (1 << v) - 1;
    this.solid[cell.id] = mask;
    this.rock[cell.id] = rock ? mask : 0;
    this.touch();
  }
  top(cell) {
    const m = this.solid[cell.id];
    return m === 0 ? 0 : 32 - Math.clz32(m);
  }
  bottom(cell) {
    const m = this.solid[cell.id];
    return m === 0 ? 0 : 32 - Math.clz32(m & -m);
  }
  /** 最高的岩石层（地表高度），0 = 水面。 */
  ground(cell) {
    const m = this.rock[cell.id];
    return m === 0 ? 0 : 32 - Math.clz32(m);
  }
  /** 这一格顶上是建筑（而不是裸露的地形）。 */
  topIsBuilt(cell) {
    const t = this.top(cell);
    return t > 0 && !this.isRock(cell, t);
  }
  /** 陆地 = 第 1 层实心（岩石或码头）：决定岸线。 */
  isLand(cell) {
    return cell !== null && this.isSolid(cell, 1);
  }
  neighbor(cell, i) {
    const id = cell.edgeNeighbors[i];
    return id >= 0 ? this.grid.cells[id] : null;
  }
  /* ---- 建筑体量：同高相邻、顶部是建筑的格子连成一栋（拥有一个屋顶） ---------- */
  regions() {
    if (this._regionsVersion === this.version && this._regions) return this._regions;
    const cells = this.grid.cells;
    const regionOf = new Int32Array(cells.length).fill(-1);
    const regions = [];
    for (const start of cells) {
      if (regionOf[start.id] !== -1 || !this.topIsBuilt(start)) continue;
      const h = this.top(start);
      const id = regions.length;
      const members = [];
      const stack = [start];
      regionOf[start.id] = id;
      while (stack.length) {
        const c = stack.pop();
        members.push(c);
        for (let i = 0; i < c.n; i++) {
          const nb = this.neighbor(c, i);
          if (!nb || regionOf[nb.id] !== -1 || this.top(nb) !== h || !this.topIsBuilt(nb)) continue;
          regionOf[nb.id] = id;
          stack.push(nb);
        }
      }
      regions.push({ id, h, cells: members });
    }
    this._regions = { regionOf, regions };
    this._regionsVersion = this.version;
    return this._regions;
  }
  /* ---- 快照（撤销栈用） --------------------------------------------------- */
  // spliced：嵌入房子覆盖层（1584623053061099520，build/splice.js）随撤销栈一起存/恢复；没有时为 null。
  // house：多格实例登记（1579483114178768898，build/multicell.js），id → 冻结回执或移除留洞。
  //   跟着同一个快照走 = 撤销/重做一条目恢复体素和实例身份，不再要页面另记一份平行账。
  snapshot() {
    const spliced = this.splicedHouses?.size ? [...this.splicedHouses].sort((a, b) => a[0] - b[0]).map(([id, h]) => [id, { ...h }]) : null;
    const house = this.houseInstances?.size ? [...this.houseInstances].sort((a, b) => String(a[0]).localeCompare(String(b[0]))).map(([id, e]) => [id, e]) : null;
    return { ...this.mixedStyles ? { finishes: new Map(this.finishes) } : {}, plants: this.plants?.slice() ?? null, solid: this.solid.slice(), rock: this.rock.slice(), color: this.color.slice(), river: this.river.slice(), spliced, house };
  }
  restore(s) {
    if (this.mixedStyles) this.finishes = new Map(s.finishes);
    this.plants = s.plants?.slice() ?? null;
    this.solid.set(s.solid);
    this.rock.set(s.rock);
    this.color.set(s.color);
    this.river.set(s.river);
    if ("spliced" in s) this.splicedHouses = s.spliced ? new Map(s.spliced.map(([id, h]) => [id, { ...h }])) : null;
    if ("house" in s) this.houseInstances = s.house ? new Map(s.house.map(([id, e]) => [id, e])) : null;
    this.touch();
  }
};

// ../townscaper-web/REACodeRefactoring/src/core/noise.js
function hash2(x, y, seed) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 2147483647);
  h = Math.imul(h ^ h >>> 13, 1274126177);
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
}
var smooth = (t) => t * t * (3 - 2 * t);
var lerp = (a, b, t) => a + (b - a) * t;
function valueNoise(x, y, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = smooth(x - xi), yf = smooth(y - yi);
  return lerp(
    lerp(hash2(xi, yi, seed), hash2(xi + 1, yi, seed), xf),
    lerp(hash2(xi, yi + 1, seed), hash2(xi + 1, yi + 1, seed), xf),
    yf
  );
}
function fbm(x, y, { octaves = 4, freq = 4, gain = 0.5, lacunarity = 2, seed = 0 } = {}) {
  let sum = 0, amp = 1, norm = 0, f = freq;
  for (let o = 0; o < octaves; o++) {
    sum += valueNoise(x * f, y * f, seed + o * 131) * amp;
    norm += amp;
    amp *= gain;
    f *= lacunarity;
  }
  return sum / norm;
}
function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 1831565813 >>> 0;
    let t = a;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hash01(n) {
  let x = Math.imul((n | 0) ^ 2654435769, 2246822507);
  x ^= x >>> 13;
  x = Math.imul(x, 3266489909);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}
var clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
var mix = (a, b, t) => a + (b - a) * t;

// ../townscaper-web/REACodeRefactoring/src/terrain/drainage.js
function liveLakes(world) {
  const W = world.lakes;
  if (!W || W.level?.length !== world.cells.length) return [];
  return W.lakes.filter((l) => l.cells.every((id) => world.ground(world.cells[id]) === W.beds[id] && !world.isSolid(world.cells[id], W.beds[id] + 1)) && l.rim.every((id) => world.ground(world.cells[id]) >= l.level));
}

// ../townscaper-web/REACodeRefactoring/src/terrain/soft-tops.js
function softCorners(world, { L = 0.5 } = {}) {
  const cells = world.cells, grid = world.grid, mask = world.slopeMask ?? null;
  const lakeCell = new Set(liveLakes(world).flatMap((l) => l.cells));
  const plain = new Uint8Array(cells.length);
  for (const c of cells) {
    const g = world.ground(c);
    if (!g || world.river[c.id] || lakeCell.has(c.id) || world.splicedHouses?.get?.(c.id)) continue;
    const top = 1 << g - 1;
    if (!(world.solid[c.id] & top) || !(world.rock[c.id] & top)) continue;
    plain[c.id] = 1;
  }
  const soft = (id) => !mask || mask[id] < 0.5;
  const linked = (a, b) => {
    if (!plain[a.id] || !plain[b.id]) return false;
    const d = Math.abs(world.ground(a) - world.ground(b));
    return d === 0 || d === 1 && soft(a.id) && soft(b.id);
  };
  const pinned = (id) => world.pinCityLots && (world.ground(cells[id]) === 1 || world.top(cells[id]) > world.ground(cells[id]));
  const Y = /* @__PURE__ */ new Map(), key = (cid, vid) => cid * 1048576 + vid;
  let vertices = 0, groups = 0;
  for (const [vid, ids] of grid.vertexCells) {
    if (ids.length < 2) continue;
    if (ids.some((id) => !world.ground(cells[id]))) {
      const dry = ids.filter((id) => world.ground(cells[id]));
      if (world.relaxedLand && dry.some((id) => world.ground(cells[id]) === 1) && dry.every((id) => plain[id] && world.ground(cells[id]) <= 2 && (!pinned(id) || world.ground(cells[id]) === 1))) {
        for (const id of dry) Y.set(key(id, vid), L);
        vertices++;
        groups++;
      }
      continue;
    }
    if (ids.some((id) => {
      const c = cells[id];
      return c.edgeNeighbors.some((o, i) => o < 0 && (c.pts[i].id === vid || c.pts[(i + 1) % c.n].id === vid));
    })) continue;
    const vcells = ids.filter((id) => plain[id]).map((id) => cells[id]);
    if (!vcells.length) continue;
    const par = new Map(vcells.map((c) => [c.id, c.id]));
    const gLo = new Map(vcells.map((c) => [c.id, world.ground(c)]));
    const gHi = new Map(vcells.map((c) => [c.id, world.ground(c)]));
    const find = (x) => {
      while (par.get(x) !== x) {
        par.set(x, par.get(par.get(x)));
        x = par.get(x);
      }
      return x;
    };
    const pairs = [];
    for (const c of vcells) for (let i = 0; i < c.n; i++) {
      const o = c.edgeNeighbors[i];
      if (o < 0 || !par.has(o)) continue;
      const a = c.pts[i].id, b = c.pts[(i + 1) % c.n].id;
      if (a !== vid && b !== vid) continue;
      if (!linked(c, cells[o])) continue;
      pairs.push([c.id, o, Math.abs(world.ground(c) - world.ground(o))]);
    }
    pairs.sort((x, y) => x[2] - y[2]);
    for (const [x, y] of pairs) {
      const rx = find(x), ry = find(y);
      if (rx === ry) continue;
      const lo = Math.min(gLo.get(rx), gLo.get(ry)), hi = Math.max(gHi.get(rx), gHi.get(ry));
      if (hi - lo > 1 && !(world.relaxedLand && hi - lo === 2 && vcells.length === ids.length && pairs.length === 2 * ids.length)) continue;
      par.set(rx, ry);
      gLo.set(ry, lo);
      gHi.set(ry, hi);
    }
    const byRoot = /* @__PURE__ */ new Map();
    for (const id of par.keys()) {
      const r = find(id);
      if (!byRoot.has(r)) byRoot.set(r, []);
      byRoot.get(r).push(id);
    }
    let touched = false;
    for (const members of byRoot.values()) {
      const lv = members.map((id) => world.ground(cells[id]));
      if (Math.min(...lv) === Math.max(...lv)) continue;
      const fixed = members.filter(pinned).map((id) => world.ground(cells[id]));
      if (fixed.some((h) => h !== fixed[0])) continue;
      const y = fixed.length ? fixed[0] * L : lv.reduce((s, v) => s + v, 0) / lv.length * L;
      for (const id of members) Y.set(key(id, vid), y);
      groups++;
      touched = true;
    }
    if (touched) vertices++;
  }
  if (world.relaxedLand) {
    const nodes = [];
    for (const [vid, ids] of grid.vertexCells) {
      if (ids.some(pinned)) continue;
      const keys = ids.map((id) => key(id, vid));
      if (!Y.has(keys[0]) || !keys.every((k) => Y.get(k) === Y.get(keys[0]))) continue;
      const neighbours = [];
      for (const id of ids) {
        const c = cells[id], i = c.pts.findIndex((p) => p.id === vid);
        for (const side2 of [1, c.n - 1]) {
          const k = key(id, c.pts[(i + side2) % c.n].id);
          neighbours.push([k, world.ground(c) * L]);
        }
      }
      nodes.push({ keys, neighbours, initial: Y.get(keys[0]) });
    }
    for (let pass = 0; pass < 4; pass++) {
      for (const node of nodes) {
        const avg = node.neighbours.reduce((s, [k, h]) => s + (Y.get(k) ?? h), 0) / node.neighbours.length;
        node.next = 0.25 * node.initial + 0.75 * avg;
      }
      for (const node of nodes) for (const k of node.keys) Y.set(k, node.next);
    }
  }
  return {
    vertices,
    groups,
    plain,
    linked,
    /** corner height of cell c at grid vertex p, or undefined when it is the exact level height */
    y: (cid, vid) => Y.get(key(cid, vid)),
    has: (cid, vid) => Y.has(key(cid, vid))
  };
}

// ../townscaper-web/REACodeRefactoring/src/life/WFCPlantBuilder.js
function plantable(w, c) {
  const g = w.ground(c);
  return g > 0 && g === w.top(c) && !w.river[c.id] && !w.splicedHouses?.has(c.id) && !w.footprintSplicesC09?.cells?.has(c.id) && !w.decks?.has(c.id + ":" + g);
}

// ../townscaper-web/REACodeRefactoring/src/life/plantMesh.js
var pines = [
  ["#526d63", "#708f77", "#84a27c", "#a0b786"],
  ["#506c69", "#6e9289", "#81a394", "#98b99f"],
  ["#586b5d", "#779269", "#8ca474", "#a9b982"]
];
function plantMesh(parent, w, shape, L, bend = () => 0) {
  const name = "WFCPlantBuilder", old = parent.children.find((m) => m.name === name);
  if (old) {
    parent.remove(old);
    old.geometry.dispose();
    old.material.dispose();
  }
  if (!w.plants?.some(Boolean)) return;
  const season = w.season ?? w.saveMeta?.state?.season ?? "summer";
  const shrubs = shrubPalette(season);
  const theme = seasons[season] ?? seasons.summer;
  const needles = (ramp) => ramp.map((hex, i) => new T.Color(hex).lerp(
    new T.Color(theme.leaf[Math.min(i, 2)]),
    season === "autumn" ? 0.44 : 0.72
  ));
  const pineColors = pines.map(needles);
  const soft = w.softTops ? softCorners(w, { L: 0.5 }) : null;
  const plots = [], xyz = [], rgb = [], color = new T.Color(), sun = new T.Vector3(-0.5, 0.8, 0.35).normalize();
  const bulb = new T.DodecahedronGeometry(1);
  const stem = new T.CylinderGeometry(0.67, 1, 1, 6).toNonIndexed();
  function center(c) {
    const g = w.ground(c);
    let x = 0, z = 0, y = 0;
    for (const p of c.pts) {
      const h = (soft?.y(c.id, p.id) ?? g * 0.5) * 2;
      const [a, b] = shape ? shape.at(p, h) : [p.x, p.z];
      x += a / c.n;
      z += b / c.n;
      y += h * L / c.n;
    }
    y -= bend(x, z);
    return { x, y, z };
  }
  for (const c of w.cells) {
    let part = function(geo, dx, dy, dz, a, b, d, tint) {
      const p = geo.attributes.position, n = geo.attributes.normal;
      color.set(tint);
      for (let i = 0; i < p.count; i++) {
        const u = dx + p.getX(i) * a, v = dz + p.getZ(i) * d;
        xyz.push(x + s * (u * cos - v * sin), y + s * (dy + p.getY(i) * b), z + s * (v * cos + u * sin));
        const light = 0.76 + 0.32 * Math.max(0, sun.x * n.getX(i) + sun.y * n.getY(i) + sun.z * n.getZ(i)) + 0.04 * p.getY(i);
        rgb.push(color.r * light, color.g * light, color.b * light);
      }
    }, bush = function(dx, dz, r, j = 0) {
      const tones = shrubs[(variant + j * 2) % shrubs.length];
      part(bulb, dx, r * 0.53, dz, r, r * 0.98, r, tones[0]);
      part(bulb, dx + 0.018, r * 0.91, dz, r * 0.88, r * 0.72, r * 0.89, tones[1]);
    }, branch = function(a, b, r, tip) {
      const start = new T.Vector3(...a), axis = new T.Vector3(...b).sub(start);
      const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.clone().normalize());
      const p = stem.attributes.position, v = new T.Vector3();
      for (let i = 0; i < p.count; i++) {
        const f = p.getY(i) + 0.5, k = f ? tip / 0.67 : r;
        v.set(p.getX(i) * k, f * axis.length(), p.getZ(i) * k).applyQuaternion(q).add(start);
        xyz.push(x + s * (v.x * cos - v.z * sin), y + s * v.y, z + s * (v.x * sin + v.z * cos));
        color.set(p.getZ(i) > 0 ? "#90765f" : "#675648");
        rgb.push(color.r, color.g, color.b);
      }
    }, fan = function(dx, dy, dz, r) {
      part(bulb, dx, dy, dz, r, 0.19 * r, r * 0.76, pine[0]);
      for (let j = 0; j < 6; j++) {
        const a = j * 1.047, reach = 0.53 + 0.23 * rand(), size = 0.37 + 0.16 * rand();
        part(
          bulb,
          dx + r * reach * Math.cos(a),
          dy + r * (0.04 + 0.16 * rand()),
          dz + r * reach * Math.sin(a) * 0.76,
          r * size,
          r * (0.15 + 0.08 * rand()),
          r * size * 0.82,
          j % 2 ? pine[1] : pine[2]
        );
      }
      part(bulb, dx, dy + 0.2 * r, dz, 0.68 * r, 0.21 * r, 0.53 * r, pine[3]);
    };
    const code = w.plants[c.id], kind = code & 7;
    if (!kind || !plantable(w, c)) continue;
    plots.push({ first: xyz.length / 9, id: c.id });
    const growth = code >> 8, rand = makeRng((code & 255) * 271);
    const { x, y, z } = center(c);
    const s = Math.min(0.98, c.size * 2.25) * (0.84 + 0.28 * rand()), angle = rand() * 6.28;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const variant = code >> 3 & 31;
    const pine = pineColors[variant % pineColors.length];
    if (kind === 2) {
      for (let j = 0; j <= growth; j++) {
        const a = j * 2.4, r = j ? 0.19 + 0.03 * j : 0;
        const u = r * Math.cos(a), v = r * Math.sin(a), size = j ? 0.128 + 0.054 * rand() : 0.2;
        bush(u, v, size, j);
        bush(u + 0.66 * size, v + 0.4 * size, size * 0.67, j);
      }
      for (const id of c.edgeNeighbors) {
        if (id < 0 || (w.plants[id] & 7) !== 2) continue;
        const other = w.cells[id];
        if (!plantable(w, other) || Math.abs(w.ground(other) - w.ground(c)) > 1) continue;
        const end = center(other), dx = end.x - x, dz = end.z - z, dy = end.y - y;
        const steps = Math.ceil(Math.hypot(dx, dy, dz) / 0.32);
        for (let k = 1; k <= steps; k++) {
          const t = k / (2 * steps), r = 0.17 + 0.022 * Math.sin(k * 2 + variant);
          const u = t * (dx * cos + dz * sin) / s, v = t * (dz * cos - dx * sin) / s;
          part(bulb, u, (t * dy + 0.09) / s, v, r / s, 0.143 / s, r / s, shrubs[variant % shrubs.length][k % 2]);
        }
      }
    } else if (kind === 3) {
      const blossoms = ["#db8191", "#ef9eaa", "#f8b9bb", "#ffd7c9"];
      for (let j = 0; j <= growth; j++) {
        const a = j * 2.4, r = j ? 0.25 + 0.023 * j : 0;
        const u = r * Math.cos(a), v = r * Math.sin(a), h = j ? 0.59 + 0.25 * rand() : 0.93 + 0.22 * rand();
        const fork = [u - 0.065 * h, h * 0.39, v + 0.024];
        branch([u, -0.08, v], fork, h * 0.058, h * 0.037);
        for (let i = 0; i < 4; i++) {
          const az = i * 2.4 + a, reach = h * (i === 3 ? 0.09 : 0.23);
          const tip = [u + reach * Math.cos(az), h * (0.63 + 0.094 * i), v + reach * Math.sin(az)];
          branch(fork, tip, h * 0.033, h * 0.013);
          const [tx, ty, tz] = tip;
          part(bulb, tx, ty, tz, 0.214 * h, 0.16 * h, 0.19 * h, blossoms[(i + variant) % 3]);
          for (let k = 0; k < 3; k++) {
            const t = az + k * 2.1;
            part(
              bulb,
              tx + 0.122 * h * Math.cos(t),
              ty + 0.088 * h,
              tz + 0.121 * h * Math.sin(t),
              0.115 * h,
              0.092 * h,
              0.11 * h,
              blossoms[2 + (k + variant) % 2]
            );
          }
        }
      }
    } else {
      const n = 3 + growth, H = 1.05 + 0.205 * growth, R = 0.26 + 0.029 * growth;
      const wood = 0.048 + 6e-3 * growth;
      let prev = [-0.09, -0.105, 0];
      for (let j = 0; j < n; j++) {
        const t = j / (n - 1), a = j * 2.55 + 0.25;
        const joint = [-0.09 + 0.14 * t + 0.074 * Math.sin(j * 1.5 - 0.75), H * (0.31 + 0.66 * t), 0.055 * Math.sin(j * 1.8)];
        const width = wood * (1 - 0.8 * t);
        branch(prev, joint, j ? width + wood * 0.8 / (n - 1) : wood * 1.25, width);
        prev = joint;
        if (j === n - 1) {
          fan(joint[0], joint[1], joint[2], R * 0.87);
          break;
        }
        const reach = R * (1.4 - 0.68 * t);
        const elbow = [joint[0] + reach * 0.62 * Math.cos(a), joint[1] + 0.045, joint[2] + reach * 0.62 * Math.sin(a)];
        const end = [joint[0] + reach * Math.cos(a), joint[1] + 0.145, joint[2] + reach * Math.sin(a)];
        branch(joint, elbow, width * 0.65, width * 0.39);
        branch(elbow, end, width * 0.39, 9e-3);
        fan(...end, R * (0.87 - 0.21 * t));
        if (j % 3 === 0) {
          const side2 = [joint[0] - reach * 0.65 * Math.cos(a), joint[1] + 0.092, joint[2] - reach * 0.65 * Math.sin(a)];
          branch(joint, side2, width * 0.48, 9e-3);
          fan(...side2, R * 0.67);
        }
      }
      part(bulb, 0.19, 0.074, 0.04, 0.19, 0.156, 0.135, "#a59e8d");
      part(bulb, 0.08, 0.042, 0.17, 0.103, 0.084, 0.086, "#d2c6ad");
      if (kind === 4) bush(-0.18, 0.16, 0.15);
    }
  }
  for (const g of [bulb, stem]) g.dispose();
  if (!xyz.length) return;
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  const mesh2 = new T.Mesh(geometry, new T.MeshBasicMaterial({ vertexColors: true }));
  mesh2.userData.plots = plots;
  mesh2.name = name;
  mesh2.raycast = () => {
  };
  parent.add(mesh2);
}

// ../townscaper-web/REACodeRefactoring/src/build/parisPlan.js
var parisPlans = {
  "paris-louvre": [0, 0, "\u5DF4\u9ECE \xB7 \u5362\u6D6E\u5BAB\u4E0E\u675C\u4E50\u4E3D\u82B1\u56ED"],
  "paris-star": [-36, 6, "\u5DF4\u9ECE \xB7 \u661F\u5F62\u5E7F\u573A"],
  "paris-quays": [0, 0, "\u5DF4\u9ECE \xB7 \u585E\u7EB3\u6CB3\u5CB8"]
};
var spokes = Array.from({ length: 12 }, (_, i) => i * Math.PI / 6);
function parisParcels(mesh2, id, scale) {
  const { add, finish } = mesh2(id + "-v1");
  const [cx, cz] = parisPlans[id];
  const put = (points, height) => add(points.map(([x, z]) => [(x - cx) / scale, (cz - z) / scale]), height);
  if (id === "paris-star") {
    for (const [i, t] of spokes.entries()) {
      const p = (r, k) => {
        const s = r * Math.tan(Math.PI / 12) - 1.18, angle = t + Math.PI / 12;
        return [cx + r * Math.cos(angle) - s * k * Math.sin(angle), cz + r * Math.sin(angle) + s * k * Math.cos(angle)];
      };
      const depth = [6, 4, 0, 3, 4, 0, 0, 2, 5, 1, 0, 3][i];
      for (let j = 0; j < depth; j++) for (let k = 0; k < 5; k++) {
        const r = 9.4 + j, u = k * 0.4 - 1;
        const q = [p(r, u), p(r + 1, u), p(r + 1, u + 0.4), p(r, u + 0.4)];
        put(q, j === 0 || j === depth - 1 || k === 0 || k === 4 ? 4 + (i + j) % 3 : 1);
      }
    }
  } else if (id === "paris-louvre") {
    for (let x = 3; x < 19; x++) for (let z = 11; z < 22; z++) {
      if (x < 16 && z >= 13 && z < 20) continue;
      const pavilion2 = (x < 5 || x >= 16 || x === 10 || x === 11) && (z < 13 || z >= 20);
      put([[x, z], [x + 1, z], [x + 1, z + 1], [x, z + 1]], pavilion2 ? 6 : x >= 16 && z >= 15 && z <= 17 ? 7 : 4);
    }
    for (const [x, z, n, m] of [[-21, 20, 8, 4], [-11, 20, 7, 4], [15, -21, 9, 4], [26, -19, 7, 4]]) {
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        const h = i === 0 || j === 0 || i === n - 1 || j === m - 1 ? 3 + Math.floor(i / 3) % 3 : 1;
        put([[x + i, z + j], [x + i + 1, z + j], [x + i + 1, z + j + 1], [x + i, z + j + 1]], h);
      }
    }
  } else {
    let row = function(x, z, angle, n, m, seed) {
      n = Math.round(n * 1.31);
      m = Math.round(m * 1.31);
      const p = (i, j) => {
        const u = x === 41 ? i * 0.74 : i;
        return [x + u * Math.cos(angle) - j * Math.sin(angle), z + u * Math.sin(angle) + j * Math.cos(angle)];
      };
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        const wall = i === 0 || j === 0 || i === n - 1 || j === m - 1;
        put([p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)], wall && !(j === 0 && i === Math.floor(n / 2) && m > 2) ? 4 + (seed + Math.floor(i / 3) + j % 2) % 3 : 1);
      }
    };
    for (const [i, block] of [
      [-9, -16, 0.08, 7, 4],
      [3, -15, 0, 8, 3],
      [16, -14.7, 0.14, 8, 4],
      [29, -12, 0.32, 8, 4],
      [41, -7, 0.43, 7, 4],
      [-8, -26, 0.25, 6, 5],
      [2, -23, -0.15, 6, 4],
      [-19, 7, 0, 8, 3],
      [-6, 7, 0, 6, 3],
      [22, 12, 0.38, 5, 4],
      [22, 21, 0, 4, 4]
    ].entries()) row(...block, i);
  }
  return finish();
}

// ../townscaper-web/REACodeRefactoring/src/build/lanternLight.js
import * as THREE from "three";
function lanternLight(parent, material, night, game = false) {
  const prev = material.onBeforeCompile;
  const cacheKey = material.customProgramCacheKey();
  material.customProgramCacheKey = () => cacheKey + "-lantern" + game;
  material.onBeforeCompile = function(shader, ...args) {
    prev.call(this, shader, ...args);
    shader.uniforms.uLanternNight = night;
    const vars = "uniform float uLanternNight; varying float vLantern;\n";
    shader.vertexShader = vars + "attribute float aLantern;\n" + (game ? "attribute float aGlow; varying float vWindow;\n" : "") + shader.vertexShader.replace("void main() {", "void main() { vLantern=aLantern;" + (game ? "vWindow=aGlow;" : ""));
    shader.fragmentShader = vars + (game ? "varying float vWindow;\n" : "") + shader.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += uLanternNight*(vec3(1.,.335,.079)*max(vLantern,0.)+vec3(1.,.045,.006)*max(-vLantern,0.)" + (game ? "+vec3(1.,.64,.23)*vWindow*1.45" : "") + ");");
  };
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { night, screen: { value: 1 } },
    vertexShader: `uniform float screen;
   void main(){
     vec4 v=modelViewMatrix*vec4(position,1.);
     gl_PointSize=clamp(.33*screen*projectionMatrix[1][1]*length(modelMatrix[0].xyz)/max(.15,-v.z),1.,192.);
     gl_Position=projectionMatrix*v;
   }`,
    fragmentShader: `uniform float night;
   void main(){
     float r=length(gl_PointCoord-.5)*2.;
     float a=max(0.,exp(-r*r*4.5)-.012);
     gl_FragColor=vec4(1.,.53,.17,night*a*.56*smoothstep(.12,.25,r));
   }`
  });
  const halo = new THREE.Points(new THREE.BufferGeometry(), mat);
  halo.name = "jiangnan-lanterns";
  halo.renderOrder = 4;
  const size = new THREE.Vector2();
  halo.onBeforeRender = (r) => {
    mat.uniforms.screen.value = r.getDrawingBufferSize(size).y;
  };
  parent.add(halo);
  return (g, lights = []) => {
    const pts = [], bins = /* @__PURE__ */ new Map(), R = 0.54;
    for (const p of lights) {
      pts.push(p.x, p.y, p.z);
      const x = Math.floor(p.x / R), z = Math.floor(p.z / R);
      for (let i = x - 1; i <= x + 1; i++) for (let j = z - 1; j <= z + 1; j++) {
        const key = i * 65536 + j;
        if (!bins.has(key)) bins.set(key, []);
        bins.get(key).push(p);
      }
    }
    halo.geometry.dispose();
    halo.geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    halo.visible = lights.length > 0;
    const pos = g.attributes.position, values = new Float32Array(pos.count);
    if (lights.length) for (let i = 0; i < values.length; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const bucket = bins.get(Math.floor(x / R) * 65536 + Math.floor(z / R));
      if (!bucket) continue;
      for (const p of bucket) {
        const d = ((x - p.x) ** 2 + (y - p.y) ** 2 + (z - p.z) ** 2) / (R * R);
        if (d < 0.029 && g.attributes.aGlow.getX(i) > 0) {
          values[i] = -0.86;
          break;
        }
        if (d < 1) values[i] = Math.max(values[i], 0.68 * (1 - Math.sqrt(d)) ** 2);
      }
    }
    g.setAttribute("aLantern", new THREE.BufferAttribute(values, 1));
  };
}

// ../townscaper-web/REACodeRefactoring/src/core/spatial.js
function pointInQuad(pts, x, z) {
  let sign = 0;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const k = (b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x);
    if (Math.abs(k) < 1e-9) continue;
    const s = Math.sign(k);
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return true;
}
function decorateCells(grid) {
  for (const cell of grid.cells) {
    const xs = cell.pts.map((p) => p.x);
    const zs = cell.pts.map((p) => p.z);
    cell.minX = Math.min(...xs);
    cell.maxX = Math.max(...xs);
    cell.minZ = Math.min(...zs);
    cell.maxZ = Math.max(...zs);
    let r = 0;
    for (const p of cell.pts) r += Math.hypot(p.x - cell.cx, p.z - cell.cz);
    cell.size = r / cell.pts.length * 0.7;
  }
  return grid;
}
function buildCellIndex(grid, bucket = 2) {
  const map = /* @__PURE__ */ new Map();
  const key = (ix, iz) => ix * 100003 + iz;
  for (const cell of grid.cells) {
    for (let ix = Math.floor(cell.minX / bucket); ix <= Math.floor(cell.maxX / bucket); ix++) {
      for (let iz = Math.floor(cell.minZ / bucket); iz <= Math.floor(cell.maxZ / bucket); iz++) {
        const k = key(ix, iz);
        let list = map.get(k);
        if (!list) map.set(k, list = []);
        list.push(cell);
      }
    }
  }
  return {
    at(x, z) {
      return map.get(key(Math.floor(x / bucket), Math.floor(z / bucket))) ?? [];
    },
    cellAt(x, z) {
      for (const c of this.at(x, z)) if (pointInQuad(c.pts, x, z)) return c;
      return null;
    }
  };
}

// ../townscaper-web/REACodeRefactoring/src/world/worldmesh.js
import * as THREE3 from "three";

// ../townscaper-web/REACodeRefactoring/src/core/mountain-bake.js
var MOUNTAIN_LIGHT = Object.freeze([-0.62, 0.62, -0.48]);
function bakeNormalLight(normals, { light = MOUNTAIN_LIGHT, base = 0.66, strength = 0.42 } = {}) {
  if (!normals || !Number.isInteger(normals.length) || normals.length % 3 || !Array.from(normals).every(Number.isFinite) || !Array.isArray(light) || light.length !== 3 || !light.every(Number.isFinite) || !Number.isFinite(base) || !Number.isFinite(strength) || base < 0 || base > 1 || strength < 0 || strength > 1) throw new RangeError("normal bake inputs");
  const length = Math.hypot(...light);
  if (length === 0) throw new RangeError("nonzero bake light required");
  const L = light.map((x) => x / length), tone = new Float32Array(normals.length / 3);
  for (let i = 0; i < tone.length; i++) {
    const x = normals[i * 3], y = normals[i * 3 + 1], z = normals[i * 3 + 2], n = Math.hypot(x, y, z);
    tone[i] = base + strength * (n ? Math.max(0, (x * L[0] + y * L[1] + z * L[2]) / n) : 0);
  }
  return tone;
}
var MOUNTAIN_RASTER_LIGHT = Object.freeze((() => {
  const v = [-0.62, -0.48, 0.62], l = Math.hypot(...v);
  return v.map((c) => c / l);
})());

// ../townscaper-web/REACodeRefactoring/src/core/meshwriter.js
import * as THREE2 from "three";
var UP = [0, 1, 0];
var DOWN = [0, -1, 0];
var MeshWriter = class {
  constructor() {
    this.pos = [];
    this.col = [];
    this.glow = [];
    this.field = [];
    this.fieldFrame = null;
    this.edge = [];
    this.edgeTri = null;
    this.band = [];
    this.bandTri = 1;
    this.softTri = [];
    this.soft = false;
    this.softAngle = 70;
    this.colorCache = /* @__PURE__ */ new Map();
  }
  /** 十六进制颜色 → THREE.Color（线性空间），带缓存。 */
  c(hex) {
    let c = this.colorCache.get(hex);
    if (!c) this.colorCache.set(hex, c = new THREE2.Color(hex));
    return c;
  }
  tri(a, b, c, dir, color, s0 = 1, s1 = s0, s2 = s0, g = 0) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const e = this.edgeTri || [1, 1, 1];
    let eb = e[1], ec = e[2];
    if (dir && nx * dir[0] + ny * dir[1] + nz * dir[2] < 0) {
      [b, c] = [c, b];
      [s1, s2] = [s2, s1];
      [eb, ec] = [ec, eb];
    }
    this.edge.push(e[0], eb, ec);
    const bk = this.bandTri;
    this.band.push(bk, bk, bk);
    this.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    this.col.push(color.r * s0, color.g * s0, color.b * s0, color.r * s1, color.g * s1, color.b * s1, color.r * s2, color.g * s2, color.b * s2);
    this.glow.push(g, g, g);
    const q = this.fieldFrame;
    for (const p of [a, b, c]) this.field.push(q ? p[0] * q[0] + p[2] * q[1] : 0, q ? -p[0] * q[1] + p[2] * q[0] : 0, q ? q[2] ?? 1 : 0);
    this.softTri.push(this.soft === 2 ? 2 : this.soft ? 1 : 0);
  }
  /** 三个顶点各自的颜色（本地顶面混色；不是投射/手工UV patch）。 */
  triC(a, b, c, dir, ca, cb, cc, g = 0) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const e = this.edgeTri || [1, 1, 1];
    let eb = e[1], ec = e[2];
    if (dir && nx * dir[0] + ny * dir[1] + nz * dir[2] < 0) {
      [b, c] = [c, b];
      [cb, cc] = [cc, cb];
      [eb, ec] = [ec, eb];
    }
    this.edge.push(e[0], eb, ec);
    const bk = this.bandTri;
    this.band.push(bk, bk, bk);
    this.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    this.col.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
    this.glow.push(g, g, g);
    const q = this.fieldFrame;
    for (const p of [a, b, c]) this.field.push(q ? p[0] * q[0] + p[2] * q[1] : 0, q ? -p[0] * q[1] + p[2] * q[0] : 0, q ? q[2] ?? 1 : 0);
    this.softTri.push(this.soft === 2 ? 2 : this.soft ? 1 : 0);
  }
  /** 凸多边形（格子的顶面、洞顶）：扇形三角化。 */
  poly(pts, dir, color, s = 1, g = 0) {
    for (let i = 1; i < pts.length - 1; i++) this.tri(pts[0], pts[i], pts[i + 1], dir, color, s, s, s, g);
  }
  quad(a, b, c, d, dir, color, s = 1, g = 0, s2 = s) {
    this.tri(a, b, c, dir, color, s, s, s2, g);
    this.tri(a, c, d, dir, color, s, s2, s2, g);
  }
  /** 方截面梁（钢架、栏杆、树干）。 */
  beam(a, b, thick, color, shade = 1) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const len = Math.hypot(dx, dy, dz) || 1e-6;
    const ux = dx / len, uy = dy / len, uz = dz / len;
    let px = 0, py = 1, pz = 0;
    if (Math.abs(uy) > 0.9) {
      px = 1;
      py = 0;
    }
    let nx = uy * pz - uz * py, ny = uz * px - ux * pz, nz = ux * py - uy * px;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl;
    ny /= nl;
    nz /= nl;
    const bx = uy * nz - uz * ny, by = uz * nx - ux * nz, bz = ux * ny - uy * nx;
    const h = thick / 2;
    const P = (p, s1, s2) => [p[0] + (nx * s1 + bx * s2) * h, p[1] + (ny * s1 + by * s2) * h, p[2] + (nz * s1 + bz * s2) * h];
    const ring = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    for (let k = 0; k < 4; k++) {
      const [s1, s2] = ring[k];
      const [t1, t2] = ring[(k + 1) % 4];
      const out = [nx * (s1 + t1) + bx * (s2 + t2), ny * (s1 + t1) + by * (s2 + t2), nz * (s1 + t1) + bz * (s2 + t2)];
      this.quad(P(a, s1, s2), P(b, s1, s2), P(b, t1, t2), P(a, t1, t2), out, color, shade);
    }
  }
  box(cx, y0, cz, sx, sy, sz, color, shade = 1) {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, z0 = cz - sz / 2, z1 = cz + sz / 2, y1 = y0 + sy;
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], color, shade);
    this.quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0], color, shade);
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1], color, shade);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], color, shade);
    this.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], UP, color, shade * 1.05);
  }
  /** 低多边形团块（八面体细分一次）：树冠、灌木。 */
  blob(cx, cy, cz, rx, ry, color) {
    const V = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    const F = [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]];
    const norm = (v) => {
      const l = Math.hypot(...v);
      return v.map((x) => x / l);
    };
    const mid = (p, q) => norm([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2]);
    const P = (v) => [cx + v[0] * rx, cy + v[1] * ry, cz + v[2] * rx];
    for (const [i, j, k] of F) {
      const a = V[i], b = V[j], c = V[k];
      const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      for (const [p, q, r] of [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]) {
        const m = [(p[0] + q[0] + r[0]) / 3, (p[1] + q[1] + r[1]) / 3, (p[2] + q[2] + r[2]) / 3];
        this.tri(P(p), P(q), P(r), m, color, 0.82 + 0.3 * Math.max(0, m[1]));
      }
    }
  }
  get triangles() {
    return this.pos.length / 9;
  }
  /**
   * normal：面法线；软三角形的顶点按位置分组、按夹角阈值平均。
   * outline：同一位置所有面的法线平均（不分软硬），描边沿它外扩，拐角不会裂开。
   */
  normals(halo = null) {
    const pos = this.pos, T2 = pos.length / 9;
    const hp = halo ? halo.pos : [], HT = hp.length / 9;
    const fn = new Float32Array((T2 + HT) * 3), fa = new Float32Array(T2 + HT);
    const soft = (t) => t < T2 ? this.softTri[t] : halo.soft[t - T2];
    for (let t = 0; t < T2 + HT; t++) {
      const P = t < T2 ? pos : hp, o = (t < T2 ? t : t - T2) * 9;
      const ux = P[o + 3] - P[o], uy = P[o + 4] - P[o + 1], uz = P[o + 5] - P[o + 2];
      const vx = P[o + 6] - P[o], vy = P[o + 7] - P[o + 1], vz = P[o + 8] - P[o + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      fn[t * 3] = nx / l;
      fn[t * 3 + 1] = ny / l;
      fn[t * 3 + 2] = nz / l;
      fa[t] = l;
    }
    const out = new Float32Array(T2 * 9);
    for (let t = 0; t < T2; t++) for (let v = 0; v < 3; v++) out.set(fn.subarray(t * 3, t * 3 + 3), t * 9 + v * 3);
    const groups = /* @__PURE__ */ new Map();
    const q = (x) => Math.round(x * 2e3);
    for (let t = 0; t < T2; t++) {
      for (let v = 0; v < 3; v++) {
        const o = t * 9 + v * 3;
        const key = q(pos[o]) + "," + q(pos[o + 1]) + "," + q(pos[o + 2]);
        let g = groups.get(key);
        if (!g) groups.set(key, g = []);
        g.push(t * 3 + v);
      }
    }
    for (let t = 0; t < HT; t++) {
      for (let v = 0; v < 3; v++) {
        const o = t * 9 + v * 3;
        const g = groups.get(q(hp[o]) + "," + q(hp[o + 1]) + "," + q(hp[o + 2]));
        if (g) g.push((T2 + t) * 3 + v);
      }
    }
    const outline = new Float32Array(T2 * 9);
    const cosT = Math.cos(this.softAngle * Math.PI / 180);
    for (const g of groups.values()) {
      let ox = 0, oy = 0, oz = 0;
      for (const b of g) {
        const tb = b / 3 | 0;
        ox += fn[tb * 3];
        oy += fn[tb * 3 + 1];
        oz += fn[tb * 3 + 2];
      }
      const ol = Math.hypot(ox, oy, oz) || 1;
      for (const a of g) {
        if (a < T2 * 3) {
          outline[a * 3] = ox / ol;
          outline[a * 3 + 1] = oy / ol;
          outline[a * 3 + 2] = oz / ol;
        }
      }
      if (g.length < 2) continue;
      for (const a of g) {
        if (a >= T2 * 3 || !soft(a / 3 | 0)) continue;
        const ta = a / 3 | 0;
        let sx = 0, sy = 0, sz = 0;
        for (const b of g) {
          const tb = b / 3 | 0;
          if (soft(tb) !== soft(ta)) continue;
          const d = fn[ta * 3] * fn[tb * 3] + fn[ta * 3 + 1] * fn[tb * 3 + 1] + fn[ta * 3 + 2] * fn[tb * 3 + 2];
          if (soft(ta) !== 2 && d < cosT) continue;
          const wgt = Math.min(fa[tb], 0.5);
          sx += fn[tb * 3] * wgt;
          sy += fn[tb * 3 + 1] * wgt;
          sz += fn[tb * 3 + 2] * wgt;
        }
        const l = Math.hypot(sx, sy, sz);
        if (l > 1e-6) {
          out[a * 3] = sx / l;
          out[a * 3 + 1] = sy / l;
          out[a * 3 + 2] = sz / l;
        }
      }
    }
    return { normal: out, outline };
  }
  toGeometry() {
    const g = new THREE2.BufferGeometry();
    g.setAttribute("position", new THREE2.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("color", new THREE2.Float32BufferAttribute(this.col, 3));
    g.setAttribute("aGlow", new THREE2.Float32BufferAttribute(this.glow, 1));
    g.setAttribute("aField", new THREE2.Float32BufferAttribute(this.field, 3));
    g.setAttribute("aEdge", new THREE2.Float32BufferAttribute(this.edge, 1));
    g.setAttribute("aBand", new THREE2.Float32BufferAttribute(this.band, 1));
    const { normal, outline } = this.normals();
    g.setAttribute("normal", new THREE2.Float32BufferAttribute(normal, 3));
    g.setAttribute("aOutline", new THREE2.Float32BufferAttribute(outline, 3));
    g.computeBoundingSphere();
    return g;
  }
};
function edgeOut(cell, i) {
  const a = cell.pts[i], b = cell.pts[(i + 1) % cell.pts.length];
  let nx = -(b.z - a.z), nz = b.x - a.x;
  const l = Math.hypot(nx, nz) || 1;
  nx /= l;
  nz /= l;
  if (nx * ((a.x + b.x) / 2 - cell.cx) + nz * ((a.z + b.z) / 2 - cell.cz) < 0) {
    nx = -nx;
    nz = -nz;
  }
  return [nx, nz];
}

// ../townscaper-web/REACodeRefactoring/src/core/palette.js
var PALETTES = {
  town: {
    name: "\u5C0F\u9547",
    colors: [
      "#dd6a5f",
      "#eec463",
      "#85b780",
      "#6f9dc6",
      "#ac91c9",
      "#e8a377",
      "#c2ab8b",
      "#ecdfc4",
      "#8b9fa6",
      "#cf5348",
      "#dd9057",
      "#d3b96b",
      "#63a291",
      "#9dbdd7",
      "#cf9ab5"
    ]
  },
  pastel: {
    name: "\u7C89\u5F69",
    colors: [
      "#eda1a1",
      "#f3d5a5",
      "#b8dcc4",
      "#a9c8e8",
      "#c9b6e4",
      "#f0b7a4",
      "#dcc7b0",
      "#f7ecdc",
      "#b9c4c6",
      "#d98f8f",
      "#e8b98d",
      "#f0dfae",
      "#a8cfba",
      "#9bb9dd",
      "#bfaede"
    ]
  },
  dusk: {
    name: "\u66AE\u8272",
    colors: [
      "#cf6a58",
      "#dcae63",
      "#5d8f7f",
      "#57799f",
      "#8a74a6",
      "#c07d63",
      "#a9907a",
      "#e2d5bf",
      "#728388",
      "#b95147",
      "#c47a52",
      "#cbb072",
      "#5d8a7d",
      "#6484a5",
      "#93789f"
    ]
  }
};
var BUILD = {
  roof: "#e07a52",
  roofAlt: "#d96f4a",
  roofTrim: "#8a3a32",
  plaster: "#efe6d4",
  // r350：任意轮廓拼接房（1584623053061099520）片内屋顶是**柠檬黄**（frame-0340 主屋面取样 251,233,107；
  // 侧屋面 255,228,105），不是 1197909675443916803 那套暖橙（#e07a52）。两条片子的屋顶各归各的，
  // 不要把两片的色号并成一个常数。
  roofSplice: "#fbe96b",
  stone: "#8d8f95",
  stoneDark: "#6d6f76",
  band: "#7d3836",
  paving: "#5e6168",
  pavingAlt: "#666970",
  lawn: "#6f9a5e",
  lawnAlt: "#679357",
  tree: "#4e8558",
  treeLight: "#5f9a63",
  trunk: "#6e5443",
  path: "#a49c8a",
  // 庭院小径（裁判 townmesh.js STYLE.path；片内实测暖浅灰 190,162,148=#bea294）
  steel: "#33373e",
  frame: "#f6f2e8",
  glass: "#3d4b58",
  door: "#5d4a3b",
  chimney: "#e9e1d2",
  rail: "#2f3238"
};
var TERRAIN = {
  rock: "#a7a49d",
  rockShade: "#96938d",
  rockPale: "#bbb5a6",
  rockDark: "#85837e",
  strata: "#7d7a74",
  sand: "#c9b691",
  sandBright: "#ded0ae",
  moss: "#8d8f62",
  mossDeep: "#7e8155",
  grass: "#86a160",
  grassDeep: "#6f8f55",
  lip: "#e3b67e",
  river: "#5d9fae",
  riverBank: "#b9ad8c"
};

// ../townscaper-web/REACodeRefactoring/src/build/splice.js
var area2 = (pts) => {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    s += p.x * q.z - q.x * p.z;
  }
  return s;
};
function bilinear(pts, u, v) {
  const [a, b, c, d] = pts;
  return { x: (1 - u) * (1 - v) * a.x + u * (1 - v) * b.x + u * v * c.x + (1 - u) * v * d.x, z: (1 - u) * (1 - v) * a.z + u * (1 - v) * b.z + u * v * c.z + (1 - u) * v * d.z };
}
function spliceRect(pts, { u0, v0, u1, v1 }) {
  if (pts.length !== 4 || !(0 < u0 && u0 < u1 && u1 < 1 && 0 < v0 && v0 < v1 && v1 < 1)) throw new RangeError("invalid rect splice");
  const P = (u, v) => bilinear(pts, u, v);
  const patches = [[[0, u0], [0, 1]], [[u1, 1], [0, 1]], [[u0, u1], [0, v0]], [[u0, u1], [v1, 1]]].map(([u, v]) => [P(u[0], v[0]), P(u[1], v[0]), P(u[1], v[1]), P(u[0], v[1])]);
  return { patches, hole: [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)] };
}
function footprintFor(pts, { inset: inset2 = 0.2 } = {}) {
  if (!(inset2 > 0 && inset2 < 0.5)) throw new RangeError("inset must be in (0, .5)");
  if (pts.length === 4) return spliceRect(pts, { u0: inset2, v0: inset2, u1: 1 - inset2, v1: 1 - inset2 }).hole;
  const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length, cz = pts.reduce((s, p) => s + p.z, 0) / pts.length, k = 1 - 2 * inset2;
  return pts.map((p) => ({ x: cx + (p.x - cx) * k, z: cz + (p.z - cz) * k }));
}
function splicePolygon(outer, inner) {
  if (outer.length < 3 || inner.length < 3) throw new RangeError("polygons need 3+ vertices");
  const so = Math.sign(area2(outer)), si = Math.sign(area2(inner));
  if (!so || so !== si) throw new RangeError("outer/inner must share a non-degenerate winding");
  const c = { x: inner.reduce((s, p) => s + p.x, 0) / inner.length, z: inner.reduce((s, p) => s + p.z, 0) / inner.length };
  const ang = (p) => Math.atan2(p.z - c.z, p.x - c.x) * so;
  const start = (poly) => {
    let best = 0;
    for (let i2 = 1; i2 < poly.length; i2++) if (ang(poly[i2]) < ang(poly[best])) best = i2;
    return best;
  };
  const unwrap = (poly) => {
    const s = start(poly), out = [];
    let prev = -Infinity;
    for (let k = 0; k <= poly.length; k++) {
      const p = poly[(s + k) % poly.length];
      let a = ang(p);
      while (a < prev) a += 2 * Math.PI;
      out.push({ p, a, i: (s + k) % poly.length });
      prev = a;
    }
    return out;
  };
  const O = unwrap(outer), I = unwrap(inner), tris = [];
  let i = 0, j = 0;
  while (i < outer.length || j < inner.length) {
    const advanceOuter = j >= inner.length || i < outer.length && O[i + 1].a <= I[j + 1].a;
    if (advanceOuter) {
      tris.push({ kind: "outer", pts: [O[i].p, O[i + 1].p, I[j].p], edge: O[i].i });
      i++;
    } else {
      tris.push({ kind: "inner", pts: [O[i].p, I[j + 1].p, I[j].p], edge: I[j].i });
      j++;
    }
  }
  const cellArea = Math.abs(area2(outer)) / 2, holeArea = Math.abs(area2(inner)) / 2, ringArea3 = tris.reduce((s, t) => s + Math.abs(area2(t.pts)) / 2, 0);
  return { tris, hole: inner, cellArea, holeArea, ringArea: ringArea3, closure: (ringArea3 + holeArea - cellArea) / cellArea, minSignedArea: Math.min(...tris.map((t) => area2(t.pts) * so / 2)) };
}

// ../townscaper-web/REACodeRefactoring/src/terrain/shrub-edges-c09.js
function shrubEdgeFlags(world, c, g, shrubby) {
  const opt = world.shrubFootC09;
  const o = opt && typeof opt === "object" ? opt : null;
  const cliffTop = o ? o.cliffTop !== false : true;
  const cliffFoot = !!opt && (o ? o.cliffFoot !== false : true);
  const houseFoot = !!opt && (o ? o.houseFoot !== false : true);
  const out = new Array(c.n);
  for (let i = 0; i < c.n; i++) {
    const nb = world.neighbor(c, i), og = nb ? world.top(nb) : 0;
    let on = cliffTop && og < g;
    if (!on && og > g && nb) {
      const ng = world.ground(nb);
      const built = world.isBuilt(nb, g + 1);
      if (built ? houseFoot : cliffFoot && ng > g) on = true;
    }
    out[i] = shrubby && on;
  }
  return out;
}
var SHRUB_FOOT_STYLE = Object.freeze({ width: 0.32, ragged: 0.15, shadow: 1, coverage: 0.5 });

// ../townscaper-web/REACodeRefactoring/src/terrain/shrub-band.js
var SHRUB_BAND = Object.freeze({ min: 0.7, max: 1.36, seed: 23319 });
function shrubBandMul(cellId, edge, level, cfg = SHRUB_BAND) {
  const key = Math.imul(cellId | 0, 131) ^ Math.imul(edge | 0, 7919) ^ Math.imul(level | 0, 104729) ^ cfg.seed;
  return cfg.min + (cfg.max - cfg.min) * hash01(key);
}
var SHRUB_BAND_SPREAD = SHRUB_BAND.max / SHRUB_BAND.min;

// ../townscaper-web/REACodeRefactoring/src/terrain/shrub-texture.js
var SHRUB_DEFAULT_STYLE = Object.freeze({ width: 0.5, ragged: 0.22, shadow: 1, coverage: 0.5, color: shrubBank[0], tooth: 46 });
var SHRUB_TOOTH = Object.freeze({ min: 6, max: 90, default: 46 });

// ../townscaper-web/REACodeRefactoring/src/core/straight-skeleton.js
var hyp = Math.hypot;
function ringArea(ring) {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length];
    a += p.x * q.z - q.x * p.z;
  }
  return a / 2;
}
function earClip(pts) {
  const n = pts.length;
  if (n < 3) return [];
  const area = ringArea(pts), sgn = area >= 0 ? 1 : -1, idx = [...pts.keys()], out = [];
  const cr = (a, b, c) => ((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x)) * sgn;
  const inside2 = (p, a, b, c) => cr(a, b, p) > 1e-14 && cr(b, c, p) > 1e-14 && cr(c, a, p) > 1e-14;
  let guard = 0;
  while (idx.length > 3 && guard++ < n * n + 10) {
    let cut = false;
    for (let k = 0; k < idx.length; k++) {
      const i0 = idx[(k + idx.length - 1) % idx.length], i1 = idx[k], i2 = idx[(k + 1) % idx.length], a = pts[i0], b = pts[i1], c = pts[i2];
      const conv = cr(a, b, c);
      if (conv < -1e-14) continue;
      if (conv <= 1e-14) {
        idx.splice(k, 1);
        cut = true;
        break;
      }
      let ok = true;
      for (const j of idx) if (j !== i0 && j !== i1 && j !== i2 && inside2(pts[j], a, b, c)) {
        ok = false;
        break;
      }
      if (!ok) continue;
      out.push([i0, i1, i2]);
      idx.splice(k, 1);
      cut = true;
      break;
    }
    if (!cut) break;
  }
  if (idx.length === 3 && Math.abs(cr(pts[idx[0]], pts[idx[1]], pts[idx[2]])) > 1e-14) out.push([idx[0], idx[1], idx[2]]);
  return out;
}
function straightSkeleton(rings, { overhang = 0, cap = Infinity, forced = [], eps = 1e-7, maxEvents = 2e5, log = null } = {}) {
  const edges = [], verts = [], pieces = [], flats = [], valleys = [];
  let band = 0, T2 = -overhang, edgeEvents = 0, splitEvents = 0;
  const clean = rings.map((r) => {
    const o = [];
    for (const p of r) if (!o.length || hyp(p.x - o[o.length - 1].x, p.z - o[o.length - 1].z) > 1e-9) o.push({ x: p.x, z: p.z });
    while (o.length > 1 && hyp(o[0].x - o[o.length - 1].x, o[0].z - o[o.length - 1].z) <= 1e-9) o.pop();
    return o;
  }).filter((r) => r.length >= 3);
  const velocity = (v) => {
    const A = v.inE, B = v.outE, det = A.nx * B.nz - A.nz * B.nx, dot = A.nx * B.nx + A.nz * B.nz;
    v.reflex = A.dx * B.dz - A.dz * B.dx < -1e-9;
    if (Math.abs(det) < 1e-10) {
      if (dot > 0) {
        const sx = A.nx + B.nx, sz = A.nz + B.nz, l = hyp(sx, sz) || 1;
        v.vx = sx / l;
        v.vz = sz / l;
      } else {
        v.vx = 0;
        v.vz = 0;
        v.degenerate = true;
      }
      return;
    }
    v.vx = (B.nz - A.nz) / det;
    v.vz = (A.nx - B.nx) / det;
  };
  const mkEdge = (orig, src) => {
    const e = { id: edges.length, orig, dx: src.dx, dz: src.dz, nx: src.nx, nz: src.nz, ax: src.ax, az: src.az, lc: [], rc: [], L: null, R: null, alive: true };
    edges.push(e);
    return e;
  };
  const mkVert = (x, z, inE, outE) => {
    const v = { id: verts.length, x, z, ox: x, oz: z, ot: T2, vx: 0, vz: 0, inE, outE, prev: null, next: null, alive: true, reflex: false };
    verts.push(v);
    inE.R = v;
    outE.L = v;
    velocity(v);
    return v;
  };
  const P = (v) => ({ x: v.x, z: v.z, t: T2 });
  for (const [ri, ring] of clean.entries()) {
    const n = ring.length, E = [];
    for (let i = 0; i < n; i++) {
      const a = ring[i], b = ring[(i + 1) % n], l = hyp(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / l, dz = (b.z - a.z) / l;
      E.push(mkEdge({ ring: ri, index: i }, { dx, dz, nx: -dz, nz: dx, ax: a.x, az: a.z }));
    }
    const V = ring.map((p, i) => mkVert(p.x, p.z, E[(i + n - 1) % n], E[i]));
    for (let i = 0; i < n; i++) {
      V[i].prev = V[(i + n - 1) % n];
      V[i].next = V[(i + 1) % n];
    }
    for (const v of V) {
      v.x -= v.vx * overhang;
      v.z -= v.vz * overhang;
      v.ox = v.x;
      v.oz = v.z;
    }
  }
  for (const e of edges) {
    e.lc = [P(e.L)];
    e.rc = [P(e.R)];
  }
  const emit = (e) => {
    if (!e.alive) return;
    e.alive = false;
    const poly = [...e.lc, P(e.L), P(e.R), ...e.rc.slice().reverse()], out = [];
    for (const p of poly) if (!out.length || hyp(p.x - out[out.length - 1].x, p.z - out[out.length - 1].z) > 1e-10) out.push(p);
    while (out.length > 1 && hyp(out[0].x - out[out.length - 1].x, out[0].z - out[out.length - 1].z) <= 1e-10) out.pop();
    if (out.length >= 3 && Math.abs(ringArea(out)) > 1e-14) pieces.push({ edge: e.orig, poly: out, band, n: [e.nx, e.nz], c: e.nx * e.ax + e.nz * e.az });
  };
  const restart = (e) => {
    e.alive = true;
    e.lc = [P(e.L)];
    e.rc = [P(e.R)];
  };
  const killVert = (v) => {
    if (!v.alive) return;
    v.alive = false;
    if (v.reflex && hyp(v.x - v.ox, v.z - v.oz) > 1e-9) valleys.push({ a: { x: v.ox, z: v.oz, t: v.ot }, b: P(v), left: v.inE.orig, right: v.outE.orig, nl: [v.inE.nx, v.inE.nz, v.inE.nx * v.inE.ax + v.inE.nz * v.inE.az], nr: [v.outE.nx, v.outE.nz, v.outE.nx * v.outE.ax + v.outE.nz * v.outE.az] });
  };
  const ringOf = (v) => {
    const r = [v];
    for (let u = v.next; u !== v && r.length < 1e6; u = u.next) r.push(u);
    return r;
  };
  const settle = (w) => {
    if (!w.alive || !w.degenerate) return;
    const p = w.prev, q = w.next, dp = hyp(p.x - w.x, p.z - w.z), dq = hyp(q.x - w.x, q.z - w.z), g = dp <= dq ? p : q;
    const chain = g === p ? w.outE.lc : w.inE.rc, np = { x: g.x, z: g.z, t: T2 };
    if (chain.length === 1 && Math.abs(chain[0].t - T2) < 1e-12) chain[0] = np;
    else chain.push(np);
    w.x = g.x;
    w.z = g.z;
  };
  const finishSmall = (v) => {
    const r = ringOf(v);
    if (r.length > 2) return false;
    for (const u of r) emit(u.outE);
    for (const u of r) killVert(u);
    return true;
  };
  const advance = (s) => {
    if (s <= 0) return;
    for (const v of verts) if (v.alive) {
      v.x += v.vx * s;
      v.z += v.vz * s;
    }
    T2 += s;
  };
  const stops = [...forced.filter((f) => f > T2 + 1e-12 && f < cap - 1e-12)].sort((a, b) => a - b);
  if (Number.isFinite(cap)) stops.push(cap);
  for (let iter = 0; ; iter++) {
    if (iter > maxEvents) throw new Error("straight skeleton: event budget exceeded");
    const live = verts.filter((v) => v.alive);
    if (!live.length) break;
    let best = Infinity, kind = null, A = null, B = null;
    for (const v of live) {
      const e = v.outE, u = e.R, sep = (u.x - v.x) * e.dx + (u.z - v.z) * e.dz, rate = (u.vx - v.vx) * e.dx + (u.vz - v.vz) * e.dz;
      const s = sep < eps ? 0 : rate < -1e-12 ? -sep / rate : Infinity;
      if (s < best) {
        best = s;
        kind = "edge";
        A = e;
      }
    }
    for (const r of live) {
      if (!r.reflex) continue;
      for (const v of live) {
        const e = v.outE;
        if (e === r.inE || e === r.outE) continue;
        const num = (r.x - v.x) * e.nx + (r.z - v.z) * e.nz, den = 1 - (r.vx * e.nx + r.vz * e.nz);
        if (num < -eps || den <= 1e-12) continue;
        const s = Math.max(0, num) / den;
        if (s >= best) continue;
        const px = r.x + r.vx * s, pz = r.z + r.vz * s, a = e.L, b = e.R, ax = a.x + a.vx * s, az = a.z + a.vz * s, bx = b.x + b.vx * s, bz = b.z + b.vz * s;
        const ta = (px - ax) * e.dx + (pz - az) * e.dz, tb = (bx - px) * e.dx + (bz - pz) * e.dz;
        if (ta < -eps || tb < -eps) continue;
        if (s < eps && (hyp(px - ax, pz - az) < eps * 10 || hyp(px - bx, pz - bz) < eps * 10)) continue;
        best = s;
        kind = "split";
        A = r;
        B = e;
      }
    }
    const stop = stops.length ? stops[0] : Infinity;
    if (stop <= T2 + best + 1e-12) {
      advance(stop - T2);
      T2 = stop;
      stops.shift();
      const alive = edges.filter((e) => e.alive);
      for (const e of alive) emit(e);
      if (stop === cap && !stops.length && Number.isFinite(cap)) {
        const seen = /* @__PURE__ */ new Set();
        const loops = [];
        for (const v of verts) if (v.alive && !seen.has(v)) {
          const r = ringOf(v);
          r.forEach((u) => seen.add(u));
          if (r.length >= 3 && Math.abs(ringArea(r)) > 1e-14) loops.push(r.map(P));
        }
        for (const poly of bridgeHoles(loops)) flats.push({ poly });
        for (const v of verts) killVert(v);
        break;
      }
      band++;
      for (const e of alive) restart(e);
      continue;
    }
    if (!Number.isFinite(best)) {
      for (const e of edges) emit(e);
      for (const v of verts) killVert(v);
      break;
    }
    advance(best);
    if (log) log.push(kind === "edge" ? `E t=${T2.toFixed(4)} edge${A.id}(${A.orig.ring}:${A.orig.index}) ${A.L.id}-${A.R.id} at ${A.L.x.toFixed(3)},${A.L.z.toFixed(3)}` : `S t=${T2.toFixed(4)} v${A.id}@${A.x.toFixed(3)},${A.z.toFixed(3)} -> edge${B.id}(${B.orig.ring}:${B.orig.index}) ${B.L.id}-${B.R.id}`);
    if (kind === "edge") {
      edgeEvents++;
      const e = A, u = e.L, v = e.R, x = (u.x + v.x) / 2, z = (u.z + v.z) / 2;
      u.x = v.x = x;
      u.z = v.z = z;
      emit(e);
      const p = u.prev, q = v.next, inE = u.inE, outE = v.outE;
      killVert(u);
      killVert(v);
      if (p === v) {
        emit(inE);
        continue;
      }
      inE.rc.push({ x, z, t: T2 });
      outE.lc.push({ x, z, t: T2 });
      const w = mkVert(x, z, inE, outE);
      w.ox = x;
      w.oz = z;
      p.next = w;
      w.prev = p;
      w.next = q;
      q.prev = w;
      if (!finishSmall(w)) settle(w);
    } else {
      splitEvents++;
      const r = A, e = B, a = e.L, b = e.R, x = r.x, z = r.z, p = r.prev, q = r.next, inE = r.inE, outE = r.outE;
      emit(e);
      const e1 = mkEdge(e.orig, e), e2 = mkEdge(e.orig, e);
      killVert(r);
      inE.rc.push({ x, z, t: T2 });
      outE.lc.push({ x, z, t: T2 });
      const x1 = mkVert(x, z, inE, e1), x2 = mkVert(x, z, e2, outE);
      e1.R = b;
      b.inE = e1;
      e2.L = a;
      a.outE = e2;
      velocity(a);
      velocity(b);
      e1.lc = [{ x, z, t: T2 }];
      e1.rc = [P(b)];
      e2.lc = [P(a)];
      e2.rc = [{ x, z, t: T2 }];
      p.next = x1;
      x1.prev = p;
      x1.next = b;
      b.prev = x1;
      a.next = x2;
      x2.prev = a;
      x2.next = q;
      q.prev = x2;
      if (!finishSmall(x1)) settle(x1);
      if (x2.alive && !finishSmall(x2)) settle(x2);
    }
  }
  return { pieces, flats, valleys, edgeEvents, splitEvents, bands: band + 1, tEnd: T2 };
}
function bridgeHoles(loops) {
  const outers = loops.filter((l) => ringArea(l) > 0).map((l) => l.slice()), holes = loops.filter((l) => ringArea(l) < 0);
  const inside2 = (p, ring) => {
    let c = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i], b = ring[j];
      if (a.z > p.z !== b.z > p.z && p.x < (b.x - a.x) * (p.z - a.z) / (b.z - a.z) + a.x) c = !c;
    }
    return c;
  };
  const cross3 = (a, b, c, d) => {
    const o = (p, q, r) => (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
    return o(a, b, c) * o(a, b, d) < -1e-18 && o(c, d, a) * o(c, d, b) < -1e-18;
  };
  holes.sort((a, b) => Math.max(...b.map((p) => p.x)) - Math.max(...a.map((p) => p.x)));
  for (const h of holes) {
    const host = outers.find((o) => inside2(h[0], o));
    if (!host) continue;
    const hi = h.reduce((bi, p, i) => p.x > h[bi].x ? i : bi, 0), hp = h[hi];
    const segs = [...outers, ...holes].flatMap((l) => l.map((p, i) => [p, l[(i + 1) % l.length]]));
    let best = -1, bd = Infinity;
    for (const [i, p] of host.entries()) {
      const d = hyp(p.x - hp.x, p.z - hp.z);
      if (d >= bd) continue;
      if (segs.some(([a, b]) => a !== p && b !== p && a !== hp && b !== hp && cross3(hp, p, a, b))) continue;
      best = i;
      bd = d;
    }
    if (best < 0) continue;
    const loop = [...h.slice(hi), ...h.slice(0, hi), hp];
    host.splice(best + 1, 0, ...loop, host[best]);
  }
  return outers;
}
function skeletonTriangles(sk, { y = (t) => t } = {}) {
  const tris = [], meta = [];
  for (const [k, pc] of sk.pieces.entries()) for (const [i, j, l] of earClip(pc.poly)) {
    const q = [pc.poly[i], pc.poly[j], pc.poly[l]];
    tris.push(q.map((p) => [p.x, y(p.t, pc), p.z]));
    meta.push({ piece: k, edge: pc.edge, band: pc.band, flat: false });
  }
  for (const f of sk.flats) for (const [i, j, l] of earClip(f.poly)) {
    tris.push([f.poly[i], f.poly[j], f.poly[l]].map((p) => [p.x, y(p.t, null), p.z]));
    meta.push({ piece: -1, edge: null, band: -1, flat: true });
  }
  return { tris, meta };
}
function auditSkeleton(rings, sk, { overhang = 0 } = {}) {
  let pieceArea = 0, planarErr = 0, valleyErr = 0;
  for (const pc of sk.pieces) {
    pieceArea += Math.abs(ringArea(pc.poly));
    for (const p of pc.poly) planarErr = Math.max(planarErr, Math.abs(pc.n[0] * p.x + pc.n[1] * p.z - pc.c - p.t));
  }
  for (const f of sk.flats) pieceArea += Math.abs(ringArea(f.poly));
  for (const v of sk.valleys) for (const s of [0.25, 0.5, 0.75]) {
    const x = v.a.x + (v.b.x - v.a.x) * s, z = v.a.z + (v.b.z - v.a.z) * s, t = v.a.t + (v.b.t - v.a.t) * s;
    valleyErr = Math.max(valleyErr, Math.abs(v.nl[0] * x + v.nl[1] * z - v.nl[2] - t), Math.abs(v.nr[0] * x + v.nr[1] * z - v.nr[2] - t));
  }
  return { pieceArea, planarErr, valleyErr, valleys: sk.valleys.length, edgeEvents: sk.edgeEvents, splitEvents: sk.splitEvents };
}
function offsetRing(ring, d) {
  const n = ring.length, N = ring.map((a, i) => {
    const b = ring[(i + 1) % n], l = hyp(b.x - a.x, b.z - a.z) || 1;
    return [-(b.z - a.z) / l, (b.x - a.x) / l];
  });
  return ring.map((p, i) => {
    const A = N[(i + n - 1) % n], B = N[i], det = A[0] * B[1] - A[1] * B[0];
    let vx, vz;
    if (Math.abs(det) < 1e-10) {
      vx = (A[0] + B[0]) / 2;
      vz = (A[1] + B[1]) / 2;
      const l = hyp(vx, vz) || 1;
      vx /= l;
      vz /= l;
    } else {
      vx = (B[1] - A[1]) / det;
      vz = (A[0] - B[0]) / det;
    }
    return { x: p.x - vx * d, z: p.z - vz * d };
  });
}

// ../townscaper-web/REACodeRefactoring/src/core/hip-roof.js
function hipRoof(width, depth, rise) {
  if (![width, depth, rise].every(Number.isFinite) || width <= 0 || depth <= 0 || rise <= 0) throw new RangeError("positive finite roof dimensions required");
  const alongU = width >= depth, long = Math.max(width, depth), short = Math.min(width, depth), inset2 = short / (2 * long);
  const a = alongU ? [inset2, 0.5, rise] : [0.5, inset2, rise], b = alongU ? [1 - inset2, 0.5, rise] : [0.5, 1 - inset2, rise];
  const corners = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]];
  const faces = alongU ? [[corners[0], corners[1], b, a], [corners[1], corners[2], b], [corners[2], corners[3], a, b], [corners[3], corners[0], a]] : [[corners[0], corners[1], a], [corners[1], corners[2], b, a], [corners[2], corners[3], b], [corners[3], corners[0], a, b]];
  return { faces: faces.map((face) => face.filter((p, i) => i === 0 || p.some((x, k) => x !== face[i - 1][k]))), ridge: [a, b], ridgeLength: long - short, eaveHeight: 0 };
}
function regionRings(regionCells, has) {
  const out = /* @__PURE__ */ new Map(), area = (c) => {
    let a = 0;
    for (let i = 0; i < c.n; i++) {
      const p = c.pts[i], q = c.pts[(i + 1) % c.n];
      a += p.x * q.z - q.x * p.z;
    }
    return a;
  };
  const halfs = [];
  for (const c of regionCells) {
    const ccw = area(c) > 0;
    for (let i = 0; i < c.n; i++) {
      const nb = c.edgeNeighbors[i];
      if (nb >= 0 && has(nb)) continue;
      const a = c.pts[i], b = c.pts[(i + 1) % c.n], h = ccw ? { a, b, cell: c.id, edge: i } : { a: b, b: a, cell: c.id, edge: i };
      halfs.push(h);
      (out.get(h.a.id) ?? out.set(h.a.id, []).get(h.a.id)).push(h);
    }
  }
  const used = /* @__PURE__ */ new Set(), rings = [], meta = [];
  for (const h0 of halfs) {
    if (used.has(h0)) continue;
    const ring = [], src = [];
    for (let h = h0; h && !used.has(h); ) {
      used.add(h);
      ring.push({ x: h.a.x, z: h.a.z });
      src.push({ cell: h.cell, edge: h.edge });
      const dx = h.b.x - h.a.x, dz = h.b.z - h.a.z, cand = (out.get(h.b.id) ?? []).filter((o) => !used.has(o) || o === h0);
      let best = null, bestA = -Infinity;
      for (const o of cand) {
        const ex = o.b.x - o.a.x, ez = o.b.z - o.a.z, ang = Math.atan2(dx * ez - dz * ex, dx * ex + dz * ez);
        if (ang > bestA) {
          bestA = ang;
          best = o;
        }
      }
      if (!best || best === h0) break;
      h = best;
    }
    if (ring.length >= 3) {
      rings.push(ring);
      meta.push(src);
    }
  }
  return { rings, sources: meta };
}
function skeletonRoof(rings, { base = 0, slope = 1, overhang = 0, cap = Infinity, course = 0, lift = 0 } = {}) {
  const forced = [];
  if (course > 0) for (let t = -overhang + course; t < (Number.isFinite(cap) ? cap : 50); t += course) forced.push(t);
  const sk = straightSkeleton(rings, { overhang, cap, forced });
  const tLo = (band) => -overhang + band * course;
  const y = (t, pc) => base + Math.min(t, cap) * slope + (course > 0 && pc ? lift * (1 - Math.min(1, Math.max(0, (t - tLo(pc.band)) / course))) : 0);
  const { tris, meta } = skeletonTriangles(sk, { y });
  const audit = auditSkeleton(rings, sk, { overhang });
  audit.footprintArea = rings.reduce((s, r) => s + ringArea(r), 0);
  audit.offsetArea = rings.reduce((s, r) => s + ringArea(offsetRing(r, overhang)), 0);
  audit.areaErr = Math.abs(audit.pieceArea - audit.offsetArea) / audit.offsetArea;
  return { sk, tris, meta, audit, eaveY: base - overhang * slope + (course > 0 ? lift : 0), y };
}

// ../townscaper-web/REACodeRefactoring/src/build/splice-polygon-c09.js
var EPS = 1e-9;
var cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
var ringArea2 = (P) => {
  let s = 0;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s / 2;
};
var triArea = (a, b, c) => cross(a, b, c) / 2;
function segTouch(p1, p2, q1, q2) {
  const o = (a2, b2, c2) => {
    const v = cross(a2, b2, c2);
    return Math.abs(v) < EPS ? 0 : v > 0 ? 1 : -1;
  };
  const on = (a2, b2, c2) => Math.min(a2[0], b2[0]) - EPS <= c2[0] && c2[0] <= Math.max(a2[0], b2[0]) + EPS && Math.min(a2[1], b2[1]) - EPS <= c2[1] && c2[1] <= Math.max(a2[1], b2[1]) + EPS;
  const a = o(p1, p2, q1), b = o(p1, p2, q2), c = o(q1, q2, p1), d = o(q1, q2, p2);
  if (a !== b && c !== d) return true;
  return a === 0 && on(p1, p2, q1) || b === 0 && on(p1, p2, q2) || c === 0 && on(q1, q2, p1) || d === 0 && on(q1, q2, p2);
}
function pointInPoly(p, P) {
  let inside2 = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const a = P[i], b = P[j];
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) inside2 = !inside2;
  }
  return inside2;
}
var inTriClosed = (p, a, b, c) => cross(a, b, p) >= -EPS && cross(b, c, p) >= -EPS && cross(c, a, p) >= -EPS;
function triOverlapsPoly(T2, P) {
  for (const p of P) if (inTriClosed(p, ...T2)) return true;
  for (const q of T2) if (pointInPoly(q, P)) return true;
  for (let i = 0; i < 3; i++) for (let j = 0; j < P.length; j++) if (segTouch(T2[i], T2[(i + 1) % 3], P[j], P[(j + 1) % P.length])) return true;
  const c = [(T2[0][0] + T2[1][0] + T2[2][0]) / 3, (T2[0][1] + T2[1][1] + T2[2][1]) / 3];
  return pointInPoly(c, P);
}
function boundaryOf(tris, set) {
  const dir = /* @__PURE__ */ new Set();
  for (const t of set) {
    const [a, b, c] = tris[t];
    dir.add(a + ">" + b);
    dir.add(b + ">" + c);
    dir.add(c + ">" + a);
  }
  const edges = [];
  for (const t of set) {
    const [a, b, c] = tris[t];
    for (const [u, v] of [[a, b], [b, c], [c, a]]) if (!dir.has(v + ">" + u)) edges.push([u, v]);
  }
  return edges;
}
function singleLoop(edges) {
  const next = /* @__PURE__ */ new Map();
  for (const [u, v] of edges) {
    if (next.has(u)) return null;
    next.set(u, v);
  }
  if (!edges.length) return null;
  const loop = [edges[0][0]];
  let cur = next.get(edges[0][0]);
  while (cur !== edges[0][0]) {
    if (cur === void 0 || loop.length > edges.length) return null;
    loop.push(cur);
    cur = next.get(cur);
  }
  return loop.length === edges.length ? loop : null;
}
function earClipKeep(verts, idx) {
  const out = [], L = idx.slice();
  let guard = 0;
  while (L.length > 3 && guard++ < 2e4) {
    let cut = false;
    for (let k = 0; k < L.length; k++) {
      const i0 = L[(k + L.length - 1) % L.length], i1 = L[k], i2 = L[(k + 1) % L.length];
      const a = verts[i0], b = verts[i1], c = verts[i2];
      if (cross(a, b, c) <= EPS) continue;
      let ok = true;
      for (const j of L) {
        if (j === i0 || j === i1 || j === i2) continue;
        const p = verts[j];
        if (inTriClosed(p, a, b, c) && !(Math.hypot(p[0] - a[0], p[1] - a[1]) < EPS || Math.hypot(p[0] - b[0], p[1] - b[1]) < EPS || Math.hypot(p[0] - c[0], p[1] - c[1]) < EPS)) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      out.push([i0, i1, i2]);
      L.splice(k, 1);
      cut = true;
      break;
    }
    if (!cut) throw new Error("earClipKeep stuck (" + L.length + " left)");
  }
  if (L.length === 3) {
    if (cross(verts[L[0]], verts[L[1]], verts[L[2]]) <= EPS) throw new Error("degenerate last ear");
    out.push(L.slice());
  }
  return out;
}
function bridge(verts, outer, hole) {
  let m = 0;
  for (let i = 1; i < hole.length; i++) if (verts[hole[i]][0] > verts[hole[m]][0]) m = i;
  const M = verts[hole[m]];
  const cand = outer.map((v, i) => ({ v, i, d: Math.hypot(verts[v][0] - M[0], verts[v][1] - M[1]) })).sort((a, b) => a.d - b.d);
  const segs = [...outer.map((v, i) => [v, outer[(i + 1) % outer.length]]), ...hole.map((v, i) => [v, hole[(i + 1) % hole.length]])];
  for (const { v, i } of cand) {
    const V = verts[v];
    let ok = true;
    for (const [a, b] of segs) {
      if (a === v || b === v || a === hole[m] || b === hole[m]) continue;
      if (segTouch(M, V, verts[a], verts[b])) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    const mid = [(M[0] + V[0]) / 2, (M[1] + V[1]) / 2];
    if (!pointInPoly(mid, outer.map((k) => verts[k])) || pointInPoly(mid, hole.map((k) => verts[k]))) continue;
    const hr = [...hole.slice(m), ...hole.slice(0, m)];
    return [...outer.slice(0, i + 1), ...hr, hole[m], ...outer.slice(i)];
  }
  throw new Error("no visible bridge");
}
function lawson(verts, tris, fixed) {
  const key = (a, b) => a < b ? a + "," + b : b + "," + a;
  let flips = 0;
  for (let pass = 0; pass < 4e3; pass++) {
    const owner = /* @__PURE__ */ new Map();
    tris.forEach((t, ti) => {
      for (let e = 0; e < 3; e++) {
        const k = key(t[e], t[(e + 1) % 3]);
        if (!owner.has(k)) owner.set(k, []);
        owner.get(k).push([ti, e]);
      }
    });
    let any = false;
    for (const [k, own] of owner) {
      if (own.length !== 2 || fixed.has(k)) continue;
      const [[t0, e0], [t1, e1]] = own, A = tris[t0], B = tris[t1];
      const a = A[e0], b = A[(e0 + 1) % 3], c = A[(e0 + 2) % 3], d = B[(e1 + 2) % 3];
      const pa = verts[a], pb = verts[b], pc = verts[c], pd = verts[d];
      const ax = pa[0] - pd[0], ay = pa[1] - pd[1], bx = pb[0] - pd[0], by = pb[1] - pd[1], cx = pc[0] - pd[0], cy = pc[1] - pd[1];
      const det = (ax * ax + ay * ay) * (bx * cy - cx * by) - (bx * bx + by * by) * (ax * cy - cx * ay) + (cx * cx + cy * cy) * (ax * by - bx * ay);
      if (det <= 1e-12) continue;
      if (cross(pc, pa, pd) <= EPS || cross(pd, pb, pc) <= EPS) continue;
      tris[t0] = [c, a, d];
      tris[t1] = [d, b, c];
      flips++;
      any = true;
      break;
    }
    if (!any) break;
  }
  return flips;
}
function spliceFootprint(mesh2, polyIn, { maxGrow = 6 } = {}) {
  const verts = mesh2.verts.map((v) => v.slice()), tris = mesh2.tris.map((t) => cross(verts[t[0]], verts[t[1]], verts[t[2]]) < 0 ? [t[0], t[2], t[1]] : t.slice());
  if (!Array.isArray(polyIn) || polyIn.length < 3) throw new RangeError("footprint polygon needs \u22653 points");
  const poly = ringArea2(polyIn) < 0 ? polyIn.slice().reverse() : polyIn.slice();
  for (let i = 0; i < poly.length; i++) for (let j = i + 2; j < poly.length; j++) {
    if (i === 0 && j === poly.length - 1) continue;
    if (segTouch(poly[i], poly[(i + 1) % poly.length], poly[j], poly[(j + 1) % poly.length])) throw new RangeError("footprint polygon self-intersects");
  }
  const T2 = (t) => tris[t].map((k) => verts[k]);
  let set = /* @__PURE__ */ new Set();
  tris.forEach((_, t) => {
    if (triOverlapsPoly(T2(t), poly)) set.add(t);
  });
  if (!set.size) throw new RangeError("footprint off mesh");
  const byVert = /* @__PURE__ */ new Map();
  tris.forEach((t, ti) => {
    for (const k of t) {
      if (!byVert.has(k)) byVert.set(k, []);
      byVert.get(k).push(ti);
    }
  });
  let loop = null, grown = 0, why = "";
  const ok = () => {
    const edges = boundaryOf(tris, set);
    const outDeg = /* @__PURE__ */ new Map();
    for (const [u] of edges) outDeg.set(u, (outDeg.get(u) || 0) + 1);
    let pinch = 0;
    for (const [, n] of outDeg) if (n > 1) pinch++;
    loop = singleLoop(edges);
    if (!loop) {
      why = `boundary ${edges.length} edges / ${[...outDeg.values()].filter((n) => n === 1).length} distinct starts / pinch ${pinch}`;
      return false;
    }
    const R = loop.map((k) => verts[k]);
    for (let i = 0; i < loop.length; i++) for (let j = 0; j < poly.length; j++) if (segTouch(R[i], R[(i + 1) % R.length], poly[j], poly[(j + 1) % poly.length])) {
      why = `loop ${loop.length} touches poly at edge ${i}/${j}`;
      return false;
    }
    if (!poly.every((p) => pointInPoly(p, R))) {
      why = `poly point outside loop ${loop.length}`;
      return false;
    }
    return true;
  };
  while (!ok()) {
    if (grown++ >= maxGrow) throw new RangeError(`footprint not enclosed by mesh (off plateau / mesh hole) \xB7 tris ${set.size} \xB7 ${why}`);
    const add = new Set(set);
    for (const t of set) for (const k of tris[t]) for (const u of byVert.get(k)) add.add(u);
    set = add;
  }
  const outer = loop, base = verts.length;
  for (const p of poly) verts.push(p.slice());
  const hole = poly.map((_, i) => base + i).reverse();
  const merged = bridge(verts, outer, hole);
  const fresh = earClipKeep(verts, merged);
  const key = (a, b) => a < b ? a + "," + b : b + "," + a, fixed = /* @__PURE__ */ new Set();
  for (let i = 0; i < outer.length; i++) fixed.add(key(outer[i], outer[(i + 1) % outer.length]));
  for (let i = 0; i < hole.length; i++) fixed.add(key(hole[i], hole[(i + 1) % hole.length]));
  const flips = lawson(verts, fresh, fixed);
  const kept = tris.filter((_, t) => !set.has(t));
  const areaR = [...set].reduce((s, t) => s + triArea(...T2(t)), 0), areaNew = fresh.reduce((s, t) => s + triArea(verts[t[0]], verts[t[1]], verts[t[2]]), 0);
  let minAngle = Infinity;
  for (const t of fresh) for (let e = 0; e < 3; e++) {
    const a = verts[t[e]], b = verts[t[(e + 1) % 3]], c = verts[t[(e + 2) % 3]];
    const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - a[0], c[1] - a[1]];
    minAngle = Math.min(minAngle, Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v))))));
  }
  return { source: mesh2, verts, tris: [...kept, ...fresh], kept, fresh, removed: [...set], outer, hole, poly, flips, grown, areaR, areaNew, areaPoly: ringArea2(poly), minAngleDeg: minAngle * 180 / Math.PI };
}
function prepareFootprintSplices(world, { L, at }) {
  const list = world.spliceFootprintsC09;
  if (!Array.isArray(list) || !list.length || world.softTops) return null;
  const skip = /* @__PURE__ */ new Set(), items = [], errors = [];
  for (const fp of list) {
    try {
      const P = fp.poly, cx = P.reduce((s, p) => s + p[0], 0) / P.length, cz = P.reduce((s, p) => s + p[1], 0) / P.length;
      let home = null, g = 0;
      for (const c of world.cells) {
        const gg = world.ground(c);
        if (!gg) continue;
        if (pointInPoly([cx, cz], c.pts.map((p) => at(p, gg)))) {
          home = c;
          g = gg;
          break;
        }
      }
      if (!home) throw new RangeError("footprint centre not on land");
      const R = Math.max(...P.map((p) => Math.hypot(p[0] - cx, p[1] - cz))) + 3;
      const verts = [], tris = [], vid = /* @__PURE__ */ new Map(), owner = [];
      for (const c of world.cells) {
        if (world.ground(c) !== g || world.isSolid(c, g + 1) || world.river?.[c.id] || world.splicedHouses?.has(c.id)) continue;
        if (Math.hypot(c.cx - cx, c.cz - cz) > R) continue;
        const ring = c.pts.map((p) => {
          if (!vid.has(p.id)) {
            vid.set(p.id, verts.length);
            verts.push(at(p, g));
          }
          return vid.get(p.id);
        });
        const ci = verts.length;
        verts.push([c.pts.reduce((s, p, i) => s + verts[ring[i]][0], 0) / c.n, c.pts.reduce((s, p, i) => s + verts[ring[i]][1], 0) / c.n]);
        for (let i = 0; i < c.n; i++) {
          tris.push([ci, ring[i], ring[(i + 1) % c.n]]);
          owner.push(c.id * 64 + i);
        }
      }
      const res = spliceFootprint({ verts, tris }, P);
      for (const t of res.removed) skip.add(owner[t]);
      items.push({ home: home.id, y: g * L, g, res, stories: fp.stories ?? 1, roof: fp.roof ?? 0.55 });
    } catch (e) {
      errors.push(String(e.message || e));
    }
  }
  return { skip, items, errors, cells: new Set([...skip].map((k) => Math.floor(k / 64))) };
}
function emitFootprintSplices(w, spl, { cells, colorOf, wallColor, roofColor, chimneyColor = wallColor, capColor = wallColor, L, UP: UP2 }) {
  const out = [];
  for (const it of spl.items) {
    w.at?.(cells[it.home]);
    const { res, y } = it, V = res.verts, col = colorOf(it.home);
    for (const t of res.fresh) w.tri(...t.map((k) => [V[k][0], y, V[k][1]]), UP2, col, 1);
    const P = res.poly, y0 = y - 0.08, y1 = y + it.stories * L * 0.8;
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], nx = b[1] - a[1], nz = -(b[0] - a[0]), l = Math.hypot(nx, nz) || 1;
      w.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [nx / l, 0, nz / l], wallColor, 0.97);
    }
    let roofTris = 0, ridge = null;
    try {
      const r = skeletonRoof([P.map((p) => ({ x: p[0], z: p[1] }))], { base: y1, slope: it.roof, overhang: 0.06 });
      for (const q of r.tris) {
        w.tri(q[0], q[1], q[2], UP2, roofColor, 1);
        roofTris++;
        for (const p of q) if (!ridge || p[1] > ridge[1]) ridge = p;
      }
    } catch {
    }
    let chimney = 0;
    if (ridge && it.chimney !== false) {
      const [hx, hy, hz] = ridge, s = 0.085, yb = hy - 0.1, yt = hy + 0.17;
      const x0 = hx - s, x1 = hx + s, z0 = hz - s, z1 = hz + s;
      w.quad([x0, yb, z0], [x1, yb, z0], [x1, yt, z0], [x0, yt, z0], [0, 0, -1], chimneyColor, 0.99);
      chimney++;
      w.quad([x1, yb, z1], [x0, yb, z1], [x0, yt, z1], [x1, yt, z1], [0, 0, 1], chimneyColor, 0.99);
      chimney++;
      w.quad([x0, yb, z1], [x0, yb, z0], [x0, yt, z0], [x0, yt, z1], [-1, 0, 0], chimneyColor, 0.99);
      chimney++;
      w.quad([x1, yb, z0], [x1, yb, z1], [x1, yt, z1], [x1, yt, z0], [1, 0, 0], chimneyColor, 0.99);
      chimney++;
      w.quad([x0, yt, z0], [x1, yt, z0], [x1, yt, z1], [x0, yt, z1], [0, 1, 0], capColor, 1);
      chimney++;
    }
    out.push({ home: it.home, fresh: res.fresh.length, removed: res.removed.length, roofTris, chimney, ridgeY: ridge ? +ridge[1].toFixed(4) : null, chimneyTop: ridge ? +(ridge[1] + 0.17).toFixed(4) : null });
  }
  return out;
}

// ../townscaper-web/REACodeRefactoring/src/core/corner-footprint.js
function cornerCutPlan(grid) {
  const nb = /* @__PURE__ */ new Map();
  for (const c of grid.cells) for (let i = 0; i < c.n; i++) {
    const a = c.pts[i].id, b = c.pts[(i + 1) % c.n].id;
    if (!nb.has(a)) nb.set(a, /* @__PURE__ */ new Set());
    if (!nb.has(b)) nb.set(b, /* @__PURE__ */ new Set());
    nb.get(a).add(b);
    nb.get(b).add(a);
  }
  const color = /* @__PURE__ */ new Map();
  let bipartite = true;
  for (const start of [...nb.keys()].sort((a, b) => a - b)) {
    if (color.has(start)) continue;
    color.set(start, 0);
    const q = [start];
    for (let k = 0; k < q.length; k++) {
      const v = q[k];
      for (const u of nb.get(v)) {
        if (!color.has(u)) {
          color.set(u, 1 - color.get(v));
          q.push(u);
        } else if (color.get(u) === color.get(v)) bipartite = false;
      }
    }
  }
  return { bipartite, cut: new Set([...color].filter(([, c]) => c === 1).map(([v]) => v)) };
}

// ../townscaper-web/REACodeRefactoring/src/terrain/terrainmesh.js
var quadStat = (A, B, C, D) => {
  const one = (P, Q, R) => {
    const ux = Q[0] - P[0], uy = Q[1] - P[1], uz = Q[2] - P[2];
    const vx = R[0] - P[0], vy = R[1] - P[1], vz = R[2] - P[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    return { a: l / 2, ny: l ? ny / l : 0 };
  };
  const t1 = one(A, B, C), t2 = one(A, C, D), a = t1.a + t2.a;
  return { a, ny: a > 1e-12 ? (t1.ny * t1.a + t2.ny * t2.a) / a : 0 };
};
function buildTerrain(w, world, { L, shape = null }) {
  const cells = world.cells;
  const grid = world.grid;
  const K = Object.fromEntries(Object.entries(TERRAIN).map(([k, v]) => [k, w.c(v)]));
  const nbr = (c, i) => world.neighbor(c, i);
  const solid = (c, lv) => c !== null && world.isSolid(c, lv);
  let count = 0;
  const splices = [];
  const drapeStats = { shrub: 0, grass: 0, shrubMaxDepth: 0, grassMaxDepth: 0, fullFace: 0 };
  const at = shape ? (p, sl) => shape.at(p, sl) : (p) => [p.x, p.z];
  const P = (p, sl, y) => {
    const [x, z] = at(p, sl);
    return [x, y, z];
  };
  const wallAt = (p, lv, y) => {
    if (shape?.continuous) return P(p, Math.max(lv - 1, Math.min(lv, y / L)), y);
    const [x0, z0] = at(p, lv - 1), [x1, z1] = at(p, lv);
    const t = Math.min(1, Math.max(0, y / L - (lv - 1)));
    return [x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t];
  };
  const soft = world.softTops ? softCorners(world, { L }) : null;
  const altered = (c, a, b, o) => !!soft && (soft.has(c.id, a.id) || soft.has(c.id, b.id) || !!o && (soft.has(o.id, a.id) || soft.has(o.id, b.id)));
  const WP = (p, y) => shape?.continuous ? P(p, Math.max(0, y / L), y) : P(p, Math.max(0, Math.round(y / L)), y);
  const rec = world.terrainCollide ? { walls: [], tops: [], L } : null;
  const wob = (x, z) => (fbm(x * 0.32 + 5, z * 0.32 + 11, { octaves: 3, freq: 1.4, seed: 23 }) - 0.5) * 0.36 * L;
  const capOf = new Array(cells.length).fill(null);
  for (const c of cells) {
    const g = world.ground(c);
    if (!g || world.isSolid(c, g + 1)) continue;
    let flat = true, drop = 0;
    for (let i = 0; i < c.n; i++) {
      const o = nbr(c, i);
      const og = o ? world.top(o) : 0;
      if (og !== g) flat = false;
      drop = Math.max(drop, g - og);
    }
    let cap, kind;
    if (world.river[c.id]) {
      cap = K.river;
      kind = "river";
    } else if (g <= 1) {
      cap = hash01(c.id) < 0.5 ? K.sand : K.sandBright;
      kind = "sand";
    } else if (flat) {
      const patch = fbm(c.cx * 0.5 + 40, c.cz * 0.5 + 12, { octaves: 2, freq: 1.6, seed: 77 });
      cap = patch > 0.58 ? K.moss : patch > 0.42 ? K.grass : K.grassDeep;
      kind = "grass";
    } else if (drop >= 2) {
      cap = K.sand;
      kind = "dry";
    } else {
      cap = K.mossDeep;
      kind = "grass";
    }
    capOf[c.id] = { g, kind, color: cap.clone().multiplyScalar(0.97 + 0.06 * hash01(c.id * 3)) };
  }
  const cornerColor = (c, p) => {
    const me = capOf[c.id];
    if (me.kind === "river") return me.color;
    const acc = me.color.clone();
    let n = 1;
    for (const id of grid.vertexCells.get(p.id) || []) {
      if (id === c.id) continue;
      const o = capOf[id];
      if (!o || o.kind === "river") continue;
      if (o.g !== me.g && !(world.relaxedLand && soft?.has(c.id, p.id) && soft.y(c.id, p.id) === soft.y(id, p.id))) continue;
      acc.add(o.color);
      n++;
    }
    return acc.multiplyScalar(1 / n);
  };
  const fpSpl = prepareFootprintSplices(world, { L, at });
  const cfp = (() => {
    const o = world.cornerFootprint;
    if (!o) return null;
    const opt = o === true ? {} : o, cut = opt.cut ?? 0.25, mode = opt.mode ?? "plan";
    if (!(cut > 0 && cut <= 0.5)) throw new RangeError("cornerFootprint.cut must be in (0,.5]");
    if (!["plan", "alt", "all"].includes(mode)) throw new RangeError("cornerFootprint.mode must be plan, alt or all");
    const plan = mode === "plan" ? cornerCutPlan(grid) : null;
    const used = plan && !plan.bipartite ? "alt" : mode;
    return { cut, mode: used, plan: used === "plan" ? plan : null, joint: opt.joint ?? 0.78, cells: 0, corners: 0, jointTris: 0, footTris: 0 };
  })();
  for (const c of cells) {
    const g = world.ground(c);
    if (!g) continue;
    w.at?.(c);
    count++;
    const tone = fbm(c.cx * 0.35 + 9, c.cz * 0.35 + 4, { octaves: 2, freq: 1.3, seed: 17 });
    const wallBase = tone > 0.55 ? K.rockPale : K.rock;
    w.fieldFrame = [0, 0, -1];
    for (let i = 0; i < c.n; i++) {
      const a = c.pts[i], b = c.pts[(i + 1) % c.n];
      const [nx, nz] = edgeOut(c, i);
      const out = [nx, 0, nz];
      const o = nbr(c, i);
      if (altered(c, a, b, o)) {
        const og2 = o ? world.ground(o) : 0;
        for (let lv = 1; lv <= Math.min(og2, g); lv++) {
          if (!world.isRock(c, lv) || solid(o, lv)) continue;
          const y0 = (lv - 1) * L, y1 = lv * L;
          const col = lv === 1 ? K.rockDark : wallBase, shade = (lv % 2 ? 0.93 : 1) * (0.96 + 0.05 * hash01(c.id * 31 + lv));
          const q = [WP(a, y0), WP(b, y0), WP(b, y1), WP(a, y1)];
          w.soft = true;
          w.quad(...q, out, col, shade, 0, shade);
          w.soft = false;
          rec?.walls.push({ cell: c.id, edge: i, lv, q, out, ...quadStat(...q) });
        }
        if (og2 >= g) {
          if (og2 === g && o && c.id < o.id) {
            const lo = [Math.min(soft.y(c.id, a.id) ?? g * L, soft.y(o.id, a.id) ?? g * L), Math.min(soft.y(c.id, b.id) ?? g * L, soft.y(o.id, b.id) ?? g * L)];
            const hi = [Math.max(soft.y(c.id, a.id) ?? g * L, soft.y(o.id, a.id) ?? g * L), Math.max(soft.y(c.id, b.id) ?? g * L, soft.y(o.id, b.id) ?? g * L)];
            if (hi[0] - lo[0] > 1e-9 || hi[1] - lo[1] > 1e-9) {
              const q = [WP(a, lo[0]), WP(b, lo[1]), WP(b, hi[1]), WP(a, hi[0])];
              w.soft = true;
              w.quad(...q, out, wallBase, 1, 0, 1);
              w.soft = false;
              rec?.walls.push({ cell: c.id, edge: i, lv: g, q, out, fill: true, ...quadStat(...q) });
            }
          }
          continue;
        }
        const Yt = [soft.y(c.id, a.id) ?? g * L, soft.y(c.id, b.id) ?? g * L];
        const Yb = [o ? soft.y(o.id, a.id) ?? og2 * L : 0, o ? soft.y(o.id, b.id) ?? og2 * L : 0];
        if (Math.abs(Yt[0] - Yb[0]) < 1e-9 && Math.abs(Yt[1] - Yb[1]) < 1e-9) continue;
        for (let lv = og2 + 1; lv <= g; lv++) {
          if (lv < g && !world.isRock(c, lv)) continue;
          const span = (k) => {
            const lo = Math.min(Yb[k], og2 * L), hi = Yt[k];
            let y0 = lv === og2 + 1 ? lo : (lv - 1) * L, y1 = lv === g ? hi : lv * L;
            y0 = Math.max(lo, Math.min(y0, hi));
            y1 = Math.max(y0, Math.min(y1, hi));
            return [y0, y1];
          };
          const [a0, a1] = span(0), [b0, b1] = span(1);
          if (a1 - a0 < 1e-9 && b1 - b0 < 1e-9) continue;
          const col = lv === 1 ? K.rockDark : wallBase, shade = (lv % 2 ? 0.93 : 1) * (0.96 + 0.05 * hash01(c.id * 31 + lv));
          const q = [WP(a, a0), WP(b, b0), WP(b, b1), WP(a, a1)];
          w.soft = true;
          w.quad(...q, out, col, shade, 0, shade);
          w.soft = false;
          rec?.walls.push({ cell: c.id, edge: i, lv, q, out, ...quadStat(...q) });
        }
        continue;
      }
      const og = o ? world.top(o) : 0;
      for (let lv = 1; lv <= g; lv++) {
        if (!world.isRock(c, lv) || solid(o, lv)) continue;
        const y0 = (lv - 1) * L, y1 = lv * L;
        const col = lv === 1 ? K.rockDark : wallBase;
        const shade = (lv % 2 ? 0.93 : 1) * (0.96 + 0.05 * hash01(c.id * 31 + lv));
        const ym = (y0 + y1) / 2;
        const eAt = (t, s) => shape?.edgeAt ? shape.edgeAt(a.id, b.id, s, t) : at(t < 0.5 ? a : b, s);
        const row = (s, y2) => [0, 0.5, 1].map((t) => {
          const [x, z] = eAt(t, s);
          return [x, y2, z];
        });
        const r0 = row(lv - 1, y0), rm = row(lv - 0.5, ym), r1 = row(lv, y1);
        const q = [r0[0], r0[2], r1[2], r1[0]];
        w.soft = true;
        const st = quadStat(...q);
        let dA = 0, dNy = 0;
        for (let cc2 = 0; cc2 < 2; cc2++) {
          w.quad(r0[cc2], r0[cc2 + 1], rm[cc2 + 1], rm[cc2], out, col, shade, 0, shade);
          w.quad(rm[cc2], rm[cc2 + 1], r1[cc2 + 1], r1[cc2], out, col, shade, 0, shade);
          const s1 = quadStat(r0[cc2], r0[cc2 + 1], rm[cc2 + 1], rm[cc2]);
          const s2 = quadStat(rm[cc2], rm[cc2 + 1], r1[cc2 + 1], r1[cc2]);
          dA += s1.a + s2.a;
          dNy += s1.ny * s1.a + s2.ny * s2.a;
        }
        w.soft = false;
        rec?.walls.push({ cell: c.id, edge: i, lv, q, out, rq: [r0, r1], a: dA, ny: dA > 1e-12 ? dNy / dA : st.ny });
        if (o && og >= 1 && lv === og + 1 && !world.river[o.id] && !world.splicedHouses?.get?.(o.id) && soft?.y(o.id, a.id) === void 0 && soft?.y(o.id, b.id) === void 0) {
          const run = 0.16, rise = L * 0.12, e2 = 6e-3;
          const ba = wallAt(a, lv, y0), bb = wallAt(b, lv, y0);
          const wa = wallAt(a, lv, y0 + rise), wb = wallAt(b, lv, y0 + rise);
          const fa = [ba[0] + nx * run, og * L + e2, ba[2] + nz * run];
          const fb = [bb[0] + nx * run, og * L + e2, bb[2] + nz * run];
          w.soft = true;
          w.quad(fa, fb, wb, wa, [nx, 0.4, nz], K.rockPale, 0.92 + 0.08 * hash01(c.id * 37 + i));
          w.soft = false;
        }
        if (lv >= 2) {
          const s2 = 0.011, e = 6e-3;
          const ya = y0 + 0.5 * L + wob(a.x, a.z), yb = y0 + 0.5 * L + wob(b.x, b.z);
          const eP = (t, yy) => {
            const [x, z] = shape?.edgeAt ? shape.edgeAt(a.id, b.id, yy / L, t) : wallAt(t < 0.5 ? a : b, lv, yy);
            return [x + nx * e, yy, z + nz * e];
          };
          w.fieldFrame = [0, 0, -2];
          for (let cc2 = 0; cc2 < 2; cc2++) {
            const t0 = cc2 * 0.5, t1 = t0 + 0.5;
            w.quad(eP(t0, ya - s2), eP(t1, yb - s2), eP(t1, yb + s2), eP(t0, ya + s2), out, K.strata, 0.9);
          }
          w.fieldFrame = [0, 0, -1];
        }
      }
    }
    w.fieldFrame = null;
    for (let lv = 2; lv <= g; lv++) {
      if (world.isRock(c, lv) && !world.isSolid(c, lv - 1)) {
        w.poly(c.pts.map((p) => P(p, lv - 1, (lv - 1) * L)), DOWN, K.rockDark, 0.55);
      }
    }
    for (let lv = 1; lv < g; lv++) {
      if (world.isRock(c, lv) && !world.isSolid(c, lv + 1)) {
        w.poly(c.pts.map((p) => P(p, lv, lv * L)), UP, lv <= 1 ? K.sand : K.mossDeep, 0.72);
      }
    }
    if (world.isSolid(c, g + 1)) continue;
    const me = capOf[c.id];
    let y = g * L;
    if (me.kind === "river") y -= 0.06;
    const ring = c.pts.map((p) => {
      const ys = soft?.y(c.id, p.id);
      return ys === void 0 ? P(p, g, y) : P(p, ys / L, ys);
    });
    const yc = soft && c.pts.some((p) => soft.has(c.id, p.id)) ? ring.reduce((s, q) => s + q[1], 0) / c.n : y;
    const ctr = [ring.reduce((s, q) => s + q[0], 0) / c.n, yc, ring.reduce((s, q) => s + q[2], 0) / c.n];
    const cc = c.pts.map((p) => cornerColor(c, p));
    const smoothCap = world.relaxedLand && soft?.plain[c.id];
    const centreColor = smoothCap ? cc.reduce((sum, v) => sum.add(v), me.color.clone().multiplyScalar(0)).multiplyScalar(1 / c.n) : me.color;
    const fieldAngle = hash01(c.id * 19 + 5) * Math.PI;
    w.fieldFrame = me.kind === "river" ? null : [Math.cos(fieldAngle), Math.sin(fieldAngle)];
    const shrubby = me.kind === "grass" || me.kind === "dry";
    const cliff = shrubEdgeFlags(world, c, g, shrubby);
    const cornerOnCliff = (i) => cliff[i] || cliff[(i - 1 + c.n) % c.n];
    const edgeDrop = new Array(c.n).fill(0);
    for (let i = 0; i < c.n; i++) if (cliff[i]) {
      const o = nbr(c, i);
      edgeDrop[i] = Math.max(0, g - (o ? world.top(o) : 0));
    }
    const centreFor = (dp) => dp >= 4 ? -1 : 1 / Math.min(1.8, 1 + 0.35 * Math.max(0, dp - 1));
    if (edgeDrop.some((dp) => dp >= 4)) drapeStats.fullFace += edgeDrop.filter((dp) => dp >= 4).length;
    const splice = me.kind === "river" ? null : world.splicedHouses?.get(c.id);
    if (splice) {
      const outer = ring.map((q) => ({ x: q[0], z: q[2] })), inner = footprintFor(outer, { inset: splice.inset }), cut = splicePolygon(outer, inner);
      for (const t of cut.tris) w.tri(...t.pts.map((q) => [q.x, y, q.z]), UP, me.color, 1);
      const y0 = y - splice.sink, y1 = y + splice.stories * L * 0.8, wallC = w.c(BUILD.plaster), roofC = w.c(BUILD.roof);
      const hc = { x: inner.reduce((s2, p) => s2 + p.x, 0) / inner.length, z: inner.reduce((s2, p) => s2 + p.z, 0) / inner.length };
      for (let i = 0; i < inner.length; i++) {
        const a = inner[i], b = inner[(i + 1) % inner.length], mx = (a.x + b.x) / 2 - hc.x, mz = (a.z + b.z) / 2 - hc.z, l = Math.hypot(mx, mz) || 1;
        w.quad([a.x, y0, a.z], [b.x, y0, b.z], [b.x, y1, b.z], [a.x, y1, a.z], [mx / l, 0, mz / l], wallC, 0.97);
      }
      const rise = Math.min(...inner.map((p) => Math.hypot(p.x - hc.x, p.z - hc.z))) * 1.1;
      for (let i = 0; i < inner.length; i++) {
        const a = inner[i], b = inner[(i + 1) % inner.length];
        w.tri([a.x, y1, a.z], [b.x, y1, b.z], [hc.x, y1 + rise, hc.z], UP, roofC, 1);
      }
      splices.push({ cell: c.id, outer, inner, ...cut, y, y0, y1 });
    } else {
      const bandOn = world.shrubBandPerEdge !== false;
      let bandN = 0;
      const cuts = cfp && c.n === 4 && me.kind !== "river" && !c.pts.some((p) => soft?.has(c.id, p.id)) && ![0, 1, 2, 3].some((k) => fpSpl?.skip.has(c.id * 64 + k)) ? c.pts.map((p, k) => cfp.mode === "all" ? true : cfp.mode === "plan" ? cfp.plan.cut.has(p.id) : k % 2 === 1) : null;
      const cornerFan = (C0, Ri, Rj, c0, ci, cj, cutI, cutJ, i) => {
        const e0 = w.edgeTri || [1, 1, 1], t = cfp.cut;
        const V = (a, b, d) => ({
          p: [C0[0] * a + Ri[0] * b + Rj[0] * d, C0[1] * a + Ri[1] * b + Rj[1] * d, C0[2] * a + Ri[2] * b + Rj[2] * d],
          c: { r: c0.r * a + ci.r * b + cj.r * d, g: c0.g * a + ci.g * b + cj.g * d, b: c0.b * a + ci.b * b + cj.b * d },
          e: e0[0] * a + e0[1] * b + e0[2] * d
        });
        const dark = (v) => ({ ...v, c: { r: v.c.r * cfp.joint, g: v.c.g * cfp.joint, b: v.c.b * cfp.joint } });
        const emit = (a, b, d) => {
          w.edgeTri = [a.e, b.e, d.e];
          w.triC(a.p, b.p, d.p, UP, a.c, b.c, d.c);
          rec?.tops.push({ cell: c.id, edge: i, level: g, t: [a.p, b.p, d.p] });
        };
        const O = V(1, 0, 0), RI = V(0, 1, 0), RJ = V(0, 0, 1);
        const SI = cutI ? V(t, 1 - t, 0) : RI, AI = cutI ? V(0, 1 - t, t) : null;
        const SJ = cutJ ? V(t, 0, 1 - t) : RJ, BJ = cutJ ? V(0, t, 1 - t) : null;
        if (cutI) {
          emit(dark(RI), dark(AI), dark(SI));
          cfp.jointTris++;
        }
        if (cutJ) {
          emit(dark(RJ), dark(SJ), dark(BJ));
          cfp.jointTris++;
        }
        const ringPts = [SI, AI, BJ, SJ].filter(Boolean);
        for (let k = 0; k < ringPts.length - 1; k++) {
          emit(O, ringPts[k], ringPts[k + 1]);
          cfp.footTris++;
        }
        w.edgeTri = e0;
      };
      if (smoothCap) w.soft = 2;
      for (let i = 0; i < c.n; i++) {
        const j = (i + 1) % c.n;
        if (fpSpl?.skip.has(c.id * 64 + i)) continue;
        const ce = centreFor(edgeDrop[i]);
        w.edgeTri = ce < 0 ? [-1, -1, -1] : [ce, cornerOnCliff(i) ? 0 : ce, cornerOnCliff(j) ? 0 : ce];
        w.bandTri = bandOn && ce >= 0 ? shrubBandMul(c.id, i, g) : 1;
        if (w.bandTri !== 1) bandN++;
        if (cuts) {
          cornerFan(ctr, ring[i], ring[j], me.color, cc[i], cc[j], cuts[i], cuts[j], i);
          continue;
        }
        const mid = ring[i][1] === y && ring[j][1] === y && shape?.edgeMid ? shape.edgeMid(c.pts[i].id, c.pts[j].id, g) : null;
        if (mid) {
          const mq = [mid[0], y, mid[1]], cm = cc[i].clone().add(cc[j]).multiplyScalar(0.5);
          w.edgeTri = ce < 0 ? [-1, -1, -1] : [ce, cornerOnCliff(i) ? 0 : ce, 0];
          w.triC(ctr, ring[i], mq, UP, centreColor, cc[i], cm);
          w.edgeTri = ce < 0 ? [-1, -1, -1] : [ce, 0, cornerOnCliff(j) ? 0 : ce];
          w.triC(ctr, mq, ring[j], UP, centreColor, cm, cc[j]);
          rec?.tops.push({ cell: c.id, edge: i, level: g, t: [ctr, ring[i], mq] });
          rec?.tops.push({ cell: c.id, edge: i, level: g, t: [ctr, mq, ring[j]] });
        } else {
          w.triC(ctr, ring[i], ring[j], UP, centreColor, cc[i], cc[j]);
          rec?.tops.push({ cell: c.id, edge: i, level: g, t: [ctr, ring[i], ring[j]] });
        }
      }
      if (smoothCap) w.soft = false;
      if (cuts) {
        cfp.cells++;
        cfp.corners += cuts.filter(Boolean).length;
      }
      if (bandOn) drapeStats.bandTris = (drapeStats.bandTris || 0) + bandN;
    }
    w.edgeTri = null;
    w.bandTri = 1;
    w.fieldFrame = null;
    const shrubCol = w.c(world.shrubDrapeColor ?? seasons[world.season]?.leaf[1] ?? SHRUB_DEFAULT_STYLE.color);
    if ((me.kind === "grass" || me.kind === "dry") && g >= 2) {
      for (let i = 0; i < c.n; i++) {
        const o = nbr(c, i);
        const og = o ? world.top(o) : 0;
        if (og >= g) continue;
        const a = c.pts[i], b = c.pts[(i + 1) % c.n];
        if (altered(c, a, b, o)) continue;
        const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
        const amt = fbm(mx * 0.9 + 21, mz * 0.9 + 5, { octaves: 2, freq: 1.5, seed: 131 });
        if (amt < 0.42) continue;
        const depth = L * (0.12 + 0.55 * (amt - 0.42));
        const [nx, nz] = edgeOut(c, i);
        const e = 7e-3;
        const top = (u) => {
          const [ex, ez] = shape?.edgeAt ? shape.edgeAt(a.id, b.id, g, u) : (() => {
            const A = wallAt(a, g, g * L), B = wallAt(b, g, g * L);
            return [A[0] + (B[0] - A[0]) * u, A[2] + (B[2] - A[2]) * u];
          })();
          return [ex + nx * e, g * L + 2e-3, ez + nz * e];
        };
        const at2 = (u, yy) => {
          const [ex, ez] = shape?.edgeAt ? shape.edgeAt(a.id, b.id, yy / L, u) : (() => {
            const A = wallAt(a, g, yy), B = wallAt(b, g, yy);
            return [A[0] + (B[0] - A[0]) * u, A[2] + (B[2] - A[2]) * u];
          })();
          return [ex + nx * e, yy, ez + nz * e];
        };
        const shrubEdge = !!cliff[i];
        const S = 6, drape = me.color.clone().multiplyScalar(0.9), shrubDrape = shrubCol.clone().multiplyScalar(0.94);
        for (let k = 0; k < S; k++) {
          const u0 = k / S, u1 = (k + 1) / S;
          const d = (u) => depth * Math.pow(Math.sin(Math.PI * u), 0.6) * (0.85 + 0.3 * hash01(Math.round((mx + u) * 97) + c.id));
          const dm = Math.max(d(u0), d(u1));
          drapeStats.grass++;
          drapeStats.grassMaxDepth = Math.max(drapeStats.grassMaxDepth, dm);
          w.quad(top(u0), top(u1), at2(u1, g * L - d(u1)), at2(u0, g * L - d(u0)), [nx, 0, nz], drape, 1);
          if (shrubEdge) {
            const ds = (u) => d(u) * 0.45;
            drapeStats.shrub++;
            drapeStats.shrubMaxDepth = Math.max(drapeStats.shrubMaxDepth, Math.max(ds(u0), ds(u1)));
            const topS = (u) => {
              const [ex, ez] = shape?.edgeAt ? shape.edgeAt(a.id, b.id, g, u) : (() => {
                const A = wallAt(a, g, g * L), B = wallAt(b, g, g * L);
                return [A[0] + (B[0] - A[0]) * u, A[2] + (B[2] - A[2]) * u];
              })();
              return [ex + nx * (e + 15e-4), g * L + 3e-3, ez + nz * (e + 15e-4)];
            };
            const at2S = (u, yy) => {
              const [ex, ez] = shape?.edgeAt ? shape.edgeAt(a.id, b.id, yy / L, u) : (() => {
                const A = wallAt(a, g, yy), B = wallAt(b, g, yy);
                return [A[0] + (B[0] - A[0]) * u, A[2] + (B[2] - A[2]) * u];
              })();
              return [ex + nx * (e + 15e-4), yy, ez + nz * (e + 15e-4)];
            };
            w.quad(topS(u0), topS(u1), at2S(u1, g * L - ds(u1)), at2S(u0, g * L - ds(u0)), [nx, 0, nz], shrubDrape, 1);
          }
        }
      }
    }
    for (let i = 0; i < c.n; i++) {
      const o = nbr(c, i);
      const og = o ? world.top(o) : 0;
      if (og >= g && !(world.river[c.id] && o && !world.river[o.id])) continue;
      if (altered(c, c.pts[i], c.pts[(i + 1) % c.n], o)) {
        const j = (i + 1) % c.n, ya = ring[i][1], yb = ring[j][1];
        const ba = o ? soft.y(o.id, c.pts[i].id) ?? og * L : 0, bb = o ? soft.y(o.id, c.pts[j].id) ?? og * L : 0;
        if (Math.abs(ya - ba) < 1e-9 && Math.abs(yb - bb) < 1e-9) continue;
        const [nx2, nz2] = edgeOut(c, i), inw2 = 0.042, drop22 = 0.05, A = ring[i], B = ring[j];
        w.quad(
          [A[0] + nx2 * 4e-3, ya - drop22, A[2] + nz2 * 4e-3],
          [B[0] + nx2 * 4e-3, yb - drop22, B[2] + nz2 * 4e-3],
          [B[0] - nx2 * inw2, yb + 2e-3, B[2] - nz2 * inw2],
          [A[0] - nx2 * inw2, ya + 2e-3, A[2] - nz2 * inw2],
          [nx2, 0.8, nz2],
          K.lip,
          1.04
        );
        continue;
      }
      const [ax, az] = at(c.pts[i], g), [bx, bz] = at(c.pts[(i + 1) % c.n], g);
      const [nx, nz] = edgeOut(c, i);
      if (world.river[c.id]) {
        w.quad([ax, y, az], [bx, y, bz], [bx, g * L, bz], [ax, g * L, az], [-nx, 0, -nz], K.riverBank, 0.9);
        continue;
      }
      const inw = 0.042, drop2 = 0.05;
      const lm = shape?.edgeMid ? shape.edgeMid(c.pts[i].id, c.pts[(i + 1) % c.n].id, g) : null;
      if (lm) {
        for (const [p0, p1] of [[[ax, az], lm], [lm, [bx, bz]]]) {
          let sx = p1[0] - p0[0], sz = p1[1] - p0[1];
          const sl = Math.hypot(sx, sz) || 1;
          sx /= sl;
          sz /= sl;
          let snx = -sz, snz = sx;
          if (snx * nx + snz * nz < 0) {
            snx = -snx;
            snz = -snz;
          }
          w.quad(
            [p0[0] + snx * 4e-3, y - drop2, p0[1] + snz * 4e-3],
            [p1[0] + snx * 4e-3, y - drop2, p1[1] + snz * 4e-3],
            [p1[0] - snx * inw, y + 2e-3, p1[1] - snz * inw],
            [p0[0] - snx * inw, y + 2e-3, p0[1] - snz * inw],
            [snx, 0.8, snz],
            K.lip,
            1.04
          );
        }
        continue;
      }
      w.quad(
        [ax + nx * 4e-3, y - drop2, az + nz * 4e-3],
        [bx + nx * 4e-3, y - drop2, bz + nz * 4e-3],
        [bx - nx * inw, y + 2e-3, bz - nz * inw],
        [ax - nx * inw, y + 2e-3, az - nz * inw],
        [nx, 0.8, nz],
        K.lip,
        1.04
      );
    }
  }
  if (fpSpl) world.footprintSplicesC09 = { ...fpSpl, emitted: emitFootprintSplices(w, fpSpl, { cells, colorOf: (id) => capOf[id]?.color ?? K.grass, wallColor: w.c(BUILD.plaster), roofColor: w.c(BUILD.roofSplice), chimneyColor: w.c(BUILD.chimney), capColor: w.c(BUILD.stoneDark), L, UP }) };
  else if (world.footprintSplicesC09) delete world.footprintSplicesC09;
  let lakeCells = 0;
  const lakes = liveLakes(world);
  for (const lake of lakes) {
    const yl = lake.level * L - 0.07;
    for (const id of lake.cells) {
      const c = cells[id];
      w.at?.(c);
      w.poly(c.pts.map((p) => P(p, lake.level, yl)), UP, K.river.clone().multiplyScalar(0.94 + 0.05 * hash01(id * 7 + 3)), 1);
      lakeCells++;
    }
  }
  if (rec) {
    rec.version = world.version;
    world.terrainSurface = rec;
  }
  return {
    cells: count,
    splices,
    lakes: lakes.length,
    lakeCells,
    softVertices: soft?.vertices ?? 0,
    softGroups: soft?.groups ?? 0,
    drapeShrub: drapeStats.shrub,
    drapeGrass: drapeStats.grass,
    drapeShrubMaxDepth: +drapeStats.shrubMaxDepth.toFixed(4),
    drapeGrassMaxDepth: +drapeStats.grassMaxDepth.toFixed(4),
    shrubFullFaceEdges: drapeStats.fullFace,
    cornerFootprint: cfp ? { mode: cfp.mode, cut: cfp.cut, cells: cfp.cells, corners: cfp.corners, jointTris: cfp.jointTris, footTris: cfp.footTris } : null
  };
}

// ../townscaper-web/REACodeRefactoring/src/core/deformation-guard.js
function guardDeformation(cells, bx, bz, x, z, offset = 0, { minAreaRatio = 0.3, minEdgeRatio = 0.35, minFanRatio = 0.2 } = {}) {
  if (![minAreaRatio, minEdgeRatio, minFanRatio].every((v) => Number.isFinite(v) && v >= 0 && v <= 1)) throw new RangeError("deformation ratios 0..1");
  const dx = Float64Array.from(bx, (v, i) => x[offset + i] - v), dz = Float64Array.from(bz, (v, i) => z[offset + i] - v);
  const constraints = cells.map((c) => {
    const ids = c.pts.map((p) => p.id), cx = ids.reduce((s, i) => s + bx[i], 0) / ids.length, cz = ids.reduce((s, i) => s + bz[i], 0) / ids.length;
    let area = 0;
    const edges = [], fans = [];
    for (let k = 0; k < ids.length; k++) {
      const a = ids[k], b = ids[(k + 1) % ids.length];
      area += bx[a] * bz[b] - bx[b] * bz[a];
      edges.push(Math.hypot(bx[b] - bx[a], bz[b] - bz[a]));
      fans.push((bx[a] - cx) * (bz[b] - cz) - (bz[a] - cz) * (bx[b] - cx));
    }
    return { ids, area, edges, fans };
  });
  function inspect(t) {
    let failures = 0, minArea = 1, minEdge = 1, minFan = 1;
    const px = (i) => bx[i] + t * dx[i], pz = (i) => bz[i] + t * dz[i];
    for (const c of constraints) {
      let area = 0, cx = 0, cz = 0, bad = false;
      for (const i of c.ids) {
        cx += px(i);
        cz += pz(i);
      }
      cx /= c.ids.length;
      cz /= c.ids.length;
      for (let k = 0; k < c.ids.length; k++) {
        const a = c.ids[k], b = c.ids[(k + 1) % c.ids.length];
        area += px(a) * pz(b) - px(b) * pz(a);
        const edge = Math.hypot(px(b) - px(a), pz(b) - pz(a)) / c.edges[k], fan = ((px(a) - cx) * (pz(b) - cz) - (pz(a) - cz) * (px(b) - cx)) / c.fans[k];
        minEdge = Math.min(minEdge, edge);
        minFan = Math.min(minFan, fan);
        if (edge < minEdgeRatio || fan < minFanRatio || !Number.isFinite(edge + fan)) bad = true;
      }
      const ratio = area / c.area;
      minArea = Math.min(minArea, ratio);
      if (ratio < minAreaRatio || !Number.isFinite(ratio)) bad = true;
      if (bad) failures++;
    }
    return { failures, minArea, minEdge, minFan };
  }
  let blend = 1, initial = inspect(blend), result = initial, steps = 0;
  while (result.failures && steps++ < 12) {
    blend *= 0.5;
    result = inspect(blend);
  }
  if (result.failures) {
    blend = 0;
    result = inspect(0);
    if (result.failures) throw new RangeError("degenerate original cells cannot be guarded");
  }
  if (blend < 1) for (let i = 0; i < bx.length; i++) {
    x[offset + i] = bx[i] + blend * dx[i];
    z[offset + i] = bz[i] + blend * dz[i];
  }
  return { blend, initialFailures: initial.failures, ...result };
}

// ../townscaper-web/REACodeRefactoring/src/terrain/shape.js
var DEFAULTS = {
  passes: 10,
  // Taubin 对数
  lambda: 0.55,
  mu: -0.58,
  interior: 0.45,
  // 内部点每遍向邻居平均移动的比例
  interiorPasses: 4,
  taper: 0.075,
  // 每往上一层，崖顶向内收多少（2026-11-29：0.055→0.075，崖顶内收要看得出来）
  taperMax: 0.24,
  // 0.16→0.24：高崖收分能累计到明显下宽上窄；仍在 maxShift 0.24 上限内
  topRelief: 0.5,
  // 顶部一层"面向内缩小的小一些"：顶点最高的崖顶切面 taper 回退一半，顶面不会被收得只剩尖
  wobble: 0.11,
  // 径向笼形变形噪声幅度（0.09→0.11：崖壁随高度鼓凹 S 形）
  twist: 0.12,
  // 切向噪声幅度：轮廓点沿轮廓方向扭，崖壁棱线随高度斜走（1579478470098243584 线框的斜棱）
  footBulge: 0.1,
  // 崖脚线向外鼓出的量：每层台肩底部外凸、顶部内收 → 一段段外凸"圆肩"剖面（1579478470098243584 平滑档）
  topSpline: true,
  // 顶沿 B 样条重采样：每切面 R_s 轮廓转 cubic B 样条（J=(u+4v+w)/6、边中点 M），多边形折角消失
  guardCells: true,
  minAreaRatio: 0.3,
  minEdgeRatio: 0.35,
  minFanRatio: 0.2,
  maxShift: 0.24,
  // 总位移上限
  contourAreaFloor: 0.55
  // 简单闭环轮廓每切面的面积下限（占平滑前面积的比例，见 4c）
};
var adjacencyCache = /* @__PURE__ */ new WeakMap();
function adjacency(grid) {
  let adj = adjacencyCache.get(grid);
  if (adj) return adj;
  const n = grid.verts.length;
  const maps = Array.from({ length: n }, () => /* @__PURE__ */ new Map());
  const off = new Int32Array(grid.cells.length + 1);
  for (const c of grid.cells) off[c.id + 1] = off[c.id] + c.n;
  const cellEdge = new Int32Array(off[grid.cells.length]);
  let E = 0;
  for (const c of grid.cells) {
    for (let i = 0; i < c.n; i++) {
      const a = c.pts[i].id, b = c.pts[(i + 1) % c.n].id;
      let e = maps[a].get(b);
      if (e === void 0) {
        e = E++;
        maps[a].set(b, e);
        maps[b].set(a, e);
      }
      cellEdge[off[c.id] + i] = e;
    }
  }
  const BX = new Float32Array(n), BZ = new Float32Array(n);
  for (let v = 0; v < n; v++) {
    BX[v] = grid.verts[v].x;
    BZ[v] = grid.verts[v].z;
  }
  adj = {
    E,
    cellEdge,
    off,
    BX,
    BZ,
    nbr: maps.map((m) => Int32Array.from(m.keys())),
    eid: maps.map((m) => Int32Array.from(m.values()))
  };
  adjacencyCache.set(grid, adj);
  return adj;
}
var lastResult = /* @__PURE__ */ new WeakMap();
function shapeTerrain(world, opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  const t0 = performance.now();
  const grid = world.grid;
  const verts = grid.verts;
  const n = verts.length;
  const { E, cellEdge, off, nbr, eid, BX, BZ } = adjacency(grid);
  const mode = opts.mode ?? "hierarchical";
  if (!["hierarchical", "dumb", "none"].includes(mode)) throw new RangeError("mode must be hierarchical, dumb or none");
  const materials = opts.materials ?? null;
  if (materials !== null && materials !== "river" && !Array.isArray(materials)) throw new TypeError("materials must be null, 'river' or vertex ID pairs");
  const hardEdges = opts.hardEdges ?? [];
  if (!Array.isArray(hardEdges)) throw new TypeError("hardEdges must be vertex ID pairs");
  const explicitHard = /* @__PURE__ */ new Set();
  for (const pair of hardEdges) {
    if (!Array.isArray(pair) || pair.length !== 2 || !pair.every((id) => Number.isInteger(id) && id >= 0 && id < n) || !nbr[pair[0]].includes(pair[1])) throw new RangeError("hardEdges must reference adjacent vertices");
    explicitHard.add(pair[0]);
    explicitHard.add(pair[1]);
  }
  let h = 2166136261 >>> 0;
  for (let i = 0; i < world.solid.length; i++) h = Math.imul(h ^ world.solid[i] * 65536 + world.rock[i], 16777619) >>> 0;
  const key = h + "|" + world.grid.relaxation?.strength + "|" + !!world.relaxedLand + "|" + JSON.stringify(opts);
  const last = lastResult.get(world);
  if (last && last.key === key) {
    last.api.ms = +(performance.now() - t0).toFixed(1);
    return last.api;
  }
  let maxTop = 0;
  for (const c of grid.cells) maxTop = Math.max(maxTop, world.top(c));
  const S = maxTop + 1;
  const X = new Float32Array(n * S), Z = new Float32Array(n * S);
  const ORD = new Uint8Array(n * S), MAT = new Uint8Array(n * S);
  const OUTX = new Float32Array(n * S), OUTZ = new Float32Array(n * S);
  const EMX = new Float32Array(E * S), EMZ = new Float32Array(E * S);
  const explicitMat = /* @__PURE__ */ new Map();
  if (Array.isArray(materials)) for (const pair of materials) {
    if (!Array.isArray(pair) || pair.length !== 2 || !pair.every((id) => Number.isInteger(id) && id >= 0 && id < n) || !nbr[pair[0]].includes(pair[1])) throw new RangeError("materials must reference adjacent vertices");
    const e = eid[pair[0]][nbr[pair[0]].indexOf(pair[1])];
    explicitMat.set(e, true);
  }
  for (let s = 0; s < S; s++) {
    X.set(BX, s * n);
    Z.set(BZ, s * n);
  }
  EMX.fill(NaN);
  EMZ.fill(NaN);
  const api = {
    slices: S,
    continuous: true,
    explicitHardVertices: [...explicitHard].sort((a, b) => a - b),
    guard: { slices: [], guardedSlices: 0, minBlend: 1 },
    // 4c 读数：简单闭环条数 / 被面积下限放回的条数 / 放回前最小面积比（1 = 没收缩）
    contourFloor: { loops: 0, restored: 0, minRatio: 1, floor: o.contourAreaFloor },
    enabled: opts.enabled !== false,
    // 1579478470098243584: "cage deformation on the cells".
    // Local continuous corner sampler between existing slice handles; this does
    // not interpolate the interior of a twisted wall or provide a collision SDF.
    // 层间用 Catmull-Rom（整数切面仍精确穿过）：崖壁细分采样后，收分/扭动在垂直方向
    // 是连续 S 曲线而不是逐层直线（SGC 讲座平滑档的圆石状崖柱剪影）。
    at(p, s) {
      if (!Number.isFinite(s)) throw new RangeError("Invalid cage slice");
      if (!api.enabled) return [p.x, p.z];
      if (!Number.isInteger(p.id) || p.id < 0 || p.id >= n) throw new RangeError("Invalid cage vertex");
      s = Math.max(0, Math.min(S - 1, s));
      const lo = Math.floor(s), hi = Math.ceil(s), t = s - lo;
      const i0 = Math.max(0, lo - 1) * n + p.id, i1 = lo * n + p.id, i2 = hi * n + p.id, i3 = Math.min(S - 1, hi + 1) * n + p.id;
      const t2 = t * t, t3 = t2 * t;
      const cr = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      return [cr(X[i0], X[i1], X[i2], X[i3]), cr(Z[i0], Z[i1], Z[i2], Z[i3])];
    },
    // Conservative diagnostic rank over the bracketing planes.
    order(vid, s) {
      if (!Number.isInteger(vid) || vid < 0 || vid >= n || !Number.isFinite(s)) throw new RangeError("Invalid cage order query");
      s = Math.max(0, Math.min(S - 1, s));
      return Math.max(ORD[Math.floor(s) * n + vid], ORD[Math.ceil(s) * n + vid]);
    },
    /** Edge-hierarchy class of a vertex on an integer slice: pinned > cliff-top > cliff-foot > material > free. */
    rank(vid, s) {
      if (!Number.isInteger(vid) || vid < 0 || vid >= n || !Number.isInteger(s) || s < 0 || s >= S) throw new RangeError("Invalid rank query");
      const o2 = ORD[s * n + vid];
      return o2 === 3 ? "pinned" : o2 === 2 ? "cliff-top" : o2 === 1 ? "cliff-foot" : MAT[s * n + vid] ? "material" : "free";
    },
    // 顶沿 B 样条弯边中点：边 (a,b) 在整数切面 s 上的 M，没有 = 该边此切面不弯。
    edgeMid(aId, bId, s) {
      if (!Number.isInteger(s)) throw new RangeError("edgeMid needs an integer slice");
      const qi = nbr[aId].indexOf(bId);
      if (qi < 0) return null;
      const e = eid[aId][qi], mx = EMX[e * S + s];
      return Number.isFinite(mx) ? [mx, EMZ[e * S + s]] : null;
    },
    // 边 (a,b) 在切面 s（可小数）上参数 t∈[0,1] 的位置：弯边走 J(a)→M→J(b)，直边线性。
    // J 已烘进 X/Z，端点永远等于 at()，和顶面/墙/亮边共用同一条曲线。
    edgeAt(aId, bId, s, t) {
      s = Math.max(0, Math.min(S - 1, s));
      if (!Number.isInteger(s)) {
        const s0 = Math.floor(s), f = s - s0;
        const p0 = api.edgeAt(aId, bId, s0, t), p1 = api.edgeAt(aId, bId, s0 + 1, t);
        return [p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f];
      }
      const base = s * n;
      const ax = X[base + aId], az = Z[base + aId], bx = X[base + bId], bz = Z[base + bId];
      const qi = nbr[aId].indexOf(bId), mx = qi >= 0 ? EMX[eid[aId][qi] * S + s] : NaN;
      if (!Number.isFinite(mx)) return [ax + (bx - ax) * t, az + (bz - az) * t];
      const mz = EMZ[eid[aId][qi] * S + s];
      if (t < 0.5) {
        const u2 = t * 2;
        return [ax + (mx - ax) * u2, az + (mz - az) * u2];
      }
      const u = (t - 0.5) * 2;
      return [mx + (bx - mx) * u, mz + (bz - mz) * u];
    },
    mode,
    ms: 0
  };
  if (!api.enabled) {
    lastResult.set(world, { key, api });
    return api;
  }
  const pinned = new Uint8Array(n);
  for (const id of explicitHard) pinned[id] = 1;
  for (const c of grid.cells) {
    const built = world.solid[c.id] & ~world.rock[c.id];
    const rim = c.edgeNeighbors.some((e) => e < 0);
    if (built || rim) for (const p of c.pts) pinned[p.id] = 1;
  }
  const solidAt = (c, lv) => c !== null && (lv <= 0 ? true : world.isSolid(c, lv));
  const top2 = new Int16Array(n).fill(-1);
  if (o.topRelief > 0) {
    for (const c of grid.cells) for (let i = 0; i < c.n; i++) {
      const nb = c.edgeNeighbors[i] >= 0 ? grid.cells[c.edgeNeighbors[i]] : null;
      for (let s = 1; s < S; s++) {
        if (!solidAt(c, s) || solidAt(nb, s)) continue;
        const a = c.pts[i].id, b = c.pts[(i + 1) % c.n].id;
        if (s > top2[a]) top2[a] = s;
        if (s > top2[b]) top2[b] = s;
      }
    }
  }
  const edgeOrd = new Uint8Array(E);
  const edgeA = new Int32Array(E), edgeB = new Int32Array(E);
  for (const c of grid.cells) for (let i = 0; i < c.n; i++) {
    const e = cellEdge[off[c.id] + i];
    edgeA[e] = c.pts[i].id;
    edgeB[e] = c.pts[(i + 1) % c.n].id;
  }
  api.edgeTable = { A: edgeA, B: edgeB, E, cellEdge, off };
  const ord = new Uint8Array(n);
  const mark = new Uint32Array(n);
  let stamp = 0;
  const outX = new Float32Array(n), outZ = new Float32Array(n);
  const bN = new Int32Array(n * 2), bDeg = new Uint8Array(n);
  const lpN = new Int32Array(n * 2), lpDeg = new Uint8Array(n), lpAll = new Uint8Array(n);
  const lpUsed = new Uint32Array(n), lpIds = new Int32Array(4096);
  let lpStamp = 0;
  const jx = new Float32Array(n), jz = new Float32Array(n);
  for (let s = 0; s < S; s++) {
    const base = s * n;
    let splineSlice = false;
    edgeOrd.fill(0);
    ord.fill(0);
    outX.fill(0);
    outZ.fill(0);
    for (const c of grid.cells) {
      for (let i = 0; i < c.n; i++) {
        const nid = c.edgeNeighbors[i];
        const nb = nid >= 0 ? grid.cells[nid] : null;
        const a = c.pts[i], b = c.pts[(i + 1) % c.n];
        let k = 0;
        if (s >= 1 && solidAt(c, s) && !solidAt(nb, s)) k = 2;
        else if (solidAt(c, s + 1) && !solidAt(nb, s + 1)) k = 1;
        if (!k) continue;
        const e = cellEdge[off[c.id] + i];
        if (k > edgeOrd[e]) edgeOrd[e] = k;
        let nx = -(b.z - a.z), nz = b.x - a.x;
        if (nx * ((a.x + b.x) / 2 - c.cx) + nz * ((a.z + b.z) / 2 - c.cz) < 0) {
          nx = -nx;
          nz = -nz;
        }
        const l = Math.hypot(nx, nz) || 1;
        outX[a.id] += nx / l;
        outZ[a.id] += nz / l;
        outX[b.id] += nx / l;
        outZ[b.id] += nz / l;
      }
    }
    const deg = new Uint8Array(n);
    for (let e = 0; e < E; e++) {
      const k = edgeOrd[e];
      if (!k) continue;
      const a = edgeA[e], b = edgeB[e];
      if (k > ord[a]) {
        ord[a] = k;
        deg[a] = 1;
      } else if (k === ord[a]) deg[a]++;
      if (k > ord[b]) {
        ord[b] = k;
        deg[b] = 1;
      } else if (k === ord[b]) deg[b]++;
    }
    const curve = [];
    for (let v = 0; v < n; v++) {
      if (pinned[v]) ord[v] = 3;
      ORD[base + v] = ord[v];
      if (ord[v] === 1 || ord[v] === 2) curve.push(v);
    }
    const matCurve = [], matEdge = new Uint8Array(E);
    if (materials !== null) {
      for (const c of grid.cells) for (let i = 0; i < c.n; i++) {
        const e = cellEdge[off[c.id] + i];
        if (explicitMat.has(e)) {
          if (s >= 1 && solidAt(c, s) && !solidAt(c, s + 1)) matEdge[e] = 1;
          continue;
        }
        if (materials !== "river") continue;
        const nid = c.edgeNeighbors[i];
        if (nid < 0) continue;
        const nb = grid.cells[nid];
        if (s >= 1 && world.ground(c) === s && world.ground(nb) === s && world.top(c) === s && world.top(nb) === s && world.river[c.id] !== world.river[nid]) matEdge[e] = 1;
      }
      const mdeg = new Uint8Array(n);
      for (let e = 0; e < E; e++) if (matEdge[e] && !edgeOrd[e]) {
        mdeg[edgeA[e]]++;
        mdeg[edgeB[e]]++;
      }
      for (let v = 0; v < n; v++) if (mdeg[v] && ord[v] === 0) {
        MAT[base + v] = 1;
        matCurve.push(v);
      }
    }
    if (mode === "none") continue;
    if (!curve.length && !matCurve.length) continue;
    const cx = new Float32Array(curve.length), cz = new Float32Array(curve.length);
    const dumbStep = (f) => {
      for (let j = 0; j < curve.length; j++) {
        const v = curve[j], nb = nbr[v];
        let sx = 0, sz = 0;
        for (const u of nb) {
          sx += X[base + u];
          sz += Z[base + u];
        }
        cx[j] = X[base + v] + f * (sx / nb.length - X[base + v]);
        cz[j] = Z[base + v] + f * (sz / nb.length - Z[base + v]);
      }
      for (let j = 0; j < curve.length; j++) {
        X[base + curve[j]] = cx[j];
        Z[base + curve[j]] = cz[j];
      }
    };
    const curveStep = (f) => {
      for (let j = 0; j < curve.length; j++) {
        const v = curve[j], k = ord[v], nb = nbr[v], ed = eid[v];
        let sx = 0, sz = 0, m = 0;
        for (let q = 0; q < nb.length; q++) {
          if (edgeOrd[ed[q]] !== k || ord[nb[q]] < k) continue;
          sx += X[base + nb[q]];
          sz += Z[base + nb[q]];
          m++;
        }
        cx[j] = X[base + v];
        cz[j] = Z[base + v];
        if (!m) continue;
        const g = m === 1 ? f * 0.5 : f;
        cx[j] += g * (sx / m - X[base + v]);
        cz[j] += g * (sz / m - Z[base + v]);
      }
      for (let j = 0; j < curve.length; j++) {
        X[base + curve[j]] = cx[j];
        Z[base + curve[j]] = cz[j];
      }
    };
    if (mode === "dumb") for (let it = 0; it < o.passes; it++) {
      dumbStep(o.lambda);
      dumbStep(o.mu);
    }
    else for (let it = 0; it < o.passes; it++) {
      curveStep(o.lambda);
      curveStep(o.mu);
    }
    if (matCurve.length) {
      const mp = new Int32Array(matCurve.length * 2).fill(-1);
      matCurve.forEach((v, j) => {
        let m = 0;
        const nb = nbr[v], ed = eid[v];
        for (let q = 0; q < nb.length; q++) {
          if (!matEdge[ed[q]] || ord[nb[q]] === 0 && !MAT[base + nb[q]]) continue;
          if (m < 2) mp[j * 2 + m] = nb[q];
          m++;
        }
        if (m !== 2 || pinned[v]) mp[j * 2] = -1;
      });
      const mx = new Float32Array(matCurve.length), mz = new Float32Array(matCurve.length);
      const matStep = (f) => {
        for (let j = 0; j < matCurve.length; j++) {
          const v = matCurve[j], u0 = mp[j * 2], u1 = mp[j * 2 + 1];
          mx[j] = X[base + v];
          mz[j] = Z[base + v];
          if (u0 < 0) continue;
          mx[j] += f * ((X[base + u0] + X[base + u1]) * 0.5 - X[base + v]);
          mz[j] += f * ((Z[base + u0] + Z[base + u1]) * 0.5 - Z[base + v]);
        }
        for (let j = 0; j < matCurve.length; j++) {
          X[base + matCurve[j]] = mx[j];
          Z[base + matCurve[j]] = mz[j];
        }
      };
      for (let it = 0; it < o.passes; it++) {
        matStep(o.lambda);
        matStep(o.mu);
      }
    }
    for (const v of curve) {
      const k = ord[v];
      const l = Math.hypot(outX[v], outZ[v]);
      if (l < 1e-6) continue;
      const nx = outX[v] / l, nz = outZ[v] / l;
      const tx = -nz, tz = nx;
      const p = verts[v];
      const taperAmt = Math.min(o.taperMax, o.taper * s) * (s === top2[v] ? 1 - o.topRelief : 1);
      const radial = (k === 2 ? -taperAmt : o.footBulge) + (fbm(p.x * 0.55 + 3.1, p.z * 0.55 + s * 0.5, { octaves: 2, freq: 1.2, seed: 41 }) - 0.5) * 2 * o.wobble;
      const lean = (fbm(p.x * 0.4 + 17, p.z * 0.4 + s * 0.6, { octaves: 2, freq: 1.1, seed: 137 }) - 0.5) * 2 * o.twist;
      OUTX[base + v] = nx;
      OUTZ[base + v] = nz;
      X[base + v] += nx * radial + tx * lean;
      Z[base + v] += nz * radial + tz * lean;
    }
    if (o.topSpline && mode === "hierarchical") {
      bN.fill(-1);
      bDeg.fill(0);
      for (let e = 0; e < E; e++) {
        if (edgeOrd[e] !== 2) continue;
        const a = edgeA[e], b = edgeB[e];
        if (bDeg[a] < 2) bN[a * 2 + bDeg[a]] = b;
        bDeg[a]++;
        if (bDeg[b] < 2) bN[b * 2 + bDeg[b]] = a;
        bDeg[b]++;
      }
      for (let v = 0; v < n; v++) {
        if (bDeg[v] !== 2 || ord[v] === 3) {
          jx[v] = NaN;
          continue;
        }
        const u = bN[v * 2], w2 = bN[v * 2 + 1];
        jx[v] = (X[base + u] + 4 * X[base + v] + X[base + w2]) / 6;
        jz[v] = (Z[base + u] + 4 * Z[base + v] + Z[base + w2]) / 6;
      }
      for (let v = 0; v < n; v++) if (jx[v] === jx[v]) {
        X[base + v] = jx[v];
        Z[base + v] = jz[v];
      }
      splineSlice = true;
    }
    if (o.contourAreaFloor > 0 && curve.length) {
      const useSpline = o.topSpline && mode === "hierarchical";
      for (const rank of [2, 1]) {
        lpDeg.fill(0);
        lpAll.fill(0);
        for (let e = 0; e < E; e++) {
          if (edgeOrd[e] !== rank) continue;
          const a = edgeA[e], b = edgeB[e];
          if (ord[a] !== rank || ord[b] !== rank) continue;
          if (lpDeg[a] < 2) lpN[a * 2 + lpDeg[a]] = b;
          lpDeg[a]++;
          lpAll[a]++;
          if (lpDeg[b] < 2) lpN[b * 2 + lpDeg[b]] = a;
          lpDeg[b]++;
          lpAll[b]++;
        }
        lpStamp++;
        for (const v0 of curve) {
          if (ord[v0] !== rank || lpAll[v0] !== 2 || pinned[v0] || lpUsed[v0] === lpStamp) continue;
          let m = 0, prev = v0, cur = lpN[v0 * 2], ok = true;
          lpIds[m++] = v0;
          while (cur !== v0) {
            if (lpAll[cur] !== 2 || pinned[cur] || lpUsed[cur] === lpStamp || m >= lpIds.length) {
              ok = false;
              break;
            }
            lpIds[m++] = cur;
            const a = lpN[cur * 2], b = lpN[cur * 2 + 1];
            const nxt = a === prev ? b : a;
            prev = cur;
            cur = nxt;
          }
          if (!ok || m < 3) continue;
          for (let i = 0; i < m; i++) lpUsed[lpIds[i]] = lpStamp;
          let a0 = 0, a1 = 0, cx2 = 0, cz2 = 0;
          for (let i = 0; i < m; i++) {
            const p = lpIds[i], q = lpIds[(i + 1) % m];
            a0 += BX[p] * BZ[q] - BX[q] * BZ[p];
            a1 += X[base + p] * Z[base + q] - X[base + q] * Z[base + p];
            cx2 += X[base + p];
            cz2 += Z[base + p];
          }
          a0 *= 0.5;
          a1 *= 0.5;
          cx2 /= m;
          cz2 /= m;
          const abs0 = Math.abs(a0), abs1 = Math.abs(a1);
          if (abs0 < 1e-9) continue;
          const ratio = abs1 / abs0;
          api.contourFloor.loops++;
          if (ratio < api.contourFloor.minRatio) api.contourFloor.minRatio = +ratio.toFixed(4);
          if (a1 < 0 !== a0 < 0 || ratio < o.contourAreaFloor) {
            const flip = a1 < 0 !== a0 < 0;
            const k = Math.sqrt(o.contourAreaFloor * abs0 / Math.max(abs1, 1e-12));
            for (let i = 0; i < m; i++) {
              const p = lpIds[i];
              let dx = X[base + p] - cx2, dz = Z[base + p] - cz2;
              if (flip) {
                dx = -dx;
                dz = -dz;
              }
              X[base + p] = cx2 + dx * k;
              Z[base + p] = cz2 + dz * k;
            }
            api.contourFloor.restored++;
          }
        }
      }
    }
    stamp++;
    const active = [];
    let frontier = curve.concat(matCurve);
    for (let ring = 0; ring < 3; ring++) {
      const next = [];
      for (const v of frontier) for (const u of nbr[v]) {
        if (mark[u] === stamp || ord[u] !== 0 || MAT[base + u]) continue;
        mark[u] = stamp;
        active.push(u);
        next.push(u);
      }
      frontier = next;
    }
    const ax = new Float32Array(active.length), az = new Float32Array(active.length);
    for (let it = 0; it < o.interiorPasses; it++) {
      for (let j = 0; j < active.length; j++) {
        const v = active[j];
        let sx = 0, sz = 0, m = 0;
        for (const u of nbr[v]) {
          sx += X[base + u] - BX[u];
          sz += Z[base + u] - BZ[u];
          m++;
        }
        ax[j] = BX[v] + (X[base + v] - BX[v]) * (1 - o.interior) + sx / m * o.interior;
        az[j] = BZ[v] + (Z[base + v] - BZ[v]) * (1 - o.interior) + sz / m * o.interior;
      }
      for (let j = 0; j < active.length; j++) {
        X[base + active[j]] = ax[j];
        Z[base + active[j]] = az[j];
      }
    }
    for (const list of [curve, matCurve, active]) for (const v of list) {
      const dx = X[base + v] - BX[v], dz = Z[base + v] - BZ[v];
      const d = Math.hypot(dx, dz);
      if (d > o.maxShift) {
        X[base + v] = BX[v] + dx / d * o.maxShift;
        Z[base + v] = BZ[v] + dz / d * o.maxShift;
      }
    }
    if (world.relaxedLand && s > 1) {
      for (const v of curve) {
        const ids = grid.vertexCells.get(v);
        if (!ids || ids.some((id) => world.topIsBuilt(grid.cells[id]))) continue;
        let dx = 0, dz = 0, count = 0;
        for (const id of ids) {
          const c = grid.cells[id];
          if (world.ground(c) < s) continue;
          dx += c.cx - BX[v];
          dz += c.cz - BZ[v];
          count++;
        }
        if (!count || count === ids.length) continue;
        const t = Math.min(0.63, (s - 1) * 0.095) / count;
        X[base + v] += dx * t;
        Z[base + v] += dz * t;
      }
    }
    if (o.guardCells) {
      const occupied = grid.cells.filter((c) => solidAt(c, s) || solidAt(c, s + 1));
      const report = guardDeformation(occupied, BX, BZ, X, Z, base, o);
      api.guard.slices.push({ slice: s, ...report });
      if (report.blend < 1) api.guard.guardedSlices++;
      api.guard.minBlend = Math.min(api.guard.minBlend, report.blend);
    }
    if (splineSlice) {
      for (let e = 0; e < E; e++) {
        if (edgeOrd[e] !== 2) continue;
        const a = edgeA[e], b = edgeB[e];
        if (bDeg[a] !== 2 || bDeg[b] !== 2) continue;
        const u = bN[a * 2] === b ? bN[a * 2 + 1] : bN[a * 2];
        const w2 = bN[b * 2] === a ? bN[b * 2 + 1] : bN[b * 2];
        EMX[e * S + s] = (X[base + u] + 23 * X[base + a] + 23 * X[base + b] + X[base + w2]) / 48;
        EMZ[e * S + s] = (Z[base + u] + 23 * Z[base + a] + 23 * Z[base + b] + Z[base + w2]) / 48;
      }
    }
  }
  api.ms = +(performance.now() - t0).toFixed(1);
  lastResult.set(world, { key, api });
  return api;
}

// ../townscaper-web/REACodeRefactoring/src/build/jiangnanRoof.js
function pavilion(w, c, base, K, faces, stats, gold) {
  w.at?.(c);
  const dark = w.c(gold ? "#925328" : "#222f39"), tile = gold ? w.c("#d79c43") : K.roof;
  const brass = w.c("#e6b457"), wood = w.c("#73392b");
  const r = Math.min(...c.pts.map((p) => Math.hypot(p.x - c.cx, p.z - c.cz)));
  const height = Math.min(0.77, 0.26 + r * 0.46), extension = Math.min(0.36, 0.19 / r);
  const peak = [c.cx, base + height, c.cz];
  const point = (i, t, u) => {
    const a = c.pts[i], b = c.pts[(i + 1) % c.n], s = u * (1 + extension);
    const y = base + 0.04 + (height - 0.04) * (1 - u) ** 2 + 0.145 * u ** 4 * (2 * t - 1) ** 4;
    return [c.cx + s * (a.x + (b.x - a.x) * t - c.cx), y, c.cz + s * (a.z + (b.z - a.z) * t - c.cz)];
  };
  const lower = (p, d = 0.035) => [p[0], p[1] - d, p[2]];
  for (let i = 0; i < c.n; i++) {
    const a = c.pts[i], b = c.pts[(i + 1) % c.n];
    const m = Math.max(6, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.105));
    for (let k = 0; k < m; k++) {
      const t = k / m, v = (k + 1) / m;
      for (let j = 0; j < 6; j++) {
        const p = point(i, t, j / 6), q = point(i, v, j / 6), x = point(i, t, (j + 1) / 6), z = point(i, v, (j + 1) / 6);
        const shade = (k % 2 ? 0.96 : 1.04) * (1 - j * 0.024);
        if (j) {
          w.tri(p, q, z, UP, tile, shade);
          faces.push([p, q, z]);
        }
        w.tri(p, z, x, UP, tile, shade);
        faces.push([p, z, x]);
        if (!k) w.beam(p, x, 0.032, dark);
        if (j === 5) {
          w.beam(x, z, 0.034, dark);
          w.beam(lower(x), lower(z), 0.023, wood);
          w.quad(lower(x), lower(z), lower(q), lower(p), DOWN, wood);
          w.beam(lower(p, 0.052), lower(x, 0.052), 0.024, K.frame);
        }
      }
    }
    const corner = point(i, 0, 1);
    w.beam(corner, [corner[0] + (a.x - c.cx) * 0.06, corner[1] + 0.06, corner[2] + (a.z - c.cz) * 0.06], 0.032, dark);
    if (i % 2 === 0) hangLantern(w, corner, stats, c.id);
  }
  w.poly(c.pts.map((p) => [p.x, base, p.z]), DOWN, wood);
  w.beam(peak, [c.cx, peak[1] + 0.193, c.cz], 0.021, brass);
  w.blob(c.cx, peak[1] + 0.082, c.cz, 0.047, 0.063, brass);
  (stats.pavilions ??= []).push(c.id);
}
function hangLantern(w, anchor, stats, id) {
  const [x, y, z] = anchor, cy = y - 0.19, brass = w.c("#d89c48"), red = w.c("#d73421");
  const lights = stats.lanterns ??= [];
  if (lights.some((p2) => Math.abs(p2.y - cy) < 0.32 && Math.hypot(p2.x - x, p2.z - z) < 0.42)) return;
  lights.push({ x, y: cy, z, id });
  w.beam(anchor, [x, cy + 0.076, z], 0.012, w.c("#54291e"));
  w.beam([x, cy - 0.07, z], [x, cy - 0.165, z], 0.016, red);
  const p = (j, r, h) => [x + r * Math.cos(j * Math.PI / 6), cy + h, z + r * Math.sin(j * Math.PI / 6)];
  const rows = [[-0.087, 0.033], [-0.066, 0.034], [-0.038, 0.058], [0, 0.064], [0.038, 0.058], [0.066, 0.034], [0.087, 0.033]];
  for (let j = 0; j < 12; j++) {
    for (let k = 1; k < rows.length; k++) {
      const [a, r] = rows[k - 1], [b, s] = rows[k], cap = k === 1 || k === 6;
      const A = p(j, r, a), B = p(j + 1, r, a), C = p(j + 1, s, b), D = p(j, s, b);
      w.quad(A, B, C, D, [A[0] - x, 0, A[2] - z], cap ? brass : red, j % 2 ? 0.85 : 1.12, cap ? 0 : 0.045);
    }
  }
  w.poly(Array.from({ length: 12 }, (_, j) => p(j, 0.033, -0.087)), DOWN, brass);
}

// ../townscaper-web/REACodeRefactoring/src/build/neighbourhood.js
function basin(world, start) {
  const h = world.top(start), cells = [], seen = /* @__PURE__ */ new Set([start.id]), queue = [start];
  if (h > 1) return null;
  for (const c of queue) {
    if (h && !world.isBuilt(c, 1)) return null;
    cells.push(c);
    for (const id of c.edgeNeighbors) {
      const n = world.cells[id];
      if (!n) return null;
      if (seen.has(id)) continue;
      seen.add(id);
      if (world.top(n) === h) queue.push(n);
      else if (!world.isBuilt(n, 2) || !world.isSolid(n, 1) || world.deckAt(n, 2) === "arcade") return null;
    }
  }
  return { cells, h };
}
function switchBasin(world, start) {
  const area = basin(world, start);
  if (!area) return null;
  for (const c of area.cells) {
    world.fill(c, 1 - area.h);
    if (area.h) {
      world.finishes.delete(c.id + ":1");
      world.color[c.id] = -1;
    }
  }
  return area;
}
function clotheslines(w, world, tops, L, K, details) {
  const used = /* @__PURE__ */ new Set();
  for (const c of world.cells) {
    if (tops[c.id] !== 1 || c.n % 2) continue;
    for (let i = 0; i < c.n / 2; i++) {
      const j = i + c.n / 2, a = world.neighbor(c, i), b = world.neighbor(c, j);
      if (!a || !b || used.has(a.id) || used.has(b.id)) continue;
      const h = Math.min(tops[a.id], tops[b.id], 4);
      if (h < 3 || ![a, b].every((n) => world.isBuilt(n, h) && !world.deckAt(n, h) && world.isBuilt(n, h - 1))) continue;
      const end = (k) => {
        const p = c.pts[k], q = c.pts[(k + 1) % c.n];
        return [mix(p.x, q.x, 0.28), (h - 0.23) * L, mix(p.z, q.z, 0.28)];
      };
      const A = end(i), B = end(j), len = Math.hypot(A[0] - B[0], A[2] - B[2]);
      if (len < 0.48 || len > 1.85) continue;
      w.at?.(c);
      const P = (t, d = 0) => [mix(A[0], B[0], t), A[1] - 4 * t * (1 - t) * Math.min(0.15, len * 0.12) - d, mix(A[2], B[2], t)];
      for (let k = 0; k < 16; k++) w.beam(P(k / 16), P((k + 1) / 16), 7e-3, K.frame);
      for (const t of [0, 1]) w.beam(P(t), P(t, 0.052), 0.024, K.steel);
      const normal = [(A[2] - B[2]) / len, 0, (B[0] - A[0]) / len];
      for (let k = 0; k < 6; k++) {
        const t = 0.09 + k * 0.14, u = t + 0.105, d = k % 3 === 1 ? 0.112 : 0.079;
        const pts = [P(t), P(u), P(u - 9e-3, d), P(t + 7e-3, d)];
        const col = w.c(["#e18d65", "#fff0ce", "#84b7b9", "#c76150"][(k + c.id) % 4]);
        w.quad(...pts, normal, col);
        w.quad(...pts.reverse(), normal.map((x) => -x), col);
      }
      details.lines.push([c.id, i]);
      used.add(a.id);
      used.add(b.id);
      break;
    }
  }
}
function outfall(w, c, i, L, K, flare, rows) {
  const a = c.pts[i], b = c.pts[(i + 1) % c.n], [nx, nz] = edgeOut(c, i);
  const len = Math.hypot(a.x - b.x, a.z - b.z), r = Math.min(0.29 * len, 0.4 * L);
  const point = (x, y, d = 0) => {
    const k = rows.findIndex(([h]) => h >= y - 1e-7), [hi, f] = rows[k], [lo, g] = rows[Math.max(0, k - 1)];
    const s = hi === lo ? f : mix(g, f, (y - lo) / (hi - lo)), p = flare(a, s), q = flare(b, s), t = 0.5 + x / len;
    return [mix(p[0], q[0], t) + nx * d, y, mix(p[1], q[1], t) + nz * d];
  };
  const radius = (y) => Math.sqrt(Math.max(0, r * r - Math.max(0, y - 0.04) ** 2));
  const heights = [.../* @__PURE__ */ new Set([...rows.map((row) => row[0]), ...Array.from({ length: 10 }, (_, j) => 0.04 + r * Math.sin(j * Math.PI / 18))])].sort((a2, b2) => a2 - b2);
  const N = [nx, 0, nz], ink = w.c("#192e37");
  for (let k = 1; k < heights.length; k++) {
    const y = heights[k - 1], z = heights[k], s = radius(y), t = radius(z);
    for (const sign of [-1, 1]) {
      const x = sign * len / 2;
      w.quad(point(x, y), point(sign * s, y), point(sign * t, z), point(x, z), N, y < 0.1 ? K.stoneDark : K.stone, 0.94);
      if (y >= r + 0.04) continue;
      const p = point(sign * s, y), q = point(sign * t, z);
      w.quad(p, q, point(sign * t, z, -0.15), point(sign * s, y, -0.15), DOWN, K.stoneDark, 0.58);
      w.beam(point(sign * s, y, 0.012), point(sign * t, z, 0.012), 0.038, K.stone, k % 2 ? 1.12 : 1);
    }
    if (s > 0) w.quad(point(-s, y, -0.15), point(s, y, -0.15), point(t, z, -0.15), point(-t, z, -0.15), N, ink);
  }
  for (let j = -2; j <= 2; j++) {
    const x = j * r * 0.31;
    w.beam(point(x, 0, -0.066), point(x, 0.04 + Math.sqrt(r * r - x * x), -0.066), 0.013, K.steel);
  }
}
function* roofBlocks(world, regions, paletteOf) {
  for (const group of regions) {
    const { h } = group;
    if (h < 2) continue;
    const pending = new Set(group.cells.filter((c) => !world.deckAt?.(c, h)));
    for (const first of pending) {
      const cells = [first], style2 = paletteOf(first)?.architecture?.roofType;
      pending.delete(first);
      for (const c of cells) for (const id of c.edgeNeighbors) {
        const next = world.cells[id];
        if (pending.has(next) && paletteOf(next)?.architecture?.roofType === style2) {
          pending.delete(next);
          cells.push(next);
        }
      }
      yield { ...group, cells };
    }
  }
}

// ../townscaper-web/REACodeRefactoring/src/build/streetDetails.js
function quayStairs(w, c, i, L, K) {
  const a = c.pts[i], b = c.pts[(i + 1) % c.n], [nx, nz] = edgeOut(c, i);
  const P = (t, d, h) => [mix(a.x, b.x, t) + nx * d, h, mix(a.z, b.z, t) + nz * d];
  const steps = 7;
  const colour = w.c("#afb4ae"), run = 0.68;
  const height = (j) => L + 6e-3 - (L - 0.035) * j / steps;
  for (let j = 0; j <= steps; j++) {
    const s = 0.27 + run * j / steps, t = j === steps ? 1 : s + run / steps;
    const y = height(j);
    w.quad(P(s, 0, y), P(t, 0, y), P(t, 0.29, y), P(s, 0.29, y), UP, colour, 1.04);
    w.quad(P(s, 0.29, 0), P(t, 0.29, 0), P(t, 0.29, y), P(s, 0.29, y), [nx, 0, nz], K.stone, 0.9);
    w.quad(P(t, 0, y), P(t, 0.29, y), P(t, 0.29, 0), P(t, 0, 0), [b.x - a.x, 0, b.z - a.z], K.stone);
  }
  w.quad(P(0, 0, L + 6e-3), P(0.27, 0, L + 6e-3), P(0.27, 0.29, L + 6e-3), P(0, 0.29, L + 6e-3), UP, colour);
  for (const [t, d, u, e] of [[0, 0, 0, 0.29], [0, 0.29, 0.27, 0.29]]) {
    w.quad(P(t, d, 0), P(u, e, 0), P(u, e, L), P(t, d, L), t === u ? [a.x - b.x, 0, a.z - b.z] : [nx, 0, nz], K.stone);
    w.beam(P(t, d, L + 0.14), P(u, e, L + 0.14), 0.019, K.rail);
    w.beam(P(t, d, L), P(t, d, L + 0.14), 0.018, K.rail);
  }
  w.beam(P(0.27, 0.29, height(0) + 0.134), P(0.95, 0.29, height(steps) + 0.134), 0.018, K.rail);
  w.beam(P(0.27, -0.03, L + 0.13), P(1, -0.03, L + 0.13), 0.018, K.rail);
  for (let j = 0; j <= steps; j++) {
    const t = 0.27 + run * j / steps;
    if (j % 2 === 0 || j === steps) w.beam(P(t, 0.29, height(j)), P(t, 0.29, height(j) + 0.134), 0.016, K.rail);
    if (j % 2 === 0 || j === steps) w.beam(P(t, -0.03, L), P(t, -0.03, L + 0.13), 0.013, K.rail);
  }
}
function vault(w, c, bearings, base, floor, L, wall, K) {
  const i = bearings[0], n = c.n, at = (k) => c.pts[(i + k) % n];
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
  const far = n === 3 ? [at(2), at(2)] : n === 4 ? [at(3), at(2)] : [at(4), at(3)];
  const full = n % 2 === 0 && bearings.includes((i + n / 2) % n);
  const A = at(0), B = at(1);
  const rise = Math.min((full ? 0.84 : 1.05) * L, (base - floor) * 0.65);
  const P = (side2, t, y) => {
    const start = side2 ? B : A, end = far[side2], k = n === 6 ? side2 ? at(2) : at(5) : mid(start, end);
    const [a, b, u] = t < 0.5 ? [start, k, 2 * t] : [k, end, 2 * t - 1];
    return [mix(a.x, b.x, u), y, mix(a.z, b.z, u)];
  };
  const H = (t) => base - 0.018 - rise * (1 - Math.sqrt(Math.max(0, 1 - (full ? 2 * t - 1 : t - 1) ** 2)));
  for (let j = 0; j < 12; j++) {
    const t = j / 12, u = (j + 1) / 12;
    const a = P(0, t, H(t)), b = P(1, t, H(t)), d = P(0, u, H(u)), e = P(1, u, H(u));
    if (n === 3 && j === 11) w.tri(a, b, d, DOWN, wall, 0.7);
    else w.quad(a, b, e, d, DOWN, wall, 0.72);
    for (const side2 of [0, 1]) {
      const edge = (i + (side2 ? 1 : n - 1) + (n === 6 && j >= 6 ? side2 ? 1 : -1 : 0)) % n;
      const [x, z] = edgeOut(c, edge);
      w.quad(P(side2, t, H(t)), P(side2, u, H(u)), P(side2, u, base), P(side2, t, base), [x, 0, z], wall, 0.98);
      w.beam(P(side2, t, H(t)), P(side2, u, H(u)), 0.028, K.stone, j % 2 ? 0.98 : 1.09);
    }
  }
  if (!full && n !== 3) w.beam(P(0, 1, base - 9e-3), P(1, 1, base - 9e-3), 0.021, K.stone);
  return full ? "full" : "half";
}
function doorstep(w, point, beam, len, K) {
  const r = Math.min(0.1, len * 0.115), offset = len * 0.32;
  const disk = (x2, d, y, r2) => Array.from({ length: 10 }, (_, j) => point(x2 + r2 * Math.cos(j * Math.PI / 5), y, d + r2 * Math.sin(j * Math.PI / 5)));
  function vessel(x2, d, profile) {
    let prev;
    for (const [y, r2, col] of profile) {
      const ring = disk(x2, d, y, r2);
      if (prev) for (let j = 0; j < 10; j++) {
        const k = (j + 1) % 10, p = point(x2, 0, d);
        w.quad(prev[j], prev[k], ring[k], ring[j], [ring[j][0] - p[0], 0, ring[j][2] - p[2]], col, 0.93 + 0.09 * Math.cos(j));
      }
      prev = ring;
    }
    w.poly(prev, UP, profile.at(-1)[2]);
  }
  for (const [x2, s] of [[offset, 1], [-offset, 0.65]]) {
    const a = r * s, clay = w.c("#b66c51"), p = point(x2, a * 1.67, 0.115);
    vessel(x2, 0.115, [[8e-3, 0.51 * a, clay], [a * 0.86, a * 0.71, clay], [a, a * 0.78, w.c("#da9160")]]);
    w.blob(...p, a, a * 1.08, K.tree);
    w.blob(p[0], p[1] + a * 0.76, p[2], a * 0.83, a * 0.97, K.treeLight);
  }
  const x = -offset + Math.min(0.11, offset - 0.12), ink = w.c("#294853");
  vessel(x, 0.214, [[7e-3, 0.043, ink], [0.12, 0.043, ink], [0.125, 0.048, K.steel], [0.138, 0.044, ink]]);
  beam(x, 0.088, 0.255, 0.054, 0.012, 6e-3, w.c("#141f29"));
  beam(x, 0.068, 0.257, 0.036, 0.014, 5e-3, w.c("#f4d594"));
}

// ../townscaper-web/REACodeRefactoring/src/build/historicCities.js
function historicCities(style2) {
  function city(id, name, colors, materials, slope, overhang, window = "tall") {
    const p = style2(name, colors, materials);
    p.architecture = { roofType: id, wall: p.colors[7], roof: p.harbour.roof, trim: p.harbour.frame, slope, overhang, window, timber: false };
    return p;
  }
  return {
    paris: city("paris", "\u6CD5\u56FD \xB7 \u5DF4\u9ECE\u5965\u65AF\u66FC", "e1c9aa eadac3 e7ceb0 d8c3a6 e4d2b7 f2e2c5 d7bd9c ead8b9 f0dbb8 d5bda4 e9d9c4 dec7ad f3dfc0 e2c6a8 f3e3ce", "495968 637482 374656 d7c9b7 c8baa6 543a2e 354958 fff3db b19b83", 1.12, 0.05),
    karlsruhe: city("karlsruhe", "\u5DF4\u767B \xB7 \u65B0\u53E4\u5178\u4E3B\u4E49", "ddbd91 f1c562 dfad80 e1b99e f4dec3 d9a481 edc787 f0daad d5b999 d48d71 eaca98 d9b28e e5c790 d19d76 f4dfb5", "a65038 c46d49 793f34 c9af8a ddc49d 385548 365160 ffedcf ab7959", 0.87, 0.055),
    carcassonne: city("carcassonne", "\u6CD5\u56FD \xB7 \u5361\u5C14\u5361\u677E", "c9ae8b ccb393 d7bd98 c4a583 c5b49e cfaf89 bca07c e2c59b bca585 c19d7a d4ba93 d6bc9c c4ac8b d7b88e d5b390", "354958 536171 273644 b99e7d d0b495 613a26 2b343d e3c59c 987958", 1.36, 0.068),
    karlstejn: city("karlstejn", "\u6377\u514B \xB7 \u5C71\u57CE\u53E4\u5821", "bdb3a2 d8cdb3 b7ad9b a3927b e4d7bc cabc9e b9ae99 e9ddc6 a39687 b8aa95 cdbca3 a3998c b5a391 cec6bb d4bf9e", "354654 48586b 202f39 988975 b2a795 57372a 263743 d8cdb6 877869", 1.73, 0.075),
    bohemia: city("bohemia", "\u6CE2\u897F\u7C73\u4E9A \xB7 \u5F69\u7ED8\u8857\u5C4B", "cd795b efc36f 94b4a2 d9a7a2 f4dfb3 b35947 ddaa72 f7e6c4 81a5ac b47a79 ed996e d9b366 9ca886 d3aa9a e4c3b0", "b44a32 d1653d 783827 b49c89 c9b197 37625a 324453 fff0ce 9c5840", 1.21, 0.045, "arch"),
    edinburgh: city("edinburgh", "\u82CF\u683C\u5170 \xB7 \u7231\u4E01\u5821\u8001\u57CE", "af9271 c4ae8c 968679 a0806a b9ac94 d2be9b 9b9085 bba78a a89a83 b88d75 c6b89e b39d86 a29275 9a8171 cdb596", "424f60 566373 343b44 857e77 a1988b 553e33 273748 d8cab0 8f7e65", 1.62, 0.027),
    aberdeen: city("aberdeen", "\u82CF\u683C\u5170 \xB7 \u963F\u4F2F\u4E01\u94F6\u57CE", "a5acb0 c2c4c1 969da2 b4afa7 b3bdc4 a1a1a1 b8b6b3 bfc2c6 9ea9ab a1a9b7 aba79f b5b6bb 929ca5 c3bfba a8a6ac", "384553 515d6c 313841 8c9094 a8a9a7 293f48 2f414e f5f1de 838a91", 1.13, 0.04),
    bath: city("bath", "\u82F1\u56FD \xB7 \u5DF4\u65AF\u6392\u5C4B", "e0c599 eed5a4 d8bb91 e3cca6 d5c2a4 d9bc8b f2dcb9 e8d1aa d1b68f ebd5b2 e0c49b e6cda0 ddc6a5 e3cfb4 f0d8ac", "60646a 747778 544d46 c4b297 d0c3ab 264c43 344956 fff4dc b29874", 0.48, 0.024),
    venice: city("venice", "\u610F\u5927\u5229 \xB7 \u5A01\u5C3C\u65AF\u6CB3\u5CB8", "da9675 f1d295 e1ac89 d7937f eac9a6 e8a771 ecd6bc f5e3c4 d99e89 b96f56 e7b875 e3b581 c78b78 d5b8a3 f2cabe", "c6744b d78a61 8c4d38 b8a598 cfbdab 356762 294451 f8ebce b78465", 0.86, 0.065, "arch"),
    porto: city("porto", "\u8461\u8404\u7259 \xB7 \u6CE2\u5C14\u56FE\u6CB3\u5CB8", "5987a5 e1b052 55928b a56555 b4a2a0 df8869 dabd89 759db2 a5bfc2 b95641 cf814c d9a866 608c86 84b1c4 e8ae97", "ba5939 d47146 803b29 988d7b b2a997 28584e 294754 fcf2cf 547ea1", 0.79, 0.088, "arch")
  };
}
function historicFace(id, beam, len, L, K, entry, street, level, form) {
  if (id === "paris") {
    beam(0, L - 0.038, 0, len, 0.034, 0.026, K.frame);
    if (level === 3 || level === 5) {
      beam(0, 5e-3, 0.028, len, 0.028, 0.086, K.band);
      beam(0, 0.125, 0.065, len, 0.014, 0.014, K.roofTrim);
      const count = Math.max(3, Math.round(len / 0.085));
      for (let i = 0; i < count; i++) beam(((i + 0.5) / count - 0.5) * len, 0.028, 0.065, 9e-3, 0.098, 0.012, K.roofTrim);
    }
  } else if (id === "carcassonne") {
    beam(0, L - 0.037, 0, len, 0.027, 0.015, K.band);
  } else if (id === "karlstejn") {
    for (const side2 of [-1, 1]) for (let j = 0; j < 3; j++) {
      const width = j % 2 ? 0.078 : 0.049;
      beam(side2 * (len - width) / 2, j * L / 3, 0, width, L / 3 - 7e-3, 0.012, K.band);
    }
    if (form === "tower" || level % 3 === 0) beam(0, L - 0.05, 0, len, 0.037, 0.031, K.roofTrim);
  } else if (id === "bohemia") {
    beam(0, L - 0.046, 0, len, 0.026, 0.029, K.frame);
    beam(0, L - 0.068, 0, len, 0.013, 0.016, K.band);
    for (const side2 of [-1, 1]) {
      const x = side2 * (len - 0.052) / 2;
      beam(x, 0, 0, 0.038, L, 0.014, K.frame);
      for (let j = 0; j < 4; j++) beam(x, 0.045 + j * 0.1, 0.014, 0.054, 0.038, 6e-3, K.frame);
    }
  } else if (id === "edinburgh") {
    for (const side2 of [-1, 1]) for (let i = 0; i < 4; i++) {
      const width = i % 2 ? 0.055 : 0.092;
      beam(side2 * (len - width) / 2, i * L / 4, 1e-3, width, L / 4 - 6e-3, 0.014, K.band);
    }
    beam(0, L - 0.034, 0, len, 0.026, 0.019, K.band);
  } else if (id === "aberdeen") {
    for (let i = 1; i <= 4; i++) beam(0, i * L / 5, 0, len, 4e-3, 3e-3, K.band);
    beam(0, L - 0.045, 0, len, 0.035, 0.027, K.band);
    beam(0, L - 0.016, 0, len, 0.013, 0.034, K.frame);
  } else if (id === "bath" || id === "karlsruhe") {
    for (const side2 of [-1, 1]) {
      const x = side2 * (len - 0.074) / 2;
      beam(x, 0, 0, 0.052, L - 0.05, 0.029, K.frame);
      beam(x, L - 0.095, 0, 0.082, 0.032, 0.043, K.frame);
      beam(x, 5e-3, 0, 0.072, 0.033, 0.038, K.band);
    }
    beam(0, L - 0.065, 0, len, 0.038, 0.041, K.band);
    beam(0, L - 0.03, 0, len, 0.03, 0.055, K.frame);
    if (entry) {
      for (const side2 of [-1, 1]) beam(side2 * 0.106, 0, 0, 0.028, 0.298, 0.049, K.frame);
      beam(0, 0.29, 0, 0.275, 0.032, 0.063, K.frame);
    }
  } else if (id === "venice") {
    beam(0, L - 0.044, 0, len, 0.036, 0.032, K.frame);
    beam(0, L - 0.059, 0, len, 0.014, 0.019, K.band);
    if (level === 2) beam(0, 4e-3, 0, len, 0.026, 0.024, K.frame);
    if (form === "tower") {
      for (const side2 of [-1, 1]) beam(side2 * (len - 0.055) / 2, 0, 0, 0.041, L, 0.018, K.frame);
      beam(0, L - 0.088, 0, len, 0.024, 0.045, K.frame);
    }
    if (form === "corner" || form === "end") {
      for (const side2 of [-1, 1]) beam(side2 * (len - 0.042) / 2, 0, 0, 0.034, L, 0.013, K.band);
    }
    if (level === 3 && !entry && len > 0.48) {
      const width = Math.min(len * 0.83, 0.62);
      beam(0, 0.085, 0, width, 0.029, 0.098, K.frame);
      beam(0, 0.187, 0.082, width, 0.018, 0.021, K.frame);
      for (let j = 0; j <= 8; j++) beam(width * (j / 8 - 0.5), 0.11, 0.085, 0.014, 0.079, 0.014, K.frame);
      for (const side2 of [-1, 1]) beam(side2 * width / 2, 0.187, 0, 0.014, 0.018, 0.098, K.frame);
    }
  } else if (id === "porto") {
    const tiles = Math.max(3, Math.round(len / 0.076));
    for (const y of [0.055, L - 0.066]) {
      beam(0, y, 0, len, 0.047, 5e-3, K.frame);
      for (let j = 0; j < tiles; j++) beam((j + 0.5) * len / tiles - len / 2, y + 7e-3, 5e-3, 0.033, 0.032, 2e-3, K.band);
    }
    if (!street && level > 2 && len > 0.49) {
      const width = len * 0.76;
      beam(0, 0.084, 0, width, 0.031, 0.136, K.frame);
      for (const y of [0.125, 0.227]) beam(0, y, 0.124, width, 0.013, 0.012, K.rail);
      for (let i = 0; i <= 8; i++) beam(width * (i / 8 - 0.5), 0.112, 0.126, 9e-3, 0.119, 9e-3, K.rail);
      for (const side2 of [-1, 1]) beam(side2 * width * 0.5, 0.227, 0, 0.013, 0.013, 0.136, K.rail);
    }
  } else return false;
  return true;
}
function crowSteps(w, a, b, mid, base, nx, nz, wall, K, stack) {
  const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
  const count = Math.max(3, Math.min(6, Math.round(len / 0.19)));
  const point = (t, y, d) => [a.x + dx * t + nx * d, y, a.z + dz * t + nz * d];
  const out = [nx, 0, nz], up = [0, 1, 0];
  for (let i = 0; i < 2 * count; i++) {
    const t = i / (2 * count), u = (i + 1) / (2 * count);
    const step2 = Math.min(i + 1, 2 * count - i);
    const y = base + (mid.y - base) * step2 / count + 0.046;
    const low2 = base + (mid.y - base) * (step2 - 1) / count - 0.028;
    for (const d of [-0.036, 0.046]) w.quad(point(t, low2, d), point(u, low2, d), point(u, y, d), point(t, y, d), d < 0 ? [-nx, 0, -nz] : out, wall);
    for (const v of [t, u]) w.quad(point(v, low2, -0.036), point(v, low2, 0.046), point(v, y, 0.046), point(v, y, -0.036), [dx * (v === t ? -1 : 1), 0, dz * (v === t ? -1 : 1)], wall);
    w.quad(point(t, y, -0.036), point(u, y, -0.036), point(u, y, 0.046), point(t, y, 0.046), up, K.band);
    w.beam(point(t, y, 5e-3), point(u, y, 5e-3), 0.022, K.band);
  }
  if (stack) {
    const [x, y, z] = point(0.5, mid.y + 0.03, 0);
    w.box(x, y, z, 0.132, 0.145, 0.132, wall);
    w.box(x, y + 0.134, z, 0.16, 0.032, 0.16, K.band);
    for (const d of [-0.033, 0.033]) w.box(x + d, y + 0.166, z, 0.044, 0.058, 0.044, K.roofTrim);
  }
}
function unitForm(world, c, h) {
  const joined = [];
  for (let i = 0; i < c.n; i++) {
    const n = world.neighbor(c, i);
    if (n && world.isBuilt(n, h) && !world.deckAt?.(n, h)) joined.push(i);
  }
  if (!joined.length) return h >= 4 ? "tower" : "detached";
  if (joined.length === 1) return "end";
  if (joined.length === 2) return joined[1] - joined[0] === c.n / 2 ? "row" : "corner";
  return "court";
}
function cityWindows(id, form, len, lv) {
  if (id === "carcassonne") return len > 0.31 ? [[0.5, 0.035, 0.132]] : [];
  if (id === "karlstejn") return form === "tower" || len < 0.55 ? [[0.5, 0.043, 0.155]] : [[0.35, 0.056, 0.135], [0.65, 0.056, 0.135]];
  if (id === "bohemia") return len > 0.48 ? [[0.27, 0.081, 0.125], [0.73, 0.081, 0.125]] : [[0.5, 0.09, 0.128]];
  if (!["karlsruhe", "venice", "edinburgh", "aberdeen", "porto", "bath"].includes(id)) return null;
  const wide = len > 0.665, paired = len > 0.465;
  let count = 1;
  if (id === "venice" && lv === 3 && wide) count = 3;
  else if (paired && (id === "bath" || id === "karlsruhe" || id === "aberdeen" || form === "row" || form === "court" || form === "end")) count = 2;
  if (form === "tower" && id !== "bath") count = 1;
  const width = count === 3 ? 0.071 : count === 2 ? 0.081 : 0.094;
  const height = form === "tower" ? 0.177 : id === "venice" && lv === 3 ? 0.156 : id === "bath" || id === "karlsruhe" ? 0.168 : 0.134;
  return (count === 3 ? [0.196, 0.5, 0.804] : count === 2 ? [0.27, 0.73] : [0.5]).map((t) => [t, width, height]);
}
function scrollGable(w, P, base, rise, normal, wall, K) {
  const height = (t) => base + 0.042 + rise * (1.09 * Math.exp(-((t - 0.5) ** 2) / 0.055) + 0.08 * Math.cos(4 * Math.PI * t));
  for (let j = 0; j < 20; j++) {
    const u = j / 20, v = (j + 1) / 20;
    const a = P(u, height(u), 0.061), b = P(v, height(v), 0.061);
    w.quad(P(u, base - 0.014, 0.061), P(v, base - 0.014, 0.061), b, a, normal, wall);
    w.beam(a, b, 0.029, K.frame);
    w.quad(a, b, P(v, height(v), -0.018), P(u, height(u), -0.018), [0, 1, 0], K.frame);
  }
  w.beam(P(0, base, 0.06), P(1, base, 0.06), 0.035, K.frame);
  for (const t of [0.06, 0.5, 0.94]) {
    const [x, y, z] = P(t, height(t), 0.06);
    w.box(x, y, z, 0.036, 0.06, 0.036, K.frame);
  }
}

// ../townscaper-web/REACodeRefactoring/src/build/harbourStyle.js
function style(name, swatches, materials) {
  const [roof, roofAlt, roofTrim, paving, pavingAlt, door, glass, frame, band] = materials.split(" ").map((s) => "#" + s);
  return { name, colors: swatches.split(" ").map((s) => "#" + s), harbour: { roof, roofAlt, roofTrim, paving, pavingAlt, door, glass, frame, band } };
}
var harbours = {
  nyhavn: style("\u54E5\u672C\u54C8\u6839 \xB7 \u5F69\u6E2F", "d65846 f3be51 9fbb83 5496bd 947c99 ed9167 d9b286 f8e4b5 76989f bd4142 df783f e0a548 49ac9f 97c5d9 e48c87", "ee8751 d96540 873d34 b99f90 cbb9a3 215765 315061 fff2d1 b65948"),
  jiangnan: {
    ...style("\u6C5F\u5357\u6C34\u4E61 \xB7 \u7C89\u5899\u9EDB\u74E6", "e5dfd0 d4d3c6 e2ded1 c9cfc9 d6d1c4 ece3cd d4cbb7 f1ecde d2d6ca dcd6c6 dccbb4 e0dacb c4cec8 d5dbd3 e7dacc", "35444a 4b5959 252f35 898881 a8a69a 624b3d 34494e 765741 4f3c35"),
    architecture: { roofType: "jiangnan", wall: "#f1ecde", roof: "#35444a", trim: "#765741", slope: 0.94, overhang: 0.14, window: "lattice", timber: true }
  },
  ...historicCities(style),
  stockholm: style("\u65AF\u5FB7\u54E5\u5C14\u6469 \xB7 \u8D6D\u91D1", "b95139 deb04d 98aa87 6d8692 a3796e e8996b d7b58c f5dda5 838e95 973c37 c16d38 e4be68 679289 9fb4bb d79272", "a34e3b c76643 693730 ab9989 bda795 34584a 35444d f9e6bd 83473e"),
  aarhus: style("\u5965\u5C14\u80E1\u65AF \xB7 \u6D45\u6E7E", "df8073 f3ce75 acc48e 84b9cc a197be edac8e d5bda6 f9ebca 96afb7 b54846 dc8549 d7be82 72c5b0 b2d2e8 efb4b0", "e99065 f4a96a 965147 c8b6a3 dac4ad 527471 415664 fdf3de b46450"),
  north: { ...style("\u5FB7\u56FD\u5317\u90E8 \xB7 \u7816\u6E2F", "b84c3b d99450 7b9d8c 437c91 79637a c96c4d cba687 f2dbaf 667786 953e37 b45534 b28a57 3e8c85 8bb7c2 bf7863", "804637 a95338 543832 938981 b09d8b 284c41 2c454f f1e3c6 793933"), architecture: { roofType: "north", wall: "#b84c3b", roof: "#804637", trim: "#f1e3c6", slope: 1.56, overhang: 0.029, window: "tall", timber: false } }
};
function mountStyles(select, apply) {
  select.add(new Option("\u539F\u6709\u914D\u8272", ""));
  for (const [key, p] of Object.entries(harbours)) select.add(new Option(p.name, key));
  select.onchange = () => apply(select.value);
}
function facadeKind(c, lv, sig) {
  return Math.floor(hash01(c.id * 8317 + sig * 31 + lv * 179) * 9);
}
function streetFace(w, c, i, y, L, K, kind, entry, street, architecture, level, form, furnish = false) {
  const a = c.pts[i], b = c.pts[(i + 1) % c.n], len = Math.hypot(b.x - a.x, b.z - a.z);
  const [nx, nz] = edgeOut(c, i), dx = (b.x - a.x) / len, dz = (b.z - a.z) / len;
  const point = (x, h, d) => [(a.x + b.x) / 2 + x * dx + d * nx, y + h, (a.z + b.z) / 2 + x * dz + d * nz];
  const out = [nx, 0, nz];
  function beam(x, h, d, width, height, depth, color) {
    const l = x - width / 2, r = x + width / 2, k = h + height, f = d + depth;
    const A = point(l, h, f), B = point(r, h, f), C = point(r, k, f), D = point(l, k, f);
    w.quad(A, B, C, D, out, color);
    w.quad(D, C, point(r, k, d), point(l, k, d), UP, color, 1.09);
    w.quad(A, D, point(l, k, d), point(l, h, d), [-dx, 0, -dz], color, 0.8);
    w.quad(B, C, point(r, k, d), point(r, h, d), [dx, 0, dz], color, 0.8);
  }
  if (furnish) doorstep(w, point, beam, len, K);
  if (architecture?.timber) {
    for (const x of [-1, 1]) beam(x * (len / 2 - 0.013), 0, 0, 0.026, L, 0.022, K.frame);
    beam(0, L - 0.062, 0, len, 0.045, 0.032, K.frame);
    if (len > 0.42) for (const s of [-1, 1]) {
      const x = s * (len / 2 - 0.022);
      w.quad(point(x, L - 0.17, 0.023), point(x, L - 0.13, 0.023), point(x - s * 0.087, L - 0.05, 0.023), point(x - s * 0.127, L - 0.05, 0.023), out, K.frame);
    }
  }
  if (historicFace(architecture?.roofType, beam, len, L, K, entry, street, level, form)) return;
  const profile = Math.floor(kind / 3);
  if (profile === 0) beam(0, L - 0.043, 0, len, 0.027, 0.016, K.frame);
  if (profile === 1) {
    beam(0, L - 0.064, 0, len, 0.021, 0.018, K.roofTrim);
    beam(0, L - 0.035, 0, len, 0.025, 0.026, K.frame);
  }
  if (profile === 2) {
    beam(0, L - 0.034, 0, len, 0.025, 0.025, K.stone);
    for (let j = -1; j <= 1; j++) beam(j * len * 0.31, L - 0.072, 0, 0.024, 0.038, 0.021, K.stone);
  }
  if (!entry && kind % 3 === 1) beam(0, 0.052, 0, len, 0.015, 0.012, K.stone);
  if (!entry && kind % 3 === 2) beam(0, 0.062, 0, len, 0.026, 0.017, K.frame);
  if (!street || len < 0.42) return;
  const seed = hash01(c.id * 73 + i * 271);
  if (entry) {
    beam(0, 9e-3, 0, 0.23, 0.022, 0.105, K.stone);
    beam(0, 0.031, 0, 0.19, 0.019, 0.063, K.frame);
    beam(0.033, 0.13, 0.015, 0.014, 0.014, 0.01, w.c("#e3af52"));
    const x = -len * 0.31;
    beam(x, 0.255, 0, 0.018, 0.035, 0.067, K.steel);
    const lamp = (r, d, color, glow) => w.poly(Array.from({ length: 8 }, (_, j) => point(x + r * Math.cos(j * Math.PI / 4), 0.27 + r * Math.sin(j * Math.PI / 4), d)), out, color, 1, glow);
    lamp(0.052, 0.069, K.steel, 0);
    lamp(0.041, 0.071, w.c("#ffe4a3"), 1);
  } else if (seed < 0.2 && len > 0.55) {
    for (const x of [-0.125, 0.125]) beam(x, 9e-3, 0.07, 0.021, 0.086, 0.068, K.steel);
    for (const d of [0.058, 0.1, 0.142]) beam(0, 0.095, d, 0.36, 0.015, 0.037, K.door);
    beam(0, 0.123, 0.052, 0.36, 0.038, 0.015, K.door);
    for (const x of [-0.13, 0.13]) beam(x, 0.085, 0.053, 0.014, 0.073, 0.014, K.steel);
  } else if (seed < 0.39) {
    const x = len * 0.28;
    const loop = (height, radius, offset = 0) => Array.from({ length: 9 }, (_, i2) => {
      const angle = i2 * Math.PI * 2 / 9 + offset;
      return point(x + radius * Math.cos(angle), height, 0.115 + radius * Math.sin(angle));
    });
    let lower = loop(9e-3, 0.05);
    const ring = (h, r, color, offset = 0) => {
      const upper = loop(h, r, offset);
      for (let j = 0; j < 9; j++) {
        const k = (j + 1) % 9, A = lower[j], B = lower[k], C = upper[k], D = upper[j];
        const center = point(x, h, 0.115);
        const normal = [A[0] - center[0], 0.035, A[2] - center[2]];
        w.tri(A, B, D, normal, color, 0.96);
        w.tri(B, C, D, normal, color, 1.02);
      }
      lower = upper;
    };
    ring(0.091, 0.072, K.roofTrim);
    ring(0.11, 0.073, K.roof);
    ring(0.144, 0.097, K.tree, 0.25);
    ring(0.193, 0.089, K.treeLight);
    ring(0.232, 0.06, K.treeLight, 0.25);
    ring(0.247, 0.02, K.treeLight);
    w.poly(lower, UP, K.treeLight);
  }
}
function pave(w, c, y, pc) {
  if (c.n === 4) {
    const [a, b, d, e] = c.pts;
    const at2 = (u, v) => [
      (1 - v) * (a.x + (b.x - a.x) * u) + v * (e.x + (d.x - e.x) * u),
      y,
      (1 - v) * (a.z + (b.z - a.z) * u) + v * (e.z + (d.z - e.z) * u)
    ];
    for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
      const u = col / 4 + 5e-3, v = row / 4 + 5e-3;
      w.quad(at2(u, v), at2(u + 0.24, v), at2(u + 0.24, v + 0.24), at2(u, v + 0.24), UP, pc, 0.82 + 0.29 * hash01(c.id * 53 + row * 7 + col));
    }
    return;
  }
  const center = { x: c.cx, z: c.cz };
  const at = (a, b, t, r) => [center.x + r * (a.x + (b.x - a.x) * t - center.x), y, center.z + r * (a.z + (b.z - a.z) * t - center.z)];
  for (let i = 0; i < c.n; i++) {
    const a = c.pts[i], b = c.pts[(i + 1) % c.n];
    for (let row = 0; row < 2; row++) {
      const n = row ? 3 : 1;
      for (let j = 0; j < n; j++) {
        const s = (j + 0.018) / n, t = (j + 0.982) / n, r = row ? 0.51 : 0.01, R = row ? 0.974 : 0.49;
        w.quad(at(a, b, s, r), at(a, b, t, r), at(a, b, t, R), at(a, b, s, R), UP, pc, 0.9 + 0.19 * hash01(c.id * 53 + i * 13 + row * 7 + j));
      }
    }
  }
}

// ../townscaper-web/REACodeRefactoring/src/build/carcassonne.js
function workshopLot(c) {
  const x = c.cx / 1.14, z = c.cz / 0.86, r = Math.hypot(x, z);
  if (r > 10) return "water";
  if (Math.abs(x) < 0.68) return Math.abs(r - 6) < 0.65 ? "innerGate" : Math.abs(r - 8.6) < 0.7 ? "outerGate" : "street";
  for (const [ring, radius] of [["inner", 6], ["outer", 8.6]]) {
    if (Math.abs(r - radius) > 0.65) continue;
    const a = Math.atan2(x, z) * 6 / Math.PI;
    return ring + (Math.abs(a - Math.round(a)) < 0.17 ? "Tower" : "Wall");
  }
  if (r > 5 || Math.abs(z) < 0.65) return "street";
  return x < -1.4 && z < -1 ? "keep" : "village";
}
function fortress(world, seed) {
  const levels = { innerWall: 4, outerWall: 3, innerGate: 5, outerGate: 4, innerTower: 7, outerTower: 5, keep: 6 };
  for (const c of world.cells) {
    const key = c.lot ?? workshopLot(c);
    if (key === "water") continue;
    const t = hash01(c.id + seed * 739);
    const h = key === "village" ? 2 + Math.floor(2 * t) : levels[key] || 1;
    world.fill(c, h);
    world.color[c.id] = Math.floor(15 * t);
    if (key.endsWith("Gate")) for (const lv of [2, 3]) world.setSolid(c, lv, false);
    if (/Wall|Gate/.test(key)) world.decks?.set(c.id + ":" + h, "battlement");
    if (key === "village") for (let lv = 1; lv <= h; lv++)
      world.finishes?.set(c.id + ":" + lv, { id: "bohemia", palette: harbours.bohemia, color: [7, 4, 6, 14][c.id % 4] });
  }
}
function drawTurret(w, c, base, K, faces) {
  w.at?.(c);
  const radius = Math.min(...c.pts.map((p) => Math.hypot(p.x - c.cx, p.z - c.cz))) * 1.13;
  const ring = (r, y) => Array.from({ length: 16 }, (_, i) => [c.cx + radius * r * Math.sin(i * Math.PI / 8), base + y, c.cz + radius * r * Math.cos(i * Math.PI / 8)]);
  const top = radius * 1.86;
  let low2 = c.pts.map((p) => [p.x, base, p.z]);
  w.poly(low2, UP, K.stone);
  low2 = ring(1, 0);
  for (const [r, h, color] of [[1.04, 0.095, K.band], [1.19, 0.142, K.roofTrim], [1.16, 0.2, K.roof], [0.08, top, K.roof], [0, top + 0.13, K.band]]) {
    const high2 = ring(r, h);
    for (let i = 0; i < 16; i++) {
      const j = (i + 1) % 16, n = [Math.sin((i + 0.5) * Math.PI / 8), 0.53, Math.cos((i + 0.5) * Math.PI / 8)];
      const a = [low2[i], low2[j], high2[i]], b = [low2[j], high2[j], high2[i]];
      w.tri(...a, n, color);
      faces.push(a);
      if (r) {
        w.tri(...b, n, color);
        faces.push(b);
      }
    }
    low2 = high2;
  }
}

// ../townscaper-web/REACodeRefactoring/src/build/WFCBuildingBuilder.js
var recipes = {
  carcassonne: { radius: 4, pitch: 1, colors: [1, 4, 6], towers: 1 },
  karlsruhe: { radius: 4, pitch: 1, colors: [1, 2, 4, 7], towers: 1 },
  bohemia: { radius: 3, pitch: 0.71, colors: [1, 3, 0, 4, 2, 5, 6, 8], towers: 1 },
  edinburgh: { radius: 4, pitch: 0.87, colors: [7, 1, 2, 6, 9, 4, 10, 13, 5], towers: 1 },
  venice: { radius: 3, pitch: 0.88, colors: [7, 4, 2, 5, 9, 0, 1, 8], towers: 1 },
  morris: { radius: 3, pitch: 1.03, colors: [7, 12, 5, 1, 3, 0], towers: 1 },
  apostles: { radius: 2, pitch: 0.79, colors: [7, 6, 10, 8], towers: 0 },
  oldCity: { radius: 3, pitch: 0.92, colors: [7, 11, 6, 9], towers: 1 }
};
function random(seed) {
  let n = seed >>> 0;
  return () => (n = Math.imul(n, 1664525) + 1013904223 >>> 0) / 4294967296;
}
function parcels(radius, seed) {
  const cells = [], edges = /* @__PURE__ */ new Map(), rng = random(seed), points = /* @__PURE__ */ new Map();
  function point(x, z) {
    const key = Math.round(x * 1e3) + "," + Math.round(z * 1e3);
    if (!points.has(key)) points.set(key, { key, x: x + 0.13 * (rng() - 0.5), z: z + 0.13 * (rng() - 0.5) });
    return points.get(key);
  }
  for (let q = -radius; q <= radius; q++) for (let r = -radius; r <= radius; r++) {
    const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
    if (ring > radius) continue;
    const x = Math.sqrt(3) * (q + r / 2), z = 1.5 * r;
    const v = Array.from({ length: 6 }, (_, i) => point(x + Math.sin(Math.PI * i / 3), z + Math.cos(Math.PI * i / 3)));
    const mode = (q - r + radius * 3) % 3;
    const faces = mode === 0 ? [v] : mode === 1 ? [v.slice(0, 4), [v[3], v[4], v[5], v[0]]] : [[v[0], v[1], v[2]], [v[2], v[3], v[4]], [v[4], v[5], v[0]], [v[0], v[2], v[4]]];
    for (const pts of faces) {
      const id = cells.length, neighbors = [];
      cells.push({ id, q, r, ring, pts, neighbors });
      pts.forEach((a, i) => {
        const k = [a.key, pts[(i + 1) % pts.length].key].sort().join("|");
        if (edges.has(k)) {
          const j = edges.get(k);
          neighbors.push(j);
          cells[j].neighbors.push(id);
        } else edges.set(k, id);
      });
    }
  }
  return cells;
}
function compatible(a, b) {
  return !a || !b || Math.abs(a - b) <= 1;
}
function solve(cells, domains, seed, relation = compatible) {
  const rng = random(seed);
  let budget = 2e3;
  function collapse2(d, queue) {
    if (--budget < 0 || d.some((v) => !v.length)) return null;
    while (queue.length) {
      const i2 = queue.pop();
      for (const j of cells[i2].neighbors) {
        const ok = d[j].filter((b) => d[i2].some((a) => relation(a, b)));
        if (!ok.length) return null;
        if (ok.length !== d[j].length) {
          d[j] = ok;
          queue.push(j);
        }
      }
    }
    let min = Infinity, ties = [];
    d.forEach((v, i2) => {
      if (v.length < 2 || v.length > min) return;
      if (v.length < min) {
        min = v.length;
        ties = [];
      }
      ties.push(i2);
    });
    if (!ties.length) return d.map((v) => v[0]);
    const i = ties[Math.floor(rng() * ties.length)], choices = d[i].slice();
    while (choices.length) {
      const next = d.slice();
      next[i] = choices.splice(Math.floor(rng() * choices.length), 1);
      const result = collapse2(next, [i]);
      if (result) return result;
    }
    return null;
  }
  return collapse2(domains.slice(), cells.map((c) => c.id));
}
function inside(pts, x, z) {
  return pts.every((a, i) => {
    const b = pts[(i + 1) % pts.length];
    return (b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x) <= 1e-8;
  });
}
function WFCBuildingBuilder({ recipe = "morris", seed = 19, plots, grid, allowed, radius = recipes[recipe].radius, pitch = recipes[recipe].pitch }) {
  const { colors, towers } = recipes[recipe];
  const cells = parcels(radius, seed);
  const domains = cells.map(({ q, r, ring }) => {
    if (recipe === "edinburgh") {
      if (ring === radius || r === 0 || Math.abs(r) === 2 && q % 2 === 0) return [0];
      if (q === -3 && r === 1) return [3];
      return Math.abs(r) === 1 ? [2, 3] : [1, 2];
    }
    if (recipe === "venice") {
      if (ring === radius || ring === 0 || r === 0) return [0];
      if (q === 0 && r === 1 - radius) return [3];
      return [1, 2];
    }
    if (ring === radius || ring < radius - 1 || r === 0) return [0];
    if (towers && q === 0 && r === 1 - radius) return [3];
    return [1, 2];
  });
  const tiles = solve(cells, domains, seed);
  if (!tiles) throw Error("WFC: no compatible parcels");
  const shapes = { 3: 0, 4: 0, 6: 0 }, columns = [];
  for (const cell of grid.cells) {
    if (!allowed(cell)) continue;
    const { cx: x, cz: z } = cell;
    let chosen;
    for (const [px, pz] of plots) {
      const u = (x - px) / pitch, v = (z - pz) / pitch;
      if (Math.hypot(u, v) > radius * 2 + 1) continue;
      const p = cells.find((c) => inside(c.pts, u, v));
      if (!p) continue;
      shapes[p.pts.length]++;
      const gate = p.r === 0 && p.ring === radius - 1;
      chosen = {
        cell,
        level: 1 + tiles[p.id],
        gate,
        color: colors[Math.abs(p.q * 7 + p.r * 3 + seed + Math.round(px)) % colors.length]
      };
      break;
    }
    if (chosen) columns.push(chosen);
  }
  return { columns, shapes };
}

// ../townscaper-web/REACodeRefactoring/src/build/karlsruhe.js
var step = Math.PI / 16;
function fanLot(c) {
  if (c.lot) return c.lot;
  const x = c.cx, z = c.cz + 6, r = Math.hypot(x, z), angle = Math.atan2(x, z);
  const ray = Math.round(angle / step), gap = Math.abs(Math.sin(angle - ray * step) * r);
  const town = z >= 4 && z < 19.6 && Math.abs(x) < 15.4 && Math.abs(x) < z + 1.65;
  const land = town || r < 9.6 || z < 1 && r < 11.8;
  if (!land) return "water";
  if (Math.abs(x) < 0.48 && Math.abs(z) < 0.5) return "tower";
  if (Math.abs(z - 1.35) < 0.55 && Math.abs(x) < 3.55 || z > 1.2 && z < 3.9 && Math.abs(Math.abs(x) - 2.9 - 0.46 * (z - 1)) < 0.43) return "palace";
  if (z < 0 || Math.abs(angle) > Math.PI * 0.32) {
    return "park";
  }
  if (z > 13.1 && z < 16.9 && Math.abs(x) < 1.42) return "market";
  if (z > 14.05 && z < 15.95 && Math.abs(Math.abs(x) - 2.04) < 0.61) return x < 0 ? "hall" : "church";
  if (r < 6.65) return r < 3.15 ? "walk" : "lawn";
  if (!town) return "park";
  if (gap < (ray === 0 ? 0.64 : 0.48) || Math.abs(r - 8.95) < 0.47 || Math.abs(z - 12.85) < 0.51 || Math.abs(z - 17.32) < 0.46) return "street";
  if (r < 7.95 || r < 10.18 || gap < 1.14 || Math.abs(z - 12.85) < 1.26 || Math.abs(z - 17.32) < 1.19) return "row";
  return "court";
}
function karlsruhe(world, seed) {
  const rows = world.cells.filter((c) => ["row", "wedge"].includes(c.lot));
  const ids = new Map(rows.map((c, i) => [c.id, i]));
  const graph = rows.map((c, id) => ({ id, neighbors: Array.from(c.edgeNeighbors, (n) => ids.get(n)).filter(Number.isInteger) }));
  const heights = solve(graph, rows.map(() => [3, 4]), seed, (a, b) => a === b);
  for (const c of world.cells) {
    const lot = fanLot(c);
    if (lot === "water") continue;
    let h = 1, color = 7;
    if (["row", "wedge", "villa"].includes(lot)) {
      const z = c.cz + 6, band = Math.floor(Math.hypot(c.cx, z) / 1.72);
      const sector = Math.floor(Math.atan2(c.cx, z) / step);
      const t = hash01(2e3 + sector * 79 + band * 17 + seed);
      h = lot === "villa" ? 2 : ids.has(c.id) ? heights[ids.get(c.id)] : hash01(873 + sector * 233 + seed * 31 + (z > 13 ? 43 : 0)) > 0.72 ? 4 : 3;
      color = Math.floor(t * 15);
    }
    if (lot === "pavilion") {
      h = 5;
      color = 1;
    }
    if (lot === "palace") {
      h = 4;
      color = 1;
    }
    if (lot === "tower") {
      h = 7;
      color = 1;
    }
    if (lot === "hall" || lot === "church") {
      h = 4;
      color = lot === "hall" ? 9 : 4;
    }
    world.fill(c, h);
    world.color[c.id] = color;
  }
}
function fanGround(w, c, L) {
  const lot = fanLot(c), y = L + 8e-3;
  const green = lot === "park" || lot === "lawn" || lot === "court";
  const pc = w.c(green ? lot === "park" ? "#719456" : "#9db873" : lot === "street" ? "#b6a38b" : "#e0cfa9");
  w.poly(c.pts.map((p) => [p.x, y, p.z]), UP, pc, 0.93 + 0.1 * hash01(c.id * 53));
  const r = Math.hypot(c.cx, c.cz + 6), angle = Math.atan2(c.cx, c.cz + 6);
  const offset = Math.abs(r * Math.sin(angle - Math.round(angle / step) * step));
  if (lot === "park" && offset > 0.32 && Math.abs(r - 7.4) > 0.38 && r > 2.2 && hash01(c.id * 29) < 0.88) {
    const x = c.cx, z = c.cz, r2 = 0.16 + hash01(c.id) * 0.135;
    w.box(x, y, z, 0.038, 0.23, 0.038, w.c("#624533"));
    const leaf = w.c(hash01(c.id * 17) < 0.5 ? "#416e47" : "#537f46");
    const ring = Array.from({ length: 6 }, (_, i) => [x + r2 * Math.cos(i * Math.PI / 3), y + 0.26, z + r2 * Math.sin(i * Math.PI / 3)]);
    for (let i = 0; i < 6; i++) {
      const a = ring[i], b = ring[(i + 1) % 6], n = [a[0] - x, r2, a[2] - z];
      w.tri(a, b, [x, y + 0.26 + r2 * 1.42, z], n, leaf, 0.83 + 0.04 * i);
      w.tri(a, b, [x, y + 0.115, z], [n[0], -r2, n[2]], leaf, 0.7);
    }
  }
}
function fanLandmarks(w, world, L, stats) {
  const nearest = (x, z) => world.cells.reduce((a, b) => Math.hypot(a.cx - x, a.cz - z) < Math.hypot(b.cx - x, b.cz - z) ? a : b);
  const stone = w.c("#e0bc91"), rust = w.c("#af593d"), copper = w.c("#4a7169");
  const path = w.c("#ead3a9");
  w.at?.(nearest(0, -6));
  const polar = (a, r, d = 0) => [Math.sin(a) * r + Math.cos(a) * d, L + 0.022, Math.cos(a) * r - 6 - Math.sin(a) * d];
  for (let i = -15; i <= 16; i++) {
    const a = i * step, end = Math.abs(i) <= 4 ? 6.9 : Math.cos(a) < 0 ? 11.3 : 9.1;
    const width = Math.abs(i) <= 4 ? 0.18 : 0.124;
    w.quad(polar(a, 1, -width), polar(a, end, -width), polar(a, end, width), polar(a, 1, width), UP, path);
  }
  for (let i = -64; i < 64; i++) {
    const a = i * step / 4, b = a + step / 4;
    if (i >= -16 && i < 16) continue;
    w.quad(polar(a, 7.24), polar(b, 7.24), polar(b, 7.56), polar(a, 7.56), UP, path);
  }
  const pyramid = nearest(0, 9);
  if (world.top(pyramid) === 1) {
    w.at?.(pyramid);
    w.box(0, L + 0.011, 9, 0.92, 0.055, 0.92, rust);
    const faces = [];
    for (let i = 0; i < 4; i++) {
      const p = (j) => [[0.4, 0.4], [-0.4, 0.4], [-0.4, -0.4], [0.4, -0.4]][j % 4];
      const [x, z] = p(i), [u, v] = p(i + 1);
      const face = [[x, L + 0.065, z + 9], [u, L + 0.065, v + 9], [0, L + 0.98, 9]];
      w.tri(...face, [x + u, 0.35, z + v], rust);
      faces.push(face);
    }
    stats.faces?.set(pyramid.id, faces);
  }
  const tower = world.cells.find((c) => c.lot === "tower") ?? nearest(0, -6);
  if (world.top(tower) === 7) {
    w.at?.(tower);
    const faces = [], base = 7 * L;
    let low2;
    for (const [r, h] of [[0.61, 0], [0.65, 0.12], [0.49, 0.36], [0.32, 0.51], [0.19, 0.56], [0.19, 0.88], [0.24, 0.95], [0, 1.32]]) {
      const ring = Array.from({ length: 8 }, (_, i) => [r * Math.cos(i * Math.PI / 4), base + h, -6 + r * Math.sin(i * Math.PI / 4)]);
      if (low2) for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8, n = [Math.cos((i + 0.5) * Math.PI / 4), 0.52, Math.sin((i + 0.5) * Math.PI / 4)];
        const a = [low2[i], low2[j], ring[i]], b = [low2[j], ring[j], ring[i]];
        w.tri(...a, n, h === 0.88 ? stone : copper);
        faces.push(a);
        if (r) {
          w.tri(...b, n, copper);
          faces.push(b);
        }
      }
      low2 = ring;
    }
    stats.faces?.set(tower.id, faces);
  }
  for (const side2 of [-1, 1]) {
    const c = world.cells.find((c2) => c2.lot === (side2 > 0 ? "church" : "hall")) ?? nearest(side2 * 2, 9);
    if (world.top(c) !== 4) continue;
    w.at?.(c);
    const x = side2 * 1.17;
    const trim = w.c("#f6dfb6"), roof = w.c("#9a4936");
    w.box(x + side2 * 0.22, L, 9, 1.02, 0.09, 1.76, stone);
    w.box(x + side2 * 0.27, L + 0.09, 9, 0.96, 0.045, 1.67, trim);
    w.box(side2 * 1.79, L + 0.1, 9, 0.59, 1.22, 1.65, side2 > 0 ? stone : rust);
    for (let j = -2; j <= 2; j++) {
      const z = 9 + j * 0.32;
      w.box(x, L + 0.13, z, 0.15, 0.064, 0.15, trim);
      w.box(x, L + 0.194, z, 0.093, 0.872, 0.093, stone);
      w.box(x, L + 1.066, z, 0.149, 0.064, 0.149, trim);
      if (Math.abs(j) < 2) w.box(side2 * 1.48, L + 0.128, z, 0.045, 0.73, 0.208, w.c("#433930"));
    }
    w.box(side2 * 1.55, L + 1.13, 9, 1.12, 0.13, 1.74, trim);
    const A = [side2 * 0.99, L + 1.26, 8.13], B = [side2 * 0.99, L + 1.26, 9.87], C = [side2 * 0.99, L + 1.61, 9];
    const back = (p) => [side2 * 2.11, p[1], p[2]];
    w.tri(A, B, C, [-side2, 0, 0], stone);
    for (const p of [A, B]) {
      w.quad(p, C, back(C), back(p), [0, 1, p[2] - 9], roof);
      w.beam(p, C, 0.048, trim);
    }
  }
}

// ../townscaper-web/REACodeRefactoring/src/build/terraces.js
function installTerraces(world) {
  world.decks = /* @__PURE__ */ new Map();
  world.autoDecks = /* @__PURE__ */ new Map();
  world.canalBridges = world.streetDetails = true;
  world.archVoussoirs = world.steelFrame = world.yardWalls = true;
  world.deckAt = (c, h) => c && (world.decks.get(c.id + ":" + h) ?? world.autoDecks?.get(c.id + ":" + h));
}
function drawDeck(w, world, c, h, L, K, wall, details) {
  const y = h * L, open = world.deckAt(c, h) === "arcade", bottom = y - 0.085;
  const above = world.isSolid(c, h + 1) && world.deckAt(c, h + 1) !== "arcade";
  const at = (p, height) => [p.x, height, p.z];
  if (!above) {
    w.poly(c.pts.map((p) => at(p, y)), UP, K.paving, 0.76);
    pave(w, c, y + 3e-3, K.pavingAlt);
  }
  let lower = h - 1;
  while (lower && !world.isSolid(c, lower)) lower--;
  const supports = open ? c.pts.map((_, i) => i).filter((i) => {
    const n = world.neighbor(c, i);
    return n && world.isSolid(n, h) && world.deckAt(n, h) !== "arcade";
  }) : [];
  if (supports.length) {
    const opposite = supports.find((i) => supports.includes((i + c.n / 2) % c.n));
    if (opposite !== void 0) supports.unshift(opposite);
    vault(w, c, supports, bottom, lower * L, L, wall, K);
  } else if (open) w.poly(c.pts.map((p) => at(p, bottom)), DOWN, K.stone, 0.72);
  for (let i = 0; i < c.n; i++) {
    const a = c.pts[i], b = c.pts[(i + 1) % c.n], n = world.neighbor(c, i);
    const [nx, nz] = edgeOut(c, i), normal = [nx, 0, nz];
    const point = (t, height, inset2 = 0.032) => [a.x + (b.x - a.x) * t - nx * inset2, height, a.z + (b.z - a.z) * t - nz * inset2];
    if (open && !supports.length) {
      const x = a.x + (c.cx - a.x) * 0.14, z = a.z + (c.cz - a.z) * 0.14;
      const foot = lower * L;
      w.beam([x, foot, z], [x, bottom, z], 0.051, K.steel);
      const next = [b.x + (c.cx - b.x) * 0.14, b.z + (c.cz - b.z) * 0.14];
      for (let tie = foot + L; tie < bottom - 0.25; tie += 2 * L) {
        w.beam([x, tie, z], [next[0], tie, next[1]], 0.028, K.steel);
        w.beam([x, tie - 0.14, z], [x + (next[0] - x) * 0.24, tie, z + (next[1] - z) * 0.24], 0.021, K.steel);
      }
      w.box(x, foot, z, 0.083, 0.045, 0.083, K.stone);
      w.box(x, bottom - 0.052, z, 0.088, 0.052, 0.088, K.rail);
      for (const p of [b, c.pts[(i + c.n - 1) % c.n]]) {
        w.beam([x, bottom - 0.145, z], [x + (p.x - a.x) * 0.18, bottom, z + (p.z - a.z) * 0.18], 0.029, K.steel);
      }
    }
    if (n && world.isSolid(n, h)) continue;
    const flight = world.flights?.get(c.id);
    if (flight?.edge === i && flight.h === h) {
      const step2 = (side2, k, y2) => {
        const t = 0.5 + side2 * 0.17 / flight.width, u = k / 8;
        const p = point(t, y2, 0);
        return [mix(p[0], n.cx, u) + side2 * 0.17 * u * (b.x - a.x) / flight.width, y2, mix(p[2], n.cz, u) + side2 * 0.17 * u * (b.z - a.z) / flight.width];
      };
      for (let k = 0; k < 7; k++) {
        const hi = y - k * L / 7, lo = hi - L / 7;
        w.quad(step2(-1, k, hi), step2(1, k, hi), step2(1, k + 1, hi), step2(-1, k + 1, hi), UP, K.pavingAlt);
        w.quad(step2(-1, k + 1, hi), step2(1, k + 1, hi), step2(1, k + 1, lo), step2(-1, k + 1, lo), normal, K.stone);
        for (const side2 of [-1, 1]) {
          const d = (h - 1) * L;
          w.quad(step2(side2, k, d), step2(side2, k + 1, d), step2(side2, k + 1, hi), step2(side2, k, hi), [side2 * (b.x - a.x), 0, side2 * (b.z - a.z)], K.stone, 0.85);
          if (k % 2 === 0) w.beam(step2(side2, k, hi), step2(side2, k, hi + 0.14), 0.016, K.rail);
        }
      }
      for (const side2 of [-1, 1]) {
        w.beam(step2(side2, 0, y + 0.14), step2(side2, 7, y - L + 0.14), 0.019, K.rail);
        w.beam(step2(side2, 7, y - L), step2(side2, 7, y - L + 0.14), 0.016, K.rail);
        w.beam(step2(side2, 0, y + 0.14), point(side2 < 0 ? 0 : 1, y + 0.14), 0.019, K.rail);
        w.beam(point(side2 < 0 ? 0 : 1, y), point(side2 < 0 ? 0 : 1, y + 0.14), 0.017, K.rail);
      }
      details.flights.push([c.id, n.id]);
      continue;
    }
    if (world.recipe === "bohemia" && world.deckAt(c, h) === "street" && n && world.top(n) === h - 1 && world.isBuilt(n, h - 1)) {
      const stair = (t, height, k) => {
        const p = point(t, height, 0), u = k * 0.145;
        return [p[0] + (n.cx - p[0]) * u, height, p[2] + (n.cz - p[2]) * u];
      };
      for (let k = 0; k < 6; k++) {
        const hi = y - k * L / 6, lo = hi - L / 6;
        w.quad(stair(0.035, hi, k), stair(0.965, hi, k), stair(0.965, hi, k + 1), stair(0.035, hi, k + 1), UP, K.pavingAlt);
        w.quad(stair(0.035, hi, k + 1), stair(0.965, hi, k + 1), stair(0.965, lo, k + 1), stair(0.035, lo, k + 1), normal, K.stone);
      }
    }
    if (open) w.quad(at(a, bottom), at(b, bottom), at(b, y), at(a, y), normal, wall);
    w.beam(point(0, y - 0.024, 0), point(1, y - 0.024, 0), 0.043, K.stone);
    if (above || world.deckAt(c, h) === "street") continue;
    if (world.deckAt(c, h) === "battlement") {
      const teeth = Math.max(1, Math.round(Math.hypot(a.x - b.x, a.z - b.z) / 0.255));
      w.beam(point(0, y + 0.042), point(1, y + 0.042), 0.091, wall);
      for (let j = 0; j < teeth; j++) w.beam(point((j + 0.18) / teeth, y + 0.132), point((j + 0.82) / teeth, y + 0.132), 0.112, wall);
      continue;
    }
    const count = Math.max(3, Math.round(Math.hypot(a.x - b.x, a.z - b.z) / 0.135));
    for (const d of [0.075, 0.145]) w.beam(point(0, y + d), point(1, y + d), d > 0.1 ? 0.019 : 0.011, K.rail);
    for (let k = 0; k <= count; k++) w.beam(point(k / count, y), point(k / count, y + 0.145), k === 0 || k === count ? 0.022 : 0.011, K.rail);
  }
}
function autoTerraces(world, tops) {
  const decks = /* @__PURE__ */ new Map();
  for (const c of world.cells) {
    const h = tops[c.id];
    if (h < 2 || !world.isBuilt(c, h) || world.decks.has(c.id + ":" + h)) continue;
    if (/palace|pavilion|tower|Tower|keep|hall|church|villa/.test(c.lot)) continue;
    const adjacent = Array.from(c.edgeNeighbors, (i) => world.cells[i]).filter(Boolean);
    if (!adjacent.some((n) => world.isBuilt(n, h + 1)) || !adjacent.some((n) => tops[n.id] < h)) continue;
    if (!world.isSolid(c, h - 1) || adjacent.some((n) => tops[n.id] === h && world.isBuilt(n, h)))
      decks.set(c.id + ":" + h, "terrace");
  }
  world.flights = /* @__PURE__ */ new Map();
  const reserved = /* @__PURE__ */ new Set();
  for (const c of world.cells) {
    const h = tops[c.id];
    if (reserved.has(c.id) || !(decks.has(c.id + ":" + h) || world.decks.get(c.id + ":" + h) === "terrace")) continue;
    for (let i = 0; i < c.n; i++) {
      const n = world.neighbor(c, i);
      if (!n || tops[n.id] !== h - 1 || reserved.has(n.id) || n.n === 3 || !world.isBuilt(n, h - 1)) continue;
      if (h > 2 && !decks.has(n.id + ":" + (h - 1)) && world.decks.get(n.id + ":" + (h - 1)) !== "terrace") continue;
      if (h === 2 && n.edgeNeighbors.some((id) => id >= 0 && id !== c.id && tops[id] > 1)) continue;
      const a = c.pts[i], b = c.pts[(i + 1) % c.n], width = Math.hypot(a.x - b.x, a.z - b.z);
      if (width < 0.61 || Math.hypot(n.cx - (a.x + b.x) / 2, n.cz - (a.z + b.z) / 2) < 0.38) continue;
      world.flights.set(c.id, { h, edge: i, width });
      reserved.add(c.id);
      reserved.add(n.id);
      break;
    }
  }
  return decks;
}

// ../townscaper-web/REACodeRefactoring/src/build/towerRoof.js
function towerRoof(world, c) {
  const h = world.top(c);
  const palette = world.finishAt?.(c, h)?.palette ?? world.palette;
  if (palette?.architecture?.roofType) return null;
  if (world.deckAt?.(c, h)) return null;
  if (h < 4 || world.isRock(c, h)) return null;
  let coast = false, alone = true;
  for (let i = 0; i < c.n; i++) {
    const nb = world.neighbor(c, i), t = nb ? world.top(nb) : 0;
    if (t >= h) return null;
    if (!t) coast = true;
    if (t > 1) alone = false;
  }
  if (coast && alone && h >= 5) {
    for (let i = 1; i <= h; i++) if (world.isSolid && !world.isSolid(c, i)) return "dome";
    return "lantern";
  }
  return "dome";
}
function drawDome(w, c, base, K, faces) {
  w.at?.(c);
  const rim = [];
  for (let i = 0; i < c.n; i++) {
    const a = c.pts[i], b = c.pts[(i + 1) % c.n];
    for (let j = 0; j < 4; j++) {
      const x = a.x + (b.x - a.x) * j / 4 - c.cx, z = a.z + (b.z - a.z) * j / 4 - c.cz;
      rim.push({ x, z, d: Math.hypot(x, z) });
    }
  }
  const radius = rim.reduce((sum, p) => sum + p.d, 0) / rim.length;
  function ring(r, y, round = 1) {
    return rim.map((p) => {
      const scale = r * (1 - round + round * radius / p.d);
      return [c.cx + p.x * scale, base + y * radius, c.cz + p.z * scale];
    });
  }
  const tip = w.c("#aa453c"), gold = w.c("#f1a563");
  let lower = ring(1, 0, 0);
  const band = (r, y, color, round = 1) => {
    const upper = ring(r, y, round);
    for (let i = 0; i < rim.length; i++) {
      const j = (i + 1) % rim.length, a = lower[i], b = lower[j], d = upper[i];
      const u = b[0] - a[0], v = b[2] - a[2], dy = d[1] - a[1];
      const normal = [v * dy, u * (d[2] - a[2]) - v * (d[0] - a[0]), -u * dy];
      if (normal[0] * (a[0] - c.cx) + normal[2] * (a[2] - c.cz) < 0) for (let k = 0; k < 3; k++) normal[k] *= -1;
      faces?.push([a, b, upper[j]], [a, upper[j], d]);
      w.quad(a, b, upper[j], d, normal, color, 1 + i % 3 * 0.025);
    }
    lower = upper;
  };
  band(1.15, 0.085, K.roofTrim, 0.22);
  band(1.15, 0.16, K.roof, 0.22);
  band(1.03, 0.31, gold, 0.65);
  band(0.88, 0.48, K.roof);
  band(0.69, 0.625, gold);
  band(0.45, 0.74, K.roof);
  band(0.18, 0.81, gold);
  band(0.11, 0.91, K.roofTrim);
  band(0.18, 1.02, tip);
  band(0.13, 1.14, tip);
  band(0.023, 1.32, K.roofTrim);
  if (faces) for (let i = 2; i < lower.length; i++) faces.push([lower[0], lower[i - 1], lower[i]]);
  w.poly(lower, [0, 1, 0], K.roofTrim);
}
function castleSpire(w, c, base, K, faces) {
  w.at?.(c);
  const ring = (r, y) => c.pts.map((p) => [c.cx + (p.x - c.cx) * r, base + y, c.cz + (p.z - c.cz) * r]);
  const height = Math.min(1.15, Math.sqrt(c.pts.reduce((s, p) => s + (p.x - c.cx) ** 2 + (p.z - c.cz) ** 2, 0) / c.n) * 1.85);
  let lower = ring(1, 0);
  for (const [r, y, color] of [[1.17, 0.045, K.roofTrim], [1.17, 0.095, K.roofTrim], [0.79, 0.19, K.roof], [0.065, height, K.roof], [0, height + 0.115, K.band]]) {
    const upper = ring(r, y);
    for (let i = 0; i < c.n; i++) {
      const j = (i + 1) % c.n, a = lower[i], b = lower[j], d = upper[i];
      const normal = [a[0] + b[0] - 2 * c.cx, 0.4, a[2] + b[2] - 2 * c.cz];
      w.tri(a, b, d, normal, color);
      faces?.push([a, b, d]);
      if (r) {
        w.tri(b, upper[j], d, normal, color);
        faces?.push([b, upper[j], d]);
      }
    }
    lower = upper;
  }
}

// ../townscaper-web/REACodeRefactoring/src/build/drainCover.js
function planCovers(world, tops, yard) {
  const sites = /* @__PURE__ */ new Map();
  const paved = (id) => id >= 0 && tops[id] === 1 && !yard[id] && world.isBuilt(world.cells[id], 1);
  for (const c of world.cells) {
    if (!paved(c.id) || !c.edgeNeighbors.every(paved)) continue;
    if (!c.edgeNeighbors.some((id) => world.cells[id].edgeNeighbors.some((n) => n >= 0 && world.isBuilt(world.cells[n], 2)))) continue;
    let r = 0.21;
    c.pts.forEach((a, i) => {
      const b = c.pts[(i + 1) % c.pts.length], dx = b.x - a.x, dz = b.z - a.z;
      r = Math.min(r, 0.83 * Math.abs(dx * (c.cz - a.z) - dz * (c.cx - a.x)) / Math.hypot(dx, dz));
    });
    if (r < 0.145) continue;
    const key = Math.floor(c.cx / 5) + "," + Math.floor(c.cz / 5);
    const score = r + 0.04 * hash01(c.id * 137);
    if (!sites.has(key) || sites.get(key).score < score) sites.set(key, { c, r, score });
  }
  const selected = /* @__PURE__ */ new Map();
  for (const site of [...sites.values()].sort((a, b) => b.score - a.score)) {
    const { c, r } = site;
    if ([...selected.keys()].some((id) => Math.hypot(c.cx - world.cells[id].cx, c.cz - world.cells[id].cz) < 5)) continue;
    selected.set(c.id, r);
  }
  return selected;
}
function drawCover(w, c, y, r) {
  const up = [0, 1, 0], dark = w.c("#483938"), stone = w.c("#b59e88"), iron = w.c("#935b50");
  const point = (a, s, h) => [c.cx + Math.cos(a) * r * s, y + h, c.cz + Math.sin(a) * r * s];
  const step2 = Math.PI / 6;
  const disc = (s, h, color) => w.poly(Array.from({ length: 12 }, (_, i) => point(i * step2, s, h)), up, color);
  disc(1, 1e-3, dark);
  for (let i = 0; i < 12; i++) {
    for (const [inner, outer, tint] of [[0.754, 0.98, stone], [0.45, 0.712, iron]]) {
      const a = i * step2 + 0.017, b = (i + 1) * step2 - 0.017;
      w.quad(point(a, inner, 2e-3), point(a, outer, 2e-3), point(b, outer, 2e-3), point(b, inner, 2e-3), up, tint, 0.91 + 0.15 * hash01(i + 11 * c.id));
    }
  }
  disc(0.43, 2e-3, iron);
  for (let i = 0; i < 12; i++) {
    const [x, h, z] = point(i * step2, 0.137, 3e-3);
    w.poly(Array.from({ length: 6 }, (_, j) => [x + r * 0.022 * Math.cos(j * step2 * 2), h, z + r * 0.022 * Math.sin(j * step2 * 2)]), up, dark);
  }
}

// ../townscaper-web/REACodeRefactoring/src/core/arch-floor-budget.js
function archFloorBudget({ base, floor, storey: storey2, slab = 0.05 }) {
  if (![base, floor, storey2, slab].every(Number.isFinite) || storey2 <= 0 || slab <= 0 || slab >= storey2 || base - floor <= slab) throw new RangeError("invalid opening/slab budget");
  const crown = base - slab, rise = Math.min((base - floor) * 0.75, storey2 * 0.8, crown - floor);
  return { base, floor, crown, rise, spring: crown - rise, slab };
}
function openingPierce(budget, { storey: storey2, raw = false, rawRise = null } = {}) {
  const { base, floor, crown, spring, slab } = budget;
  if (![base, floor, crown, spring, slab, storey2].every(Number.isFinite) || storey2 <= 0) throw new RangeError("invalid pierce query");
  const top = raw ? spring + (rawRise ?? base - floor) : crown;
  let slabsCut = 0;
  for (let k = Math.floor(floor / storey2 + 1e-9) + 1; k * storey2 <= Math.max(top, base) + 1e-9; k++) {
    const bottom = k * storey2 - slab;
    if (bottom > spring + 1e-9 && top > bottom + 1e-9) slabsCut++;
  }
  return { top, slabsCut, overSlab: top - (base - slab), corniceContinuous: top <= base - slab + 1e-9 };
}

// ../townscaper-web/REACodeRefactoring/src/core/wfc.js
var compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
var hash = (seed, id, decision) => {
  let h = Math.imul(seed | 0, 374761393) ^ Math.imul(id | 0, 668265263) ^ Math.imul(decision, 2246822519);
  h = Math.imul(h ^ h >>> 13, 1274126177);
  return (h ^ h >>> 16) >>> 0;
};
function solveWFC(grid, { tiles, seed = 1, pins = {}, allowed = {}, preferred = {}, maxSteps = 1e6, compatible: compatible2 = (a, b) => a === b, traceLimit = 0, explain = false, weighted = false, weight = (t) => t.weight ?? 1 } = {}) {
  if (!Number.isInteger(traceLimit) || traceLimit < 0 || traceLimit > 256) throw new RangeError("Invalid trace limit");
  if (typeof explain !== "boolean") throw new RangeError("explain must be boolean");
  if (typeof weighted !== "boolean" || typeof weight !== "function") throw new RangeError("weighted must be boolean, weight a function");
  const W = weighted ? new Map(tiles.map((t) => {
    const w = weight(t);
    if (!(w > 0) || !Number.isFinite(w)) throw new RangeError("tile weight must be positive");
    return [t, w];
  })) : null;
  const entropy = (d) => {
    let s = 0, sl = 0;
    for (const t of d) {
      const w = W.get(t);
      s += w;
      sl += w * Math.log(w);
    }
    return Math.log(s) - sl / s;
  };
  if (!Array.isArray(tiles) || !tiles.length || !Number.isInteger(maxSteps) || maxSteps < 1) throw new RangeError("Invalid WFC catalog/budget");
  if (tiles.some((t) => t.id === void 0 || !Array.isArray(t.edges))) throw new TypeError("Invalid tile");
  if (grid.cells.some((c) => !Number.isInteger(c.id) || !Number.isInteger(c.n) || c.n < 3 || c.edgeNeighbors.length !== c.n)) throw new TypeError("Invalid cell");
  const catalog = [...tiles].sort((a, b) => compare(String(a.id), String(b.id))), byTile = new Map(catalog.map((t) => [String(t.id), t]));
  if (byTile.size !== catalog.length) throw new Error("Duplicate tile id");
  const cells = [...grid.cells].sort((a, b) => a.id - b.id), byCell = new Map(cells.map((c) => [c.id, c]));
  if (byCell.size !== cells.length) throw new Error("Duplicate cell id");
  const domains = new Map(cells.map((c) => [c.id, catalog.filter((t) => t.edges.length === c.n)])), trail = [], frames = [];
  let steps = 0, decisions = 0, backtracks = 0, contradictions = 0;
  const LIMIT = /* @__PURE__ */ Symbol("budget");
  const tick = () => {
    if (++steps > maxSteps) throw LIMIT;
  };
  const set = (id, d) => {
    trail.push([id, domains.get(id)]);
    domains.set(id, d);
  };
  const causes = [], conflicts = [];
  const cause = (r) => {
    if (explain) causes.push(Object.freeze({ ...r, decisions }));
  };
  const restore = (mark, cmark = causes.length) => {
    while (trail.length > mark) {
      const [id, d] = trail.pop();
      domains.set(id, d);
    }
    causes.length = Math.min(causes.length, cmark);
  };
  const twin = (c, e, b) => {
    const t = c.edgeTwins?.[e] ?? b.edgeNeighbors.indexOf(c.id);
    if (t < 0 || b.edgeNeighbors[t] !== c.id) throw Error("Nonreciprocal WFC edge");
    return t;
  };
  let lastEmpty = null, lastChain = null;
  const propagate = (ids) => {
    lastEmpty = null;
    lastChain = null;
    const queue = new Set(ids);
    while (queue.size) {
      tick();
      let id = Infinity;
      for (const queued of queue) id = Math.min(id, queued);
      queue.delete(id);
      const c = byCell.get(id), d = domains.get(id);
      if (!d.length) {
        lastEmpty = id;
        return false;
      }
      for (let e = 0; e < c.n; e++) {
        const bid = c.edgeNeighbors[e];
        if (bid < 0) continue;
        const b = byCell.get(bid);
        if (!b) throw Error("Unknown neighbor");
        const t = twin(c, e, b), before = domains.get(bid), after = before.filter((bt) => d.some((at) => compatible2(at.edges[e], bt.edges[t])));
        if (after.length !== before.length) {
          set(bid, after);
          cause({ cell: bid, from: id, edge: e, removed: before.filter((t2) => !after.includes(t2)).map((t2) => String(t2.id)), left: after.length });
          if (!after.length) {
            lastEmpty = bid;
            if (explain) {
              const ch = Object.freeze(dependencyChain(causes, bid));
              lastChain = ch;
              if (conflicts.length < 16) conflicts.push(ch);
            }
            return false;
          }
          queue.add(bid);
        }
      }
    }
    return true;
  };
  const pick = () => {
    if (!W) return cells.filter((c) => domains.get(c.id).length > 1).sort((a, b) => domains.get(a.id).length - domains.get(b.id).length || a.id - b.id)[0];
    let best = null, bh = Infinity;
    for (const c of cells) {
      const d = domains.get(c.id);
      if (d.length < 2) continue;
      const h = entropy(d);
      if (h < bh - 1e-12) {
        bh = h;
        best = c;
      }
    }
    return best;
  };
  const order = (c, d) => {
    if (!W) {
      const offset = hash(seed, c.id, decisions) % d.length;
      return d.slice(offset).concat(d.slice(0, offset));
    }
    return d.map((t, i) => {
      const u = (hash(seed ^ 1540483477, c.id * 977 + i, decisions) + 0.5) / 4294967296;
      return { t, k: Math.log(u) / W.get(t) };
    }).sort((a, b) => b.k - a.k || compare(String(a.t.id), String(b.t.id))).map((x) => x.t);
  };
  const push = (c) => {
    decisions++;
    const d = domains.get(c.id);
    const options = order(c, d), old = options.findIndex((t) => String(t.id) === String(preferred[c.id]));
    if (old > 0) options.unshift(options.splice(old, 1)[0]);
    frames.push({ id: c.id, options, index: 0, mark: trail.length, cmark: causes.length });
  };
  const trace = [];
  let traceEvents = 0;
  const record = (stage, extra) => {
    if (!traceLimit) return;
    traceEvents++;
    if (trace.length >= traceLimit) return;
    const snapshot = Object.fromEntries(cells.map((c) => [c.id, Object.freeze(domains.get(c.id).map((t) => String(t.id)))]));
    trace.push(Object.freeze({ stage, steps, decisions, domains: Object.freeze(snapshot), ...extra || {} }));
  };
  const failExtra = () => ({ ...lastEmpty == null ? {} : { empty: lastEmpty }, ...lastChain ? { chain: lastChain } : {} });
  const result = (ok, reason) => {
    record(reason, reason === "contradiction" ? failExtra() : void 0);
    return { ok, reason, tiles: ok ? Object.fromEntries(cells.map((c) => [c.id, String(domains.get(c.id)[0].id)])) : {}, steps, decisions, backtracks, contradictions, ...traceLimit ? { trace: Object.freeze(trace.slice()), traceEvents, traceTruncated: traceEvents > trace.length } : {}, ...explain ? { causes: Object.freeze(causes.slice()), conflicts: Object.freeze(conflicts.slice()) } : {} };
  };
  for (const [id, ids] of Object.entries(allowed)) {
    if (!byCell.has(Number(id)) || !Array.isArray(ids) || ids.some((x) => !byTile.has(String(x)))) throw new Error("Unknown allowed domain");
    const keep = new Set(ids.map(String));
    domains.set(Number(id), domains.get(Number(id)).filter((t) => keep.has(String(t.id))));
  }
  for (const [id, tile] of Object.entries(pins)) {
    const c = byCell.get(Number(id)), t = byTile.get(String(tile));
    if (!c || !t) throw Error("Unknown pin");
    domains.set(c.id, domains.get(c.id).filter((x) => x === t));
    cause({ cell: c.id, from: null, kind: "pin", tile: String(t.id) });
  }
  try {
    if (!propagate(cells.map((c) => c.id))) return result(false, "contradiction");
    trail.length = 0;
    record("initial");
    const first = pick();
    if (!first) return result(true, "solved");
    push(first);
    while (frames.length) {
      tick();
      const f = frames.at(-1);
      restore(f.mark, f.cmark);
      if (f.index === f.options.length) {
        frames.pop();
        backtracks++;
        continue;
      }
      set(f.id, [f.options[f.index++]]);
      cause({ cell: f.id, from: null, kind: "decision", tile: String(f.options[f.index - 1].id) });
      if (!propagate([f.id])) {
        contradictions++;
        backtracks++;
        record("contradiction", failExtra());
        continue;
      }
      record("decision", { cell: f.id, tile: String(f.options[f.index - 1].id) });
      const c = pick();
      if (!c) return result(true, "solved");
      push(c);
    }
    return result(false, "contradiction");
  } catch (e) {
    if (e === LIMIT) return result(false, "budget");
    throw e;
  }
}
function findWFCConflicts(grid, assignment, tiles, { compatible: compatible2 = (a, b) => a === b } = {}) {
  const byCell = new Map(grid.cells.map((c) => [c.id, c])), catalog = new Map(tiles.map((t) => [String(t.id), t])), bad = /* @__PURE__ */ new Set();
  for (const c of grid.cells) {
    const a = catalog.get(String(assignment[c.id]));
    if (!a || a.edges.length !== c.n) {
      bad.add(c.id);
      continue;
    }
    for (let e = 0; e < c.n; e++) {
      const id = c.edgeNeighbors[e];
      if (id < 0) continue;
      const b = byCell.get(id), t = c.edgeTwins?.[e] ?? b?.edgeNeighbors.indexOf(c.id);
      if (!b || t < 0 || b.edgeNeighbors[t] !== c.id) throw Error("Nonreciprocal WFC edge");
      const bt = catalog.get(String(assignment[id]));
      if (!bt || !compatible2(a.edges[e], bt.edges[t])) {
        bad.add(c.id);
        bad.add(id);
      }
    }
  }
  return [...bad].sort((a, b) => a - b);
}
function dependencyChain(causes, cell) {
  const chain = [];
  let i = causes.length - 1, target = cell;
  while (i >= 0) {
    while (i >= 0 && causes[i].cell !== target) i--;
    if (i < 0) break;
    const r = causes[i];
    chain.push(r);
    if (r.from === null || r.from === void 0) break;
    target = r.from;
    i--;
    if (chain.length > causes.length) break;
  }
  return chain;
}

// ../townscaper-web/REACodeRefactoring/src/core/surface-decoration.js
function solveWallDecoration(levels, { seed = 1, doors = [], width = 1 } = {}) {
  if (!Number.isInteger(levels) || levels < 1 || levels > 12) throw new RangeError("wall budget 1..12");
  if (!Number.isInteger(width) || width < 1 || width > 8) throw new RangeError("wall width 1..8");
  const cells = Array.from({ length: levels * width }, (_, id) => {
    const x = id % width, y = Math.floor(id / width);
    return { id, n: 4, edgeNeighbors: [x + 1 < width ? id + 1 : -1, y + 1 < levels ? id + width : -1, x > 0 ? id - 1 : -1, y > 0 ? id - width : -1] };
  });
  const tiles = (width === 1 ? ["blank", "single", "double", "tall"] : ["blank", "single", "tall"]).map((id) => ({ id, edges: Array.from({ length: 4 }, (_, dir) => ({ id, dir })) }));
  const compatible2 = (a, b) => a.dir === 1 ? a.id !== "tall" || b.id === "blank" : a.dir === 3 ? b.id !== "tall" || a.id === "blank" : a.id === "blank" || b.id === "blank" || a.id !== b.id;
  const pins = {};
  for (let x = 0; x < width; x++) pins[(levels - 1) * width + x] = x % 2 ? "blank" : "single";
  for (const d of doors) {
    if (!Number.isInteger(d) || d < 0 || d >= levels) throw new RangeError("bad door slot");
    for (let x = 0; x < width; x++) pins[d * width + x] = "blank";
  }
  const grid = { cells }, r = solveWFC(grid, { tiles, seed, pins, compatible: compatible2, maxSteps: 2e4 });
  return { ...r, violations: r.ok ? findWFCConflicts(grid, r.tiles, tiles, { compatible: compatible2 }) : [], width, styles: r.ok ? cells.map((c) => r.tiles[c.id]) : [] };
}
var facadeTypes = ["none", "window", "window2", "door", "arch", "shutterL", "shutterR"];
var isWindow = (s) => s === "window" || s === "window2";
function horizontal(l, r) {
  if (l === "shutterR" && !isWindow(r) || r === "shutterL" && !isWindow(l)) return false;
  if (l === "none" || r === "none" || l.startsWith("shutter") || r.startsWith("shutter")) return true;
  if (["door", "arch"].includes(l)) return !["door", "arch", "window2"].includes(r);
  if (["door", "arch"].includes(r)) return !["door", "arch", "window2"].includes(l);
  return l !== r;
}
function vertical(below, above) {
  return below === "window2" ? above === "none" : ["door", "arch"].includes(below) ? ["none", "window", "window2"].includes(above) : true;
}
function solveFacadeDecoration(levels, { width = 3, seed = 1, entry = null, pins = {}, entryAt = null, breaks = [] } = {}) {
  if (!Number.isInteger(levels) || levels < 1 || levels > 12 || !Number.isInteger(width) || width < 1 || width > 12) throw new RangeError("facade bounds");
  if (entry !== null && !["door", "arch"].includes(entry)) throw new RangeError("entry type");
  const cells = Array.from({ length: width * levels }, (_, id) => {
    const x = id % width, y = Math.floor(id / width);
    return { id, n: 4, edgeNeighbors: [x + 1 < width ? id + 1 : -1, y + 1 < levels ? id + width : -1, x ? id - 1 : -1, y ? id - width : -1] };
  }), tiles = facadeTypes.map((id) => ({ id, edges: Array.from({ length: 4 }, (_, dir) => ({ id, dir })) })), allowed = {}, effectivePins = { ...pins };
  const brk = new Set(breaks);
  if (entryAt !== null && !(Number.isInteger(entryAt) && entryAt >= 0 && entryAt < width)) throw new RangeError("entry column");
  for (const c of cells) {
    const x = c.id % width, y = Math.floor(c.id / width);
    allowed[c.id] = facadeTypes.filter((t) => !["door", "arch"].includes(t) && !(t === "window2" && y === levels - 1) && !(t === "shutterL" && (x === 0 || brk.has(x))) && !(t === "shutterR" && (x === width - 1 || brk.has(x + 1))));
  }
  if (entry) {
    const id = entryAt ?? Math.floor(width / 2);
    allowed[id] = [entry];
    effectivePins[id] = entry;
  }
  const compatible2 = (a, b) => a.dir === 0 ? horizontal(a.id, b.id) : a.dir === 2 ? horizontal(b.id, a.id) : a.dir === 1 ? vertical(a.id, b.id) : vertical(b.id, a.id);
  const r = solveWFC({ cells }, { tiles, seed, pins: effectivePins, allowed, compatible: compatible2, maxSteps: 5e4 });
  const styles = r.ok ? cells.map((c) => r.tiles[c.id]) : [];
  return { ...r, width, styles, breaks: [...brk], entryAt: entry ? entryAt ?? Math.floor(width / 2) : null, violations: r.ok ? validateFacade(styles, { width, levels, entry, entryAt, breaks }) : [] };
}
function validateFacade(styles, { width, levels, entry = null, entryAt = null, breaks = [] }) {
  const bad = [], ex = entryAt ?? Math.floor(width / 2), brk = new Set(breaks);
  if (styles.length !== width * levels) return ["size"];
  for (let y = 0; y < levels; y++) for (let x = 0; x < width; x++) {
    const id = y * width + x, t = styles[id], l = x ? styles[id - 1] : null, r = x + 1 < width ? styles[id + 1] : null, up = y + 1 < levels ? styles[id + width] : null;
    if (!facadeTypes.includes(t)) {
      bad.push(id);
      continue;
    }
    if (["door", "arch"].includes(t) && (y !== 0 || x !== ex || t !== entry)) bad.push(id);
    if (t === "shutterL" && brk.has(x) || t === "shutterR" && brk.has(x + 1)) bad.push(id);
    if (t === "window2" && up !== "none") bad.push(id);
    if (t === "shutterL" && !isWindow(l) || t === "shutterR" && !isWindow(r)) bad.push(id);
    if (r && isWindow(t) && t === r) bad.push(id);
    if (["door", "arch"].includes(t) && ([l, r].some((s) => ["door", "arch", "window2"].includes(s)) || up && !["none", "window", "window2"].includes(up))) bad.push(id);
  }
  if (entry && styles[ex] !== entry) bad.push("entry");
  return [...new Set(bad)];
}

// ../townscaper-web/REACodeRefactoring/src/core/arch-profile.js
function archProfile(span, rise, { tolerance = 25e-4, maxSegments = 128 } = {}) {
  if (![span, rise, tolerance].every(Number.isFinite) || span <= 0 || rise <= 0 || tolerance <= 0 || !Number.isInteger(maxSegments) || maxSegments < 8 || maxSegments > 4096) throw new RangeError("invalid arch dimensions or sampling budget");
  const radius = Math.max(span / 2, rise), angle = 2 * Math.acos(Math.max(-1, 1 - Math.min(tolerance / radius, 2)));
  let segments = Math.max(8, Math.ceil(Math.PI / angle));
  if (segments % 2) segments++;
  if (!Number.isFinite(segments) || segments > maxSegments) throw new RangeError("arch tolerance exceeds sampling budget");
  const points = Array.from({ length: segments + 1 }, (_, i) => {
    const t = i * Math.PI / segments;
    return { u: i === 0 ? 0 : i === segments ? 1 : (1 - Math.cos(t)) / 2, height: i === 0 || i === segments ? 0 : rise * Math.sin(t) };
  });
  return { points, segments, errorBound: radius * (1 - Math.cos(Math.PI / (2 * segments))) };
}
function archVoussoirs(span, rise, { thickness = 0.05, count = 9 } = {}) {
  if (![span, rise, thickness].every(Number.isFinite) || span <= 0 || rise <= 0 || thickness <= 0 || !Number.isInteger(count) || count < 3 || count > 63) throw new RangeError("invalid voussoir ring");
  const a = span / 2, inner = (t) => [-Math.cos(t) * a, Math.sin(t) * rise], outer = (t) => {
    const p = inner(t), nx = -Math.cos(t) / a, ny = Math.sin(t) / rise, l = Math.hypot(nx, ny) || 1;
    return [p[0] + thickness * nx / l, p[1] + thickness * ny / l];
  };
  const toU = (p) => ({ u: (p[0] + a) / span, x: p[0], y: p[1] }), wedges = [];
  for (let i = 0; i < count; i++) {
    const t0 = i * Math.PI / count, t1 = (i + 1) * Math.PI / count, quad = [inner(t0), outer(t0), outer(t1), inner(t1)];
    let area = 0;
    for (let k = 0; k < 4; k++) {
      const p = quad[k], q = quad[(k + 1) % 4];
      area += p[0] * q[1] - q[0] * p[1];
    }
    wedges.push({ index: i, t0, t1, quad: quad.map(toU), area: Math.abs(area) / 2, radial: Math.hypot(quad[1][0] - quad[0][0], quad[1][1] - quad[0][1]), outerArc: Math.hypot(quad[2][0] - quad[1][0], quad[2][1] - quad[1][1]) });
  }
  const keystone = count % 2 ? wedges[(count - 1) / 2] : null;
  return { span, rise, thickness, count, wedges, keystone, crownInner: rise, crownOuter: rise + thickness };
}
function deformedArchError(profile, rise, map, { samples = 24 } = {}) {
  if (typeof map !== "function" || !Number.isInteger(samples) || samples < 2) throw new RangeError("invalid deformed error query");
  let max = 0;
  const pts = profile.points;
  for (let s = 0; s + 1 < pts.length; s++) {
    const p0 = pts[s], p1 = pts[s + 1], t0 = Math.acos(Math.max(-1, Math.min(1, 1 - 2 * p0.u))), t1 = Math.acos(Math.max(-1, Math.min(1, 1 - 2 * p1.u)));
    for (let k = 1; k < samples; k++) {
      const f = k / samples, t = t0 + (t1 - t0) * f, u = (1 - Math.cos(t)) / 2, y = rise * Math.sin(t);
      const A = map(p0.u, p0.height), B = map(p1.u, p1.height), P = map(u, y), dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], L2 = dx * dx + dy * dy + dz * dz || 1, tt = Math.max(0, Math.min(1, ((P[0] - A[0]) * dx + (P[1] - A[1]) * dy + (P[2] - A[2]) * dz) / L2));
      max = Math.max(max, Math.hypot(P[0] - A[0] - dx * tt, P[1] - A[1] - dy * tt, P[2] - A[2] - dz * tt));
    }
  }
  return max;
}

// ../townscaper-web/REACodeRefactoring/src/core/building-components.js
function buildingComponents(world) {
  const cells = world.cells, stride = MAX_LEVEL + 1, labels = new Int32Array(cells.length * stride).fill(-1), components = [];
  const key = (c, l) => c.id * stride + l;
  for (const c of cells) for (let level = 2; level <= MAX_LEVEL; level++) {
    if (!world.isBuilt(c, level) || labels[key(c, level)] !== -1) continue;
    const nodes = [[c, level]];
    labels[key(c, level)] = -2;
    const add = (other, l) => {
      if (!other || l < 2 || l > MAX_LEVEL || !world.isBuilt(other, l) || labels[key(other, l)] !== -1) return;
      labels[key(other, l)] = -2;
      nodes.push([other, l]);
    };
    for (let i = 0; i < nodes.length; i++) {
      const [a, l] = nodes[i];
      add(a, l - 1);
      add(a, l + 1);
      for (const id2 of a.edgeNeighbors) if (id2 >= 0) add(cells[id2], l);
    }
    let baseId = Infinity, minKey = Infinity;
    for (const [a, l] of nodes) {
      if (l === 2) baseId = Math.min(baseId, a.id);
      minKey = Math.min(minKey, key(a, l));
    }
    const id = baseId < Infinity ? baseId : cells.length + minKey;
    for (const [a, l] of nodes) labels[key(a, l)] = id;
    components.push({ id, voxels: nodes.map(([c2, level2]) => ({ cell: c2.id, level: level2 })), hasLevel2: baseId < Infinity });
  }
  return { components, at(c, level) {
    return c && Number.isInteger(level) && level >= 2 && level <= MAX_LEVEL ? labels[key(c, level)] ?? -1 : -1;
  } };
}

// ../townscaper-web/REACodeRefactoring/src/terrain/ground-patches.js
var PATCH = Object.freeze({
  cream: [253, 247, 190],
  // 亮族
  ochre: [240, 220, 100],
  // 姜黄族
  seam: [118, 112, 55],
  // 缝：实测 (117,119,61) —— g 略大于 r，是**橄榄**不是棕色
  // （第一版写成 (120,100,45) 是棕，放大后整片地面发暖，与 f010 的冷橄榄缝不符）
  cell: 40,
  // 格（缝的间距），由 2px 缝 / 10.2% 覆盖率反推
  seamW: 1.5,
  // 缝宽（游程 1–3px，中位 2；2.0 会扫出 3px，偏粗）
  innerDarken: 0.07,
  // 贴边 4px 内的暗化量（让缝"软"下来）
  target: { seamPct: 10.2, seamRun: 2 }
});

// ../townscaper-web/REACodeRefactoring/src/terrain/plaza-patch.js
var PLAZA = Object.freeze({
  blockCells: 2,
  // 一块 = 2 格（f010: 40px 格 / 一块约跨 2 格 —— 估计值）
  seamDarken: PATCH.innerDarken * 2,
  // 0.14：块边界一格压暗，代替"缝 + 软边"
  seamFrac: PATCH.seamW / PATCH.cell
  // 1.5/40 = 0.0375，用于判定边界格宽度
});
var hash22 = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function blockOf(cx, cz, block = PLAZA.blockCells) {
  return [Math.floor(cx / block), Math.floor(cz / block)];
}
function blockTone(cx, cz, block = PLAZA.blockCells) {
  const [bx, bz] = blockOf(cx, cz, block);
  return hash22(bx, bz) > 0.5 ? 1 : 0;
}
function onSeam(cx, cz, block = PLAZA.blockCells) {
  const [bx, bz] = blockOf(cx, cz, block);
  const eps = block * 0.25;
  for (const [dx, dz] of [[eps, 0], [-eps, 0], [0, eps], [0, -eps]]) {
    const [nx, nz] = blockOf(cx + dx, cz + dz, block);
    if (nx !== bx || nz !== bz) return true;
  }
  return false;
}
function plazaShade(cx, cz, o = {}) {
  const block = o.block ?? PLAZA.blockCells;
  let k = 1;
  if (o.seam !== false && onSeam(cx, cz, block)) k *= 1 - PLAZA.seamDarken;
  return k;
}

// ../townscaper-web/REACodeRefactoring/src/build/roof-band.js
var BAND3D = Object.freeze({
  bands: 5,
  // 一条坡上的带数（坡长 60px / 带 12px）
  subdiv: 4,
  // 每边细分数（16 格 → 32 三角/坡面）
  kEave: 0.86,
  // 檐口（t=0）
  kRidge: 1.04,
  // 屋脊（t=1）
  inkDarken: 0.55,
  // 带边界那一格的压暗比（墨线 / 背光面）
  inkFrac: 0.12,
  // 一格宽 ÷ 一条带 = 墨线占比
  minSlope: 1e-3
  // 高差小于这个数就当作平顶，不做分带
});
function bandShade(t, o = BAND3D) {
  const bands = o.bands ?? BAND3D.bands;
  const kk = o.kEave ?? BAND3D.kEave;
  const kr = o.kRidge ?? BAND3D.kRidge;
  const clamped = Math.max(0, Math.min(1, t));
  let k = kk + (kr - kk) * clamped;
  const pos = clamped * bands;
  const frac = pos - Math.floor(pos);
  const ink = frac < (o.inkFrac ?? BAND3D.inkFrac);
  if (ink) k *= o.inkDarken ?? BAND3D.inkDarken;
  return { k, ink, band: Math.min(bands - 1, Math.floor(pos)) };
}
function bandCuts(bands = BAND3D.bands, inkFrac = BAND3D.inkFrac) {
  const inkT = inkFrac / bands;
  const cuts = [0];
  for (let k = 1; k < bands; k++) {
    const bk = k / bands;
    cuts.push(Math.max(0, bk - inkT / 2), Math.min(1, bk + inkT / 2));
  }
  cuts.push(1);
  const out = [];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const a = cuts[i];
    const b = cuts[i + 1];
    if (b - a < 1e-6) continue;
    const ink = b - a <= inkFrac / bands * 1.5 + 1e-9;
    out.push({ a, b, ink });
  }
  return out;
}
var _cutKey = "";
var _cutCache = null;
function cutTable(bands, inkFrac) {
  const key = bands + "|" + inkFrac;
  if (key !== _cutKey) {
    _cutCache = bandCuts(bands, inkFrac);
    _cutKey = key;
  }
  return _cutCache;
}
function clipHalf(pts, ts, bound, keepAbove) {
  const inner = (t) => keepAbove ? t >= bound - 1e-9 : t <= bound + 1e-9;
  const outP = [];
  const outT = [];
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    const ti = ts[i];
    const tj = ts[j];
    const pi = pts[i];
    const pj = pts[j];
    const ii = inner(ti);
    const ij = inner(tj);
    if (ii) {
      outP.push(pi);
      outT.push(ti);
    }
    if (ii !== ij) {
      const d = tj - ti;
      if (Math.abs(d) > 1e-12) {
        const s = (bound - ti) / d;
        if (s > 1e-9 && s < 1 - 1e-9) {
          outP.push([pi[0] + (pj[0] - pi[0]) * s, pi[1] + (pj[1] - pi[1]) * s, pi[2] + (pj[2] - pi[2]) * s]);
          outT.push(bound);
        }
      }
    }
  }
  return { pts: outP, ts: outT };
}
function clipByT(pts, ts, lo, hi) {
  const low2 = clipHalf(pts, ts, lo, true);
  if (low2.pts.length < 3) return low2;
  return clipHalf(low2.pts, low2.ts, hi, false);
}
function emitBandedTri(tri, verts, ts, dir, color, shade, opts = {}) {
  const bands = opts.bands ?? BAND3D.bands;
  const inkFrac = opts.inkFrac ?? BAND3D.inkFrac;
  const kMin = Math.min(...ts);
  const kMax = Math.max(...ts);
  if (kMax - kMin < 1 / (bands * 6)) {
    tri(verts[0], verts[1], verts[2], dir, color, shade);
    return 1;
  }
  const slabs = cutTable(bands, inkFrac);
  let written = 0;
  for (let si = 0; si < slabs.length; si++) {
    const slab = slabs[si];
    if (slab.b <= kMin || slab.a >= kMax) continue;
    const inside2 = slab.a <= kMin + 1e-9 && slab.b >= kMax - 1e-9;
    const tMid = (slab.a + slab.b) / 2;
    const { k } = bandShade(tMid, { bands, inkFrac: -1 });
    const s = shade * k * (slab.ink ? opts.inkDarken ?? BAND3D.inkDarken : 1);
    if (inside2) {
      tri(verts[0], verts[1], verts[2], dir, color, s, s, s);
      written++;
      continue;
    }
    const cut = clipByT(verts, ts, Math.max(slab.a, kMin), Math.min(slab.b, kMax));
    if (cut.pts.length < 3) continue;
    const p = cut.pts;
    if (p.length === 3) {
      tri(p[0], p[1], p[2], dir, color, s, s, s);
      written++;
      continue;
    }
    for (let i = 1; i + 1 < p.length; i++) {
      tri(p[0], p[i], p[i + 1], dir, color, s, s, s);
      written++;
    }
  }
  return written || (tri(verts[0], verts[1], verts[2], dir, color, shade), 1);
}

// ../townscaper-web/REACodeRefactoring/src/core/house-kit.js
var EPS2 = 1e-9;
var PITCHES = [26, 29, 32, 35, 38, 41, 42, 44];
var THATCH = ["#d9b45e", "#c39a46", "#8f6d30"];
function roofHeightAt(tris, x, z) {
  let best = null;
  for (const [a, b, c] of tris) {
    const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
    if (Math.abs(d) < 1e-14) continue;
    const l1 = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, l2 = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d, l3 = 1 - l1 - l2;
    if (l1 < -EPS2 || l2 < -EPS2 || l3 < -EPS2) continue;
    const y = l1 * a[1] + l2 * b[1] + l3 * c[1];
    best = best === null ? y : Math.max(best, y);
  }
  return best;
}
function seatChimney(tris, ridge, eave, { t = 0.45, half = 0.035 } = {}) {
  if (!(t > 0 && t < 1) || !(half > 0)) throw new RangeError("invalid chimney seat");
  const x = ridge[0] + (eave[0] - ridge[0]) * t, z = ridge[2] + (eave[2] - ridge[2]) * t;
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => roofHeightAt(tris, x + u * half, z + v * half));
  const centre = roofHeightAt(tris, x, z);
  if (centre === null || corners.some((y) => y === null)) return null;
  return { x, z, base: Math.min(...corners), top: Math.max(...corners), centre, half };
}

// ../townscaper-web/REACodeRefactoring/src/core/opening-footprint.js
var OPENING_FRAME = 0.022;
var WINDOW_SILL_SCALE = 1.6;
function openingFootprint(a, b, t, width, { door = false, corner = 0.035 } = {}) {
  if (!a || !b || ![a.x, a.z, b.x, b.z, t, width, corner].every(Number.isFinite) || width <= 0 || corner < 0 || t < 0 || t > 1) throw new RangeError("invalid opening footprint");
  const length = Math.hypot(b.x - a.x, b.z - a.z), halfWidth = width / 2 + OPENING_FRAME * (door ? 1 : WINDOW_SILL_SCALE);
  if (!length || t * length - halfWidth < corner || (1 - t) * length - halfWidth < corner) return null;
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, halfWidth, length };
}
var propHash = (s, i, k) => {
  let h = Math.imul(s | 0, 374761393) ^ Math.imul(i | 0, 668265263) ^ Math.imul(k | 0, 2246822519);
  h = Math.imul(h ^ h >>> 13, 1274126177);
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
};
function propOverlap(A, B) {
  for (const box of [A, B]) for (let n = 0; n < box.length; n++) {
    const p = box[n], q = box[(n + 1) % box.length], L = Math.hypot(q.x - p.x, q.z - p.z) || 1, nx = -(q.z - p.z) / L, nz = (q.x - p.x) / L;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const t of A) {
      const d = t.x * nx + t.z * nz;
      a0 = Math.min(a0, d);
      a1 = Math.max(a1, d);
    }
    for (const t of B) {
      const d = t.x * nx + t.z * nz;
      b0 = Math.min(b0, d);
      b1 = Math.max(b1, d);
    }
    if (a1 < b0 - 1e-12 || b1 < a0 - 1e-12) return false;
  }
  return true;
}
var segD = (p, a, b) => {
  const ex = b.x - a.x, ez = b.z - a.z, L2 = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((p.x - a.x) * ex + (p.z - a.z) * ez) / L2));
  return Math.hypot(p.x - a.x - ex * t, p.z - a.z - ez * t);
};
var insideConvex = (p, poly) => {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], c = (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x);
    if (Math.abs(c) < 1e-14) continue;
    if (!s) s = Math.sign(c);
    else if (Math.sign(c) !== s) return false;
  }
  return true;
};
function frameDeviationDeg(q) {
  let worst = 0;
  for (let n = 0; n < 4; n++) {
    const a = q[n], b = q[(n + 1) % 4], d = q[(n + 3) % 4], v1 = [b.x - a.x, b.z - a.z], v2 = [d.x - a.x, d.z - a.z], c = (v1[0] * v2[0] + v1[1] * v2[1]) / (Math.hypot(...v1) * Math.hypot(...v2) || 1);
    worst = Math.max(worst, Math.abs(90 - Math.acos(Math.max(-1, Math.min(1, c))) * 180 / Math.PI));
  }
  return worst;
}
function placeProps(poly, { seed = 1, tries = 300, pad = 0.02, size = [0.03, 0.07], frame = "std", obstacles = [] } = {}) {
  if (!Array.isArray(poly) || poly.length < 3 || !Number.isInteger(tries) || tries < 1 || !(pad >= 0) || !["std", "local"].includes(frame)) throw new RangeError("invalid prop placement");
  const n = poly.length, cx = poly.reduce((s, p) => s + p.x, 0) / n, cz = poly.reduce((s, p) => s + p.z, 0) / n;
  const e = [poly[1].x - poly[0].x, poly[1].z - poly[0].z], el = Math.hypot(...e) || 1, ux = [e[0] / el, e[1] / el], uz = [-ux[1], ux[0]];
  const lu = [poly[1].x - poly[0].x, poly[1].z - poly[0].z], lv = [poly[n - 1].x - poly[0].x, poly[n - 1].z - poly[0].z], lul = Math.hypot(...lu) || 1, lvl = Math.hypot(...lv) || 1;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of poly) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minZ = Math.min(minZ, p.z);
    maxZ = Math.max(maxZ, p.z);
  }
  const props = [], placedObstacles = obstacles.map((o) => o.poly);
  let rejectedEdge = 0, rejectedOverlap = 0;
  for (let t = 0; t < tries; t++) {
    const x = minX + (maxX - minX) * propHash(seed, t, 1), z = minZ + (maxZ - minZ) * propHash(seed, t, 2), hu = size[0] + (size[1] - size[0]) * propHash(seed, t, 3), hv = size[0] + (size[1] - size[0]) * propHash(seed, t, 4);
    const c = { x, z }, rect = frame === "std" ? [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: x + ux[0] * a * hu + uz[0] * b * hv, z: z + ux[1] * a * hu + uz[1] * b * hv })) : [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: x + lu[0] / lul * a * hu + lv[0] / lvl * b * hv, z: z + lu[1] / lul * a * hu + lv[1] / lvl * b * hv }));
    if (!rect.every((p) => insideConvex(p, poly)) || Math.min(...rect.map((p) => Math.min(...poly.map((a, i) => segD(p, a, poly[(i + 1) % n]))))) < pad || !insideConvex(c, poly)) {
      rejectedEdge++;
      continue;
    }
    if (props.some((p) => propOverlap(p.poly, rect)) || placedObstacles.some((o) => propOverlap(o, rect))) {
      rejectedOverlap++;
      continue;
    }
    props.push({ poly: rect, x, z, hu, hv, frame });
  }
  let area = 0;
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n];
    area += a.x * b.z - b.x * a.z;
  }
  area = Math.abs(area) / 2;
  const propArea = props.reduce((s, p) => {
    let a = 0;
    for (let i = 0; i < 4; i++) {
      const P = p.poly[i], Q = p.poly[(i + 1) % 4];
      a += P.x * Q.z - Q.x * P.z;
    }
    return s + Math.abs(a) / 2;
  }, 0);
  return { props, coverage: propArea / area, rejectedEdge, rejectedOverlap, centre: { x: cx, z: cz }, frameDevMax: Math.max(0, ...props.map((p) => frameDeviationDeg(p.poly))) };
}

// ../townscaper-web/REACodeRefactoring/src/core/courtyards.js
function classifyCourtyards(world, { tops = Int32Array.from(world.cells, (c) => world.top(c)), quayWalls = false, lowWalls = null } = {}) {
  const cells = world.cells, seen = new Uint8Array(cells.length), mask = new Uint8Array(cells.length), components = [], openComponents = [];
  let quaySealed = 0;
  const ground = (c) => tops[c.id] === 1 && world.isBuilt(c, 1);
  const lowBlocked = lowWallPred(lowWalls);
  for (const start of cells) {
    if (seen[start.id] || !ground(start)) continue;
    const component = [], openings = [], stack = [start];
    seen[start.id] = 1;
    while (stack.length) {
      const c = stack.pop();
      component.push(c);
      for (let i = 0; i < c.n; i++) {
        const nb = world.neighbor(c, i);
        if (!nb) {
          if (quayWalls) quaySealed++;
          else openings.push({ cell: c.id, edge: i, reason: "grid-boundary" });
          continue;
        }
        if (ground(nb)) {
          if (!seen[nb.id]) {
            seen[nb.id] = 1;
            stack.push(nb);
          }
          continue;
        }
        if (quayWalls && tops[nb.id] === 0) {
          quaySealed++;
          continue;
        }
        if (!world.isSolid(nb, 2) || world.deckAt?.(nb, 2) === "arcade") {
          const top = tops[nb.id], openLayers = [];
          for (let lv = 2; lv <= Math.max(top, 2); lv++) if (!world.isSolid(nb, lv) || world.deckAt?.(nb, lv) === "arcade") openLayers.push(lv);
          const bridge2 = top > 2;
          openings.push({ cell: c.id, neighbor: nb.id, edge: i, reason: bridge2 ? "wall-layer-gap" : "ground-opening", openLayers, bridge: bridge2 });
        }
      }
    }
    if (openings.length) openComponents.push({ cells: component.map((c) => c.id), openings });
    else {
      components.push(component);
      for (const c of component) mask[c.id] = 1;
    }
  }
  const subregions = [], lowWallSet = /* @__PURE__ */ new Set();
  for (const comp of components) {
    if (!lowBlocked) {
      subregions.push(comp.map((c) => c.id));
      continue;
    }
    const inside2 = new Set(comp.map((c) => c.id)), regions = [];
    for (const s of comp) {
      if (!inside2.has(s.id)) continue;
      const region = [], st = [s];
      inside2.delete(s.id);
      while (st.length) {
        const c = st.pop();
        region.push(c.id);
        for (let i = 0; i < c.n; i++) {
          const nb = world.neighbor(c, i);
          if (!nb || !inside2.has(nb.id)) continue;
          if (lowBlocked(c.id, nb.id)) {
            lowWallSet.add(c.id < nb.id ? c.id + ":" + nb.id : nb.id + ":" + c.id);
            continue;
          }
          inside2.delete(nb.id);
          st.push(nb);
        }
      }
      regions.push(region);
    }
    subregions.push(regions);
  }
  return { mask, components, openComponents, quaySealed, subregions, lowWallEdges: [...lowWallSet].sort() };
}
function lowWallPred(lowWalls) {
  if (!lowWalls) return null;
  if (typeof lowWalls === "function") return (a, b) => !!lowWalls(a, b) || !!lowWalls(b, a);
  const set = /* @__PURE__ */ new Set();
  for (const e of lowWalls) {
    if (typeof e === "string") set.add(e);
    else if (e && e.length >= 2) set.add(e[0] + ":" + e[1]);
  }
  return set.size ? (a, b) => set.has(a + ":" + b) || set.has(b + ":" + a) : null;
}

// ../townscaper-web/REACodeRefactoring/src/build/courtyard-grass.js
function planCourtyardGrass(world, courtyard, { path = null } = {}) {
  if (!world || !world.cells || !courtyard) throw new TypeError("planCourtyardGrass(world, courtyard)");
  const n = world.cells.length;
  const grass = new Uint8Array(n);
  const components = [];
  for (let c = 0; c < courtyard.components.length; c++) {
    const comp = courtyard.components[c];
    const raw = courtyard.subregions?.[c] ?? null;
    const subregions = raw ? typeof raw[0] === "number" ? [[...raw]] : raw.map((s) => [...s]) : null;
    let grassCells = 0, pathCells = 0;
    for (const cell of comp) {
      grass[cell.id] = 1;
      grassCells++;
      if (path && path[cell.id]) pathCells++;
    }
    components.push({
      cells: comp.map((c2) => c2.id),
      subregions,
      subregionCount: subregions ? subregions.length : 1,
      grassCells,
      pathCells,
      // 草在小径底下：pathCells 仍计入 grassCells，渲染时先铺草再叠径
      grassUnderPath: pathCells
    });
  }
  let openCells = 0;
  for (const oc of courtyard.openComponents || []) openCells += oc.cells.length;
  return {
    grass,
    components,
    stats: {
      enclosed: courtyard.components.length,
      grassCells: grass.reduce((a, b) => a + b, 0),
      openComponents: (courtyard.openComponents || []).length,
      openCellsSkipped: openCells,
      lowWallEdges: (courtyard.lowWallEdges || []).length
    }
  };
}

// ../townscaper-web/REACodeRefactoring/src/core/garden-paths.js
function gardenPaths(cells, neighbors, { minCells = 6, maxCells = 2e4 } = {}) {
  if (cells.length > maxCells) throw new RangeError("garden path cell budget");
  const result = { path: /* @__PURE__ */ new Set(), hub: null, endpoints: [], reachable: 0 };
  if (cells.length < minCells) return result;
  const ordered = [...cells].sort((a, b) => a.id - b.id), byId = new Map(ordered.map((c) => [c.id, c]));
  if (byId.size !== ordered.length || ordered.some((c) => !Number.isFinite(c.cx + c.cz))) throw new TypeError("unique finite garden cells required");
  const n = ordered.length, mx = ordered.reduce((s, c) => s + c.cx, 0) / n, mz = ordered.reduce((s, c) => s + c.cz, 0) / n;
  let xx = 0, zz = 0, xz = 0;
  for (const c of ordered) {
    const x = c.cx - mx, z = c.cz - mz;
    xx += x * x;
    zz += z * z;
    xz += x * z;
  }
  const angle = 0.5 * Math.atan2(2 * xz, xx - zz), ux = Math.cos(angle), uz = Math.sin(angle);
  const rank = (value) => ordered.reduce((a, c) => value(c) < value(a) - 1e-10 ? c : a, ordered[0]);
  const hub = rank((c) => (c.cx - mx) ** 2 + (c.cz - mz) ** 2);
  const parent = /* @__PURE__ */ new Map([[hub.id, null]]), queue = [hub];
  for (let i = 0; i < queue.length; i++) for (const raw of [...neighbors(queue[i])].filter(Boolean).sort((a, b) => a.id - b.id)) {
    const c = byId.get(raw.id);
    if (!c || parent.has(c.id)) continue;
    parent.set(c.id, queue[i].id);
    queue.push(c);
  }
  result.hub = hub.id;
  result.reachable = parent.size;
  if (parent.size !== n) throw new RangeError("courtyard must be connected");
  for (const [x, z] of [[ux, uz], ...n >= 10 ? [[-uz, ux]] : []]) for (const sign of [-1, 1]) {
    const end = rank((c) => sign * ((c.cx - mx) * x + (c.cz - mz) * z));
    if (!result.endpoints.includes(end.id)) result.endpoints.push(end.id);
    for (let id = end.id; id !== null; id = parent.get(id)) result.path.add(id);
  }
  return result;
}

// ../townscaper-web/REACodeRefactoring/src/core/ladder-profile.js
function ladderProfile(foot, lip, { side: side2 = { x: 1, y: 0, z: 0 }, width = 0.18, over = 0.08, spacing = 0.08 } = {}) {
  if (![foot?.x, foot?.y, foot?.z, lip?.x, lip?.y, lip?.z, side2.x, side2.y, side2.z, width, over, spacing].every(Number.isFinite) || width <= 0 || over < 0 || spacing <= 0) throw new RangeError("ladder settings");
  const dx = lip.x - foot.x, dy = lip.y - foot.y, dz = lip.z - foot.z, length = Math.hypot(dx, dy, dz);
  if (length <= 1e-8 || dy <= 0 || Math.ceil((length + over) / spacing) > 1e3) throw new RangeError("ladder anchors/budget");
  const axis = { x: dx / length, y: dy / length, z: dz / length }, dot = side2.x * axis.x + side2.y * axis.y + side2.z * axis.z, s = { x: side2.x - dot * axis.x, y: side2.y - dot * axis.y, z: side2.z - dot * axis.z }, sl = Math.hypot(s.x, s.y, s.z);
  if (sl < 1e-8) throw new RangeError("parallel ladder side");
  for (const k of ["x", "y", "z"]) s[k] /= sl;
  const at = (d, offset = 0) => ({ x: foot.x + axis.x * d + s.x * offset, y: foot.y + axis.y * d + s.y * offset, z: foot.z + axis.z * d + s.z * offset }), head = at(length + over), rails = [-1, 1].map((sign) => ({ a: at(0, sign * width / 2), b: at(length + over, sign * width / 2) })), rungs = [];
  for (let i = 1; i * spacing < length + over; i++) rungs.push({ a: at(i * spacing, -width / 2), b: at(i * spacing, width / 2), distance: i * spacing });
  return { foot: { ...foot }, lip: { ...lip }, head, length, axis, width, spacing, rails, rungs };
}

// ../townscaper-web/REACodeRefactoring/src/build/steel-r56.js
var LEG = 0.045;
var TIE = 0.032;
var BRACE = 0.022;
function legLanding(world, p, lv, { exclude = null } = {}) {
  const ids = world.grid.vertexCells.get(p.id) || [];
  for (let l = lv - 1; l >= 1; l--) {
    const sup = ids.map((id) => world.cells[id]).filter((c) => world.isSolid(c, l));
    if (!sup.length) continue;
    const flatOf = (c) => world.isRock(c, l) || l === 1 || world.isSolid(c, l + 1);
    const flat = sup.find(flatOf);
    return { level: l, flat: !!flat, cell: (flat ?? sup.find((c) => c !== exclude) ?? sup[0]).id, support: sup.map((c) => c.id) };
  }
  return { level: 0, flat: true, cell: -1, support: [] };
}
function solveTieLevels(bays, { maxGap = 2, seed = 1 } = {}) {
  if (!bays.length) return { ties: [], solutions: 0, checked: 0 };
  const lo = Math.min(...bays.map((b) => b.lo)), hi = Math.max(...bays.map((b) => b.hi));
  const cand = [];
  for (let m = lo + 1; m <= hi; m++) cand.push(m);
  const C = cand.filter((m) => m < hi);
  if (C.length > 12) C.splice(0, C.length - 12);
  const ok = (set) => {
    for (let i = 1; i < set.length; i++) if (set[i] - set[i - 1] < 2) return false;
    for (const b of bays) {
      const pts = [b.lo, ...set.filter((m) => m > b.lo && m < b.hi), b.hi];
      for (let i = 1; i < pts.length; i++) if (pts[i] - pts[i - 1] > maxGap) return false;
    }
    return true;
  };
  let best = null, sols = [], checked = 0;
  for (let mask = 0; mask < 1 << C.length; mask++) {
    const set = C.filter((_, i) => mask >> i & 1);
    checked++;
    if (!ok(set)) continue;
    if (best === null || set.length < best) {
      best = set.length;
      sols = [];
    }
    if (set.length === best) sols.push(set);
  }
  if (!sols.length) return { ties: [], solutions: 0, checked, unsat: true };
  const pick = sols[Math.floor(hash01(seed * 9973 + 17) * sols.length) % sols.length];
  return { ties: pick, solutions: sols.length, checked };
}
function emitSteelFrame(w, world, jobs, { L, K, posts, crank = 0.24, maxGap = 2 }) {
  const grid = world.grid, cells = world.cells;
  const legs = /* @__PURE__ */ new Map();
  const blocks = [];
  for (const { c, lv } of jobs) {
    const below = lv - 1, yBase = (lv - 1) * L, corners = [];
    for (let k = 0; k < c.n; k++) {
      const p = c.pts[k];
      const sharing = grid.vertexCells.get(p.id) || [];
      if (sharing.some((id) => world.isSolid(cells[id], below))) continue;
      corners.push(k);
      const key = p.id * 64 + lv;
      if (legs.has(key)) {
        legs.get(key).blocks.push(c.id);
        continue;
      }
      const land = legLanding(world, p, lv, { exclude: c });
      const x = mix(p.x, c.cx, 0.06), z = mix(p.z, c.cz, 0.06);
      const leg = { key, vid: p.id, lv, cell: c.id, blocks: [c.id], top: [x, yBase, z], landLevel: land.level, landCell: land.cell, flat: land.flat, support: land.support, crank: null };
      if (!land.flat && land.cell >= 0) {
        const s = cells[land.cell];
        const fx = mix(p.x, s.cx, crank), fz = mix(p.z, s.cz, crank);
        leg.crank = { foot: [fx, land.level * L, fz], knee: Math.min(yBase - 0.05, land.level * L + Math.max(0.35 * L, Math.hypot(fx - x, fz - z) * 1.6)) };
      }
      legs.set(key, leg);
    }
    blocks.push({ c, lv, yBase, corners });
  }
  const parent = new Map(blocks.map((b, i) => [b.c.id * 64 + b.lv, b.c.id * 64 + b.lv]));
  const find = (k) => {
    while (parent.get(k) !== k) {
      parent.set(k, parent.get(parent.get(k)));
      k = parent.get(k);
    }
    return k;
  };
  for (const leg of legs.values()) for (const b of leg.blocks.slice(1)) parent.set(find(b * 64 + leg.lv), find(leg.blocks[0] * 64 + leg.lv));
  const bays = [];
  for (const b of blocks) for (let e = 0; e < b.c.n; e++) {
    const k0 = e, k1 = (e + 1) % b.c.n;
    if (!b.corners.includes(k0) || !b.corners.includes(k1)) continue;
    const l0 = legs.get(b.c.pts[k0].id * 64 + b.lv), l1 = legs.get(b.c.pts[k1].id * 64 + b.lv);
    bays.push({ block: b, l0, l1, cluster: find(b.c.id * 64 + b.lv), lo: Math.max(l0.landLevel, l1.landLevel), hi: b.lv - 1, straight: !l0.crank && !l1.crank });
  }
  const clusters = /* @__PURE__ */ new Map();
  for (const bay of bays) if (bay.straight) (clusters.get(bay.cluster) ?? clusters.set(bay.cluster, []).get(bay.cluster)).push(bay);
  const tieOf = /* @__PURE__ */ new Map(), clusterLog = [];
  for (const [id, list] of clusters) {
    const sol = solveTieLevels(list.map((b) => ({ lo: b.lo, hi: b.hi })), { maxGap, seed: id });
    tieOf.set(id, sol.ties);
    clusterLog.push({ cluster: id, bays: list.length, ties: sol.ties, solutions: sol.solutions, checked: sol.checked, unsat: !!sol.unsat });
  }
  const joint = (x, y, z) => w.box(x, y - 0.03, z, 0.075, 0.06, 0.075, K.steel, 0.8);
  const pad = K.band;
  let ties = 0, braces = 0, joints = 0, cranks = 0;
  const jointSeen = /* @__PURE__ */ new Set();
  for (const leg of legs.values()) {
    w.at?.(cells[leg.cell]);
    const [x, yTop, z] = leg.top;
    if (leg.crank) {
      const { foot, knee } = leg.crank;
      w.beam([x, knee, z], [x, yTop, z], LEG, K.steel, 1);
      w.beam([foot[0], foot[1] + 0.06, foot[2]], [x, knee, z], LEG, K.steel, 0.95);
      joint(x, knee + 0.03, z);
      joints++;
      w.box(foot[0], foot[1] - 0.02, foot[2], 0.11, 0.1, 0.11, pad, 1);
      cranks++;
    } else {
      w.beam([x, leg.landLevel * L, z], [x, yTop, z], LEG, K.steel, 1);
      if (leg.landLevel === 0) posts.push({ x, z });
    }
  }
  for (const bay of bays) {
    const { block, l0, l1 } = bay;
    w.at?.(block.c);
    const a = [l0.top[0], l0.top[2]], b = [l1.top[0], l1.top[2]], yBase = block.yBase;
    const yg = yBase - 0.05, span = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const yFoot = Math.max(l0.crank ? l0.crank.knee : l0.landLevel * L, l1.crank ? l1.crank.knee : l1.landLevel * L);
    const drop = Math.min(0.25, (yBase - yFoot) * 0.4);
    w.beam([a[0], yg, a[1]], [b[0], yg, b[1]], 0.035, K.steel, 0.95);
    w.beam([a[0], yg - drop, a[1]], [mix(a[0], b[0], 0.3), yg, mix(a[1], b[1], 0.3)], BRACE, K.steel, 0.9);
    w.beam([b[0], yg - drop, b[1]], [mix(b[0], a[0], 0.3), yg, mix(b[1], a[1], 0.3)], BRACE, K.steel, 0.9);
    braces += 2;
    if (!bay.straight) continue;
    for (const m of tieOf.get(bay.cluster) ?? []) {
      if (m <= bay.lo || m >= bay.hi) continue;
      const y = m * L, dr = Math.min(0.2, 0.4 * L, span * 0.35);
      w.beam([a[0], y, a[1]], [b[0], y, b[1]], TIE, K.steel, 0.92);
      w.beam([a[0], y - dr, a[1]], [mix(a[0], b[0], 0.32), y, mix(a[1], b[1], 0.32)], BRACE, K.steel, 0.88);
      w.beam([b[0], y - dr, b[1]], [mix(b[0], a[0], 0.32), y, mix(b[1], a[1], 0.32)], BRACE, K.steel, 0.88);
      ties++;
      braces += 2;
      for (const l of [l0, l1]) {
        const k = "j" + l.key + ":" + m;
        if (!jointSeen.has(k)) {
          jointSeen.add(k);
          joint(l.top[0], y + 0.03, l.top[2]);
          joints++;
        }
      }
    }
  }
  const ladders = [];
  for (const [id, list] of clusters) {
    const cand = list.filter((b) => b.lo === 1 && b.hi - b.lo >= 2);
    if (!cand.length) continue;
    const bay = cand[Math.floor(hash01(id * 131 + 7) * cand.length) % cand.length], { l0, l1, block } = bay;
    const mx = (l0.top[0] + l1.top[0]) / 2, mz = (l0.top[2] + l1.top[2]) / 2, ex = l1.top[0] - l0.top[0], ez = l1.top[2] - l0.top[2], el = Math.hypot(ex, ez) || 1;
    const prof = ladderProfile({ x: mx, y: L, z: mz }, { x: mx, y: block.yBase - 0.05, z: mz }, { side: { x: ex / el, y: 0, z: ez / el }, width: Math.min(0.16, el * 0.4), over: 0, spacing: 0.08 });
    w.at?.(block.c);
    for (const r of prof.rails) w.beam([r.a.x, r.a.y, r.a.z], [r.b.x, r.b.y, r.b.z], 0.014, K.rail, 1);
    for (const r of prof.rungs) w.beam([r.a.x, r.a.y, r.a.z], [r.b.x, r.b.y, r.b.z], 9e-3, K.rail, 0.95);
    ladders.push({ cluster: id, cell: block.c.id, lv: block.lv, rungs: prof.rungs.length, length: prof.length });
  }
  return { legs: [...legs.values()], blocks: blocks.length, bays: bays.length, ties, braces, joints, cranks, ladders, clusters: clusterLog };
}

// ../townscaper-web/REACodeRefactoring/src/build/yard-r56.js
function planYardWalls(world, { components = null, path = null } = {}) {
  const cells = world.cells, n = cells.length;
  if (!components) components = classifyCourtyards(world).components;
  if (!path) {
    path = new Uint8Array(n);
    for (const comp of components) for (const id of gardenPaths(comp, (c) => Array.from({ length: c.n }, (_, i) => world.neighbor(c, i))).path) path[id] = 1;
  }
  const yard = new Uint8Array(n);
  for (const comp of components) for (const c of comp) yard[c.id] = 1;
  const plotOf = new Int32Array(n).fill(-1), plots = [];
  for (const comp of components) for (const s of comp) {
    if (path[s.id] || plotOf[s.id] >= 0) continue;
    const id = plots.length, list = [], st = [s];
    plotOf[s.id] = id;
    while (st.length) {
      const c = st.pop();
      list.push(c.id);
      for (let i = 0; i < c.n; i++) {
        const o = world.neighbor(c, i);
        if (o && yard[o.id] && !path[o.id] && plotOf[o.id] < 0) {
          plotOf[o.id] = id;
          st.push(o);
        }
      }
    }
    plots.push({ id, cells: list, edges: [], gate: null });
  }
  const walls = [];
  for (const c of cells) {
    if (!yard[c.id] || path[c.id]) continue;
    for (let i = 0; i < c.n; i++) {
      const o = world.neighbor(c, i);
      if (!o || !yard[o.id] || !path[o.id]) continue;
      const a = c.pts[i], b = c.pts[(i + 1) % c.n];
      const e = { lawn: c.id, path: o.id, edge: i, a: [a.x, a.z], b: [b.x, b.z], plot: plotOf[c.id], gate: false };
      walls.push(e);
      plots[e.plot].edges.push(walls.length - 1);
    }
  }
  for (const p of plots) {
    if (!p.edges.length) continue;
    let cx = 0, cz = 0;
    for (const id of p.cells) {
      cx += cells[id].cx;
      cz += cells[id].cz;
    }
    cx /= p.cells.length;
    cz /= p.cells.length;
    let best = -1, bd = Infinity;
    for (const k of p.edges) {
      const e = walls[k], d = Math.hypot((e.a[0] + e.b[0]) / 2 - cx, (e.a[1] + e.b[1]) / 2 - cz) + 1e-3 * hash01(e.lawn * 31 + e.edge);
      if (d < bd) {
        bd = d;
        best = k;
      }
    }
    walls[best].gate = true;
    p.gate = best;
  }
  return { yard, path, plots, walls };
}
function drawYardWalls(w, world, plan, { L, K, h = 0.11, t = 0.018 }) {
  const y = L + 6e-3;
  const slab = (a, b, y0, y1, th, col, sh = 1) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * th, nz = dx / l * th;
    const P = (p, s, yy) => [p[0] + nx * s, yy, p[1] + nz * s];
    w.quad(P(a, 1, y0), P(b, 1, y0), P(b, 1, y1), P(a, 1, y1), [nx, 0, nz], col, sh);
    w.quad(P(a, -1, y0), P(b, -1, y0), P(b, -1, y1), P(a, -1, y1), [-nx, 0, -nz], col, sh * 0.92);
    w.quad(P(a, 1, y1), P(b, 1, y1), P(b, -1, y1), P(a, -1, y1), UP, K.frame, 0.9);
    w.quad(P(a, 1, y0), P(a, -1, y0), P(a, -1, y1), P(a, 1, y1), [-dx, 0, -dz], col, 0.85);
    w.quad(P(b, 1, y0), P(b, -1, y0), P(b, -1, y1), P(b, 1, y1), [dx, 0, dz], col, 0.85);
  };
  let segs = 0, gates = 0;
  for (const e of plan.walls) {
    w.at?.(world.cells[e.lawn]);
    if (world.streetDetails) {
      const c = world.cells[e.lawn];
      for (const u of [0.18, 0.43, 0.68, 0.89]) {
        if (e.gate && u > 0.24 && u < 0.76) continue;
        const x = mix(e.a[0], e.b[0], u), z = mix(e.a[1], e.b[1], u);
        const d = Math.hypot(c.cx - x, c.cz - z);
        if (d < 0.14) continue;
        const r2 = 0.058 + 0.036 * hash01(c.id * 79 + u * 100);
        w.blob(mix(x, c.cx, 0.105 / d), y + r2 * 0.75, mix(z, c.cz, 0.105 / d), r2, r2, u < 0.5 ? K.tree : K.treeLight);
      }
      if (!e.gate) slab(e.a, e.b, y + h, y + h + 0.018, t + 9e-3, K.frame, 1.08);
    }
    if (!e.gate) {
      slab(e.a, e.b, y, y + h, t, K.stone, 1);
      segs++;
      continue;
    }
    const g0 = [mix(e.a[0], e.b[0], 0.3), mix(e.a[1], e.b[1], 0.3)], g1 = [mix(e.a[0], e.b[0], 0.7), mix(e.a[1], e.b[1], 0.7)];
    slab(e.a, g0, y, y + h, t, K.stone, 1);
    slab(g1, e.b, y, y + h, t, K.stone, 1);
    segs += 2;
    const ph = h * 1.9, r = Math.hypot(g1[0] - g0[0], g1[1] - g0[1]) / 2;
    w.beam([g0[0], y, g0[1]], [g0[0], y + ph, g0[1]], 2 * t + 0.01, K.stone, 1.05);
    w.beam([g1[0], y, g1[1]], [g1[0], y + ph, g1[1]], 2 * t + 0.01, K.stone, 1.05);
    let prev = null;
    for (let s = 0; s <= 6; s++) {
      const th = Math.PI * s / 6, u = 0.5 - 0.5 * Math.cos(th), p = [mix(g0[0], g1[0], u), y + ph + r * Math.sin(th), mix(g0[1], g1[1], u)];
      if (prev) w.beam(prev, p, t * 1.6, K.stone, 1.1);
      prev = p;
    }
    gates++;
  }
  return { segs, gates, plots: plan.plots.length, walls: plan.walls.length };
}

// ../townscaper-web/REACodeRefactoring/src/build/canal-bridge-r56.js
var mix2 = (a, b, t) => a + (b - a) * t;
function canalBridgeAxis(world, c) {
  if (!c || c.n !== 4 || !world.isBuilt(c, 1)) return -1;
  const nb = (i) => world.neighbor(c, i % 4);
  const water = (o) => o !== null && !world.isSolid(o, 1);
  const bank = (o) => o !== null && world.isSolid(o, 1);
  for (const i of [0, 1]) if (water(nb(i)) && water(nb(i + 2)) && bank(nb(i + 1)) && bank(nb(i + 3))) return i;
  return -1;
}
function canalArchParams(L, { k = 0.38, ys = 0, ring = 0.05, len = Infinity } = {}) {
  const ya = L - 0.055, rise = Math.min(ya - ring - 0.02 - ys, k * len * 1.4);
  if (!(rise > 0)) throw new RangeError("canal arch: storey too low");
  return { k, ys, rise, ya, ring };
}
function quayProfile(L) {
  const rows = [[0, 0.085], [0.1 * L, 0.06], [0.3 * L, 0.022], [0.62 * L, 4e-3], [L - 0.055, 0]];
  const f = (y) => {
    if (y <= rows[0][0]) return rows[0][1];
    for (let r = 0; r + 1 < rows.length; r++) if (y <= rows[r + 1][0]) return mix2(rows[r][1], rows[r + 1][1], (y - rows[r][0]) / (rows[r + 1][0] - rows[r][0]));
    return 0;
  };
  return { rows, f };
}
function canalBridgeFace(w, world, c, i, ctx) {
  const axis = canalBridgeAxis(world, c);
  if (axis < 0 || i !== axis && i !== axis + 2) return false;
  const { L, K, flare, log, voussoirs = true, segments = 12 } = ctx;
  const { rows, f } = quayProfile(L);
  const face = (j) => {
    const a = c.pts[j % 4], b = c.pts[(j + 1) % 4], [nx, nz] = edgeOut(c, j % 4);
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const P = (s, y, extra = 0) => {
      const o = f(y) + extra;
      if (s <= 1e-9 && flare) {
        const q = flare(a, o);
        return [q[0], y, q[1]];
      }
      if (s >= 1 - 1e-9 && flare) {
        const q = flare(b, o);
        return [q[0], y, q[1]];
      }
      return [mix2(a.x, b.x, s) + nx * o, y, mix2(a.z, b.z, s) + nz * o];
    };
    return { a, b, nx, nz, len, P };
  };
  const F = face(i), out = [F.nx, 0, F.nz];
  const { k, ys, rise, ya } = canalArchParams(L, { len: F.len });
  const xl = 0.5 - k, xr = 0.5 + k;
  const th = (q) => q * Math.PI / segments;
  const arch = (q) => ({ s: 0.5 - k * Math.cos(th(q)), y: ys + rise * Math.sin(th(q)) });
  const shade = (r) => (0.86 + 0.05 * r) * (0.96 + 0.08 * (((c.id * 7 + i * 3 + r) * 2654435761 >>> 0) % 1e3) / 1e3);
  for (let r = 0; r < rows.length - 1; r++) {
    const [y0] = rows[r], [y1] = rows[r + 1], col = r < 2 ? K.stoneDark : K.stone;
    w.quad(F.P(0, y0), F.P(xl, y0), F.P(xl, y1), F.P(0, y1), out, col, shade(r));
    w.quad(F.P(xr, y0), F.P(1, y0), F.P(1, y1), F.P(xr, y1), out, col, shade(r));
  }
  for (let q = 0; q < segments; q++) {
    const p0 = arch(q), p1 = arch(q + 1);
    w.quad(F.P(p0.s, p0.y), F.P(p1.s, p1.y), F.P(p1.s, ya), F.P(p0.s, ya), out, K.stone, 0.95);
  }
  {
    const o = 0.012, yb = L + 6e-3, a = F.a, b = F.b, nx = F.nx, nz = F.nz;
    w.quad([a.x + nx * o, ya, a.z + nz * o], [b.x + nx * o, ya, b.z + nz * o], [b.x + nx * o, yb, b.z + nz * o], [a.x + nx * o, yb, a.z + nz * o], out, K.band, 1);
    w.quad([a.x, ya, a.z], [b.x, ya, b.z], [b.x + nx * o, ya, b.z + nz * o], [a.x + nx * o, ya, a.z + nz * o], DOWN, K.band, 0.7);
    w.quad([a.x, yb, a.z], [b.x, yb, b.z], [b.x + nx * o, yb, b.z + nz * o], [a.x + nx * o, yb, a.z + nz * o], UP, K.band, 1.05);
  }
  let wedges = 0;
  const spanW = 2 * k * F.len;
  if (voussoirs) {
    const ring = archVoussoirs(spanW, rise, { thickness: 0.045, count: 9 });
    for (const wd of ring.wedges) {
      const key = wd === ring.keystone, Q = (p) => F.P(xl + (xr - xl) * p.u, ys + p.y, 6e-3);
      w.quad(Q(wd.quad[0]), Q(wd.quad[3]), Q(wd.quad[2]), Q(wd.quad[1]), out, key ? K.stoneDark : K.frame, key ? 1 : 0.9 + 0.08 * (wd.index % 2));
      wedges++;
    }
  }
  let vault2 = 0;
  if (i === axis) {
    const G = face(axis + 2), riseG = canalArchParams(L, { len: G.len }).rise;
    const archG = (q) => ({ s: 0.5 - k * Math.cos(th(q)), y: ys + riseG * Math.sin(th(q)) });
    const cx = c.cx, cz = c.cz;
    for (let q = 0; q < segments; q++) {
      const p0 = arch(q), p1 = arch(q + 1);
      const g0 = archG(q), g1 = archG(q + 1);
      const A0 = F.P(p0.s, p0.y), A1 = F.P(p1.s, p1.y), B1 = G.P(1 - g1.s, g1.y), B0 = G.P(1 - g0.s, g0.y);
      const e1 = [A1[0] - A0[0], A1[1] - A0[1], A1[2] - A0[2]], e2 = [B0[0] - A0[0], B0[1] - A0[1], B0[2] - A0[2]];
      let nrm = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const l = Math.hypot(...nrm) || 1;
      nrm = nrm.map((v) => v / l);
      const mid = [(A0[0] + B1[0]) / 2, (A0[1] + B1[1]) / 2, (A0[2] + B1[2]) / 2], toC = [cx - mid[0], ys - mid[1], cz - mid[2]];
      if (nrm[0] * toC[0] + nrm[1] * toC[1] + nrm[2] * toC[2] < 0) nrm = nrm.map((v) => -v);
      w.quad(A0, A1, B1, B0, nrm, K.stoneDark, 0.72 + 0.1 * Math.sin(th(q + 0.5)));
      vault2++;
    }
  }
  log?.push({ cell: c.id, face: i, axis, span: spanW, rise, ys, crown: ys + rise, deck: L, wedges, vault: vault2, clearance: rise });
  return true;
}

// ../townscaper-web/REACodeRefactoring/src/build/church-porch.js
var MEASURED = {
  pxPerUnit: 96,
  // 龛宽 = 96px，当作 1 个"门廊宽"单位
  nicheW: 96,
  nicheH: 176,
  aspectWH: 0.545,
  // 96/176
  riseOverHalf: 0.79,
  // 38/48
  recessBand: 11,
  // 左拱肩可见带宽 px
  recessRatio: 0.11,
  // 11/96
  doorW: 45,
  doorH: 68,
  doorAspect: 0.66,
  doorOverNiche: 0.469,
  // 45/96
  transomY: 332,
  fanMuntins: 7,
  coursePitch: 25,
  // px
  coursePitchRatio: 0.26,
  // 25/96
  blockLen: 40,
  steps: 3,
  stepH: 12,
  railH: 40,
  railPosts: 2,
  lum: { wall: 247.3, nicheTop: 208.7, nicheRight: 191.1, door: 148.8, step: 116.6, rail: 79.3 },
  rgb: {
    wall: [251, 248, 234],
    nicheTop: [214, 208, 198],
    nicheRight: [192, 192, 184],
    door: [143, 151, 153],
    step: [106, 120, 127],
    rail: [66, 82, 100],
    glass: [171, 177, 170]
  }
};
var clamp2 = (v, a, b) => v < a ? a : v > b ? b : v;
var lerp2 = (a, b, t) => a + (b - a) * t;
function courses(h = MEASURED.nicheH, pitch = MEASURED.coursePitch) {
  const out = [];
  for (let y = pitch; y < h - 2; y += pitch) out.push(y);
  return out;
}
function blockJoints(w, blockLen = MEASURED.blockLen, coursePitch = MEASURED.coursePitch, h = MEASURED.nicheH) {
  const rows = Math.max(1, Math.floor(h / coursePitch));
  const out = [];
  for (let r = 0; r < rows; r++) {
    const y = r * coursePitch;
    const off = r % 2 * blockLen * 0.5;
    const xs = [];
    for (let x = -w / 2 + off + blockLen; x < w / 2 - 4; x += blockLen) xs.push(x);
    out.push({ y, xs, off });
  }
  return out;
}
function soffitShade(s, leftLum = 225, rightLum = MEASURED.lum.nicheRight) {
  const t = 0.5 - 0.5 * Math.cos(Math.PI * clamp2(s, 0, 1));
  return lerp2(leftLum, rightLum, t);
}

// ../townscaper-web/REACodeRefactoring/src/build/church-niche-r56.js
var mix3 = (a, b, t) => a + (b - a) * t;
var NICHE_INNER = "#5b86c4";
function nicheShape(edgeLen, L) {
  const width = Math.min(0.34, edgeLen * 0.6);
  if (width < 0.2) return null;
  const y = L + 0.06, top = 3 * L - 0.08, height = top - y, rad = width / 2;
  return { t: 0.5, y, width, height, rad, spring: top - rad, depth: 0.12, frame: 0.03 };
}
function churchNiches(w, world, ctx) {
  const { L, K, door, house, placed, wallColor, log } = ctx;
  const holes = /* @__PURE__ */ new Map();
  for (const { key } of door.values()) {
    const [cid, ei] = key.split(":").map(Number), c = world.cells[cid], nb = world.neighbor(c, ei);
    if (!c || !world.isBuilt(c, 2) || !world.isBuilt(c, 3) || nb && (world.isSolid(nb, 2) || world.isSolid(nb, 3))) continue;
    const a = c.pts[ei], b = c.pts[(ei + 1) % c.n], len = Math.hypot(b.x - a.x, b.z - a.z);
    const S = nicheShape(len, L);
    if (!S) continue;
    const hole = { t: S.t, y: S.y, width: S.width, height: S.height };
    holes.set(key, hole);
    const mx = mix3(a.x, b.x, S.t), mz = mix3(a.z, b.z, S.t), hw = S.width / 2 + S.frame;
    for (const lv of [2, 3]) (placed.get(lv) || placed.set(lv, []).get(lv)).push([mx, mz, hw]);
    w.at?.(c);
    const back = drawNiche(w, c, ei, S, { K, wall: wallColor(c), inner: w.c(NICHE_INNER), L, porch: world.churchPorch !== false, rail: w.c("#425264") });
    log?.push({ cell: cid, edge: ei, house: house[cid], ...S, ...back, levels: [2, 3], bottom: S.y, top: S.y + S.height });
  }
  return holes;
}
function drawNiche(w, c, i, S, { K, wall, inner, L, porch = false, rail = null }) {
  const a = c.pts[i], b = c.pts[(i + 1) % c.n], [nx, nz] = edgeOut(c, i), len = Math.hypot(b.x - a.x, b.z - a.z);
  const ex = (b.x - a.x) / len, ez = (b.z - a.z) / len, out = [nx, 0, nz];
  const P = (x, y2, o2) => [mix3(a.x, b.x, S.t + x / len) + nx * o2, y2, mix3(a.z, b.z, S.t + x / len) + nz * o2];
  const { rad, spring, depth: d, frame, y } = S, N = 14;
  const reveal = wall.clone().multiplyScalar(0.62);
  const arc = (k, r, o2) => {
    const an = Math.PI - k * Math.PI / N;
    return P(Math.cos(an) * r, spring + Math.sin(an) * r, o2);
  };
  for (const side2 of [-1, 1]) {
    const x0 = side2 * rad, x1 = side2 * (rad + frame);
    w.quad(P(Math.min(x0, x1), y - 0.02, 0.01), P(Math.max(x0, x1), y - 0.02, 0.01), P(Math.max(x0, x1), spring, 0.01), P(Math.min(x0, x1), spring, 0.01), out, K.frame, 1);
  }
  for (let k = 0; k < N; k++) w.quad(arc(k + 1, rad, 0.01), arc(k + 1, rad + frame, 0.01), arc(k, rad + frame, 0.01), arc(k, rad, 0.01), out, K.frame, k === N / 2 || k === N / 2 - 1 ? 0.9 : 1);
  const sof = (u) => porch ? soffitShade(u) / soffitShade(0) : 1;
  w.quad(P(-rad, y, 0), P(-rad, y, -d), P(-rad, spring, -d), P(-rad, spring, 0), [ex, 0, ez], reveal, sof(0));
  w.quad(P(rad, y, 0), P(rad, spring, 0), P(rad, spring, -d), P(rad, y, -d), [-ex, 0, -ez], reveal, sof(1));
  w.quad(P(-rad, y, 0), P(rad, y, 0), P(rad, y, -d), P(-rad, y, -d), UP, K.stone, 0.85);
  for (let k = 0; k < N; k++) {
    const an = Math.PI - (k + 0.5) * Math.PI / N;
    w.quad(arc(k, rad, 0), arc(k + 1, rad, 0), arc(k + 1, rad, -d), arc(k, rad, -d), [-Math.cos(an) * ex, -Math.sin(an), -Math.cos(an) * ez], reveal, 0.85 * sof((k + 0.5) / N));
  }
  w.quad(P(-rad, y, -d), P(rad, y, -d), P(rad, spring, -d), P(-rad, spring, -d), out, inner, 0.9);
  for (let k = 0; k < N; k++) w.tri(P(0, spring, -d), arc(k + 1, rad, -d), arc(k, rad, -d), out, inner, 0.9);
  const o = -d + 6e-3;
  const R = (xa, ya, xb, yb, oo, col, shade) => w.quad(P(Math.min(xa, xb), ya, oo), P(Math.max(xa, xb), ya, oo), P(Math.max(xa, xb), yb, oo), P(Math.min(xa, xb), yb, oo), out, col, shade);
  const dw = porch ? S.width * MEASURED.doorOverNiche / 2 : rad * 0.55, dh = Math.min(L * 0.42, (spring - y) * 0.45), ds = y + dh;
  let porchCourses = 0, porchJoints = 0;
  if (porch) {
    const sc = S.width / MEASURED.nicheW, hPx = (spring - y) / sc, jc = inner.clone().multiplyScalar(0.78), oj = -d + 15e-4, t2 = 22e-4;
    for (const yp of courses(hPx, MEASURED.coursePitchRatio * MEASURED.nicheW)) {
      const yy = y + yp * sc;
      R(-rad, yy - t2, rad, yy + t2, oj, jc, 1);
      porchCourses++;
    }
    for (const row of blockJoints(MEASURED.nicheW, MEASURED.blockLen, MEASURED.coursePitchRatio * MEASURED.nicheW, hPx)) {
      const y0 = y + row.y * sc, y1 = Math.min(spring, y0 + MEASURED.coursePitchRatio * S.width);
      for (const xp of row.xs) {
        const xx = xp * sc;
        R(xx - t2, y0, xx + t2, y1, oj, jc, 1);
        porchJoints++;
      }
    }
  }
  R(-dw - 0.014, y, dw + 0.014, ds + 0.01, o - 3e-3, K.frame, 1);
  for (const s of [-1, 1]) {
    R(Math.min(s * 4e-3, s * dw), y + 8e-3, Math.max(s * 4e-3, s * dw), ds - 4e-3, o, K.door, 1);
    for (let k = 1; k < 3; k++) {
      const yy = y + (dh - 0.012) * k / 3;
      R(Math.min(s * 4e-3, s * dw), yy - 25e-4, Math.max(s * 4e-3, s * dw), yy + 25e-4, o + 1e-3, K.frame, 0.92);
    }
  }
  const arcD = (k, r, oo) => {
    const an = k * Math.PI / 8;
    return P(Math.cos(an) * r, ds + Math.sin(an) * r, oo);
  };
  for (let k = 0; k < 8; k++) w.tri(P(0, ds, o), arcD(k, dw, o), arcD(k + 1, dw, o), out, K.glass, 1);
  for (let k = 0; k < 8; k++) w.quad(arcD(k, dw, o + 1e-3), arcD(k + 1, dw, o + 1e-3), arcD(k + 1, dw + 0.012, o + 1e-3), arcD(k, dw + 0.012, o + 1e-3), out, K.frame, 1);
  for (let k = 1; k < 8; k++) {
    const an = k * Math.PI / 8, ax2 = Math.cos(an) * dw, ay2 = ds + Math.sin(an) * dw, px = -Math.sin(an) * 35e-4, py = Math.cos(an) * 35e-4;
    w.quad(P(px, ds + py, o + 2e-3), P(ax2 + px, ay2 + py, o + 2e-3), P(ax2 - px, ay2 - py, o + 2e-3), P(-px, ds - py, o + 2e-3), out, K.frame, 0.95);
  }
  const dyTop = spring + rad * 0.3;
  const sw = Math.min(rad * 0.36, (dyTop - rad * 0.3 - ds - dw) * 0.28), sy = (ds + dw + dyTop - rad * 0.3) / 2;
  R(-sw - 0.011, sy - sw - 0.011, sw + 0.011, sy + sw + 0.011, o - 2e-3, K.frame, 1);
  R(-sw, sy - sw, sw, sy + sw, o, K.glass, 1);
  R(-sw, sy - 35e-4, sw, sy + 35e-4, o + 1e-3, K.frame, 0.95);
  R(-35e-4, sy - sw, 35e-4, sy + sw, o + 1e-3, K.frame, 0.95);
  R(-sw - 0.014, sy - sw - 0.017, sw + 0.014, sy - sw - 8e-3, o + 1e-3, K.frame, 0.9);
  const dd = rad * 0.3;
  const dia = (sc, oo, col, shade) => {
    const r2 = dd * sc;
    w.tri(P(0, dyTop + r2, oo), P(r2, dyTop, oo), P(0, dyTop - r2, oo), out, col, shade);
    w.tri(P(0, dyTop + r2, oo), P(-r2, dyTop, oo), P(0, dyTop - r2, oo), out, col, shade);
  };
  dia(1.3, o - 1e-3, K.frame, 1);
  dia(1, o, K.glass, 1);
  const base = L + 6e-3, steps = porch ? MEASURED.steps : 2, rise = (y - base) / steps, run = 0.05, sw2 = rad + frame + 0.02;
  for (let s = 0; s < steps; s++) {
    const yt = y - s * rise, o0 = s * run, o1 = (s + 1) * run;
    w.quad(P(-sw2, yt, o0), P(sw2, yt, o0), P(sw2, yt, o1), P(-sw2, yt, o1), UP, K.stone, 1.05 - s * 0.05);
    w.quad(P(-sw2, yt - rise, o1), P(sw2, yt - rise, o1), P(sw2, yt, o1), P(-sw2, yt, o1), out, K.stoneDark, 0.9);
    w.quad(P(-sw2, yt - rise, o0), P(-sw2, yt - rise, o1), P(-sw2, yt, o1), P(-sw2, yt, o0), [-ex, 0, -ez], K.stoneDark, 0.8);
    w.quad(P(sw2, yt - rise, o1), P(sw2, yt - rise, o0), P(sw2, yt, o0), P(sw2, yt, o1), [ex, 0, ez], K.stoneDark, 0.8);
  }
  let railInfo = null;
  if (porch && rail) {
    const rh = MEASURED.railH / MEASURED.nicheW * S.width, pw = 6e-3, xr = -sw2 + 8e-3, posts = [];
    const box = (x0, x1, y0, y1, o0, o1, sh) => {
      w.quad(P(x0, y0, o1), P(x1, y0, o1), P(x1, y1, o1), P(x0, y1, o1), out, rail, sh);
      w.quad(P(x1, y0, o0), P(x0, y0, o0), P(x0, y1, o0), P(x1, y1, o0), [-nx, 0, -nz], rail, sh * 0.8);
      w.quad(P(x0, y0, o0), P(x0, y0, o1), P(x0, y1, o1), P(x0, y1, o0), [-ex, 0, -ez], rail, sh * 0.85);
      w.quad(P(x1, y0, o1), P(x1, y0, o0), P(x1, y1, o0), P(x1, y1, o1), [ex, 0, ez], rail, sh * 0.85);
      w.quad(P(x0, y1, o0), P(x0, y1, o1), P(x1, y1, o1), P(x1, y1, o0), UP, rail, sh);
    };
    for (let k = 0; k < MEASURED.railPosts; k++) {
      const s = k ? steps - 1 : 0, oc = (s + 0.5) * run, yb = y - s * rise;
      box(xr - pw, xr + pw, yb, yb + rh, oc - pw, oc + pw, 1);
      posts.push([oc, yb, yb + rh]);
    }
    const [[oa, , ta], [ob, , tb]] = posts;
    w.quad(P(xr - pw, ta, oa), P(xr - pw, tb, ob), P(xr + pw, tb, ob), P(xr + pw, ta, oa), UP, rail, 1);
    w.quad(P(xr - pw, ta - 8e-3, oa), P(xr - pw, tb - 8e-3, ob), P(xr - pw, tb, ob), P(xr - pw, ta, oa), [-ex, 0, -ez], rail, 0.85);
    w.quad(P(xr + pw, tb - 8e-3, ob), P(xr + pw, ta - 8e-3, oa), P(xr + pw, ta, oa), P(xr + pw, tb, ob), [ex, 0, ez], rail, 0.85);
    railInfo = { posts: posts.length, height: rh, x: xr };
  }
  return {
    backWall: { doorFrom: y, doorTo: ds, doorHalf: dw, fanRadius: dw, squareY: sy, squareHalf: sw, diamondY: dyTop, diamondHalf: dd },
    steps: { count: steps, rise, run, top: y, base, halfWidth: sw2 },
    porch: porch ? { doorOverNiche: 2 * dw / S.width, courses: porchCourses, joints: porchJoints, soffit: [sof(0), sof(1)], rail: railInfo } : null
  };
}

// ../townscaper-web/REACodeRefactoring/src/build/yard-prop-art-r56.js
function propKind(p) {
  const a = p.poly[0], b = p.poly[1], d = p.poly[3];
  const hu = Math.hypot(b.x - a.x, b.z - a.z) / 2, hv = Math.hypot(d.x - a.x, d.z - a.z) / 2, m = Math.min(hu, hv);
  return m >= 0.045 ? "table" : m >= 0.034 ? "crate" : "planter";
}
var side = (w, poly, y0, y1, col, shade) => {
  for (let k = 0; k < 4; k++) {
    const a = poly[k], b = poly[(k + 1) % 4], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    w.quad([a.x, y0, a.z], [b.x, y0, b.z], [b.x, y1, b.z], [a.x, y1, a.z], [(b.z - a.z) / l, 0, -(b.x - a.x) / l], col, shade);
  }
};
var inset = (poly, t) => {
  const cx = poly.reduce((s, p) => s + p.x, 0) / 4, cz = poly.reduce((s, p) => s + p.z, 0) / 4;
  return poly.map((p) => ({ x: p.x + (cx - p.x) * t, z: p.z + (cz - p.z) * t }));
};
function drawYardProp(w, p, y, K) {
  const kind = propKind(p), poly = p.poly;
  if (kind === "table") {
    const top = y + 0.06, th = 0.012;
    w.poly(poly.map((q) => [q.x, top, q.z]), UP, K.frame, 1.02);
    side(w, poly, top - th, top, K.frame, 0.85);
    for (const q of inset(poly, 0.22)) w.beam([q.x, y, q.z], [q.x, top - th, q.z], 8e-3, K.rail, 1);
  } else if (kind === "crate") {
    const h = y + 0.045;
    w.poly(poly.map((q) => [q.x, h, q.z]), UP, K.door, 1.05);
    side(w, poly, y, h, K.door, 0.85);
  } else {
    const h = y + 0.03, cx = poly.reduce((s, q) => s + q.x, 0) / 4, cz = poly.reduce((s, q) => s + q.z, 0) / 4;
    const r = Math.min(...poly.map((q) => Math.hypot(q.x - cx, q.z - cz))) * 0.7;
    side(w, poly, y, h, K.stone, 0.95);
    w.poly(poly.map((q) => [q.x, h, q.z]), UP, K.stoneDark, 0.9);
    w.blob(cx, h + r * 0.6, cz, r, r * 0.9, K.treeLight);
  }
  return kind;
}

// ../townscaper-web/REACodeRefactoring/src/core/field-plots.js
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 1831565813 >>> 0;
    let t = a;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function principalAxis(points) {
  const n = points.length;
  if (!n) throw new RangeError("principalAxis: empty");
  let cx = 0, cz = 0;
  for (const p of points) {
    cx += p.x ?? p.cx;
    cz += p.z ?? p.cz;
  }
  cx /= n;
  cz /= n;
  let sxx = 0, szz = 0, sxz = 0;
  for (const p of points) {
    const dx = (p.x ?? p.cx) - cx, dz = (p.z ?? p.cz) - cz;
    sxx += dx * dx;
    szz += dz * dz;
    sxz += dx * dz;
  }
  sxx /= n;
  szz /= n;
  sxz /= n;
  if (sxx + szz < 1e-12) return { angle: NaN, cx, cz, len: 0, wide: 0 };
  const angle = 0.5 * Math.atan2(2 * sxz, sxx - szz);
  const ux = Math.cos(angle), uz = Math.sin(angle);
  let lo = Infinity, hi = -Infinity, wo = Infinity, wh = -Infinity;
  for (const p of points) {
    const dx = (p.x ?? p.cx) - cx, dz = (p.z ?? p.cz) - cz;
    const u = dx * ux + dz * uz, v = -dx * uz + dz * ux;
    lo = Math.min(lo, u);
    hi = Math.max(hi, u);
    wo = Math.min(wo, v);
    wh = Math.max(wh, v);
  }
  return { angle, cx, cz, len: hi - lo, wide: wh - wo };
}
function axisAlong(from, to) {
  return Math.atan2((to.cz ?? to.z) - (from.cz ?? from.z), (to.cx ?? to.x) - (from.cx ?? from.x));
}
function partitionPlots({ cells, neighbors, seed = 1, joinChance = 0.5, maxCells = 8, same = null }) {
  if (!Array.isArray(cells) || !cells.length) throw new TypeError("partitionPlots: cells required");
  if (typeof neighbors !== "function") throw new TypeError("partitionPlots: neighbors(cell) required");
  const rng = mulberry32(seed);
  const parent = /* @__PURE__ */ new Map(), size = /* @__PURE__ */ new Map();
  for (const c of cells) {
    parent.set(c.id, c.id);
    size.set(c.id, 1);
  }
  const find = (x) => {
    while (parent.get(x) !== x) {
      parent.set(x, parent.get(parent.get(x)));
      x = parent.get(x);
    }
    return x;
  };
  const byId = new Map(cells.map((c) => [c.id, c]));
  const order = cells.slice();
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  for (const c of order) {
    const nb = neighbors(c) || [];
    for (const other of nb) {
      const o = byId.get(other.id ?? other);
      if (!o || o.id === c.id) continue;
      if (same && !same(c, o)) continue;
      const ra = find(c.id), rb = find(o.id);
      if (ra === rb) continue;
      if (size.get(ra) + size.get(rb) > maxCells) continue;
      if (rng() > joinChance) continue;
      parent.set(rb, ra);
      size.set(ra, size.get(ra) + size.get(rb));
    }
  }
  const groups = /* @__PURE__ */ new Map();
  for (const c of cells) {
    const r = find(c.id);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(c.id);
  }
  const plotOf = /* @__PURE__ */ new Map(), plots = [];
  for (const [, ids] of groups) {
    const idx = plots.length;
    for (const id of ids) plotOf.set(id, idx);
    plots.push({ index: idx, cells: ids, axis: NaN, cx: 0, cz: 0, len: 0, wide: 0 });
  }
  for (const p of plots) {
    const pts = p.cells.map((id) => byId.get(id));
    const ax = principalAxis(pts);
    if (Number.isFinite(ax.angle) && ax.len > 1e-6) {
      Object.assign(p, { axis: ax.angle, cx: ax.cx, cz: ax.cz, len: ax.len, wide: ax.wide });
      continue;
    }
    const c0 = pts[0];
    const nb = (neighbors(c0) || []).map((o) => byId.get(o.id ?? o)).filter((o) => o && plotOf.get(o.id) !== p.index);
    const ang = nb.length ? axisAlong(c0, nb[0]) : rng() * Math.PI;
    Object.assign(p, { axis: ang, cx: c0.cx, cz: c0.cz, len: 0, wide: 0 });
  }
  return { plotOf, plots };
}

// ../townscaper-web/REACodeRefactoring/src/build/garden-plots-c07.js
var h01 = (x) => {
  let h = Math.imul(x ^ 2654435769, 2246822507);
  h ^= h >>> 13;
  h = Math.imul(h, 3266489909);
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
};
function growBigField(lawn, lawnNbr, target) {
  if (!lawn.length || target <= 0) return /* @__PURE__ */ new Set();
  const byId = new Map(lawn.map((c) => [c.id, c]));
  let seed = lawn[0], bestDeg = -1;
  for (const c of lawn) {
    const d = lawnNbr(c).length;
    if (d > bestDeg || d === bestDeg && c.id < seed.id) {
      bestDeg = d;
      seed = c;
    }
  }
  const inRegion = /* @__PURE__ */ new Set([seed.id]), frontier = /* @__PURE__ */ new Set();
  for (const o of lawnNbr(seed)) frontier.add(o.id);
  while (inRegion.size < target && frontier.size) {
    let best = -1, bestAdj = -1;
    for (const id of frontier) {
      if (!byId.has(id)) continue;
      let adj = 0;
      for (const o of lawnNbr(byId.get(id))) if (inRegion.has(o.id)) adj++;
      if (adj > bestAdj || adj === bestAdj && id < best) {
        bestAdj = adj;
        best = id;
      }
    }
    if (best < 0) break;
    inRegion.add(best);
    frontier.delete(best);
    for (const o of lawnNbr(byId.get(best))) if (!inRegion.has(o.id)) frontier.add(o.id);
  }
  return inRegion;
}
function planGardenC07(world, comps, door, nbr, path, { maxPlot = 5, bigField = 0.55, bigMin = 9, bigMax = 16 } = {}) {
  const cells = world.cells, compOf = /* @__PURE__ */ new Map();
  comps.forEach((comp, k) => {
    for (const c of comp) compOf.set(c.id, k);
  });
  const links = /* @__PURE__ */ new Map(), hubs = /* @__PURE__ */ new Set(), doorCells = /* @__PURE__ */ new Map(), plotOf = /* @__PURE__ */ new Map(), plots = [];
  const link = (a, i) => {
    if (!links.has(a.id)) links.set(a.id, /* @__PURE__ */ new Set());
    links.get(a.id).add(i);
  };
  const edgeTo = (a, b) => {
    for (let i = 0; i < a.n; i++) if (nbr(a, i)?.id === b.id) return i;
    return -1;
  };
  for (const { key } of door.values()) {
    const [cid, ei] = key.split(":").map(Number), c = cells[cid], y = c && nbr(c, ei);
    if (!y || !compOf.has(y.id)) continue;
    const back = edgeTo(y, c);
    if (back < 0) continue;
    if (!doorCells.has(y.id)) doorCells.set(y.id, []);
    doorCells.get(y.id).push(back);
  }
  const stats = { comps: comps.length, doorPaths: 0, fallbackPaths: 0, plots: 0, hubs: 0, bigPlots: 0, bigCells: 0, plotSizes: [] };
  comps.forEach((comp, k) => {
    const ids = new Set(comp.map((c) => c.id));
    const doors = comp.filter((c) => doorCells.has(c.id));
    const n = comp.length, mx = comp.reduce((s, c) => s + c.cx, 0) / n, mz = comp.reduce((s, c) => s + c.cz, 0) / n;
    const hub = comp.reduce((a, c) => (c.cx - mx) ** 2 + (c.cz - mz) ** 2 < (a.cx - mx) ** 2 + (a.cz - mz) ** 2 - 1e-10 ? c : a, comp[0]);
    for (const c of comp) path[c.id] = 0;
    if (doors.length && n >= 3) {
      const parent = /* @__PURE__ */ new Map([[hub.id, null]]), q = [hub];
      for (let i = 0; i < q.length; i++) for (let e = 0; e < q[i].n; e++) {
        const b = nbr(q[i], e);
        if (b && ids.has(b.id) && !parent.has(b.id)) {
          parent.set(b.id, q[i]);
          q.push(b);
        }
      }
      for (const d of doors) {
        for (let c = d; parent.get(c.id); c = parent.get(c.id)) {
          const p = parent.get(c.id);
          path[c.id] = path[p.id] = 1;
          link(c, edgeTo(c, p));
          link(p, edgeTo(p, c));
        }
        path[d.id] = 1;
        for (const e of doorCells.get(d.id)) link(d, e);
      }
      stats.doorPaths += doors.length;
    } else if (n >= 6) {
      const plan = gardenPaths(comp, (c) => Array.from({ length: c.n }, (_, i) => nbr(c, i)));
      for (const id of plan.path) path[id] = 1;
      for (const id of plan.path) {
        const c = cells[id];
        for (let e = 0; e < c.n; e++) {
          const b = nbr(c, e);
          if (b && plan.path.has(b.id)) link(c, e);
        }
      }
      stats.fallbackPaths++;
    }
    if (n >= 6 && path[hub.id]) {
      hubs.add(hub.id);
      stats.hubs++;
    }
    const lawn = comp.filter((c) => !path[c.id]);
    if (lawn.length) {
      const lawnIds = new Set(lawn.map((c) => c.id));
      const lawnNbr = (c) => {
        const out = [];
        for (let i = 0; i < c.n; i++) {
          const b = nbr(c, i);
          if (b && lawnIds.has(b.id)) out.push(b);
        }
        return out;
      };
      const local = [];
      let rest = lawn;
      if (bigField > 0 && lawn.length >= 2 * bigMin) {
        const target = Math.min(bigMax, Math.max(bigMin, Math.round(lawn.length * bigField)), lawn.length - bigMin);
        const bigIds = growBigField(lawn, lawnNbr, target);
        if (bigIds.size >= bigMin) {
          local.push({ cells: lawn.filter((c) => bigIds.has(c.id)).map((c) => c.id), big: true });
          rest = lawn.filter((c) => !bigIds.has(c.id));
          stats.bigPlots++;
          stats.bigCells += bigIds.size;
        }
      }
      if (rest.length) {
        const restIds = new Set(rest.map((c) => c.id));
        const part = partitionPlots({ cells: rest, neighbors: (c) => {
          const out = [];
          for (let i = 0; i < c.n; i++) {
            const b = nbr(c, i);
            if (b && restIds.has(b.id)) out.push(b);
          }
          return out;
        }, seed: 1 + Math.min(...rest.map((c) => c.id)), joinChance: 0.85, maxCells: maxPlot });
        for (const p of part.plots) local.push({ cells: p.cells, big: false });
      }
      for (const p of local) {
        if (!p.cells.length) continue;
        const idx = plots.length;
        for (const id of p.cells) plotOf.set(id, idx);
        plots.push({ comp: k, cells: p.cells, big: !!p.big });
      }
    }
  });
  stats.plots = plots.length;
  stats.plotSizes = plots.map((p) => p.cells.length).sort((a, b) => b - a);
  return { links, hubs, doorCells, plotOf, plots, compOf, stats };
}
function insetPolygon(pts, amounts) {
  const n = pts.length, lines = [];
  let area = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    area += a[0] * b[1] - b[0] * a[1];
  }
  const s = area > 0 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    const nx = -dz / l * s, nz = dx / l * s, d = amounts[i];
    lines.push([a[0] + nx * d, a[1] + nz * d, dx, dz]);
  }
  const out = [];
  for (let i = 0; i < n; i++) {
    const p = lines[(i + n - 1) % n], q = lines[i], den = p[2] * q[3] - p[3] * q[2];
    if (Math.abs(den) < 1e-9) {
      out.push([q[0], q[1]]);
      continue;
    }
    const t = ((q[0] - p[0]) * q[3] - (q[1] - p[1]) * q[2]) / den;
    out.push([p[0] + p[2] * t, p[1] + p[3] * t]);
  }
  return out;
}
function drawGardenCellC07(w, c, y, plan, K, nbr) {
  const P = c.pts.map((p) => [p.x, p.z]);
  w.poly(P.map(([x, z]) => [x, y, z]), UP, K.stone, 0.9 + 0.06 * h01(c.id));
  const plot = plan.plotOf.get(c.id);
  if (plot !== void 0) {
    const amounts = c.pts.map((_, i) => {
      const b = nbr(c, i);
      return b && plan.plotOf.get(b.id) === plot ? 0 : 0.07;
    });
    const lawnC = h01(plot * 7 + 3) < 0.5 ? K.lawn : K.lawnAlt;
    w.poly(insetPolygon(P, amounts).map(([x, z]) => [x, y + 4e-3, z]), UP, lawnC, 0.96 + 0.06 * h01(plot));
    return "plot";
  }
  w.poly(P.map(([x, z]) => [x, y + 4e-3, z]), UP, K.lawn, 0.97);
  let rc = Infinity;
  for (let i = 0; i < c.n; i++) {
    const a = c.pts[i], b = c.pts[(i + 1) % c.n];
    rc = Math.min(rc, Math.hypot((a.x + b.x) / 2 - c.cx, (a.z + b.z) / 2 - c.cz));
  }
  const hub = plan.hubs.has(c.id), hw = 0.18 * rc, yS = y + 9e-3;
  const strip = (i) => {
    const a = c.pts[i], b = c.pts[(i + 1) % c.n], mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, dx = mx - c.cx, dz = mz - c.cz, l = Math.hypot(dx, dz) || 1, px = -dz / l, pz = dx / l;
    for (const [wd, col, dy] of [[hw, K.stone, 0], [hw * 0.68, K.pavingAlt, 2e-3]])
      w.quad([c.cx + px * wd, yS + dy, c.cz + pz * wd], [mx + px * wd, yS + dy, mz + pz * wd], [mx - px * wd, yS + dy, mz - pz * wd], [c.cx - px * wd, yS + dy, c.cz - pz * wd], UP, col, 1.05);
  };
  for (const i of plan.links.get(c.id) || []) strip(i);
  const ring = (r, col, dy, k = 12) => w.poly(Array.from({ length: k }, (_, j) => {
    const a = -j / k * Math.PI * 2;
    return [c.cx + Math.cos(a) * r, yS + dy, c.cz + Math.sin(a) * r];
  }), UP, col, 1.05);
  if (hub) {
    ring(0.85 * rc, K.stone, 1e-3, 20);
    ring(0.72 * rc, K.pavingAlt, 3e-3, 20);
    w.box(c.cx, yS + 4e-3, c.cz, 0.3 * rc, 0.05, 0.3 * rc, K.stone, 1);
    w.box(c.cx, yS + 0.054, c.cz, 0.08 * rc, 0.08, 0.08 * rc, K.trunk, 1);
    w.blob(c.cx, yS + 0.17, c.cz, 0.2 * rc, 0.07, K.tree);
    return "hub";
  }
  ring(hw, K.stone, 1e-3, 8);
  ring(hw * 0.68, K.pavingAlt, 3e-3, 8);
  return "path";
}

// ../townscaper-web/REACodeRefactoring/src/build/buildings.js
function buildBuildings(w, world, { L, debugModules = false, debugParts = true }) {
  let archCount = 0, archSegments = 0, archWedges = 0, decoSolved = 0, decoFailures = 0;
  const archBudgets = [], archVoussoirLog = [], decoDrawn = {}, decoPlacements = [];
  let decoDropped = 0;
  const lintels = [], archHoles = [], archCuts = [];
  const canalBridges = [], churchDoorLog = [], openingLog = [];
  const cells = world.cells;
  const grid = world.grid;
  const n = cells.length;
  const tops = new Int32Array(n);
  for (const c of cells) tops[c.id] = world.top(c);
  const details = { stairs: [], entries: [], half: [], full: [], lines: [], drains: [], flights: [] };
  if (world.streetDetails) world.autoDecks = autoTerraces(world, tops);
  const nbr = (c, i) => world.neighbor(c, i);
  const solid = (c, lv) => c !== null && world.isSolid(c, lv);
  const built = (c, lv) => c !== null && world.isBuilt(c, lv);
  const paletteOf = (c, lv = tops[c.id]) => world.finishAt?.(c, lv)?.palette ?? world.palette;
  const wallColor = (c, lv = tops[c.id]) => {
    const slot = world.finishAt?.(c, lv)?.color ?? world.color[c.id];
    return w.c(slot >= 0 ? paletteOf(c, lv).colors[slot] ?? BUILD.plaster : BUILD.plaster);
  };
  const sigs = /* @__PURE__ */ new Map();
  const moduleSigs = /* @__PURE__ */ new Set();
  const moduleSig = (c, lv) => {
    let sig = c.n * 4 + (solid(c, lv + 1) ? 2 : 0) + (solid(c, lv - 1) ? 1 : 0);
    for (let i = 0; i < c.n; i++) sig = sig * 2 + (solid(nbr(c, i), lv) ? 1 : 0);
    return sig;
  };
  const SALT = { wall: 11, roof: 977, base: 613 };
  const HUE_PHASE = { wall: 0, roof: 1, base: 2 };
  const partSigs = { wall: /* @__PURE__ */ new Set(), roof: /* @__PURE__ */ new Set(), base: /* @__PURE__ */ new Set() };
  const partCols = { wall: /* @__PURE__ */ new Set(), roof: /* @__PURE__ */ new Set(), base: /* @__PURE__ */ new Set() };
  const partQuads = { roof: 0, base: 0 };
  const sigColorFor = (kind, sig) => {
    const key = kind + ":" + sig;
    let col = sigs.get(key);
    if (!col) {
      const hue = (hash01(sig * 2654435761 + SALT[kind]) * 120 | 0) * 3 + HUE_PHASE[kind];
      const lit = 52 + (hash01(sig + SALT[kind] + 0.5) * 18 | 0);
      col = w.c(`hsl(${hue}, 62%, ${lit}%)`);
      sigs.set(key, col);
    }
    partCols[kind].add(col.getHexString());
    return col;
  };
  const sigColor = (sig) => sigColorFor("wall", sig);
  const facadeVariants = /* @__PURE__ */ new Set(), cache = /* @__PURE__ */ new Map(), unitForms = /* @__PURE__ */ new Map();
  function materials(p) {
    if (!cache.has(p)) {
      const colors = debugModules ? BUILD : { ...BUILD, ...p?.harbour };
      cache.set(p, Object.fromEntries(Object.entries(colors).map(([k, v]) => [k, w.c(v)])));
    }
    return cache.get(p);
  }
  let K, architecture, harbour;
  function usePalette(p) {
    K = materials(p);
    architecture = p?.architecture;
    harbour = debugModules ? null : p?.harbour;
  }
  usePalette(world.palette);
  const quayN = /* @__PURE__ */ new Map();
  for (const c of cells) {
    if (!built(c, 1)) continue;
    for (let i = 0; i < c.n; i++) {
      if (solid(nbr(c, i), 1)) continue;
      const [nx, nz] = edgeOut(c, i);
      for (const p of [c.pts[i], c.pts[(i + 1) % c.n]]) {
        const v = quayN.get(p.id) || [0, 0];
        v[0] += nx;
        v[1] += nz;
        quayN.set(p.id, v);
      }
    }
  }
  const flare = (p, amount) => {
    const v = quayN.get(p.id);
    if (!v) return [p.x, p.z];
    const l = Math.hypot(v[0], v[1]) || 1;
    const k = amount * Math.min(1.35, Math.max(1, l));
    return [p.x + v[0] / l * k, p.z + v[1] / l * k];
  };
  const courtyard = classifyCourtyards(world, { tops, quayWalls: !!world.quayYards });
  const yard = courtyard.mask;
  const covers = planCovers(world, tops, yard);
  const yardComps = courtyard.components;
  const path = new Uint8Array(n);
  for (const comp of yardComps) {
    const plan = gardenPaths(comp, (c) => Array.from({ length: c.n }, (_, i) => nbr(c, i)));
    for (const id of plan.path) path[id] = 1;
  }
  const grassPlan = planCourtyardGrass(world, courtyard, { path });
  const plinth = (c, i) => {
    if (world.canalBridges && canalBridgeFace(w, world, c, i, { L, K, flare, log: canalBridges })) return;
    const a = c.pts[i], b = c.pts[(i + 1) % c.n];
    const [nx, nz] = edgeOut(c, i);
    const out = [nx, 0, nz];
    const rows = [[0, 0.085], [0.1 * L, 0.06], [0.3 * L, 0.022], [0.62 * L, 4e-3], [L - 0.055, 0]];
    const drain = world.streetDetails && nbr(c, i) && !tops[nbr(c, i).id] && Math.hypot(a.x - b.x, a.z - b.z) > 0.55 && !details.drains.some(([id]) => id === c.id) && hash01(c.id * 131 + i * 37) < 0.19;
    if (drain) {
      outfall(w, c, i, L, K, flare, rows);
      details.drains.push([c.id, i]);
    }
    const dbgBase = debugModules && debugParts ? sigColorFor("base", moduleSig(c, 1)) : null;
    if (dbgBase) {
      partSigs.base.add(moduleSig(c, 1));
      partQuads.base += rows.length + 2;
    }
    if (!drain) for (let r = 0; r < rows.length - 1; r++) {
      const [y0, f0] = rows[r];
      const [y1, f1] = rows[r + 1];
      const a0 = flare(a, f0), b0 = flare(b, f0), a1 = flare(a, f1), b1 = flare(b, f1);
      const shade = (0.86 + 0.05 * r) * (0.96 + 0.08 * hash01(c.id * 7 + i * 3 + r));
      w.quad([a0[0], y0, a0[1]], [b0[0], y0, b0[1]], [b1[0], y1, b1[1]], [a1[0], y1, a1[1]], out, dbgBase ?? (r < 2 ? K.stoneDark : K.stone), shade);
    }
    const o = 0.012, ya = L - 0.055, yb = L + 6e-3;
    w.quad([a.x + nx * o, ya, a.z + nz * o], [b.x + nx * o, ya, b.z + nz * o], [b.x + nx * o, yb, b.z + nz * o], [a.x + nx * o, yb, a.z + nz * o], out, dbgBase ?? K.band, 1);
    w.quad([a.x, ya, a.z], [b.x, ya, b.z], [b.x + nx * o, ya, b.z + nz * o], [a.x + nx * o, ya, a.z + nz * o], DOWN, dbgBase ?? K.band, 0.7);
    w.quad([a.x, yb, a.z], [b.x, yb, b.z], [b.x + nx * o, yb, b.z + nz * o], [a.x + nx * o, yb, a.z + nz * o], UP, dbgBase ?? K.band, 1.05);
  };
  const placed = /* @__PURE__ */ new Map();
  const GAP = 0.05, CORNER = 0.035;
  const tryPlace = (c, i, t, lv, width, isDoor = false) => {
    const a = c.pts[i], b = c.pts[(i + 1) % c.n];
    const footprint = openingFootprint(a, b, t, width, { door: isDoor, corner: CORNER });
    if (!footprint) return false;
    const { x, z, halfWidth: hw } = footprint;
    const list = placed.get(lv) || placed.set(lv, []).get(lv);
    for (const [px, pz, ph] of list) if (Math.hypot(px - x, pz - z) < ph + hw + GAP) return false;
    list.push([x, z, hw]);
    return true;
  };
  const decoration = buildingComponents(world);
  const house = Int32Array.from(cells, (c) => decoration.at(c, 2));
  const windowStyle = (c, lv) => hash01((decoration.at(c, lv) + 7) * 977 + lv * 131) * 3 | 0;
  const door = /* @__PURE__ */ new Map();
  for (const c of cells) {
    if (house[c.id] < 0) continue;
    for (let i = 0; i < c.n; i++) {
      const nb = nbr(c, i);
      if (!nb || !world.isBuilt(c, 2) || solid(nb, 2) || tops[nb.id] !== 1 || world.bottom(nb) !== 1) continue;
      const len = Math.hypot(c.pts[(i + 1) % c.n].x - c.pts[i].x, c.pts[(i + 1) % c.n].z - c.pts[i].z);
      if (len < 0.3) continue;
      const k = hash01(c.id * 131 + i * 17) + (world.streetDetails && len < 0.56 ? 1 : 0), cur = door.get(house[c.id]);
      if (!cur || k < cur.k) door.set(house[c.id], { k, key: c.id + ":" + i });
    }
  }
  const gardenC07 = world.gardenPlots ? planGardenC07(world, yardComps, door, nbr, path, world.gardenRules || void 0) : null;
  const lintel = (c, i, t, yTop, width, kind) => {
    if (!world.lintels) return;
    const a = c.pts[i], b = c.pts[(i + 1) % c.n], [nx, nz] = edgeOut(c, i), len = Math.hypot(b.x - a.x, b.z - a.z) || 1, slab = world.archSlab ?? 0.05;
    const lh = Math.min(world.lintelHeight ?? 0.03, slab * 0.9), hw = (width / 2 + OPENING_FRAME + 0.012) / len, o = 0.022, lv = Math.floor(yTop / L + 1e-9) + 1;
    const y0 = yTop, y1 = Math.min(yTop + lh, lv * L - slab), P = (tt, y, oo) => [mix(a.x, b.x, tt) + nx * oo, y, mix(a.z, b.z, tt) + nz * oo], ex = (b.x - a.x) / len, ez = (b.z - a.z) / len;
    if (y1 <= y0 + 1e-6) return;
    w.quad(P(t - hw, y0, o), P(t + hw, y0, o), P(t + hw, y1, o), P(t - hw, y1, o), [nx, 0, nz], K.stone, 1.02);
    w.quad(P(t - hw, y1, 0), P(t + hw, y1, 0), P(t + hw, y1, o), P(t - hw, y1, o), UP, K.stone, 1.08);
    w.quad(P(t - hw, y0, 0), P(t + hw, y0, 0), P(t + hw, y0, o), P(t - hw, y0, o), DOWN, K.stone, 0.7);
    w.quad(P(t - hw, y0, 0), P(t - hw, y0, o), P(t - hw, y1, o), P(t - hw, y1, 0), [-ex, 0, -ez], K.stone, 0.9);
    w.quad(P(t + hw, y0, 0), P(t + hw, y0, o), P(t + hw, y1, o), P(t + hw, y1, 0), [ex, 0, ez], K.stone, 0.9);
    lintels.push({ cell: c.id, edge: i, level: lv, kind, y0, y1, thickness: y1 - y0, slab, storeyTop: lv * L, width: 2 * hw * len, t });
  };
  const opening = (c, i, t, y0, width, height, isDoor, cross3 = true) => {
    const a = c.pts[i], b = c.pts[(i + 1) % c.n];
    const [nx, nz] = edgeOut(c, i);
    const out = [nx, 0, nz];
    const P = (tt, y, o) => [mix(a.x, b.x, tt) + nx * o, y, mix(a.z, b.z, tt) + nz * o];
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const hw = width / 2 / len, fw = OPENING_FRAME / len, ft = OPENING_FRAME;
    const t1 = t - hw, t2 = t + hw, y1 = y0 + height;
    w.quad(P(t1 - fw, y0 - ft, 8e-3), P(t2 + fw, y0 - ft, 8e-3), P(t2 + fw, y1 + ft, 8e-3), P(t1 - fw, y1 + ft, 8e-3), out, K.frame, 1);
    w.quad(P(t1, y0, 0.012), P(t2, y0, 0.012), P(t2, y1, 0.012), P(t1, y1, 0.012), out, isDoor ? K.door : K.glass, 1, isDoor ? 0 : 1);
    if (architecture && !isDoor) {
      const bar = (l, r, lo, hi) => w.quad(P(l, lo, 0.019), P(r, lo, 0.019), P(r, hi, 0.019), P(l, hi, 0.019), out, K.frame);
      if (architecture.roofType === "aberdeen") {
        for (const f of [1 / 3, 2 / 3]) {
          const x = mix(t1, t2, f);
          bar(x - 2e-3 / len, x + 2e-3 / len, y0, y1);
        }
        for (const f of [0.25, 0.5, 0.75]) {
          const y = mix(y0, y1, f);
          bar(t1, t2, y - 2e-3, y + 2e-3);
        }
      }
      if (architecture.window === "lattice") {
        for (const f of [0.25, 0.75]) {
          const x = mix(t1, t2, f), y = mix(y0, y1, f);
          bar(x - 25e-4 / len, x + 25e-4 / len, y0, y1);
          bar(t1, t2, y - 3e-3, y + 3e-3);
        }
      }
      if (architecture.window === "arch") {
        for (let j = 0; j < 10; j++) {
          const arc = (k, r) => P(t + r * Math.cos(k * Math.PI / 10) / len, y1 + r * Math.sin(k * Math.PI / 10), 0.018);
          w.tri(P(t, y1, 0.018), arc(j, width / 2), arc(j + 1, width / 2), out, K.glass, 1, 1, 1, 1);
          w.quad(arc(j, width / 2), arc(j, width / 2 + ft), arc(j + 1, width / 2 + ft), arc(j + 1, width / 2), out, K.frame);
        }
      }
    }
    openingLog.push({ cell: c.id, edge: i, t, y0, y1, width, height, door: !!isDoor, ax: a.x, az: a.z, bx: b.x, bz: b.z, nx, nz });
    if (!isDoor && architecture?.roofType !== "aberdeen") {
      const mw = 6e-3 / len;
      w.quad(P(t - mw, y0, 0.016), P(t + mw, y0, 0.016), P(t + mw, y1, 0.016), P(t - mw, y1, 0.016), out, K.frame, 1);
      if (cross3) {
        const ym = y0 + height * 0.5, mh = 5e-3;
        w.quad(P(t1, ym - mh, 0.016), P(t2, ym - mh, 0.016), P(t2, ym + mh, 0.016), P(t1, ym + mh, 0.016), out, K.frame, 1);
      }
      w.quad(P(t1 - fw * WINDOW_SILL_SCALE, y0 - ft * WINDOW_SILL_SCALE, 0.03), P(t2 + fw * WINDOW_SILL_SCALE, y0 - ft * WINDOW_SILL_SCALE, 0.03), P(t2 + fw * WINDOW_SILL_SCALE, y0 - ft * 0.6, 0.03), P(t1 - fw * WINDOW_SILL_SCALE, y0 - ft * 0.6, 0.03), out, K.frame, 0.95);
    }
    lintel(c, i, t, y1 + ft, width, isDoor ? "door" : "window");
  };
  const shutterPanel = (c, i, t, y, width, height) => {
    const a = c.pts[i], b = c.pts[(i + 1) % c.n], [nx, nz] = edgeOut(c, i), len = Math.hypot(b.x - a.x, b.z - a.z), hw = width / len / 2;
    const P = (tt, yy, o) => [mix(a.x, b.x, tt) + nx * o, yy, mix(a.z, b.z, tt) + nz * o];
    w.quad(P(t - hw, y, 0.018), P(t + hw, y, 0.018), P(t + hw, y + height, 0.018), P(t - hw, y + height, 0.018), [nx, 0, nz], K.door, 0.9);
    for (let k = 1; k < 5; k++) {
      const yy = y + height * k / 5;
      w.quad(P(t - hw, yy - 3e-3, 0.023), P(t + hw, yy - 3e-3, 0.023), P(t + hw, yy + 3e-3, 0.023), P(t - hw, yy + 3e-3, 0.023), [nx, 0, nz], K.frame, 0.8);
    }
  };
  const archedEntry = (c, i, t, y, width, height, cut = false) => {
    const a = c.pts[i], b = c.pts[(i + 1) % c.n], [nx, nz] = edgeOut(c, i), len = Math.hypot(b.x - a.x, b.z - a.z), rad = width / 2, spring = y + height - rad, frame = OPENING_FRAME;
    const P = (x, yy, o) => [mix(a.x, b.x, t + x / len) + nx * o, yy, mix(a.z, b.z, t + x / len) + nz * o], out = [nx, 0, nz];
    for (const side2 of [-1, 1]) {
      const x = side2 * rad, xx = side2 * (rad + frame);
      w.quad(P(Math.min(x, xx), y, 8e-3), P(Math.max(x, xx), y, 8e-3), P(Math.max(x, xx), spring, 8e-3), P(Math.min(x, xx), spring, 8e-3), out, K.frame, 1);
    }
    if (!cut) w.quad(P(-rad, y, 0.012), P(rad, y, 0.012), P(rad, spring, 0.012), P(-rad, spring, 0.012), out, K.door, 1);
    for (let k = 0; k < 12; k++) {
      const a2 = k * Math.PI / 12, b2 = (k + 1) * Math.PI / 12, p = (angle, r, o) => P(Math.cos(angle) * r, spring + Math.sin(angle) * r, o);
      if (!cut) w.tri(P(0, spring, 0.012), p(a2, rad, 0.012), p(b2, rad, 0.012), out, K.door, 1);
      w.quad(p(a2, rad, 8e-3), p(a2, rad + frame, 8e-3), p(b2, rad + frame, 8e-3), p(b2, rad, 8e-3), out, K.frame, 1);
    }
    if (cut) {
      const d = world.archCutDepth ?? 0.07, ex = (b.x - a.x) / len, ez = (b.z - a.z) / len, back = K.door.clone().multiplyScalar(0.45), reveal = wallColor(c).clone().multiplyScalar(0.62);
      w.quad(P(-rad, y, 0), P(-rad, y, -d), P(-rad, spring, -d), P(-rad, spring, 0), [ex, 0, ez], reveal, 1);
      w.quad(P(rad, y, 0), P(rad, y, -d), P(rad, spring, -d), P(rad, spring, 0), [-ex, 0, -ez], reveal, 1);
      w.quad(P(-rad, y, 0), P(rad, y, 0), P(rad, y, -d), P(-rad, y, -d), UP, K.stone, 0.8);
      w.quad(P(-rad, y, -d), P(rad, y, -d), P(rad, spring, -d), P(-rad, spring, -d), out, back, 1);
      for (let k = 0; k < 12; k++) {
        const t0 = Math.PI - k * Math.PI / 12, t1 = Math.PI - (k + 1) * Math.PI / 12, q = (an, o) => P(Math.cos(an) * rad, spring + Math.sin(an) * rad, o), mid = (t0 + t1) / 2;
        w.quad(q(t0, 0), q(t1, 0), q(t1, -d), q(t0, -d), [-Math.cos(mid) * ex, -Math.sin(mid), -Math.cos(mid) * ez], reveal, 0.85);
        w.tri(P(0, spring, -d), q(t0, -d), q(t1, -d), out, back, 1);
      }
    }
    lintel(c, i, t, y + height + frame, width, "arch-entry");
  };
  const wallStrip = (c, i, yA, yB, col, shade, hole) => {
    if (!hole) {
      wallBody(c, i, yA, yB, col, shade);
      return;
    }
    const a = c.pts[i], b = c.pts[(i + 1) % c.n], len = Math.hypot(b.x - a.x, b.z - a.z), [nx, nz] = edgeOut(c, i), out = [nx, 0, nz], Q = (s, y) => [a.x + (b.x - a.x) * s / len, y, a.z + (b.z - a.z) * s / len];
    let drawn = 0;
    const rect = (s0, s1, y0, y1) => {
      if (s1 - s0 > 1e-9 && y1 - y0 > 1e-9) {
        w.quad(Q(s0, y0), Q(s1, y0), Q(s1, y1), Q(s0, y1), out, col, shade);
        drawn += (s1 - s0) * (y1 - y0);
      }
    };
    const r = hole.width / 2, sc = hole.t * len, xl = sc - r, xr = sc + r, spring = hole.y + hole.height - r, cl = (y) => Math.max(yA, Math.min(yB, y));
    rect(0, xl, yA, yB);
    rect(xr, len, yA, yB);
    rect(xl, xr, yA, Math.min(yB, hole.y));
    for (let k = 0; k < 12; k++) {
      const t0 = Math.PI - k * Math.PI / 12, t1 = Math.PI - (k + 1) * Math.PI / 12, x0 = sc + r * Math.cos(t0), x1 = sc + r * Math.cos(t1), y0 = cl(spring + r * Math.sin(t0)), y1 = cl(spring + r * Math.sin(t1));
      if (y0 >= yB - 1e-12 && y1 >= yB - 1e-12) continue;
      w.quad(Q(x0, y0), Q(x1, y1), Q(x1, yB), Q(x0, yB), out, col, shade);
      drawn += (x1 - x0) * (yB - y0 + (yB - y1)) / 2;
    }
    const wallArea = (yB - yA) * len, missing = Math.max(0, wallArea - drawn);
    archCuts.push({ cell: c.id, edge: i, level: Math.round(yA / L), len: +len.toFixed(4), wallArea: +wallArea.toFixed(6), drawn: +drawn.toFixed(6), missing: +missing.toFixed(6), depth: world.archCutDepth ?? 0.07 });
  };
  const wallBody = (c, i, y0, y1, color, shade) => {
    const a = c.pts[i], b = c.pts[(i + 1) % c.n];
    const [nx, nz] = edgeOut(c, i);
    if (harbour && y1 - y0 > 0.12) {
      const rows = 3, cols = Math.max(2, Math.round(Math.hypot(b.x - a.x, b.z - a.z) / 0.22));
      const P = (x, y) => [mix(a.x, b.x, x), y, mix(a.z, b.z, x)];
      for (let row = 0; row < rows; row++) {
        const A = mix(y0, y1, row / rows), B = mix(y0, y1, (row + 1) / rows);
        for (let col = 0; col < cols + row % 2; col++) {
          const left = Math.max(0, (col - 0.5 * (row % 2)) / cols), right = Math.min(1, (col + 1 - 0.5 * (row % 2)) / cols);
          const key = c.id * 173 + i * 71, course = Math.round(y1 / L) * 3 + row;
          const fleck = hash01(key + course * 421 + col * 37);
          const streak = hash01(key + Math.floor((left + right) * cols * 0.34) * 139);
          const damp = Math.max(0, 1 - (A - L) / (L * 1.45));
          const wash = color.clone().lerp(w.c("#ffebce"), 0.024 + 0.117 * fleck ** 3).lerp(w.c("#566e76"), 0.17 * damp + 0.075 * streak ** 4);
          const tint = 0.84 + 0.26 * fleck + 0.06 * streak - 0.09 * damp;
          w.quad(P(left, A), P(right, A), P(right, B), P(left, B), [nx, 0, nz], wash, shade * tint);
        }
      }
      return;
    }
    w.quad([a.x, y0, a.z], [b.x, y0, b.z], [b.x, y1, b.z], [a.x, y1, a.z], [nx, 0, nz], color, shade);
  };
  const facadeRuns = /* @__PURE__ */ new Map(), facadeRunList = [], placedRunSlots = /* @__PURE__ */ new Set(), deferredShutters = [], facadeLoneDoor = /* @__PURE__ */ new Set();
  if (world.surfaceWFC && world.surfaceFacade && world.surfaceFacadeRuns) {
    const spans = [], byStart = /* @__PURE__ */ new Map();
    for (const c of cells) {
      const h = tops[c.id];
      if (h < 2) continue;
      for (let i = 0; i < c.n; i++) {
        const nb = nbr(c, i), a = c.pts[i], b = c.pts[(i + 1) % c.n], edgeLen = Math.hypot(b.x - a.x, b.z - a.z);
        let lo = 2;
        while (lo <= h) {
          if (!world.isBuilt(c, lo) || solid(nb, lo)) {
            lo++;
            continue;
          }
          let hi = lo;
          while (hi < h && world.isBuilt(c, hi + 1) && !solid(nb, hi + 1)) hi++;
          const hasDoor = lo === 2 && door.get(house[c.id])?.key === c.id + ":" + i;
          if ((!hasDoor || world.surfaceFacadeDoors) && hi - lo < 12) {
            const sp = { c, i, lo, hi, a, b, door: hasDoor, width: edgeLen >= 0.7 ? 3 : hasDoor ? 1 : edgeLen >= 0.46 ? 2 : 1, dir: [(b.x - a.x) / edgeLen, (b.z - a.z) / edgeLen] };
            spans.push(sp);
            const k = a.id + ":" + lo + ":" + hi;
            (byStart.get(k) ?? byStart.set(k, []).get(k)).push(sp);
          }
          lo = hi + 1;
        }
      }
    }
    const next = /* @__PURE__ */ new Map(), prev = /* @__PURE__ */ new Map(), maxTurn = Math.cos(25 * Math.PI / 180);
    const cornerLink = /* @__PURE__ */ new Set();
    for (const sp of spans) {
      let best = null, bestDot = maxTurn;
      for (const q of byStart.get(sp.b.id + ":" + sp.lo + ":" + sp.hi) ?? []) {
        const d = sp.dir[0] * q.dir[0] + sp.dir[1] * q.dir[1];
        if (q !== sp && d > bestDot) {
          best = q;
          bestDot = d;
        }
      }
      if (!best && world.surfaceFacadeCorners) for (const q of byStart.get(sp.b.id + ":" + sp.lo + ":" + sp.hi) ?? []) {
        const d = sp.dir[0] * q.dir[0] + sp.dir[1] * q.dir[1] - 2;
        if (q !== sp && q.c !== sp.c && (best === null || d > bestDot)) {
          best = q;
          bestDot = d;
        }
      }
      if (best && bestDot < -1) cornerLink.add(best);
      if (best && (!prev.has(best) || prev.get(best).dot < bestDot)) {
        if (prev.has(best)) next.delete(prev.get(best).sp);
        prev.set(best, { sp, dot: bestDot });
        next.set(sp, best);
      }
    }
    const seen = /* @__PURE__ */ new Set();
    const heads = [...spans.filter((sp) => !prev.has(sp)), ...spans];
    for (const head of heads) {
      if (seen.has(head)) continue;
      const chain = [];
      for (let sp = head; sp && !seen.has(sp); sp = next.get(sp)) {
        seen.add(sp);
        chain.push(sp);
      }
      for (let k = 0; k < chain.length; ) {
        const part = [];
        let width = 0, doors = 0;
        while (k < chain.length && width + chain[k].width <= 12 && !(doors && chain[k].door)) {
          if (chain[k].door) doors++;
          part.push(chain[k]);
          width += chain[k].width;
          k++;
        }
        if (part.length < 2) {
          if (part.length === 1 && part[0].door) facadeLoneDoor.add(part[0]);
          continue;
        }
        const levels = part[0].hi - part[0].lo + 1, id = facadeRunList.length;
        let off = 0, entryAt = null, entry = null;
        const breaks = [];
        for (const [j, sp] of part.entries()) {
          if (j && cornerLink.has(sp)) breaks.push(off);
          if (sp.door) {
            entryAt = off + Math.floor(sp.width / 2);
            entry = hash01(sp.c.id * 31 + sp.i) < 0.5 ? "arch" : "door";
          }
          off += sp.width;
        }
        const solved = solveFacadeDecoration(levels, { width, seed: part[0].c.id * 131 + part[0].i * 17 + part[0].lo * 7 + 99991, entry, entryAt, breaks });
        const run = { id, lo: part[0].lo, hi: part[0].hi, width, levels, ok: solved.ok && !solved.violations.length, styles: solved.styles, violations: solved.violations, spans: [], breaks, entry, entryAt };
        facadeRunList.push(run);
        if (!run.ok) {
          decoFailures++;
          continue;
        }
        decoSolved++;
        let offset = 0;
        for (const sp of part) {
          run.spans.push({ cell: sp.c.id, edge: sp.i, offset, width: sp.width, door: !!sp.door, corner: cornerLink.has(sp) && offset > 0 });
          facadeRuns.set(sp.c.id + ":" + sp.i + ":" + sp.lo, { run, offset, width: sp.width });
          offset += sp.width;
        }
      }
    }
  }
  const churchHole = world.churchDoors ? churchNiches(w, world, { L, K, door, house, placed, wallColor, log: churchDoorLog }) : null;
  const railings = [];
  const posts = [];
  const postSeen = /* @__PURE__ */ new Set(), steelJobs = [];
  for (const c of cells) {
    const h = tops[c.id];
    if (h === 0) continue;
    w.at?.(c);
    const mosaic = 0.965 + 0.07 * hash01(c.id * 2654435761 + 3);
    for (let i = 0; i < c.n; i++) {
      const nb = nbr(c, i);
      const nbTop = nb ? tops[nb.id] : 0;
      const edgeLen = Math.hypot(c.pts[(i + 1) % c.n].x - c.pts[i].x, c.pts[(i + 1) % c.n].z - c.pts[i].z);
      const wallDeco = /* @__PURE__ */ new Map(), wallRun = /* @__PURE__ */ new Map();
      if (world.surfaceWFC) {
        let lo = 2;
        while (lo <= h) {
          if (!world.isBuilt(c, lo) || solid(nb, lo)) {
            lo++;
            continue;
          }
          let hi = lo;
          while (hi < h && world.isBuilt(c, hi + 1) && !solid(nb, hi + 1)) hi++;
          const runHit = facadeRuns.get(c.id + ":" + i + ":" + lo);
          if (runHit) {
            const { run, offset, width: width2 } = runHit;
            for (let lv = lo; lv <= hi; lv++) {
              const row = run.styles.slice((lv - lo) * run.width, (lv - lo + 1) * run.width);
              wallDeco.set(lv, row.slice(offset, offset + width2));
              wallRun.set(lv, runHit);
            }
            lo = hi + 1;
            continue;
          }
          const hasDoor = lo === 2 && door.get(house[c.id])?.key === c.id + ":" + i;
          const width = world.surfaceFacade ? edgeLen >= 0.7 ? 3 : hasDoor ? 1 : edgeLen >= 0.46 ? 2 : 1 : 2;
          const solved = world.surfaceFacade ? solveFacadeDecoration(hi - lo + 1, { width, seed: c.id * 131 + i * 17 + lo * 7, entry: hasDoor ? hash01(c.id * 31 + i) < 0.5 ? "arch" : "door" : null }) : solveWallDecoration(hi - lo + 1, { width, seed: c.id * 131 + i * 17 + lo * 7, doors: hasDoor ? [0] : [] });
          if (solved.ok && solved.violations.length === 0) {
            decoSolved++;
            for (let lv = lo; lv <= hi; lv++) wallDeco.set(lv, solved.styles.slice((lv - lo) * width, (lv - lo + 1) * width));
          } else decoFailures++;
          lo = hi + 1;
        }
      }
      for (let lv = 1; lv <= h; lv++) {
        if (!world.isBuilt(c, lv) || world.deckAt?.(c, lv) === "arcade" || solid(nb, lv) && world.deckAt?.(nb, lv) !== "arcade") continue;
        if (world.finishAt) usePalette(paletteOf(c, lv));
        if (lv === 1) {
          plinth(c, i);
          continue;
        }
        const y0 = (lv - 1) * L, y1 = lv * L;
        const runStart = !world.isBuilt(c, lv - 1) || lv === 2 || solid(nb, lv - 1);
        const sig = moduleSig(c, lv);
        moduleSigs.add(sig);
        if (debugModules) partSigs.wall.add(sig);
        const wc = debugModules ? sigColor(sig) : wallColor(c, lv);
        const cutArch = !!(world.archCutout && world.surfaceFacade && wallDeco.get(lv)?.includes("arch"));
        let archHole = null;
        const drawBody = (hole) => {
          if (runStart) {
            wallStrip(c, i, y0, y0 + 0.045, wc, 0.55, hole);
            wallStrip(c, i, y0 + 0.045, y1, wc, mosaic, hole);
          } else {
            wallStrip(c, i, y0, y1, wc, mosaic, hole);
          }
        };
        if (!cutArch) drawBody(churchHole?.get(c.id + ":" + i) ?? null);
        const hk = c.id * 131 + i * 17 + lv * 7;
        const castleFace = architecture?.roofType === "carcassonne" && /Tower|Wall|Gate/.test(c.lot);
        const isDoor = !castleFace && (lv === 2 && door.get(house[c.id])?.key === c.id + ":" + i || !!world.deckAt?.(nb, lv - 1));
        const key = c.id + ":" + lv;
        if (architecture?.roofType && world.finishAt && !unitForms.has(key)) unitForms.set(key, unitForm(world, c, lv));
        const form = unitForms.get(key);
        const kind = world.facadeVariant ?? facadeKind(c, lv, sig);
        if (architecture?.roofType === "carcassonne" && /Wall|Gate/.test(c.lot) && lv < world.top(c)) continue;
        if (harbour) {
          facadeVariants.add(sig + ":" + kind);
          const street = lv === 2 && nbTop === 1 && world.isBuilt(nb, 1);
          const entry = world.streetDetails && isDoor && street && edgeLen >= 0.56;
          if (entry) details.entries.push([c.id, i]);
          streetFace(w, c, i, y0, L, K, kind, isDoor, street, architecture, lv, form, entry);
        }
        if (world.surfaceFacade && wallDeco.has(lv)) {
          const placedSlots = /* @__PURE__ */ new Set();
          const slots = [...wallDeco.get(lv).entries()].sort((a, b) => Number(a[1].startsWith("shutter")) - Number(b[1].startsWith("shutter")));
          for (const [x, style2] of slots) {
            if (style2 === "none") continue;
            const t = (x + 0.5) / wallDeco.get(lv).length, entry = style2 === "door" || style2 === "arch", shutter = style2.startsWith("shutter"), tall = style2 === "window2", ww = entry ? 0.12 : shutter ? 0.05 : tall ? 0.075 : 0.085;
            const partner = style2 === "shutterL" ? x - 1 : x + 1, rh = wallRun.get(lv), rowLen = wallDeco.get(lv).length;
            if (shutter && rh && (partner < 0 || partner >= rowLen)) {
              deferredShutters.push({ c, i, t, lv, ww, y: y0 + L * 0.4, key: rh.run.id + ":" + lv + ":" + (rh.offset + partner), slot: x, style: style2, run: rh.run.id, global: rh.offset + x });
              continue;
            }
            if (shutter && !placedSlots.has(partner)) {
              decoDropped++;
              continue;
            }
            if (!tryPlace(c, i, t, lv, ww, entry)) {
              decoDropped++;
              continue;
            }
            placedSlots.add(x);
            if (rh) placedRunSlots.add(rh.run.id + ":" + lv + ":" + (rh.offset + x));
            if (style2 === "arch") {
              archedEntry(c, i, t, y0 + 0.03, 0.12, 0.22, cutArch);
              if (cutArch) {
                archHole = { t, y: y0 + 0.03, width: 0.12, height: 0.22 };
                archHoles.push({ cell: c.id, edge: i, level: lv, ...archHole, y0, y1, len: edgeLen, depth: world.archCutDepth ?? 0.07 });
                decoDrawn.archHole = (decoDrawn.archHole ?? 0) + 1;
              }
            } else if (shutter) shutterPanel(c, i, t, y0 + L * 0.4, ww, 0.14);
            else opening(c, i, t, y0 + (entry ? 0.03 : L * (tall ? 0.28 : 0.35)), ww, entry ? 0.22 : tall ? 0.13 : 0.095, entry, !tall);
            decoPlacements.push({ cell: c.id, edge: i, level: lv, slot: x, style: style2, partner: shutter ? partner : null, run: rh ? rh.run.id : null, global: rh ? rh.offset + x : null });
            const kind2 = shutter ? "shutter" : style2;
            decoDrawn[kind2] = (decoDrawn[kind2] ?? 0) + 1;
          }
        } else if (architecture?.roofType === "venice" && lv === 2 && nbTop === 0 && edgeLen > 0.38) {
          archedEntry(c, i, 0.5, y0 + 0.01, 0.205, 0.285, false);
        } else if (isDoor) {
          if (tryPlace(c, i, 0.5, lv, 0.12, true)) opening(c, i, 0.5, y0 + 0.03, 0.12, 0.22, true);
        } else if (wallDeco.has(lv)) {
          for (const [x, style2] of wallDeco.get(lv).entries()) {
            if (style2 === "blank") continue;
            const t = x === 0 ? 0.25 : 0.75, tall = style2 === "tall", ww = tall ? 0.075 : 0.085, hh = tall ? 0.13 : 0.095;
            if (tryPlace(c, i, t, lv, ww)) opening(c, i, t, y0 + L * (tall ? 0.28 : 0.35), ww, hh, false, !tall);
          }
        } else if (harbour || hash01(hk + 1) < 0.85) {
          const st = architecture?.window === "tall" ? 2 : harbour ? kind % 3 : windowStyle(c, lv), wy = y0 + L * 0.35;
          const cand = cityWindows(architecture?.roofType, form, edgeLen, lv) ?? (st === 1 ? [[0.3, 0.082, 0.095], [0.7, 0.082, 0.095]] : st === 2 ? [[0.5, 0.075, 0.13]] : [[0.5, 0.09, 0.095]]);
          let any = false;
          for (const [t, ww, hh] of cand) if (tryPlace(c, i, t, lv, ww)) {
            opening(c, i, t, st === 2 ? y0 + L * 0.28 : wy, ww, hh, false, st !== 2);
            any = true;
          }
          if (!any && st === 1 && tryPlace(c, i, 0.5, lv, 0.085)) opening(c, i, 0.5, wy, 0.085, 0.095, false, true);
        }
        if (cutArch) drawBody(archHole ?? churchHole?.get(c.id + ":" + i) ?? null);
      }
    }
    for (let lv = 1; lv <= h; lv++) {
      if (!world.isBuilt(c, lv)) continue;
      if (world.finishAt) usePalette(paletteOf(c, lv));
      const wall = wallColor(c, lv);
      if (world.deckAt?.(c, lv)) {
        drawDeck(w, world, c, lv, L, K, wall, details);
        if (world.deckAt(c, lv) === "arcade") continue;
      }
      const runTop = !world.isSolid(c, lv + 1);
      const runBottom = lv > 1 && !world.isSolid(c, lv - 1);
      if (runTop && lv < h && !world.deckAt?.(c, lv)) {
        const y = lv * L;
        w.poly(c.pts.map((p) => [p.x, y, p.z]), UP, lv === 1 ? K.paving : wall, 0.92);
      }
      if (runTop && lv === h && h === 1) {
        const y = L + 6e-3;
        if (world.recipe === "karlsruhe") fanGround(w, c, L);
        else if (gardenC07 && yard[c.id]) drawGardenCellC07(w, c, y, gardenC07, K, nbr);
        else if (yard[c.id] && path[c.id]) {
          w.poly(c.pts.map((p) => [p.x, y, p.z]), UP, hash01(c.id * 5) < 0.5 ? K.lawn : K.lawnAlt, 0.97 + 0.06 * hash01(c.id));
          w.poly(c.pts.map((p) => [mix(p.x, c.cx, 0.14), y + 3e-3, mix(p.z, c.cz, 0.14)]), UP, K.path, 1.12 + 0.06 * hash01(c.id));
        } else if (yard[c.id]) {
          w.poly(c.pts.map((p) => [p.x, y, p.z]), UP, hash01(c.id * 5) < 0.5 ? K.lawn : K.lawnAlt, 0.97 + 0.06 * hash01(c.id));
        } else {
          const blocky = world.plazaBlock !== false && globalThis.reaPaint?.plazaBlock !== false;
          const pc = blocky ? blockTone(c.cx, c.cz) ? K.pavingAlt : K.paving : hash01(c.id * 5) < 0.5 ? K.paving : K.pavingAlt;
          w.poly(c.pts.map((p) => [p.x, y, p.z]), UP, pc, 0.78);
          const ins = c.pts.map((p) => [mix(p.x, c.cx, 0.07), y + 3e-3, mix(p.z, c.cz, 0.07)]);
          if (harbour) pave(w, c, y + 3e-3, pc);
          else w.poly(ins, UP, pc, (0.97 + 0.08 * hash01(c.id)) * (blocky ? plazaShade(c.cx, c.cz) : 1));
          if (covers.has(c.id)) drawCover(w, c, y + 3e-3, covers.get(c.id));
        }
        for (let i = 0; i < c.n; i++) {
          const nb = nbr(c, i);
          if (nb === null || tops[nb.id] === 0) railings.push([c, i]);
        }
      }
      if (runBottom) underside(c, lv, wall);
    }
  }
  usePalette(world.palette);
  function underside(c, lv, wall) {
    const yBase = (lv - 1) * L;
    let floorLv = 0;
    for (let l = lv - 1; l >= 1; l--) if (world.isSolid(c, l)) {
      floorLv = l;
      break;
    }
    const yFloor = floorLv * L;
    const below = lv - 1;
    const axis = c.n === 4 ? [0, 1].find((i) => solid(nbr(c, i), below) && solid(nbr(c, i + 2), below)) : void 0;
    if (axis !== void 0) {
      const i = axis;
      const A0 = c.pts[i], A1 = c.pts[(i + 1) % 4], B1 = c.pts[(i + 2) % 4], B0 = c.pts[(i + 3) % 4];
      const P = (u, v, y) => {
        const x0 = mix(A0.x, B0.x, u), z0 = mix(A0.z, B0.z, u), x1 = mix(A1.x, B1.x, u), z1 = mix(A1.z, B1.z, u);
        return [mix(x0, x1, v), y, mix(z0, z1, v)];
      };
      const budget = archFloorBudget({ base: yBase, floor: yFloor, storey: L, slab: world.archSlab ?? 0.05 });
      const { rise, crown } = budget;
      const span = Math.max(Math.hypot(B0.x - A0.x, B0.z - A0.z), Math.hypot(B1.x - A1.x, B1.z - A1.z));
      const profile = archProfile(span, rise, { tolerance: world.archTolerance ?? 25e-4 });
      const deformedError = Math.max(...[0, 1].map((v) => deformedArchError(profile, rise, (u, h) => P(u, v, crown - rise + h))));
      const pierce = openingPierce(budget, { storey: L });
      archBudgets.push({ cell: c.id, level: lv, ...budget, segments: profile.segments, errorBound: profile.errorBound, deformedError, slabsCut: pierce.slabsCut, corniceContinuous: pierce.corniceContinuous, span, axis: i, floorLevel: floorLv, points: profile.points, quad: [A0, A1, B1, B0].map((p) => [p.x, p.z]) });
      if (world.lintels && !world.archVoussoirs) for (const [v, ei] of [[0, (i + 3) % 4], [1, (i + 1) % 4]]) {
        if (solid(nbr(c, ei), below)) continue;
        const [nx, nz] = edgeOut(c, ei), o = 0.012, Pm = (u, y, oo) => {
          const p = P(u, v, y);
          return [p[0] + nx * oo, y, p[2] + nz * oo];
        };
        w.quad(Pm(0, crown, o), Pm(1, crown, o), Pm(1, yBase, o), Pm(0, yBase, o), [nx, 0, nz], K.stone, 1.02);
        w.quad(Pm(0, crown, 0), Pm(1, crown, 0), Pm(1, crown, o), Pm(0, crown, o), DOWN, K.stone, 0.7);
        lintels.push({ cell: c.id, edge: ei, level: lv, kind: "arch", y0: crown, y1: yBase, thickness: yBase - crown, slab: budget.slab, storeyTop: yBase, width: span });
      }
      archCount++;
      archSegments += profile.segments;
      const soffit = wall.clone().multiplyScalar(0.72);
      for (let s = 0; s < profile.segments; s++) {
        const p0 = profile.points[s], p1 = profile.points[s + 1], u0 = p0.u, u1 = p1.u;
        const y0 = crown - rise + p0.height, y1 = crown - rise + p1.height;
        w.quad(P(u0, 0, y0), P(u1, 0, y1), P(u1, 1, y1), P(u0, 1, y0), [0, -1, 0], soffit, 0.9);
        for (const [v, ei] of [[0, (i + 3) % 4], [1, (i + 1) % 4]]) {
          if (solid(nbr(c, ei), below)) continue;
          const [nx, nz] = edgeOut(c, ei);
          w.quad(P(u0, v, y0), P(u1, v, y1), P(u1, v, yBase), P(u0, v, yBase), [nx, 0, nz], wall, 0.97);
        }
      }
      if (world.archVoussoirs) {
        const ring = archVoussoirs(span, rise, { thickness: Math.min(world.archVoussoirThickness ?? 0.04, budget.slab * 0.999), count: world.archVoussoirCount ?? 9 });
        for (const [v, ei, o] of [[0, (i + 3) % 4, -1], [1, (i + 1) % 4, 1]]) {
          if (solid(nbr(c, ei), below)) continue;
          const [nx, nz] = edgeOut(c, ei), off = 6e-3;
          const Q = (q) => {
            const p = P(q.u, v, crown - rise + q.y);
            return [p[0] + nx * off, p[1], p[2] + nz * off];
          };
          for (const wd of ring.wedges) {
            const key = wd === ring.keystone;
            w.quad(Q(wd.quad[0]), Q(wd.quad[3]), Q(wd.quad[2]), Q(wd.quad[1]), [nx, 0, nz], key ? K.stoneDark : K.frame, key ? 1 : 0.94 + 0.06 * (wd.index % 2));
            archWedges++;
            archVoussoirLog.push({ cell: c.id, level: lv, face: v, wedge: wd.index, keystone: key, maxY: Math.max(...wd.quad.map((q) => crown - rise + q.y)), base: yBase, dir: o });
          }
        }
      }
      return;
    }
    if (world.streetDetails) {
      const bearings = c.pts.map((_, i) => i).filter((i) => solid(nbr(c, i), below) && world.deckAt?.(nbr(c, i), below) !== "arcade");
      if (bearings.length) {
        const opposite = bearings.find((i) => c.n === 6 && bearings.includes((i + 3) % 6));
        if (opposite !== void 0) bearings.unshift(opposite);
        const kind = vault(w, c, bearings, yBase, yFloor, L, wall, K);
        details[kind].push([c.id, lv]);
        if (kind === "full") archCount++;
        return;
      }
    }
    w.poly(c.pts.map((p) => [p.x, yBase, p.z]), DOWN, wall.clone().multiplyScalar(0.6), 1);
    if (world.steelFrame) {
      steelJobs.push({ c, lv });
      return;
    }
    const legs = [];
    for (let k = 0; k < c.n; k++) {
      const p = c.pts[k];
      const sharing = grid.vertexCells.get(p.id) || [];
      if (sharing.some((id) => world.isSolid(cells[id], below))) continue;
      legs.push(k);
      const key = p.id * 64 + lv;
      if (postSeen.has(key)) continue;
      postSeen.add(key);
      const x = mix(p.x, c.cx, 0.06), z = mix(p.z, c.cz, 0.06);
      w.beam([x, yFloor, z], [x, yBase, z], 0.045, K.steel, 1);
      if (floorLv === 0) posts.push({ x, z });
    }
    for (let e = 0; e < c.n; e++) {
      const k0 = e, k1 = (e + 1) % c.n;
      if (!legs.includes(k0) || !legs.includes(k1)) continue;
      const p0 = c.pts[k0], p1 = c.pts[k1];
      const a = [mix(p0.x, c.cx, 0.06), mix(p0.z, c.cz, 0.06)];
      const b = [mix(p1.x, c.cx, 0.06), mix(p1.z, c.cz, 0.06)];
      const yg = yBase - 0.05;
      const drop = Math.min(0.25, (yBase - yFloor) * 0.4);
      w.beam([a[0], yg, a[1]], [b[0], yg, b[1]], 0.035, K.steel, 0.95);
      w.beam([a[0], yg - drop, a[1]], [mix(a[0], b[0], 0.3), yg, mix(a[1], b[1], 0.3)], 0.022, K.steel, 0.9);
      w.beam([b[0], yg - drop, b[1]], [mix(b[0], a[0], 0.3), yg, mix(b[1], a[1], 0.3)], 0.022, K.steel, 0.9);
    }
  }
  for (const d of deferredShutters) {
    w.at?.(d.c);
    if (!placedRunSlots.has(d.key) || !tryPlace(d.c, d.i, d.t, d.lv, d.ww)) {
      decoDropped++;
      continue;
    }
    shutterPanel(d.c, d.i, d.t, d.y, d.ww, 0.14);
    decoPlacements.push({ cell: d.c.id, edge: d.i, level: d.lv, slot: d.slot, style: d.style, partner: null, run: d.run, global: d.global, crossCell: true });
    decoDrawn.shutter = (decoDrawn.shutter ?? 0) + 1;
  }
  if (world.streetDetails) clotheslines(w, world, tops, L, K, details);
  const occupied = /* @__PURE__ */ new Set(), landings = [];
  const eligible = world.streetDetails ? railings.filter(([c, i]) => {
    const a = c.pts[i], b = c.pts[(i + 1) % c.n], n2 = nbr(c, i);
    return n2 && !details.drains.some(([id, j]) => {
      const d = cells[id];
      return nbr(d, j) === n2 || [d.pts[j], d.pts[(j + 1) % d.n]].some((p) => p.id === a.id || p.id === b.id);
    }) && !canalBridges.some((b2) => b2.cell === c.id) && !yard[c.id] && Math.hypot(b.x - a.x, b.z - a.z) > 0.6 && Math.hypot(n2.cx - c.cx, n2.cz - c.cz) > 0.55;
  }).sort(([a, i], [b, j]) => hash01(a.id * 17 + i) - hash01(b.id * 17 + j)) : [];
  for (const [c, i] of eligible) {
    if (landings.length >= Math.ceil(railings.length / 15)) break;
    const water = nbr(c, i);
    if (occupied.has(water.id) || landings.some((p) => Math.hypot(p.cx - c.cx, p.cz - c.cz) < 2.3)) continue;
    occupied.add(water.id);
    landings.push(c);
    details.stairs.push([c.id, i]);
  }
  for (const [c, i] of railings) {
    w.at?.(c);
    const a = c.pts[i], b = c.pts[(i + 1) % c.n];
    const [nx, nz] = edgeOut(c, i);
    if (details.stairs.some(([id, j]) => id === c.id && j === i)) {
      quayStairs(w, c, i, L, K);
      continue;
    }
    const ax = a.x - nx * 0.035, az = a.z - nz * 0.035, bx = b.x - nx * 0.035, bz = b.z - nz * 0.035;
    const y = L;
    w.beam([ax, y + 0.13, az], [bx, y + 0.13, bz], 0.018, K.rail, 1);
    w.beam([ax, y + 0.07, az], [bx, y + 0.07, bz], 0.01, K.rail, 0.95);
    const count = Math.max(2, Math.round(Math.hypot(bx - ax, bz - az) / 0.16) + 1);
    for (let k = 0; k < count; k++) {
      const t = k / (count - 1);
      w.beam([mix(ax, bx, t), y, mix(az, bz, t)], [mix(ax, bx, t), y + 0.13, mix(az, bz, t)], k === 0 || k === count - 1 ? 0.022 : 9e-3, K.rail, 1);
    }
  }
  const chimneys = [], roofStats = { gables: 0, hipCells: 0, hipRegions: 0, eaveSpread: 0, hipAudit: [] };
  const dbg = debugModules ? {
    parts: debugParts,
    roofColor: (c) => {
      const s = moduleSig(c, tops[c.id]);
      if (debugParts) partSigs.roof.add(s);
      return sigColorFor("roof", s);
    },
    gableColor: (c) => sigColorFor("wall", moduleSig(c, tops[c.id])),
    // 山墙归墙族
    onRoof: (n2 = 1) => {
      partQuads.roof += n2;
    }
  } : null;
  if (world.pickRoofs) roofStats.faces = /* @__PURE__ */ new Map();
  buildRoofs(w, world, { L, tops, K, materials, paletteOf, wallColor, chimneys, roofStats, dbg });
  if (world.recipe === "karlsruhe") fanLandmarks(w, world, L, roofStats);
  const steel = world.steelFrame ? emitSteelFrame(w, world, steelJobs, { L, K, posts }) : null;
  let yards = 0;
  const yardProps = [];
  for (const c of cells) {
    if (!yard[c.id]) continue;
    w.at?.(c);
    yards++;
    if (path[c.id]) continue;
    const r = hash01(c.id * 977 + 5);
    const y = L + 6e-3;
    if (world.yardProps) {
      const obstacles = [];
      if (r < 0.7) {
        const s = r < 0.45 ? r < 0.25 ? 0.15 : 0.11 : 0.09, x = r < 0.45 ? c.cx + (hash01(c.id * 31) - 0.5) * 0.1 : c.cx, z = r < 0.45 ? c.cz + (hash01(c.id * 37) - 0.5) * 0.1 : c.cz;
        obstacles.push({ poly: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: x + a * s, z: z + b * s })) });
      }
      const plan = placeProps(c.pts.map((p) => ({ x: p.x, z: p.z })), { seed: c.id * 7919 + 13, tries: world.yardPropTries ?? 120, frame: "std", obstacles });
      for (const p of plan.props) {
        if (world.yardPropArt) {
          p.kind = drawYardProp(w, p, y, K);
          continue;
        }
        const hgt = 0.03 + 0.05 * hash01(Math.round(p.x * 1e4) ^ Math.round(p.z * 1e4)), top = p.poly.map((q) => [q.x, y + hgt, q.z]), bot = p.poly.map((q) => [q.x, y, q.z]);
        w.poly(top, UP, K.door, 1.05);
        for (let k = 0; k < 4; k++) {
          const a = p.poly[k], b = p.poly[(k + 1) % 4], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
          w.quad(bot[k], bot[(k + 1) % 4], top[(k + 1) % 4], top[k], [(b.z - a.z) / l, 0, -(b.x - a.x) / l], K.door, 0.85);
        }
      }
      yardProps.push({ cell: c.id, count: plan.props.length, coverage: plan.coverage, frameDevMax: plan.frameDevMax, props: plan.props, obstacles });
    }
    if (world.propAnimYard) continue;
    if (r < 0.45) {
      const big = r < 0.25;
      const s = big ? 0.15 : 0.11;
      const x = c.cx + (hash01(c.id * 31) - 0.5) * 0.1, z = c.cz + (hash01(c.id * 37) - 0.5) * 0.1;
      w.beam([x, y, z], [x, y + s * 1.3, z], 0.035, K.trunk, 1);
      w.blob(x, y + s * 1.6, z, s, s * 0.95, big ? K.tree : K.treeLight);
      if (big) w.blob(x + s * 0.35, y + s * 2.25, z - s * 0.2, s * 0.7, s * 0.65, K.treeLight);
    } else if (r < 0.7) {
      w.blob(c.cx, y + 0.05, c.cz, 0.09, 0.07, K.treeLight);
    }
  }
  const yardWalls = world.yardWalls ? drawYardWalls(w, world, planYardWalls(world, { components: yardComps, path }), { L, K }) : null;
  const yardCells = /* @__PURE__ */ new Set(), pathCells = /* @__PURE__ */ new Set();
  for (let i = 0; i < n; i++) {
    if (yard[i]) yardCells.add(i);
    if (path[i]) pathCells.add(i);
  }
  return {
    details,
    unitForms,
    facadeVariants,
    covers,
    canalBridges,
    churchDoors: churchDoorLog,
    openings: openingLog,
    steel,
    yardWalls,
    lintels,
    archHoles,
    archCuts,
    facadeRuns: facadeRunList,
    yardProps,
    roofStats,
    grassPlan,
    archBudgets,
    archWedges,
    archVoussoirLog,
    decoPlacements,
    decoDrawn,
    decoDropped,
    decoSolved,
    decoFailures,
    archCount,
    archSegments,
    decorationGroups: decoration.components.length,
    posts,
    yards,
    yardCells,
    pathCells,
    yardOpenings: courtyard.openComponents,
    quaySealed: courtyard.quaySealed,
    quayWalls: !!world.quayYards,
    chimneys,
    modules: moduleSigs.size,
    doors: door.size,
    /* 部位分色统计（1279107097108635649）：三族各拿到多少种签名色 + 实际画出的屋顶片数/基座面数 */
    moduleParts: { wall: partSigs.wall.size, roof: partSigs.roof.size, base: partSigs.base.size, quads: { roof: partQuads.roof, base: partQuads.base } },
    /* 三族各自的色值表（r303）：默认档（debugModules=false）三表全空 —— 页面上「开了没有」可直接断言 */
    partColors: { wall: [...partCols.wall], roof: [...partCols.roof], base: [...partCols.base] },
    /* r319：`build.gardenC07` 一直是**不存在的字段**（三条浏览器档都等它 → garden 两条永远超时、quay 那条整块跳过），
       这里把 C07 地块计划本体透出（links/hubs/doorCells/plotOf/plots/stats），另给一份纯数字摘要 gardenSummary。 */
    gardenC07,
    gardenSummary: gardenC07 ? {
      stats: gardenC07.stats,
      plots: gardenC07.plots.length,
      plotCells: gardenC07.plotOf.size,
      plotsOutsideYard: [...gardenC07.plotOf.keys()].filter((id) => !yard[id]).length,
      pathCells: pathCells.size,
      pathsOutsideYard: [...pathCells].filter((id) => !yard[id]).length,
      doors: gardenC07.doorCells.size,
      hubs: gardenC07.hubs.size
    } : null
  };
}
function buildRoofs(w, world, { L, tops, K, materials, paletteOf, wallColor, chimneys = [], roofStats = {}, dbg = null }) {
  const { regions } = world.regions();
  const slope = world.palette?.architecture?.slope ?? 1.3, cap = 0.27, overhang = world.palette?.architecture?.overhang ?? 0.055, thick = 0.045;
  const nbr = (c, i) => world.neighbor(c, i);
  for (const group of world.streetDetails || world.mixedStyles ? roofBlocks(world, regions, paletteOf) : regions) {
    const h = group.h;
    if (h < 2) continue;
    const region = !world.streetDetails && (world.decks?.size || world.autoDecks?.size) ? { ...group, cells: group.cells.filter((c) => !world.deckAt(c, h)) } : group;
    if (!region.cells.length) continue;
    const base = h * L;
    const inRegion = new Set(region.cells.map((c) => c.id));
    const spec = roofSpecFor(world, region);
    const slopeR = spec ? Math.tan(spec.pitch * Math.PI / 180) : slope;
    if (world.flatRoofs) {
      flatRegionRoof(w, world, region, { L, base, K, chimneys, roofStats, tops, inRegion, dbg });
      continue;
    }
    if (!spec && region.cells.length === 1) {
      const c = region.cells[0], kind = towerRoof(world, c);
      if (paletteOf(c)?.architecture?.roofType === "jiangnan" && h >= 3 && c.edgeNeighbors.every((id) => id < 0 || tops[id] < h)) {
        const faces = [];
        pavilion(w, c, base, materials(paletteOf(c)), faces, roofStats, h >= 5);
        roofStats.faces?.set(c.id, faces);
        continue;
      }
      if (paletteOf(c)?.architecture?.roofType === "carcassonne" && c.n === 6 && h >= 4) {
        const faces = [];
        drawTurret(w, c, base, materials(paletteOf(c)), faces);
        roofStats.faces?.set(c.id, faces);
        (roofStats.turrets ??= []).push(c.id);
        continue;
      }
      if (paletteOf(c)?.architecture?.roofType === "karlstejn" && h >= 4 && c.edgeNeighbors.every((id) => id < 0 || tops[id] < h)) {
        const faces = [];
        castleSpire(w, c, base, materials(paletteOf(c)), faces);
        roofStats.faces?.set(c.id, faces);
        (roofStats.spires ??= []).push(c.id);
        continue;
      }
      if (kind === "dome") {
        const faces = roofStats.faces ? [] : null;
        drawDome(w, c, base, materials(paletteOf(c)), faces);
        roofStats.faces?.set(c.id, faces);
        (roofStats.domes ??= []).push(c.id);
        continue;
      }
      if (kind === "lantern") {
        w.at?.(c);
        w.poly(c.pts.map((p) => [p.x, base, p.z]), UP, K.stone);
        continue;
      }
    }
    if (world.hipSkeleton) {
      skeletonRegionRoof(w, world, region, { L, base, slope: slopeR, spec, cap: world.hipSkeletonCap ?? cap, overhang, thick, K, chimneys, roofStats, inRegion, dbg });
      continue;
    }
    const flags = /* @__PURE__ */ new Map();
    for (const c of region.cells) {
      w.at?.(c);
      const f = new Array(c.n).fill(0);
      for (let i = 0; i < c.n; i++) {
        const nb = nbr(c, i);
        if (nb && inRegion.has(nb.id)) continue;
        if (nb && tops[nb.id] > h) continue;
        f[i] = 1;
      }
      const cnt = f.reduce((a, b) => a + b, 0);
      const city = paletteOf(c)?.architecture?.roofType;
      if (city === "venice" && (cnt === 4 && h >= 4 || cnt === 3)) {
        flags.set(c.id, f);
        continue;
      }
      if (c.n !== 4) {
      } else if (cnt === 3 && !world.hipRoofsJoined && !(world.streetDetails && region.cells.length > 2 && !city)) {
        const ge = (f.indexOf(0) + 2) % 4;
        if (f[(ge + 1) % 4] && f[(ge + 3) % 4]) f[ge] = 2;
      } else if (cnt === 4 && !world.hipRoofs && !world.hipRoofsJoined) {
        const m = (i) => [(c.pts[i].x + c.pts[(i + 1) % 4].x) / 2, (c.pts[i].z + c.pts[(i + 1) % 4].z) / 2];
        const d02 = Math.hypot(m(0)[0] - m(2)[0], m(0)[1] - m(2)[1]);
        const d13 = Math.hypot(m(1)[0] - m(3)[0], m(1)[1] - m(3)[1]);
        if (d02 >= d13) {
          f[0] = 2;
          f[2] = 2;
        } else {
          f[1] = 2;
          f[3] = 2;
        }
      }
      flags.set(c.id, f);
    }
    const eaves = [];
    for (const c of region.cells) {
      w.at?.(c);
      const f = flags.get(c.id);
      for (let i = 0; i < c.n; i++) if (f[i] === 1) eaves.push([c.pts[i], c.pts[(i + 1) % c.n]]);
    }
    const roofTris = new Map(region.cells.map((c) => [c.id, []]));
    if (roofStats.faces) for (const [id, faces] of roofTris) roofStats.faces.set(id, faces);
    const pts = /* @__PURE__ */ new Map();
    const pt = (key, x, z) => {
      let p = pts.get(key);
      if (!p) pts.set(key, p = { x, z, nx: 0, nz: 0, onEdge: false, y: 0, ox: x, oz: z });
      return p;
    };
    const lat = /* @__PURE__ */ new Map();
    for (const c of region.cells) {
      w.at?.(c);
      const cs = c.pts.map((p) => pt("v" + p.id, p.x, p.z));
      const ms = c.pts.map((_, i) => {
        const a = c.pts[i], b = c.pts[(i + 1) % c.n];
        return pt(a.id < b.id ? `e${a.id}_${b.id}` : `e${b.id}_${a.id}`, (a.x + b.x) / 2, (a.z + b.z) / 2);
      });
      const ctr = pt("c" + c.id, c.cx, c.cz);
      lat.set(c.id, { cs, ms, ctr });
      if (paletteOf(c)?.architecture?.roofType === "jiangnan") {
        for (const p of cs) p.eaveCorner = true;
      }
      if (world.finishAt) for (const p of [...cs, ...ms, ctr]) {
        const owner = paletteOf(c);
        p.owner = p.owner && p.owner !== owner ? world.palette : owner;
      }
      const f = flags.get(c.id);
      for (let i = 0; i < c.n; i++) {
        if (!f[i]) continue;
        const [nx, nz] = edgeOut(c, i);
        for (const p of [cs[i], ms[i], cs[(i + 1) % c.n]]) {
          p.nx += nx;
          p.nz += nz;
          p.onEdge = true;
        }
      }
    }
    for (const p of pts.values()) {
      let best = Infinity;
      for (const [a, b] of eaves) best = Math.min(best, segDist(p.x, p.z, a.x, a.z, b.x, b.z));
      const d = eaves.length ? best : 0.3;
      p.y = base + Math.min(d, cap) * (spec ? slopeR : p.owner?.architecture?.slope ?? slopeR);
      p.d = d;
      if (p.onEdge) {
        const l = Math.hypot(p.nx, p.nz) || 1;
        p.ox = p.x + p.nx / l * (p.owner?.architecture?.overhang ?? overhang);
        p.oz = p.z + p.nz / l * (p.owner?.architecture?.overhang ?? overhang);
        if (d < 1e-3) p.y += p.eaveCorner && p.owner?.architecture?.roofType === "jiangnan" && l > 1.1 ? 0.048 : -0.02;
      }
    }
    if (roofStats.hipAudit) {
      let gables = 0, lo = Infinity, hi = -Infinity;
      for (const f of flags.values()) gables += f.filter((x) => x === 2).length;
      for (const c of region.cells) {
        const f = flags.get(c.id);
        for (let i = 0; i < c.n; i++) if (f[i] === 1) for (const q of [c.pts[i], c.pts[(i + 1) % c.n]]) {
          const y = pts.get("v" + q.id).y;
          lo = Math.min(lo, y);
          hi = Math.max(hi, y);
        }
      }
      roofStats.gables += gables;
      if (hi >= lo) roofStats.eaveSpread = Math.max(roofStats.eaveSpread, hi - lo);
      if (!gables) {
        roofStats.hipRegions++;
        roofStats.hipCells += region.cells.length;
      }
      roofStats.hipAudit.push({ h, cells: region.cells.length, gables, eaveLo: lo, eaveHi: hi, base });
    }
    const banded = world.roofBands !== false && globalThis.reaPaint?.roofBand !== false;
    const bandStats = roofStats.bands ??= { cells: 0, tris: 0 };
    const tOf = (p) => cap > 1e-6 ? Math.min(1, Math.max(0, (p.d ?? cap) / cap)) : 1;
    const btri = (a, b, c2, dir, col, s0, s1, s2) => w.tri(a, b, c2, dir, col, s0, s1, s2);
    for (const c of region.cells) {
      const K2 = materials(paletteOf(c));
      w.at?.(c);
      const { cs, ms, ctr } = lat.get(c.id);
      const shade = 0.96 + 0.08 * hash01(c.id * 977 + 11);
      const roof = dbg?.parts ? dbg.roofColor(c) : hash01(c.id * 13) < 0.5 ? K2.roof : K2.roofAlt;
      const P = (p) => [p.ox, p.y, p.oz];
      const tower = paletteOf(c)?.architecture?.roofType === "venice" && h >= 4;
      if ((world.hipRoofs || world.hipRoofsJoined || tower) && c.n === 4 && flags.get(c.id).every((f) => f === 1)) {
        roofStats.isolatedHips = (roofStats.isolatedHips ?? 0) + 1;
        const edgeLength = (i) => Math.hypot(cs[i].ox - cs[(i + 1) % 4].ox, cs[i].oz - cs[(i + 1) % 4].oz);
        const width = (edgeLength(0) + edgeLength(2)) / 2, depth = (edgeLength(1) + edgeLength(3)) / 2;
        const rise = Math.min(Math.min(width, depth) / 2, cap) * (tower ? 1.48 : slopeR);
        const hip = hipRoof(width, depth, rise);
        const map = ([u, v, y]) => {
          const weights = [(1 - u) * (1 - v), u * (1 - v), u * v, (1 - u) * v];
          return [cs.reduce((sum, p, i) => sum + p.ox * weights[i], 0), base - 0.02 + y, cs.reduce((sum, p, i) => sum + p.oz * weights[i], 0)];
        };
        for (const face of hip.faces) for (let i = 1; i < face.length - 1; i++) {
          w.tri(map(face[0]), map(face[i]), map(face[i + 1]), UP, roof, shade);
          if (dbg?.parts) dbg.onRoof(1);
          roofTris.get(c.id).push([map(face[0]), map(face[i]), map(face[i + 1])]);
        }
        ctr.y = base - 0.02 + rise;
      } else for (let i = 0; i < c.n; i++) {
        if (banded) {
          bandStats.tris += emitBandedTri(btri, [P(cs[i]), P(ms[i]), P(ctr)], [tOf(cs[i]), tOf(ms[i]), tOf(ctr)], UP, roof, shade);
          bandStats.tris += emitBandedTri(btri, [P(cs[i]), P(ctr), P(ms[(i + c.n - 1) % c.n])], [tOf(cs[i]), tOf(ctr), tOf(ms[(i + c.n - 1) % c.n])], UP, roof, shade);
          bandStats.cells++;
        } else {
          w.tri(P(cs[i]), P(ms[i]), P(ctr), UP, roof, shade);
          w.tri(P(cs[i]), P(ctr), P(ms[(i + c.n - 1) % c.n]), UP, roof, shade);
        }
        if (dbg?.parts) dbg.onRoof(2);
        roofTris.get(c.id).push([P(cs[i]), P(ms[i]), P(ctr)], [P(cs[i]), P(ctr), P(ms[(i + c.n - 1) % c.n])]);
      }
    }
    for (const c of region.cells) {
      const K2 = materials(paletteOf(c));
      w.at?.(c);
      const { cs, ms } = lat.get(c.id);
      const f = flags.get(c.id);
      const wall = wallColor(c);
      for (let i = 0; i < c.n; i++) {
        if (!f[i]) continue;
        const [nx, nz] = edgeOut(c, i);
        const out = [nx, 0, nz];
        const seq = [cs[i], ms[i], cs[(i + 1) % c.n]];
        const jiangnan = paletteOf(c)?.architecture?.roofType === "jiangnan";
        for (let s = 0; s < 2; s++) {
          const p = seq[s], q = seq[s + 1];
          if (jiangnan && f[i] === 1) {
            if (s === 0 && f[(i + c.n - 1) % c.n] === 1 && Math.hypot(p.ox - c.cx, p.oz - c.cz) > 0.4 && hash01(c.id * 13 + i) < 0.35)
              hangLantern(w, [p.ox, p.y - 0.02, p.oz], roofStats, c.id);
            const count = Math.max(1, Math.round(Math.hypot(q.ox - p.ox, q.oz - p.oz) / 0.092));
            for (let j = 0; j < count; j++) {
              const t = (j + 0.5) / count, y = mix(p.y, q.y, t) - thick - 0.012;
              const x = mix(p.ox, q.ox, t), z = mix(p.oz, q.oz, t);
              const start = [mix(p.x, q.x, t) - nx * 8e-3, Math.min(y + 8e-3, base - 0.038), mix(p.z, q.z, t) - nz * 8e-3];
              w.beam(start, [x + nx * 0.018, y, z + nz * 0.018], 0.033, K2.frame);
              const end = (u, v) => [x + nx * 0.019 - nz * u, y + v, z + nz * 0.019 + nx * u];
              w.quad(end(-0.016, -0.016), end(0.016, -0.016), end(0.016, 0.016), end(-0.016, 0.016), out, K2.frame, 1.38);
            }
          }
          w.quad([p.ox, p.y, p.oz], [q.ox, q.y, q.oz], [q.ox, q.y - thick, q.oz], [p.ox, p.y - thick, p.oz], out, K2.roofTrim, 1);
          w.quad([p.ox, p.y - thick, p.oz], [q.ox, q.y - thick, q.oz], [q.x, q.y - thick - 0.01, q.z], [p.x, p.y - thick - 0.01, p.z], DOWN, K2.roofTrim, 0.6);
        }
        if (f[i] === 2) {
          const a = c.pts[i], b = c.pts[(i + 1) % c.n], mid = ms[i];
          w.tri([a.x, base, a.z], [b.x, base, b.z], [mid.x, mid.y - thick, mid.z], out, dbg?.parts ? dbg.gableColor(c) : wall, 0.98);
          if (["edinburgh", "north"].includes(paletteOf(c)?.architecture?.roofType)) {
            crowSteps(w, a, b, mid, base, nx, nz, wall, K2, i === f.indexOf(2));
          }
          const wy = base + (mid.y - base) * 0.32;
          const P2 = (t, y, o) => [mix(a.x, b.x, t) + nx * o, y, mix(a.z, b.z, t) + nz * o];
          if (paletteOf(c)?.architecture?.roofType === "bohemia" && mid.y - base > 0.13) {
            scrollGable(w, P2, base, mid.y - base, out, wall, K2);
            w.quad(P2(0.44, wy, 0.067), P2(0.56, wy, 0.067), P2(0.56, wy + 0.089, 0.067), P2(0.44, wy + 0.089, 0.067), out, K2.frame);
            w.quad(P2(0.465, wy + 0.011, 0.07), P2(0.535, wy + 0.011, 0.07), P2(0.535, wy + 0.076, 0.07), P2(0.465, wy + 0.076, 0.07), out, K2.glass);
            continue;
          }
          if (mid.y - base > 0.16) {
            w.quad(P2(0.44, wy - 0.012, 6e-3), P2(0.56, wy - 0.012, 6e-3), P2(0.56, wy + 0.1, 6e-3), P2(0.44, wy + 0.1, 6e-3), out, K2.frame, 1);
            w.quad(P2(0.465, wy, 0.01), P2(0.535, wy, 0.01), P2(0.535, wy + 0.08, 0.01), P2(0.465, wy + 0.08, 0.01), out, K2.glass, 1, 1);
          }
        }
      }
    }
    for (const c of region.cells) {
      const K2 = materials(paletteOf(c));
      w.at?.(c);
      if (["jiangnan", "edinburgh", "porto", "venice", "karlstejn"].includes(paletteOf(c)?.architecture?.roofType)) continue;
      if (hash01(c.id * 4099 + h) > 0.12) continue;
      const { ctr, ms } = lat.get(c.id);
      if (world.houseKit) {
        const f = flags.get(c.id), e = f.findIndex((x) => x === 1);
        const seat = e < 0 ? null : seatChimney(roofTris.get(c.id), [ctr.x, ctr.y, ctr.z], [ms[e].ox, ms[e].y, ms[e].oz]);
        if (seat) {
          const hgt = seat.top - seat.base + 0.12;
          w.box(seat.x, seat.base, seat.z, seat.half * 2, hgt, seat.half * 2, K2.chimney, 1);
          w.box(seat.x, seat.base + hgt, seat.z, seat.half * 2 + 0.02, 0.025, seat.half * 2 + 0.02, K2.roofTrim, 1);
          chimneys.push({ x: seat.x, y: seat.base + hgt + 0.03, z: seat.z, cell: c.id, seat });
          continue;
        }
      }
      w.box(ctr.x + 0.05, ctr.y - 0.06, ctr.z, 0.07, 0.16, 0.07, K2.chimney, 1);
      w.box(ctr.x + 0.05, ctr.y + 0.1, ctr.z, 0.09, 0.025, 0.09, K2.roofTrim, 1);
      chimneys.push({ x: ctr.x + 0.05, y: ctr.y + 0.13, z: ctr.z });
    }
  }
}
function flatRegionRoof(w, world, region, { L, base, K, chimneys, roofStats, tops, inRegion, dbg = null }) {
  const h = region.h;
  const rimH = world.flatRimHeight ?? 0.062;
  const rimT = world.flatRimThickness ?? 0.05;
  const corniceH = world.flatCorniceHeight ?? 0.05;
  const corniceO = world.flatCorniceOffset ?? 0.03;
  const chimneyRate = world.flatChimneyRate ?? 0.34;
  let rimSegments = 0, rimLength = 0, deckArea = 0, flatChimneys = 0;
  const minId = Math.min(...region.cells.map((c) => c.id));
  const rec = { h, cells: region.cells.length, base, minId, rimSegments: 0, rimLength: 0, deckArea: 0, chimneys: 0, gables: 0, minY: Infinity, maxY: -Infinity };
  for (const c of region.cells) {
    w.at?.(c);
    const shade = 0.96 + 0.08 * hash01(c.id * 977 + 11);
    const roof = dbg?.parts ? dbg.roofColor(c) : hash01(c.id * 13) < 0.5 ? K.roof : K.roofAlt;
    if (dbg?.parts) dbg.onRoof(1);
    w.poly(c.pts.map((p) => [p.x, base, p.z]), UP, roof, shade);
    rec.minY = Math.min(rec.minY, base);
    rec.maxY = Math.max(rec.maxY, base + rimH);
    let area = 0;
    for (let i = 0; i < c.n; i++) {
      const a = c.pts[i], b = c.pts[(i + 1) % c.n];
      area += a.x * b.z - b.x * a.z;
    }
    deckArea += Math.abs(area) / 2;
    for (let i = 0; i < c.n; i++) {
      const nb = world.neighbor(c, i);
      if (nb && inRegion.has(nb.id)) continue;
      if (nb && tops[nb.id] > h) continue;
      const a = c.pts[i], b = c.pts[(i + 1) % c.n];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 1e-4) continue;
      w.beam([a.x, base + rimH / 2, a.z], [b.x, base + rimH / 2, b.z], rimT, roof, 1);
      w.beam([a.x, base + rimH + 6e-3, a.z], [b.x, base + rimH + 6e-3, b.z], rimT * 0.82, K.plaster, 1.06);
      const [nx, nz] = edgeOut(c, i);
      const ox = nx * corniceO, oz = nz * corniceO;
      w.beam([a.x + ox, base - corniceH / 2 + 4e-3, a.z + oz], [b.x + ox, base - corniceH / 2 + 4e-3, b.z + oz], corniceH, K.plaster, 1.02);
      rimSegments++;
      rimLength += len;
    }
    if (hash01(c.id * 4099 + h) < chimneyRate) {
      const x = c.cx + (hash01(c.id * 31 + 7) - 0.5) * 0.12, z = c.cz + (hash01(c.id * 37 + 9) - 0.5) * 0.12;
      const hgt = 0.16 + 0.06 * hash01(c.id * 53 + 3);
      w.box(x, base + rimH, z, 0.075, hgt, 0.075, K.chimney, 1);
      w.box(x, base + rimH + hgt, z, 0.095, 0.025, 0.095, K.pavingAlt, 1);
      chimneys.push({ x, y: base + rimH + hgt + 0.03, z, cell: c.id, flat: true });
      flatChimneys++;
      rec.maxY = Math.max(rec.maxY, base + rimH + hgt + 0.03);
    }
  }
  rec.rimSegments = rimSegments;
  rec.rimLength = rimLength;
  rec.deckArea = deckArea;
  rec.chimneys = flatChimneys;
  (roofStats.flatTerraces ??= []).push(rec);
  roofStats.flatRegions = (roofStats.flatRegions ?? 0) + 1;
  roofStats.flatCells = (roofStats.flatCells ?? 0) + region.cells.length;
  roofStats.flatRimSegments = (roofStats.flatRimSegments ?? 0) + rimSegments;
  roofStats.flatRimLength = (roofStats.flatRimLength ?? 0) + rimLength;
  roofStats.flatDeckArea = (roofStats.flatDeckArea ?? 0) + deckArea;
  roofStats.flatChimneys = (roofStats.flatChimneys ?? 0) + flatChimneys;
}
function roofSpecFor(world, region) {
  if (world.roofSpecs) for (const c of region.cells) {
    const sp = world.roofSpecs.get(c.id);
    if (sp) return sp;
  }
  if (!world.housePitchPool && !world.thatchRoofs) return null;
  const minId = Math.min(...region.cells.map((c) => c.id));
  return { pitch: world.housePitchPool ? PITCHES[Math.floor(hash01(minId * 7919 + region.h * 31) * PITCHES.length) % PITCHES.length] : Math.atan(1.3) * 180 / Math.PI, thatch: !!world.thatchRoofs, pooled: true };
}
function skeletonRegionRoof(w, world, region, { L, base, slope, spec, cap, overhang, thick, K, chimneys, roofStats, inRegion, dbg = null }) {
  const { rings } = regionRings(region.cells, (id) => inRegion.has(id));
  const thatch = !!spec?.thatch, course = thatch ? world.thatchCourse ?? 0.06 : 0, lift = thatch ? world.thatchLift ?? 0.014 : 0;
  const R = skeletonRoof(rings, { base, slope, overhang, cap, course, lift });
  const minId = Math.min(...region.cells.map((c) => c.id));
  const tile = dbg?.parts ? dbg.roofColor(region.cells[0]) : hash01(minId * 13) < 0.5 ? K.roof : K.roofAlt, straw = THATCH.map((x) => w.c(x));
  const route = (pts) => {
    if (!w.at) return;
    const x = (pts[0][0] + pts[1][0] + pts[2][0]) / 3, z = (pts[0][2] + pts[1][2] + pts[2][2]) / 3;
    let best = region.cells[0], bd = Infinity;
    for (const c of region.cells) {
      const d = (c.cx - x) ** 2 + (c.cz - z) ** 2;
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    w.at(best);
  };
  const tris = [];
  for (let k = 0; k < R.tris.length; k++) {
    const t = R.tris[k], m = R.meta[k];
    const shade = m.flat ? 0.93 : 0.95 + 0.08 * hash01(minId * 31 + (m.edge?.index ?? 0) * 7 + (m.edge?.ring ?? 0) * 101);
    route(t);
    w.tri(t[0], t[1], t[2], UP, thatch ? straw[m.flat ? 0 : m.band & 1] : tile, thatch && !m.flat ? shade * (m.band & 1 ? 0.92 : 1.03) : shade);
    if (dbg?.parts && !thatch) dbg.onRoof(1);
    tris.push(t);
  }
  let risers = 0;
  if (thatch) for (const pc of R.sk.pieces) {
    if (pc.band < 1) continue;
    const t0 = -overhang + pc.band * course, P = pc.poly;
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length];
      if (Math.abs(a.t - t0) > 1e-9 || Math.abs(b.t - t0) > 1e-9 || Math.hypot(b.x - a.x, b.z - a.z) < 1e-6) continue;
      const y = base + Math.min(t0, cap) * slope, q = [[a.x, y, a.z], [b.x, y, b.z], [b.x, y + lift, b.z], [a.x, y + lift, a.z]];
      route(q);
      w.quad(q[0], q[1], q[2], q[3], [-pc.n[0], 0, -pc.n[1]], straw[2], 0.85);
      risers++;
    }
  }
  const ye = R.eaveY;
  for (const ring of rings) {
    const off = offsetRing(ring, overhang);
    for (let i = 0; i < ring.length; i++) {
      const j = (i + 1) % ring.length, A = ring[i], B = ring[j], Ao = off[i], Bo = off[j], l = Math.hypot(B.x - A.x, B.z - A.z) || 1, out = [(B.z - A.z) / l, 0, -(B.x - A.x) / l];
      const q = [[Ao.x, ye, Ao.z], [Bo.x, ye, Bo.z], [Bo.x, ye - thick, Bo.z], [Ao.x, ye - thick, Ao.z]];
      route(q);
      w.quad(q[0], q[1], q[2], q[3], out, thatch ? straw[2] : K.roofTrim, 1);
      w.quad([Ao.x, ye - thick, Ao.z], [Bo.x, ye - thick, Bo.z], [B.x, ye - thick - 0.01, B.z], [A.x, ye - thick - 0.01, A.z], DOWN, thatch ? straw[2] : K.roofTrim, 0.6);
    }
  }
  for (const c of region.cells) {
    if (hash01(c.id * 4099 + region.h) > 0.12) continue;
    const e = c.edgeNeighbors.findIndex((id) => !(id >= 0 && inRegion.has(id)));
    const a = c.pts[Math.max(0, e)], b = c.pts[(Math.max(0, e) + 1) % c.n];
    const seat = seatChimney(tris, [c.cx, 0, c.cz], e < 0 ? [c.cx + 0.05, 0, c.cz] : [(a.x + b.x) / 2, 0, (a.z + b.z) / 2]);
    if (!seat) continue;
    w.at?.(c);
    const hgt = seat.top - seat.base + 0.12;
    w.box(seat.x, seat.base, seat.z, seat.half * 2, hgt, seat.half * 2, K.chimney, 1);
    w.box(seat.x, seat.base + hgt, seat.z, seat.half * 2 + 0.02, 0.025, seat.half * 2 + 0.02, K.roofTrim, 1);
    chimneys.push({ x: seat.x, y: seat.base + hgt + 0.03, z: seat.z, cell: c.id, seat, skeleton: true });
  }
  const rec = { h: region.h, cells: region.cells.length, minId, gables: 0, eaveLo: ye, eaveHi: ye, base, slope, pitch: spec?.pitch ?? Math.atan(slope) * 180 / Math.PI, thatch, risers, rings: rings.length, holes: rings.filter((r) => r.reduce((s, p, i) => s + p.x * r[(i + 1) % r.length].z - r[(i + 1) % r.length].x * p.z, 0) < 0).length, tris: tris.length, ...R.audit, tris3: tris };
  (roofStats.skeletons ??= []).push(rec);
  if (roofStats.hipAudit) {
    roofStats.hipRegions++;
    roofStats.hipCells += region.cells.length;
    roofStats.hipAudit.push(rec);
  }
}
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const len2 = dx * dx + dz * dz;
  if (len2 < 1e-12) return Math.hypot(px - ax, pz - az);
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / len2, 0, 1);
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

// ../townscaper-web/REACodeRefactoring/src/light/bake.js
function buildOcclusionField(world, { L, colorOf, shape = null, region = null, res: resIn, radius: radiusIn, pad: padIn, filterPad = 0.8, keepBits = false, keepRaw = false } = {}) {
  if (!world?.cells || typeof colorOf !== "function") throw new RangeError("buildOcclusionField needs {world, colorOf}");
  const cells = region ? world.cells.filter((c) => c.maxX >= region.minX - filterPad && c.minX <= region.maxX + filterPad && c.maxZ >= region.minZ - filterPad && c.minZ <= region.maxZ + filterPad) : world.cells;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, maxH = 0;
  for (const c of cells) {
    const h = world.top(c);
    if (!h) continue;
    if (c.minX < minX) minX = c.minX;
    if (c.maxX > maxX) maxX = c.maxX;
    if (c.minZ < minZ) minZ = c.minZ;
    if (c.maxZ > maxZ) maxZ = c.maxZ;
    if (h > maxH) maxH = h;
  }
  if (!Number.isFinite(minX)) return null;
  if (region) {
    minX = Math.max(minX, region.minX - filterPad);
    maxX = Math.min(maxX, region.maxX + filterPad);
    minZ = Math.max(minZ, region.minZ - filterPad);
    maxZ = Math.min(maxZ, region.maxZ + filterPad);
    if (minX > maxX || minZ > maxZ) return null;
  }
  const t0 = performance.now();
  const area = (maxX - minX + 1.6) * (maxZ - minZ + 1.6);
  const res = resIn ?? Math.max(0.08, Math.min(0.14, Math.sqrt(area / 4e4)));
  const radius = radiusIn ?? Math.max(2, Math.round(0.32 / res));
  const pad = padIn ?? 0.8;
  minX -= pad;
  minZ -= pad;
  maxX += pad;
  maxZ += pad;
  if (region) {
    minX = Math.floor(minX / res) * res;
    minZ = Math.floor(minZ / res) * res;
  }
  const W = Math.ceil((maxX - minX) / res) + 1;
  const H = Math.ceil((maxZ - minZ) / res) + 1;
  const layers = Math.min(MAX_LEVEL, maxH) + 2;
  const size = W * H;
  const occ = new Float32Array(size * layers);
  const cr = new Float32Array(size * layers);
  const cg = new Float32Array(size * layers);
  const cb = new Float32Array(size * layers);
  const grow = shape ? 0.26 : 0;
  const rasterize = (pts, x0, x1, z0, z1, fn) => {
    const j0 = Math.max(0, Math.floor((z0 - grow - minZ) / res)), j1 = Math.min(H - 1, Math.ceil((z1 + grow - minZ) / res));
    for (let j = j0; j <= j1; j++) {
      const z = minZ + j * res;
      let lo = Infinity, hi = -Infinity;
      for (let k = 0, n = pts.length; k < n; k++) {
        const a = pts[k], b = pts[(k + 1) % n];
        if (a.z <= z && b.z > z || b.z <= z && a.z > z) {
          const x = a.x + (z - a.z) / (b.z - a.z) * (b.x - a.x);
          if (x < lo) lo = x;
          if (x > hi) hi = x;
        }
      }
      if (lo > hi) continue;
      const i0 = Math.max(0, Math.ceil((lo - minX) / res)), i1 = Math.min(W - 1, Math.floor((hi - minX) / res));
      for (let i = i0; i <= i1; i++) fn(j * W + i);
    }
  };
  const lb = Array.from({ length: layers }, () => [W, H, -1, -1]);
  const extend = (lv, c) => {
    const b = lb[lv];
    b[0] = Math.min(b[0], Math.floor((c.minX - grow - minX) / res));
    b[1] = Math.min(b[1], Math.floor((c.minZ - grow - minZ) / res));
    b[2] = Math.max(b[2], Math.ceil((c.maxX + grow - minX) / res));
    b[3] = Math.max(b[3], Math.ceil((c.maxZ + grow - minZ) / res));
  };
  const levelPts = (c, lv, shp = shape) => {
    if (!shp || !world.isRock(c, lv)) return null;
    const q = c.pts.map((p) => {
      const [x, z] = shp.at(p, lv);
      return { x, z };
    });
    return q.some((p, k) => Math.abs(p.x - c.pts[k].x) + Math.abs(p.z - c.pts[k].z) > 1e-4) ? q : null;
  };
  const stampCell = (c, tgt, shp = shape) => {
    const h = world.top(c);
    if (!h) return;
    const plain = [];
    for (let lv = 1; lv <= h && lv < layers; lv++) {
      if (!world.isSolid(c, lv)) continue;
      const cc = colorOf(c, lv);
      const pts = levelPts(c, lv, shp);
      if (!pts) {
        plain.push([lv, cc]);
        continue;
      }
      rasterize(pts, c.minX, c.maxX, c.minZ, c.maxZ, (o) => {
        const k = lv * size + o;
        tgt.occ[k] = 1;
        tgt.cr[k] = cc.r;
        tgt.cg[k] = cc.g;
        tgt.cb[k] = cc.b;
      });
    }
    if (plain.length) rasterize(c.pts, c.minX, c.maxX, c.minZ, c.maxZ, (o) => {
      for (const [lv, cc] of plain) {
        const k = lv * size + o;
        tgt.occ[k] = 1;
        tgt.cr[k] = cc.r;
        tgt.cg[k] = cc.g;
        tgt.cb[k] = cc.b;
      }
    });
  };
  for (const c of cells) {
    const h = world.top(c);
    if (!h) continue;
    for (let lv = 1; lv <= h && lv < layers; lv++) if (world.isSolid(c, lv)) extend(lv, c);
    stampCell(c, { occ, cr, cg, cb });
  }
  const bits = keepBits ? Uint8Array.from(occ, (v) => v > 0 ? 1 : 0) : null;
  const raw = keepRaw ? { occ: occ.slice(), cr: cr.slice(), cg: cg.slice(), cb: cb.slice() } : null;
  const tmp = new Float32Array(Math.max(W, H));
  const R = radius;
  const blur = (arr, off, x0, z0, x1, z1) => {
    for (let pass = 0; pass < 2; pass++) {
      for (let j = z0; j <= z1; j++) {
        const row = off + j * W;
        let s = 0;
        for (let i = x0 - R; i <= x0 + R; i++) s += arr[row + clamp(i, 0, W - 1)];
        for (let i = x0; i <= x1; i++) {
          tmp[i] = s / (2 * R + 1);
          s += arr[row + Math.min(W - 1, i + R + 1)] - arr[row + Math.max(0, i - R)];
        }
        for (let i = x0; i <= x1; i++) arr[row + i] = tmp[i];
      }
      for (let i = x0; i <= x1; i++) {
        let s = 0;
        for (let j = z0 - R; j <= z0 + R; j++) s += arr[off + clamp(j, 0, H - 1) * W + i];
        for (let j = z0; j <= z1; j++) {
          tmp[j] = s / (2 * R + 1);
          s += arr[off + Math.min(H - 1, j + R + 1) * W + i] - arr[off + Math.max(0, j - R) * W + i];
        }
        for (let j = z0; j <= z1; j++) arr[off + j * W + i] = tmp[j];
      }
    }
  };
  for (let lv = 1; lv < layers; lv++) {
    const b = lb[lv];
    if (b[2] < 0) continue;
    const m = 2 * R + 2;
    const x0 = Math.max(0, b[0] - m), z0 = Math.max(0, b[1] - m), x1 = Math.min(W - 1, b[2] + m), z1 = Math.min(H - 1, b[3] + m);
    for (const arr of [occ, cr, cg, cb]) blur(arr, lv * size, x0, z0, x1, z1);
  }
  const layer = (arr, lv, x, z) => {
    if (lv < 1 || lv >= layers) return 0;
    const fi = (x - minX) / res, fj = (z - minZ) / res;
    if (fi < 0 || fj < 0 || fi >= W - 1 || fj >= H - 1) return 0;
    const i = fi | 0, j = fj | 0, tx = fi - i, tz = fj - j, o = lv * size + j * W + i;
    return (arr[o] * (1 - tx) + arr[o + 1] * tx) * (1 - tz) + (arr[o + W] * (1 - tx) + arr[o + W + 1] * tx) * tz;
  };
  const sample = (arr, x, y, z) => {
    const f = y / L + 0.5;
    const l0 = Math.floor(f), t = f - l0;
    return layer(arr, l0, x, z) * (1 - t) + layer(arr, l0 + 1, x, z) * t;
  };
  const solidAt = bits ? (x, y, z) => {
    const lv = Math.floor(y / L) + 1;
    if (lv < 1 || lv >= layers) return 0;
    const i = Math.round((x - minX) / res), j = Math.round((z - minZ) / res);
    if (i < 0 || j < 0 || i >= W || j >= H) return 0;
    return bits[lv * size + j * W + i];
  } : null;
  const field = {
    minX,
    minZ,
    maxX,
    maxZ,
    W,
    H,
    layers,
    size,
    res,
    radius,
    L,
    occ,
    cr,
    cg,
    cb,
    bits,
    raw,
    lb,
    grow,
    layer,
    sample,
    sampleOcc: (x, y, z) => sample(occ, x, y, z),
    solidAt,
    ms: +(performance.now() - t0).toFixed(1)
  };
  if (keepRaw) {
    const clampI = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
    field.cellWriteRect = (c, shp = shape) => {
      const h = world.top(c);
      if (!h) return null;
      let x0 = c.minX, x1 = c.maxX;
      for (let lv = 1; lv <= h && lv < layers; lv++) {
        if (!world.isSolid(c, lv)) continue;
        const pts = levelPts(c, lv, shp);
        if (pts) for (const p of pts) {
          if (p.x < x0) x0 = p.x;
          if (p.x > x1) x1 = p.x;
        }
      }
      return {
        i0: clampI(Math.floor((x0 - minX) / res) - 1, 0, W - 1),
        i1: clampI(Math.ceil((x1 - minX) / res) + 1, 0, W - 1),
        j0: clampI(Math.floor((c.minZ - grow - minZ) / res) - 1, 0, H - 1),
        j1: clampI(Math.ceil((c.maxZ + grow - minZ) / res) + 1, 0, H - 1)
      };
    };
    field.clearRect = ({ i0, i1, j0, j1 }) => {
      i0 = clampI(i0, 0, W - 1);
      i1 = clampI(i1, 0, W - 1);
      j0 = clampI(j0, 0, H - 1);
      j1 = clampI(j1, 0, H - 1);
      for (let lv = 1; lv < layers; lv++) {
        const off = lv * size;
        for (let j = j0; j <= j1; j++) {
          const row = off + j * W;
          raw.occ.fill(0, row + i0, row + i1 + 1);
          raw.cr.fill(0, row + i0, row + i1 + 1);
          raw.cg.fill(0, row + i0, row + i1 + 1);
          raw.cb.fill(0, row + i0, row + i1 + 1);
        }
      }
    };
    field.restamp = (c, shp = shape) => stampCell(c, raw, shp);
    field.refreshBits = ({ i0, i1, j0, j1 }) => {
      if (!bits) return;
      i0 = clampI(i0, 0, W - 1);
      i1 = clampI(i1, 0, W - 1);
      j0 = clampI(j0, 0, H - 1);
      j1 = clampI(j1, 0, H - 1);
      for (let lv = 1; lv < layers; lv++) {
        const off = lv * size;
        for (let j = j0; j <= j1; j++) {
          const row = off + j * W;
          for (let i = i0; i <= i1; i++) bits[row + i] = raw.occ[row + i] > 0 ? 1 : 0;
        }
      }
    };
    field.reblur = ({ i0, i1, j0, j1 }) => {
      const P = 2, halo = R * P;
      const x0 = clampI(i0 - 2 * halo, 0, W - 1), x1 = clampI(i1 + 2 * halo, 0, W - 1);
      const z0 = clampI(j0 - 2 * halo, 0, H - 1), z1 = clampI(j1 + 2 * halo, 0, H - 1);
      const w = x1 - x0 + 1, h = z1 - z0 + 1;
      if (w < 2 || h < 2) return null;
      const t1 = performance.now();
      const scratch = new Float32Array(w * h);
      const wx0 = clampI(i0 - halo, x0, x1), wx1 = clampI(i1 + halo, x0, x1);
      const wz0 = clampI(j0 - halo, z0, z1), wz1 = clampI(j1 + halo, z0, z1);
      for (const [dst, src] of [[occ, raw.occ], [cr, raw.cr], [cg, raw.cg], [cb, raw.cb]]) {
        for (let lv = 1; lv < layers; lv++) {
          const off = lv * size;
          for (let j = 0; j < h; j++) scratch.set(src.subarray(off + (z0 + j) * W + x0, off + (z0 + j) * W + x1 + 1), j * w);
          for (let pass = 0; pass < 2; pass++) {
            for (let j = 0; j < h; j++) {
              const row = j * w;
              let s = 0;
              for (let i = -R; i <= R; i++) s += scratch[row + clamp(i, 0, w - 1)];
              for (let i = 0; i < w; i++) {
                tmp[i] = s / (2 * R + 1);
                s += scratch[row + Math.min(w - 1, i + R + 1)] - scratch[row + Math.max(0, i - R)];
              }
              for (let i = 0; i < w; i++) scratch[row + i] = tmp[i];
            }
            for (let i = 0; i < w; i++) {
              let s = 0;
              for (let j = -R; j <= R; j++) s += scratch[clamp(j, 0, h - 1) * w + i];
              for (let j = 0; j < h; j++) {
                tmp[j] = s / (2 * R + 1);
                s += scratch[Math.min(h - 1, j + R + 1) * w + i] - scratch[Math.max(0, j - R) * w + i];
              }
              for (let j = 0; j < h; j++) scratch[j * w + i] = tmp[j];
            }
          }
          for (let j = wz0; j <= wz1; j++) {
            const row = (j - z0) * w + (wx0 - x0);
            dst.set(scratch.subarray(row, row + (wx1 - wx0 + 1)), off + j * W + wx0);
          }
        }
      }
      return { ms: +(performance.now() - t1).toFixed(2), texels: (wx1 - wx0 + 1) * (wz1 - wz0 + 1) * (layers - 1) * 4, write: { i0: wx0, i1: wx1, j0: wz0, j1: wz1 }, window: { i0: x0, i1: x1, j0: z0, j1: z1 } };
    };
  }
  return field;
}
function bakeLighting(w, world, { L, colorOf, shape = null, region = null, res: resIn, radius: radiusIn, offset = 0.17, strength = 0.62, bounce: bounceIn, bounces = 1, airGain: airGainIn, diffuseGain = 0.9, stride = 3, aoMode = "vertex", sunShadow = null, keepField = false, channels = false, field: fieldIn = null }) {
  if (!Number.isInteger(bounces) || bounces < 1 || bounces > 8) throw new RangeError("bounces must be integer 1..8");
  const bounce = bounceIn ?? (bounces > 1 ? 0.62 : 0.42);
  const airGain = airGainIn ?? (bounces > 1 ? 0.55 : 0);
  if (!AO_MODES.includes(aoMode)) throw new RangeError("invalid aoMode");
  const sun = sunShadow ? normalizeSunShadow(sunShadow, L) : null;
  const sunReach = sun ? sun.steps * sun.stepLen + sun.normalBias : 0;
  const t0 = performance.now();
  const field = fieldIn ?? buildOcclusionField(world, {
    L,
    colorOf,
    shape,
    region,
    res: resIn,
    radius: radiusIn,
    pad: Math.max(region ? 0.2 : 0.8, sunReach),
    filterPad: Math.max(0.8, sunReach + 0.2),
    keepBits: !!(sun || keepField)
  });
  if (!field) return { ms: 0, sunShadowed: 0 };
  const { minX, minZ, W, H, layers, size, res, occ, cr, cg, cb } = field;
  const bits = field.bits;
  if (sun && !bits) throw new RangeError("sunShadow needs a field with bits (buildOcclusionField keepBits)");
  let airSample = null, diffuseMs = 0;
  if (bounces > 1) ({ sampleAir: airSample, ms: diffuseMs } = diffuseAir(
    { W, H, layers, size, occ, cr, cg, cb, res, minX, minZ, L },
    { passes: bounces, gain: diffuseGain, stride }
  ));
  const sample = field.sample;
  const solidAt = field.solidAt ?? (() => 0);
  const sunShadeAt = sun ? (x, y, z, nx, ny, nz) => {
    const ox = x + nx * sun.normalBias, oy = y + ny * sun.normalBias, oz = z + nz * sun.normalBias;
    for (let k = 1; k <= sun.steps; k++) {
      const d = sun.stepLen * k;
      if (solidAt(ox + sun.dir[0] * d, oy + sun.dir[1] * d, oz + sun.dir[2] * d)) {
        const f = k / sun.steps;
        return 1 - 0.55 * f * f;
      }
    }
    return 0;
  } : null;
  const AX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const dirH = Math.max(res * 2, 0.18);
  const pos = w.pos, col = w.col;
  const nVert = pos.length / 3;
  const sunShade = sun ? new Float32Array(nVert) : null;
  const dirAo = aoMode === "directional" ? new Float32Array(nVert * 6) : null;
  const chAO = channels ? new Float32Array(nVert).fill(1) : null;
  const chBounce = channels ? new Float32Array(nVert * 3) : null;
  const chAir = channels ? new Float32Array(nVert * 3) : null;
  const chSun = channels ? new Float32Array(nVert).fill(1) : null;
  let sunShadowed = 0;
  for (let t = 0; t < pos.length; t += 9) {
    const ax = pos[t], ay = pos[t + 1], az = pos[t + 2];
    const ux = pos[t + 3] - ax, uy = pos[t + 4] - ay, uz = pos[t + 5] - az;
    const vx = pos[t + 6] - ax, vy = pos[t + 7] - ay, vz = pos[t + 8] - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl;
    ny /= nl;
    nz /= nl;
    for (let v = 0; v < 3; v++) {
      const o = t + v * 3;
      if (sun) {
        const s = sunShadeAt(pos[o], pos[o + 1], pos[o + 2], nx, ny, nz);
        sunShade[o / 3] = s;
        if (s > 0.05) sunShadowed++;
        const k2 = 1 - sun.strength * s;
        if (channels) chSun[o / 3] = k2;
        col[o] *= k2;
        col[o + 1] *= k2;
        col[o + 2] *= k2;
      }
      if (aoMode === "flat") continue;
      if (aoMode === "up") {
        const k2 = 0.775 + 0.225 * ny;
        if (channels) chAO[o / 3] = k2;
        col[o] *= k2;
        col[o + 1] *= k2;
        col[o + 2] *= k2;
        continue;
      }
      const sx = pos[o] + nx * offset, sy = pos[o + 1] + ny * offset + 0.02, sz = pos[o + 2] + nz * offset;
      const oc = sample(occ, sx, sy, sz);
      if (aoMode === "directional") {
        let dsum = 0;
        for (let a = 0; a < 6; a++) {
          const d = sample(occ, sx + AX[a][0] * dirH, sy + AX[a][1] * dirH, sz + AX[a][2] * dirH);
          dirAo[o / 3 * 6 + a] = d;
          dsum += d;
        }
        let fr = 0, fg = 0, fb = 0, wsum = 0;
        for (let a = 0; a < 6; a++) {
          const w2 = nx * AX[a][0] + ny * AX[a][1] + nz * AX[a][2];
          if (w2 <= 0) continue;
          wsum += w2;
          fr += FACE_TINT[a][0] * w2;
          fg += FACE_TINT[a][1] * w2;
          fb += FACE_TINT[a][2] * w2;
        }
        let tr = 1, tg = 1, tb = 1;
        if (wsum > 0) {
          tr = fr / wsum;
          tg = fg / wsum;
          tb = fb / wsum;
        }
        let occl = 0;
        if (dsum >= 2e-3 || oc >= 2e-3) {
          let orr = 0, org = 0, orb = 0;
          for (let a = 0; a < 6; a++) {
            const d = dirAo[o / 3 * 6 + a] / dsum || 0;
            orr += DIR_TINT[a][0] * d;
            org += DIR_TINT[a][1] * d;
            orb += DIR_TINT[a][2] * d;
          }
          occl = Math.min(1, (oc + dsum / 6) * 0.5 * 1.15);
          const mo = OCCL_TINT_W * Math.min(1, occl * 1.4);
          tr += (orr - 1) * mo;
          tg += (org - 1) * mo;
          tb += (orb - 1) * mo;
        }
        const ao2 = 1 - strength * occl;
        const mr = ao2 * tr, mg = ao2 * tg, mb = ao2 * tb;
        if (channels) {
          const v3 = o;
          chAO[o / 3] = ao2;
          chBounce[v3] = mr - ao2;
          chBounce[v3 + 1] = mg - ao2;
          chBounce[v3 + 2] = mb - ao2;
        }
        col[o] *= mr;
        col[o + 1] *= mg;
        col[o + 2] *= mb;
        continue;
      }
      if (oc < 2e-3) continue;
      const ao = 1 - strength * Math.min(1, oc * 1.15);
      const k = bounce * oc;
      const br = sample(cr, sx, sy, sz) / oc * k, bg = sample(cg, sx, sy, sz) / oc * k, bb = sample(cb, sx, sy, sz) / oc * k;
      if (channels) {
        chAO[o / 3] = ao;
        chBounce[o] = br;
        chBounce[o + 1] = bg;
        chBounce[o + 2] = bb;
      }
      col[o] = col[o] * ao + col[o] * br;
      col[o + 1] = col[o + 1] * ao + col[o + 1] * bg;
      col[o + 2] = col[o + 2] * ao + col[o + 2] * bb;
      if (airGain > 0 && airSample) {
        const k2 = airGain * oc, [ar, ag, ab] = airSample(sx, sy, sz);
        if (channels) {
          chAir[o] = ar * k2;
          chAir[o + 1] = ag * k2;
          chAir[o + 2] = ab * k2;
        }
        col[o] += ar * k2;
        col[o + 1] += ag * k2;
        col[o + 2] += ab * k2;
      }
    }
  }
  const out = { ms: +(performance.now() - t0).toFixed(1), sunShadowed };
  if (channels) out.channels = { ao: chAO, bounce: chBounce, air: chAir, sun: chSun };
  if (bounces > 1) {
    out.diffuseMs = diffuseMs;
    out.airGain = airGain;
  }
  if (keepField) out.field = { minX, minZ, W, H, res, layers, L, bits, occ, cr, cg, cb, sampleOcc: (x, y, z) => sample(occ, x, y, z), sampleAir: airSample, solidAt, sunShade, dirAo };
  return out;
}
var AO_MODES = ["flat", "up", "vertex", "directional"];
var DIR_TINT = [[1.06, 0.97, 1], [0.96, 1.05, 0.98], [0.97, 0.99, 1.05], [1.02, 1, 0.97], [1.04, 1.01, 0.95], [0.97, 1, 1.04]];
var FACE_TINT = [[0.83, 1.05, 1.36], [1.36, 1, 0.83], [0.9, 1.04, 1.26], [1.12, 1, 0.94], [1.26, 1, 0.9], [0.9, 1.01, 1.21]];
var OCCL_TINT_W = 0.35;
function diffuseAir(field, { passes = 3, gain = 0.9, stride = 3 } = {}) {
  if (!field || !field.occ || !field.occ.length || passes < 1) return { sampleAir: null, ms: 0, airGrid: "0\xD70\xD70" };
  if (!Number.isInteger(passes) || passes > 8 || !Number.isInteger(stride) || stride < 1) throw new RangeError("diffuseAir options");
  if (!Number.isFinite(gain) || gain <= 0) throw new RangeError("diffuseAir gain");
  const t0 = performance.now();
  const { W, H, layers, size, occ, cr, cg, cb, res, minX, minZ, L: levelHeight } = field;
  const S = Math.max(1, stride | 0);
  const cW = Math.ceil(W / S), cH = Math.ceil(H / S), cSize = cW * cH;
  const cOcc = new Float32Array(cSize * layers);
  const cr0 = new Float32Array(cSize * layers), cg0 = new Float32Array(cSize * layers), cb0 = new Float32Array(cSize * layers);
  for (let lv = 1; lv < layers; lv++) {
    for (let cj = 0; cj < cH; cj++) {
      for (let ci = 0; ci < cW; ci++) {
        let w = 0, r = 0, g = 0, b = 0, m = 0;
        for (let j = cj * S; j < Math.min(H, cj * S + S); j++) {
          for (let i = ci * S; i < Math.min(W, ci * S + S); i++) {
            const k = lv * size + j * W + i, o = occ[k];
            if (o > m) m = o;
            if (o <= 0.02) continue;
            w += o;
            r += cr[k];
            g += cg[k];
            b += cb[k];
          }
        }
        const kc = lv * cSize + cj * cW + ci;
        cOcc[kc] = m;
        if (w > 1e-4) {
          cr0[kc] = r / w;
          cg0[kc] = g / w;
          cb0[kc] = b / w;
        }
      }
    }
  }
  const solid = new Uint8Array(cSize * layers);
  for (let k = 0; k < cSize * layers; k++) if (cOcc[k] > 0.5) solid[k] = 1;
  const nr = new Float32Array(cr0), ng = new Float32Array(cg0), nb = new Float32Array(cb0);
  const clampI = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
  const nb6 = new Int32Array(6);
  for (let p = 0; p < passes; p++) {
    for (let lv = 1; lv < layers; lv++) {
      const off = lv * cSize;
      for (let j = 0; j < cH; j++) {
        for (let i = 0; i < cW; i++) {
          const k = off + j * cW + i;
          if (solid[k]) continue;
          nb6[0] = off + j * cW + clampI(i - 1, 0, cW - 1);
          nb6[1] = off + j * cW + clampI(i + 1, 0, cW - 1);
          nb6[2] = off + clampI(j - 1, 0, cH - 1) * cW + i;
          nb6[3] = off + clampI(j + 1, 0, cH - 1) * cW + i;
          nb6[4] = (lv - 1) * cSize + j * cW + i;
          nb6[5] = (lv + 1 < layers ? lv + 1 : lv) * cSize + j * cW + i;
          let ws = 0, r = 0, g = 0, b = 0;
          for (let q = 0; q < 6; q++) {
            const m2 = nb6[q], w = cOcc[m2];
            if (w <= 0.02) continue;
            ws += w;
            r += nr[m2] * w;
            g += ng[m2] * w;
            b += nb[m2] * w;
          }
          if (ws > 1e-4) {
            nr[k] = (nr[k] + gain * (r / ws)) / (1 + gain);
            ng[k] = (ng[k] + gain * (g / ws)) / (1 + gain);
            nb[k] = (nb[k] + gain * (b / ws)) / (1 + gain);
          }
        }
      }
    }
  }
  const cRes = res * S;
  const sampleAir = (x, y, z) => {
    const fi = (x - minX) / cRes, fj = (z - minZ) / cRes;
    const f = y / levelHeight + 0.5, l0 = Math.floor(f), t = f - l0;
    const li = (arr, lv) => {
      if (lv < 1 || lv >= layers) return 0;
      if (fi < 0 || fj < 0 || fi >= cW - 1 || fj >= cH - 1) return 0;
      const i = fi | 0, j = fj | 0, tx = fi - i, tz = fj - j, o = lv * cSize + j * cW + i;
      return (arr[o] * (1 - tx) + arr[o + 1] * tx) * (1 - tz) + (arr[o + cW] * (1 - tx) + arr[o + cW + 1] * tx) * tz;
    };
    const mix22 = (arr) => li(arr, l0) * (1 - t) + li(arr, l0 + 1) * t;
    return [mix22(nr), mix22(ng), mix22(nb)];
  };
  return { sampleAir, ms: +(performance.now() - t0).toFixed(1), airGrid: `${cW}\xD7${layers}\xD7${cH} @${cRes.toFixed(2)}` };
}
function normalizeSunShadow({ dir, steps = 10, strength = 0.24, normalBias = 0.05, stepLen = null } = {}, L = 0.5) {
  if (!Array.isArray(dir) || dir.length !== 3 || !dir.every(Number.isFinite)) throw new RangeError("sunShadow.dir");
  const l = Math.hypot(...dir);
  if (!(l > 0) || dir[1] <= 0) throw new RangeError("sunShadow.dir must point upward");
  const len = stepLen ?? Math.max(0.05, L * 0.5);
  if (!Number.isInteger(steps) || steps < 1 || steps > 64 || !Number.isFinite(strength) || strength < 0 || strength > 1 || !Number.isFinite(normalBias) || normalBias < 0 || !Number.isFinite(len) || len <= 0) throw new RangeError("sunShadow options");
  return { dir: dir.map((v) => v / l), steps, strength, normalBias, stepLen: len };
}

// ../townscaper-web/REACodeRefactoring/src/light/cave-light.js
var clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
var smoothstep = (t) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};
function insideTunnel(plan, x, z, y = null, margin = 0) {
  if (!plan) return false;
  for (const t of plan.tunnels) {
    if (y != null) {
      const lo = t.floor * plan.L + 0.02, hi = (t.floor + 2) * plan.L - 0.02;
      if (!(y > lo && y < hi)) continue;
    }
    for (const r of t.rects) {
      if (x >= r.minX - margin && x <= r.maxX + margin && z >= r.minZ - margin && z <= r.maxZ + margin) return true;
    }
  }
  return false;
}
var FACE_PROBE = 0.12;
function facesCave(plan, x, y, z, nx, ny, nz) {
  const l = Math.hypot(nx, ny, nz);
  if (l < 1e-6) return true;
  return insideTunnel(plan, x + nx / l * FACE_PROBE, z + nz / l * FACE_PROBE, y + ny / l * FACE_PROBE, 0.02);
}
function caveShadeAt(plan, x, y, z, n = null) {
  if (!plan) return 1;
  if (n && !facesCave(plan, x, y, z, n[0], n[1], n[2])) return 1;
  let best = 1;
  const { L } = plan;
  for (const t of plan.tunnels) {
    const lo = t.floor * L - 0.02, hi = (t.floor + 2) * L + 0.02;
    if (!(y > lo && y < hi)) continue;
    let bd = Infinity, s = 0;
    for (let i = 1; i < t.poly.length; i++) {
      const ax = t.poly[i - 1].x, az = t.poly[i - 1].z;
      const bx = t.poly[i].x, bz = t.poly[i].z;
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
      const u = clamp01(((x - ax) * dx + (z - az) * dz) / l2);
      const px = ax + dx * u, pz = az + dz * u;
      const d = Math.hypot(x - px, z - pz);
      if (d < bd) {
        bd = d;
        s = t.cum[i - 1] + u * Math.hypot(dx, dz);
      }
    }
    if (t.poly.length === 1) bd = Math.hypot(x - t.poly[0].x, z - t.poly[0].z);
    if (!(bd <= t.halfWidth)) continue;
    const sEff = t.mouthCount >= 2 ? Math.min(s, t.len - s) : s;
    const f = 1 - t.strength * smoothstep(sEff / t.ramp);
    if (f < best) best = f;
  }
  return best;
}
function applyCaveLight(w, plan, normals = w?.normal, stats = null) {
  if (!plan || !w?.pos || !w?.col) return 0;
  let n = 0;
  for (let i = 0; i < w.pos.length; i += 3) {
    const f0 = caveShadeAt(plan, w.pos[i], w.pos[i + 1], w.pos[i + 2]);
    if (f0 >= 0.999) continue;
    const nv = normals ? [normals[i], normals[i + 1], normals[i + 2]] : null;
    const f = nv ? caveShadeAt(plan, w.pos[i], w.pos[i + 1], w.pos[i + 2], nv) : f0;
    if (f >= 0.999) {
      if (stats) stats.rejected++;
      continue;
    }
    w.col[i] *= f;
    w.col[i + 1] *= f;
    w.col[i + 2] *= f;
    n++;
  }
  if (stats) stats.shaded = (stats.shaded || 0) + n;
  return n;
}

// ../townscaper-web/REACodeRefactoring/src/core/space-visibility.js
function fibonacciDirections(count = 32) {
  if (!Number.isInteger(count) || count < 1 || count > 512) throw new RangeError("direction count 1..512");
  const angle = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: count }, (_, i) => {
    const y = 1 - (i + 0.5) * 2 / count, r = Math.sqrt(1 - y * y);
    return { x: Math.cos(i * angle) * r, y, z: Math.sin(i * angle) * r };
  });
}
function sampleWorldVisibility(world, index, origin, { count = 32, maxDist = 5, step: step2 = 0.08, levelHeight = 0.5 } = {}) {
  if (![origin?.x, origin?.y, origin?.z, maxDist, step2, levelHeight].every(Number.isFinite) || maxDist <= 0 || step2 <= 0 || levelHeight <= 0 || Math.ceil(maxDist / step2) > 1e4) throw new RangeError("visibility settings");
  const dirs = fibonacciDirections(count), at = (p) => {
    const c = index.cellAt(p.x, p.z);
    return !!(c && p.y >= 0 && world.isSolid(c, Math.floor(p.y / levelHeight) + 1));
  };
  if (at(origin)) return { value: 0, rays: [], insideSolid: true, samples: 1 };
  const rays = [];
  let sum = 0, samples = 1;
  const steps = Math.ceil(maxDist / step2);
  for (const dir of dirs) {
    let distance = maxDist, hit = false, end;
    for (let i = 1; i <= steps; i++) {
      const t = Math.min(i * step2, maxDist);
      end = { x: origin.x + dir.x * t, y: origin.y + dir.y * t, z: origin.z + dir.z * t };
      samples++;
      if (at(end)) {
        distance = t;
        hit = true;
        break;
      }
    }
    sum += distance / maxDist;
    rays.push({ ...end, distance, hit });
  }
  return { value: sum / count, rays, insideSolid: false, samples };
}
function insideXZ(c, x, z) {
  let s = 0;
  for (let i = 0; i < c.n; i++) {
    const a = c.pts[i], b = c.pts[(i + 1) % c.n], k = (b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x);
    if (Math.abs(k) < 1e-12) continue;
    if (s && Math.sign(k) !== s) return false;
    s = Math.sign(k);
  }
  return true;
}
function castWorldRay(world, index, origin, dir, { maxDist = 5, levelHeight = 0.5, maxCells = 4096 } = {}) {
  const L = levelHeight;
  let c = index.cellAt(origin.x, origin.z);
  if (!c) return maxDist;
  const solidAt = (cell, y) => y >= 0 && world.isSolid(cell, Math.floor(y / L) + 1);
  const hx = dir.x, hz = dir.z, hl = Math.hypot(hx, hz);
  const firstHit = (cell, t0, t1) => {
    let t = t0;
    for (let k = 0; k < 64 && t < t1 - 1e-12; k++) {
      const y = origin.y + dir.y * t;
      if (solidAt(cell, y + (dir.y > 0 ? 1e-9 : -1e-9))) return t;
      if (Math.abs(dir.y) < 1e-12) return null;
      const lv = Math.floor(y / L + (dir.y > 0 ? 1e-9 : -1e-9)), nextY = (dir.y > 0 ? lv + 1 : lv) * L, tn = (nextY - origin.y) / dir.y;
      if (!(tn > t)) return null;
      t = tn;
    }
    return null;
  };
  if (hl < 1e-12) {
    const h = firstHit(c, 0, maxDist);
    return h ?? maxDist;
  }
  let tIn = 0;
  for (let n = 0; n < maxCells && tIn < maxDist; n++) {
    let tOut = Infinity, edge = -1;
    for (let i = 0; i < c.n; i++) {
      const a = c.pts[i], b = c.pts[(i + 1) % c.n], ex2 = b.x - a.x, ez2 = b.z - a.z, den = hx * ez2 - hz * ex2;
      if (Math.abs(den) < 1e-14) continue;
      const t = ((a.x - origin.x) * ez2 - (a.z - origin.z) * ex2) / den, u = ((a.x - origin.x) * hz - (a.z - origin.z) * hx) / den;
      if (t > tIn + 1e-10 && u >= -1e-9 && u <= 1 + 1e-9 && t < tOut) {
        tOut = t;
        edge = i;
      }
    }
    const t1 = Math.min(tOut, maxDist), hit = firstHit(c, tIn, t1);
    if (hit != null) return hit;
    if (tOut >= maxDist) return maxDist;
    if (edge < 0) {
      tOut = tIn + 1e-6;
    }
    const ex = origin.x + dir.x * (tOut + 1e-7), ez = origin.z + dir.z * (tOut + 1e-7);
    let next = edge >= 0 ? world.cells?.[c.edgeNeighbors[edge]] ?? null : null;
    if (!next || !insideXZ(next, ex, ez)) next = index.cellAt(ex, ez);
    if (!next) return maxDist;
    c = next;
    tIn = tOut;
  }
  return maxDist;
}
function sampleWorldVisibilityExact(world, index, origin, { count = 32, maxDist = 5, levelHeight = 0.5 } = {}) {
  if (![origin?.x, origin?.y, origin?.z, maxDist, levelHeight].every(Number.isFinite) || maxDist <= 0 || levelHeight <= 0) throw new RangeError("visibility settings");
  const c = index.cellAt(origin.x, origin.z);
  if (c && origin.y >= 0 && world.isSolid(c, Math.floor(origin.y / levelHeight) + 1)) return { value: 0, rays: [], insideSolid: true };
  const rays = [];
  let sum = 0;
  for (const d of fibonacciDirections(count)) {
    const t = castWorldRay(world, index, origin, d, { maxDist, levelHeight });
    sum += t / maxDist;
    rays.push({ x: origin.x + d.x * t, y: origin.y + d.y * t, z: origin.z + d.z * t, distance: t, hit: t < maxDist });
  }
  return { value: sum / count, rays, insideSolid: false };
}
function bakeWorldVisibility(world, index, { count = 32, maxDist = 4, levelHeight = 0.5, exact = true, lift = 0.12 } = {}) {
  const L = levelHeight, samples = [];
  for (const c of world.cells) {
    const top = world.top(c);
    for (let lv = 1; lv <= top; lv++) {
      if (!world.isSolid(c, lv) || world.isSolid(c, lv + 1)) continue;
      const p = { x: c.cx, y: lv * L + lift, z: c.cz }, indoor = lv < top;
      const r = exact ? sampleWorldVisibilityExact(world, index, p, { count, maxDist, levelHeight: L }) : sampleWorldVisibility(world, index, p, { count, maxDist, levelHeight: L });
      samples.push({ cell: c.id, level: lv, ...p, indoor, value: r.value });
    }
  }
  const mean = (a) => a.length ? a.reduce((s, x) => s + x.value, 0) / a.length : NaN, ins = samples.filter((s) => s.indoor), out = samples.filter((s) => !s.indoor);
  return { samples, stats: { samples: samples.length, indoor: ins.length, outdoor: out.length, indoorMean: mean(ins), outdoorMean: mean(out), contrast: mean(out) / Math.max(1e-6, mean(ins)) } };
}
function tintByVisibility(pos, col, world, index, baked, { L = 0.5, strength = 0.4, minNy = 0.7 } = {}) {
  if (!(strength >= 0 && strength <= 1)) throw new RangeError("strength must be in [0,1]");
  const val = /* @__PURE__ */ new Map();
  for (const s of baked.samples) val.set(s.cell * 256 + s.level, s.value);
  const acc = /* @__PURE__ */ new Map(), hits = [], key = (i) => Math.round(pos[i] * 1e4) + "," + Math.round(pos[i + 1] * 1e4) + "," + Math.round(pos[i + 2] * 1e4);
  let up = 0, matched = 0;
  for (let t = 0; t < pos.length; t += 9) {
    const ux = pos[t + 3] - pos[t], uy = pos[t + 4] - pos[t + 1], uz = pos[t + 5] - pos[t + 2], vx = pos[t + 6] - pos[t], vy = pos[t + 7] - pos[t + 1], vz = pos[t + 8] - pos[t + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, len = Math.hypot(nx, ny, nz);
    if (!(len > 0) || Math.abs(ny) / len < minNy) continue;
    up++;
    const cx = (pos[t] + pos[t + 3] + pos[t + 6]) / 3, cy = (pos[t + 1] + pos[t + 4] + pos[t + 7]) / 3, cz = (pos[t + 2] + pos[t + 5] + pos[t + 8]) / 3;
    const c = index.cellAt(cx, cz);
    if (!c) continue;
    const v = val.get(c.id * 256 + Math.round(cy / L));
    if (v === void 0) continue;
    matched++;
    for (let k = 0; k < 9; k += 3) {
      const kk = key(t + k);
      const a = acc.get(kk);
      if (a) {
        a.s += v;
        a.n++;
      } else acc.set(kk, { s: v, n: 1 });
      hits.push(t + k);
    }
  }
  const done = /* @__PURE__ */ new Set();
  let fSum = 0, fMin = 1;
  for (const i of hits) {
    if (done.has(i)) continue;
    done.add(i);
    const a = acc.get(key(i)), f = 1 - strength * (1 - Math.max(0, Math.min(1, a.s / a.n)));
    col[i] *= f;
    col[i + 1] *= f;
    col[i + 2] *= f;
    fSum += f;
    fMin = Math.min(fMin, f);
  }
  return { upTris: up, matchedTris: matched, tintedVerts: done.size, meanFactor: done.size ? fSum / done.size : 1, minFactor: fMin };
}

// ../townscaper-web/REACodeRefactoring/src/world/worldmesh.js
var CHUNK = 2.5;
var AO_REACH = 0.7;
var ChunkRouter = class {
  constructor(chunkOf) {
    this.chunkOf = chunkOf;
    this.writers = /* @__PURE__ */ new Map();
    this.cur = this.writer(0);
    this.colorCache = /* @__PURE__ */ new Map();
    this._soft = false;
  }
  writer(k) {
    let w = this.writers.get(k);
    if (!w) {
      w = new MeshWriter();
      w.colorCache = this.colorCache ?? w.colorCache;
      w.soft = this._soft;
      this.writers.set(k, w);
    }
    return w;
  }
  at(cell) {
    this.cur = this.writer(this.chunkOf(cell));
    this.cur.soft = this._soft;
    this.cur.edgeTri = this._edgeTri;
  }
  set fieldFrame(v) {
    this.cur.fieldFrame = v;
  }
  // 第 53 轮：terrainmesh 的顶面扇形靠 edgeTri 写 aEdge（0 崖边 → 格心 <1，崖越高越小）。
  // 这里原先只代理了 fieldFrame / soft，`w.edgeTri = [...]` 落在路由对象上、到不了真正的 MeshWriter，
  // 于是活的世界网格里顶面 aEdge 恒为 1 → 纯纹理灌木带在任何页面上都画不出来（本轮浏览器探针实测 8628/8628 顶点 = 1.000）。
  set edgeTri(v) {
    this._edgeTri = v;
    this.cur.edgeTri = v;
  }
  get edgeTri() {
    return this._edgeTri;
  }
  // 第 99 轮：`w.bandTri = k` 与 edgeTri 完全同一个坑 —— 路由对象上直接赋值到不了真正的 MeshWriter，
  //   活网格里 aBand 会恒为 1（本轮浏览器探针首次实测 16616/16616 = 1.000 才抓到）。必须显式代理。
  set bandTri(v) {
    this.cur.bandTri = v;
  }
  get bandTri() {
    return this.cur.bandTri;
  }
  set soft(v) {
    this._soft = v;
    this.cur.soft = v;
  }
  get soft() {
    return this._soft;
  }
  c(hex) {
    return this.cur.c(hex);
  }
  tri(...a) {
    this.cur.tri(...a);
  }
  quad(...a) {
    this.cur.quad(...a);
  }
  poly(...a) {
    this.cur.poly(...a);
  }
  triC(...a) {
    this.cur.triC(...a);
  }
  beam(...a) {
    this.cur.beam(...a);
  }
  box(...a) {
    this.cur.box(...a);
  }
  blob(...a) {
    this.cur.blob(...a);
  }
  get triangles() {
    let n = 0;
    for (const w of this.writers.values()) n += w.triangles;
    return n;
  }
};
function hashWriter(w) {
  let h = 2166136261 >>> 0;
  const mix4 = (x) => {
    h = Math.imul(h ^ (x | 0), 16777619) >>> 0;
  };
  for (let i = 0; i < w.pos.length; i++) mix4(Math.round(w.pos[i] * 1e4));
  for (let i = 0; i < w.col.length; i++) mix4(Math.round(w.col[i] * 4096));
  for (let i = 0; i < w.glow.length; i++) mix4(w.glow[i] * 7);
  for (let i = 0; i < w.edge.length; i += 3) mix4(Math.round(w.edge[i] * 64) * 13);
  if (w.band) for (let i = 0; i < w.band.length; i += 3) mix4(Math.round(w.band[i] * 64) * 17);
  for (const v of w.field) mix4(Math.round(v * 1e4));
  return h ^ w.pos.length;
}
function boundsOf(pos) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i], z = pos[i + 2];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return { minX, maxX, minZ, maxZ };
}
var WorldMesh = class {
  constructor(world, { levelHeight = 0.5 } = {}) {
    this.world = world;
    this.L = levelHeight;
    this.builtVersion = -1;
    this.paletteRef = null;
    this.geometry = new MeshWriter().toGeometry();
    this.posts = [];
    this.bake = true;
    this.debugModules = false;
    this.debugParts = true;
    this.smooth = true;
    this.shape = null;
    this.shapeOptions = {};
    this.stats = {};
    this.cache = /* @__PURE__ */ new Map();
    this.prev = null;
    this.editFxLimit = 40;
    this.bakeRes = null;
    this.landKey = "";
    this.shoreDirty = true;
    this.full = true;
  }
  /** 强制下次整体重建（开关烘焙 / 平滑、换场景时）。
   *  bounces>1 = 裁判 townmesh.js 多跳档（diffuseAir 扩散 + airGain 补光），opt-in，
   *  不传时保持单跳老行为；bounce/airGain 不传则取裁判多跳档默认 .62/.55。 */
  setBakeLighting({ enabled = true, strength = 0.62, bounce, bounces = 1, airGain, diffuseGain, stride, aoMode = "vertex", sunShadow = null } = {}) {
    if (typeof enabled !== "boolean" || ![strength].every(Number.isFinite) || strength < 0 || strength > 1) throw new RangeError("invalid layered bake settings");
    if (bounce !== void 0 && (typeof bounce !== "number" || bounce < 0 || bounce > 1)) throw new RangeError("invalid layered bake settings");
    if (!Number.isInteger(bounces) || bounces < 1 || bounces > 8) throw new RangeError("invalid bounces");
    if (airGain !== void 0 && (typeof airGain !== "number" || airGain < 0 || airGain > 2)) throw new RangeError("invalid airGain");
    if (!AO_MODES.includes(aoMode)) throw new RangeError("invalid aoMode");
    if (sunShadow) normalizeSunShadow(sunShadow);
    const b = bounce ?? (bounces > 1 ? 0.62 : 0.42), ag = airGain ?? (bounces > 1 ? 0.55 : 0);
    const old = this.bakeLightingOptions ?? { strength: 0.62, bounce: 0.42, bounces: 1, airGain: 0, aoMode: "vertex", sunShadow: null };
    if (this.bake === enabled && old.strength === strength && old.bounce === b && old.bounces === bounces && old.airGain === ag && old.diffuseGain === diffuseGain && old.stride === stride && old.aoMode === aoMode && JSON.stringify(old.sunShadow) === JSON.stringify(sunShadow)) return;
    this.bake = enabled;
    this.bakeLightingOptions = { strength, bounce: b, bounces, airGain: ag, diffuseGain, stride, aoMode, sunShadow };
    this.invalidate();
  }
  invalidate() {
    this.builtVersion = -1;
    this.full = true;
  }
  chunkKey(c) {
    return Math.floor(c.cx / CHUNK) * 1e3 + Math.floor(c.cz / CHUNK);
  }
  rebuild() {
    const world = this.world;
    if (world.version === this.builtVersion && world.palette === this.paletteRef) return false;
    if (world.palette !== this.paletteRef) this.full = true;
    this.builtVersion = world.version;
    this.paletteRef = world.palette;
    const t0 = performance.now();
    const L = this.L;
    const cells = world.cells;
    const n = cells.length;
    const changed = [];
    const prev = this.prev;
    if (prev && !this.full) {
      for (let i = 0; i < n; i++) {
        if (prev.solid[i] !== world.solid[i] || prev.rock[i] !== world.rock[i] || prev.color[i] !== world.color[i] || prev.river[i] !== world.river[i]) changed.push(cells[i]);
      }
      if (changed.length > n * 0.3) this.full = true;
    }
    const topOf = (m) => m === 0 ? 0 : 32 - Math.clz32(m);
    this.edits = prev && changed.length <= (this.editFxLimit ?? 40) ? changed.map((c) => ({ cell: c, before: topOf(prev.solid[c.id]), after: world.top(c) })) : [];
    this.prev = { solid: world.solid.slice(), rock: world.rock.slice(), color: world.color.slice(), river: world.river.slice() };
    const full = this.full;
    this.full = false;
    if (full) {
      this.cache.clear();
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const c of cells) if (world.top(c)) {
        minX = Math.min(minX, c.minX);
        maxX = Math.max(maxX, c.maxX);
        minZ = Math.min(minZ, c.minZ);
        maxZ = Math.max(maxZ, c.maxZ);
      }
      const area = Number.isFinite(minX) ? (maxX - minX + 3.2) * (maxZ - minZ + 3.2) : 1;
      this.bakeRes = Math.max(0.08, Math.min(0.14, Math.sqrt(area / 4e4)));
    }
    const shape = shapeTerrain(world, { ...this.shapeOptions, enabled: this.smooth });
    this.shape = shape;
    const r = new ChunkRouter((c) => this.chunkKey(c));
    const terrain = buildTerrain(r, world, { L, shape });
    const tTerrain = performance.now();
    const build = buildBuildings(r, world, { L, debugModules: this.debugModules, debugParts: this.debugParts });
    this.build = build;
    const tBuild = performance.now();
    const sunOpt = this.bakeLightingOptions?.sunShadow, reach = sunOpt ? Math.max(AO_REACH, (() => {
      const n2 = normalizeSunShadow(sunOpt, L);
      return n2.steps * n2.stepLen + n2.normalBias + 0.2;
    })()) : AO_REACH;
    const changedBoxes = changed.map((c) => ({ minX: c.minX - reach, maxX: c.maxX + reach, minZ: c.minZ - reach, maxZ: c.maxZ + reach }));
    const overlaps = (a, b) => a.minX <= b.maxX && a.maxX >= b.minX && a.minZ <= b.maxZ && a.maxZ >= b.minZ;
    const rock = r.c(TERRAIN.rock), stone = r.c(BUILD.stone), plaster = r.c(BUILD.plaster);
    const colorOf = (c, lv) => {
      if (world.isRock(c, lv)) return rock;
      if (lv === 1) return stone;
      const finish = world.finishAt?.(c, lv);
      const k = finish?.color ?? world.color[c.id];
      return k >= 0 ? r.c((finish?.palette ?? world.palette).colors[k]) : plaster;
    };
    const entries = [...r.writers.entries()].filter(([, w]) => w.pos.length);
    const info = entries.map(([k, w]) => ({ k, w, hash: hashWriter(w), box: boundsOf(w.pos) }));
    let bakeMs = 0, dirtyCount = 0;
    if (world.caveLight) this.caveShadeStats = { rejected: 0, shaded: 0 };
    const fresh = /* @__PURE__ */ new Map();
    for (const it of info) {
      const old = this.cache.get(it.k);
      const near = changedBoxes.some((b) => overlaps(b, it.box));
      if (old && old.hash === it.hash && !near) {
        fresh.set(it.k, old);
        continue;
      }
      dirtyCount++;
      const w = it.w;
      if (this.bake) {
        bakeMs += bakeLighting(w, world, { L, shape, colorOf, region: it.box, res: this.bakeRes, ...this.bakeLightingOptions }).ms;
      }
      const halo = { pos: [], soft: [] };
      const e = 0.02;
      for (const o of info) {
        if (o === it || !overlaps(o.box, { minX: it.box.minX - e, maxX: it.box.maxX + e, minZ: it.box.minZ - e, maxZ: it.box.maxZ + e })) continue;
        const P = o.w.pos;
        for (let t = 0; t < P.length; t += 9) {
          let inside2 = false;
          for (let v = 0; v < 9 && !inside2; v += 3) {
            const x = P[t + v], z = P[t + v + 2];
            inside2 = x >= it.box.minX - e && x <= it.box.maxX + e && z >= it.box.minZ - e && z <= it.box.maxZ + e;
          }
          if (!inside2) continue;
          for (let v = 0; v < 9; v++) halo.pos.push(P[t + v]);
          halo.soft.push(o.w.softTri[t / 9]);
        }
      }
      const { normal, outline } = w.normals(halo);
      if (world.caveLight && it.box) {
        this.caveShadeVerts = (this.caveShadeVerts || 0) + applyCaveLight(w, world.caveLight, normal, this.caveShadeStats);
      }
      fresh.set(it.k, { hash: it.hash, pos: new Float32Array(w.pos), col: new Float32Array(w.col), field: new Float32Array(w.field), edge: new Float32Array(w.edge), band: w.band ? new Float32Array(w.band) : new Float32Array(w.pos.length).fill(1), glow: new Float32Array(w.glow), normal, outline });
    }
    this.cache = fresh;
    const parts = [...fresh.values()];
    const total = parts.reduce((s, p) => s + p.pos.length, 0);
    const cat = (key2, size) => {
      const out = new Float32Array(total / 3 * size);
      let o = 0;
      for (const p of parts) {
        out.set(p[key2], o);
        o += p[key2].length;
      }
      return out;
    };
    this.geometry?.dispose();
    const g = new THREE3.BufferGeometry();
    g.setAttribute("position", new THREE3.BufferAttribute(cat("pos", 3), 3));
    const colArr = cat("col", 3);
    this.rayvisTintStats = null;
    if (world.rayvisTint) {
      const o = world.rayvisTint === true ? {} : world.rayvisTint, count = o.count ?? 32, maxDist = o.maxDist ?? 4;
      this._rvIndex ??= buildCellIndex(world.grid);
      const bk = `${world.version}|${count}|${maxDist}`;
      if (this._rvBakeKey !== bk) {
        this._rvBake = bakeWorldVisibility(world, this._rvIndex, { count, maxDist, levelHeight: L });
        this._rvBakeKey = bk;
      }
      this.rayvisTintStats = { ...tintByVisibility(cat("pos", 3), colArr, world, this._rvIndex, this._rvBake, { L, strength: o.strength ?? 0.4 }), samples: this._rvBake.stats.samples };
    }
    g.setAttribute("color", new THREE3.BufferAttribute(colArr, 3));
    g.setAttribute("aField", new THREE3.BufferAttribute(cat("field", 3), 3));
    g.setAttribute("aGlow", new THREE3.BufferAttribute(cat("glow", 1), 1));
    g.setAttribute("aEdge", new THREE3.BufferAttribute(cat("edge", 1), 1));
    g.setAttribute("aBand", new THREE3.BufferAttribute(cat("band", 1), 1));
    g.setAttribute("normal", new THREE3.BufferAttribute(cat("normal", 3), 3));
    g.setAttribute("aMountainTone", new THREE3.BufferAttribute(bakeNormalLight(g.getAttribute("normal").array), 1));
    g.setAttribute("aOutline", new THREE3.BufferAttribute(cat("outline", 3), 3));
    g.computeBoundingSphere();
    this.geometry = g;
    this.posts = build.posts;
    this.garden = { yards: build.yardCells, paths: build.pathCells, openings: build.yardOpenings, quaySealed: build.quaySealed };
    this.chimneys = build.chimneys;
    this.buildStats = { decoPlacements: build.decoPlacements, decoDrawn: build.decoDrawn, decoDropped: build.decoDropped, archBudgets: build.archBudgets, modules: build.modules, doors: build.doors, decorationGroups: build.decorationGroups, decoSolved: build.decoSolved, decoFailures: build.decoFailures, archCount: build.archCount, archSegments: build.archSegments };
    let land = "";
    for (let i = 0; i < n; i++) land += world.solid[i] & 1 ? "1" : "0";
    let coast = 0;
    for (const c of cells) {
      if (!(world.solid[c.id] & 1)) continue;
      for (const p of c.pts) {
        const [x, z] = shape.at(p, 0);
        coast = coast * 31 + Math.round(x * 1e3) * 7 + Math.round(z * 1e3) | 0;
      }
    }
    const key = land + "|" + build.posts.map((p) => `${p.x.toFixed(3)},${p.z.toFixed(3)}`).join(";") + "|" + coast;
    this.shoreDirty = key !== this.landKey;
    this.landKey = key;
    this.stats = {
      triangles: total / 9,
      chunks: parts.length,
      dirtyChunks: dirtyCount,
      changedCells: full ? "all" : changed.length,
      terrainCells: terrain.cells,
      cornerFootprint: terrain.cornerFootprint,
      // 第 60 批：squarehex 切角顶面（world.cornerFootprint，未设 = null）
      yards: build.yards,
      quaySealed: build.quaySealed,
      // r319：?c07=quayyards 真的生效时 >0
      posts: build.posts.length,
      shapeMs: shape.ms,
      terrainMs: +(tTerrain - t0).toFixed(1),
      buildMs: +(tBuild - tTerrain).toFixed(1),
      bakeMs: +bakeMs.toFixed(1),
      ms: +(performance.now() - t0).toFixed(1)
    };
    return true;
  }
};

// ../townscaper-web/REACodeRefactoring/src/core/grid.js
var SQRT3 = Math.sqrt(3);
function mulberry322(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 1831565813 >>> 0;
    let t = a;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function signedArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    a += p.x * q.z - q.x * p.z;
  }
  return a * 0.5;
}
var cross2 = (ax, az, bx, bz) => ax * bz - az * bx;
function isConvex(pts, eps = 1e-6) {
  let sign = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const c = pts[(i + 2) % pts.length];
    const k = cross2(b.x - a.x, b.z - a.z, c.x - b.x, c.z - b.z);
    if (Math.abs(k) < eps) continue;
    const s = Math.sign(k);
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return true;
}
function buildQuadGrid({ radius = 14, hexSize = 1, seed = 1337, mergeRate = 0.92, relaxPasses = 80 } = {}) {
  const { verts, polys, addVert, ekey } = latticeAndMerge({ radius, hexSize, seed, mergeRate });
  const midId = /* @__PURE__ */ new Map();
  const mid = (a, b) => {
    const k = ekey(a, b);
    let m = midId.get(k);
    if (!m) {
      m = addVert((a.x + b.x) / 2, (a.z + b.z) / 2, a.pinned && b.pinned);
      midId.set(k, m);
    }
    return m;
  };
  const quads = [];
  for (const poly of polys) {
    if (signedArea(poly) < 0) poly.reverse();
    let cx = 0, cz = 0;
    for (const p of poly) {
      cx += p.x;
      cz += p.z;
    }
    const c = addVert(cx / poly.length, cz / poly.length);
    const n = poly.length;
    for (let i = 0; i < n; i++) {
      const prev = poly[(i + n - 1) % n];
      const cur = poly[i];
      const next = poly[(i + 1) % n];
      quads.push([cur, mid(cur, next), c, mid(prev, cur)]);
    }
  }
  for (const qd of quads) if (signedArea(qd) < 0) qd.reverse();
  for (const qd of quads) if (signedArea(qd) < 0) qd.reverse();
  relaxPolygons(quads, verts, relaxPasses);
  return finishGrid(quads, verts, { radius, hexSize, kind: "quad", triangles: polys.filter((p) => p.length === 3).length });
}
function buildMixedGrid({ radius = 22, hexSize = 0.62, seed = 1337, mergeRate = 0.55, relaxPasses = 90, rigid = 0, square = 0, stitch = 1, align = 0, weld = 0.5, edge = 0, weldCluster = 1, probe = 0, snapCap = 0, flipPasses = 8, needleProbe = 0, flipMaxEdge = 0, slitWeld = 0, stripSub = 0, phase = 0 } = {}) {
  let { verts, polys } = latticeAndMerge({ radius, hexSize, seed, mergeRate, rigid });
  for (const p of polys) if (signedArea(p) < 0) p.reverse();
  relaxPolygons(polys, verts, relaxPasses);
  let sq = null;
  if (Number.isFinite(square) && square > 0) {
    if (stitch) {
      const st = stitchPatchSeams(polys, verts, { pull: Math.min(1, square), align, weld, edge, weldCluster, probe, snapCap, flipPasses, needleProbe, flipMaxEdge, slitWeld, stripSub, phase });
      polys = st.polys;
      verts = st.verts;
      sq = { ...st.info, stitched: 1 };
    } else {
      sq = unshearPatches(polys, verts, { pull: Math.min(1, square) });
      sq.stitched = 0;
    }
  }
  const grid = finishGrid(polys, verts, { radius, hexSize, kind: "mixed", triangles: polys.filter((p) => p.length === 3).length });
  if (Number.isFinite(rigid) && rigid > 0) {
    const fams = [...new Set(polys.filter((p) => p.familyDeg != null).map((p) => p.familyDeg))].sort((a, b) => a - b);
    grid.rigid = { block: rigid, families: fams };
  }
  if (sq) grid.square = sq;
  return grid;
}
function patchLatticeBlocks(polys) {
  const quad = polys.filter((p) => p.length === 4 && p.family != null);
  if (quad.length === 0) return { blocks: [], roundErr: 0 };
  const key = (a, b) => a.id < b.id ? a.id * 1e6 + b.id : b.id * 1e6 + a.id;
  const nrm = (dq, dr) => {
    if (dq < 0 || dq === 0 && dr < 0) {
      dq = -dq;
      dr = -dr;
    }
    return dq + "," + dr;
  };
  const cellDirs = quad.map((c) => {
    if (!c.every((v) => Number.isFinite(v.q) && Number.isFinite(v.r))) return null;
    const ds = [];
    for (let k = 0; k < 4; k++) {
      const dq = c[(k + 1) % 4].q - c[k].q, dr = c[(k + 1) % 4].r - c[k].r;
      if (Math.abs(dq) > 1 || Math.abs(dr) > 1) return null;
      const kk = nrm(dq, dr);
      if (!ds.includes(kk)) ds.push(kk);
    }
    return ds.length === 2 ? ds.sort().join("|") : null;
  });
  const edge = /* @__PURE__ */ new Map();
  quad.forEach((p, i) => {
    for (let k = 0; k < 4; k++) {
      const ek = key(p[k], p[(k + 1) % 4]);
      const list = edge.get(ek);
      if (list) list.push(i);
      else edge.set(ek, [i]);
    }
  });
  const parent = quad.map((_, i) => i);
  const find = (x) => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  for (const list of edge.values()) {
    if (list.length !== 2) continue;
    const [i, j] = list;
    if (quad[i].familyDeg !== quad[j].familyDeg) continue;
    if (!cellDirs[i] || cellDirs[i] !== cellDirs[j]) continue;
    const ri = find(i), rj = find(j);
    if (ri !== rj) parent[rj] = ri;
  }
  const groups = /* @__PURE__ */ new Map();
  quad.forEach((p, i) => {
    const r = find(i);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(p);
  });
  const blocks = [];
  let roundErr = 0;
  const ordered = [...groups.values()].sort((a, b) => b.length - a.length);
  for (const cells of ordered) {
    if (cells.length < 4) continue;
    const usable = cells.every((c) => c.every((v) => Number.isFinite(v.q) && Number.isFinite(v.r)));
    if (!usable) continue;
    const dirs = /* @__PURE__ */ new Map();
    const world = /* @__PURE__ */ new Map();
    let area = 0;
    for (const c of cells) {
      area += Math.abs(signedArea(c.map((p) => ({ x: p.x, z: p.z }))));
      for (let k = 0; k < 4; k++) {
        const p = c[k], q = c[(k + 1) % 4];
        let dq = q.q - p.q, dr = q.r - p.r;
        const sgnE = dq < 0 || dq === 0 && dr < 0 ? -1 : 1;
        dq *= sgnE;
        dr *= sgnE;
        if (Math.abs(dq) > 1 || Math.abs(dr) > 1) continue;
        const kk = nrm(dq, dr);
        dirs.set(kk, (dirs.get(kk) || 0) + 1);
        const w = world.get(kk) || { x: 0, z: 0, dq: 0, dr: 0 };
        w.x += (q.x - p.x) * sgnE;
        w.z += (q.z - p.z) * sgnE;
        w.dq = dq;
        w.dr = dr;
        world.set(kk, w);
      }
    }
    const top = [...dirs.entries()].sort((a2, b2) => b2[1] - a2[1] || (a2[0] < b2[0] ? -1 : 1));
    if (top.length < 2) continue;
    const d1 = world.get(top[0][0]), d2 = world.get(top[1][0]);
    if (!d1 || !d2) continue;
    const det = d1.dq * d2.dr - d1.dr * d2.dq;
    if (Math.abs(det) !== 1) continue;
    const lu = Math.hypot(d1.x, d1.z), lw = Math.hypot(d2.x, d2.z);
    if (!(lu > 1e-9 && lw > 1e-9)) continue;
    const crossW = d1.x * d2.z - d1.z * d2.x;
    if (!(Math.abs(crossW) / (lu * lw) > 0.2)) continue;
    const L = Math.sqrt(area / cells.length);
    const a = { x: L * d1.x / lu, z: L * d1.z / lu };
    const sgn = crossW >= 0 ? 1 : -1;
    const b = { x: -a.z * sgn, z: a.x * sgn };
    const vs = [];
    const inset2 = /* @__PURE__ */ new Set();
    for (const c of cells) for (const v of c) if (!inset2.has(v)) {
      inset2.add(v);
      vs.push(v);
    }
    const ij = vs.map((v) => [
      (d2.dr * v.q - d2.dq * v.r) / det,
      (-d1.dr * v.q + d1.dq * v.r) / det
    ]);
    let mi = 0, mj = 0, mx0 = 0, mz0 = 0;
    vs.forEach((v, n) => {
      mi += ij[n][0];
      mj += ij[n][1];
      mx0 += v.x;
      mz0 += v.z;
    });
    mi /= vs.length;
    mj /= vs.length;
    mx0 /= vs.length;
    mz0 /= vs.length;
    roundErr = Math.max(roundErr, ...ij.map(([i, j]) => Math.max(Math.abs(i - Math.round(i)), Math.abs(j - Math.round(j)))));
    blocks.push({ cells, vs, ij, mi, mj, mx0, mz0, a, b });
  }
  return { blocks, roundErr };
}
function unshearPatches(polys, verts, { pull = 1 } = {}) {
  const { blocks: lattice, roundErr } = patchLatticeBlocks(polys);
  const blocks = [];
  const claimed = /* @__PURE__ */ new Set();
  for (const bl of lattice) {
    const { cells, vs, ij, mi, mj, a, b } = bl;
    const targets = [];
    for (let n = 0; n < vs.length; n++) {
      const v = vs[n];
      if (claimed.has(v)) continue;
      claimed.add(v);
      const tx = bl.mx0 + (ij[n][0] - mi) * a.x + (ij[n][1] - mj) * b.x;
      const tz = bl.mz0 + (ij[n][0] - mi) * a.z + (ij[n][1] - mj) * b.z;
      targets.push({ v, x: v.x + (tx - v.x), z: v.z + (tz - v.z) });
    }
    if (targets.length === 0) continue;
    blocks.push({ cells, targets, cx: bl.mx0, cz: bl.mz0 });
  }
  if (blocks.length === 0) return { patches: 0, applied: 0, flips: 0, scale: 1, maxMove: 0, roundErr };
  const sign = /* @__PURE__ */ new Map();
  for (const pg of polys) {
    const s = signedArea(pg);
    sign.set(pg, s === 0 ? 0 : Math.sign(s));
  }
  const quadVerts = /* @__PURE__ */ new Set();
  for (const pg of polys) if (pg.length === 4) for (const v of pg) quadVerts.add(v);
  const nbr = /* @__PURE__ */ new Map();
  for (const pg of polys) {
    for (let i = 0; i < pg.length; i++) {
      const a = pg[i], b = pg[(i + 1) % pg.length];
      if (!quadVerts.has(a)) {
        const l = nbr.get(a);
        if (l) l.push(b);
        else nbr.set(a, [b]);
      }
      if (!quadVerts.has(b)) {
        const l = nbr.get(b);
        if (l) l.push(a);
        else nbr.set(b, [a]);
      }
    }
  }
  const smoothSeam = (passes) => {
    const movable = [...nbr.keys()].filter((v) => !v.pinned);
    for (let p = 0; p < passes; p++) {
      const move = [];
      for (const v of movable) {
        const list = nbr.get(v);
        let sx = 0, sz = 0;
        for (const o of list) {
          sx += o.x;
          sz += o.z;
        }
        move.push([v, sx / list.length - v.x, sz / list.length - v.z]);
      }
      for (const [v, dx, dz] of move) {
        v.x += dx * 0.5;
        v.z += dz * 0.5;
      }
    }
  };
  const countFlips = () => {
    let flips2 = 0;
    for (const pg of polys) {
      const s = signedArea(pg) * sign.get(pg);
      if (s < -1e-9) flips2++;
    }
    return flips2;
  };
  const trial = (scale2, smooth3) => {
    const save = [];
    for (const bl of blocks) {
      for (const t of bl.targets) {
        const v = t.v;
        save.push([v, v.x, v.z]);
        v.x = bl.cx + (t.x - bl.cx) * scale2;
        v.z = bl.cz + (t.z - bl.cz) * scale2;
      }
    }
    for (const v of nbr.keys()) save.push([v, v.x, v.z]);
    if (smooth3 > 0) smoothSeam(smooth3);
    const flips2 = countFlips();
    for (const [v, x, z] of save) {
      v.x = x;
      v.z = z;
    }
    return flips2;
  };
  let scale = 1, smooth2 = 0;
  let flips = trial(1, 0);
  for (let i = 0; i < 6 && flips > 0; i++) {
    scale *= 0.98;
    flips = trial(scale, 0);
  }
  const k = Math.min(1, Math.max(0, pull));
  let maxMove = 0;
  for (const bl of blocks) {
    for (const t of bl.targets) {
      const v = t.v;
      const tx = bl.cx + (t.x - bl.cx) * scale;
      const tz = bl.cz + (t.z - bl.cz) * scale;
      const dx = (tx - v.x) * k, dz = (tz - v.z) * k;
      maxMove = Math.max(maxMove, Math.hypot(dx, dz));
      v.x += dx;
      v.z += dz;
    }
  }
  return {
    patches: blocks.length,
    applied: k,
    flips: countFlips(),
    scale: +scale.toFixed(3),
    smooth: smooth2,
    maxMove: +maxMove.toFixed(4),
    roundErr: +roundErr.toFixed(3)
  };
}
function stitchPatchSeams(polys, verts, { pull = 1, align = 0, weld = 0.5, edge = 0, weldCluster = 1, probe = 0, snapCap = 0, flipPasses = 8, needleProbe = 0, flipMaxEdge = 0, slitWeld = 0, stripSub = 0, phase = 0 } = {}) {
  const info = { patches: 0, applied: 0, flips: 0, splitVerts: 0, bandCells: 0, bandEdges: 0, patchedQuads: 0, maxMove: 0, roundErr: 0, slivers: 0, alignDeg: 0, alignScale: 0, cellSize: 0, bandWidth: null, bandAspect: null, bandDrop: 0, weldVerts: 0, weldEdges: 0, weldTol: 0, edge: 0, edgeVerts: 0, edgeRelief: 0, weldGroups: 0, weldCluster: 0, seamCross: 0, snapCap: 0, snapCapped: 0, snapMaxBefore: 0, snapMaxAfter: 0, snapWorst: 0, degenerate: 0, slitWelded: 0, stripFills: 0, phaseBlocks: 0, phaseShift: 0 };
  const { blocks: lattice, roundErr } = patchLatticeBlocks(polys);
  info.roundErr = roundErr;
  const k = Math.min(1, Math.max(0, pull));
  const snapCapCell = Math.max(0, snapCap);
  info.snapCap = +snapCapCell.toFixed(2);
  info.applied = k;
  if (lattice.length === 0 || k <= 0) return { polys, verts, info };
  info.patches = lattice.length;
  let nextId = 0;
  for (const v of verts) if (Number.isFinite(v.id) && v.id >= nextId) nextId = v.id + 1;
  const mapped = /* @__PURE__ */ new Map();
  const sidesAt = /* @__PURE__ */ new Map();
  const phaseRef = /* @__PURE__ */ new Map();
  const globalOcc = /* @__PURE__ */ new Map();
  for (const p of polys) for (const v of p) globalOcc.set(v, (globalOcc.get(v) || 0) + 1);
  const edgeK = Math.max(0, Math.min(1, edge));
  info.edge = +edgeK.toFixed(3);
  let blockNo = 0;
  for (const bl of lattice) {
    const { cells, vs, ij, mi, mj } = bl;
    const un = vs.map((v, n) => [
      ij[n][0] - mi,
      ij[n][1] - mj
    ]);
    const uW = un.map(([i, j]) => [i * bl.a.x + j * bl.b.x, i * bl.a.z + j * bl.b.z]);
    let dot = 0, crs = 0;
    for (let n = 0; n < vs.length; n++) {
      const px = vs[n].x - bl.mx0, pz = vs[n].z - bl.mz0;
      dot += uW[n][0] * px + uW[n][1] * pz;
      crs += uW[n][0] * pz - uW[n][1] * px;
    }
    const useAlign = align > 0;
    const th = useAlign ? Math.atan2(crs, dot) : 0;
    const cs = Math.cos(th), sn = Math.sin(th);
    let num = 0, den = 0;
    for (let n = 0; n < vs.length; n++) {
      const rx = uW[n][0] * cs - uW[n][1] * sn;
      const rz = uW[n][0] * sn + uW[n][1] * cs;
      num += rx * (vs[n].x - bl.mx0) + rz * (vs[n].z - bl.mz0);
      den += rx * rx + rz * rz;
    }
    const sc = useAlign && den > 1e-12 ? Math.min(1.4, Math.max(0.7, num / den)) : 1;
    if (useAlign) info.alignScale = Math.max(info.alignScale, Math.abs(sc - 1));
    const A = { x: (bl.a.x * cs - bl.a.z * sn) * sc, z: (bl.a.x * sn + bl.a.z * cs) * sc };
    const B = { x: (bl.b.x * cs - bl.b.z * sn) * sc, z: (bl.b.x * sn + bl.b.z * cs) * sc };
    if (useAlign) info.alignDeg = Math.max(info.alignDeg, Math.abs(th) * 180 / Math.PI);
    const copy = /* @__PURE__ */ new Map();
    const occIn = /* @__PURE__ */ new Map();
    for (const c of cells) for (const v of c) occIn.set(v, (occIn.get(v) || 0) + 1);
    let phaseI = 0, phaseJ = 0;
    const phaseRad = Math.max(0, Math.round(phase));
    if (phaseRad > 0 && phaseRef.size > 0) {
      const bnd = [];
      for (let n = 0; n < vs.length; n++) {
        const v = vs[n];
        const inside2 = occIn.get(v) || 0;
        if (!(inside2 < 4 || (globalOcc.get(v) || 0) > inside2)) continue;
        const r = phaseRef.get(v);
        if (r) bnd.push([n, r]);
      }
      if (bnd.length > 0) {
        let best = Infinity;
        for (let di = -phaseRad; di <= phaseRad; di++) {
          for (let dj = -phaseRad; dj <= phaseRad; dj++) {
            let c = 0;
            for (const [n, r] of bnd) {
              const tx = bl.mx0 + (un[n][0] + di) * A.x + (un[n][1] + dj) * B.x;
              const tz = bl.mz0 + (un[n][0] + di) * A.z + (un[n][1] + dj) * B.z;
              c += (tx - r.x) ** 2 + (tz - r.z) ** 2;
              if (c >= best) break;
            }
            if (c < best) {
              best = c;
              phaseI = di;
              phaseJ = dj;
            }
          }
        }
        info.phaseBlocks++;
        info.phaseShift = Math.max(info.phaseShift, Math.hypot(phaseI, phaseJ));
      }
    }
    const offX = phaseI * A.x + phaseJ * B.x;
    const offZ = phaseI * A.z + phaseJ * B.z;
    const tgt = [];
    let maxFull = 0;
    for (let n = 0; n < vs.length; n++) {
      const tx = bl.mx0 + un[n][0] * A.x + un[n][1] * B.x + offX;
      const tz = bl.mz0 + un[n][0] * A.z + un[n][1] * B.z + offZ;
      tgt.push([tx, tz]);
      maxFull = Math.max(maxFull, Math.hypot(tx - vs[n].x, tz - vs[n].z));
    }
    const cellBlk = Math.hypot(A.x, A.z) || 1;
    let kBlk = k;
    if (snapCapCell > 0 && maxFull > snapCapCell * cellBlk) {
      kBlk = k * (snapCapCell * cellBlk / maxFull);
      info.snapCapped++;
      info.snapMaxBefore = Math.max(info.snapMaxBefore, +(maxFull / cellBlk).toFixed(3));
      info.snapMaxAfter = Math.max(info.snapMaxAfter, +(maxFull * (kBlk / k) / cellBlk).toFixed(3));
    }
    info.snapWorst = Math.max(info.snapWorst, +(maxFull / cellBlk).toFixed(3));
    if (phaseRad > 0) {
      for (let n = 0; n < vs.length; n++) {
        const v = vs[n];
        const inside2 = occIn.get(v) || 0;
        if (!(inside2 < 4 || (globalOcc.get(v) || 0) > inside2)) continue;
        if (!phaseRef.has(v)) phaseRef.set(v, { x: tgt[n][0], z: tgt[n][1] });
      }
    }
    for (let n = 0; n < vs.length; n++) {
      const v = vs[n];
      const [tx, tz] = tgt[n];
      let kk = kBlk;
      if (edgeK > 0) {
        const inside2 = occIn.get(v) || 0;
        const isEdge = inside2 < 4 || (globalOcc.get(v) || 0) > inside2;
        if (isEdge) {
          kk = kBlk * (1 - edgeK);
          info.edgeVerts++;
        }
      }
      const x = v.x + (tx - v.x) * kk, z = v.z + (tz - v.z) * kk;
      const d = Math.hypot(x - v.x, z - v.z);
      info.maxMove = Math.max(info.maxMove, d);
      const full = Math.hypot(tx - v.x, tz - v.z);
      info.edgeRelief = Math.max(info.edgeRelief, full - d);
      let obj = v;
      if (d >= 1e-9) {
        obj = { id: nextId++, x, z, q: v.q, r: v.r };
        info.splitVerts++;
      }
      copy.set(v, obj);
      const rec = sidesAt.get(v);
      if (rec) rec.push({ obj, x, z });
      else sidesAt.set(v, [{ obj, x, z }]);
    }
    for (const c of cells) {
      const pts = c.map((v) => copy.get(v) || v);
      pts.familyDeg = c.familyDeg;
      pts.patchBlock = blockNo;
      const moved = pts.some((p, i) => p !== c[i]);
      mapped.set(c, pts);
      if (moved) info.patchedQuads++;
    }
    info.cellSize = (info.cellSize * blockNo + Math.hypot(A.x, A.z)) / (blockNo + 1);
    blockNo++;
  }
  if (mapped.size === 0) return { polys, verts, info };
  const out = polys.map((p) => {
    const m = mapped.get(p);
    if (m) return m;
    const c = p.slice();
    c.familyDeg = p.familyDeg;
    return c;
  });
  const weldMap = /* @__PURE__ */ new Map();
  const tol = Math.max(0, weld) * (info.cellSize || 0);
  if (tol > 0) {
    info.weldTol = +tol.toFixed(4);
    const outside = /* @__PURE__ */ new Set();
    polys.forEach((p, pi) => {
      if (!mapped.has(p)) for (const v of p) outside.add(v);
    });
    for (const [v, sides] of sidesAt) {
      const pts = sides.map((s) => ({ obj: s.obj, x: s.x, z: s.z }));
      if (outside.has(v)) pts.push({ obj: v, x: v.x, z: v.z });
      if (pts.length < 2) continue;
      if (!weldCluster) {
        let spread = 0;
        for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
          spread = Math.max(spread, Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z));
        }
        if (spread > tol) continue;
        let ax = 0, az = 0;
        for (const p of pts) {
          ax += p.x;
          az += p.z;
        }
        const W = { id: nextId++, x: ax / pts.length, z: az / pts.length, q: v.q, r: v.r };
        weldMap.set(v, W);
        for (const s of sides) weldMap.set(s.obj, W);
        info.weldVerts++;
        continue;
      }
      const par = pts.map((_, i) => i);
      const find = (i) => {
        while (par[i] !== i) {
          par[i] = par[par[i]];
          i = par[i];
        }
        return i;
      };
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
        if (Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z) > tol) continue;
        const a = find(i), b = find(j);
        if (a !== b) par[b] = a;
      }
      const groups = /* @__PURE__ */ new Map();
      for (let i = 0; i < pts.length; i++) {
        const g = find(i);
        if (!groups.has(g)) groups.set(g, []);
        groups.get(g).push(pts[i]);
      }
      if (weldCluster) info.weldGroups++;
      for (const g of groups.values()) {
        if (g.length < 2) continue;
        let dia = 0;
        for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) {
          dia = Math.max(dia, Math.hypot(g[i].x - g[j].x, g[i].z - g[j].z));
        }
        if (dia > tol) continue;
        let ax = 0, az = 0;
        for (const p of g) {
          ax += p.x;
          az += p.z;
        }
        const W = { id: nextId++, x: ax / g.length, z: az / g.length, q: v.q, r: v.r };
        for (const p of g) weldMap.set(p.obj, W);
        info.weldVerts++;
      }
    }
  }
  const res = (p) => weldMap.get(p) || p;
  info.weldEdges = 0;
  info.weldCluster = weldCluster ? 1 : 0;
  const ekey = (a, b) => {
    const ra = res(a), rb = res(b);
    return ra.id < rb.id ? ra.id * 1e6 + rb.id : rb.id * 1e6 + ra.id;
  };
  const sidesOf = /* @__PURE__ */ new Map();
  polys.forEach((p, pi) => {
    const np = out[pi];
    for (let i = 0; i < p.length; i++) {
      const j = (i + 1) % p.length;
      const kk = ekey(p[i], p[j]);
      const rec = { a: np[i], b: np[j], oa: p[i], ob: p[j] };
      const list = sidesOf.get(kk);
      if (list) list.push(rec);
      else sidesOf.set(kk, [rec]);
    }
  });
  const area22 = (a, b, c) => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
  const triArea2 = (p) => Math.abs(area22(p[0], p[1], p[2])) / 2;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const band = [];
  const tags = [];
  const widths = [];
  let slivers = 0;
  const probes = [];
  const rungCache = /* @__PURE__ */ new Map();
  const segCross = (p1, p2, p3, p4) => {
    const d = (a, b, c) => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
    const d1 = d(p3, p4, p1), d2 = d(p3, p4, p2), d3 = d(p1, p2, p3), d4 = d(p1, p2, p4);
    return d1 > 0 !== d2 > 0 && d3 > 0 !== d4 > 0;
  };
  info.seamCross = 0;
  for (const list of sidesOf.values()) {
    if (list.length !== 2) continue;
    const [s0, s1] = list;
    const a0 = res(s0.a), b0 = res(s0.b), a1 = res(s1.a), b1 = res(s1.b);
    const raw = [a0, b0, a1, b1];
    const gapBefore = s0.a !== s1.b || s0.b !== s1.a;
    const ring = [];
    for (const v of raw) if (ring[ring.length - 1] !== v) ring.push(v);
    while (ring.length > 1 && ring[0] === ring[ring.length - 1]) ring.pop();
    const uniq = new Set(ring);
    if (uniq.size < 3) {
      if (gapBefore) info.weldEdges++;
      continue;
    }
    info.bandEdges++;
    const crossed = segCross(a0, b0, a1, b1);
    if (crossed) info.seamCross++;
    const tag = (ring.length === 3 ? "tri" : "quad") + (crossed ? "-x" : "");
    widths.push(Math.max(dist(a0, b1), dist(b0, a1)));
    if (ring.length === 3) {
      const t = [ring[0], ring[1], ring[2]];
      if (triArea2(t) < 1e-9) {
        slivers++;
        continue;
      }
      if (area22(t[0], t[1], t[2]) < 0) t.reverse();
      band.push(t);
      tags.push(tag);
      continue;
    }
    let degenShoe = Infinity;
    {
      const cs = info.cellSize > 1e-9 ? info.cellSize : 1;
      let sh = 0;
      for (let i = 0; i < 4; i++) {
        const p = ring[i], q = ring[(i + 1) % 4];
        sh += (p.x - ring[0].x) * (q.z - ring[0].z) - (q.x - ring[0].x) * (p.z - ring[0].z);
      }
      degenShoe = Math.abs(sh) / 2 / cs / cs;
      if (degenShoe < 0.02) info.degenerate++;
    }
    let weldedSlit = false;
    if (slitWeld > 0 && degenShoe < 0.02 && ring.length === 4) {
      const cs = info.cellSize > 1e-9 ? info.cellSize : 1;
      const capA = dist(ring[0], ring[3]), capB = dist(ring[1], ring[2]);
      const pair = capA <= capB ? [ring[0], ring[3]] : [ring[1], ring[2]];
      if (Math.min(capA, capB) <= slitWeld * cs && !weldMap.has(pair[0]) && !weldMap.has(pair[1])) {
        const W = { id: nextId++, x: (pair[0].x + pair[1].x) / 2, z: (pair[0].z + pair[1].z) / 2, q: pair[0].q, r: pair[0].r };
        weldMap.set(pair[0], W);
        weldMap.set(pair[1], W);
        weldedSlit = true;
        info.slitWelded++;
      }
    }
    if (weldedSlit) continue;
    const d1 = { t: [[ring[0], ring[1], ring[2]], [ring[0], ring[2], ring[3]]] };
    const d2 = { t: [[ring[0], ring[1], ring[3]], [ring[1], ring[2], ring[3]]] };
    const score = (d) => Math.min(...d.t.map((t) => triArea2(t)));
    const pick = score(d1) >= score(d2) ? d1 : d2;
    if (probe && probes.length < probe) {
      const cs = info.cellSize > 1e-9 ? info.cellSize : 1;
      const o = ring[0];
      let shoelace = 0;
      for (let i = 0; i < 4; i++) {
        const p = ring[i], q = ring[(i + 1) % 4];
        shoelace += (p.x - o.x) * (q.z - o.z) - (q.x - o.x) * (p.z - o.z);
      }
      probes.push({
        c: ring.map((v) => [+((v.x - o.x) / cs).toFixed(3), +((v.z - o.z) / cs).toFixed(3)]),
        /* 原始顶点 id 对照：判断两侧到底是「同一条边反向」还是「配对错了」 */
        oid: [s0.oa.id, s0.ob.id, s1.oa.id, s1.ob.id],
        og: [[s0.oa.q, s0.oa.r], [s0.ob.q, s0.ob.r], [s1.oa.q, s1.oa.r], [s1.ob.q, s1.ob.r]],
        w0: +(dist(a0, b1) / cs).toFixed(3),
        w1: +(dist(b0, a1) / cs).toFixed(3),
        x: crossed ? 1 : 0,
        capA: +(dist(ring[0], ring[3]) / cs).toFixed(3),
        capB: +(dist(ring[1], ring[2]) / cs).toFixed(3),
        e0: +(dist(ring[0], ring[1]) / cs).toFixed(3),
        e1: +(dist(ring[2], ring[3]) / cs).toFixed(3),
        rung: +(Math.min(dist(ring[1], ring[2]), dist(ring[3], ring[0])) / cs).toFixed(3),
        shoe: +(Math.abs(shoelace) / 2 / cs / cs).toFixed(4),
        pick: +(score(pick) / cs / cs).toFixed(4)
      });
    }
    const rungOf = (u, v) => {
      const key = u.id < v.id ? `${u.id}:${v.id}` : `${v.id}:${u.id}`;
      let arr = rungCache.get(key);
      if (!arr) {
        const cs = info.cellSize > 1e-9 ? info.cellSize : 1;
        const n = Math.max(1, Math.round(dist(u, v) / cs));
        arr = [];
        for (let i = 0; i <= n; i++) {
          const t = i / n;
          arr.push(i === 0 ? u : i === n ? v : { id: nextId++, x: u.x + (v.x - u.x) * t, z: u.z + (v.z - u.z) * t, q: u.q, r: u.r });
        }
        rungCache.set(key, arr);
      }
      return arr[0] === u ? arr : [...arr].reverse();
    };
    const rA = stripSub > 0 && ring.length === 4 ? dist(ring[1], ring[2]) : 0;
    const rB = stripSub > 0 && ring.length === 4 ? dist(ring[3], ring[0]) : 0;
    if (stripSub > 0 && Math.max(rA, rB) > stripSub * (info.cellSize || 1)) {
      const A = rungOf(ring[1], ring[2]);
      const B = rungOf(ring[0], ring[3]);
      const nA = A.length - 1, nB = B.length - 1;
      let i = 0, j = 0;
      while (i < nA || j < nB) {
        const ta = (i + 1) / nA, tb = (j + 1) / nB;
        let t;
        if (j >= nB || i < nA && ta <= tb) {
          t = [A[i], B[j], A[i + 1]];
          i++;
        } else {
          t = [A[i], B[j], B[j + 1]];
          j++;
        }
        if (triArea2(t) < 1e-9) continue;
        if (area22(t[0], t[1], t[2]) < 0) t.reverse();
        band.push(t);
        tags.push(tag);
      }
      info.stripFills++;
      continue;
    }
    for (const t of pick.t) {
      if (triArea2(t) < 1e-9) {
        slivers++;
        continue;
      }
      if (area22(t[0], t[1], t[2]) < 0) t.reverse();
      band.push(t);
      tags.push(tag);
    }
  }
  const ecount = /* @__PURE__ */ new Map();
  for (const p of out) for (let i = 0; i < p.length; i++) {
    const kk = ekey(p[i], p[(i + 1) % p.length]);
    ecount.set(kk, (ecount.get(kk) || 0) + 1);
  }
  const kept = [];
  const keptTags = [];
  for (let ti = 0; ti < band.length; ti++) {
    const t = band[ti];
    const ks = [ekey(t[0], t[1]), ekey(t[1], t[2]), ekey(t[2], t[0])];
    if (ks.some((kk) => (ecount.get(kk) || 0) >= 2)) {
      info.bandDrop++;
      continue;
    }
    for (const kk of ks) ecount.set(kk, (ecount.get(kk) || 0) + 1);
    kept.push(t);
    keptTags.push(tags[ti]);
  }
  if (flipPasses > 0) {
    const minAngleDeg = (t) => {
      const A = dist(t[1], t[2]), B = dist(t[0], t[2]), C = dist(t[0], t[1]);
      const ang = (x, y, z) => {
        const c = (y * y + z * z - x * x) / (2 * y * z);
        return Math.acos(Math.max(-1, Math.min(1, c))) * 180 / Math.PI;
      };
      return Math.min(ang(A, B, C), ang(B, A, C), ang(C, A, B));
    };
    let totalFlips = 0;
    for (let pass = 0; pass < flipPasses; pass++) {
      const faceOf = /* @__PURE__ */ new Map();
      for (let i = 0; i < kept.length; i++) {
        const t = kept[i];
        for (let e = 0; e < 3; e++) {
          const kk = ekey(t[e], t[(e + 1) % 3]);
          const arr = faceOf.get(kk);
          if (arr) arr.push(i);
          else faceOf.set(kk, [i]);
        }
      }
      let flips = 0;
      for (const [kk, faces] of faceOf) {
        if (faces.length !== 2) continue;
        const i0 = faces[0], i1 = faces[1];
        const t0 = kept[i0], t1 = kept[i1];
        let a = null, b = null;
        for (let e = 0; e < 3; e++) {
          if (ekey(t0[e], t0[(e + 1) % 3]) === kk) {
            a = t0[e];
            b = t0[(e + 1) % 3];
            break;
          }
        }
        if (!a) continue;
        if (!t1.includes(a) || !t1.includes(b)) continue;
        const inEdge = (v) => v === a || v === b;
        const p = t0.find((v) => !inEdge(v));
        const q = t1.find((v) => !inEdge(v));
        if (!p || !q || p === q) continue;
        if ((ecount.get(ekey(p, q)) || 0) >= 1) continue;
        const sign = Math.sign(area22(t0[0], t0[1], t0[2])) || 1;
        let n1 = [b, p, q], n2 = [p, a, q];
        if (Math.sign(area22(n1[0], n1[1], n1[2])) !== sign) n1 = [b, q, p];
        if (Math.sign(area22(n2[0], n2[1], n2[2])) !== sign) n2 = [p, q, a];
        const ar1 = area22(n1[0], n1[1], n1[2]) * sign, ar2 = area22(n2[0], n2[1], n2[2]) * sign;
        if (ar1 <= 1e-12 || ar2 <= 1e-12) continue;
        if (flipMaxEdge > 0) {
          const lim = flipMaxEdge * (info.cellSize > 1e-9 ? info.cellSize : 1);
          const longest = (t) => Math.max(dist(t[0], t[1]), dist(t[1], t[2]), dist(t[2], t[0]));
          if (longest(n1) > lim || longest(n2) > lim) continue;
        }
        const before = Math.min(minAngleDeg(t0), minAngleDeg(t1));
        const after = Math.min(minAngleDeg(n1), minAngleDeg(n2));
        if (!(after > before + 1e-6)) continue;
        kept[i0] = n1;
        kept[i1] = n2;
        keptTags[i0] = "flip";
        keptTags[i1] = "flip";
        ecount.set(kk, (ecount.get(kk) || 2) - 2);
        ecount.set(ekey(p, q), 2);
        flips++;
        totalFlips++;
      }
      if (!flips) break;
    }
    info.flipsBand = totalFlips;
  }
  const aspects = [];
  info.needleByTag = {};
  info.needleVisible = 0;
  info.needleSlit = 0;
  const needleSamples = [];
  const cellA = (info.cellSize > 1e-9 ? info.cellSize : 1) ** 2;
  for (let ti = 0; ti < kept.length; ti++) {
    const t = kept[ti];
    const e = [dist(t[0], t[1]), dist(t[1], t[2]), dist(t[2], t[0])];
    const lg = Math.max(...e);
    const A2 = triArea2(t) * 2;
    const asp = A2 > 1e-12 ? lg / (A2 / lg) : 999;
    aspects.push(asp);
    if (asp > 8) {
      const tg = keptTags[ti];
      info.needleByTag[tg] = (info.needleByTag[tg] || 0) + 1;
      if (triArea2(t) >= 0.05 * cellA) info.needleVisible++;
      else info.needleSlit++;
      if (needleProbe && triArea2(t) >= 0.05 * cellA && needleSamples.length < needleProbe) {
        const cs = info.cellSize > 1e-9 ? info.cellSize : 1;
        const es = e.map((x) => +(x / cs).toFixed(3)).sort((a, b) => b - a);
        needleSamples.push({ e: es, a: +(triArea2(t) / cellA).toFixed(4), asp: +asp.toFixed(2), tag: tg });
      }
    }
  }
  band.length = 0;
  for (const t of kept) band.push(t);
  const pct = (arr, q) => {
    if (arr.length === 0) return 0;
    const s = [...arr].sort((a, b) => a - b);
    return s[Math.min(s.length - 1, Math.floor(q * (s.length - 1)))];
  };
  const cell = info.cellSize > 1e-9 ? info.cellSize : 1;
  info.bandWidth = widths.length ? { p50: +(pct(widths, 0.5) / cell).toFixed(3), p90: +(pct(widths, 0.9) / cell).toFixed(3), max: +(Math.max(...widths) / cell).toFixed(3), cells: widths.length } : null;
  info.bandAspect = aspects.length ? { p50: +pct(aspects, 0.5).toFixed(2), p90: +pct(aspects, 0.9).toFixed(2), max: +Math.max(...aspects).toFixed(2) } : null;
  info.cellSize = +cell.toFixed(4);
  info.bandCells = band.length;
  info.slivers = slivers;
  if (probe) info.probe = probes;
  if (needleProbe) info.needleSamples = needleSamples;
  const all = band.length ? out.concat(band) : out;
  const seen = /* @__PURE__ */ new Map();
  const finalVerts = [];
  for (const p of all) {
    for (let i = 0; i < p.length; i++) {
      const v = res(p[i]);
      let nv = seen.get(v);
      if (!nv) {
        nv = { id: finalVerts.length, x: v.x, z: v.z, q: v.q, r: v.r };
        seen.set(v, nv);
        finalVerts.push(nv);
      }
      p[i] = nv;
    }
  }
  info.verts = finalVerts.length;
  for (const p of all) if (signedArea(p) < -1e-9) info.flips++;
  return { polys: all, verts: finalVerts, info };
}
function axisDegOf(pts) {
  const a = pts[0], b = pts[1];
  const ang = Math.atan2(b.z - a.z, b.x - a.x) * 180 / Math.PI;
  return (ang % 90 + 90) % 90;
}
function relaxPolygons(polys, verts, passes, areaPull = 0, axisTargets = null) {
  const fx = new Float64Array(verts.length), fz = new Float64Array(verts.length), fn = new Float64Array(verts.length);
  const pull = Number.isFinite(areaPull) && areaPull > 0 ? Math.min(1, areaPull) : 0;
  let wantR = null;
  if (pull > 0) {
    wantR = polys.map((pg) => {
      const n = pg.length;
      const A = Math.abs(signedArea(pg.map((p) => ({ x: p.x, z: p.z }))));
      return A > 0 ? Math.sqrt(2 * A / (n * Math.sin(2 * Math.PI / n))) : 0;
    });
  }
  for (let pass = 0; pass < passes; pass++) {
    fx.fill(0);
    fz.fill(0);
    fn.fill(0);
    for (let pi = 0; pi < polys.length; pi++) {
      const pg = polys[pi], n = pg.length;
      let cx = 0, cz = 0;
      for (const p of pg) {
        cx += p.x;
        cz += p.z;
      }
      cx /= n;
      cz /= n;
      let vx = 0, vz = 0;
      for (let i = 0; i < n; i++) {
        const a = -(i * 2 * Math.PI) / n, ca = Math.cos(a), sa = Math.sin(a);
        const ox = pg[i].x - cx, oz = pg[i].z - cz;
        vx += ox * ca - oz * sa;
        vz += ox * sa + oz * ca;
      }
      vx /= n;
      vz /= n;
      if (pull > 0 && wantR) {
        const fitR = Math.hypot(vx, vz), R = wantR[pi];
        if (fitR > 1e-9 && R > 1e-9) {
          const k2 = 1 + (R / fitR - 1) * pull;
          vx *= k2;
          vz *= k2;
        }
      }
      for (let i = 0; i < n; i++) {
        const a = i * 2 * Math.PI / n, ca = Math.cos(a), sa = Math.sin(a);
        const tx = vx * ca - vz * sa, tz = vx * sa + vz * ca;
        const p = pg[i];
        fx[p.id] += cx + tx - p.x;
        fz[p.id] += cz + tz - p.z;
        fn[p.id] += 1;
      }
    }
    const k = pass < passes * 0.5 ? 0.45 : 0.3;
    for (const v of verts) {
      if (v.pinned || fn[v.id] === 0) continue;
      v.x += fx[v.id] / fn[v.id] * k;
      v.z += fz[v.id] / fn[v.id] * k;
    }
  }
}
function finishGrid(polys, verts, { radius, hexSize, kind, triangles }) {
  const ekey = (a, b) => a.id < b.id ? a.id * 1e6 + b.id : b.id * 1e6 + a.id;
  const cells = polys.map((pg, id) => {
    const pts = [...pg].reverse();
    const n = pts.length;
    let cx = 0, cz = 0;
    for (const p of pts) {
      cx += p.x;
      cz += p.z;
    }
    return {
      id,
      n,
      pts,
      cx: cx / n,
      cz: cz / n,
      family: pg.familyDeg,
      patchBlock: pg.patchBlock,
      // 第 259 轮：缝带切断邻接后 patchLayout 靠它认块
      edges: new Array(n).fill(null),
      edgeNeighbors: new Array(n).fill(-1),
      edgeTwins: new Array(n).fill(-1),
      cornerNeighbors: [],
      convex: isConvex(pts)
    };
  });
  const edgeMap = /* @__PURE__ */ new Map();
  const vertCells = /* @__PURE__ */ new Map();
  for (const cell of cells) {
    for (let i = 0; i < cell.n; i++) {
      const a = cell.pts[i], b = cell.pts[(i + 1) % cell.n];
      cell.edges[i] = [a.id, b.id];
      const k = ekey(a, b);
      const list = edgeMap.get(k);
      if (list) list.push([cell.id, i]);
      else edgeMap.set(k, [[cell.id, i]]);
      let set = vertCells.get(a.id);
      if (!set) vertCells.set(a.id, set = /* @__PURE__ */ new Set());
      set.add(cell.id);
    }
  }
  for (const list of edgeMap.values()) {
    if (list.length !== 2) continue;
    const [[c0, i0], [c1, i1]] = list;
    cells[c0].edgeNeighbors[i0] = c1;
    cells[c0].edgeTwins[i0] = i1;
    cells[c1].edgeNeighbors[i1] = c0;
    cells[c1].edgeTwins[i1] = i0;
  }
  for (const set of vertCells.values()) {
    const ids = [...set];
    for (const id of ids) {
      const cell = cells[id];
      for (const other of ids) {
        if (other === id || cell.edgeNeighbors.includes(other)) continue;
        if (!cell.cornerNeighbors.includes(other)) cell.cornerNeighbors.push(other);
      }
    }
  }
  const vertexCells = /* @__PURE__ */ new Map();
  for (const [vid, set] of vertCells) vertexCells.set(vid, [...set]);
  return { kind, cells, verts, vertexCells, radius, hexSize, cellCount: cells.length, triangles };
}
function buildSquareGrid({ radius = 9, cellSize = 1 } = {}) {
  if (!Number.isInteger(radius) || radius < 0 || radius > 128 || !Number.isFinite(cellSize) || cellSize <= 0) throw new RangeError("Invalid square grid size");
  const side2 = radius * 2 + 1, verts = [], polys = [];
  for (let z = 0; z <= side2; z++) for (let x = 0; x <= side2; x++) verts.push({ id: verts.length, x: (x - radius - 0.5) * cellSize, z: (z - radius - 0.5) * cellSize, pinned: x === 0 || z === 0 || x === side2 || z === side2 });
  const at = (x, z) => verts[z * (side2 + 1) + x];
  for (let z = 0; z < side2; z++) for (let x = 0; x < side2; x++) polys.push([at(x, z), at(x + 1, z), at(x + 1, z + 1), at(x, z + 1)]);
  return finishGrid(polys, verts, { radius, hexSize: cellSize, kind: "square", triangles: 0 });
}
function buildHexGrid({ radius = 6, cellSize = 1 } = {}) {
  if (!Number.isInteger(radius) || radius < 0 || radius > 64 || !Number.isFinite(cellSize) || cellSize <= 0) throw new RangeError("Invalid hex grid size");
  const verts = [], key = /* @__PURE__ */ new Map(), polys = [];
  const vid = (x, z, rim) => {
    const k = Math.round(x * 1e6) + "," + Math.round(z * 1e6);
    let v = key.get(k);
    if (!v) {
      v = { id: verts.length, x, z, pinned: false, rimCount: 0 };
      verts.push(v);
      key.set(k, v);
    }
    if (rim) v.rimCount++;
    return v;
  };
  for (let q = -radius; q <= radius; q++) for (let r = -radius; r <= radius; r++) {
    if (Math.abs(q + r) > radius) continue;
    const cx = cellSize * SQRT3 * (q + r / 2), cz = cellSize * 1.5 * r, rim = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) === radius;
    polys.push(Array.from({ length: 6 }, (_, k) => {
      const a = Math.PI / 6 + k * Math.PI / 3;
      return vid(cx + Math.cos(a) * cellSize, cz + Math.sin(a) * cellSize, rim);
    }));
  }
  const uses = /* @__PURE__ */ new Map();
  for (const pg of polys) for (const v of pg) uses.set(v, (uses.get(v) || 0) + 1);
  for (const v of verts) {
    v.pinned = uses.get(v) < 3;
    delete v.rimCount;
  }
  return finishGrid(polys, verts, { radius, hexSize: cellSize, kind: "hex", triangles: 0 });
}
function latticeAndMerge({ radius, hexSize, seed, mergeRate, rigid = 0 }) {
  const rnd = mulberry322(seed);
  const N = radius;
  const L = hexSize;
  const latticeId = /* @__PURE__ */ new Map();
  const verts = [];
  const lkey = (q, r) => q * 4096 + r;
  const addVert = (x, z, pinned = false) => {
    const v = { id: verts.length, x, z, pinned };
    verts.push(v);
    return v;
  };
  const inHex = (q, r) => Math.abs(q) <= N && Math.abs(r) <= N && Math.abs(q + r) <= N;
  for (let q = -N; q <= N; q++) {
    for (let r = -N; r <= N; r++) {
      if (!inHex(q, r)) continue;
      const x = L * (q + r / 2);
      const z = L * (SQRT3 / 2) * r;
      const rim = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) === N;
      const v = addVert(x, z, rim);
      v.q = q;
      v.r = r;
      latticeId.set(lkey(q, r), v);
    }
  }
  const lv = (q, r) => latticeId.get(lkey(q, r));
  const tris = [];
  for (let q = -N; q < N; q++) {
    for (let r = -N; r < N; r++) {
      const a = lv(q, r), b = lv(q + 1, r), c = lv(q, r + 1), d = lv(q + 1, r + 1);
      if (a && b && c) tris.push([a, b, c]);
      if (b && d && c) tris.push([b, d, c]);
    }
  }
  const ekey = (a, b) => a.id < b.id ? a.id * 1e6 + b.id : b.id * 1e6 + a.id;
  const edgeTris = /* @__PURE__ */ new Map();
  tris.forEach((t, ti) => {
    for (let i = 0; i < 3; i++) {
      const k = ekey(t[i], t[(i + 1) % 3]);
      const list = edgeTris.get(k);
      if (list) list.push(ti);
      else edgeTris.set(k, [ti]);
    }
  });
  const used = new Uint8Array(tris.length);
  const polys = [];
  const RIGID = Number.isFinite(rigid) && rigid > 0 ? rigid : 0;
  const blockFamily = (x, z) => {
    const bi = Math.floor(x / (RIGID * hexSize));
    const bj = Math.floor(z / (RIGID * hexSize * (SQRT3 / 2)));
    let h = Math.imul(bi | 0, 374761393) ^ Math.imul(bj | 0, 668265263) ^ Math.imul(seed | 0, 1274126177);
    h = Math.imul(h ^ h >>> 13, 1274126177);
    return ((h ^ h >>> 16) >>> 0) % 3;
  };
  const edgeDir = (a, b) => {
    const ang = Math.atan2(b.z - a.z, b.x - a.x) * 180 / Math.PI;
    return (Math.round(ang / 60) % 3 + 3) % 3;
  };
  const order = tris.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = rnd() * (i + 1) | 0;
    [order[i], order[j]] = [order[j], order[i]];
  }
  for (const ti of order) {
    if (used[ti]) continue;
    const t = tris[ti];
    if (rnd() < mergeRate) {
      const cands = [];
      let fam = -1;
      if (RIGID) {
        let cx = 0, cz = 0;
        for (const v of t) {
          cx += v.x;
          cz += v.z;
        }
        fam = blockFamily(cx / 3, cz / 3);
      }
      for (let i = 0; i < 3; i++) {
        const k = ekey(t[i], t[(i + 1) % 3]);
        if (RIGID && edgeDir(t[i], t[(i + 1) % 3]) !== fam) continue;
        for (const o of edgeTris.get(k)) if (o !== ti && !used[o]) cands.push([o, i]);
      }
      if (cands.length > 0) {
        const [o, i] = cands[rnd() * cands.length | 0];
        const other = tris[o];
        const a = t[i], b = t[(i + 1) % 3], c = t[(i + 2) % 3];
        const d = other.find((v) => v !== a && v !== b);
        const q = [a, d, b, c];
        if (RIGID) {
          let mi = 0;
          for (let k = 1; k < 4; k++) if (q[k].id < q[mi].id) mi = k;
          if (mi) q.push(...q.splice(0, mi));
        }
        if (RIGID) {
          q.family = fam;
          q.familyDeg = Math.round(axisDegOf(q) * 1e3) / 1e3;
        }
        polys.push(q);
        used[ti] = 1;
        used[o] = 1;
        continue;
      }
    }
    used[ti] = 1;
    polys.push([...t]);
  }
  return { verts, polys, addVert, ekey };
}

// ../townscaper-web/REACodeRefactoring/src/core/sharedRelax.js
function sharedRelax(grid, { passes = 32 } = {}) {
  const verts = grid.verts, base = verts.map((p) => [p.x, p.z]);
  const rim = new Set(verts.filter((p) => p.pinned));
  for (const c of grid.cells) c.edgeNeighbors?.forEach((j, i) => {
    if (j < 0) {
      rim.add(c.pts[i]);
      rim.add(c.pts[(i + 1) % c.n]);
    }
  });
  const work = verts.map((p, id) => ({ id, x: p.x, z: p.z, pinned: p.pinned || rim.has(p) }));
  const refs = new Map(verts.map((p, i) => [p, work[i]]));
  const faces = grid.cells.map((c) => {
    const f = c.pts.map((p) => refs.get(p));
    return signedArea(f) < 0 ? f.reverse() : f;
  });
  const areas = faces.map(signedArea);
  const valid = () => faces.every((f, i) => isConvex(f) && signedArea(f) > 0.32 * areas[i]);
  const target = work.map((p) => [p.x, p.z]);
  for (let i = 0; i < passes; i++) {
    relaxPolygons(faces, work, 1, 0.16);
    if (!valid()) break;
    work.forEach((p, j) => {
      target[j][0] = p.x;
      target[j][1] = p.z;
    });
  }
  return (strength) => {
    let t = Math.max(0, Math.min(1, Number(strength) || 0));
    for (; ; ) {
      work.forEach((p, i) => {
        p.x = base[i][0] + t * (target[i][0] - base[i][0]);
        p.z = base[i][1] + t * (target[i][1] - base[i][1]);
      });
      if (!t || valid()) break;
      t = t < 1e-3 ? 0 : t * 0.5;
    }
    let moved = 0;
    verts.forEach((p, i) => {
      p.x = work[i].x;
      p.z = work[i].z;
      if (Math.hypot(p.x - base[i][0], p.z - base[i][1]) > 1e-6) moved++;
    });
    for (const c of grid.cells) {
      c.cx = c.cz = 0;
      for (const p of c.pts) {
        c.cx += p.x;
        c.cz += p.z;
      }
      c.cx /= c.n;
      c.cz /= c.n;
    }
    decorateCells(grid);
    return grid.relaxation = { strength: t, moved, fixed: rim.size };
  };
}

// ../townscaper-web/REACodeRefactoring/src/build/parcelGrid.js
function mesh(kind) {
  const verts = [], byXY = /* @__PURE__ */ new Map(), polys = [], lots = [];
  function vertex([x, z]) {
    const key = Math.round(x * 1e7) + "," + Math.round(z * 1e7);
    if (!byXY.has(key)) {
      const p = { id: verts.length, x, z, pinned: false };
      verts.push(p);
      byXY.set(key, p);
    }
    return byXY.get(key);
  }
  function add(points, lot) {
    const face = points.map(vertex);
    const area = face.reduce((s, p, i) => {
      const q = face[(i + 1) % face.length];
      return s + p.x * q.z - p.z * q.x;
    }, 0);
    if (Math.abs(area) < 1e-7) throw Error("Zero area parcel");
    polys.push(area < 0 ? face.reverse() : face);
    lots.push(lot);
  }
  function hex(q, lot, margin) {
    const p = (s, t) => [0, 1].map((k) => (1 - t) * ((1 - s) * q[0][k] + s * q[1][k]) + t * ((1 - s) * q[3][k] + s * q[2][k]));
    const h = [p(0.24, 0.09), p(0.76, 0.09), p(0.96, 0.5), p(0.76, 0.91), p(0.24, 0.91), p(0.04, 0.5)];
    add(h, lot);
    add([q[0], q[1], h[1], h[0]], margin);
    add([q[2], q[3], h[4], h[3]], margin);
    for (const [a, b, i, j, k] of [[1, 2, 1, 2, 3], [3, 0, 4, 5, 0]]) {
      add([q[a], q[b], h[j]], margin);
      add([q[a], h[j], h[i]], margin);
      add([q[b], h[k], h[j]], margin);
    }
  }
  function finish() {
    const grid = finishGrid(polys, verts, { radius: 28, hexSize: 1, kind, triangles: polys.filter((p) => p.length === 3).length });
    grid.cells.forEach((c, i) => {
      c.lot = lots[i];
      if (!c.convex) throw Error("Nonconvex lot " + i);
    });
    grid.adjust = sharedRelax(grid);
    grid.adjust(kind === "mixed-v1" ? 0.52 : 0.28);
    return decorateCells(grid);
  }
  return { add, hex, finish };
}
function fanGrid() {
  const { add, hex, finish } = mesh("fan-v2");
  const d = Math.PI / 16;
  const angles = [];
  for (let i = -4; i < 4; i++) for (const f of [0, 0.16, 0.38, 0.62, 0.84]) angles.push((i + f) * d);
  angles.push(4 * d);
  const xs = angles.map((a) => 5 * Math.tan(a));
  const zs = [-5, -4, -3, -2, -1, -0.55, 0.55, 0.95, 1.95, 2.88, 3.8, 5];
  for (let i = 0; i < 40; i++) for (let j = 0; j < zs.length - 1; j++) {
    const a = xs[i], b = xs[i + 1], u = zs[j] - 6, v = zs[j + 1] - 6;
    const q = [[a, u], [b, u], [b, v], [a, v]];
    const x = Math.abs((a + b) / 2);
    let lot = j < 5 ? "park" : "walk";
    if (j === 7 && x < 3.55) lot = x < 0.86 ? "pavilion" : "palace";
    if ((j === 8 || j === 9) && x > 2.7 && x < 3.55) lot = j === 9 ? "pavilion" : "palace";
    if ((j === 4 || j === 6) && i >= 18 && i <= 21) {
      if (i === 18) {
        const near = j === 4 ? v : u, far = j === 4 ? u : v;
        const tip = [xs[18], near], end = [xs[22], near];
        add([tip, end, [0, far]], lot);
        for (let k = 18; k < 22; k++) add([k < 20 ? tip : end, [xs[k], far], [xs[k + 1], far]], lot);
      }
      continue;
    }
    if (j === 5 && i >= 18 && i <= 21) {
      if (i === 18) hex([[xs[18], u], [xs[22], u], [xs[22], v], [xs[18], v]], "tower", "walk");
      continue;
    }
    add(q, lot);
  }
  const chain = [...zs.map((z) => [5, z]).reverse(), ...xs.slice(0, -1).reverse().map((x) => [x, -5]), ...zs.slice(1).map((z) => [-5, z])];
  const park = (i, j) => {
    const [x, z] = chain[i], r = Math.hypot(x, z), k = (r + ([0, 7.4, 8.45, 9.26, 10.24, 11.1, 11.8][j] - Math.sqrt(50)) * (11.8 - r) / (11.8 - Math.sqrt(50))) / r;
    return j ? [x * k, z * k - 6] : [x, z - 6];
  };
  for (let i = 0; i < chain.length - 1; i++) for (let j = 0; j < 6; j++)
    add([park(i, j), park(i + 1, j), park(i + 1, j + 1), park(i, j + 1)], "park");
  const along = (i, j) => {
    const a = angles[i], z = [5, 0, 0, 0, 0, 0, 11.6, 12.55, 13.22, 14.25, 15, 15.95, 16.92, 17.62, 18.65, 19.65][j];
    const r = z ? z / Math.cos(a) : [0, 7.4, 8.45, 9.26, 10.24, 11.1][j];
    if (j === 6) return [11.8 * Math.sin(a), 11.8 * Math.cos(a) - 6];
    return [r * Math.sin(a), r * Math.cos(a) - 6];
  };
  for (let i = 0; i < 40; i++) for (let j = 0; j < 15; j++) {
    const q = [along(i, j), along(i + 1, j), along(i + 1, j + 1), along(i, j + 1)];
    const sector = Math.floor(i / 5), lane = i % 5;
    const edge = lane === 0 || lane === 4;
    let lot = edge ? "street" : j === 0 ? "lawn" : j === 2 || j === 7 || j === 12 ? "street" : "row";
    if (lane === 2 && [3, 4, 5, 9, 10, 11].includes(j)) lot = "court";
    if (j >= 8 && j <= 11) {
      if (i >= 17 && i <= 22) lot = "market";
      if ((i === 16 || i === 23) && (j === 9 || j === 10)) lot = i === 16 ? "hall" : "church";
    }
    if (lot === "row" && j === 6 && (lane === 1 || lane === 3)) {
      const [a, b, c, e] = q;
      add([a, b, lane === 1 ? e : c], "wedge");
      add(lane === 1 ? [b, c, e] : [a, c, e], "row");
    } else if (lot === "row" && j === 14 && lane === 1 && sector % 2 === 0) hex(q, "villa", "court");
    else add(q, lot);
  }
  return finish();
}
function fortressGrid() {
  const { add, hex, finish } = mesh("fortress-v1");
  const N = 48, rs = [0, 1.65, 2.65, 3.55, 4.5, 5.38, 6.35, 7.28, 8.22, 9.13, 10.1, 11.15, 12.3, 13.5];
  const p = (i, j) => {
    const a = i * Math.PI * 2 / N, r = rs[j] * (1 + 0.058 * Math.sin(3 * a) + 0.033 * Math.cos(5 * a));
    return [r * Math.sin(a) * 1.14, r * Math.cos(a) * 0.86];
  };
  for (let i = 0; i < N; i++) {
    add([[0, 0], p(i, 1), p(i + 1, 1)], "square");
    for (let j = 1; j < rs.length - 1; j++) {
      const q = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)];
      const gate = i === 0 || i === 24;
      let lot = j >= 11 ? "water" : j === 10 ? "bank" : j === 7 || j === 8 ? "lists" : "street";
      if (j === 6 || j === 9) {
        const inner = j === 6;
        if (gate) lot = inner ? "innerGate" : "outerGate";
        else if (i % 24 === 1 || i % 24 === 23 || i % 6 === (inner ? 3 : 0)) {
          hex(q, inner ? "innerTower" : "outerTower", inner ? "innerWall" : "outerWall");
          continue;
        } else lot = inner ? "innerWall" : "outerWall";
      } else if (j >= 2 && j <= 5 && !gate && i % 6 !== 0) {
        lot = j === 4 ? "street" : "village";
        if (i >= 32 && i <= 40 && j >= 3) lot = j === 3 || j === 5 || i === 32 || i === 40 ? "keep" : "square";
        if (j === 3 && i % 5 === 2) {
          add([q[0], q[1], q[2]], "village");
          add([q[2], q[3], q[0]], "village");
          continue;
        }
      }
      add(q, lot);
    }
  }
  return finish();
}
var gridKind = (recipe) => Object.hasOwn(parisPlans, recipe) ? recipe + "-v1" : recipe === "karlsruhe" ? "fan-v2" : recipe === "carcassonne" ? "fortress-v1" : "mixed-v1";
function parcelGrid(kind) {
  for (const id in parisPlans) if (kind === id + "-v1") return parisParcels(mesh, id, 1.36);
  if (kind === "legacy") return decorateCells(buildQuadGrid({ radius: 28 }));
  if (kind === "fan-v2") return fanGrid();
  if (kind === "fortress-v1") return fortressGrid();
  if (kind !== "mixed-v1") throw Error("Unsupported grid");
  const { add, finish } = mesh(kind);
  for (const p of parcels(18, 1337)) add(p.pts.map((v) => [v.x * 0.67, v.z * 0.67]), "editable");
  return finish();
}

// ../townscaper-web/REACodeRefactoring/src/terrain/WFCLandBuilder.js
var districts = [
  ["\u53E4\u57CE\u5C9B \xB7 \u53CC\u5854\u5723\u5802", -0.32, -0.25, 0.68],
  ["\u738B\u5BAB\u533A \xB7 \u94DC\u9876\u5BAB", 0.22, -0.52, 0.93],
  ["\u661F\u5F62\u5E7F\u573A \xB7 \u51EF\u65CB\u95E8", -0.62, 0.04, 0.52],
  ["\u6218\u795E\u5E7F\u573A \xB7 \u94C1\u5854", 0.54, 0.16, 0.82],
  ["\u5510\u4EBA\u8857 \xB7 \u4E03\u5C42\u5B9D\u5854", -0.36, 0.43, 0.45],
  ["\u5317\u6E2F \xB7 \u949F\u697C\u57CE\u5821", 0.07, 0.53, 0.36]
];
var profiles = {
  paris: (x, z, a, d) => Math.max(...districts.map(([, u, v]) => 0.395 - Math.hypot(x - u, z - v)), 0.64 - d),
  lagoon: (x, z, a, d) => Math.min(0.91 - d, Math.hypot(x * 1.2, z + 0.05) - 0.41),
  citadel: (x, z, a, d) => 0.91 - Math.hypot(x * 0.89, z * 1.27),
  bookshop: (x, z, a, d) => 0.81 - Math.hypot(x - 0.23 * Math.sin(z * 4), z * 0.84) - 0.17 * x,
  moss: (x, z, a, d) => Math.min(0.84 - d, Math.hypot(x + 0.16 * Math.sin(6 * z), z * 0.62) - 0.135),
  // Old Harbor: -Z is the castle approach, +Z follows the timber pier
  // towards the berth. The broad central cut keeps the ship lane open.
  port: (x, z) => {
    const back = Math.min(0.93 - Math.abs(x + 0.04), z + 0.77 - 0.12 * x, -0.06 - z);
    const west = Math.min(x + 1, -0.58 - x, z + 0.53, 0.74 - z);
    const east = Math.min(0.91 - x, x - 0.51, z + 0.57, 0.44 - z);
    const slip = Math.min(x + 0.52, -0.37 - x, 0.21 - z, z + 0.24);
    const shoal = 0.32 - Math.hypot(x + 0.73, z + 0.48);
    return Math.max(back, west, east, slip, shoal);
  },
  swamp: (x, z, a, d) => 0.84 - d + 0.19 * Math.sin(a * 5 + 0.6) + 0.1 * Math.cos(8 * a),
  moon: (x, z, a, d) => Math.min(0.96 - d, Math.hypot(x - 0.38, z - 0.21) - 0.73),
  gate: (x, z, a, d) => 0.94 - Math.max(Math.abs(x) * 1.25, Math.abs(z)) - 0.11 * d,
  crystal: (x, z, a, d) => 0.75 + 0.18 * Math.cos(a * 6) - d
};
var landscapes = {
  paris: ["\u5DF4\u9ECE \xB7 \u516D\u533A\u6CB3\u6E7E", 11, 1, 1, 4],
  lagoon: ["\u83AB\u897F\u65AF \xB7 \u73AF\u6E56\u6D45\u5CB8", 5, 0, 1, 9],
  citadel: ["\u5723\u57CE \xB7 \u53CC\u5CF0\u978D\u90E8", 12, 1, 1, 5],
  bookshop: ["\u4E66\u5E97\u9547 \xB7 \u5761\u5CB8\u534A\u5C9B", 7, 1, 2, 8],
  moss: ["\u82D4\u5EAD \xB7 \u6797\u95F4\u66F2\u6C60", 6, 2, 1, 10],
  port: ["\u65E7\u6E2F \xB7 \u4FEE\u8239\u5382\u4E0E\u6808\u6865", 5, 0, 1, 8],
  swamp: ["\u6E56\u6CBC \xB7 \u5206\u6C4A\u6E7F\u5730", 5, 3, 1, 9],
  moon: ["\u6708\u6E56 \xB7 \u5F26\u6708\u5CAC", 6, 0, 2, 8],
  gate: ["\u53F9\u606F\u4E4B\u95E8 \xB7 \u5939\u8C37", 12, 1, 1, 4],
  crystal: ["\u6C34\u6676\u57CE \xB7 \u661F\u5F62\u5C71\u810A", 10, 2, 1, 6],
  apostles: ["\u5341\u4E8C\u95E8\u5F92 \xB7 \u6D77\u8680\u5D16", 11, 1, 1, 4],
  valley: ["\u5C71\u5DDD \xB7 \u53CC\u6CB3\u8C37", 10, 2, 1, 7],
  beach: ["\u6C99\u6EE9 \xB7 \u6708\u7259\u6E7E", 6, 1, 3, 6],
  ridge: ["\u7FA4\u5C71 \xB7 \u9AD8\u539F", 12, 0, 1, 3]
};
var clamp3 = (a, x, b) => Math.max(a, Math.min(b, x));
var low = (mask) => 31 - Math.clz32(mask & -mask);
var high = (mask) => 31 - Math.clz32(mask);
var range = (a, b) => (2 << b) - (1 << a);
function collapse(adj, target, step2, land, dist, beach, rng) {
  const domains = new Uint16Array(adj.length), queue = [], pending = new Uint8Array(adj.length);
  let removed = 0, decisions = 0;
  function restrict(i, next) {
    if (!next) throw Error("\u5730\u5F62\u7EA6\u675F\u51B2\u7A81");
    if (next === domains[i]) return;
    removed += high(domains[i]) - low(domains[i]) - high(next) + low(next);
    domains[i] = next;
    if (!pending[i]) {
      pending[i] = 1;
      queue.push(i);
    }
  }
  function propagate() {
    while (queue.length) {
      const i = queue.pop();
      pending[i] = 0;
      for (const j of adj[i]) {
        const delta = step2[j] - step2[i];
        const a = Math.max(0, low(domains[i]) + delta - 1), b = Math.min(MAX_LEVEL, high(domains[i]) + delta + 1);
        restrict(j, domains[j] & range(a, b));
      }
    }
  }
  const order = [];
  for (let i = 0; i < adj.length; i++) {
    domains[i] = !land[i] ? 1 : dist[i] <= beach ? 2 : range(1 + step2[i], MAX_LEVEL);
    if (dist[i] <= beach) {
      queue.push(i);
      pending[i] = 1;
    } else order.push(i);
  }
  propagate();
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  while (order.length) {
    let k = -1, min = Infinity;
    for (let n = order.length - 1; n >= 0; n--) {
      const m2 = domains[order[n]], width = high(m2) - low(m2);
      if (!width) {
        order[n] = order.at(-1);
        order.pop();
        if (k === order.length) k = n;
      } else if (width < min) {
        min = width;
        k = n;
      }
    }
    if (k < 0) break;
    const i = order[k], m = domains[i];
    const h = clamp3(low(m), Math.round(target[i] + (rng() - 0.5) * 0.25), high(m));
    restrict(i, 1 << h);
    decisions++;
    propagate();
  }
  return { levels: domains.map(low), decisions, removed };
}
function WFCLandBuilder(world, { seed = 7, plan = "apostles", height, rivers, beach, passes } = {}) {
  const [, peak, count, width, smooth2] = landscapes[plan];
  height = clamp3(4, height ?? peak, MAX_LEVEL);
  rivers = clamp3(0, rivers ?? count, 3);
  beach = clamp3(1, beach ?? width, 4);
  passes = clamp3(0, passes ?? smooth2, 12);
  const rng = makeRng(seed), cells = world.cells, n = cells.length;
  const adj = cells.map((c) => Array.from(c.edgeNeighbors).filter((j) => j >= 0));
  const radius = Math.max(...cells.map((c) => Math.hypot(c.cx, c.cz))) * 0.73;
  const land = new Uint8Array(n), step2 = new Uint8Array(n), dist = new Int16Array(n).fill(-1);
  let field = new Float64Array(n);
  const queue = [], angle = rng() * 6.28;
  const peaks = Array.from({ length: plan === "ridge" ? 7 : 4 }, (_, k) => {
    const a = angle + k * 2.4, r = 0.15 + rng() * 0.49;
    return [r * Math.cos(a), r * Math.sin(a), 0.19 + rng() * 0.17];
  });
  for (const c of cells) {
    const i = c.id, x = c.cx / radius, z = c.cz / radius;
    const noise = (f, s) => valueNoise(x * f + 11, z * f + 19, seed + s) - 0.5;
    const a = Math.atan2(z, x), d = Math.hypot(x, z);
    const coast = profiles[plan] ? profiles[plan](x, z, a, d) + 0.13 * noise(3, 0) + 0.07 * noise(7, 1) : 0.88 + 0.31 * noise(2, 0) + 0.12 * noise(6, 1) - Math.hypot(x, z);
    const bay = plan === "beach" && Math.hypot(x - 0.13, z - 0.81) < 0.53;
    if (coast < 0 || bay || c.edgeNeighbors.includes(-1)) {
      queue.push(i);
      dist[i] = 0;
      continue;
    }
    land[i] = 1;
    let ridge = Math.max(...peaks.map(([u, v, r]) => Math.exp(-((x - u) ** 2 + (z - v) ** 2) / (r * r))));
    if (plan === "port") {
      const bank = clamp3(0, (-z - 0.28) / 0.36, 1);
      field[i] = z > -0.24 ? 1.3 : 2 + (height - 2) * bank * (0.72 + 0.23 * Math.cos(x * 5) + 0.14 * noise(3, 3));
      continue;
    }
    if (plan === "paris") ridge = Math.max(...districts.map(([, u, v, h]) => h * Math.exp(-((x - u) ** 2 + (z - v) ** 2) / 0.085)));
    if (plan === "citadel") ridge = Math.exp(-((Math.abs(x) - 0.32) ** 2 + z * z) / 0.12);
    if (plan === "crystal") ridge = 0.5 + 0.42 * Math.cos(a * 6) * Math.min(1, d * 3);
    if (plan === "gate") ridge = Math.exp(-((Math.abs(x) - 0.37) ** 2) / 0.048);
    const valley = plan === "valley" || plan === "gate" ? Math.min(1, Math.abs(x + 0.13 * Math.sin(5 * z)) * 3) : 1;
    field[i] = 2 + valley * (height - 2) * clamp3(0, 0.16 + 0.84 * ridge + 0.34 * noise(3, 2), 1);
    if (["apostles", "ridge", "gate", "citadel", "crystal"].includes(plan)) {
      if (ridge + 0.18 * noise(5, 4) > 0.56) step2[i] = Math.floor(height * 0.38);
    }
  }
  for (let k = 0; k < queue.length; k++) {
    const i = queue[k];
    for (const j of adj[i]) if (dist[j] < 0) {
      dist[j] = dist[i] + 1;
      queue.push(j);
    }
  }
  const stacks = [];
  if (plan === "apostles") for (let k = 0; k < 16 && stacks.length < 4; k++) {
    const a = angle + k * 2.4, x = radius * 1.035 * Math.cos(a), z = radius * 1.035 * Math.sin(a);
    if (stacks.some(([u, v]) => Math.hypot(x - u, z - v) < radius * 0.39)) continue;
    const ring = cells.filter((c) => Math.hypot(c.cx - x, c.cz - z) < radius * 0.165);
    if (!ring.length || ring.some((c) => land[c.id] || c.edgeNeighbors.some((j) => j < 0 || land[j]))) continue;
    stacks.push([x, z, ring, Math.min(height, 4 + Math.floor(5 * rng()))]);
  }
  const paths = [], mouths = [], flowTo = new Int32Array(n).fill(-1), wet = new Uint8Array(n);
  for (const i of queue) {
    if (!land[i]) continue;
    if (dist[i] <= beach + 1) step2[i] = 0;
    field[i] = Math.min(height, field[i], Math.max(1, dist[i] - beach + 1) + step2[i]);
  }
  for (let k = 0; k < rivers; k++) {
    let start = -1, best = -Infinity;
    for (const i2 of queue) {
      if (dist[i2] < 4 || wet[i2]) continue;
      const spread = Math.min(radius, ...paths.map(([j]) => Math.hypot(cells[j].cx - cells[i2].cx, cells[j].cz - cells[i2].cz)));
      const score = field[i2] + dist[i2] * 0.36 + spread * 1.6;
      if (score > best) {
        best = score;
        start = i2;
      }
    }
    if (start < 0) break;
    const path = [];
    let i = start;
    while (land[i] && !wet[i]) {
      path.push(i);
      wet[i] = 1;
      let next = -1, cost = Infinity;
      for (const j of adj[i]) if (dist[j] < dist[i]) {
        const v = field[j] + rng() * 1.7 + (wet[j] ? 3 : 0);
        if (v < cost) {
          cost = v;
          next = j;
        }
      }
      flowTo[i] = next;
      i = next;
    }
    if (!land[i]) mouths.push(i);
    paths.push(path);
  }
  for (const path of paths) for (const i of path) {
    step2[i] = 0;
    field[i] = 1 + Math.floor((dist[i] - 1) * 0.36);
    for (const j of adj[i]) if (land[j] && !wet[j]) {
      step2[j] = 0;
      field[j] = Math.min(field[j], field[i] + 1);
    }
  }
  for (let pass = 0; pass < passes; pass++) {
    const next = field.slice();
    for (const i of queue) if (dist[i] > beach && !wet[i]) {
      let sum = 0, w = 0;
      for (const j of adj[i]) if (step2[i] === step2[j]) {
        const weight = 1 / Math.hypot(cells[i].cx - cells[j].cx, cells[i].cz - cells[j].cz);
        sum += weight * field[j];
        w += weight;
      }
      if (w) next[i] = field[i] * 0.52 + 0.48 * sum / w;
    }
    field = next;
  }
  const { levels, decisions, removed } = collapse(adj, field, step2, land, dist, beach, rng);
  const work = [];
  for (const i of queue) if (land[i]) {
    levels[i] = Math.min(levels[i], height);
    if (dist[i] <= beach) levels[i] = 1;
    if (wet[i]) levels[i] = Math.min(levels[i], field[i]);
    work.push(i);
  }
  for (let k = 0; k < work.length; k++) {
    const i = work[k];
    for (const j of adj[i]) {
      const cap = levels[i] + (flowTo[i] === j ? 0 : step2[i] === step2[j] ? 1 : MAX_LEVEL);
      if (levels[j] > cap) {
        levels[j] = cap;
        work.push(j);
      }
    }
  }
  for (const [x, z, ring, h] of stacks) {
    const a = rng() * 6.28, dx = Math.cos(a), dz = Math.sin(a);
    const profile = ring.map((c) => {
      const u = ((c.cx - x) * dx + (c.cz - z) * dz) / radius;
      const v = ((c.cz - z) * dx - (c.cx - x) * dz) / radius;
      return [c, Math.hypot((u - 0.018) / 0.148, (v + 0.012) / 0.116) + 0.11 * (valueNoise(c.cx, c.cz, seed) - 0.5)];
    });
    const min = Math.min(...profile.map((t) => t[1]));
    for (const [c, r] of profile) {
      land[c.id] = 1;
      levels[c.id] = Math.max(1, Math.round(h * (1 - Math.pow(r - min, 1.32))));
    }
  }
  world.reset();
  world.plants = new Uint16Array(cells.length);
  world.softTops = true;
  world.relaxedLand = true;
  world.slopeMask = null;
  world.lakes = world.drainage = world.riverNetwork = world.features = world.thinLedges = null;
  for (const c of cells) if (land[c.id]) world.fill(c, levels[c.id], { rock: true });
  world.river.set(wet);
  world.touch();
  world.riverFlow = { flowTo, paths, mouths, version: world.version };
  return {
    plan,
    seed,
    passes,
    decisions,
    removed,
    peak: Math.max(...levels),
    rivers: paths.length,
    grass: levels.filter((h, i) => h > 1 && !wet[i]).length,
    sand: levels.filter((h, i) => h === 1 && !wet[i]).length,
    land: land.reduce((a, b) => a + b, 0)
  };
}
function buildSettlementLand({ cols, rows, mask, seed = 73, reach = 11 }) {
  const n = cols * rows, adj = [], dist = new Int16Array(n).fill(-1), queue = [];
  const target = new Float64Array(n), land = new Uint8Array(n), step2 = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const x = i % cols, z = Math.floor(i / cols), a = adj[i] = [];
    if (x) a.push(i - 1);
    if (x + 1 < cols) a.push(i + 1);
    if (z) a.push(i - cols);
    if (z + 1 < rows) a.push(i + cols);
    if (mask[i] > 0) {
      dist[i] = 0;
      queue.push(i);
    }
  }
  for (let k = 0; k < queue.length; k++) {
    const i = queue[k];
    if (dist[i] >= reach) continue;
    for (const j of adj[i]) if (dist[j] < 0 && !mask[j]) {
      dist[j] = dist[i] + 1;
      queue.push(j);
    }
  }
  for (const i of queue) {
    const x = i % cols, z = Math.floor(i / cols), d = dist[i];
    const shore = reach * (0.36 + 0.67 * valueNoise(x * 0.068, z * 0.068, seed));
    if (d > shore) continue;
    land[i] = 1;
    const crest = valueNoise(x * 0.041, z * 0.041, seed + 7);
    const ridge = clamp3(0, (crest - 0.33) * 2.45, 1);
    target[i] = 1 + Math.min(d, shore - d) * (0.045 + ridge * ridge * 1.38);
  }
  const rim = Int16Array.from(dist, (d, i) => !land[i] || d === 0 || adj[i].some((j) => !land[j]) ? 0 : 1);
  const result = collapse(adj, target, step2, land, rim, 0, makeRng(seed));
  const heights = Float32Array.from(result.levels, (v, i) => !v ? -0.78 : rim[i] ? v : dist[i] === 0 ? 1 : 0.33);
  for (let pass = 0; pass < 5; pass++) {
    const prev = heights.slice();
    for (const i of queue) if (rim[i]) {
      const mean = adj[i].reduce((s, j) => s + prev[j], 0) / adj[i].length;
      heights[i] = 0.3 * target[i] + 0.7 * mean;
    }
  }
  return { heights, dist, decisions: result.decisions };
}
function relaxSettlement({ cols, rows, heights, mask, channels, dist }) {
  const verts = Array.from(heights, (h, i) => {
    let x = i % cols, z = Math.floor(i / cols);
    const pinned = !!mask[i] || dist[i] < 2 || channels[i] > 0.1 || h < 0 || !x || !z || x === cols - 1 || z === rows - 1;
    if (!pinned) {
      const dx = heights[i + 1] - heights[i - 1], dz = heights[i + cols] - heights[i - cols];
      const bend = (heights[i + 1] + heights[i - 1] + heights[i + cols] + heights[i - cols]) * 0.25 - h;
      const shift = 0.21 * Math.tanh(bend * 3) / (1 + Math.hypot(dx, dz));
      x += dx * shift;
      z += dz * shift;
    }
    return { x, z, pinned, id: i };
  });
  const cells = [];
  for (let i = 0; i < verts.length - cols; i++) {
    if (i % cols === cols - 1) continue;
    const pts = [verts[i], verts[i + 1], verts[i + cols + 1], verts[i + cols]];
    if (!pts.every((p) => p.pinned)) cells.push({ pts, n: 4 });
  }
  const report = sharedRelax({ verts, cells }, { passes: 5 })(0.65);
  return { verts, report };
}

// ../townscaper-web/REACodeRefactoring/src/build/bohemianTown.js
function bohemianTown(world, seed, scale = 1) {
  const river = (x) => 0.3 + 0.77 * Math.sin(x * 0.58 + seed * 0.022);
  const { columns } = WFCBuildingBuilder({
    recipe: "bohemia",
    seed,
    grid: world.grid,
    pitch: 0.71 * scale,
    plots: [[-3.6 * scale, 4 * scale], [3.6 * scale, 4 * scale]],
    allowed: (c) => c.cz / scale > river(c.cx / scale) + 0.56
  });
  for (const { cell, level, gate, color } of columns) {
    world.fill(cell, gate ? 3 : level);
    if (gate) world.setSolid(cell, 2, false);
    world.color[cell.id] = color;
  }
  const towers = [[-4.15, -4.55, 9], [-4.1, -1.94, 7], [3.8, -4.65, 8], [3.85, -2.1, 7], [0.6, -4.5, 10]];
  const peaks = /* @__PURE__ */ new Map();
  for (const [x, z, h] of towers) {
    const dist = (c) => (c.cx - x * scale) ** 2 + (c.cz - z * scale) ** 2;
    peaks.set(world.cells.reduce((a, b) => dist(a) < dist(b) ? a : b).id, h);
  }
  for (const c of world.cells) {
    const x = c.cx / scale, z = c.cz / scale, v = z - river(x);
    if (Math.abs(x) < 0.61 && v < 1.55 && z > -3.55) {
      const step2 = z < -1.48 ? 3 : z < -0.65 ? 2 : 1;
      world.fill(c, step2 - 1, { rock: true });
      world.setSolid(c, step2, true);
      if (step2 > 1) world.decks?.set(c.id + ":" + step2, "street");
      if (z < -1.6 && z > -2.43) {
        world.setSolid(c, 5, true);
        world.color[c.id] = 0;
        world.finishes?.set(c.id + ":5", { id: "karlstejn", palette: harbours.karlstejn, color: 0 });
        world.decks?.set(c.id + ":5", "terrace");
      }
      continue;
    }
    if (v > -0.56 || Math.hypot(x / 7.3, (z + 2.7) / 4.7) > 1) continue;
    const q = Math.max(Math.abs(x) / 4.35, Math.abs(z + 3.4) / 1.76);
    const rise = q < 1.08 ? 3 : Math.max(1, 3 - Math.floor((q - 1) * 3.6));
    world.fill(c, rise, { rock: true });
    const gate = z > -2.45 && Math.abs(x) < 0.61;
    const keep = x < -0.7 && x > -2.8 && z < -3.75 && z > -5.4;
    const hall = x > 1.2 && x < 3.6 && z < -3.56 && z > -5.25;
    const rampart = q > 0.76 && q < 1.09;
    const h = peaks.get(c.id) ?? (keep ? 9 : hall ? 7 : rampart ? 5 : 0);
    if (!h) continue;
    const color = keep ? 7 : hall ? 1 : peaks.has(c.id) ? 4 : 0;
    world.color[c.id] = color;
    for (let lv = rise + 1; lv <= h; lv++) {
      if (gate && lv === rise + 1) continue;
      world.setSolid(c, lv, true);
      world.finishes?.set(c.id + ":" + lv, { id: "karlstejn", palette: harbours.karlstejn, color });
    }
    if (h === 5) world.decks?.set(c.id + ":" + h, "terrace");
  }
}

// ../townscaper-web/REACodeRefactoring/src/build/morrisQuays.js
function connected(cols) {
  const open = new Map(cols.filter((c) => c.level === 1).map((c) => [c.cell.id, c.cell]));
  const queue = [open.values().next().value];
  if (!queue[0]) return false;
  open.delete(queue[0].id);
  for (const c of queue) for (const id of c.edgeNeighbors) {
    if (open.has(id)) {
      queue.push(open.get(id));
      open.delete(id);
    }
  }
  return !open.size;
}
function seedMorrisQuays(world, allowed) {
  if (world.solid.some(Boolean)) return { count: 0, skipped: true };
  let best = null;
  for (const [seed, x] of [[11, 5.5], [23, 5.7], [37, 5.9]]) {
    const { columns, shapes } = WFCBuildingBuilder({ recipe: "morris", seed, plots: [[-x, 0], [x, 0]], grid: world.grid, allowed });
    if (!Object.values(shapes).every(Boolean) || !connected(columns)) continue;
    const homes = columns.filter((c) => c.level > 1).length;
    const score = new Set(columns.map((c) => c.color)).size * 5 + new Set(columns.map((c) => c.level)).size * 5 - Math.abs(homes / columns.length - 0.29) * 100 - columns.length * 0.01;
    if (!best || score > best.score) best = { seed, score, columns, shapes };
  }
  if (!best) return { count: 0 };
  for (const c of best.columns) {
    if (c.gate) {
      world.fill(c.cell, 1);
      world.setSolid(c.cell, 3, true);
    } else world.fill(c.cell, c.level);
    world.color[c.cell.id] = c.color;
  }
  return { seed: best.seed, shapes: best.shapes, count: best.columns.length };
}

// ../townscaper-web/REACodeRefactoring/src/build/applyRecipe.js
function applyRecipe(world, recipe, seed, plan = {}) {
  const grid = world.grid;
  world.reset();
  if (recipe === "carcassonne") {
    fortress(world, seed);
    return seed;
  }
  if (recipe === "karlsruhe") {
    karlsruhe(world, seed);
    return seed;
  }
  if (recipe === "bohemia") {
    bohemianTown(world, seed, plan.scale);
    return seed;
  }
  const lagoon = recipe === "venice", ridge = recipe === "edinburgh";
  const plots = plan.plots ?? (ridge ? [[0, 0]] : lagoon ? [[-4.5, -3.8], [4.6, -4.6], [-4.5, 4.7], [4.6, 3.8]] : recipe === "apostles" ? [[-6, 1], [0, -3], [6, 1]] : recipe === "oldCity" ? [[0, 0]] : [[-5.5, 0], [5.5, 0]]);
  if (recipe === "morris" && seed === 11 && !plan.plots) {
    const result = seedMorrisQuays(world, (c) => Math.hypot(c.cx, c.cz) < 15);
    if (!result.count) throw Error("\u5F53\u524D\u7F51\u683C\u5BB9\u4E0D\u4E0B\u8FDE\u901A\u53CC\u9662\uFF0C\u8BF7\u5207\u6362\u5230\u56DB\u8FB9\u5F62\u7F16\u8F91\u7F51\u683C");
    seed = result.seed;
  } else {
    const apostles = recipe === "apostles";
    if (apostles) WFCLandBuilder(world, { plan: "apostles", seed, height: 7, rivers: 1, beach: 1, passes: 7 });
    const { columns } = WFCBuildingBuilder({ recipe, seed, plots, grid, radius: plan.radius, pitch: plan.pitch, allowed: (cell) => {
      let { cx: x, cz: z } = cell;
      if (apostles) {
        return world.ground(cell) >= 2 && !world.river[cell.id] && cell.edgeNeighbors.every((i) => i >= 0 && !world.river[i] && world.ground(world.cells[i]) > 0);
      }
      if (!lagoon) return true;
      x /= plan.scale ?? 1;
      z /= plan.scale ?? 1;
      const phase = (seed - 11) * 0.041;
      const canal = x - 1.36 * Math.sin(z * 0.53 + phase);
      const branch = z + 0.62 * Math.sin(x * 0.65 - phase);
      return Math.abs(canal) > 1.02 && Math.abs(branch) > 0.68;
    } });
    const campanili = /* @__PURE__ */ new Map();
    for (const { cell, level, gate, color } of columns) {
      if (ridge) {
        const { cx: x, cz: z } = cell;
        const lane = z - 0.31 * Math.sin(0.8 * x);
        const drop = Math.floor(Math.max(0, Math.abs(lane) - 1.7) / 1.24);
        const rise = Math.max(1, 4 - Math.floor((x / (plan.scale ?? 1) + 6) / 4.3) - drop);
        world.fill(cell, rise, { rock: true });
        const close = Math.abs(Math.sin((x + 0.17 * lane) * 1.26 + seed * 0.09)) < 0.3;
        const road = Math.abs(lane) < 0.71 || close && Math.abs(lane) < 3.5 || plan.radius > 4 && (Math.abs(Math.abs(lane) - 4.6) < 0.5 || close);
        if (road) {
          world.fill(cell, rise - 1, { rock: true });
          world.setSolid(cell, rise, true);
          if (rise > 1) world.decks?.set(cell.id + ":" + rise, "street");
          continue;
        }
        if (level === 1 || gate) continue;
        const floors = level + (Math.abs(lane) < 2.1 ? 1 : 0);
        for (let h = 1; h <= floors; h++) world.setSolid(cell, rise + h, true);
        world.color[cell.id] = color;
        continue;
      }
      const base = apostles ? world.ground(cell) : recipe === "oldCity" ? Math.max(0, Math.floor((5 - cell.cz) / 2.6)) : 0;
      world.fill(cell, base, { rock: true });
      if (base && level === 1 && !gate) continue;
      let height = level;
      if (lagoon) {
        const x = cell.cx / (plan.scale ?? 1), z = cell.cz / (plan.scale ?? 1), phase = (seed - 11) * 0.041;
        const bank = Math.abs(x - 1.36 * Math.sin(z * 0.53 + phase));
        const side2 = Math.abs(z + 0.62 * Math.sin(x * 0.65 - phase));
        if (level === 4) {
          height = x * z > 0 ? 4 : 3;
          if (height === 4 && !campanili.has(Math.sign(x))) campanili.set(Math.sign(x), cell);
        }
        if (level === 3 && Math.sin(x * 1.3 + z * 0.76 + phase) > 0.76) height = 2;
        if (level === 1 && !gate && (bank < 1.68 || side2 < 1.03) && Math.sin(z * 1.4 + x * 0.85) > 0.05) height = 2;
      }
      for (let i = 1; i <= (gate ? 3 : height); i++) if (!gate || i !== 2) world.setSolid(cell, base + i, true);
      world.color[cell.id] = color;
    }
    if (apostles) {
      for (const [x, z] of plots) {
        const high2 = columns.filter(({ cell: c, level }) => level > 1 && Math.hypot(c.cx - x, c.cz - z) < 3).sort((a, b) => world.ground(b.cell) - world.ground(a.cell) || b.level - a.level)[0]?.cell;
        if (high2) for (let h = world.top(high2) + 1; h <= world.ground(high2) + 5; h++) world.setSolid(high2, h, true);
      }
      world.riverFlow.version = world.version;
    }
    for (const [side2, c] of campanili) {
      for (let h = 5; h <= (side2 < 0 ? 7 : 6); h++) world.setSolid(c, h, true);
    }
  }
  return seed;
}

// ../townscaper-web/REACodeRefactoring/src/world/save.js
var ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_";
var INDEX = new Map([...ALPHABET].map((c, i) => [c, i]));
var VERSION = 5;
var SCENE_IDS = ["town", "terrain", "fusion", "badnorth"];
var PALETTE_IDS = ["town", "pastel", "dusk"];
var SEASONS = ["summer", "spring", "autumn", "winter"];
var TIME_IDS = ["day", "dusk", "night", "bn"];
var BN_THEME_IDS = ["summer", "dawn", "rain", "dusk", "night", "winter", "autumn", "chalk"];
var WORLD_FLAGS = ["flatRoofs", "churchDoors", "canalBridges", "steelFrame", "yardWalls"];
var TOOL_IDS = ["build", "erase", "paint", "select", "splice"];
var HISTORY_MAX = 8;
var TAU = Math.PI * 2;
var HEX6 = /^#[0-9a-f]{6}$/i;
function encodeWorld(world, scene, meta = world.saveMeta) {
  if (!SCENE_IDS.includes(scene)) throw new Error("\u672A\u77E5\u573A\u666F");
  if (!Number.isInteger(world.grid.radius) || world.grid.radius < 1 || world.grid.radius > 63) throw new Error("\u7F51\u683C\u534A\u5F84\u8D8A\u754C");
  const bits = [];
  const push = (v, n2) => {
    for (let i = n2 - 1; i >= 0; i--) bits.push(v >> i & 1);
  };
  const history = meta?.ui?.history;
  const planted = world.plants || history?.undo?.some((e) => e.snapshot?.plants) || history?.redo?.some((e) => e.snapshot?.plants);
  const grown = (layer) => layer?.some((code) => code > 255);
  const extended = grown(world.plants) || ["undo", "redo"].some((k) => history?.[k]?.some((e) => grown(e.snapshot?.plants)));
  const writePlants = (layer) => {
    if (!planted) return;
    push(layer ? 1 : 0, 1);
    if (layer) {
      if (layer.length !== world.solid.length) throw Error("\u690D\u88AB\u7F51\u683C\u4E0D\u5339\u914D");
      for (const code of layer) push(code, extended ? 11 : 8);
    }
  };
  push(extended ? 7 : planted ? 6 : VERSION, 3);
  push(Math.max(0, SCENE_IDS.indexOf(scene)), 2);
  push(world.grid.radius, 6);
  const n = world.solid.length;
  const palLen = world.palette?.colors.length ?? 15;
  pushVoxelRuns(push, world, n, palLen);
  writePlants(world.plants);
  const flow = world.riverFlow?.version === world.version ? world.riverFlow.flowTo : null;
  const spliced = world.splicedHouses?.size ? [...world.splicedHouses].sort((a, b) => a[0] - b[0]) : null;
  const metaBlk = metaPayload(world, meta);
  const uiBlk = uiPayload(world, meta?.ui, n);
  const pushHistEntry = (e) => {
    pushVoxelRuns(push, e.snapshot, n, palLen);
    writePlants(e.snapshot.plants);
    push(e.snapshot.spliced ? 1 : 0, 1);
    if (e.snapshot.spliced) pushSpliced(push, e.snapshot.spliced, n);
    push(e.selection ? 1 : 0, 1);
    if (e.selection) pushIdList(push, e.selection, n);
  };
  if (flow || spliced || metaBlk || uiBlk) {
    push(flow ? 1 : 0, 1);
    if (flow) {
      for (let i = 0; i < n; i++) {
        if (!world.river[i]) continue;
        const slot = flow[i] < 0 ? -1 : world.cells[i].edgeNeighbors.indexOf(flow[i]);
        if (flow[i] >= 0 && (slot < 0 || slot > 6)) throw new Error("\u6CB3\u6D41\u6D41\u5411\u4E0D\u662F\u76F8\u90BB\u683C");
        push(slot < 0 ? 7 : slot, 3);
      }
    }
    if (spliced || metaBlk || uiBlk) {
      push(spliced ? 1 : 0, 1);
      if (spliced) pushSpliced(push, spliced, n);
      if (metaBlk || uiBlk) {
        push(metaBlk ? 1 : 0, 1);
        if (metaBlk) {
          const metaVer = metaBlk.state?.season ? 2 : metaBlk.state?.theme > 7 ? 1 : 0;
          push(metaVer, 3);
          if (metaBlk.palette) {
            push(1, 1);
            if (metaBlk.palette.preset) push(metaBlk.palette.preset, 2);
            else {
              push(0, 2);
              push(metaBlk.palette.colors.length, 5);
              for (const c of metaBlk.palette.colors) push(parseInt(c.slice(1), 16), 24);
            }
          } else push(0, 1);
          if (metaBlk.state) {
            push(1, 1);
            push(metaBlk.state.tod, 2);
            push(metaBlk.state.theme, metaVer ? 4 : 3);
            push(metaBlk.state.flags, 5);
            if (metaVer === 2) push(metaBlk.state.season, 2);
            if (metaBlk.state.weather) {
              const w = metaBlk.state.weather;
              push(1, 1);
              push(w.snow ? 1 : 0, 1);
              push(w.fog ? 1 : 0, 1);
              push(w.op, 5);
              push(w.sp, 5);
              push(w.deg, 9);
            } else push(0, 1);
          } else push(0, 1);
        }
        if (uiBlk) {
          push(1, 1);
          push(uiBlk.tool, 3);
          push(uiBlk.colorIndex, 5);
          if (uiBlk.camera) {
            push(1, 1);
            for (const q of uiBlk.camera.target) push(q, 14);
            push(uiBlk.camera.yaw, 11);
            push(uiBlk.camera.pitch, 8);
            push(uiBlk.camera.distance, 10);
          } else push(0, 1);
          if (uiBlk.selection) {
            push(1, 1);
            pushIdList(push, uiBlk.selection, n);
          } else push(0, 1);
          if (uiBlk.history) {
            push(1, 1);
            push(uiBlk.history.undo.length, 4);
            push(uiBlk.history.undoTruncated ? 1 : 0, 1);
            for (const e of uiBlk.history.undo) pushHistEntry(e);
            push(uiBlk.history.redo.length, 4);
            push(uiBlk.history.redoTruncated ? 1 : 0, 1);
            for (const e of uiBlk.history.redo) pushHistEntry(e);
          } else push(0, 1);
        }
      }
    }
  }
  let out = "";
  for (let i = 0; i < bits.length; i += 6) {
    let v = 0;
    for (let b = 0; b < 6; b++) v = v << 1 | (bits[i + b] ?? 0);
    out += ALPHABET[v];
  }
  return out;
}
function decodeWorld(str, world) {
  if (typeof str !== "string") throw new Error("\u5B58\u6863\u5FC5\u987B\u662F\u5B57\u7B26\u4E32");
  str = str.trim();
  const n = world.solid.length;
  const Wcap = idWidth(n);
  const histWorst = 2 * HISTORY_MAX * (n * 49 + (n + 1) * (2 * Wcap + 14) + 4) + 10;
  if (str.length > Math.ceil((14 + n * 43 + (n + 1) * (Wcap + 14) + 790 + 80 + (n + 1) * Wcap + histWorst + (1 + 2 * HISTORY_MAX) * (1 + 11 * n)) / 6)) throw new Error("\u5B58\u6863\u8FC7\u957F");
  const bits = [];
  for (const ch of str) {
    const v = INDEX.get(ch);
    if (v === void 0) throw new Error(`\u672A\u77E5\u5B57\u7B26 "${ch}"`);
    for (let i = 5; i >= 0; i--) bits.push(v >> i & 1);
  }
  let p = 0;
  const read = (n2) => {
    if (p + n2 > bits.length) throw new Error("\u5B58\u6863\u88AB\u622A\u65AD");
    let v = 0;
    for (let i = 0; i < n2; i++) v = v << 1 | bits[p++];
    return v;
  };
  const version = read(3);
  if (![VERSION, 6, 7].includes(version)) throw new Error("\u5B58\u6863\u7248\u672C\u4E0D\u5BF9");
  function readPlants() {
    if (version === VERSION || !read(1)) return null;
    const layer = new Uint16Array(n);
    for (let i = 0; i < n; i++) {
      const code = read(version === 7 ? 11 : 8);
      if (code && (!(code & 7) || (code & 7) > 4)) throw Error("\u690D\u88AB\u7C7B\u578B\u65E0\u6548");
      layer[i] = code;
    }
    return layer;
  }
  const scene = SCENE_IDS[read(2)];
  if (read(6) !== world.grid.radius) throw new Error("\u7F51\u683C\u534A\u5F84\u4E0D\u4E00\u81F4");
  const { next, maxColor } = readVoxelRuns(read, n);
  next.plants = readPlants();
  let padFrom = p;
  let flowTo = null;
  if (bits[p++] === 1) {
    flowTo = new Int32Array(n).fill(-1);
    for (let i = 0; i < n; i++) {
      if (!next.river[i]) continue;
      const slot = read(3);
      if (slot === 7) continue;
      const to = world.cells[i].edgeNeighbors[slot];
      if (to === void 0 || to < 0) throw new Error("\u6CB3\u6D41\u6D41\u5411\u69FD\u4F4D\u65E0\u6548");
      flowTo[i] = to;
    }
    padFrom = p;
  }
  let spliced = null;
  if (bits[p++] === 1) {
    spliced = readSpliced(read, n, next);
    padFrom = p;
  }
  let palette = null, st = null;
  if (bits[p++] === 1) {
    const metaVer = read(3);
    if (metaVer > 2) throw new Error("\u5B58\u6863\u6269\u5C55\u6BB5\u7248\u672C\u4E0D\u5BF9");
    if (read(1)) {
      const mode = read(2);
      if (mode === 0) {
        const count = read(5);
        if (count < 1) throw new Error("\u8C03\u8272\u677F\u8272\u6570\u65E0\u6548");
        const colors = [];
        for (let k = 0; k < count; k++) colors.push("#" + read(24).toString(16).padStart(6, "0"));
        palette = { name: "\u81EA\u5B9A\u4E49\uFF08\u5B58\u6863\uFF09", colors };
      } else palette = PALETTES[PALETTE_IDS[mode - 1]];
    }
    if (read(1)) {
      const timeOfDay = TIME_IDS[read(2)], themeV = read(metaVer ? 4 : 3), flags = read(5);
      const season = metaVer === 2 ? read(2) : 0;
      if (metaVer === 2 && !season) throw Error("\u975E\u89C4\u8303\u5B63\u8282");
      let weather = null;
      if (read(1)) {
        const snow = !!read(1), fog = !!read(1), op = read(5), sp = read(5), deg = read(9);
        if (op > 20 || sp > 20 || deg > 359) throw new Error("\u5929\u6C14\u53C2\u6570\u8D8A\u754C");
        weather = { snow, fog, fogOpacity: op / 20, fogSpeed: sp / 10, windDeg: deg };
      }
      if (themeV > BN_THEME_IDS.length || metaVer === 1 && themeV <= 7) throw new Error("\u5317\u5883\u4E3B\u9898\u8D8A\u754C\u6216\u975E\u89C4\u8303");
      st = { season, timeOfDay, bnTheme: themeV ? BN_THEME_IDS[themeV - 1] : null, flags, weather };
    }
    if (metaVer && !st) throw new Error("\u5B58\u6863\u6269\u5C55\u6BB5\u7248\u672C\u4E0D\u5BF9");
    if (!palette && !st) throw new Error("\u5B58\u6863\u6269\u5C55\u6BB5\u4E3A\u7A7A");
    padFrom = p;
  }
  const palCap = (palette ?? world.palette)?.colors.length ?? 15;
  if (maxColor >= palCap) throw new Error("\u65E0\u6548\u7684\u4F53\u7D20\u6216\u5899\u8272\u8272\u69FD");
  let ui = null;
  if (bits[p++] === 1) {
    const toolV = read(3);
    if (toolV >= TOOL_IDS.length) throw new Error("\u5B58\u6863\u6269\u5C55\u6BB5\u5DE5\u5177\u65E0\u6548");
    ui = { tool: TOOL_IDS[toolV], colorIndex: read(5) };
    if (ui.colorIndex >= palCap) throw new Error("\u8272\u69FD\u5E8F\u53F7\u8D8A\u754C");
    if (read(1)) {
      ui.camera = {
        target: [read(14) - 8192, read(14) - 8192, read(14) - 8192].map((q) => q / 20),
        yaw: read(11) * TAU / 2048,
        pitch: read(8) * 1.6 / 255,
        distance: read(10) / 10
      };
    }
    if (read(1)) ui.selection = readIdList(read, n);
    if (read(1)) {
      const stack = () => {
        const count = read(4);
        if (count > HISTORY_MAX) throw new Error("\u64A4\u9500\u6808\u6761\u76EE\u6570\u8D8A\u754C");
        const truncated = !!read(1), list = [];
        for (let k = 0; k < count; k++) {
          const { next: e, maxColor: mc } = readVoxelRuns(read, n);
          if (mc >= palCap) throw new Error("\u65E0\u6548\u7684\u4F53\u7D20\u6216\u5899\u8272\u8272\u69FD");
          const entry = { snapshot: { ...e, plants: readPlants(), spliced: null }, selection: null };
          if (read(1)) entry.snapshot.spliced = readSpliced(read, n, e);
          if (read(1)) entry.selection = readIdList(read, n);
          list.push(entry);
        }
        return { list, truncated };
      };
      const u = stack(), r = stack();
      ui.history = { undo: u.list, undoTruncated: u.truncated, redo: r.list, redoTruncated: r.truncated };
    }
    padFrom = p;
  }
  if (bits.length - padFrom > 5 || bits.slice(padFrom).some(Boolean)) throw new Error("\u5B58\u6863\u6709\u591A\u4F59\u6570\u636E");
  world.restore({ ...next, spliced });
  if (palette) world.palette = palette;
  if (st) WORLD_FLAGS.forEach((k, i) => {
    world[k] = !!(st.flags & 1 << i);
  });
  world.saveMeta = palette || st || ui ? { palette: !!palette, state: st ? { ...st.season ? { season: SEASONS[st.season] } : {}, timeOfDay: st.timeOfDay, bnTheme: st.bnTheme, weather: st.weather } : null, ui } : null;
  if (flowTo) world.riverFlow = { ...riverFlowChains(world, flowTo), flowTo, version: world.version, restored: true };
  return scene;
}
function metaPayload(world, meta) {
  if (!meta || !meta.palette && !meta.state) return null;
  const out = {};
  if (meta.palette) {
    const colors = world.palette?.colors;
    if (!Array.isArray(colors) || !colors.length || colors.length > 31) throw new Error("\u8C03\u8272\u677F\u8272\u6570\u8D8A\u754C");
    if (colors.some((c) => typeof c !== "string" || !HEX6.test(c))) throw new Error("\u65E0\u6548\u7684\u8C03\u8272\u677F\u989C\u8272");
    const preset = PALETTE_IDS.findIndex((id) => PALETTES[id].colors.length === colors.length && PALETTES[id].colors.every((c, i) => c.toLowerCase() === colors[i].toLowerCase()));
    out.palette = preset >= 0 ? { preset: preset + 1 } : { colors: colors.map((c) => c.toLowerCase()) };
  }
  if (meta.state) {
    const s = meta.state;
    const tod = TIME_IDS.indexOf(s.timeOfDay ?? "day");
    if (tod < 0) throw new Error("\u672A\u77E5\u5149\u7167\u65F6\u6BB5");
    const theme = s.bnTheme == null ? 0 : BN_THEME_IDS.indexOf(s.bnTheme) + 1;
    if (theme === 0 && s.bnTheme != null) throw new Error("\u672A\u77E5\u5317\u5883\u4E3B\u9898");
    let flags = 0;
    WORLD_FLAGS.forEach((k, i) => {
      if (world[k]) flags |= 1 << i;
    });
    let weather = null;
    if (s.weather) {
      const w = s.weather;
      if (!Number.isFinite(w.fogOpacity) || w.fogOpacity < 0 || w.fogOpacity > 1) throw new Error("\u96FE\u6D53\u5EA6\u8D8A\u754C");
      if (!Number.isFinite(w.fogSpeed) || w.fogSpeed < 0 || w.fogSpeed > 2) throw new Error("\u96FE\u6D41\u901F\u8D8A\u754C");
      if (!Number.isFinite(w.windDeg) || w.windDeg < 0 || w.windDeg > 360) throw new Error("\u98CE\u5411\u89D2\u5EA6\u8D8A\u754C");
      weather = { snow: !!w.snow, fog: !!w.fog, op: Math.round(w.fogOpacity * 20), sp: Math.round(w.fogSpeed * 10), deg: Math.round(w.windDeg) % 360 };
    }
    const season = SEASONS.indexOf(s.season ?? "summer");
    if (season < 0) throw Error("\u672A\u77E5\u5B63\u8282");
    out.state = { tod, theme, flags, weather, season };
  }
  return out;
}
function uiPayload(world, ui, n) {
  if (!ui) return null;
  if (ui.tool == null && ui.colorIndex == null && ui.camera == null && ui.selection == null && ui.history == null) return null;
  const tool = ui.tool == null ? 0 : TOOL_IDS.indexOf(ui.tool);
  if (tool < 0) throw new Error("\u672A\u77E5\u5DE5\u5177");
  const palLen = world.palette?.colors.length ?? 15;
  const colorIndex = ui.colorIndex ?? 0;
  if (!Number.isInteger(colorIndex) || colorIndex < 0 || colorIndex >= palLen) throw new Error("\u8272\u69FD\u5E8F\u53F7\u8D8A\u754C");
  const out = { tool, colorIndex };
  if (ui.camera != null) {
    const c = ui.camera, t = c.target;
    const q = (v) => {
      if (!Number.isFinite(v) || Math.abs(v) > 409.55) throw new Error("\u955C\u5934\u76EE\u6807\u8D8A\u754C");
      return Math.round(v * 20) + 8192;
    };
    if (!Array.isArray(t) || t.length !== 3) throw new Error("\u955C\u5934\u76EE\u6807\u65E0\u6548");
    if (!Number.isFinite(c.yaw)) throw new Error("\u955C\u5934\u671D\u5411\u65E0\u6548");
    if (!Number.isFinite(c.pitch) || c.pitch < 0 || c.pitch > 1.6) throw new Error("\u955C\u5934\u4FEF\u4EF0\u8D8A\u754C");
    if (!Number.isFinite(c.distance) || c.distance < 0 || c.distance > 102.3) throw new Error("\u955C\u5934\u8DDD\u79BB\u8D8A\u754C");
    out.camera = { target: t.map(q), yaw: (Math.round(c.yaw * 2048 / TAU) % 2048 + 2048) % 2048, pitch: Math.round(c.pitch * 255 / 1.6), distance: Math.round(c.distance * 10) };
  }
  if (ui.selection != null) out.selection = checkedIdList(ui.selection, n, "\u9009\u4E2D\u6001");
  if (ui.history != null) {
    const h = ui.history, history = {};
    for (const key of ["undo", "redo"]) {
      const list = h[key] ?? [];
      if (!Array.isArray(list) || list.length > HISTORY_MAX) throw new Error("\u64A4\u9500\u6808\u6761\u76EE\u6570\u8D8A\u754C");
      history[key] = list.map((e) => {
        const s = e?.snapshot;
        if (!s || s.solid?.length !== n || s.rock?.length !== n || s.color?.length !== n || s.river?.length !== n) throw new Error("\u64A4\u9500\u6808\u5FEB\u7167\u65E0\u6548");
        const sp = s.spliced?.length ? [...s.spliced].sort((a, b) => a[0] - b[0]) : null;
        if (sp) {
          for (let k = 1; k < sp.length; k++) if (!(sp[k][0] > sp[k - 1][0])) throw new Error("\u64A4\u9500\u6808\u5D4C\u5165\u623F\u5B50\u65E0\u6548");
        }
        return { snapshot: { plants: s.plants, solid: s.solid, rock: s.rock, color: s.color, river: s.river, spliced: sp }, selection: e.selection?.length ? checkedIdList(e.selection, n, "\u64A4\u9500\u6808\u9009\u4E2D\u6001") : null };
      });
      history[key + "Truncated"] = !!h[key + "Truncated"];
    }
    out.history = history;
  }
  return out;
}
function checkedIdList(ids, n, what) {
  if (!Array.isArray(ids) || !ids.length) return null;
  const seen = /* @__PURE__ */ new Set();
  for (const id of ids) {
    if (!Number.isInteger(id) || id < 0 || id >= n || seen.has(id)) throw new Error(`${what}\u683C\u53F7\u65E0\u6548`);
    seen.add(id);
  }
  return [...seen].sort((a, b) => a - b);
}
function pushIdList(push, ids, n) {
  const W = idWidth(n);
  push(ids.length, W);
  for (const id of ids) push(id, W);
}
function readIdList(read, n) {
  const W = idWidth(n), count = read(W);
  if (count < 1 || count > n) throw new Error("\u9009\u4E2D\u6001\u683C\u6570\u65E0\u6548");
  const ids = [];
  for (let k = 0, prev = -1; k < count; k++) {
    const id = read(W);
    if (id <= prev) throw new Error("\u9009\u4E2D\u6001\u683C\u53F7\u65E0\u6548");
    ids.push(id);
    prev = id;
  }
  return ids;
}
function pushVoxelRuns(push, arrays, n, palLen) {
  const key = (i) => `${arrays.solid[i]},${arrays.rock[i]},${arrays.color[i]},${arrays.river[i]}`;
  for (let i = 0; i < n; ) {
    let run = 1;
    while (i + run < n && key(i + run) === key(i)) run++;
    const s = arrays.solid[i], r = arrays.rock[i], c = arrays.color[i], river = arrays.river[i];
    if (s & ~((1 << MAX_LEVEL) - 1) || r & ~s || c < -1 || c > 30 || c >= palLen || river > 1) throw new Error("\u65E0\u6548\u7684\u4F53\u7D20\u6216\u5899\u8272\u8272\u69FD");
    if (s === 0 && r === 0 && c === -1 && river === 0) push(0, 1);
    else {
      push(1, 1);
      push(s, MAX_LEVEL);
      push(r, MAX_LEVEL);
      push(c + 1, 5);
      push(river, 1);
    }
    for (let left = run; left > 0; ) {
      const chunk = Math.min(32, left);
      push(chunk - 1, 5);
      left -= chunk;
      push(left > 0 ? 1 : 0, 1);
    }
    i += run;
  }
}
function readVoxelRuns(read, n) {
  const next = { solid: new Uint16Array(n), rock: new Uint16Array(n), color: new Int8Array(n).fill(-1), river: new Uint8Array(n) };
  let maxColor = -1;
  for (let i = 0; i < n; ) {
    let s = 0, r = 0, c = -1, rv = 0;
    if (read(1)) {
      s = read(MAX_LEVEL);
      r = read(MAX_LEVEL);
      c = read(5) - 1;
      rv = read(1);
    }
    if ((r & ~s) !== 0) throw new Error("\u65E0\u6548\u7684\u4F53\u7D20");
    if (c > maxColor) maxColor = c;
    let run = 0;
    for (let more = 1; more; ) {
      run += read(5) + 1;
      if (run > n - i) throw new Error("\u6E38\u7A0B\u8D85\u51FA\u7F51\u683C");
      more = read(1);
    }
    for (let k = 0; k < run; k++, i++) {
      next.solid[i] = s;
      next.rock[i] = r;
      next.color[i] = c;
      next.river[i] = rv;
    }
  }
  return { next, maxColor };
}
function pushSpliced(push, spliced, n) {
  const W = idWidth(n);
  push(spliced.length, W);
  for (const [id, h] of spliced) {
    const inset2 = Math.round(h.inset * 100), sink = Math.round(h.sink * 100);
    if (!(id >= 0 && id < n) || inset2 < 1 || inset2 > 49 || sink < 0 || sink > 49 || !(h.stories >= 1 && h.stories <= 4)) throw new Error("\u5D4C\u5165\u623F\u5B50\u53C2\u6570\u8D8A\u754C");
    push(id, W);
    push(inset2, 6);
    push(h.stories - 1, 2);
    push(sink, 6);
  }
}
function readSpliced(read, n, next) {
  const W = idWidth(n), count = read(W);
  if (count < 1 || count > n) throw new Error("\u5D4C\u5165\u623F\u5B50\u4E2A\u6570\u65E0\u6548");
  const spliced = [];
  for (let k = 0, prev = -1; k < count; k++) {
    const id = read(W), inset2 = read(6), stories = read(2) + 1, sink = read(6);
    if (id <= prev || id >= n || inset2 < 1 || inset2 > 49 || sink > 49) throw new Error("\u5D4C\u5165\u623F\u5B50\u8BB0\u5F55\u65E0\u6548");
    const g = 32 - Math.clz32(next.rock[id]);
    if (!next.rock[id] || next.river[id] || next.solid[id] >> g & 1) throw new Error("\u5D4C\u5165\u623F\u5B50\u4E0D\u5728\u88F8\u9732\u5CA9\u9876\u4E0A");
    spliced.push([id, { inset: inset2 / 100, stories, sink: sink / 100 }]);
    prev = id;
  }
  return spliced;
}
function idWidth(n) {
  return Math.max(1, Math.ceil(Math.log2(n + 1)));
}
function riverFlowChains(world, flowTo) {
  const n = flowTo.length, indeg = new Uint8Array(n), paths = [], mouths = [];
  for (let i = 0; i < n; i++) if (flowTo[i] >= 0) indeg[flowTo[i]] = 1;
  for (let i = 0; i < n; i++) {
    if (indeg[i] || flowTo[i] < 0) continue;
    const path = [i], seen = new Set(path);
    for (let c = flowTo[i]; c >= 0 && !seen.has(c); c = flowTo[c]) {
      path.push(c);
      seen.add(c);
    }
    paths.push(path);
    const end = world.cells[path[path.length - 1]];
    const mouth = end.edgeNeighbors.find((id) => id >= 0 && world.ground(world.cells[id]) === 0);
    if (mouth !== void 0 && !mouths.includes(mouth)) mouths.push(mouth);
  }
  return { paths, mouths };
}

// ../townscaper-web/REACodeRefactoring/src/build/citySave.js
var cityKey = (id) => "apostles-cities-v2:" + id;
function packCity(id, world) {
  const styles = {}, finishes = [];
  for (const [key, f] of world.finishes) {
    if (/^style-/.test(f.id)) styles[f.id] = f.palette;
    finishes.push([key, f.id, f.color]);
  }
  return JSON.stringify({ id, layout: world.grid.kind, data: encodeWorld(world, "fusion"), styles, finishes, decks: [...world.decks] });
}
function unpackCity(id, world, raw) {
  if (!raw.startsWith("{")) return decodeWorld(raw, world);
  const entry = JSON.parse(raw);
  if (entry.id !== id || entry.layout !== world.grid.kind) throw Error("\u5B58\u6863\u5730\u5757\u4E0D\u5339\u914D");
  const finishes = new Map(entry.finishes.map(([key, name, color]) => {
    const palette = name === "" ? PALETTES.town : entry.styles[name] ?? harbours[name];
    if (!palette?.colors?.length) throw Error("\u672A\u627E\u5230\u4FDD\u5B58\u7684\u98CE\u683C");
    return [key, { id: name, color, palette }];
  }));
  const decks = new Map(entry.decks);
  decodeWorld(entry.data, world);
  for (const [name, p] of Object.entries(entry.styles)) if (/^style-\d+-\d+$/.test(name)) harbours[name] = p;
  world.finishes = finishes;
  world.decks = decks;
}

// ../townscaper-web/REACodeRefactoring/src/core/builderGrids.js
var GRIDS = {
  quad: { name: "\u56DB\u8FB9\u5F62", note: "Townscaper", build: () => buildQuadGrid({ radius: 14, hexSize: 1, relaxPasses: 0 }), radius: 14 },
  mixed: { name: "\u4E09\u89D2 + \u65B9\u683C", note: "\u7B2C\u4E09\u4E2A\u9879\u76EE", build: () => buildMixedGrid({ radius: 22, hexSize: 0.62, relaxPasses: 0 }), radius: 22 }
};

// ../townscaper-web/REACodeRefactoring/src/core/grid-kinds-c08.js
var PURE_GRIDS = {
  hex: { name: "\u7EAF\u516D\u8FB9\u5F62", note: "1670790425232175108 \u5BF9\u7167", build: () => buildHexGrid({ radius: 9, cellSize: 1.15 }), radius: 109 },
  square: { name: "\u7EAF\u65B9\u683C", note: "1670790425232175108 \u5BF9\u7167", build: () => buildSquareGrid({ radius: 15, cellSize: 1.1 }), radius: 115 },
  tri: { name: "\u7EAF\u4E09\u89D2", note: "1670790425232175108 \u5BF9\u7167", build: () => buildMixedGrid({ radius: 18, hexSize: 0.8, mergeRate: 0, seed: 5 }), radius: 118 }
};

// ../townscaper-web/REACodeRefactoring/src/core/radial-patch.js
var PATCH_TEMPLATES = ["radial", "block", "rhombus", "courtyard"];
function boundaryLoops(grid, removed) {
  const edges = [];
  for (const id of removed) {
    const c = grid.cells[id];
    for (let i = 0; i < c.n; i++) {
      const n = c.edgeNeighbors[i];
      if (n < 0) throw new RangeError("patch reaches grid boundary");
      if (!removed.has(n)) edges.push([c.pts[i], c.pts[(i + 1) % c.n]]);
    }
  }
  const next = /* @__PURE__ */ new Map();
  for (const [a, b] of edges) {
    if (next.has(a.id)) throw new RangeError("patch boundary branches");
    next.set(a.id, b);
  }
  const used = /* @__PURE__ */ new Set(), loops = [];
  for (const [a] of edges) {
    if (used.has(a.id)) continue;
    const loop = [];
    let v = a;
    while (!used.has(v.id)) {
      used.add(v.id);
      loop.push(v);
      v = next.get(v.id);
      if (!v) throw new RangeError("open patch");
    }
    if (v.id !== a.id) throw new RangeError("patch boundary is not a simple loop");
    loops.push(loop);
  }
  return loops;
}
var angOf = (p, x, z) => Math.atan2(p.z - z, p.x - x);
function phaseOf(loop, x, z) {
  const N = loop.length;
  let prev = angOf(loop[0], x, z), sum = prev;
  for (let i = 1; i < N; i++) {
    let a = angOf(loop[i], x, z);
    while (a <= prev) a += 2 * Math.PI;
    sum += a - i * 2 * Math.PI / N;
    prev = a;
  }
  return sum / N;
}
function starShaped(loop, x, z) {
  const N = loop.length, cr = (a, b) => (a.x - x) * (b.z - z) - (a.z - z) * (b.x - x);
  return loop.every((a, i) => cr(a, loop[(i + 1) % N]) > 1e-8);
}
function zipperQuads(A, B, x, z) {
  const unwrap = (P) => {
    let s = 0;
    for (let i2 = 1; i2 < P.length; i2++) if (angOf(P[i2], x, z) < angOf(P[s], x, z)) s = i2;
    const out2 = [];
    let prev = -Infinity;
    for (let k = 0; k <= P.length; k++) {
      const p = P[(s + k) % P.length];
      let a = angOf(p, x, z);
      while (a < prev) a += 2 * Math.PI;
      out2.push({ p, a });
      prev = a;
    }
    return out2;
  };
  const O = unwrap(A), I = unwrap(B);
  const tris = [];
  let i = 0, j = 0;
  while (i < A.length || j < B.length) {
    const outer = j >= B.length || i < A.length && O[i + 1].a <= I[j + 1].a;
    if (outer) {
      tris.push({ pts: [O[i].p, O[i + 1].p, I[j].p], shared: [O[i + 1].p, I[j].p] });
      i++;
    } else {
      tris.push({ pts: [O[i].p, I[j + 1].p, I[j].p], shared: [O[i].p, I[j + 1].p] });
      j++;
    }
  }
  const merge = (t1, t2) => {
    const pts = [.../* @__PURE__ */ new Set([...t1.pts, ...t2.pts])];
    if (pts.length !== 4) return null;
    const cx = pts.reduce((s, p) => s + p.x, 0) / 4, cz = pts.reduce((s, p) => s + p.z, 0) / 4;
    pts.sort((p, q) => Math.atan2(p.z - cz, p.x - cx) - Math.atan2(q.z - cz, q.x - cx));
    const [s0, s1] = t1.shared, a = pts.indexOf(s0), b = pts.indexOf(s1);
    return Math.abs(a - b) === 2 && signedArea(pts) > 1e-8 && isConvex(pts) ? pts : null;
  };
  const T2 = tris.length;
  if (T2 % 2 === 0) for (const off of [0, 1]) {
    const quads = [];
    for (let k = 0; k < T2; k += 2) {
      const q = merge(tris[(k + off) % T2], tris[(k + off + 1) % T2]);
      if (!q) break;
      quads.push(q);
    }
    if (quads.length === T2 / 2) return quads;
  }
  const out = [], used = new Uint8Array(T2);
  for (let k = 0; k < T2; k++) {
    if (used[k]) continue;
    const n = (k + 1) % T2, q = !used[n] && n !== k ? merge(tris[k], tris[n]) : null;
    if (q) {
      out.push(q);
      used[k] = used[n] = 1;
    } else {
      out.push(tris[k].pts.slice());
      used[k] = 1;
    }
  }
  return out;
}
function insertTemplatePatch(grid, { template = "radial", x = 0, z = 0, radius = 3, rings = 2, innerRatio = 0.55, holeRadius = 1.2, angle = 0 } = {}) {
  if (!PATCH_TEMPLATES.includes(template)) throw new RangeError("unknown patch template " + template);
  if (!grid?.cells?.length || ![x, z, radius, innerRatio, holeRadius, angle].every(Number.isFinite) || radius <= 0 || innerRatio < 0.15 || innerRatio > 0.8 || !Number.isInteger(rings) || rings < 1 || rings > 8) throw new RangeError("invalid template patch");
  const holed = template === "courtyard";
  if (holed && !(holeRadius > 0 && holeRadius < radius)) throw new RangeError("courtyard needs 0 < holeRadius < radius");
  const dist = (c) => Math.hypot(c.cx - x, c.cz - z);
  const removed = new Set(grid.cells.filter((c) => dist(c) < radius && (!holed || dist(c) >= holeRadius)).map((c) => c.id));
  const keptHole = holed ? grid.cells.filter((c) => dist(c) < holeRadius).map((c) => c.id) : [];
  if (!removed.size || holed && !keptHole.length) throw new RangeError("empty patch or hole");
  const loops = boundaryLoops(grid, removed).map((l) => signedArea(l) < 0 ? [...l].reverse() : l).sort((a, b) => signedArea(b) - signedArea(a));
  if (loops.length !== (holed ? 2 : 1)) throw new RangeError(holed ? "courtyard needs exactly one hole" : "patch has holes (use template courtyard)");
  const boundary = loops[0], hole = loops[1] ?? null, N = boundary.length;
  if (N < 8 || N % 2 && template === "radial") throw new RangeError("patch needs an even boundary of at least eight edges");
  if (!starShaped(boundary, x, z)) throw new RangeError("patch is not star-shaped");
  if (hole && (hole.length < 3 || !starShaped(hole, x, z))) throw new RangeError("hole must be a star-shaped loop");
  const verts = [], byId = /* @__PURE__ */ new Map(), add = (px, pz, pinned = false) => {
    const v = { id: verts.length, x: px, z: pz, pinned };
    verts.push(v);
    return v;
  }, clone = (p) => {
    if (!byId.has(p.id)) byId.set(p.id, add(p.x, p.z, p.pinned));
    return byId.get(p.id);
  };
  const keptCells = grid.cells.filter((c) => !removed.has(c.id));
  const polys = keptCells.map((c) => {
    const p = c.pts.map(clone);
    if (signedArea(p) < 0) p.reverse();
    return p;
  }), outsideCount = polys.length;
  const minR = Math.min(...boundary.map((p) => Math.hypot(p.x - x, p.z - z)));
  const holeR = hole ? Math.max(...hole.map((p) => Math.hypot(p.x - x, p.z - z))) : 0;
  if (hole && holeR >= minR * 0.9) throw new RangeError("hole too close to the patch boundary");
  const span = hole ? minR - holeR : minR, ringSpacing = hole ? span / (rings + 2) : (minR - minR * innerRatio) / rings;
  const R = hole ? holeR + ringSpacing * 2 : minR * innerRatio, phase = phaseOf(boundary, x, z);
  let target, block = null;
  if (template === "block" || template === "rhombus") {
    const ca = Math.cos(angle), sa = Math.sin(angle), sh = template === "rhombus" ? Math.PI / 3 : Math.PI / 2, e2 = [Math.cos(sh), Math.sin(sh)];
    const lens = boundary.map((p, i) => Math.hypot(boundary[(i + 1) % N].x - p.x, boundary[(i + 1) % N].z - p.z)).sort((p, q) => p - q), edge = lens[N >> 1];
    const halfOf = (a2, b2) => Math.max(Math.hypot(a2 + b2 * e2[0], b2 * e2[1]), Math.hypot(a2 - b2 * e2[0], b2 * e2[1])) / 2;
    let a = Math.max(2, Math.round(R / (halfOf(1, 1) * edge * 0.95))), b = a;
    while (2 * (a + b) > N && a > 1) {
      a--;
      b = a;
    }
    const k = R / halfOf(a, b), R1 = R + (minR - R) * 0.45;
    const P = (u, v) => {
      const lx = (u - a / 2 + (v - b / 2) * e2[0]) * k, lz = (v - b / 2) * e2[1] * k;
      return { u, v, x: x + lx * ca - lz * sa, z: z + lx * sa + lz * ca };
    };
    target = boundary.map((p) => {
      const t = angOf(p, x, z);
      return { x: x + Math.cos(t) * R1, z: z + Math.sin(t) * R1 };
    });
    block = { a, b, P };
  } else if (hole) {
    target = boundary.map((p) => {
      const t = angOf(p, x, z);
      return { x: x + Math.cos(t) * R, z: z + Math.sin(t) * R };
    });
  } else {
    target = boundary.map((_, i) => {
      const t = phase + i * 2 * Math.PI / N;
      return { x: x + Math.cos(t) * R, z: z + Math.sin(t) * R };
    });
  }
  let outer = boundary.map(clone);
  for (let r = 1; r <= rings; r++) {
    const t = r / rings, inner = boundary.map((p, i) => add(p.x * (1 - t) + target[i].x * t, p.z * (1 - t) + target[i].z * t));
    for (let i = 0; i < N; i++) polys.push([outer[i], outer[(i + 1) % N], inner[(i + 1) % N], inner[i]]);
    outer = inner;
  }
  if (template === "radial") {
    const center = add(x, z);
    for (let i = 0; i < N; i += 2) polys.push([center, outer[i], outer[(i + 1) % N], outer[(i + 2) % N]]);
  } else if (block) {
    const { a, b, P } = block, lat = /* @__PURE__ */ new Map();
    const at = (u, v) => {
      const k = u + "," + v;
      if (!lat.has(k)) {
        const q = P(u, v);
        lat.set(k, add(q.x, q.z));
      }
      return lat.get(k);
    };
    const per = [];
    for (let u = 0; u < a; u++) per.push(at(u, 0));
    for (let v = 0; v < b; v++) per.push(at(a, v));
    for (let u = a; u > 0; u--) per.push(at(u, b));
    for (let v = b; v > 0; v--) per.push(at(0, v));
    if (signedArea(per) < 0) per.reverse();
    for (const q of zipperQuads(outer, per, x, z)) polys.push(q);
    for (let v = 0; v < b; v++) for (let u = 0; u < a; u++) polys.push([at(u, v), at(u + 1, v), at(u + 1, v + 1), at(u, v + 1)]);
    block.cells = a * b;
  } else {
    const K = hole.length, R0 = holeR + (R - holeR) * 0.45;
    const hc = hole.map(clone), ring = hole.map((p) => {
      const t = angOf(p, x, z);
      return add(x + Math.cos(t) * R0, z + Math.sin(t) * R0);
    });
    for (let i = 0; i < K; i++) polys.push([ring[i], ring[(i + 1) % K], hc[(i + 1) % K], hc[i]]);
    for (const q of zipperQuads(outer, ring, x, z)) polys.push(q);
  }
  for (const p of polys) {
    if (signedArea(p) < 0) p.reverse();
    if (signedArea(p) < 1e-8 || !isConvex(p)) throw new RangeError("unsafe patch geometry: choose another radius/centre");
  }
  const result = finishGrid(polys, verts, { radius: grid.radius, hexSize: grid.hexSize, kind: grid.kind, triangles: polys.filter((p) => p.length === 3).length });
  const newOf = new Map(keptCells.map((c, i) => [c.id, i]));
  result.sourceCellOf = keptCells.map((c) => c.id).concat(Array(result.cells.length - outsideCount).fill(-1));
  result.patch = { template, x, z, sourceRadius: radius, holeRadius: holed ? holeRadius : 0, rings, innerRadius: R, ringSpacing: +ringSpacing.toFixed(4), minRingRadius: +minR.toFixed(4), holeRingRadius: +holeR.toFixed(4), boundaryIds: boundary.map((p) => clone(p).id), holeBoundaryIds: hole ? hole.map((p) => clone(p).id) : [], holeCellIds: keptHole.map((id) => newOf.get(id)), lattice: block ? [block.a, block.b] : null, cellIds: result.cells.slice(outsideCount).map((c) => c.id), removedCells: removed.size, removedIds: [...removed] };
  return result;
}
function fitTemplatePatch(grid, opts = {}) {
  const r0 = opts.radius ?? 3, h0 = opts.holeRadius ?? r0 * 0.4, x0 = opts.x ?? 0, z0 = opts.z ?? 0;
  let last = null, tries = 0;
  for (const [dx, dz] of [[0, 0], [0.35, 0], [0, 0.35], [-0.35, 0], [0, -0.35]]) for (const f of [1, 0.94, 1.06, 0.88, 1.12, 0.82, 1.18]) for (const rings of [.../* @__PURE__ */ new Set([opts.rings ?? 2, 1, 2, 3])]) {
    tries++;
    try {
      const g = insertTemplatePatch(grid, { ...opts, x: x0 + dx, z: z0 + dz, radius: r0 * f, holeRadius: h0 * f, rings });
      g.patch.tries = tries;
      return g;
    } catch (e) {
      if (!(e instanceof RangeError) || /unknown patch template|invalid template|holeRadius < radius/.test(e.message)) throw e;
      last = e;
    }
  }
  throw last;
}

// ../townscaper-web/REACodeRefactoring/src/core/grid-gems-c06.js
function sprinkleGems(grid, { count = 4, seed = 11, templates = ["courtyard", "radial", "block", "rhombus"], radius = 2.6, margin = 3.2, maxTries = 60 } = {}) {
  if (!Number.isInteger(count) || count < 0 || count > 12) throw new RangeError("gem count 0..12");
  let s = seed >>> 0 || 1;
  const rnd = () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
  const R = Math.max(...grid.cells.map((c) => Math.hypot(c.cx, c.cz)));
  let g = grid;
  const gems = [], rejected = [];
  for (let tries = 0; gems.length < count && tries < maxTries; tries++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * (R - radius - margin), x = Math.cos(a) * d, z = Math.sin(a) * d;
    const template = templates[gems.length % templates.length];
    if (gems.some((q) => Math.hypot(q.x - x, q.z - z) < q.radius + radius + 1.2)) continue;
    try {
      const next = fitTemplatePatch(g, { template, x, z, radius, rings: 2, holeRadius: radius * 0.42, angle: rnd() * Math.PI });
      gems.push({ template, x: next.patch.x, z: next.patch.z, radius, cells: next.cells.length - next.sourceCellOf.filter((id) => id >= 0).length, tries: next.patch.tries });
      g = next;
    } catch (e) {
      if (!(e instanceof RangeError)) throw e;
      rejected.push({ template, x, z, reason: e.message });
    }
  }
  g.gems = gems;
  g.gemRejected = rejected;
  return g;
}

// ../townscaper-web/REACodeRefactoring/src/build/workshopFinishes.js
function mixStyles(w) {
  w.finishes = /* @__PURE__ */ new Map();
  w.mixedStyles = true;
  w.finishAt = (c, h) => c && w.finishes.get(c.id + ":" + h);
}
function historyEntries(meta) {
  const history = meta?.ui?.history;
  return [...history?.undo ?? [], ...history?.redo ?? []].map((e) => e.snapshot);
}
function encodeWorkshop(w, scene, meta) {
  const code = encodeWorld(w, scene, meta);
  if (!w.mixedStyles) return code;
  const styles = [], ids = /* @__PURE__ */ new Map();
  const layers = [w, ...historyEntries(meta)].map((state) => Array.from(state.finishes ?? [], ([key, f]) => {
    if (!ids.has(f.palette)) ids.set(f.palette, styles.push([f.id, f.palette]) - 1);
    return [key, ids.get(f.palette), f.color];
  }));
  const data = { styles, layers, choice: w.styleChoice, base: w.palette?.harbour ? w.palette : null, brush: w.brushPalette };
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return code + "~" + btoa(binary);
}
function decodeWorkshop(code, w) {
  const [raw, extra] = code.split("~");
  const data = extra ? JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(extra), (c) => c.charCodeAt(0)))) : null;
  const layers = data?.layers.map((layer) => new Map(layer.map(([key, i, color]) => {
    const [id, palette] = data.styles[i];
    if (!Array.isArray(palette?.colors) || !palette.colors.length || !Number.isInteger(color)) throw Error("\u5EFA\u7B51\u98CE\u683C\u6570\u636E\u65E0\u6548");
    return [key, { id, palette, color }];
  })));
  const scene = decodeWorld(raw, w);
  mixStyles(w);
  w.brushPalette = data?.brush;
  w.styleChoice = data?.choice;
  if (data?.base?.colors?.length) w.palette = data.base;
  if (layers) [w, ...historyEntries(w.saveMeta)].forEach((state, i) => state.finishes = layers[i] ?? /* @__PURE__ */ new Map());
  return scene;
}

// ../townscaper-web/REACodeRefactoring/src/build/gamePlan.js
function restorePlan(plan) {
  const kind = { ...GRIDS, ...PURE_GRIDS }[plan.gridKind];
  if (plan.v !== 1 || !kind?.build || !Number.isFinite(plan.strength) || plan.strength < 0 || plan.strength > 1) throw Error("\u4E0D\u652F\u6301\u6B64\u65B9\u6848");
  const base = kind.build();
  const grid = decorateCells(plan.gems ? sprinkleGems(base, { count: Math.min(12, plan.gems), seed: plan.seed }) : base);
  sharedRelax(grid)(plan.strength);
  const world = new World(grid), index = buildCellIndex(grid);
  function generate() {
    const scene2 = decodeWorkshop(plan.code, world);
    if (plan.style?.harbour) world.palette = { ...plan.style, colors: world.palette.colors };
    world.season = world.saveMeta?.state?.season ?? "summer";
    world.softTops = plan.softTops ?? scene2 === "terrain";
    world.relaxedLand = plan.relaxedLand ?? scene2 === "terrain";
    world.decks = new Map(plan.decks);
    world.deckAt = (c, h) => c && world.decks.get(c.id + ":" + h);
    return scene2;
  }
  const scene = generate(), wm = new WorldMesh(world, { levelHeight: 0.5 });
  const pack = () => ({ ...plan, code: encodeWorkshop(world, scene, { palette: true, state: world.saveMeta?.state }), decks: Array.from(world.decks) });
  return { world, index, grid, wm, generate, pack, S: 1.5, L: 0.5, style: "builder", name: scene === "terrain" ? "\u6211\u7684\u5730\u5F62" : "\u6211\u7684\u5EFA\u7B51" };
}

// ../townscaper-web/REACodeRefactoring/src/world/editFace.js
function wallEdge(cell, level, point, height, world) {
  const topGap = Math.abs(level * height - point.y);
  let edge = -1, distance = Math.min(1e-4, topGap);
  for (let i = 0; i < cell.pts.length; i++) {
    const a = cell.pts[i], b = cell.pts[(i + 1) % cell.pts.length];
    const dx = b.x - a.x, dz = b.z - a.z;
    const gap = Math.abs(dx * (point.z - a.z) - dz * (point.x - a.x)) / Math.hypot(dx, dz);
    if (gap >= distance) continue;
    const neighbor = world.cells[cell.edgeNeighbors[i]];
    if (neighbor && world.isSolid(neighbor, level)) continue;
    distance = gap;
    edge = i;
  }
  return edge;
}
function editTarget(world, hit, mode) {
  if (mode !== "build" || !(hit?.edge >= 0)) return hit;
  const cell = world.cells[hit.cell.edgeNeighbors[hit.edge]];
  if (!cell || world.isSolid(cell, hit.level)) return null;
  const span = skySpan(world, hit, cell);
  return span ? { cell, level: hit.level, span } : { cell, level: hit.level };
}
function skySpan(world, { cell, level, edge }, first) {
  if (level < 3 || !world.isBuilt(cell, level)) return null;
  const a = cell.pts[edge], b = cell.pts[(edge + 1) % cell.pts.length];
  const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
  let u = b.z - a.z, v = a.x - b.x;
  const len = Math.hypot(u, v);
  if ((x - cell.cx) * u + (z - cell.cz) * v < 0) {
    u = -u;
    v = -v;
  }
  u /= len;
  v /= len;
  const queue = [{ path: [first], forward: 0 }], seen = /* @__PURE__ */ new Set([cell.id, first.id]);
  let best = null;
  for (const { path, forward } of queue) {
    const last = path.at(-1);
    for (const id of last.edgeNeighbors) {
      if (id < 0 || seen.has(id)) continue;
      const c = world.cells[id], dx = c.cx - x, dz = c.cz - z;
      const t = dx * u + dz * v, lateral = Math.abs(dx * v - dz * u);
      if (t <= forward + 0.04 || lateral > 0.68 || t > 5) continue;
      if (world.isSolid(c, level)) {
        if (t < 0.75 || !world.isBuilt(c, level) || cell.edgeNeighbors.includes(id)) continue;
        const score = path.length + 2 * lateral;
        if (!best || score < best.score) best = { path, end: c, score };
      } else if (path.length < 6) {
        seen.add(id);
        queue.push({ path: [...path, c], forward: t });
      }
    }
  }
  return best;
}
function placeSpan(world, hit, color) {
  for (const c of hit.span.path) {
    world.setSolid(c, hit.level, true);
    if (world.color[c.id] < 0) world.color[c.id] = color;
  }
}

// ../townscaper-web/REACodeRefactoring/src/build/editColumn.js
function editColumn(world, hit, mode, color, brush, style2, limit = () => world.heightLimit ?? MAX_LEVEL) {
  const fail = (error) => ({ error });
  const { cell } = hit, top = world.top(cell), level = hit.level || top || 1;
  function baseLevel(c) {
    let lv = 1;
    while (lv <= MAX_LEVEL && world.isRock(c, lv)) lv++;
    return lv;
  }
  function grow(c, lv) {
    const base = baseLevel(c);
    let finish = world.finishAt(c, base);
    if (!finish && lv > base) {
      for (let i = base + 1; i <= world.top(c); i++) {
        if (!world.isBuilt(c, i)) continue;
        finish = world.finishAt(c, i) ?? { id: style2, palette: world.palette, color: Math.max(0, world.color[c.id]) };
        break;
      }
      finish ??= { ...brush, color };
      if (world.isBuilt(c, base)) world.finishes.set(c.id + ":" + base, finish);
    }
    finish ??= { ...brush, color };
    world.finishes.set(c.id + ":" + lv, finish);
    if (lv > base && world.top(c) <= base) world.color[c.id] = finish.color;
  }
  if (mode === "basin") {
    const area = basin(world, cell);
    if (area && !area.h && area.cells.some((c) => limit(c) < 1)) return fail("\u9662\u843D\u8D85\u51FA\u5EFA\u9020\u8FB9\u754C");
    if (area) switchBasin(world, cell);
    if (!area) return fail("\u8BF7\u70B9\u9662\u5185\u6C34\u9762\u6216\u5730\u9762\uFF0C\u56DB\u5468\u987B\u6709\u8FDE\u7EED\u7684\u623F\u5C4B\u56F4\u5408");
    return (area.h ? "\u5DF2\u6062\u590D\u6C34\u9662" : "\u5DF2\u751F\u6210\u82B1\u56ED") + " \xB7 " + area.cells.length + " \u683C";
  }
  if (mode === "deck") {
    if (level < 2 || !world.isBuilt(cell, level)) return fail("\u8BF7\u70B9\u4E8C\u5C42\u4EE5\u4E0A\u7684\u5C4B\u9876\u6216\u4FA7\u5899");
    const side2 = hit.edge >= 0;
    const dest = side2 ? world.neighbor(cell, hit.edge) : cell;
    if (dest && world.allowed && !world.allowed(dest.id)) return fail("\u6E56\u5CB8\u4FDD\u62A4\u533A\u4E0D\u80FD\u5EFA\u9020");
    const h = side2 ? level : world.deckAt(cell, level) && world.deckAt(cell, level) !== "street" ? level + 1 : level;
    if (!dest || h > limit(dest)) return fail("\u5DF2\u5230\u5EFA\u9020\u8FB9\u754C");
    const extend = side2 || h !== level;
    if (extend) {
      if (world.isSolid(dest, h)) return fail("\u8FD9\u4E00\u5C42\u5DF2\u6709\u5EFA\u7B51");
      const source = world.finishAt(dest, 1) ?? world.finishAt(cell, level) ?? { id: style2, palette: world.palette, color: Math.max(0, world.color[cell.id]) };
      world.finishes.set(dest.id + ":" + h, source);
      world.setSolid(dest, h, true);
    }
    world.decks.set(dest.id + ":" + h, extend ? "arcade" : "terrace");
    world.touch();
    return "\u7B2C " + h + " \u5C42 \xB7 " + (extend ? "\u56DE\u5ECA\u5DF2\u63A5\u597D" : "\u5DF2\u6539\u4E3A\u9732\u53F0");
  }
  if (mode === "replace") {
    if (!world.isBuilt(cell, level)) return fail("\u8BF7\u70B9\u5730\u57FA\u6216\u5EFA\u7B51");
    for (let lv = baseLevel(cell); lv <= top; lv++) {
      if (world.isBuilt(cell, lv)) world.finishes.set(cell.id + ":" + lv, { ...brush, color });
    }
    world.touch();
    return (top === baseLevel(cell) ? "\u5DF2\u6307\u5B9A\u5730\u57FA \xB7 " : "\u5DF2\u6362\u6837 \xB7 ") + brush.palette.name + " \xB7 \u53EF\u7EE7\u7EED\u70B9\u9009";
  }
  if (hit.span) {
    if (hit.span.path.some((c) => level > limit(c))) return fail("\u8FDE\u5ECA\u8D85\u51FA\u5EFA\u9020\u8FB9\u754C");
    for (const c of hit.span.path) grow(c, level);
    placeSpan(world, hit, color);
  } else if (mode === "build") {
    const next = world.isSolid(cell, level) ? top + 1 : level;
    if (next > limit(cell)) return fail("\u5DF2\u5230\u6700\u9AD8\u5C42");
    grow(cell, next);
    world.setSolid(cell, next, true);
    return (next === baseLevel(cell) ? "\u5DF2\u94FA\u5730\u57FA" : "\u5DF2\u52A0\u5EFA\u81F3\u7B2C " + next + " \u5C42") + " \xB7 " + world.finishAt(cell, next).palette.name;
  } else if (mode === "erase") {
    if (!top) return fail("\u8FD9\u91CC\u5DF2\u7ECF\u662F\u6C34\u9762");
    const removed = world.isSolid(cell, level) ? level : top;
    world.decks.delete(cell.id + ":" + removed);
    world.finishes.delete(cell.id + ":" + removed);
    world.setSolid(cell, removed, false);
    if (!world.ground(cell)) world.river[cell.id] = 0;
  } else {
    if (!top || !world.topIsBuilt(cell)) return fail("\u8BF7\u9009\u62E9\u623F\u5C4B");
    const old = world.finishAt(cell, level);
    if (level < 2 || !world.isBuilt(cell, level)) return fail("\u8BF7\u70B9\u8981\u5237\u8272\u7684\u5899\u9762");
    world.finishes.set(cell.id + ":" + level, { ...old || { id: style2, palette: world.palette }, color });
    world.touch();
  }
  if (hit.span) {
    return "\u5DF2\u8FDE\u63A5\u7B2C " + level + " \u5C42 \xB7 \u8DE8 " + hit.span.path.length + " \u683C";
  }
  return { erase: "\u5DF2\u62C6\u9664", paint: "\u5DF2\u5237\u8272" }[mode] + " \xB7 \u5F53\u524D " + world.top(cell) + " \u5C42";
}

// ../townscaper-web/REACodeRefactoring/src/build/placePlan.js
function readPlan(plan) {
  if (plan.v !== 2) return restorePlan(plan);
  const grid = parcelGrid(plan.layout), world = new World(grid);
  world.palette = plan.palette ?? harbours[plan.style] ?? PALETTES.town;
  unpackCity("draft", world, plan.code);
  return { world, index: buildCellIndex(grid) };
}
function extent(cells) {
  const xs = cells.map((c) => c.cx), zs = cells.map((c) => c.cz);
  const a = Math.min(...xs), b = Math.max(...xs), d = Math.min(...zs), e = Math.max(...zs);
  return { x: (a + b) / 2, z: (d + e) / 2, w: b - a + 1, h: e - d + 1 };
}
function placePlan(state, plan, { preserveBuildings = false } = {}) {
  const { world: w, maxLevelAt } = state, { world: src, index } = readPlan(plan);
  const lots = w.cells.filter((c) => w.top(c) && maxLevelAt(c) > 0);
  const used = src.cells.filter((c) => src.top(c));
  if (!used.length || !lots.length) throw Error("\u65B9\u6848\u6216\u57CE\u533A\u6CA1\u6709\u53EF\u7528\u5730\u5757");
  const a = extent(used), b = extent(lots), scale = Math.max(a.w / b.w, a.h / b.h);
  const styles = /* @__PURE__ */ new Map(), stamp = Date.now();
  const samples = /* @__PURE__ */ new Map(), original = w.cells.map((c) => w.ground(c)), heights = original.slice();
  for (const c of lots) {
    if (preserveBuildings && (w.plants?.[c.id] || w.top(c) > Math.max(1, w.ground(c)) || w.decks?.has(c.id + ":1") || w.finishes?.has(c.id + ":1") || w.splicedHouses?.has(c.id))) continue;
    const s = index.cellAt(a.x + (c.cx - b.x) * scale, a.z + (c.cz - b.z) * scale);
    if (!s || !src.top(s) || src.river[s.id] || w.river[c.id]) continue;
    const g = src.ground(s), floors = src.top(s) > g ? src.top(s) - g : w.top(c) - heights[c.id];
    if (floors + 1 > maxLevelAt(c) && g) continue;
    samples.set(c.id, s);
    if (g) heights[c.id] = Math.min(g, maxLevelAt(c) - floors);
  }
  const floor = original.slice();
  for (const [id, s] of samples) if (src.ground(s)) floor[id] = 0;
  for (let pass = 0; pass < 12; pass++) {
    let moved = false;
    for (const [id, s] of samples) {
      if (!src.ground(s)) continue;
      for (const n of w.cells[id].edgeNeighbors) {
        const step2 = Math.max(1, Math.abs(original[id] - (original[n] ?? 0)));
        const cap = (heights[n] ?? 0) + step2, min = (floor[n] ?? 0) - step2;
        if (heights[id] > cap) {
          heights[id] = cap;
          moved = true;
        }
        if (floor[id] < min) {
          floor[id] = min;
          moved = true;
        }
      }
    }
    if (!moved) break;
  }
  let changed = 0, skipped = 0, houses = 0, plants = 0;
  for (const c of lots) {
    const s = samples.get(c.id);
    if (!s) {
      skipped++;
      continue;
    }
    const sourceBase = src.ground(s), id = c.id;
    const building = src.top(s) > sourceBase;
    const from = building ? src : w, old = building ? s : c, offset = from.ground(old);
    const rise = Math.max(floor[id], heights[id]), top = rise + from.top(old) - offset;
    if (top > maxLevelAt(c)) {
      skipped++;
      continue;
    }
    const garden = !building && src.plants?.[s.id] && rise > 0 && rise + 2 <= maxLevelAt(c) && offset === 0 && from.top(old) === 1 && !from.decks?.has(id + ":1") && (w.grid.kind === "mixed-v1" || c.lot === 1);
    const solid = garden ? 0 : from.solid[old.id] >> offset << rise;
    const finishes = [], decks = [];
    for (let h = offset + 1; !garden && h <= from.top(old); h++) {
      const key = old.id + ":" + h, k = id + ":" + (rise + h - offset);
      let f = from.finishes?.get(key);
      if (building && from.isBuilt(old, h)) {
        const palette = f?.palette ?? src.palette ?? PALETTES.town;
        if (!styles.has(palette)) styles.set(palette, "style-" + stamp + "-" + styles.size);
        f = { palette, id: styles.get(palette), color: f?.color ?? Math.max(0, src.color[old.id]) };
      }
      if (f) finishes.push([k, f]);
      if (from.decks?.has(key)) decks.push([k, from.decks.get(key)]);
    }
    for (let h = 1; h <= 12; h++) {
      w.finishes.delete(id + ":" + h);
      w.decks.delete(id + ":" + h);
    }
    for (const [k, f] of finishes) w.finishes.set(k, f);
    for (const [k, d] of decks) w.decks.set(k, d);
    w.rock[id] = (1 << rise) - 1;
    w.solid[id] = w.rock[id] | solid;
    if (src.plants) {
      w.plants ??= new Uint16Array(w.cells.length);
      w.plants[id] = garden || !building && top === rise && rise > 0 && rise + 2 <= maxLevelAt(c) ? src.plants[s.id] : 0;
    } else if (building && w.plants) w.plants[id] = 0;
    if (building) w.color[id] = src.color[old.id];
    if (building && src.top(s) > Math.max(1, sourceBase)) houses++;
    if (w.plants?.[id]) plants++;
    changed++;
  }
  if (!changed) throw Error("\u6CA1\u6709\u5339\u914D\u7684\u5730\u5757\uFF0C\u8BF7\u6362\u4E00\u4E2A\u57CE\u533A");
  w.touch();
  return preserveBuildings ? { changed, skipped, houses, plants } : { changed, skipped };
}

// ../townscaper-web/REACodeRefactoring/src/build/archipelago.js
var mixed = 1.36;
var storey = 1.16;
var districts2 = {
  ...Object.fromEntries(Object.keys(parisPlans).map((id) => [id, ["paris", mixed]])),
  "back-left": ["carcassonne", 1.21],
  "back-right": ["karlsruhe", 0.96],
  "front-left": ["bohemia", mixed, { scale: 1.46 }],
  "front-right": ["edinburgh", mixed, { radius: 7, pitch: 0.97, scale: 1.9 }],
  "bay-1": ["jiangnan", mixed, { pitch: 0.56, scale: 0.64, plots: [[-2.9, -2.4], [2.95, -2.95], [-2.9, 3], [2.95, 2.43]] }],
  "bay-2": ["north", mixed, { plots: [[0, 0]], pitch: 1.05 }]
};
function district(id) {
  const [style2, S, plan] = districts2[id], recipe = style2 === "paris" ? id : style2 === "jiangnan" ? "venice" : style2 === "north" ? "morris" : style2;
  const grid = parcelGrid(gridKind(recipe)), world = new World(grid), index = buildCellIndex(grid);
  installTerraces(world);
  world.pinCityLots = true;
  world.relaxedLand = true;
  world.softTops = true;
  world.palette = harbours[style2];
  world.recipe = recipe;
  world.finishes = /* @__PURE__ */ new Map();
  world.finishAt = (cell, level) => world.finishes.get(cell.id + ":" + level);
  function generate() {
    if (!grid.adjust) return populate();
    const amount = grid.relaxation.strength;
    grid.adjust(0);
    try {
      return populate();
    } finally {
      grid.adjust(amount);
    }
  }
  function populate() {
    world.finishes.clear();
    world.decks.clear();
    if (style2 === "paris") {
      world.reset();
      for (const c of world.cells) {
        world.fill(c, c.lot);
        world.color[c.id] = Math.floor(c.id / 4) * 7 % 15;
      }
      return;
    }
    applyRecipe(world, recipe, 11, plan);
    if (style2 === "north" || style2 === "jiangnan") {
      for (const c of world.cells) {
        const h = world.top(c);
        if (style2 === "jiangnan" && h > 3) world.fill(c, 3);
        if (style2 === "north" && h >= 3) world.setSolid(c, Math.min(7, h + 1), true);
      }
      if (style2 === "jiangnan") {
        const towers = [];
        for (const c of world.cells.filter((c2) => c2.n >= 4 && world.top(c2) === 3 && world.isBuilt(c2, 2)).sort((a, b) => b.n - a.n)) {
          if (towers.some((t) => Math.hypot(t.cx - c.cx, t.cz - c.cz) < 3.8)) continue;
          world.fill(c, towers.length === 0 ? 5 : 4);
          towers.push(c);
          if (towers.length === 4) break;
        }
      }
    }
  }
  generate();
  const L = storey / S;
  const wm = new WorldMesh(world, { levelHeight: 0.5 });
  return { style: style2, world, grid, index, S, L, wm, generate, name: parisPlans[id]?.[2] ?? world.palette.name };
}
export {
  WorldMesh as CityWorldMesh,
  buildSettlementLand,
  cityKey,
  district,
  districts2 as districts,
  editColumn,
  editTarget,
  harbours,
  installTerraces,
  lanternLight,
  mountStyles,
  packCity,
  parisPlans,
  placePlan,
  plantMesh,
  readPlan,
  relaxSettlement,
  restorePlan,
  seasons,
  sharedRelax,
  spokes,
  unpackCity,
  wallEdge
};
