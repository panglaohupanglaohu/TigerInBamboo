import assert from 'node:assert/strict';
import {cityHill,streamLevel,streamDistance,streamWidth,streamX,span,rise} from '../src/world/parisHills.js';
assert.ok(Math.abs(span*span-1.5)<1e-8);
assert.equal(rise,1.5);
assert.ok(cityHill(-17,-45)>8);
assert.ok(cityHill(31,-39)>7);
assert.ok(cityHill(-17,-45)>cityHill(-17,-30));
assert.equal(cityHill(0,0),0);
for(let z=-50;z< -6;z+=.25){
 assert.ok(streamLevel(z)>streamLevel(z+.25));
 assert.equal(streamDistance(streamX(z),z),0);
 assert.ok(streamWidth(z)>0);
 assert.ok(Math.abs(streamX(z)-streamX(z+.25))<.24);
}
assert.ok(streamLevel(-6)<.05);
console.log('PASS Paris scale, hills, 176 descending segments to estuary');
