import {softCorners} from '../src/terrain/soft-tops.js';
import assert from 'node:assert/strict';
import {district,districts} from '../src/build/archipelago.js';
import {parcelPlan,placePlan} from '../src/build/placePlan.js';
import {GRIDS} from '../src/core/builderGrids.js';
import {World} from '../src/core/world.js';
import {decorateCells} from '../src/core/spatial.js';
import {sharedRelax} from '../src/core/sharedRelax.js';
import {WFCLandBuilder} from '../src/terrain/WFCLandBuilder.js';
import {encodeWorld} from '../src/world/save.js';
import {PALETTES} from '../src/core/palette.js';
import {packCity,unpackCity} from '../src/build/citySave.js';
const g=decorateCells(GRIDS.quad.build());
sharedRelax(g)(.82);
const source=new World(g);source.palette=PALETTES.town;
WFCLandBuilder(source,{seed:7});
const terrain={v:1,code:encodeWorld(source,'terrain',{palette:true}),strength:.82,gridKind:'quad',softTops:true,relaxedLand:true};
const origin=district('bay-1'),building=parcelPlan(origin.world,origin.style);
for(const id of Object.keys(districts)){
 const s=district(id),w=s.world;
 s.maxLevelAt=c=>w.top(c)?12:0;
 const init=packCity(id,w),masks=w.cells.map(c=>w.solid[c.id]>>w.ground(c));
 const initial=w.cells.map(c=>w.ground(c));
 const start=performance.now();
 const hills=placePlan(s,terrain);
 assert(hills.changed>0);
 for(const c of w.cells)for(const n of c.edgeNeighbors){
   const oldStep=Math.abs(initial[c.id]-(initial[n]??0));
   const step=Math.abs(w.ground(c)-(n<0?0:w.ground(w.cells[n])));
   assert(step<=Math.max(1,oldStep),id+' seam '+c.id);
 }
 assert.deepEqual(w.cells.map(c=>w.solid[c.id]>>w.ground(c)),masks);
 assert.notEqual(packCity(id,w),init);
 const base=w.rock.slice(),result=placePlan(s,building);
 assert(result.changed>0);assert.deepEqual(w.rock,base);
 const text=packCity(id,w),copy=district(id);
 unpackCity(id,copy.world,text);assert.equal(packCity(id,copy.world),text);
 const corners=softCorners(copy.world);
 for(const c of copy.world.cells){
   const g=copy.world.ground(c);
   if(g===1||copy.world.top(c)>g)for(const p of c.pts){
     if(corners.has(c.id,p.id))assert.equal(corners.y(c.id,p.id),g*.5,id+' base '+c.id);
   }
 }
 const meshStart=performance.now();
 copy.wm.rebuild();assert(copy.wm.geometry.attributes.position.array.every(Number.isFinite));
 console.log(id,hills.changed,result.changed,{prepareMs:Math.round(meshStart-start),meshMs:Math.round(performance.now()-meshStart)});
}

// Reapply the same terrain with one reserved lot, one channel and a roof
// height limit. Neither the reserved columns nor the source may be edited.
{
 const state=district('bay-2'),w=state.world;
 const lots=w.cells.filter(c=>w.top(c));
 const [reserved,river]=lots;
 w.river[river.id]=1;
 const column=c=>[w.rock[c.id],w.solid[c.id],w.color[c.id],w.river[c.id]];
 const before=[reserved,river].map(column);
 const sourceCopy=JSON.stringify(terrain);
 const limits=w.cells.map(c=>c===reserved?0:w.top(c)+1);
 state.maxLevelAt=c=>limits[c.id];
 placePlan(state,terrain);
 assert.deepEqual([reserved,river].map(column),before);
 assert.equal(JSON.stringify(terrain),sourceCopy);
 for(const c of lots)if(c!==reserved)assert(w.top(c)<=limits[c.id]);
 assert.throws(()=>placePlan(state,{v:0}));
}
