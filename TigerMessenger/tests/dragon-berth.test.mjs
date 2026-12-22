import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {Vector3} from '../vendor/three.module.js';
const hook=registerHooks({resolve(name,ctx,next){
 if(name==='three')return {shortCircuit:true,url:new URL('../vendor/three.module.js',import.meta.url).href};
 return next(name,ctx);
}});
const {findAnchorage}=await import('../src/world/vikings/vikingVoyage.js');
hook.deregister();
const solver={surface:()=>({water:160,ground:159,seabed:150})};
const center=new Vector3(0,1,0),from=new Vector3(1,0,0);
test('same bearing reserves space for two hulls and pilot stopping distance',()=>{
 const first=findAnchorage(solver,center,from);
 for(const clearance of [38,52,76,89]){
  const next=findAnchorage(solver,center,from,{reserved:[{dir:first,clearance}]});
  assert.ok(next&&first.distanceTo(next)*160>=clearance);
 }
});
test('no space never falls back to an occupied stop',()=>{
 assert.equal(findAnchorage(solver,center,from,{reserved:[{dir:center,clearance:200}]}),null);
});
