import assert from 'node:assert/strict';
import {GRIDS} from '../src/core/builderGrids.js';
import {decorateCells} from '../src/core/spatial.js';
import {World} from '../src/core/world.js';
import {sharedRelax} from '../src/core/sharedRelax.js';
import {WFCLandBuilder,districts} from '../src/terrain/WFCLandBuilder.js';
import {settleLand} from '../src/build/settleLand.js';
for(const def of Object.values(GRIDS)){
 const grid=decorateCells(def.build());sharedRelax(grid)(.82);
 const w=new World(grid),r=.73*Math.max(...w.cells.map(c=>Math.hypot(c.cx,c.cz)));
 for(const seed of [0,7,20,72]){
  const report=WFCLandBuilder(w,{plan:'port',seed});
  assert.ok(report.peak<=5&&!report.rivers);
  for(const c of w.cells){
   if(c.cz>.04*r&&Math.abs(c.cx)<r*.29)assert.equal(w.top(c),0,'ship lane');
   if(c.cz>0)assert.ok(w.top(c)<=2,'pier shoulder');
  }
  assert.ok(settleLand(w,'morris',11,true,true)>0);
  for(const c of w.cells)assert.ok(w.top(c)-w.ground(c)<=2);
 }
 WFCLandBuilder(w,{plan:'paris'});
 settleLand(w,'apostles',11,true);
 for(const [name,x,z] of districts)assert.ok(w.cells.some(c=>w.topIsBuilt(c)&&Math.hypot(c.cx-r*x,c.cz-r*z)<4),name);
}
