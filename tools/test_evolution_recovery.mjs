import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdirSync, mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';

// Use an isolated queue and stub Strata; never promote or change the scene.
const dir=mkdtempSync(join(tmpdir(),'tiger-recovery-'));
const rel='frontend/assets/swampTiger/moebiusTiger.js';
const issue={id:'test',change:{file:rel}};
const assetId='tiger-model';
const meta={assetId,issue,issueId:issue.id,status:'thinking',parent:'base',attempts:[]};
writeFileSync(join(dir,'plan.json'),JSON.stringify({assets:{[assetId]:{files:[rel],issues:[issue]}}}));
for(const genId of ['interrupted','blocked']){
  const path=join(dir,'generations',genId);
  mkdirSync(path,{recursive:true});
  writeFileSync(join(path,'meta.json'),JSON.stringify({...meta,genId,notes:genId}));
}
let requests=0;
const server=createServer(async(req,res)=>{
  if(req.url==='/props')return res.end(JSON.stringify({total_slots:2,default_generation_settings:{n_ctx:1048576}}));
  if(req.url==='/v1/models')return res.end(JSON.stringify({data:[{id:'Glimmer-1.5'}]}));
  if(req.url==='/tokenize')return res.end(JSON.stringify({tokens:[1,2,3]}));
  assert.equal(req.url,'/v1/chat/completions');
  let body='';
  for await(const chunk of req)body+=chunk;
  const {messages,max_tokens,chat_template_kwargs,id_slot}=JSON.parse(body);
  assert.equal(id_slot,1);
  assert.equal(chat_template_kwargs.reasoning_effort,'medium');
  assert.match(messages[0].content,/tiger-model-g7-mxkm8cqb/);
  assert.equal(max_tokens,16384);
  const blocked=messages[1].content.includes('## 用户备注 notes\nblocked');
  const partial=`<<<PATCH>>> ${rel}\n<<<SEARCH>>>\n  tigerGroup.userData.tailSegs = tailSegs;\n`;
  const content=blocked?'BLOCKED: 请检查 V3':requests++===0?partial:
    partial+'<<<REPLACE>>>\n  tigerGroup.userData.tailSegs = tailSegs; // test\n<<<END>>>';
  res.end(JSON.stringify({choices:[{message:{content},finish_reason:'stop'}]}));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
try{
  process.env.EVOLUTION_DIR=dir;
  process.env.EVOLUTION_QWEN_URL=`http://127.0.0.1:${server.address().port}/v1/`;
  const {recoverEvolutionQueue}=await import('./evolution-api.mjs');
  recoverEvolutionQueue();
  const read=id=>JSON.parse(readFileSync(join(dir,'generations',id,'meta.json')));
  for(let i=0;i<200;i++){
    if([read('interrupted'),read('blocked')].every(m=>['failed','done'].includes(m.status)))break;
    await wait(50);
  }
  const result=read('interrupted');
  assert.equal(result.status,'done',result.error);
  assert.equal(result.restarts,1);
  assert.equal(result.attempts.length,2);
  assert.match(result.attempts[0].check.output,/REPLACE/);
  assert.match(result.diff,/\/\/ test/);
  assert.match(read('blocked').error,/^BLOCKED:/);
  assert.equal(read('blocked').status,'failed');
  console.log('PASS: recovery, tiger contract, truncated patch retry, blocked task');
}finally{
  server.close();
}
