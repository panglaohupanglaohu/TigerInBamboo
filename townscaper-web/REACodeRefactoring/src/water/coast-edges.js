/**
 * coast-edges.js — 陆→水的格边枚举（第 57 批 water 组共用，只读 World 位掩码）。
 *
 * 1007587817021636609 / 1007587821220229120 / 1007587825024425984 / 1007587828992266240
 * 这四条是 2018-06-15 同一天同一座小岛的转台屏录，"岸线怎么画"拆成了四种处理：
 *   沙（tideflat）/ 沙嘴 / 玄武岩崖脚冰帘（icefringe）/ 白石灰岩崖上小瀑布（cascades）。
 * 三个模块都要回答同一个问题：哪条格边是"陆地这一侧，外面是水"、这条边上的崖有多高。
 * 这里只读 solid / rock 两个位掩码（与 capabilities/ops.js 同口径），游戏里的 World 副本也能用。
 */
import { traceShoreLoops } from '../core/shore-loops.js';

/** 顶层（最高实心层序号，0 = 水） */
export const topOf = (w, id) => { const m = w.solid[id]; return m === 0 ? 0 : 32 - Math.clz32(m); };
/** 顶层是不是建筑（不是岩石） */
export const topBuilt = (w, id) => { const t = topOf(w, id); return t > 0 && !!w.rock && ((w.rock[id] >> (t - 1)) & 1) === 0; };

/**
 * 所有"陆格的一条边、边外是水或岛外"。
 * @returns {Array<{cell:number,edge:number,a:{x,z,id},b:{x,z,id},mx:number,mz:number,tx:number,tz:number,nx:number,nz:number,len:number,top:number,height:number,built:boolean}>}
 *   (tx,tz) 沿边单位切向 a→b；(nx,nz) 指向水那一侧的单位法线；height = top × levelHeight（崖顶世界高度，水面 y=0）。
 */
export function coastEdges(world, { levelHeight = 0.5 } = {}) {
  const cells = world.grid.cells, out = [];
  for (const c of cells) {
    const t = topOf(world, c.id);
    if (t === 0) continue;
    const n = c.pts.length;
    for (let i = 0; i < n; i++) {
      const nb = c.edgeNeighbors[i];
      if (nb >= 0 && topOf(world, nb) > 0) continue;
      const a = c.pts[i], b = c.pts[(i + 1) % n];
      const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
      if (len < 1e-9) continue;
      const tx = dx / len, tz = dz / len;
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
      // 法线取"背离格心"那一侧 = 水那一侧
      let nx = tz, nz = -tx;
      if ((mx - c.cx) * nx + (mz - c.cz) * nz < 0) { nx = -nx; nz = -nz; }
      out.push({ cell: c.id, edge: i, a, b, mx, mz, tx, tz, nx, nz, len, top: t, height: t * levelHeight, built: topBuilt(world, c.id) });
    }
  }
  return out;
}

/** 崖边：顶层 ≥ minTop 且顶上是岩石（建筑外墙不挂瀑布/冰帘）。 */
export function cliffEdges(world, { minTop = 2, levelHeight = 0.5 } = {}) {
  return coastEdges(world, { levelHeight }).filter((e) => e.top >= minTop && !e.built);
}

/** 按分数取 n 条且彼此隔开 minGap（世界距离），与 ops.pickSpread 同口径但直接用边中点。 */
export function spreadEdges(edges, n, minGap = 2.5, score = (e) => e.top) {
  const out = [];
  for (const e of [...edges].sort((p, q) => score(q) - score(p) || p.cell - q.cell || p.edge - q.edge)) {
    if (out.some((o) => Math.hypot(o.mx - e.mx, o.mz - e.mz) < minGap)) continue;
    out.push(e);
    if (out.length >= n) break;
  }
  return out;
}

/** 确定性 LCG（原模块 cascades/icefringe/tideflat/waterline 共用同一个） */
export function lcg(seed) {
  let s = (seed >>> 0) || 1;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

/**
 * 岸线环：core/shore-loops.traceShoreLoops 的结果再挂上"这条边属于哪个陆格、陆格多高"。
 * 环按陆在左走，每条边的 (nx,nz) 指向水 —— 正好就是原 waterline.ringNormals 的 [dy,-dx] 外法线口径，
 * 所以 offsetRing(ring, +d) 一律往水里扩。
 * @returns {Array<{pts:Array<[number,number]>, ids:number[], cells:number[], tops:number[], normals:Array<[number,number]>}>}
 *   pts[i] 是第 i 条边的起点；cells/tops 按边；normals 按点（相邻两边外法线的平均）。
 */
export function shoreRings(world) {
  const cells = world.grid.cells;
  const isLand = (c) => topOf(world, c.id) > 0;
  const edgeCell = new Map();
  for (const c of cells) {
    if (!isLand(c)) continue;
    for (let i = 0; i < c.pts.length; i++) {
      const a = c.pts[i].id, b = c.pts[(i + 1) % c.pts.length].id;
      edgeCell.set(a < b ? `${a}|${b}` : `${b}|${a}`, c.id);
    }
  }
  const loops = traceShoreLoops(cells, isLand);
  return loops.map((loop) => {
    const pts = loop.map((e) => [e.a.x, e.a.z]);
    const ids = loop.map((e) => e.a.id);
    const cellsOf = loop.map((e) => { const a = e.a.id, b = e.b.id; return edgeCell.get(a < b ? `${a}|${b}` : `${b}|${a}`) ?? -1; });
    const tops = cellsOf.map((c) => (c >= 0 ? topOf(world, c) : 0));
    const n = loop.length;
    const normals = pts.map((_, i) => {
      const p = loop[(i - 1 + n) % n], q = loop[i];
      const x = p.nx + q.nx, z = p.nz + q.nz, l = Math.hypot(x, z) || 1;
      return [x / l, z / l];
    });
    return { pts, ids, cells: cellsOf, tops, normals };
  });
}

/** 三角网累加器：positions(xyz) + colors(rgba 0..1) + indices，给 r57-water-layers 直接建 BufferGeometry。 */
export function meshBuf() {
  const positions = [], colors = [], indices = [];
  return {
    positions, colors, indices,
    /** 加一个点，c 为 0..255 的 [r,g,b]，a 为 0..1 */
    v(x, y, z, c, a = 1) { positions.push(x, y, z); colors.push(c[0] / 255, c[1] / 255, c[2] / 255, a); return positions.length / 3 - 1; },
    tri(a, b, c) { indices.push(a, b, c); },
    quad(a, b, c, d) { indices.push(a, b, c, a, c, d); },
    get vertexCount() { return positions.length / 3; },
    get triangleCount() { return indices.length / 3; },
    toArrays() { return { positions: new Float32Array(positions), colors: new Float32Array(colors), indices: new Uint32Array(indices) }; },
  };
}

/** 水面上的软圆盘（中心 alpha a0 → 边缘 a1），泡沫 / 白扇 / 碎沫共用。rx 沿 (ux,uz)，rz 沿其法向。 */
export function pushDisc(buf, x, y, z, rx, rz, col, a0 = 1, a1 = 0, seg = 12, ux = 1, uz = 0, colEdge = col) {
  const c = buf.v(x, y, z, col, a0);
  const vx = -uz, vz = ux;
  const ring = [];
  for (let i = 0; i < seg; i++) {
    const t = (i / seg) * Math.PI * 2, ca = Math.cos(t), sa = Math.sin(t);
    ring.push(buf.v(x + ux * ca * rx + vx * sa * rz, y, z + uz * ca * rx + vz * sa * rz, colEdge, a1));
  }
  for (let i = 0; i < seg; i++) buf.tri(c, ring[(i + 1) % seg], ring[i]);
}
