import { buildQuadGrid, buildMixedGrid } from '../core/grid.js';
export const GRIDS = {
  quad: { name: '四边形', note: 'Townscaper', build: () => buildQuadGrid({ radius: 14, hexSize: 1.0, relaxPasses:0 }), radius: 14 },
  mixed: { name: '三角 + 方格', note: '第三个项目', build: () => buildMixedGrid({ radius: 22, hexSize: 0.62, relaxPasses:0 }), radius: 22 },
};
