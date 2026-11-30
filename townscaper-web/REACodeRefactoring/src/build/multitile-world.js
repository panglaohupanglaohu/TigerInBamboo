/**
 * 第 56 批 C03 · 793545297376972801（2016-11-01）「I got multi tiles and voxel AO working. Would you play a game that takes
 * place on a building like this? Maybe if it was infinitely tall?」
 * r46/r47 已有多格 3D WFC（multitile-wfc.js）+ 顶点体素 AO + 等轴测 Canvas 页；缺口是「没接进主场景共享 World」和
 * 「构件是体块，缺窗洞 / 栏杆美术模块」。这里把 WFC 解的实心体素写进共享 World 的一块区域（底下垫一层岩台），
 * 之后的建筑外观全部交给共享建筑管线（build/buildings.js：墙、窗、门、拱洞底面、屋顶、栏杆 / 挑台）和共享 AO —— 不另做一套美术。
 *
 * 网格映射：主场景的四边形网格是松弛过的不规则网格，不能按 (i, k) 直接索引。按「相邻格心平均间距」在世界坐标里取样
 * index.cellAt，同一格只认一次（重复取样跳过）；三角 / 混合网格同样能落，只是形状随网格变形。
 */
import { solveMultitile } from './multitile-wfc.js';

/** 相邻格心平均距离（采样步长）。 */
export function meanCellSpacing(world, sample = 200) {
  let s = 0, n = 0;
  for (const c of world.cells.slice(0, sample)) for (const id of c.edgeNeighbors) { if (id < 0) continue; const o = world.cells[id]; s += Math.hypot(o.cx - c.cx, o.cz - c.cz); n++; }
  return n ? s / n : 1;
}

/**
 * 写入：res = solveMultitile 结果；center = 世界坐标中心；baseLevel = WFC 第 0 层落在哪一层（下面 1..baseLevel-1 垫岩台）。
 * 返回 { cells, voxels, skipped（同格重复取样跳过的列数）, columns }。
 */
export function multitileIntoWorld(res, world, index, { center = { x: 0, z: 0 }, baseLevel = 2, clear = true, spacing = null } = {}) {
  if (!res?.ok) throw new Error('multitile solve failed');
  const [W, H, D] = res.size, step = spacing ?? meanCellSpacing(world);
  if (baseLevel + H - 1 > 12) throw new RangeError('too tall for World (MAX_LEVEL 12)');
  if (clear) world.reset();
  const used = new Map(); let voxels = 0, skipped = 0;
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const px = center.x + (x - (W - 1) / 2) * step, pz = center.z + (z - (D - 1) / 2) * step, cell = index.cellAt(px, pz);
    if (!cell || used.has(cell.id)) { skipped++; continue; }
    used.set(cell.id, [x, z]);
    for (let lv = 1; lv < baseLevel; lv++) world.setSolid(cell, lv, true, { rock: true });
    for (let y = 0; y < H; y++) if (res.solid[res.idx(x, y, z)]) { world.setSolid(cell, baseLevel + y, true); voxels++; }
  }
  // 地台外围再垫一圈岩（片子里整栋楼立在一块地台上）
  for (const id of used.keys()) for (const nb of world.cells[id].edgeNeighbors) if (nb >= 0 && !used.has(nb)) { const c = world.cells[nb]; if (!world.isSolid(c, 1)) for (let lv = 1; lv < baseLevel; lv++) world.setSolid(c, lv, true, { rock: true }); }
  world.touch();
  return { cells: used.size, voxels, skipped, columns: W * D, step };
}

/** 一步到位：解 + 写入。 */
export function buildMultitileTower(world, index, { size = [5, 8, 5], seed = 3, center, baseLevel = 2 } = {}) {
  const res = solveMultitile({ size, seed });
  return { res, ...multitileIntoWorld(res, world, index, { center, baseLevel }) };
}

/* ---------------------------------------------------------------------------------------------
 * 第 58 批 terra：接进共享 World 的**局部**写入（793545297376972801）。
 * 旧 multitileIntoWorld 默认 world.reset() 清场、无视可编辑范围、会压在已有建筑上；这里：
 *   · 不清场：只改占地格 + 地台补岩；占地取锚格周围按格心间距采样的最近格（任意松弛网格可用）；
 *   · 遵守 allowed（ctx.allowed[id]===1 才写，含补岩的格）；已有建筑 / 河道 / 海面（地面 0 层）的列跳过；
 *   · 楼底 = 占地列最高岩面 + 1，矮的列补岩到楼底下一层（整栋立在一块平台上）；
 *   · 写完做一次 3D 连通（与 capabilities/verify floatingCount 同口径），
 *     因跳列而断开的新体素整块删掉 → 不新增悬空。拱下 / 挑台下的空洞保持（侧向连着楼体）。
 * ------------------------------------------------------------------------------------------- */
function topRock(world, c) { for (let lv = 12; lv >= 1; lv--) if (world.isRock(c, lv)) return lv; return 0; }
function hasBuiltVoxel(world, c) { for (let lv = 1; lv <= 12; lv++) if (world.isBuilt(c, lv)) return true; return false; }
/** 锚格周围 W×D 的采样占地：返回 [{cell,x,z}]（同格只认一次）。 */
export function multitileFootprint(world, anchor, W, D, { spacing = null } = {}) {
  const step = spacing ?? meanCellSpacing(world), cells = world.cells ?? world.grid.cells;
  const reach = Math.hypot(W, D) * step * .6 + step, near = [], seen = new Set([anchor.id]), q = [anchor];
  for (let h = 0; h < q.length; h++) {
    const c = q[h]; near.push(c);
    for (const id of c.edgeNeighbors) if (id >= 0 && !seen.has(id)) { seen.add(id); const o = cells[id]; if (Math.hypot(o.cx - anchor.cx, o.cz - anchor.cz) <= reach) q.push(o); }
  }
  const used = new Set(), out = [];
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const px = anchor.cx + (x - (W - 1) / 2) * step, pz = anchor.cz + (z - (D - 1) / 2) * step;
    let best = null, bd = step * .6;
    for (const c of near) { const d = Math.hypot(c.cx - px, c.cz - pz); if (d < bd) { bd = d; best = c; } }
    if (best && !used.has(best.id)) { used.add(best.id); out.push({ cell: best, x, z }); }
  }
  return out;
}
export function multitileIntoWorldLocal(res, world, anchor, { allowed = null, spacing = null, color = 7, maxLevel = 12 } = {}) {
  if (!res?.ok) throw new Error('multitile solve failed');
  const [W, H, D] = res.size, cells = world.cells ?? world.grid.cells;
  const ok = (c) => !allowed || allowed[c.id] === 1;
  const foot = multitileFootprint(world, anchor, W, D, { spacing });
  const cols = [], skip = { locked: 0, built: 0, water: 0, river: 0 };
  for (const f of foot) {
    const c = f.cell, g = topRock(world, c);
    if (!ok(c)) skip.locked++; else if (hasBuiltVoxel(world, c)) skip.built++; else if (world.river?.[c.id]) skip.river++; else if (g < 1) skip.water++;
    else cols.push({ ...f, g });
  }
  if (!cols.length) return { cells: 0, voxels: 0, pruned: 0, base: 0, skip, footprint: foot.length, written: [] };
  const base = Math.max(...cols.map((f) => f.g)) + 1;
  if (base + H - 1 > maxLevel) return { cells: 0, voxels: 0, pruned: 0, base, skip: { ...skip, tooTall: cols.length }, footprint: foot.length, written: [] };
  const snap = { solid: world.solid.slice(), rock: world.rock.slice(), color: world.color.slice() };
  const written = new Map();   // cellId → Set(levels)
  for (const f of cols) {
    const c = f.cell;
    for (let lv = f.g + 1; lv < base; lv++) world.setSolid(c, lv, true, { rock: true });
    for (let y = 0; y < H; y++) if (res.solid[res.idx(f.x, y, f.z)]) { world.setSolid(c, base + y, true); (written.get(c.id) ?? written.set(c.id, new Set()).get(c.id)).add(base + y); }
    if (written.has(c.id)) world.color[c.id] = color;
  }
  // 3D 连通（第 1 层出发，上下 + 同层邻格）——删掉连不到地面的新体素
  const seen = new Set(), q = [], key = (id, lv) => id * 16 + lv;
  for (const c of cells) if (world.isSolid(c, 1)) { seen.add(key(c.id, 1)); q.push([c.id, 1]); }
  for (let h = 0; h < q.length; h++) {
    const [id, lv] = q[h];
    for (const [nid, nlv] of [[id, lv + 1], [id, lv - 1], ...cells[id].edgeNeighbors.filter((n) => n >= 0).map((n) => [n, lv])]) {
      if (nlv < 1 || nlv > 12 || !world.isSolid(cells[nid], nlv) || seen.has(key(nid, nlv))) continue;
      seen.add(key(nid, nlv)); q.push([nid, nlv]);
    }
  }
  let voxels = 0, pruned = 0;
  for (const [id, lvs] of written) for (const lv of lvs) { if (seen.has(key(id, lv))) voxels++; else { world.setSolid(cells[id], lv, false); lvs.delete(lv); pruned++; } }
  for (const [id, lvs] of written) if (!lvs.size) { world.color[id] = snap.color[id]; written.delete(id); }
  if (!voxels) { world.solid.set(snap.solid); world.rock.set(snap.rock); world.color.set(snap.color); }
  world.touch();
  return { cells: written.size, voxels, pruned, base, skip, footprint: foot.length, written: [...written.keys()] };
}
