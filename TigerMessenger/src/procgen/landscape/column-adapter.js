import {bankGrowth,constrain} from './shore-growth.js';
import { auditShoreColumns } from './shore-columns.js';
import { shoreRing } from './shore-ring.js';
import { decorateCells, buildCellIndex } from '../../vendor/townscaper-rea-refactoring/src/core/spatial.js';

export const columnAdapter = {
  id: 'shore-columns',

  catalog() {
    return [
      {
        id: 'shore.locate', reads:['shore','columns'], writes:['address'],
        name: '岸点与存档列核对',
        line: 'grid',
        executable: true,
        implementation: 'src/procgen/landscape/shore-columns.js'
      },
      {
        id: 'shore.neighbors', reads:['address'], writes:['ring'],
        name: '共边邻格筛查',
        line: 'shore',
        executable: true,
        implementation: 'src/procgen/landscape/shore-ring.js',
        requires: ['shore.locate'],
        params: { depth: { type: 'choice', options: [1, 2, 3, 4], default: 3 } }
      },
      {id:'shore.grow',name:'坡湿元胞演替',line:'shore',executable:true,
       reads:['ring','samples'],writes:['growth'],requires:['shore.neighbors'],
       params:{rounds:{type:'choice',options:[0,1,2,3,4],default:2}},
       implementation:'src/procgen/landscape/shore-growth.js#bankGrowth'},
      {id:'shore.fit',name:'岸带 WFC 邻接',line:'shore',executable:true,
       reads:['growth','ring'],writes:['cover'],requires:['shore.grow'],
       implementation:'src/procgen/landscape/shore-growth.js#constrain'}
    ];
  },

  scan(input) {
    return { points: input.points.length - 1, columns: input.cells.length };
  },

  execute(input, steps, emit) {
    for (const c of input.cells) {
      if (!c || typeof c.allowed !== 'boolean' || !Array.isArray(c.pts) || c.pts.length === 0)
        throw new Error(`invalid cell: ${c?.id ?? '?'}`);
    }

    const grid = decorateCells({ cells: input.cells });
    const index = buildCellIndex(grid);
    const params = {
      grid, index,
      scale: input.scale,
      world: input.world,
      restored: input.restored,
      allowed: c => c.allowed
    };

    let town = null, growth;
    const report = [];
    const seen = new Set();

    for (const step of steps) {
      if (seen.has(step.id)) throw new Error(`duplicate step: ${step.id}`);
      seen.add(step.id);
      emit(step.id);

      if (step.id === 'shore.locate') {
        town = auditShoreColumns(input.points, params);
        report.push({ id: step.id, status: 'applied', count: town.mapped });
      } else if (step.id === 'shore.neighbors') {
        if (!town || town.mapped <= 0) throw new Error('shore.locate must run first with mapped > 0');
        town.ring = shoreRing(input.points, params, step.params?.depth ?? 3);
        report.push({ id: step.id, status: 'applied', count: town.ring.polygons.length });
      } else if(step.id==='shore.grow'){
        if(!Array.isArray(input.samples))throw Error('缺少坡度与汇流采样');
        growth=bankGrowth(town.ring,input.samples,step.params.rounds);
        report.push({id:step.id,status:'applied',count:growth.alive.filter(Boolean).length});
      } else if(step.id==='shore.fit'){
        const result=constrain(town.ring,growth);
        report.push({id:step.id,status:'applied',count:result.tree+result.shrub});
      } else {
        throw new Error(`unknown step: ${step.id}`);
      }
    }

    return { town, report };
  }
};
