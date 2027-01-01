import assert from 'node:assert/strict';
import {district,districts} from '../src/build/archipelago.js';
import {encodeWorld,decodeWorld} from '../src/world/save.js';
for(const id in districts){
 const {grid,index,world:w,style}=district(id),cs=grid.cells;
 assert.deepEqual([...new Set(cs.map(c=>c.n))].sort(),[3,4,6]);
 let rim=0,half=0;
 for(const c of cs){
   assert.equal(index.cellAt(c.cx,c.cz)?.id,c.id);
   c.edgeNeighbors.forEach((j,i)=>{
     half++;
     if(j<0){rim++;return;}
     const b=cs[j],k=b.edgeNeighbors.indexOf(c.id);
     assert(k>=0&&b.pts[k]===c.pts[(i+1)%c.n]&&b.pts[(k+1)%b.n]===c.pts[i]);
   });
 }
 assert.equal(rim,({'fan-v2':120,'mixed-v1':222,'fortress-v1':48})[grid.kind]);
 assert.equal(grid.verts.length-(half+rim)/2+cs.length,1);
 const saved=encodeWorld(w,'fusion'),prev=w.solid.slice();w.reset();decodeWorld(saved,w);assert.deepEqual(w.solid,prev);
 function connected(re){
   const lots=cs.filter(c=>re.test(c.lot)),seen=new Set([lots[0]]);
   for(const c of seen)for(const n of c.edgeNeighbors)if(n>=0&&re.test(cs[n].lot))seen.add(cs[n]);
   assert.equal(seen.size,lots.length);
 }
 if(style==='carcassonne'){
   connected(/^outer/);connected(/^inner/);
   assert.equal(cs.filter(c=>c.n===6&&c.lot.endsWith('Tower')).length,22);
   const gates=cs.filter(c=>c.lot.endsWith('Gate'));assert.equal(gates.length,4);
   for(const c of gates)assert.deepEqual([1,2,3,4].map(l=>w.isSolid(c,l)),[1,0,0,1]);
 }
 if(style==='karlsruhe'){
   connected(/palace|pavilion/);
   assert.equal(cs.filter(c=>c.lot==='wedge').length,16);
   for(let i=-4;i<=4;i++)for(let z=7.5;z<19.6;z+=.08){
     const a=i*Math.PI/16+(i===4?-.003:.003);
     const c=index.cellAt(z*Math.tan(a),z-6);
     assert.equal(w.top(c),1);
   }
   for(const c of cs.filter(c=>/row|wedge/.test(c.lot))){
     for(const n of c.edgeNeighbors)if(n>=0&&/row|wedge/.test(cs[n].lot))assert.equal(w.top(c),w.top(cs[n]));
   }
 }
 console.log(style,cs.length,rim);
}
