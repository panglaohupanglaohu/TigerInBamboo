import test from 'node:test';
import assert from 'node:assert/strict';
import { PROFILES, matchedSteps, readLayer, configureLayer, layerKey } from '../src/system-workshop/scene-loadout.js';
import { describeLightLifeCapabilities } from '../src/system-workshop/lightlife/capabilities.js';
const caps=describeLightLifeCapabilities();
test('all regional choices use registered nodes and matching prerequisites',()=>{
 assert.equal(Object.keys(PROFILES).length,10);
 for(const [id,profile] of Object.entries(PROFILES)){
  if(id==='morris-lake')continue;
  const result=matchedSteps(profile,caps,caps.map(c=>({id:c.id,count:1})));
  assert.deepEqual(result,profile);
  assert.ok(!matchedSteps(profile,caps,[{id:'light.bounce',count:4}]).includes('light.bounce'));
 }
});
test('isolated recipes preserve disabled, custom and dismissed choices and previous storage',()=>{
 const m=new Map(),s={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 const key='tm.lightlife.pipeline.v2';
 const set=(id)=>configureLayer(s,'lightlife',id,['life.wind']);
 set('swamp');
 assert.equal(readLayer(s,'lightlife','citadel').nodes.length,0);
 for(const pipe of [{goal:'manual',nodes:[]},{nodes:[],preloadDismissed:true},{nodes:[{id:'life.wind',enabled:false}]}]){
  m.set(key,JSON.stringify(pipe));
  assert.deepEqual(set('bookshop'),pipe);
  assert.equal(m.has(layerKey('lightlife','bookshop')),false);
 }
 assert.equal(set('swamp').nodes[0].enabled,true);
});
