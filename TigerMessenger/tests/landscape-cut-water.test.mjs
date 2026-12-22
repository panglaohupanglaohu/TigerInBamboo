import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cutWater} from '../src/procgen/landscape/cut-water.js';
import {connectedWater} from '../src/procgen/landscape/connected-water.js';
import {shoreline} from '../src/procgen/landscape/shoreline.js';
import {indexSurface} from '../src/procgen/landscape/surface-index.js';
import {refine} from '../src/procgen/landscape/refine.js';
const grid=indexSurface({vx:[0,0,1,1],vz:[0,1,1,0],faces:[{id:0,v0:0,v1:1,v2:2},{id:1,v0:0,v1:2,v2:3}],res:1});
function area({positions:p,indices:i}){
  let sum=0;
  for(let k=0;k<i.length;k+=3){
    const a=i[k]*3,b=i[k+1]*3,c=i[k+2]*3;
    const cross=(p[b]-p[a])*(p[c+2]-p[a+2])-(p[c]-p[a])*(p[b+2]-p[a+2]);
    assert.ok(cross<0);sum-=cross/2;
  }
  return sum;
}
test('one wet vertex, two faces share the diagonal crossing before and after refinement',()=>{
  let g=grid,h=[2,4,4,4];
  for(let k=0;k<=3;k++){
    const {wet}=connectedWater(g,h,3,0);
    const mesh=cutWater(g,h,3,wet);
    assert.equal(area(mesh),.25);
    if(!k){assert.equal(mesh.positions.length,12);assert.equal(mesh.indices.length,6);}
    assert.ok(mesh.positions.every((v,i)=>i%3!==1||v===3));
    const shore=shoreline(mesh.positions,mesh.indices);
    assert.ok(shore.closed);assert.equal(shore.loops.length,1);
    const r=refine(g,h,new Uint8Array(h.length));g=r.grid;h=r.heights;
  }
});
test('all eight wet masks, both input windings, and two vertices at level',()=>{
  for(const f of [grid.faces[0],{v0:2,v1:1,v2:0}]){
    const g={...grid,faces:[f]};
    for(let mask=0;mask<8;mask++){
      const wet=[mask&1,(mask>>1)&1,(mask>>2)&1,0];
      const r=cutWater(g,wet.map(w=>w?-1:1),0,wet);
      assert.equal(area(r),[0,.125,.375,.5][wet.reduce((a,b)=>a+b)]);
      assert.equal(r.waterMask[0],+!!mask);
    }
    assert.equal(area(cutWater(g,[-1,0,0,1],0,[1,0,0,0])),.5);
  }
});
test('a submerged but disconnected pocket stays dry',()=>{
  const h=[1,-1,1,-1],{wet}=connectedWater(grid,h,0,1);
  const r=cutWater(grid,h,0,wet);
  assert.deepEqual([...r.waterMask],[1,0]);assert.equal(area(r),.125);
  assert.throws(()=>cutWater(grid,[-1,-1,1,1],0,[1,0,0,0]),/submerged/);
});
