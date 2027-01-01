import assert from 'node:assert/strict';
import {district} from '../src/build/archipelago.js';
const {world:w,wm}=district('bay-2');
const render=()=>{wm.rebuild();return wm.build};
const clear=()=>{w.reset();w.finishes.clear();w.decks.clear();w.recipe='morris'};
const original=render();
assert(original.details.entries.length && original.details.stairs.length);
const radius=c=>Math.hypot(c.cx,c.cz);
for(const n of [6,4,3]){
 clear();
 const c=w.cells.filter(c=>c.n===n).sort((a,b)=>radius(a)-radius(b))[0];
 const a=w.neighbor(c,0),b=w.neighbor(c,n/2|0);
 w.fill(c,1);w.setSolid(c,4,true);
 const steel=render().steel;
 assert(steel.blocks>0);
 w.fill(a,3);
 assert.equal(render().details.half.length,1);
 if(n!==3){
   w.fill(b,3);
   assert.equal(render().archCount,1);
   w.fill(b,0);
   assert.equal(render().details.half.length,1);
 }
 w.fill(c,2);w.fill(b,2);render();
 assert.equal(w.deckAt(c,2),'terrace');
 assert.equal(w.decks.size,0);
 w.fill(a,1);render();
 assert(!w.deckAt(c,2));
}
clear();
const inside=w.cells.filter(c=>radius(c)<3.5);
for(const c of inside)w.fill(c,1);
const ring=new Set();
for(const c of inside)for(const id of c.edgeNeighbors)if(id>=0&&!w.top(w.cells[id])){
 ring.add(w.cells[id]);w.fill(w.cells[id],2);
}
const garden=render().yardWalls;
assert(garden.walls && garden.gates);
const gap=[...ring].find(c=>Array.from(c.edgeNeighbors).some(id=>!w.top(w.cells[id])));
w.fill(gap,0);
assert.equal(render().yardCells.size,0);
console.log('street details OK',garden);

import {switchBasin,roofBlocks} from '../src/build/neighbourhood.js';
assert(!switchBasin(w,inside[0]));
w.fill(gap,2);
assert.equal(switchBasin(w,inside[0]).cells.length,inside.length);
assert.equal(render().yardCells.size,0);
w.fill(gap,0);
assert(!switchBasin(w,inside[0]));
w.fill(gap,2);
assert.equal(switchBasin(w,inside[0]).cells.length,inside.length);
assert.equal(render().yardCells.size,inside.length);
w.decks.set(gap.id+":2","arcade");w.touch();
assert.equal(render().yardCells.size,0);
assert(!switchBasin(w,inside[0]));
clear();
const q=w.cells.filter(c=>c.n===4).sort((a,b)=>radius(a)-radius(b))[0];
const left=w.neighbor(q,0),right=w.neighbor(q,2);
w.fill(q,1);w.fill(left,3);w.fill(right,3);
const span=render();
assert.equal(span.canalBridges.length,2);
assert.equal(span.details.lines.length,1);
w.fill(q,3);
assert.equal(render().details.lines.length,0);
const blocks=()=>[...roofBlocks(w,w.regions().regions,()=>w.palette)];
assert.equal(blocks().length,1);
w.decks.set(q.id+':3','terrace');
assert.equal(blocks().length,2);
assert(original.details.drains.length&&original.details.flights.length);
console.log('basin, canal, lines and roof connectivity OK');
