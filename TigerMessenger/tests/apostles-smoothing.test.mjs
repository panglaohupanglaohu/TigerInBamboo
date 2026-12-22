import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildQuadGrid} from '../../townscaper-web/REACodeRefactoring/src/core/grid.js';
import {World} from '../../townscaper-web/REACodeRefactoring/src/core/world.js';
import {shapeTerrain} from '../../townscaper-web/REACodeRefactoring/src/terrain/shape.js';
import {auditTerraceShape} from '../src/system-workshop/terrace-shape.js';

test('REA cliff modes move real contour handles without editing voxel storage',()=>{
  const world=new World(buildQuadGrid({radius:6,hexSize:1,seed:17}));
  for(const c of world.cells) {
    const r=Math.hypot(c.cx,c.cz);
    if(r<4) world.fill(c,r<2?5:2,{rock:true});
  }
  const initial=world.snapshot();
  for(const mode of ['none','dumb','hierarchical']){
    const shape=shapeTerrain(world,{mode});
    const {cliffPoints,moved}=auditTerraceShape(world,shape,mode);
    assert.ok(cliffPoints>0);
    assert.equal(moved>0,mode!=='none');
    assert.deepEqual(world.snapshot(),initial);
    assert.throws(()=>auditTerraceShape(world,shape,'bad'),/不匹配/);
  }
});

test('reject invalid geometry and ignore pinned points',()=>{
  const world={grid:{verts:[{id:0,x:0,z:0}]}};
  const shape={enabled:true,mode:'hierarchical',slices:1,rank:()=> 'cliff-foot',at:()=>[NaN,0]};
  assert.throws(()=>auditTerraceShape(world,shape,shape.mode),/非有限/);
  shape.rank=()=> 'pinned';
  assert.equal(auditTerraceShape(world,shape,shape.mode).cliffPoints,0);
});

import {terraceFusion} from '../src/system-workshop/terrace-fusion.js';
test('terrain isolation uses source voxels without street layout or building edits',()=>{
  const grid=buildQuadGrid({radius:5,hexSize:1,seed:17});
  const world=new World(grid);
  world.fill(grid.cells[5],3,{rock:true});
  world.softTops=true;
  const st={grid,world};
  const plan=terraceFusion(st,false,true);
  assert.equal(plan.center.id,5);
  assert.deepEqual(plan.world.snapshot(),world.snapshot());
  assert.equal(plan.world.softTops,false);
  assert.equal(world.softTops,true);
  assert.equal(plan.lots.length,0);
  assert.equal(terraceFusion({...st,restored:true},false,true),null);
  assert.equal(terraceFusion({...st,spire:true},false,true),null);
  world.setSolid(grid.cells[5],4,true);
  assert.equal(terraceFusion(st,false,true),null);
});
