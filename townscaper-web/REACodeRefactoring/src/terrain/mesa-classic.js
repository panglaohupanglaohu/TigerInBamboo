/**
 * mesa-classic.js — 原版 REACode engine/mesa.js 的逐行移植（第 58 批 c1，实跑验证）。
 *
 * 原文（前两段参考片）："mesa plateaus with vertical cliffs, caves bored through the base, and a handful of
 * single-cell houses with steep gable roofs standing on the flat tops"——
 * "a cliff is a column that noise placed, a house is a column you placed."
 *
 * 与 terrain/generate.js 的区别：generate.js 是改过参数（span 归一、海滩、阈值 0.3/0.37、峡谷尺度 0.11）的台地版；
 * 这里一字不改保留原版：域扭曲 fbm(0.2) → 阈值 0.34、偶数层且 ≥2 → 孤立塔 → 两轮去噪点 → ridged 峡谷 → 打洞 → 上色 → 平顶放房子。
 * 作用于任意 R World（网格由调用方给）；原版 Town 的 MAX_HEIGHT = 9，这里用 maxHeight 复现同一截断。
 */
import { fbm, ridged, clamp01, smoothstep, makeRng } from '../core/noise.js';

/** 岩 / 沙 / 苔，原文 "sampled off the reference frames"（MEASURED）。 */
export const MESA_PALETTE = {
  name: 'Mesa',
  colors: [
    '#a7a49d', '#96938d', '#c9b691', '#8d8f62', '#7e8155', '#bbb5a6', '#d4c4a1', '#8f8d88',
    '#aaa79f', '#6f7a55', '#9a999b', '#ded0ae', '#a49f95', '#85837e', '#c2b896', '#5d8ea6',
  ],
};
/** 墙面色槽 / 顶面色槽（原版导出，给描边和分层着色用）。 */
export const WALL_SLOTS = new Set([0, 1, 5, 7, 8, 10, 12, 13]);
export const TOP_SLOTS = new Set([2, 6, 11, 14]);
/** 原版 Town 的柱高上限（REACode src/town.js MAX_HEIGHT = 9）。 */
export const CLASSIC_MAX_HEIGHT = 9;

const nTop = (world, cell, i) => { const id = cell.edgeNeighbors[i]; return id < 0 ? 0 : world.top(world.grid.cells[id]); };
const edgeCount = (cell) => cell.edgeNeighbors.length;

/**
 * 在 world 上生成原版台地岛。radius / hexSize 只用来定噪声归一尺度 span（与原版 buildGrid 同参时逐格一致）。
 * @returns {{houses: Array<{cell, top, spire}>, palette}}
 */
export function generateMesaClassic(world, {
  radius = 19, hexSize = 0.46, seed = 7, maxLevels = 10, towers = 3, caves = 3, houses = 5,
  maxHeight = CLASSIC_MAX_HEIGHT, setPalette = false, rock = true,
} = {}) {
  const cells = world.grid.cells;
  const rng = makeRng(seed);
  const span = radius * hexSize * Math.SQRT2;
  // R：地形列标 rock（原版 Town 无此概念，整场景按地形画）；rock=false 时与原版 Town 一样全是普通体素
  const fill = (cell, h) => world.fill(cell, Math.min(maxHeight, Math.max(0, h | 0)), { rock });

  // ---- 1. 高度场：大块体 + 硬台阶 ----
  const raw = new Float32Array(cells.length);
  for (const cell of cells) {
    const u = cell.cx / span + 0.5, v = cell.cz / span + 0.5;
    // 域扭曲："keeps the outlines from looking like a noise contour"
    const wx = fbm(u * 2.6 + 3.1, v * 2.6 + 8.4, { octaves: 3, freq: 2, seed: seed + 11 });
    const wy = fbm(u * 2.6 + 12.7, v * 2.6 + 1.9, { octaves: 3, freq: 2, seed: seed + 29 });
    const x = u + (wx - 0.5) * 0.2, y = v + (wy - 0.5) * 0.2;
    let e = fbm(x * 1.7, y * 1.7, { octaves: 4, freq: 2.1, gain: 0.52, seed });
    e = e * 0.78 + ridged(x * 2.1, y * 2.1, { octaves: 3, freq: 2.3, seed: seed + 3 }) * 0.22;
    const r = Math.hypot((u - 0.5) * 2, (v - 0.5) * 2) / 0.92;
    raw[cell.id] = clamp01(e * 1.3 - 0.26) * (1 - smoothstep(0.6, 1.02, r));
  }
  // "A mesa is a *thresholded* field"：阈值以下是海，以上直接跳到若干层 → 崖壁垂直
  const level = new Float32Array(cells.length);
  for (const cell of cells) {
    const t = raw[cell.id];
    if (t < 0.34) { level[cell.id] = 0; continue; }
    const step = Math.round(Math.pow((t - 0.34) / 0.66, 0.62) * (maxLevels / 2));
    level[cell.id] = Math.max(2, step * 2);
  }

  // ---- 2. 孤立塔 ----
  for (let n = 0; n < towers; n++) {
    const ang = rng() * Math.PI * 2, dist = (0.18 + rng() * 0.5) * radius;
    const tx = Math.cos(ang) * dist, tz = Math.sin(ang) * dist;
    const rad = 1.1 + rng() * 2.2;
    const top = (maxLevels / 2 + 1 + (rng() < 0.5 ? 1 : 0)) * 2;
    for (const cell of cells) if (Math.hypot(cell.cx - tx, cell.cz - tz) < rad) level[cell.id] = Math.max(level[cell.id], Math.min(top, maxLevels));
  }

  // ---- 3. 去噪点："no one-cell spikes or pits"，两轮 ----
  for (let pass = 0; pass < 2; pass++) {
    const copy = level.slice();
    for (const cell of cells) {
      const h = copy[cell.id];
      if (h === 0) continue;
      let maxN = 0, minN = Infinity;
      for (let i = 0; i < edgeCount(cell); i++) { const nid = cell.edgeNeighbors[i]; if (nid < 0) continue; maxN = Math.max(maxN, copy[nid]); minN = Math.min(minN, copy[nid]); }
      if (minN !== Infinity && maxN - h >= 3) level[cell.id] = maxN - 2;
      if (minN !== Infinity && h - minN >= 3) level[cell.id] = minN + 1;
    }
  }
  // 峡谷："a ridged noise near its zero crossings becomes a canyon"，把一整块切成几座孤丘
  for (const cell of cells) {
    if (level[cell.id] === 0) continue;
    const ch = ridged(cell.cx * 0.42 + 7.3, cell.cz * 0.42 + 2.1, { octaves: 2, freq: 1.5, seed: seed + 91 });
    if (ch < 0.24) level[cell.id] = 0;
    else if (ch < 0.32) level[cell.id] = Math.min(level[cell.id], 2);
  }
  for (const cell of cells) fill(cell, Math.min(maxLevels, level[cell.id]));

  // ---- 4. 底部打洞："the voxel mesher gives the hole a ceiling for free" ----
  const boundary = cells.filter((c) => {
    if (world.top(c) < 3) return false;
    for (let i = 0; i < edgeCount(c); i++) if (nTop(world, c, i) === 0) return true;
    return false;
  });
  for (let n = 0; n < caves && boundary.length; n++) {
    let cur = boundary[(rng() * boundary.length) | 0];
    const carved = new Set();
    for (let step = 0; step < 3; step++) {
      if (!cur || carved.has(cur.id)) break;
      carved.add(cur.id);
      for (let lv = 1; lv <= 2; lv++) world.setSolid(cur, lv, false);
      let best = null, bestScore = -1;
      for (let i = 0; i < edgeCount(cur); i++) {
        const nid = cur.edgeNeighbors[i];
        if (nid < 0) continue;
        const nb = cells[nid];
        if (carved.has(nb.id)) continue;
        const score = world.top(nb) - (world.isSolid(nb, 1) ? 0 : 2);
        if (score > bestScore) { bestScore = score; best = nb; }
      }
      cur = best;
    }
  }

  // ---- 5. 上色：墙冷石、顶暖沙、平顶长苔（苔按低频噪声成片，"dice gives a speckled lawn"） ----
  for (const cell of cells) {
    const h = world.top(cell);
    if (h === 0) { world.color[cell.id] = -1; continue; }
    let drop = 0, flat = true;
    for (let i = 0; i < edgeCount(cell); i++) { const nh = nTop(world, cell, i); drop = Math.max(drop, h - nh); if (nh !== h) flat = false; }
    let slot;
    if (h <= 2) slot = rng() < 0.5 ? 1 : 13;
    else if (flat) {
      const patch = fbm(cell.cx * 0.9 + 40, cell.cz * 0.9 + 12, { octaves: 2, freq: 1.6, seed: seed + 77 });
      slot = patch > 0.56 ? (rng() < 0.5 ? 3 : 4) : (rng() < 0.6 ? 2 : 11);
    } else if (drop >= 2) slot = rng() < 0.6 ? 0 : 5;
    else slot = rng() < 0.5 ? 8 : 12;
    world.color[cell.id] = slot;
  }

  // ---- 6. 平顶上放几栋单格房（彼此隔开 1.9 格，"so each reads as its own building"） ----
  const candidates = cells.filter((c) => {
    const h = world.top(c);
    if (h < 4) return false;
    for (let i = 0; i < edgeCount(c); i++) if (nTop(world, c, i) !== h) return false;
    return true;
  });
  const picks = [], used = new Set();
  for (let n = 0; n < houses * 6 && picks.length < houses; n++) {
    const c = candidates[(rng() * candidates.length) | 0];
    if (!c || used.has(c.id)) continue;
    if (picks.some((p) => Math.hypot(p.cell.cx - c.cx, p.cell.cz - c.cz) < hexSize * 1.9)) continue;
    used.add(c.id);
    picks.push({ cell: c, top: world.top(c), spire: rng() < 0.35 });
  }
  if (setPalette) world.palette = MESA_PALETTE;
  world.touch?.();
  return { houses: picks, palette: MESA_PALETTE };
}
