// Standalone test. Synthetic tasks and zero requests to the real model.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
const dir=process.env.EVOLUTION_DIR=mkdtempSync(join(tmpdir(),'glimmer-lanes-'));
const rel='frontend/js/interactive/manifest.js';
const task={assetId:'scene-test',issueId:'test'};
writeFileSync(join(dir,'plan.json'),JSON.stringify({assets:{[task.assetId]:{files:[rel],issues:[{id:task.issueId,change:{file:rel}}]}}}));
let slots=1,runs=0,closed=0,activeResponse;
const mock=createServer(async(req,res)=>{
  if(req.url==='/props')return res.end(JSON.stringify({total_slots:slots,default_generation_settings:{n_ctx:40000}}));
  if(req.url==='/v1/models')return res.end(JSON.stringify({data:[{id:'Glimmer-1.5'}]}));
  if(req.url==='/tokenize')return res.end('{"tokens":[1,2]}');
  assert.equal(req.url,'/v1/chat/completions');
  let body='';
  for await(const chunk of req)body+=chunk;
  const data=JSON.parse(body);
  assert.equal(data.id_slot,1);
  assert.equal(data.max_tokens,40000-32768-1024-16*(data.messages.length+1)-2);
  runs++;activeResponse=res;
  res.on('close',()=>closed++);
});
const listen=s=>new Promise(resolve=>s.listen(0,'127.0.0.1',()=>resolve('http://127.0.0.1:'+s.address().port)));
process.env.EVOLUTION_QWEN_URL=await listen(mock);
let mod=await import('./evolution-api.mjs');
const service=createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost');
  mod.handleEvolution(req,res,u.pathname,u);
});
const base=await listen(service);
async function api(path,body,status=200){
  const r=await fetch(base+'/api/evolution/'+path,body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{});
  assert.equal(r.status,status);
  return r.json();
}
async function until(check){
  for(let i=0;i<100;i++){if(await check())return;await sleep(20);}
  assert.fail('queue did not reach expected state');
}
try{
  const {genId}=await api('evolve',task,202);
  await until(async()=> (await api('state')).queue.paused);
  assert.equal(runs,0);
  await api('evolve',task,409);
  slots=2;
  await api('queue',{paused:false});
  await until(()=>runs===1);
  await api('queue',{paused:true});
  await until(()=>closed===1);
  assert.deepEqual((await api('state')).queue.waiting,[genId]);
  mod=await import('./evolution-api.mjs?restart');
  mod.recoverEvolutionQueue();
  const q=(await api('state')).queue;
  assert.ok(q.paused&&!q.running);
  assert.deepEqual(q.waiting,[genId]);
  await api('queue',{paused:false});
  await until(()=>runs===2);
  await api('queue',{paused:true});
  await until(()=>closed===2);
  // Simulate twenty minutes of prior work, then advance to the queue cutoff.
  // A second queued item must remain pending when a retry hits the cutoff.
  const {mock}=await import('node:test');
  mock.timers.enable({apis:['Date','setTimeout'],now:Date.now()});
  try{
    await api('queue',{paused:false});
    await until(()=>runs===3);
    const next=await api('evolve',task,202);
    mock.timers.tick(20*60000);
    activeResponse.end(JSON.stringify({choices:[{message:{content:'测试未产生补丁'},finish_reason:'stop'}]}));
    await until(()=>runs===4);
    mock.timers.tick(10*60000);
    await until(async()=> (await api('state')).queue.paused);
    const state=(await api('state')).queue;
    assert.match(state.reason,/30 分钟/);
    assert.ok(state.waiting.includes(next.genId));
  }finally{mock.timers.reset();}
  console.log('PASS single-slot guard, scene reserve, abort, persisted pause, explicit resume, 30-minute cutoff');
}finally{
  service.close();mock.close();rmSync(dir,{recursive:true,force:true});
}
