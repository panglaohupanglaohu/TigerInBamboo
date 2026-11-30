/**
 * r58-c3.js — 第 58 批能力登记（c3 组）。导出 CAPS：[{ meta, match, run? }]，口径见 README.md；纯数据，不 import three。
 * 5 个都是显示层（kind2:'layer'，只读 World，不改体素）；three 实现见 r58-c3-layers.js。
 * 来源是 MODULE-REFACTOR-STATUS.md C 节"只按职责合并、未验证"的原版模块，本批实跑对照后落地。
 */
import { top } from './ops.js';

const land = (w) => w.grid.cells.filter((c) => top(w, c.id) > 0);
const all = (w) => w.grid.cells;
const row = (id, cells, reason, score = cells.length) => (cells.length ? [{ id, cells: cells.map((c) => c.id), focus: cells[0].id, score, reason }] : []);

export const CAPS = [
  {
    meta: { id: 'grid.straight-runs', layer: 'grid', kind: '网格', name: '不规则格上的直线追踪', kind2: 'layer', layer3d: 'c3traceruns',
      summary: '1384958097542819845：在松弛过的 quad 格上，从一格出发每步走"对边"（离入口边最远、且方向与上一步夹角 cos≥0.7）的那格，两头延伸，得到肉眼看来笔直的长线（line 画笔 / 墙沿直线刷用）。橙线贴在格顶面上，只画 ≥4 格的线。不改体素。',
      sources: ['1384958097542819845'], targets: '整张格子',
      ideas: ['townscaper-web/REACode/src/trace.js', 'townscaper-web/REACode/src/scene.js'],
      modules: ['src/core/trace-runs.js', 'src/capabilities/r58-c3-layers.js'],
      keywords: ['直线', '追踪', '对边', '画线', 'line', 'trace', 'straight', '直线画笔'], params: {} },
    match(w) { const r = all(w); return row('traceruns:all', r, `${r.length} 格，可追出对边直线`); },
  },
  {
    meta: { id: 'grid.halfedge-arrows', layer: 'grid', kind: '网格', name: '半边结构风车箭头 + 边界环', kind2: 'layer', layer3d: 'c3halfedge',
      summary: '1458921394855718917 / 1584623053061099520 半边调试视图：在抽样顶点处沿 twin.next 绕一圈，把扇边中点连成带人字箭头的"风车"（黄），边界半边串成闭合环（青）。环全闭合、无非流形边时 report.ok。与 lines.loop-tint（边界环逐环上色）互补：这里看的是逐顶点的 next/twin 走向。不改体素。',
      sources: ['1458921394855718917', '1584623053061099520'], targets: '整张格子',
      ideas: ['townscaper-web/REACode/src/scene.js'],
      modules: ['src/core/halfedge-debug.js', 'src/capabilities/r58-c3-layers.js'],
      keywords: ['半边', 'half edge', 'halfedge', 'twin', 'next', '风车', '边界环', '拓扑'], params: {} },
    match(w) { const r = all(w); return row('halfedge:all', r, `${r.length} 格，可建半边并画风车箭头`); },
  },
  {
    meta: { id: 'grid.mixed-tri-quad', layer: 'grid', kind: '网格', name: '三角 + 四边混合格线框', kind2: 'layer', layer3d: 'c3mixedwire',
      summary: '1447494168448753667：约 45% 的四边形沿 p0–p2 对角线切成两个三角，混合格上同一套半边仍然闭合（mixedTopologyCheck.mixedOk）。绿色半透明线框贴在格顶点高度上。不改体素。',
      sources: ['1447494168448753667'], targets: '整张格子',
      ideas: ['townscaper-web/REACode/src/scene.js'],
      modules: ['src/core/halfedge-debug.js', 'src/capabilities/r58-c3-layers.js'],
      keywords: ['三角', '混合', '三角格', '四边形', 'mixed', 'triangle', 'quad', '线框'], params: {} },
    match(w) { const r = all(w); return row('mixedwire:all', r, `${r.length} 格，可切成三角 / 四边混合格`); },
  },
  {
    meta: { id: 'world.voxel-shell', layer: 'world', kind: '世界', name: '体素壳线框（共享体素空间）', kind2: 'layer', layer3d: 'c3voxelshell',
      summary: '931196707236392960「共享体素空间：画出占用栅格本身」：最下 3 层每个实心体素只画外壳（上方空或任一边邻居缺格），线框盒比格子大 14%、高 L×1.02，第 1 层石色、上面墙色，不做深度测试。不改体素。',
      sources: ['931196707236392960', '926903893866541057'], targets: '最下 3 层实心体素',
      ideas: ['townscaper-web/REACode/src/scene.js'],
      modules: ['src/core/halfedge-debug.js', 'src/capabilities/r58-c3-layers.js'],
      keywords: ['体素', '线框', '壳', '占用', 'voxel', 'shell', 'wireframe', '调试'], params: {} },
    match(w) { const r = land(w); return row('voxelshell:all', r, `${r.length} 格有实心体素，可画外壳线框`); },
  },
  {
    meta: { id: 'terrain.stepped-soft-slopes', layer: 'terrain', kind: '地形', name: '软坡 + 硬崖阶梯地形（原版规则预览）', kind2: 'layer', layer3d: 'c3steppedterrain',
      summary: '1447488323845509121「seamless soft slopes with distinct sharp cliffs」：岩石层恰差一层 → 低格把边抬起成可走的坡（角点高按顶点取最大、每格最多 +1，无裂缝），差两层以上 → 崖墙（墙顶跟角点走、岩层逐层变色）；1063115611289645057 坡面换亮草、贴水一层是沙、对水是码头墙。按原版 terrainmesh 规则重建后悬在岛旁对照，不替换主地形（主地形走 soft-tops 的组均值连续坡）。不改体素。',
      sources: ['1447488323845509121', '1063115611289645057'], targets: '所有岩石柱',
      ideas: ['townscaper-web/REACode/src/terrainmesh.js', 'townscaper-web/REACode/fusion.html'],
      modules: ['src/terrain/stepped-terrain.js', 'src/world/stepped-terrain-mesh.js', 'src/capabilities/r58-c3-layers.js'],
      keywords: ['软坡', '坡', '崖', '阶梯', '台阶', '地形', 'slope', 'cliff', 'stepped', 'terrain'], params: {} },
    match(w) { const r = w.grid.cells.filter((c) => w.rock[c.id]); return row('steppedterrain:all', r, `${r.length} 格岩石柱，可按原版规则做软坡 / 硬崖`); },
  },
];
