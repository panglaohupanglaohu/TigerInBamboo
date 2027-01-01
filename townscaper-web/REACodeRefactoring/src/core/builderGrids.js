import { buildQuadGrid, buildMixedGrid } from '../core/grid.js';
export const GRIDS = {
  quad: { name: '四边形', note: 'Townscaper', build: () => buildQuadGrid({ radius: 14, hexSize: 1.0, relaxPasses:0 }), radius: 14 },
  mixed: { name: '三角 + 方格', note: '第三个项目', build: () => buildMixedGrid({ radius: 22, hexSize: 0.62, relaxPasses:0 }), radius: 22 },
};

// Keep the original radii for shared links and drafts. Paris needs more cells
// across the same chart so that streets do not consume whole city blocks.
export const PARIS_GRIDS = {
  parisQuad: {name:'巴黎大图 · 四边形',radius:21,build:()=>buildQuadGrid({radius:21,hexSize:1,relaxPasses:0})},
  parisMixed: {name:'巴黎大图 · 三角 + 方格',radius:33,build:()=>buildMixedGrid({radius:33,hexSize:.62,relaxPasses:0})},
};
