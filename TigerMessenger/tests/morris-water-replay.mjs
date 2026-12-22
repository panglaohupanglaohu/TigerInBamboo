// Read-only replay of the 128x320 polar ground exported by morrisIsland.js.
// Weld only the known centre and closing seam, never arbitrary overlapping layers.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {indexSurface} from '../src/procgen/landscape/surface-index.js';
import {connectedWater} from '../src/procgen/landscape/connected-water.js';
import {cutWater} from '../src/procgen/landscape/cut-water.js';
import {shoreline} from '../src/procgen/landscape/shoreline.js';
import {heightAt} from '../src/procgen/landscape/locate.js';
const {pos,ix,level}=JSON.parse(readFileSync(process.argv[2]));
assert.equal(pos.length,129*321*3);
const vx=[],vz=[],h=[],faces=[],ids=[];
for(let i=0;i<pos.length/3;i++){
  const j=i<321?0:i%321===320?i-320:i;
  if(i!==j){
    for(let k=0;k<3;k++)assert.ok(Math.abs(pos[i*3+k]-pos[j*3+k])<1e-5);
    ids.push(ids[j]);continue;
  }
  ids.push(vx.length);vx.push(pos[3*i]);vz.push(pos[3*i+2]);h.push(pos[3*i+1]);
}
for(let i=0;i<ix.length;i+=3){
  const [v0,v1,v2]=ix.slice(i,i+3).map(j=>ids[j]);
  if(new Set([v0,v1,v2]).size===3) faces.push({id:faces.length,v0,v1,v2});
}
const grid=indexSurface({vx,vz,faces,res:2});
const {wet,overflow}=connectedWater(grid,h,level,0);
const {positions,indices}=cutWater(grid,h,level,wet);
const {closed,loops}=shoreline(positions,indices);
const error=Math.max(...loops.flatMap(loop=>loop.map(p=>Math.abs(heightAt(grid,p.x,p.z,h)-level))));
console.log(JSON.stringify({level,sourceFaces:ix.length/3,wetVertices:wet.reduce((a,b)=>a+b,0),overflow,waterFaces:indices.length/3,closed,loops:loops.length,error}));
assert.ok(!overflow&&closed&&loops.length===1&&error<1e-6);
