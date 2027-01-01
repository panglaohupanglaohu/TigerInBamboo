import test from 'node:test';
import assert from 'node:assert/strict';
import {district,packCity,unpackCity,parisPlans,spokes} from '../src/vendor/apostle-cities.js';

test('The palace wings leave the axis and pyramid accessible',()=>{
 const {world,S}=district('paris-louvre');
 const at=(x,z)=>world.cells.find(c=>Math.hypot(c.cx*S-x,-c.cz*S-z)<.01);
 for(let x=3.5;x<16;x++){
   for(const z of [11.5,21.5]) assert(world.top(at(x,z))>=4);
   assert.equal(at(x,16.5),undefined);
 }
 assert.equal(world.top(at(17.5,16.5)),7);
 assert.equal(spokes.length,12);
});

test('Paris edits retain their own plot ids and neighbouring floors',()=>{
 const keys=Object.keys(parisPlans);
 for(const id of keys){
   const {world}=district(id);
   const snapshot=world.solid.slice();
   world.fill(world.cells[0],8);
   const raw=packCity(id,world);
   const restored=district(id).world;
   unpackCity(id,restored,raw);
   assert.equal(restored.top(restored.cells[0]),8);
   assert.deepEqual(restored.solid.slice(1),snapshot.slice(1));
   assert.throws(()=>unpackCity(keys.find(k=>k!==id),restored,raw));
 }
});
