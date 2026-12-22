import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildQuadGrid } from '../src/vendor/townscaper-rea-refactoring/src/core/grid.js';
import { World } from '../src/vendor/townscaper-rea-refactoring/src/core/world.js';
import { openWater, planHarbour, planQuarter } from '../src/system-workshop/tidal-quarters.js';
import { tidalRecipes } from '../src/system-workshop/tidal-panel.js';
import catalog from '../src/scene-authoring/catalog/learning-pipeline.json' with { type: 'json' };

test('authored recipes trace to actual capabilities without registering as model output',()=>{
  assert.deepEqual(Object.keys(tidalRecipes),['apostles','morris-lake']);
  for (const {sources} of Object.values(tidalRecipes)) for (const id of sources) {
    assert.ok(catalog.caps.some(c=>c.id===id),id);
  }
});

test('every cottage faces a free and reachable street parcel; never build on an excluded plateau',()=>{
  const sample = (x,z) => Math.abs(x)>12 || Math.abs(z)>11 ? null : { y:5+x*.11,blocked:x>7 };
  const plan = planQuarter({sample});
  assert.deepEqual(plan,planQuarter({sample}));
  assert.equal(planQuarter({sample:()=>null}),null);
  assert.ok(plan.houses.length>=4);
  const parcels = [...plan.street,...plan.houses,...plan.gardens];
  assert.equal(new Set(parcels.map(p=>p.i)).size,parcels.length);
  for (const p of parcels) assert.ok(p.x<7 && p.floor>p.base);
  for (const p of plan.houses) {
    const q = plan.street.find(q=>q.i===p.road);
    assert.ok(Math.abs(q.x-p.x+4*Math.sin(p.yaw))<1e-6 && Math.abs(q.z-p.z-4*Math.cos(p.yaw))<1e-6);
  }
  for (const [i,p] of plan.street.slice(1).entries()) {
    const q=plan.street[i];
    assert.ok(Math.abs(Math.hypot(q.x-p.x,q.z-p.z)-4)<1e-6);
    assert.ok(Math.abs(q.floor-p.floor)<1.12);
  }
});

test('harbour leaves the live lake and protected margin intact, with one connected walkway',()=>{
  const w = new World(buildQuadGrid({radius:28,hexSize:1}));
  const allowed = w.cells.map(c=>+(c.cx<18));
  for (const c of w.cells) if (Math.hypot(c.cx,c.cz)<4) w.fill(c,6);
  const original = w.snapshot(), version = w.version, dist = openWater(w,allowed);
  for (const compact of [false,true]) {
    const {world,street,houses} = planHarbour(w,allowed,compact);
    assert.ok(houses>=5);
    assert.notEqual(w,world);
    for (const c of w.cells) if (world.top(c)) assert.ok(dist[c.id]>=4 && !w.top(c) && allowed[c.id]);
    const path = new Set([w.cells.find(c=>world.top(c)===1)]);
    for (const c of path) for (const i of c.edgeNeighbors) if (i>=0 && world.top(w.cells[i])===1) path.add(w.cells[i]);
    assert.equal(path.size,street);
    assert.equal(path.size,w.cells.filter(c=>world.top(c)===1).length);
  }
  assert.throws(()=>planHarbour(w,allowed.fill(0)),/空水面不足/);
  assert.deepEqual(w.snapshot(),original);
  assert.equal(w.version,version);
});

import { terraceFusion } from '../src/system-workshop/terrace-fusion.js';

test('native terrace fusion preserves rock, river and clearance, rejects overhangs and restored sites',()=>{
  const grid=buildQuadGrid({radius:5,hexSize:1,seed:17});
  const world=new World(grid);
  for(const c of grid.cells)world.fill(c,3,{rock:true});
  world.river[4]=1;
  const original=world.snapshot();
  const layer=y=>[-10,y,-10,-10,y,10,10,y,10, -10,y,-10,10,y,10,10,y,-10];
  const position={array:layer(3)};
  const st={grid,world,rock:{geometry:{attributes:{position}}},L:1,bendU:()=>0,maxLevelAt:c=>c.cx<0?3:8};
  const plan=terraceFusion(st,false);
  assert.ok(plan?.blocks.length);
  assert.deepEqual(world.snapshot(),original);
  assert.deepEqual(plan.world.rock,world.rock);
  assert.deepEqual(plan.world.river,world.river);
  for (const id of plan.lots) {
    const c=grid.cells[id];
    assert.ok(c.cx>=0 && !world.river[id] && plan.world.topIsBuilt(c));
    assert.ok(c.edgeNeighbors.some(i=>plan.streets.flat().includes(i)));
  }
  assert.equal(terraceFusion({...st,restored:true},false),null);
  position.array.push(...layer(1));
  assert.equal(terraceFusion(st,false),null);
});
