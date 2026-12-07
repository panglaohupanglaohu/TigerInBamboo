/**
 * jagged-grass.js — 锯齿边草地片：草地区域的外缘每条边细分成一排三角草齿，齿尖朝外伸出边缘（P4 原创重构，纯函数、确定性）。
 *
 * 依据 777501038274281472 / 777596437534240768（2016-09-18，artifacts/coverage/<id>-review.md + 抽帧 0 / 44）：
 *   三栋手绘橙木屋立在一块亮绿色草地片上，草地片是「带锯齿边的长方形」—— 边缘一圈参差的小三角齿，
 *   齿长不一、间距大致均匀，片子转台时齿形不跳（齿是几何 / 贴图上固定的，不是每帧随机）。
 * REACode 只读参考：REACode 没有锯齿草片的对应文件；src/grassplot.js（连通草格并成一块、外圈压路缘 + 描线）是最近的相邻做法，src/mipcustom.js 与本片同日同批；
 * 原作资产是手绘贴图，这里改成按网格边生成的几何齿：
 *   grassBoundary  草格集合 → 外缘边（邻格更低 / 是水 / 在网格外），附带指向格外的法线；
 *   jaggedTeeth    每条外缘边按 tooth 长度细分，每段一枚三角齿，齿尖 = 段中点 + 法线·depth·(0.55..1)（按两端顶点 id + 段号哈希，
 *                  与边的走向无关 → 相邻两格共享的边、正反遍历都出同一排齿）。
 * 坐标：xz 平面，y 由调用方给（齿与该格顶面同高）。
 */

/** 确定性哈希 → [0,1)（与边方向无关：调用方传入有序的顶点 id）。 */
function hash01(a, b, c) {
  let h = (Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0; h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export const GRASS_STYLE = { tooth: 0.11, depth: 0.075, minK: 0.55, color: '#7fcf5f', edge: '#5aa845' };

/**
 * 外缘边：cells[i].pts（第 e 条边 = pts[e]→pts[e+1]）/ edgeNeighbors；isGrass(id) 判草格，heightOf(id) 给顶面高，邻格更低或不存在即外缘。
 * @returns {{cell, a:{id,x,z}, b:{id,x,z}, nx, nz}[]}
 */
export function grassBoundary(cells, isGrass, heightOf = () => 0) {
  const out = [];
  for (const c of cells) {
    if (!isGrass(c.id)) continue;
    const h = heightOf(c.id);
    for (let e = 0; e < c.n; e++) {
      const nb = c.edgeNeighbors[e];
      if (nb >= 0 && heightOf(nb) >= h) continue;   // 同高或更高的邻格（草或楼脚）不出齿，只在台地落差 / 岸边出
      const a = c.pts[e], b = c.pts[(e + 1) % c.n], mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
      let nx = b.z - a.z, nz = -(b.x - a.x); const len = Math.hypot(nx, nz) || 1; nx /= len; nz /= len;
      if (nx * (mx - c.cx) + nz * (mz - c.cz) < 0) { nx = -nx; nz = -nz; }
      out.push({ cell: c.id, a, b, nx, nz });
    }
  }
  return out;
}

/**
 * 每条外缘边一排三角齿：返回 [{ base0:[x,z], base1:[x,z], tip:[x,z], depth, edge }]。
 * 段数 = ceil(边长 / tooth)；齿深 = depth·(minK + (1−minK)·hash(lo, hi, 段号))，lo/hi 为两端顶点 id 的小 / 大，段号沿 lo→hi 数。
 */
export function jaggedTeeth(boundary, { tooth = GRASS_STYLE.tooth, depth = GRASS_STYLE.depth, minK = GRASS_STYLE.minK } = {}) {
  const teeth = [];
  boundary.forEach((E, ei) => {
    const flip = E.a.id > E.b.id, P = flip ? E.b : E.a, Q = flip ? E.a : E.b;
    const len = Math.hypot(Q.x - P.x, Q.z - P.z), k = Math.max(1, Math.ceil(len / tooth - 1e-9));
    for (let s = 0; s < k; s++) {
      const t0 = s / k, t1 = (s + 1) / k, tm = (t0 + t1) / 2, d = depth * (minK + (1 - minK) * hash01(P.id, Q.id, s));
      const at = (t) => [P.x + (Q.x - P.x) * t, P.z + (Q.z - P.z) * t], m = at(tm);
      teeth.push({ base0: at(t0), base1: at(t1), tip: [m[0] + E.nx * d, m[1] + E.nz * d], depth: d, edge: ei });
    }
  });
  return teeth;
}

/** 便捷：直接从格集合出齿。 */
export const grassTeeth = (cells, isGrass, heightOf, opts) => jaggedTeeth(grassBoundary(cells, isGrass, heightOf), opts);
