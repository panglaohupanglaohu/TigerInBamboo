import test from 'node:test';
import assert from 'node:assert/strict';
import {hexCenter,hexAt,hexNeighbors} from '../src/procgen/landscape/hex.js';
import {roadmap} from '../src/scene-authoring/growth-roadmap.js';

test('hex grid preserves centres, six reciprocal neighbours and negative offsets',()=>{
  for(const size of [.1,2,3.5]) for(let q=-12;q<=12;q++) for(let r=-12;r<=12;r++){
    const {x,z}=hexCenter(q,r,size,10,20);
    assert.deepEqual(hexAt(x,z,size,10,20),{q,r});
    assert.deepEqual(hexAt(x+.25*size,z-.3*size,size,10,20),{q,r});
    const adjacent=hexNeighbors(q,r);
    assert.equal(new Set(adjacent.map(n=>JSON.stringify(n))).size,6);
    for(const n of adjacent){
      assert.ok(hexNeighbors(n.q,n.r).some(c=>c.q===q&&c.r===r));
      const p=hexCenter(n.q,n.r,size,10,20);
      assert.ok(Math.abs(Math.hypot(x-p.x,z-p.z)-size*Math.sqrt(3))<1e-9);
    }
  }
});
test('hex results reject overflow and canonicalize zero',()=>{
  assert.deepEqual(hexAt(-.01,-.01,1),{q:0,r:0});
  assert.throws(()=>hexNeighbors(Number.MAX_SAFE_INTEGER,1));
  assert.throws(()=>hexAt(1,1,0));
  assert.throws(()=>hexAt(Infinity,1,3));
  assert.throws(()=>hexCenter(2,1,Number.MAX_VALUE));
});
test('roadmap prerequisites precede consumers and have evidence and gates',()=>{
  const seen=new Set();
  for(const node of roadmap){
    assert.ok(!seen.has(node.id) && node.requires.every(id=>seen.has(id)));
    for(const k of ['read','write','protect','task','next','gate','evidence'])assert.ok(node[k]);
    seen.add(node.id);
  }
  assert.equal(seen.size,4);
});
