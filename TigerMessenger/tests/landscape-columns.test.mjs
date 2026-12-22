import test from 'node:test';
import assert from 'node:assert/strict';
import {auditShoreColumns} from '../src/procgen/landscape/shore-columns.js';
import {World} from '../src/vendor/townscaper-rea-refactoring/src/core/world.js';
import {buildQuadGrid} from '../src/vendor/townscaper-rea-refactoring/src/core/grid.js';
import {decorateCells,buildCellIndex} from '../src/vendor/townscaper-rea-refactoring/src/core/spatial.js';
import {encodeWorld,decodeWorld} from '../src/vendor/townscaper-rea-refactoring/src/world/save.js';

function fixture(){
  const grid=decorateCells(buildQuadGrid({radius:4})), index=buildCellIndex(grid);
  const scale=3, world=new World(grid), restored=new World(grid);
  world.solid[0]=5;
  world.rock[0]=1;
  world.color[0]=3;
  const save=encodeWorld(world,'town');
  assert.equal(decodeWorld(save,restored),'town');
  const [a,b]=grid.cells.map(c=>({x:c.cx*scale,z:c.cz*scale}));
  return {points:[a,b,{x:999,z:999},{x:a.x+.01,z:a.z},a],save,params:{world,restored,index,grid,scale,allowed:c=>c.id!==0}};
}
test('REA grid and encoded columns preserve non-contiguous layers, restricted and outside points',()=>{
  const {points,save,params}=fixture();
  const t=auditShoreColumns(points,params);
  assert.equal(t.columns,params.grid.cells.length);
  assert.deepEqual([t.occupied,t.mapped,t.outside,t.cells,t.restricted],[1,3,1,2,1]);
  assert.deepEqual([t.sample.cellId,t.sample.solid,t.sample.rock],[0,5,1]);
  assert.equal(encodeWorld(params.world,'town'),save);
  assert.ok(t.maxError<1e-7);
});
test('column audit rejects corrupted saves, non-finite seam, invalid scale and wrong grid',()=>{
  const {points,params}=fixture();
  for(const key of ['rock','solid','river','color']){
    const field=params.restored[key];
    field[0]^=1;
    assert.throws(()=>auditShoreColumns(points,params),new RegExp(key));
    field[0]^=1;
  }
  assert.throws(()=>auditShoreColumns(points.with(-1,{x:0,z:NaN}),params));
  assert.throws(()=>auditShoreColumns(points,{...params,scale:0}));
  assert.throws(()=>auditShoreColumns(points,{...params,index:{cellAt:()=>params.grid.cells[0]}}));
});

import {shoreRing} from '../src/procgen/landscape/shore-ring.js';
test('one edge ring excludes occupied, protected and duplicated cells, includes id zero',()=>{
  const {params}=fixture();
  const cells=params.grid.cells;
  const c=cells.find(x=>x.edgeNeighbors.every(i=>i>=0));
  assert.ok(c);
  const [occupied,protectedId]=c.edgeNeighbors;
  params.world.solid.fill(0);
  params.world.solid[occupied]=1;
  params.allowed=cell=>cell.id!==protectedId;
  const p={x:c.cx*params.scale,z:c.cz*params.scale};
  const ring=shoreRing([p,p],params);
  assert.equal(ring.polygons.length,5);
  assert.equal(ring.freeNeighbors,2);
  const zero=shoreRing([{x:cells[0].cx*3,z:cells[0].cz*3}],params);
  assert.ok(zero.polygons.some(x=>x.id===0&&x.hit));
  cells[occupied].edgeNeighbors.fill(-1);
  assert.throws(()=>shoreRing([p],params),/reciprocal/);
});
test('a protected first ring stays empty when farther cells are eligible',()=>{
  const {params}=fixture();
  const cell=params.index.cellAt(0,0);
  const point={x:cell.cx*3,z:cell.cz*3};
  const blocked=new Set([cell.id,...cell.edgeNeighbors]);
  params.allowed=c=>!blocked.has(c.id);
  const {polygons,freeByRing,freeNeighbors}=shoreRing([point,point],params,3);
  assert.equal(freeNeighbors,0);
  assert.equal(freeByRing[0],0);
  assert.ok(freeByRing[1]>0&&freeByRing[2]>0);
  assert.equal(new Set(polygons.map(p=>p.id)).size,polygons.length);
  for(const p of polygons.filter(p=>!p.hit)){
    const ids=params.grid.cells[p.id].edgeNeighbors;
    assert.ok(polygons.some(q=>q.distance===p.distance-1&&ids.includes(q.id)));
  }
  assert.throws(()=>shoreRing([point],params,5));
});

import {createWorkerEngine} from '../src/pipeline-engine/worker-adapters.js';
import {validateEngineOutput} from '../src/pipeline-engine/PipeLineEngine.js';
import {columnInput} from '../src/procgen/landscape/column-input.js';

test('column pipeline compiles only ordered steps and seals the read-only report',async()=>{
  const {points,params}=fixture();
  const input=columnInput(points,params);
  const engine=await createWorkerEngine('shore-columns');
  const first={id:'shore.locate'},next={id:'shore.neighbors',params:{depth:2}};
  const opts={context:{tier:'shore-columns',sceneId:'test'}};
  const one=await engine.run(input,[first],opts);
  assert.equal(one.town.ring,undefined);
  assert.equal(one.town.mapped,3);
  assert.equal(one.town.outside,1);
  const both=await engine.run(input,[first,next],opts);
  assert.equal(both.town.ring.freeByRing.length,2);
  assert.notEqual(one.engine.planHash,both.engine.planHash);
  await validateEngineOutput(both);
  assert.deepEqual(input,columnInput(points,params));
  both.report[0].count=100;
  await assert.rejects(validateEngineOutput(both));
  await assert.rejects(engine.run(input,[next,first],opts),/需要先执行/);
  await assert.rejects(engine.run(input,[first,first],opts),/duplicate/);
  await assert.rejects(engine.run(input,[first,{...next,params:{depth:5}}],opts),/depth/);
  params.restored.solid[0]=0;
  await assert.rejects(engine.run(columnInput(points,params),[first],opts),/solid/);
});
