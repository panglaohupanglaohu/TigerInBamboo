import assert from 'node:assert/strict';
import {GRIDS} from '../src/core/builderGrids.js';
import {World} from '../src/core/world.js';
import {sharedRelax} from '../src/core/sharedRelax.js';
import {decorateCells} from '../src/core/spatial.js';
import {WFCLandBuilder,landscapes} from '../src/terrain/WFCLandBuilder.js';
import {WFCPlantBuilder,plantable} from '../src/life/WFCPlantBuilder.js';
import {settleLand} from '../src/build/settleLand.js';
import {encodeWorld,decodeWorld,peekGridRadius} from '../src/world/save.js';
import {district,placePlan} from '../src/build/archipelago.js';
import {packCity,unpackCity} from '../src/build/citySave.js';
for(const [gridKind,def] of Object.entries(GRIDS)){
 const grid=decorateCells(def.build());
 sharedRelax(grid)(.82);
 const w=new World(grid);
 for(const plan of Object.keys(landscapes)){
   const report=WFCLandBuilder(w,{plan,seed:7});
   const base=w.snapshot();
   assert(report.grass>0);
   for(const mode of ['mixed','pine','shrub','fir']){
     const counts=WFCPlantBuilder(w,{mode,seed:11,density:60});
     assert.equal(counts.reduce((a,b)=>a+b),report.grass+report.sand);
     assert(w.plants.some(Boolean));
     const prev=w.plants.slice();
     WFCPlantBuilder(w,{mode,seed:11,density:60});assert.deepEqual(w.plants,prev);
     for(const c of w.cells){
       const k=w.plants[c.id]&7;
       if(!k)continue;
       assert(plantable(w,c));
       if(k===1||k===4)for(const n of c.edgeNeighbors)assert([0,2].includes(w.plants[n]&7));
       if(mode==='fir')assert.equal(k,3);
       if(mode==='shrub')assert.equal(k,2);
     }
   }
   WFCPlantBuilder(w);
   const woodland=w.snapshot();
   for(const recipe of ['apostles','morris','oldCity']){
     w.restore(woodland);
     assert(settleLand(w,recipe,11)>0);
     assert.deepEqual(w.rock,base.rock);assert.deepEqual(w.river,base.river);
     for(const c of w.cells)if(w.plants[c.id])assert(plantable(w,c));
   }
   const code=encodeWorld(w,'terrain', {ui:{tool:'build',colorIndex:0,history:{undo:[{snapshot:woodland}],redo:[]}}});
   assert.equal(peekGridRadius(code),grid.radius);
   const copy=new World(grid);decodeWorld(code,copy);
   assert.deepEqual(copy.plants,w.plants);assert.deepEqual(copy.saveMeta.ui.history.undo[0].snapshot.plants,woodland.plants);
   assert.deepEqual(copy.solid,w.solid);
   if(plan==='apostles'){
     const st=district('bay-2');
     st.maxLevelAt=()=>12;
     placePlan(st,{v:1,gridKind,strength:.82,code});
     assert(st.world.plants.some(Boolean));
     const reload=district('bay-2');
     unpackCity('bay-2',reload.world,packCity('bay-2',st.world));
     assert.deepEqual(reload.world.plants,st.world.plants);
   }
   console.log(gridKind,plan,'ok');
 }
}
