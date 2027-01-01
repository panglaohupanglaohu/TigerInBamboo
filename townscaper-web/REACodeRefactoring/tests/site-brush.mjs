import assert from 'node:assert/strict';
import {GRIDS} from '../src/core/builderGrids.js';
import {World} from '../src/core/world.js';
import {brushAt,drain} from '../src/terrain/siteBrush.js';
import {encodeWorld,decodeWorld} from '../src/world/save.js';

for(const def of Object.values(GRIDS)){
 const w=new World(def.build());
 const centre=w.cells.reduce((a,b)=>Math.hypot(a.cx,a.cz)<Math.hypot(b.cx,b.cz)?a:b);
 const path=[centre];
 for(let i=0;i<5;i++){
   const ns=Array.from(path.at(-1).edgeNeighbors,j=>w.cells[j]);
   path.push(ns.sort((a,b)=>b.cx-a.cx)[0]);
 }
 for(const c of w.cells)w.fill(c,4,{rock:true});
 const begin=()=>({snap:w.snapshot(),edits:new Set()});
 const plant={mode:'pine',plants:true,radius:0,seed:3};
 const brush=(mode,radius=0)=>({mode,radius});
 w.setSolid(centre,5,true);
 const built=w.snapshot();
 for(const b of [plant,brush('hill'),brush('river'),brush('cliff'),brush('beach')]){
   assert.equal(brushAt(w,centre,b,begin()),false);
 }
 brushAt(w,path[1],brush('lower',2),begin());
 assert.equal(w.solid[centre.id],built.solid[centre.id]);
 w.restore(built);w.setSolid(centre,5,false);
 const stroke=begin();
 for(const c of path)brushAt(w,c,brush('hill',2),stroke);
 for(const c of path)assert.equal(w.ground(c),7);
 w.restore(stroke.snap);
 w.fill(path.at(-1),0);
 const river=begin();
 for(const c of path)brushAt(w,c,brush('river'),river);
 drain(w);
 for(const [i,c] of path.slice(0,-1).entries()){
   assert(w.river[c.id]);assert.equal(w.riverFlow.flowTo[c.id],path[i+1].id);
   assert.equal(brushAt(w,c,plant,begin()),false);
 }
 const copy=new World(w.grid);
 decodeWorld(encodeWorld(w,'terrain'),copy);
 assert.deepEqual(copy.riverFlow.flowTo,w.riverFlow.flowTo);
 assert.deepEqual(copy.rock,w.rock);
 w.restore(river.snap);
 brushAt(w,centre,plant,begin());
 const initial=w.plants[centre.id],young=w.snapshot();
 assert.equal(initial&7,1);
 for(let level=1;level<=7;level++){
   const stroke=begin();
   const tool=level===2?{...plant,mode:'mixed'}:plant;
   assert(brushAt(w,centre,tool,stroke));
   assert.equal(brushAt(w,centre,tool,stroke),false);
   assert.equal(w.plants[centre.id],initial+256*level);
 }
 assert.equal(brushAt(w,centre,plant,begin()),false);
 decodeWorld(encodeWorld(w,'terrain'),copy);
 assert.deepEqual(copy.plants,w.plants);
 w.restore(young);
 assert.equal(w.plants[centre.id],initial);
 brushAt(w,centre,brush('beach'),begin());
 assert.equal(w.plants[centre.id],initial);assert.equal(w.ground(centre),1);
 assert(brushAt(w,centre,{...plant,erase:true},begin()));
 assert(brushAt(w,centre,plant,begin()));
 assert(brushAt(w,centre,plant,begin()));
 assert.equal(w.plants[centre.id]>>8,1);
 decodeWorld(encodeWorld(w,'terrain'),copy);
 assert.equal(copy.ground(centre),1);
 assert.equal(copy.plants[centre.id],w.plants[centre.id]);
 assert(brushAt(w,centre,brush('lower'),begin()));
 assert.equal(w.plants[centre.id],0);
 assert.equal(brushAt(w,centre,plant,begin()),false);
 brushAt(w,centre,brush('beach'),begin());
 brushAt(w,centre,brush('grass'),begin());
 assert.equal(w.ground(centre),2);
 brushAt(w,centre,brush('smooth'),begin());
 assert.equal(w.ground(centre),3);
 assert.deepEqual(w.rock,w.solid);
 console.log(def.name,'ok');
}
