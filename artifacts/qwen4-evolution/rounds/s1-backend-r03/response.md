PLAN：
1. static-server.mjs 当前版本已含 import 与 evolution 路由两处改动，无需再打补丁。
2. 新建 tools/evolution-api.mjs：常量、MK/MKO 标记构造器（源码零字面量协议标记）、resolveEvoPath、handleEvolution 全路由。
3. 流水线：reading→thinking→patching→checking→selfhealing(≤2轮)→diffing，meta 落盘、audit、scores、IE 快照、串行队列、启动清理残留世代。
4. 所有异常写 meta.error 并置 failed。

<<<FILE tools/evolution-api.mjs>>>
// Evolution backend for the TigerInBamboo workspace.
// Handles /api/evolution/* and resolves /frontend/evo/<genId>/... overlay paths.
// NOTE: protocol markers are built at runtime via MK/MKO so this source never
// contains literal marker strings (they would break the agent's own file protocol).
import {existsSync,readFileSync,writeFileSync,readdirSync,mkdirSync,cpSync,appendFileSync} from 'fs';
import {join,normalize} from 'path';
import {execFile} from 'child_process';
import {randomUUID} from 'crypto';

const ROOT=normalize(join(new URL('.',import.meta.url).pathname,'..'));
const EVO_DIR=process.env.EVOLUTION_DIR||join(ROOT,'evolution-lab');
const GEN_ROOT=join(EVO_DIR,'generations');
const QWEN=(process.env.EVOLUTION_QWEN_URL||'http://127.0.0.1:8081').replace(/\/$/,'');
const MODEL=process.env.EVOLUTION_QWEN_MODEL||'qwen4-35b-a3b-ultra';
const GEN_RE=/^[A-Za-z0-9_-]+$/;
const MK=(s)=>'<'+'<<'+s+'>>'+'>';
const MKO=(s)=>'<'+'<<'+s;
const PATCH_RE=new RegExp(MKO('PATCH')+'[ \\t]*([^\\n]*?)[ \\t]*>>>'+'\\n'+MK('SEARCH')+'\\n([\\s\\S]*?)\\n'+MK('REPLACE')+'\\n([\\s\\S]*?)\\n'+MK('END'),'g');

const SYSTEM_PROMPT=[
 '你是本机 Qwen4，《竹虎溪涧图》的驻场技术美术/动画/行为工程师。',
 '输出协议（严格遵守，路径相对仓库根）：',
 '修改已有文件时输出：',
 MKO('PATCH')+' 路径>>>',
 MK('SEARCH'),
 '原文（必须与文件内容逐字一致且唯一）',
 MK('REPLACE'),
 '新内容',
 MK('END'),
 '一个 PATCH 块里可以有多组 SEARCH/REPLACE。',
 '要求：先写简短 PLAN（不超过 8 行），然后输出补丁块，最后写 DONE。',
 '必须保持模块导出签名不变；改动要让诊断卡的 visible_effect 在画面里肉眼可见；必须保留一个回滚/开关点并在 PLAN 里说明。',
 '不要编造仓库里不存在的接口、文件或函数。除协议内容外不要输出其他东西。',
].join('\n');

// ---------- small helpers ----------
function sendJson(res,code,obj){
  res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});
  res.end(JSON.stringify(obj));
}
function readBody(req){
  return new Promise((resolve,reject)=>{
    const c=[];
    req.on('data',(x)=>c.push(x));
    req.on('end',()=>resolve(Buffer.concat(c)));
    req.on('error',reject);
  });
}
async function readJson(req){
  const raw=await readBody(req);
  if(!raw.length)return {};
  return JSON.parse(raw.toString('utf8'));
}
function loadPlan(){return JSON.parse(readFileSync(join(EVO_DIR,'plan.json'),'utf8'));}
function loadScores(){
  try{return JSON.parse(readFileSync(join(EVO_DIR,'scores.json'),'utf8'));}catch{return [];}
}
function saveScores(a){writeFileSync(join(EVO_DIR,'scores.json'),JSON.stringify(a,null,2));}
function audit(kind,obj){
  try{
    mkdirSync(EVO_DIR,{recursive:true});
    appendFileSync(join(EVO_DIR,'audit.jsonl'),JSON.stringify({t:new Date().toISOString(),kind,...(obj||{})})+'\n');
  }catch(_){/* audit must never break the pipeline */}
}
function listGens(){
  if(!existsSync(GEN_ROOT))return [];
  const out=[];
  for(const d of readdirSync(GEN_ROOT)){
    if(!GEN_RE.test(d))continue;
    try{out.push(JSON.parse(readFileSync(join(GEN_ROOT,d,'meta.json'),'utf8')));}catch(_){/* skip broken */}
  }
  return out.sort((a,b)=>String(a.createdAt||'').localeCompare(String(b.createdAt||'')));
}
function loadMeta(genId){
  if(!GEN_RE.test(String(genId||'')))return null;
  const p=join(GEN_ROOT,genId,'meta.json');
  if(!existsSync(p))return null;
  return JSON.parse(readFileSync(p,'utf8'));
}
function saveMeta(m){
  const dir=join(GEN_ROOT,m.genId);
  mkdirSync(dir,{recursive:true});
  writeFileSync(join(dir,'meta.json'),JSON.stringify(m,null,2));
}
function setStage(meta,msg,progress){
  meta.stage_log=meta.stage_log||[];
  meta.stage_log.push({t:new Date().toISOString(),msg});
  if(typeof progress==='number')meta.progress=progress;
  saveMeta(meta);
}
function excerptAround(text,fnName){
  const lines=text.split('\n');
  let idx=-1;
  if(fnName)idx=lines.findIndex((l)=>l.includes(fnName));
  if(idx<0)return null;
  const s=Math.max(0,idx-60),e=Math.min(lines.length,idx+260);
  return {text:lines.slice(s,e).join('\n'),from:s+1,to:e};
}
function countOcc(hay,needle){
  if(!needle)return 0;
  let c=0,i=0;
  while((i=hay.indexOf(needle,i))!==-1){c++;i+=needle.length;}
  return c;
}
function parsePatches(text){
  const out=[];
  let m;
  PATCH_RE.lastIndex=0;
  while((m=PATCH_RE.exec(text))){
    out.push({path:String(m[1]||'').trim().replace(/^["'`]|["'`]$/g,''),search:m[2],replace:m[3]});
  }
  return out;
}
function extractSummary(content){
  return String(content||'').split(MKO('PATCH'))[0].trim().slice(0,4000);
}
function nodeCheck(file){
  return new Promise((resolve)=>{
    execFile(process.execPath,['--check',file],(err,stdout,stderr)=>{
      resolve({ok:!err,output:String(stderr||stdout||'').slice(0,2000)});
    });
  });
}
function diffU(a,b){
  return new Promise((resolve)=>{
    execFile('diff',['-u',a,b],{maxBuffer:64*1024*1024},(err,stdout)=>{
      if(err&&err.code!==1){resolve('');return;}
      resolve(stdout||'');
    });
  });
}
async function callQwen(messages){
  const prompt=messages.map((m)=>m.content).join('\n');
  const maxTokens=Math.max(4000,Math.min(16000,31000-Math.ceil(prompt.length/2.4)));
  const ac=new AbortController();
  const timer=setTimeout(()=>ac.abort(),30*60*1000);
  const t0=Date.now();
  try{
    const r=await fetch(QWEN+'/v1/chat/completions',{
      method:'POST',
      headers:{'Content-Type':'application/json','Accept':'application/json'},
      body:JSON.stringify({model:MODEL,messages,temperature:0.2,max_tokens:maxTokens}),
      signal:ac.signal,
    });
    const text=await r.text();
    if(!r.ok)throw new Error('qwen http '+r.status+': '+text.slice(0,500));
    const data=JSON.parse(text);
    const choice=(data.choices||[])[0]||{};
    return {content:String(choice.message?.content||''),finish_reason:choice.finish_reason||null,usage:data.usage||null,latency_ms:Date.now()-t0};
  }finally{clearTimeout(timer);}
}

// ---------- IE snapshot cache ----------
let ieCache=null;
try{
  if(existsSync(join(EVO_DIR,'ie-snapshot.json')))ieCache=JSON.parse(readFileSync(join(EVO_DIR,'ie-snapshot.json'),'utf8'));
}catch(_){ieCache=null;}

// ---------- serial queue ----------
const queue=[];
let runningGen=null;
function enqueue(genId){queue.push(genId);pump();}
async function pump(){
  if(runningGen)return;
  const g=queue.shift();
  if(!g)return;
  runningGen=g;
  try{await runPipeline(g);}
  catch(e){
    try{
      const m=loadMeta(g);
      if(m){m.status='failed';m.error=String(e&&e.message||e);m.finishedAt=new Date().toISOString();saveMeta(m);}
    }catch(_){/* ignore */}
  }
  runningGen=null;
  pump();
}

// ---------- pipeline ----------
function buildUserPrompt(meta,asset,issue,baseTexts){
  const parts=[];
  parts.push('【诊断卡】\n'+JSON.stringify(issue,null,2));
  const acc=(asset.roadmap||[]).filter((r)=>r.issue===issue.id).map((r)=>r.acceptance).filter(Boolean).join('\n');
  if(acc)parts.push('【验收标准】\n'+acc);
  if(meta.notes)parts.push('【用户备注】\n'+meta.notes);
  if(ieCache&&ieCache.snapshot)parts.push('【IE 快照证据（截断）】\n'+JSON.stringify(ieCache.snapshot).slice(0,3000));
  if(meta.evidence)parts.push('【附加证据】\n'+JSON.stringify(meta.evidence).slice(0,2000));
  for(const [rel,info] of Object.entries(baseTexts)){
    const tag=info.excerpted?('（节选：函数 '+String(issue.change?.function||'')+' 附近，原文件第 '+info.from+'-'+info.to+' 行）'):'';
    parts.push('【文件 '+rel+tag+'】\n'+(info.shown||info.text));
  }
  return parts.join('\n\n');
}

async function runPipeline(genId){
  const meta=loadMeta(genId);
  if(!meta)return;
  const plan=loadPlan();
  const asset=(plan.assets||{})[meta.assetId];
  if(!asset)throw new Error('asset not found: '+meta.assetId);
  const issue=(asset.issues||[]).find((i)=>i.id===meta.issueId);
  if(!issue)throw new Error('issue not found: '+meta.issueId);
  meta.issue=issue;
  const filesDir=join(GEN_ROOT,genId,'files');

  // 1. reading
  setStage(meta,'reading',0.05);
  const whitelist=new Set(
    [...(asset.files||[]),issue.change?.file,issue.evidence?.file]
      .filter(Boolean).map((f)=>normalize(String(f)))
  );
  const targets=[...new Set([issue.change?.file,issue.evidence?.file].filter(Boolean).map((f)=>normalize(String(f))))];
  for(const t of targets){
    if(!whitelist.has(t))throw new Error('file not in whitelist: '+t);
  }
  // inherit parent overlay
  if(meta.parent&&meta.parent!=='base'&&GEN_RE.test(meta.parent)){
    const src=join(GEN_ROOT,meta.parent,'files');
    if(existsSync(src))cpSync(src,filesDir,{recursive:true});
  }
  mkdirSync(filesDir,{recursive:true});
  const baseTexts={};
  for(const t of targets){
    const ov=join(filesDir,t);
    const repo=join(ROOT,t);
    const src=existsSync(ov)?ov:repo;
    if(!existsSync(src))throw new Error('missing file: '+t);
    const text=readFileSync(src,'utf8');
    baseTexts[t]={text,src,excerpted:false};
    if(text.length>46000&&issue.change?.function){
      const ex=excerptAround(text,issue.change.function);
      if(ex){baseTexts[t].excerpted=true;baseTexts[t].shown=ex.text;baseTexts[t].from=ex.from;baseTexts[t].to=ex.to;}
    }
  }

  // 2. thinking
  setStage(meta,'thinking',0.15);
  let messages=[{role:'system',content:SYSTEM_PROMPT},{role:'user',content:buildUserPrompt(meta,asset,issue,baseTexts)}];
  let lastContent='';
  let healed=0;
  let ok=false;
  meta.attempts=meta.attempts||[];

  while(true){
    const r=await callQwen(messages);
    lastContent=r.content;

    // 3. patching
    setStage(meta,'patching',0.4+0.1*healed);
    const patches=parsePatches(r.content);
    const applied=[];
    const changed=new Set();
    for(const p of patches){
      const rel=normalize(String(p.path||'').replace(/^\.\//,''));
      if(!rel||!whitelist.has(rel)){applied.push({path:p.path,ok:false,err:'path not in whitelist'});continue;}
      const ovFile=join(filesDir,rel);
      const cur=existsSync(ovFile)?readFileSync(ovFile,'utf8'):readFileSync(join(ROOT,rel),'utf8');
      const cnt=countOcc(cur,p.search);
      if(cnt!==1){applied.push({path:p.path,ok:false,err:'SEARCH matched '+cnt+' times (need exactly 1)'});continue;}
      writeFileSync(ovFile,cur.split(p.search).join(p.replace),'utf8');
      applied.push({path:p.path,ok:true});
      changed.add(rel);
    }

    // 4. checking
    setStage(meta,'checking',0.55+0.1*healed);
    let checkOk=true,checkOut='';
    for(const rel of changed){
      if(/\.(js|mjs)$/.test(rel)){
        const c=await nodeCheck(join(filesDir,rel));
        if(!c.ok){checkOk=false;checkOut+=rel+': '+c.output+'\n';}
      }
    }
    meta.attempts.push({n:meta.attempts.length+1,latency_ms:r.latency_ms,finish_reason:r.finish_reason,usage:r.usage,applied,check:{ok:checkOk,output:checkOut.slice(0,2000)}});
    saveMeta(meta);

    if(changed.size&&checkOk){ok=true;break;}
    if(healed>=2)break;

    // 5. selfhealing
    healed++;
    setStage(meta,'selfhealing',0.7);
    const errs=[];
    if(!changed.size)errs.push('没有任何补丁块成功应用。');
    for(const a of applied)if(!a.ok)errs.push('补丁 '+a.path+' 失败：'+a.err);
    if(!checkOk)errs.push('语法检查失败：\n'+checkOut);
    messages.push({role:'assistant',content:lastContent});
    messages.push({role:'user',content:'上一轮补丁未能应用，错误如下。请重新输出完整、修正后的补丁块（严格遵守原协议）：\n'+errs.join('\n')});
  }

  if(!ok){
    meta.status='failed';
    meta.error='patch application failed after '+(meta.attempts.length)+' attempt(s)';
    meta.finishedAt=new Date().toISOString();
    saveMeta(meta);
    audit('evolve-failed',{genId});
    return;
  }

  // 6. diffing
  setStage(meta,'diffing',0.85);
  const diffParts=[];
  const fileStats=[];
  for(const rel of changed){
    const ov=join(filesDir,rel);
    let baseSrc;
    if(baseTexts[rel]&&existsSync(baseTexts[rel].src))baseSrc=baseTexts[rel].src;
    else if(meta.parent&&meta.parent!=='base'&&existsSync(join(GEN_ROOT,meta.parent,'files',rel)))baseSrc=join(GEN_ROOT,meta.parent,'files',rel);
    else baseSrc=join(ROOT,rel);
    const d=await diffU(baseSrc,ov);
    if(d){
      diffParts.push('--- a/'+rel+'\n+++ b/'+rel+'\n'+d);
      fileStats.push({path:rel,added:(d.match(/^\+(?!\+)/gm)||[]).length,removed:(d.match(/^-(?!\-)/gm)||[]).length});
    }else{
      fileStats.push({path:rel,added:0,removed:0});
    }
  }
  meta.diff=diffParts.join('\n');
  meta.files=[...changed];
  meta.fileStats=fileStats;
  meta.summary=extractSummary(lastContent);
  meta.status='done';
  meta.progress=1;
  meta.finishedAt=new Date().toISOString();
  setStage(meta,'done',1);
  audit('evolve',{genId,assetId:meta.assetId,issueId:meta.issueId});
}

// ---------- issue picking ----------
function pickIssueId(plan,assetId){
  const asset=(plan.assets||{})[assetId];
  if(!asset)return null;
  const doneIssues=new Set(listGens().filter((g)=>g.assetId===assetId&&g.status==='done').map((g)=>g.issueId));
  for(const r of (asset.roadmap||[])){
    if(r.issue&&!doneIssues.has(r.issue))return r.issue;
  }
  return (asset.issues&&asset.issues[0]&&asset.issues[0].id)||null;
}

// ---------- HTTP entry ----------
export async function handleEvolution(req,res,pathname,url){
  if(!pathname.startsWith('/api/evolution/'))return false;
  const route=pathname.replace(/^\/api\/evolution/,'').replace(/\/+$/,'')||'/';
  try{
    if(req.method==='GET'&&route==='/state'){
      const plan=loadPlan();
      const gens=listGens();
      const summaries=gens.map((g)=>{
        const {diff,attempts,...rest}=g;
        return rest;
      });
      sendJson(res,200,{
        plan:{
          vision:plan.vision||null,
          dimensions:plan.dimensions||null,
          mechanism:plan.mechanism||null,
          evolution_page:plan.evolution_page||null,
          ie_bridge:plan.ie_bridge||null,
          scoring:plan.scoring||null,
        },
        assets:Object.values(plan.assets||{}).map((a)=>({id:a.id,name:a.name,summary:a.summary,files:a.files,roadmap:a.roadmap,issues:a.issues})),
        generations:summaries,
        scores:loadScores(),
        ie:ieCache,
        queue:{running:runningGen,waiting:[...queue]},
        live:gens.filter((g)=>g.promoted).map((g)=>({genId:g.genId,assetId:g.assetId,at:g.promoted.at})),
      });
      return true;
    }

    if(req.method==='POST'&&route==='/evolve'){
      const body=await readJson(req);
      const plan=loadPlan();
      const assetId=String(body.assetId||'');
      const asset=(plan.assets||{})[assetId];
      if(!asset){sendJson(res,404,{error:'asset not found: '+assetId});return true;}
      let issueId=body.issueId?String(body.issueId):pickIssueId(plan,assetId);
      if(!issueId){sendJson(res,404,{error:'no issue available for '+assetId});return true;}
      const issue=(asset.issues||[]).find((i)=>i.id===issueId);
      if(!issue){sendJson(res,404,{error:'issue not found: '+issueId});return true;}
      const parent=body.parent?String(body.parent):'base';
      if(parent!=='base'&&!loadMeta(parent)){sendJson(res,404,{error:'parent generation not found: '+parent});return true;}
      const roadmapEntry=(asset.roadmap||[]).find((r)=>r.issue===issueId);
      const gen=roadmapEntry?.gen??1;
      const genId=assetId+'-g'+gen+'-'+Date.now().toString(36);
      const now=new Date().toISOString();
      const meta={
        genId,assetId,issueId,gen,parent,
        status:'queued',progress:0,stage_log:[{t:now,msg:'queued'}],attempts:[],
        files:[],diff:'',summary:'',
        issue,evidence:body.evidence||null,notes:body.notes||'',
        previewUrl:'/frontend/evo/'+genId+'/tiger.html',
        baseUrl:'/frontend/evo/'+parent+'/tiger.html',
        createdAt:now,finishedAt:null,
      };
      saveMeta(meta);
      audit('evolve-queued',{genId,assetId,issueId,parent});
      enqueue(genId);
      sendJson(res,202,{genId,status:'queued',pollUrl:'/api/evolution/job?id='+encodeURIComponent(genId)});
      return true;
    }

    if(req.method==='GET'&&route==='/job'){
      const id=url.searchParams.get('id')||'';
      const meta=loadMeta(id);
      if(!meta){sendJson(res,404,{error:'generation not found'});return true;}
      sendJson(res,200,meta);
      return true;
    }

    if(req.method==='GET'&&route==='/generation'){
      const id=url.searchParams.get('id')||'';
      const meta=loadMeta(id);
      if(!meta){sendJson(res,404,{error:'generation not found'});return true;}
      sendJson(res,200,meta);
      return true;
    }

    if(req.method==='POST'&&route==='/promote'){
      const body=await readJson(req);
      const meta=loadMeta(String(body.genId||''));
      if(!meta){sendJson(res,404,{error:'generation not found'});return true;}
      if(meta.status!=='done'){sendJson(res,400,{error:'only done generations can be promoted (status='+meta.status+')'});return true;}
      const ts=Date.now().toString(36)+'-'+randomUUID().slice(0,8);
      const backupDir=join(EVO_DIR,'backups',ts);
      const promoted=[];
      for(const rel of (meta.files||[])){
        const nrel=normalize(rel);
        const repo=join(ROOT,nrel);
        const ov=join(GEN_ROOT,meta.genId,'files',nrel);
        if(!existsSync(ov))continue;
        mkdirSync(join(backupDir,nrel.split('/')[0]||''),{recursive:true});
        mkdirSync(normalize(join(backupDir,nrel,'..')),{recursive:true});
        if(existsSync(repo))cpSync(repo,join(backupDir,nrel));
        cpSync(ov,repo);
        promoted.push(nrel);
      }
      meta.promoted={at:new Date().toISOString(),backupDir};
      saveMeta(meta);
      audit('promote',{genId:meta.genId,promoted});
      sendJson(res,200,{ok:true,promoted,backupDir});
      return true;
    }

    if(req.method==='POST'&&route==='/rollback'){
      const body=await readJson(req);
      const meta=loadMeta(String(body.genId||''));
      if(!meta){sendJson(res,404,{error:'generation not found'});return true;}
      const restored=[];
      const bd=meta.promoted&&meta.promoted.backupDir;
      if(bd&&existsSync(bd)){
        for(const rel of (meta.files||[])){
          const nrel=normalize(rel);
          const bak=join(bd,nrel);
          if(existsSync(bak)){
            mkdirSync(normalize(join(ROOT,nrel,'..')),{recursive:true});
            cpSync(bak,join(ROOT,nrel));
            restored.push(nrel);
          }
        }
      }
      meta.rolledBack={at:new Date().toISOString()};
      saveMeta(meta);
      audit('rollback',{genId:meta.genId,restored});
      sendJson(res,200,{ok:true,restored});
      return true;
    }

    if(req.method==='POST'&&route==='/score'){
      const body=await readJson(req);
      const meta=loadMeta(String(body.genId||''));
      if(!meta){sendJson(res,404,{error:'generation not found'});return true;}
      const entry={
        genId:meta.genId,
        by:body.by||'anonymous',
        scores:body.scores||{},
        total:body.total??null,
        verdict:body.verdict||'',
        comment:body.comment||'',
        at:new Date().toISOString(),
      };
      const scores=loadScores();
      scores.push(entry);
      saveScores(scores);
      meta.score=entry;
      saveMeta(meta);
      audit('score',{genId:meta.genId,total:entry.total,verdict:entry.verdict});
      sendJson(res,200,{ok:true});
      return true;
    }

    if(route==='/ie/snapshot'){
      if(req.method==='GET'){
        sendJson(res,200,ieCache||{snapshot:null,at:null});
        return true;
      }
      if(req.method==='POST'){
        const body=await readJson(req);
        ieCache={snapshot:body.snapshot??null,at:new Date().toISOString()};
        mkdirSync(EVO_DIR,{recursive:true});
        writeFileSync(join(EVO_DIR,'ie-snapshot.json'),JSON.stringify(ieCache,null,2));
        sendJson(res,200,{ok:true});
        return true;
      }
    }

    sendJson(res,404,{error:'unknown evolution route: '+pathname});
    return true;
  }catch(e){
    try{sendJson(res,500,{error:String(e&&e.message||e)});}catch(_){/* headers already sent */}
    return true;
  }
}

// ---------- overlay path resolution ----------
export function resolveEvoPath(pathname){
  let genId,rest;
  const m=/^\/frontend\/evo\/([A-Za-z0-9_-]+)\/(.*)$/.exec(pathname);
  if(m){genId=m[1];rest=m[2];}
  else{
    const m2=/^\/frontend\/evo\/([A-Za-z0-9_-]+)\/?$/.exec(pathname);
    if(!m2)return null;
    genId=m2[1];rest='';
  }
  let rel=rest?('frontend/'+rest):'frontend/tiger.html';
  rel=normalize(rel);
  if(rel.startsWith('..')||rel.includes('\0'))return null;
  if(genId==='base')return {genId,rel,file:join(ROOT,rel)};
  const genDir=normalize(join(GEN_ROOT,genId));
  const f=normalize(join(genDir,'files',rel));
  if(!f.startsWith(genDir))return null;
  return {genId,rel,file:existsSync(f)?f:join(ROOT,rel)};
}

// ---------- startup: mark stale generations as failed ----------
try{
  mkdirSync(EVO_DIR,{recursive:true});
  for(const g of listGens()){
    if(g.status!=='done'&&g.status!=='failed'){
      g.status='failed';
      g.error='server restarted';
      g.finishedAt=new Date().toISOString();
      saveMeta(g);
    }
  }
}catch(_){/* non-fatal */}
<<<END>>>

tools/static-server.mjs 无需补丁：当前文件已包含 `import {handleEvolution,resolveEvoPath} from './evolution-api.mjs';` 以及 `/api/llm/status` 之后的 evolution 路由与 `resolveEvoPath` 回落逻辑，与硬约束一致。

DONE