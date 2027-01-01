import assert from 'node:assert/strict';
import {wallEdge,editTarget} from '../src/world/editFace.js';
const cell={pts:[{x:0,z:0},{x:1,z:0},{x:1,z:1},{x:0,z:1}],edgeNeighbors:[-1,1,-1,-1]};
const neighbor={id:1};
const world={cells:[cell,neighbor],isBuilt:()=>false,isSolid:()=>false};
const point={x:.99999,y:1.26,z:.5};
const edge=wallEdge(cell,3,point,.5,world);
assert.equal(edge,1);
const hit={cell,edge,level:3};
assert.deepEqual(editTarget(world,hit,'build'),{cell:neighbor,level:3});
for(const tool of ['paint','erase'])assert.equal(editTarget(world,hit,tool),hit);
assert.equal(wallEdge(cell,3,{...point,y:1.499999},.5,world),-1);
assert.equal(editTarget(world,{...hit,edge:0},'build'),null);
world.isSolid=()=>true;
assert.equal(wallEdge(cell,3,point,.5,world),-1);
assert.equal(editTarget(world,hit,'build'),null);

import {towerRoof} from '../src/build/towerRoof.js';
import {placeSpan} from '../src/world/editFace.js';
import {World} from '../src/core/world.js';
const row=Array.from({length:5},(_,id)=>({
  id,cx:id,cz:0,n:4,pts:[{x:id-.5,z:-.5},{x:id+.5,z:-.5},{x:id+.5,z:.5},{x:id-.5,z:.5}],
  edgeNeighbors:[-1,id===4?-1:id+1,-1,id-1]
}));
const town=new World({cells:row});
town.fill(row[0],6);town.fill(row[4],5);
assert.equal(towerRoof(town,row[0]),'lantern');
const link=editTarget(town,{cell:row[0],edge:1,level:3},'build');
assert.deepEqual(link.span.path.map(c=>c.id),[1,2,3]);
assert(!editTarget(town,{cell:row[0],edge:1,level:2},'build').span);
const save=town.snapshot();
placeSpan(town,link,3);
assert.equal(towerRoof(town,row[0]),'dome');
assert.equal(towerRoof(town,row[4]),'dome');
assert.deepEqual([...town.solid],[63,4,4,4,31]);
town.restore(save);
assert.equal(towerRoof(town,row[0]),'lantern');
town.fill(row[0],4);
assert.equal(towerRoof(town,row[0]),'dome');
