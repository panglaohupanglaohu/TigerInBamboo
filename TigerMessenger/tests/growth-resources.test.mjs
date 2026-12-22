import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resourceGraph} from '../src/pipeline-engine/resources.js';
import {landscapeGraph,directions,changes,references} from '../src/scene-authoring/growth-resources.js';
import {columnAdapter} from '../src/procgen/landscape/column-adapter.js';
import {growEdges} from '../src/procgen/landscape/succession.js';
import {bankGrowth,constrain} from '../src/procgen/landscape/shore-growth.js';

test('8 directions, selective rebuild and no same-version feedback cycle',()=>{
 for(const style of ['中式亭廊','西式拱廊','蒸汽工坊']){
  const g=landscapeGraph(style);
  assert.ok(directions.every(id=>g.order.some(n=>n.id===id)));
  for(const k of changes)assert.ok(g.impact([k]).rebuild.includes('采用与回流'));
  const a=g.impact(['建筑风格']);
  for(const id of ['水文系统','道路与地块','空间基座'])assert.ok(a.keep.includes(id));
  assert.ok(a.rebuild.includes(style)&&a.rebuild.includes('交通与行为'));
  assert.deepEqual(g.impact(['机位']).rebuild,['美学评价','采用与回流']);
  assert.ok(g.impact(['上游坡势']).rebuild.includes('生态系统'));
 }
});
test('worker dependencies inferred from resources, duplicate producers and cycles rejected',()=>{
 const graph=resourceGraph(columnAdapter.catalog().reverse());
 assert.deepEqual(graph.plan('shore.fit',['shore','columns']),{steps:['shore.locate','shore.neighbors','shore.grow','shore.fit'],missing:['samples']});
 const a={id:'a',reads:['b'],writes:['a']};
 assert.throws(()=>resourceGraph([a,{id:'b',reads:['a'],writes:['b']}]),/成环/);
 assert.throws(()=>resourceGraph([a,{...a,id:'c'}]),/重复生产/);
});
test('Qwen4 CA advances synchronously and masks protected plots',()=>{
 const neighbors=[[1,2,3],[0,2],[0,1,3],[2,0]],seed=[1,1,0,0],all=[1,1,1,1];
 assert.deepEqual(growEdges(neighbors,seed,all,1),[1,1,1,0]);
 assert.deepEqual(growEdges(neighbors,seed,all,2),all);
 assert.deepEqual(growEdges(neighbors,seed,[1,0,1,1],2),[1,0,0,0]);
 assert.deepEqual(seed,[1,1,0,0]);
 assert.throws(()=>growEdges([[0]],[1],[1]));
 assert.throws(()=>growEdges(neighbors,seed,all,33));
});
test('shore WFC prevents trees adjacent to protected plots',()=>{
 const ring={polygons:[{id:0,allowed:false},{id:1,occupied:true}]};
 const samples=Array.from({length:7},(_,i)=>({i,x:i,y:4,z:0,flux:10,slope:i===1?1:0,plot:i===6?1:0,edges:[i-1,i+1]}));
 const result=bankGrowth(ring,samples,2);
 assert.deepEqual(result.eligible,[1,0,1,1,1,1]);
 const stats=constrain(ring,result);
 assert.equal(stats.locked,1);assert.equal(ring.plants[0].cover,'shrub');
 assert.equal(ring.plants.length,6);
 assert.ok(ring.plants.every((p,i)=>p.cover!=='tree'||ring.plants[i+1]?.cover!=='tree'));
 assert.throws(()=>bankGrowth(ring,[],1),/岸带/);
});

test('all directions cite current learning catalogue entries',async()=>{
 const file=new URL('../src/scene-authoring/catalog/learning-pipeline.json',import.meta.url);
 const {caps}=JSON.parse(await (await import('node:fs/promises')).readFile(file,'utf8'));
 for(const dir of directions){
  assert.ok(references[dir].length);
  for(const id of references[dir])assert.ok(caps.some(c=>c.id===id),id);
 }
});
