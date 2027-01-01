import assert from 'node:assert/strict';
import {shapeFringe} from '../src/world/parisRelief.js';
import {buildSettlementLand} from '../../townscaper-web/REACodeRefactoring/src/terrain/WFCLandBuilder.js';
const cols=149,rows=121,mask=new Int8Array(cols*rows);
for(let i=0;i<mask.length;i++){
 const x=i%cols,z=Math.floor(i/cols);
 if(Math.abs(z-60)<5||x===0||x===cols-1||z===0||z===rows-1)mask[i]=-1;
 else if(Math.hypot((x-74)/47,(z-60)/34)<1)mask[i]=1;
}
for(const seed of [7,92,731,2026]){
 const {heights,dist}=buildSettlementLand({cols,rows,mask,seed,reach:16});
 const copy=heights.slice();
 const run=h=>shapeFringe({cols,rows,heights:h,dist,mask,outlet:()=>true});
 const {paths}=run(heights);
 assert(paths.length>0);
 for(const p of paths){
  assert(p.length>=7);
  for(const [k,i] of p.entries()){
   assert.equal(mask[i],0);
   assert(heights[i]<0);
   if(k)assert([1,cols].includes(Math.abs(i-p[k-1])));
  }
  assert(copy[p.at(-1)]<0);
 }
 for(let i=0;i<heights.length;i++){
  assert(Number.isFinite(heights[i]));
  if(mask[i])assert.equal(heights[i],copy[i]);
 }
 run(copy);assert.deepEqual(copy,heights);
}
console.log('PASS coast, river mouths, locked foundations, determinism');
