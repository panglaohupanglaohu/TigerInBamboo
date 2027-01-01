import assert from 'node:assert/strict';
import {GRIDS} from '../src/core/builderGrids.js';
import {sharedRelax} from '../src/core/sharedRelax.js';
import {decorateCells,buildCellIndex} from '../src/core/spatial.js';
import {isConvex} from '../src/core/grid.js';
for(const kind of Object.values(GRIDS)){
 const grid=decorateCells(kind.build()),adjust=sharedRelax(grid);
 const points=()=>grid.verts.map(({x,z})=>[x,z]);
 const base=points();
 assert(adjust(.8).moved>0);
 const relaxed=points();
 const index=buildCellIndex(grid);
 for(const c of grid.cells){
   assert(isConvex(c.pts));
   assert.equal(index.cellAt(c.cx,c.cz).id,c.id);
 }
 adjust(0);assert.deepEqual(points(),base);
 adjust(.8);assert.deepEqual(points(),relaxed);
}
