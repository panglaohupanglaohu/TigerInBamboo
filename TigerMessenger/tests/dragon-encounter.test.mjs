import {test} from 'node:test';
import assert from 'node:assert/strict';
import {courierEncounter} from '../src/world/vikings/dragonEncounter.js';
const source={surf:{group:{visible:true},riders:[100,0].map(x=>({position:{distanceTo:p=>Math.abs(p-x)}}))}};
test('near the last rider triggers ten seconds once until the courier leaves',()=>{
 const c=courierEncounter();
 assert.equal(c.update(1,source,36,true),null);
 assert.equal(c.update(20,source,35,true),'enter');
 assert.equal(c.update(10019,source,0,true),null);
 assert.equal(c.update(10020,source,0,true),'exit');
 assert.equal(c.update(10200,source,0,true),null);
 c.update(10400,source,-56,true);
 assert.equal(c.update(10700,source,100,true),'enter');
 assert.equal(c.update(10750,source,100,false),'exit');
});
test('manual controls, camera replacement and hidden rider groups',()=>{
 const c=courierEncounter();
 assert.equal(c.update(0,source,0,false),null);
 assert.equal(c.update(10,source,0,true),null);
 c.update(20,source,-60,true);
 assert.equal(c.update(30,source,0,true),'enter');
 c.cancel();
 assert.equal(c.update(40,source,0,true),null);
 c.update(50,source,-60,true);
 assert.equal(c.update(60,source,0,true),'enter');
 assert.equal(c.update(70,null,0,true),'exit');
});
