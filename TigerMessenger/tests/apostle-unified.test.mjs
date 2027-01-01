import assert from 'node:assert/strict';
import * as T from 'three';
import {seatCity} from '../src/world/apostleCity.js';
import {createApostlesEditor} from '../src/world/apostlesReacode.js';
import {gameCityKey as cityKey} from '../src/world/workshopLots.js';
import {districts} from '../src/vendor/apostle-cities.js';

const store=new Map();
let reject='bay-1';
globalThis.localStorage={
 getItem:key=>store.get(key),
 setItem(key,value){if(key===cityKey(reject))throw Error('quota');store.set(key,value);}
};
const parent=new T.Group(),water=new T.Vector3(0,160,0);
const load=id=>seatCity({id,parent,key:cityKey(id),parentInv:new T.Matrix4(),frame:new T.Matrix4().setPosition(water),water,Y:water.clone().normalize(),Rw:160,blockedAt:()=>false,rockMat:new T.MeshBasicMaterial(),hoverMat:new T.MeshBasicMaterial()});
const states=Object.keys(districts).map(load);
const editor=createApostlesEditor(states),{root}=editor;
const undo=root.snapshot(),before=states.map(s=>s.pack());
for(const s of states){
 assert.ok(s.world.cells.every(c=>s.world.top(c)<=Math.max(1,s.world.ground(c))));
 const c=s.world.cells.find(c=>s.world.top(c)===1);
 s.world.setSolid(c,2,true);
 s.world.decks.set(c.id+':1','street');
 root.rebuild({leaf:editor.target('apostle:'+s.id)});
}
assert.equal(root.persist(),false);
reject=null;
assert.equal(root.persist(),true);
assert.equal(store.size,states.length);
for(const [i,s] of states.entries()){
 assert.notEqual(s.pack(),before[i]);
 assert.equal(load(s.id).pack(),s.pack(),s.id);
}
root.restore(undo);
assert(root.persist());
assert.deepEqual(states.map(s=>s.pack()),before);
console.log(states.length,'districts saved, retried, reloaded and undone');
