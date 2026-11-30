/**
 * r58-terra.js — 第 58 批能力登记（terra 组）。导出 CAPS：[{ meta, match, run? }]，口径见 README.md；纯数据，不 import three。
 *
 *   build.multitile-tower      多格 tile 三维 WFC 楼写进共享 World 的一块地（不清场、遵守 allowed、删悬空）（793545297376972801）
 *   terrain.river-joint-rebuild 保留建筑 / 洞穴 / 活湖的河网联合重建（1769691526924292506 · 1795831296952041691）
 */
import { solveMultitile } from '../build/multitile-wfc.js';
import { multitileIntoWorldLocal } from '../build/multitile-world.js';
import { rebuildRiverNetwork } from '../terrain/river-network.js';
import { top, ground, hasBuilt, editable, pickSpread, nbIds } from './ops.js';

const SIZE = [4, 5, 4];
export const CAPS = [
  {
    meta: { id: 'build.multitile-tower', layer: 'building', kind: '建筑', name: '多格 tile 三维 WFC 楼（拱 / 楼梯 / 大厅整块）', kind2: 'geometry',
      summary: '793545297376972801「I got multi tiles and voxel AO working… Maybe if it was infinitely tall?」：多格构件拆部件、内部面私有标签的 3D WFC 解一栋楼，按格心间距采样落到共享 World 的一块平地上——不清场、只写可编辑格、已有建筑 / 河 / 海列跳过，矮列补岩成平台，写完删连不到地面的块；外观交给共享建筑管线。',
      sources: ['793545297376972801'], targets: '周围两圈都是无建筑、起伏 ≤1 层的平地（彼此隔开）',
      ideas: ['townscaper-web/REACode/src/voxelao.js'], modules: ['src/build/multitile-wfc.js', 'src/build/multitile-world.js'],
      keywords: ['多格', '多格tile', 'multitile', 'WFC', '三维WFC', '拱', '高楼', '塔楼', 'tower', 'voxel AO'], params: { size: { default: SIZE.join('×') } } },
    match(w, ctx = {}) {
      const cells = w.grid.cells, flat = (id) => { const g = ground(w, id); return g >= 1 && top(w, id) === g && !hasBuilt(w, id) && !w.river?.[id] && editable(ctx, id); };
      const cands = [];
      for (const c of cells) {
        if (!flat(c.id)) continue;
        const ring = new Set([c.id]); for (const a of nbIds(c)) { ring.add(a); for (const b of nbIds(cells[a])) ring.add(b); }
        if (ring.size < 9 || ![...ring].every(flat)) continue;
        const gs = [...ring].map((id) => ground(w, id)), g = ground(w, c.id);
        if (Math.max(...gs) - Math.min(...gs) > 1 || g + SIZE[1] + 1 > 12) continue;
        cands.push({ id: `multitile:${c.id}`, cells: [...ring], focus: c.id, score: ring.size - (Math.max(...gs) - Math.min(...gs)), reason: `第 ${c.id} 格周围 ${ring.size} 格平地无建筑，可落一栋 ${SIZE.join('×')} 多格 WFC 楼`, anchor: c.id });
      }
      return pickSpread(cands, cells, 3, 9);
    },
    run(w, { targets, ctx = {} }) {
      const applied = [];
      for (const t of targets) {
        const anchor = w.grid.cells[t.anchor ?? t.focus];
        if (!anchor || !editable(ctx, anchor.id)) continue;
        const res = solveMultitile({ size: SIZE, seed: 1 + (anchor.id % 97) });
        if (!res.ok) continue;
        const r = multitileIntoWorldLocal(res, w, anchor, { allowed: ctx.allowed ?? null });
        if (r.voxels > 0) applied.push(t.id);
      }
      return { applied };
    },
  },
  {
    meta: { id: 'terrain.river-joint-rebuild', layer: 'terrain', kind: '地形', name: '河网联合重建（保留建筑 / 洞穴 / 湖）', kind2: 'geometry',
      summary: '1769691526924292506 · 1795831296952041691：旧河网重建遇到建筑或洞穴直接拒绝；联合重建把建筑格与湖格钉住不动、洞穴顶至少留一格岩，沿出口树从河口往上游定床（上游 ≥ 下游，湖岸 ≥ 水位），河标全部重算。全有或全无：任何要改的格在可编辑范围外就不执行。',
      sources: ['1769691526924292506', '1795831296952041691'], targets: '有河标、且含建筑或洞穴的岛（旧重建会抛错）',
      ideas: ['townscaper-web/REACode/src/depfill.js'], modules: ['src/terrain/river-network.js', 'src/terrain/river-collapse-c09.js', 'src/core/river-network.js'],
      keywords: ['河', '河网', '河道', '重建', '湖', '洞穴', 'river', 'rebuild', 'lake', 'cave'], params: {} },
    match(w) {
      const cells = w.grid.cells.filter((c) => w.river?.[c.id]).map((c) => c.id);
      return cells.length ? [{ id: 'river-joint:all', cells, focus: cells[0], score: cells.length, reason: `${cells.length} 格河标，可在保留建筑 / 洞穴 / 湖的前提下整网重算` }] : [];
    },
    run(w, { targets, ctx = {} }) {
      if (!targets.length) return { applied: [] };
      const snap = { solid: w.solid.slice(), rock: w.rock.slice(), color: w.color.slice(), river: w.river.slice() };
      try { rebuildRiverNetwork(w, { joint: true }); } catch { w.solid.set(snap.solid); w.rock.set(snap.rock); w.color.set(snap.color); w.river.set(snap.river); return { applied: [] }; }
      const n = w.grid.cells.length;
      for (let i = 0; i < n; i++) if ((w.solid[i] !== snap.solid[i] || w.rock[i] !== snap.rock[i] || w.river[i] !== snap.river[i]) && !editable(ctx, i)) {
        w.solid.set(snap.solid); w.rock.set(snap.rock); w.color.set(snap.color); w.river.set(snap.river); w.touch?.(); return { applied: [] };
      }
      return { applied: targets.map((t) => t.id) };
    },
  },
];
