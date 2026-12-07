/**
 * sphere-stages-still.js — 星球阶段时间线的静层（r65 先静后动拆分，自 sphere-stages.js）。
 * 一个球只算一次：三角面按球极投影半径的插入次序排好、松弛后的空圆违例、Lawson 翻边修复、红 / 绿边。
 * 结果确定、与播放时刻无关；交给动层（sphere-stages-motion.js）的数据全部冻结。
 *
 *   1338825080844021760 "1. Random points 2. Space out the points 3. Triangulate 4. Relax using the triangles"
 *   1338829205157646336 "Delaunay Triangulation on a sphere ... on a Stereographic Projection.
 *                        My points are sorted vertically, which means radially"
 */
import { sphericalDelaunayViolations, flipToDelaunay } from './planet-town.js';

const freezeRows = (rows) => { for (const r of rows) Object.freeze(r); return Object.freeze(rows); };

export const STAGES = Object.freeze([
  { id: 'spacing', label: '1–2 随机点 → 散开' },
  { id: 'triangulate', label: '3 三角化（球极投影平面，按半径插入）' },
  { id: 'relax', label: '4 按三角形松弛' },
  { id: 'repair', label: '+ Delaunay 翻边修复' },
  { id: 'planet', label: '5 星球' },
].map(Object.freeze));

/** Precompute the reveal order and the repair once per sphere. */
export function prepareStages(sphere) {
  const st = sphere.steps;
  if (!st?.spacingFrames || !st?.relaxFrames) throw new RangeError('prepareStages needs buildSphere({history:true})');
  const n = sphere.pts.length, rank = new Int32Array(n).fill(n);
  st.projection.order.forEach((id, r) => { rank[id] = r; });
  const faceRank = sphere.tris.map((t) => Math.max(rank[t[0]], rank[t[1]], rank[t[2]]));
  const reveal = sphere.tris.map((_, i) => i).sort((a, b) => faceRank[a] - faceRank[b] || a - b);
  const bad = sphericalDelaunayViolations(sphere.pts, sphere.tris);
  const fixed = flipToDelaunay(sphere.pts, sphere.tris);
  const key = (a, b) => a < b ? a + ',' + b : b + ',' + a, edges = (T) => { const s = new Set(); for (const [a, b, c] of T) { s.add(key(a, b)); s.add(key(b, c)); s.add(key(c, a)); } return s; };
  const before = edges(sphere.tris), after = edges(fixed.tris);
  const badEdges = [];
  const seen = new Set();
  for (const { tri } of bad) { const t = sphere.tris[tri]; for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) if (!after.has(key(a, b)) && !seen.has(key(a, b))) { seen.add(key(a, b)); badEdges.push([a, b]); } }
  const newEdges = [...after].filter((k) => !before.has(k)).map((k) => k.split(',').map(Number));
  freezeRows(fixed.tris); Object.freeze(fixed);
  return Object.freeze({ reveal: Object.freeze(reveal), faceRank: Object.freeze(faceRank), bad: freezeRows(bad), badEdges: freezeRows(badEdges), newEdges: freezeRows(newEdges), fixed, n });
}
