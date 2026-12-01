import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {decodeLearningSnapshot} from '../src/scene-authoring/learning-snapshot.js';
import {BRANCHES,buildLineIndex,groupByLine,linePaths} from '../src/scene-authoring/learning-line-groups.js';
import {buildCapabilityEvolution} from '../../townscaper-web/REACodeRefactoring/src/core/capability-evolution.js';
const repo=new URL('../../',import.meta.url),json=p=>JSON.parse(readFileSync(new URL(p,repo),'utf8'));

test('groupByLine: 来源帖子优先、实现位置补位、多线记 also、无归属进未归线',()=>{
 const index={lines:new Map([['grid',{name:'网格：x'}],['terrain',{name:'地形：y'}]]),owner:new Map([['src/core/grid.js','grid']]),clips:new Map([['1',['terrain','grid']]])};
 const g=groupByLine([{id:'1'},{id:'2',where:'见 src/core/grid.js'},{id:'3'}],index,{clipOf:x=>x.id,pathsOf:x=>linePaths(x.where)});
 const lines=Object.fromEntries(g.branches.flatMap(b=>b.lines.map(l=>[l.id,l.items])));
 assert.deepEqual(lines.terrain.map(r=>[r.item.id,r.also]),[['1',['grid']]]);
 assert.deepEqual(lines.grid.map(r=>r.item.id),['2']);
 assert.deepEqual(g.unassigned.map(r=>r.item.id),['3']);assert.equal(g.assigned,2);assert.equal(g.lineCount,2);
 assert.deepEqual(g.branches.map(b=>b.id),BRANCHES.filter(b=>b.lines.some(l=>l==='grid'||l==='terrain')).map(b=>b.id),'按能力树分支顺序输出');
});

test('真实学习快照：旧分层模块与管线方法大多能归到 27 条能力线',async()=>{
 const data=await decodeLearningSnapshot(json('api/workshop/learning-snapshot')),catalog=json('TigerMessenger/src/scene-authoring/catalog/system-catalog.json');
 const evolution=buildCapabilityEvolution(data.learn,data.pipeline),index=buildLineIndex(evolution,{modules:catalog.modules,alignment:catalog.alignment});
 assert.equal(index.lines.size,BRANCHES.reduce((n,b)=>n+b.lines.length,0));assert.equal(index.basis,'tree-owner');
 const mods=data.arch.layers.flatMap(l=>l.modules.map(([name])=>l.dir+'/'+name)),arch=groupByLine(mods,index,{pathsOf:p=>[p]});
 assert.ok(arch.assigned/mods.length>=.9,`模块职责归线 ${arch.assigned}/${mods.length}`);
 const methods=data.pipeline.lanes.flatMap(l=>l.groups.flatMap(([,items])=>items)),pipe=groupByLine(methods,index,{clipOf:m=>m.id,pathsOf:m=>linePaths(m.where)});
 assert.ok(pipe.assigned/methods.length>=.9,`方法归线 ${pipe.assigned}/${methods.length}`);
 assert.equal(pipe.assigned+pipe.unassigned.length,methods.length,'每条方法只出现一次');
 const fallback=buildLineIndex(evolution);assert.equal(fallback.basis,'module-index');assert.ok(groupByLine(mods,fallback,{pathsOf:p=>[p]}).assigned<=arch.assigned);
});
