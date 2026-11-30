/**
 * terrace-classic.js — 原版 REACode engine/terrain.js（buildTerrain）的逐行移植（第 58 批 c1，实跑验证）。
 *
 * 原文："the *same* irregular quad grid as the town. A cell is a cell — a building is a column you placed"。
 * 流程：域扭曲 fbm(0.22) + ridged 0.2 → 海岸衰减 coast → pow 0.9 量化成 levels 层 → 一轮去坑（max−h ≥ 2 → max−1，就地改）
 * → 按高度/陡度上色（海滩 2/8、崖面 0/1、草顶 3/4/12/5、>3 层平顶 30% 裸岩）。
 * terrain/generate.js 是后来改过的台地版；这里保留原版，供对照与"梯田岛"预设。
 */
import { fbm, ridged, clamp01, smoothstep, makeRng } from '../core/noise.js';

/** 岩 / 草 / 沙，原文 "read off the reference still"（MEASURED）。 */
export const TERRAIN_PALETTE = {
  name: 'Terrain',
  colors: [
    '#c9a183', '#b8906f', '#d8c39c', '#9aa565', '#8b9757', '#78854c', '#cfae8b', '#a8967a',
    '#e0cda8', '#b6a06f', '#6f7d4a', '#c19a76', '#8e9a5a', '#d2b892', '#a58a6b',
  ],
};

const nTop = (world, cell, i) => { const id = cell.edgeNeighbors[i]; return id < 0 ? 0 : world.top(world.grid.cells[id]); };

/**
 * 在 world 上铺原版梯田噪声。radius / hexSize 只定噪声归一尺度 span。
 * @returns {{filled: number, palette}}
 */
export function generateTerracedTerrain(world, {
  radius = 16, hexSize = 0.62, seed = 3, levels = 6, coast = 0.88, setPalette = false, rock = true,
} = {}) {
  const cells = world.grid.cells;
  const rng = makeRng(seed);
  const span = radius * hexSize * Math.SQRT2;

  // ---- 1. 每格中心采噪声 ----
  const raw = new Float32Array(cells.length);
  for (const cell of cells) {
    const u = cell.cx / span + 0.5, v = cell.cz / span + 0.5;
    const wx = fbm(u * 3 + 4.2, v * 3 + 9.7, { octaves: 3, freq: 2, seed: seed + 31 });
    const wy = fbm(u * 3 + 17.1, v * 3 + 2.3, { octaves: 3, freq: 2, seed: seed + 67 });
    const x = u + (wx - 0.5) * 0.22, y = v + (wy - 0.5) * 0.22;
    let e = fbm(x * 1.45, y * 1.45, { octaves: 4, freq: 2.2, gain: 0.5, seed });
    e = e * 0.8 + ridged(x * 2.4, y * 2.4, { octaves: 3, freq: 2.6, seed: seed + 5 }) * 0.2;
    const r = Math.hypot((u - 0.5) * 2, (v - 0.5) * 2) / coast;
    raw[cell.id] = clamp01(e * 1.4 - 0.32) * (1 - smoothstep(0.55, 1.05, r));
  }

  // ---- 2. 量化成离散台阶 ----
  const level = new Float32Array(cells.length);
  for (const cell of cells) level[cell.id] = Math.round(Math.round(Math.pow(raw[cell.id], 0.9) * levels) / levels * levels);
  // 去坑："a cell that sits a whole level below every neighbour is a pit"（原版就地改，顺序敏感）
  for (const cell of cells) {
    const h = level[cell.id];
    let maxN = 0;
    for (let i = 0; i < cell.edgeNeighbors.length; i++) { const nid = cell.edgeNeighbors[i]; if (nid >= 0) maxN = Math.max(maxN, level[nid]); }
    if (maxN - h >= 2) level[cell.id] = maxN - 1;
  }
  // R：地形列标 rock（原版 Town 无此概念）
  for (const cell of cells) world.fill(cell, Math.max(0, Math.min(levels, level[cell.id])), { rock });

  // ---- 3. 按高度与陡度上色 ----
  for (const cell of cells) {
    const h = world.top(cell);
    if (h === 0) continue;
    let drop = 0;
    for (let i = 0; i < cell.edgeNeighbors.length; i++) drop = Math.max(drop, h - nTop(world, cell, i));
    let slot;
    if (h <= 1) slot = rng() < 0.55 ? 2 : 8;              // 海滩
    else if (drop >= 1) slot = rng() < 0.55 ? 0 : 1;      // 崖面
    else slot = [3, 4, 12, 5][(rng() * 4) | 0];           // 平顶草
    if (h > 3 && drop === 0 && rng() < 0.3) slot = 0;     // 裸露山顶
    world.color[cell.id] = slot;
  }
  if (setPalette) world.palette = TERRAIN_PALETTE;
  world.touch?.();
  let filled = 0;
  for (const c of cells) if (world.top(c) > 0) filled++;
  return { filled, palette: TERRAIN_PALETTE };
}
