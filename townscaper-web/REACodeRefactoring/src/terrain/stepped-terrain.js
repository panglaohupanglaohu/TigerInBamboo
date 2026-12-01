/**
 * stepped-terrain.js — 原版 REACode/src/terrainmesh.js 的纯数据移植（第 58 批 c3，实跑验证）：
 * 同一张 quad 格上的"阶梯地形"——一层落差变软坡、两层以上变崖墙。
 *
 *   1447488323845509121 "Properly combine seamless soft slopes with distinct sharp cliffs.
 *     Erosion valid terrain with no local minimums."
 *     恰好差一层 → 玩家走得上去的坡（低格把那条边抬起来接住高格，顶面成为逐角高度的双线性片）；
 *     差两层及以上 → 墙。中间没有过渡，所以坡和崖读起来是两种东西，而不是到处糊成缓坡。
 *   1063115611289645057 "I finally added grass to slopes to make navigability easier to read"
 *     —— 坡面上草、崖面留岩石。
 *
 * 地形就是一个普通体素集：每格一根实心柱（层 1 = 海平面），和房子同一套位掩码。
 *
 * 与 R 现行 src/terrain/soft-tops.js 的区别：soft-tops 在"软连接组"内取各层**均值**当角点高（r55 连续坡），
 * 并排除河/湖/拼接格；本文件保留原版规则——角点高 = 共用该顶点各格期望高度的**最大值**，每格最多抬 +1 层，
 * 墙顶跟着角点走。两套并存：terrainmesh.js 的主地形仍走 soft-tops，这里给原版 A/B 实验与 node 对照用。
 *
 * 本文件不 import three：输出 position/color/aGlow 平铺数组 + surfaceAt；three 包装见 src/world/stepped-terrain-mesh.js。
 */
import { pointInQuad } from '../core/spatial.js';

export const LAND = {
  grass: '#8fae5f',
  grassDark: '#7d9c52',
  grassLit: '#a3bd70',
  rock: '#9a9284',
  rockDark: '#847c70',
  rockLit: '#a9a193',
  cliff: '#8b8377',
  cliffDark: '#736c62',
  sand: '#cabf9d',
  sandDark: '#b8ac8a',
  quay: '#a89f8d',
};

/** '#rrggbb' → 线性 RGB（与 three 开启色彩管理时 new THREE.Color(hex) 同一公式）。 */
export function hexToLinear(h) {
  const n = parseInt(h.slice(1), 16);
  const lin = (c) => (c < 0.04045 ? c * 0.0773993808 : Math.pow(c * 0.9478672986 + 0.0521327014, 2.4));
  return { r: lin(((n >> 16) & 255) / 255), g: lin(((n >> 8) & 255) / 255), b: lin((n & 255) / 255) };
}

export function hash01(n) {
  let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

/**
 * @param {object} o
 * @param {object} [o.town]       有 top(cell) 的体素集（原版 Town / R 的 World 均可）
 * @param {Function} [o.topOf]    直接给 cell → 顶层（优先于 town.top；R 的 World 想只看岩石时传 c => world.ground(c)）
 * @param {object} o.grid         quad 格（cells[].pts 4 点、edgeNeighbors、cx/cz）
 * @param {number} [o.levelHeight]
 * @param {boolean} [o.softSlopes]  false = 每一级都是崖（A/B 开关）
 * @param {Function} [o.color]    hex → {r,g,b}；默认 hexToLinear
 * @returns {{ position:number[], color:number[], glow:number[], surfaceAt:Function, vertY:Map, stats:object }}
 */
export function buildSteppedTerrain({ town = null, topOf = null, grid, levelHeight = 0.5, softSlopes = true, color = hexToLinear }) {
  const t0 = performance.now();
  const L = levelHeight;
  const cells = grid.cells;
  const top = topOf ?? ((c) => town.top(c));

  const C = {};
  for (const k of Object.keys(LAND)) C[k] = color(LAND[k]);

  const pos = [];
  const col = [];
  const glow = [];

  const tri = (a, b, c, colour, shade = 1) => {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (let i = 0; i < 3; i++) { col.push(colour.r * shade, colour.g * shade, colour.b * shade); glow.push(0); }
  };
  /** 四边形，绕序保证法线朝 dir。 */
  const quad = (a, b, c, d, dir, colour, shade = 1) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (dir && nx * dir[0] + ny * dir[1] + nz * dir[2] < 0) {
      tri(a, c, b, colour, shade); tri(a, d, c, colour, shade);
    } else {
      tri(a, b, c, colour, shade); tri(a, c, d, colour, shade);
    }
  };

  const nbrTop = (c, i) => {
    const id = c.edgeNeighbors[i];
    return id < 0 ? 0 : top(cells[id]);
  };

  /* ---- 逐角高度：软坡就在这里 ---------------------------------------------- */
  // 第 i 条边只在落差**恰好一层**时抬到较高的那一侧；更深的落差边不动，由墙去封。
  // 裂缝 bug（原版 2026-10-31 实测）：各格各算角点高 → 同一顶点被算出不同高度（912 个里 84 个冲突，最大差 2 层），
  // 海色从竖缝透出来。修法：高度按**顶点**存，y(v) = 共用该顶点各格角点高的最大值；低格的角最多被抬一层，
  // 所以下面画墙时墙顶跟着角点走，否则抬起的角悬空、墙面和顶面之间又裂一道。
  const cornerY = new Float32Array(4);
  const edgeY = new Float32Array(4);
  const desired = new Float32Array(cells.length * 4);

  for (const cell of cells) {
    const t = top(cell);
    if (!t) continue;
    for (let i = 0; i < 4; i++) {
      const nt = nbrTop(cell, i);
      edgeY[i] = softSlopes && nt === t + 1 ? t + 1 : t;
    }
    for (let j = 0; j < 4; j++) desired[cell.id * 4 + j] = Math.max(edgeY[(j + 3) % 4], edgeY[j]);
  }

  /** 顶点 → 高度（层）。共用顶点的所有格子读到同一个值。 */
  const vertY = new Map();
  for (const cell of cells) {
    const t = top(cell);
    if (!t) continue;
    for (let j = 0; j < 4; j++) {
      const p = cell.pts[j];
      // 每格只允许把角抬到 t+1；不封顶的话紧挨三层塔的低格会被抬成尖刺（原版实测一片三角锥）。
      const y = Math.min(desired[cell.id * 4 + j], t + 1);
      const prev = vertY.get(p);
      if (prev === undefined || y > prev) vertY.set(p, y);
    }
  }
  const yOf = (p) => vertY.get(p) ?? 0;

  let cliffs = 0, slopes = 0, faces = 0;

  for (const cell of cells) {
    const t = top(cell);
    if (!t) continue;

    for (let i = 0; i < 4; i++) {
      const nt = nbrTop(cell, i);
      // 一层落差只有对面是陆地时才是坡；对着水（或格子外沿）仍是码头墙。
      if (nt > 0 && nt < t) {
        if (t - nt === 1 && softSlopes) slopes++;
        else cliffs++;
      } else if (nt === 0) cliffs++;
    }
    for (let j = 0; j < 4; j++) cornerY[j] = yOf(cell.pts[j]);

    // 顶面坡度决定草 / 岩 / 沙
    let lo = Infinity, hi = -Infinity;
    for (let j = 0; j < 4; j++) { lo = Math.min(lo, cornerY[j]); hi = Math.max(hi, cornerY[j]); }
    const spread = hi - lo;
    const h = hash01(cell.id * 131 + 7);

    let face;
    if (t === 1 && spread < 0.25) face = h < 0.5 ? C.sand : C.sandDark;
    else if (spread > 0.2) face = h < 0.45 ? C.grassLit : C.grass;      // 走得上去的坡
    else face = h < 0.38 ? C.grassDark : h < 0.8 ? C.grass : C.grassLit;

    const P = (j, y) => [cell.pts[j].x, y * L, cell.pts[j].z];
    const y0 = cornerY[0], y1 = cornerY[1], y2 = cornerY[2], y3 = cornerY[3];
    quad(P(0, y0), P(1, y1), P(2, y2), P(3, y3), [0, 1, 0], face, 1.0);
    faces++;

    /* ---- 落差超过一层处的崖墙 ------------------------------------------------ */
    // 判据仍是"邻居比我低"（软坡那一侧自己会升上来接住）；墙顶沿两个端点的角点高走。
    // 原版曾改成"这条边上还有没盖住的高度"，结果等高格互相补墙、z-fighting 成虚线黑边。
    for (let i = 0; i < 4; i++) {
      const nt = nbrTop(cell, i);
      if (nt >= t) continue;
      if (nt > 0 && t - nt === 1 && softSlopes) continue;        // 邻居坡上来接住我们
      const yA = cornerY[i], yB = cornerY[(i + 1) % 4];
      const a = [cell.pts[i].x, nt * L, cell.pts[i].z];
      const b = [cell.pts[(i + 1) % 4].x, nt * L, cell.pts[(i + 1) % 4].z];
      const c = [cell.pts[(i + 1) % 4].x, yB * L, cell.pts[(i + 1) % 4].z];
      const d = [cell.pts[i].x, yA * L, cell.pts[i].z];
      const ex = b[0] - a[0], ez = b[2] - a[2];
      let nx = -ez, nz = ex;
      const nl = Math.hypot(nx, nz) || 1;
      nx /= nl; nz /= nl;
      if (nx * ((a[0] + b[0]) / 2 - cell.cx) + nz * ((a[2] + b[2]) / 2 - cell.cz) < 0) { nx = -nx; nz = -nz; }

      // 岩层：每层色调略不同，高崖读成叠石而不是一整面平墙
      const shade = 0.9 + 0.16 * hash01(cell.id * 17 + i * 5 + t);
      const isQuay = nt === 0 && t <= 1;
      const base = isQuay ? C.quay : (h < 0.5 ? C.cliff : C.cliffDark);
      quad(a, b, c, d, [nx, 0, nz], base, shade);
      faces++;
    }
  }

  const box = (cell) => {
    if (cell.minX !== undefined) return cell;
    const xs = cell.pts.map((p) => p.x), zs = cell.pts.map((p) => p.z);
    return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
  };
  /**
   * 世界 XZ → 地面高度（世界单位）。走的是**画出来的那张面**（同样两个三角形、同样角点高），
   * 不是体素列顶 top*L：房子按 top*L 放会在坡边悬空、底下漏海（原版实测 283 px）。
   */
  const surfaceAt = (x, z) => {
    for (const cell of cells) {
      const t = top(cell);
      if (!t) continue;
      const bb = box(cell);
      if (x < bb.minX || x > bb.maxX || z < bb.minZ || z > bb.maxZ) continue;
      if (!pointInQuad(cell.pts, x, z)) continue;
      const p = cell.pts;
      const y0 = yOf(p[0]), y1 = yOf(p[1]), y2 = yOf(p[2]), y3 = yOf(p[3]);
      // 与画面一致：三角形 (0,1,2) + (0,2,3)，XZ 重心坐标插值
      const tri = (ax, az, bx, bz, cx, cz, hA, hB, hC) => {
        const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
        if (Math.abs(d) < 1e-9) return null;
        const wA = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d;
        const wB = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
        const wC = 1 - wA - wB;
        if (wA < -1e-6 || wB < -1e-6 || wC < -1e-6) return null;
        return (hA * wA + hB * wB + hC * wC) * L;
      };
      const a = tri(p[0].x, p[0].z, p[1].x, p[1].z, p[2].x, p[2].z, y0, y1, y2);
      if (a !== null) return a;
      const b = tri(p[0].x, p[0].z, p[2].x, p[2].z, p[3].x, p[3].z, y0, y2, y3);
      if (b !== null) return b;
      return null;
    }
    return null;
  };

  return {
    position: pos, color: col, glow, surfaceAt, vertY,
    stats: { triangles: pos.length / 9, faces, cliffs, slopes, ms: +(performance.now() - t0).toFixed(1) },
  };
}
