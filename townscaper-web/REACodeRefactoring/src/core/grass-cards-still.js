/* 第 58 批（c2）：原版 REACode/src/grasscards.js 的逐行移植（实跑验证：tests/r58-grasscards.mjs 与原版逐值对照）。
 * 算法、MEASURED 常量与原注释保持不变；R 中调用方见文件末尾导出。 */
/**
 * grasscards.js — 草卡片：把"细节频率"抬高一个数量级的那个做法。
 *
 * 1590669875869286400  "An early look at grass billboards. I really like how they add a
 *   completely new kind of shape and detail frequency."
 *
 * 1707490274425884929  "I added back the lil' shrubbery at the edges of things for like the 3rd time"
 *
 * ---- 画面观察（两张 24 帧总览，640²；把悬崖顶放大看） ----
 *   · 草不是铺满的，是**成丛**的：每一丛 5–12 片小卡，丛与丛之间留出裸地；
 *   · 边缘比中间密得多：台地边沿、崖肩、坡脚上都长，平台正中间反而是空的 ——
 *     这就是 1707490274425884929 说的 "at the edges of things"；
 *   · 卡片很窄很高（宽高比 ≈ 1:3），侧看会变薄到几乎消失，但不闪 ——
 *     所以是"按视角调 alpha"，不是"按视角剔除"（那条做法在 1205420678859632640 里写过）；
 *   · 颜色比地面亮一档、饱和一档，形状是**新的一档频率**：地面是中频色块，
 *     卡片是高频竖条，两者叠起来就有了"近看很细、远看很平"的读法。
 *
 * 先静后动：本文件是静层——只做**摆放**（卡片几何参数与布点），按种子确定、与时间无关，交给动层的卡片全部冻结；
 * 视角 alpha 与风摆在动层 grass-cards-motion.js，合成器 grass-cards.js 保持原导出。不做几何细分（卡片是四边形，两三角）。
 * 贴图坐标那半截接 `src/quadtex.js`：每片卡片给一次随机偏移，别让二十片长得一模一样
 * （1015149712469524480 的读法，上一轮已落地）。
 */

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(x, y, seed) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 点是否在多边形内（与 src/town.js 的 pointInQuad 同一套判据，这里不 import 免得循环依赖）。 */
export function pointInPoly(pts, x, z) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i];
    const b = pts[j];
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

/**
 * 每格"边上有落差"的边数 / 是否临水。
 * 这是 1707490274425884929 那句 "at the edges of things" 的判定：
 * 边 = 有邻居但邻居更矮，或者根本没有邻居（岛缘）。
 */
export function edgeInfo(town, grid) {
  const out = new Map();
  for (const cell of grid.cells) {
    const top = town.top(cell);
    const nbr = cell.edgeNeighbors || cell.nbr;
    if (!top || !nbr) continue;
    let drop = 0;
    let open = 0;
    for (let i = 0; i < nbr.length; i++) {
      const j = nbr[i];
      if (j < 0 || j === undefined) { open++; continue; }
      const nt = town.top(grid.cells[j]);
      if (nt < top) drop++;
    }
    out.set(cell.id, { top, drop, open, edge: drop + open });
  }
  return out;
}

/**
 * 摆卡片。两种来源：
 *   1. 沿边撒 —— 边上的卡（灌木 + 高草），概率 `edgeBias`
 *   2. 面内撒 —— 平台中间的矮草，概率 `innerBias`，但只长在"离边 ≥ 1 格"的格子上
 *
 * 之所以分成两种而不是一套均匀撒点：片子里边缘明显密、中间明显空，
 * 均匀撒出来是"草坪"，不是"野草"。
 */
export function planGrassCards(town, grid, {
  levelHeight = 1,
  seed = 1590669,
  perEdge = 4,
  perInner = 2,
  edgeBias = 0.85,
  innerBias = 0.35,
  bladeHeight = 0.34,
  bladeWidth = 0.11,
  shrubScale = 0.55,
} = {}) {
  const rnd = mulberry32(seed);
  const info = edgeInfo(town, grid);
  const cards = [];
  let cellsWithCards = 0;

  for (const cell of grid.cells) {
    const e = info.get(cell.id);
    if (!e) continue;
    const y = e.top * levelHeight;
    const pts = cell.pts;
    let n = 0;

    // 1) 沿边：每条"有落差/临空"的边撒 perEdge 张，位置贴着边线往内缩一点点
    const nbr = cell.edgeNeighbors || cell.nbr;
    for (let i = 0; i < pts.length; i++) {
      const j = nbr[i];
      const isEdge = j < 0 || j === undefined || town.top(grid.cells[j]) < e.top;
      if (!isEdge) continue;
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      for (let k = 0; k < perEdge; k++) {
        if (rnd() > edgeBias) continue;
        const f = 0.12 + 0.76 * ((k + rnd()) / perEdge);
        // 朝向 = 边线切线（草沿边生长，不是随机朝）→ 相机沿边看过去时才会变薄，
        // 随机会把这一信息平均掉：第一版就是这么写成随机的，俯仰角 10°~90° 的均值全是 0.83
        const tangent = Math.atan2(b.z - a.z, b.x - a.x);
        const px = a.x + (b.x - a.x) * f;
        const pz = a.z + (b.z - a.z) * f;
        // 往格内缩 8%~22%，避免卡片一半悬在崖外
        const inx = (cell.cx !== undefined ? cell.cx : (pts[0].x + pts[2].x) / 2) - px;
        const inz = (cell.cz !== undefined ? cell.cz : (pts[0].z + pts[2].z) / 2) - pz;
        const il = Math.hypot(inx, inz) || 1;
        const inset = 0.08 + 0.14 * rnd();
        cards.push(Object.freeze({
          x: px + (inx / il) * inset,
          z: pz + (inz / il) * inset,
          y,
          h: bladeHeight * (0.55 + 0.75 * rnd()),
          w: bladeWidth * (0.7 + 0.6 * rnd()),
          rot: tangent + (rnd() - 0.5) * 0.6,
          phase: rnd() * Math.PI * 2,
          kind: rnd() < 0.45 ? 'shrub' : 'blade',
          scale: rnd() < 0.45 ? shrubScale * (0.75 + 0.5 * rnd()) : 1,
          uv: Object.freeze([rnd(), rnd()]),
          cell: cell.id,
        }));
        n++;
      }
    }

    // 2) 面内：只有"完全不长在边上"的格子才撒矮草
    if (e.edge === 0 && rnd() < innerBias) {
      for (let k = 0; k < perInner; k++) {
        let px = 0;
        let pz = 0;
        // 拒绝采样：落在格子外就重抽（最多 8 次）
        for (let tries = 0; tries < 8; tries++) {
          px = cell.cx + (rnd() - 0.5) * 0.8;
          pz = cell.cz + (rnd() - 0.5) * 0.8;
          if (pointInPoly(pts, px, pz)) break;
        }
        cards.push(Object.freeze({
          x: px, z: pz, y,
          h: bladeHeight * 0.62 * (0.7 + 0.6 * rnd()),
          w: bladeWidth * 0.85,
          rot: rnd() * Math.PI,
          phase: rnd() * Math.PI * 2,
          kind: 'blade',
          scale: 1,
          uv: Object.freeze([rnd(), rnd()]),
          cell: cell.id,
        }));
        n++;
      }
    }
    if (n) cellsWithCards++;
  }

  const byKind = { blade: 0, shrub: 0 };
  let area = 0;
  for (const c of cards) { byKind[c.kind]++; area += c.w * c.h * (c.kind === 'shrub' ? c.scale : 1); }
  const groundArea = [...info.values()].reduce((s, e) => s + 1, 0) * 0.18; // 每格约 0.18 世界面积（四边形的粗估）
  return Object.freeze({
    cards: Object.freeze(cards),
    stats: Object.freeze({
      cards: cards.length,
      blade: byKind.blade,
      shrub: byKind.shrub,
      cells: info.size,
      cellsWithCards,
      cellCoverage: info.size ? cellsWithCards / info.size : 0,
      cardArea: area,
      groundArea,
    }),
  });
}
