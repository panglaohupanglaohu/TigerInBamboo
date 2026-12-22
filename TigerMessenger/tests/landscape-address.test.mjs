import test from 'node:test';
import assert from 'node:assert/strict';
import {indexSurface} from '../src/procgen/landscape/surface-index.js';
import {refine} from '../src/procgen/landscape/refine.js';
import {createAddressMap} from '../src/procgen/landscape/address.js';
import {auditPolarShore} from '../src/procgen/landscape/audit-polar-shore.js';
import {hexCenter,hexNeighbors} from '../src/procgen/landscape/hex.js';

test('offset origins, signed cells and six neighbors remain stable through three subdivisions',()=>{
  const grid=indexSurface({vx:[-5,5,5,-5],vz:[-5,-5,5,5],faces:[
    {id:0,v0:0,v1:1,v2:2},{id:1,v0:0,v1:2,v2:3}],res:2});
  let layer={grid,heights:[-4,-1,0,-3],locked:[1,1,0,0]};
  const sizes={ox:1,oy:2,oz:-1,plotSize:2,hexSize:1,voxelSize:.5};
  const initial=createAddressMap(grid,layer.heights,sizes);
  const points=hexNeighbors(0,0).map(({q,r})=>hexCenter(q,r,1,1,-1));
  points.push({x:-2.75,z:2.25},{x:0,z:0},{x:-5,z:-5});
  for(let round=0;round<=3;round++){
    const map=createAddressMap(layer.grid,layer.heights,sizes);
    for(const {x,z} of points){
      const a=map.at(x,z),b=initial.at(x,z);
      assert.equal(a.plot.i,Math.floor((x-1)/2));
      assert.equal(a.voxel.j,b.voxel.j);
      assert.ok(a.voxel.j<0);
      for(const addr of [map.fromPlot(b.plot),map.fromVoxel(b.voxel),map.fromHex(b.hex),map.fromFace(a.face)]){
        assert.ok(Math.hypot(addr.x-x,addr.y-b.y,addr.z-z)<1e-8);
      }
      assert.equal(map.fromVoxel({...b.voxel,j:b.voxel.j+1}),null);
    }
    assert.equal(map.at(8,0),null);
    if(round<3)layer=refine(layer.grid,layer.heights,layer.locked);
  }
  assert.equal(createAddressMap(grid,Array(4).fill(3-3e-14),sizes).at(0,0).voxel.j,2);
});

test('polar audit respects supplied indices, rejects broken seam, flipped faces and open water',()=>{
  const pos=[],ix=[];
  for(let i=0;i<=2;i++)for(let j=0;j<=8;j++){
    const t=j*Math.PI/4;
    pos.push(i*Math.cos(t),i,i*Math.sin(t));
    const a=i*9+j;
    if(i<2&&j<8)ix.push(a,a+9,a+1,a+9,a+10,a+1);
  }
  const input={pos,ix,level:1.5,rings:2,segments:8,scales:{plotSize:2,hexSize:1,voxelSize:.5}};
  const result=auditPolarShore(input);
  assert.equal(result.loops,1);
  assert.equal(result.sample.voxel.j,3);
  assert.ok(result.maxError<1e-8);
  assert.throws(()=>auditPolarShore({...input,ix:ix.slice(0,-6)}));
  assert.throws(()=>auditPolarShore({...input,ix:ix.toReversed()}),/朝向/);
  assert.throws(()=>auditPolarShore({...input,pos:pos.with(-1,1)}),/焊接/);
  assert.throws(()=>auditPolarShore({...input,level:3}),/溢出/);
});
