PLAN:
1. 修 `runDiff`：调用方只传 3 参导致内部 `origText/newText` 为 undefined，被误判"内容相同"而返回空 diff → 改为直接读盘比较并传原文。
2. 修 `resolveEvoPath`：meta.files 里的 rel 已含 `frontend/` 前缀，测试用它拼预览 URL 会被二次加前缀 → 改为多候选（原样 / 加前缀）择一存在者。
3. 修 `applyBlocks` 用函数式 replace，避免 `$&` 等替换模式破坏补丁。
4. 强化语法闸门：`.js` 失败时再以 `.mjs` 复核（排除 CJS/ESM 误报），两者都失败才算错；无块可应用/SEARCH 失败/语法失败均回喂重试。
5. static-server 两处接线已存在，仅微调 evo 分支写法保持一致。

<<<FILE tools/evolution-api.mjs>>>
// Evolution backend for the TigerInBamboo "Bamboo Tiger Stream" scene.
// Serves /api/evolution/* (plan state, evolve jobs, promote/rollback/score, IE snapshots)
// and resolves /frontend/evo/<genId>/<rel> overlay paths for previewing candidate generations.
// Only node builtins are used. The Qwen4 protocol markers are built at runtime so that
// this source file never contains a literal marker string.
import {readFileSync,writeFileSync,existsSync,mkdirSync,readdirSync,rmSync,copyFileSync,statSync} from 'fs';
import {join,normalize,dirname,relative} from 'path';
import {execFile} from 'child_process';

const ROOT=normalize(join(new URL('.',import.meta.url).pathname,'..'));
const EVO_DIR=process.env.EVOLUTION_DIR||join(ROOT,'evolution-lab');
const QWEN=(process.env.EVOLUTION_QWEN_URL||'http://127.0.0.1:8081').replace(/\/$/,'');
const MODEL=process.env.EVOLUTION_QWEN_MODEL||'qwen4-35b-a3b-ultra';
const GEN_ROOT=join(EVO_DIR,'generations');
const BACKUP_ROOT=join(EVO_DIR,'backups');
const PLAN_FILE=join(EVO_DIR,'plan.json');
const SCORES_FILE=join(EVO_DIR,'scores.json');
const AUDIT_FILE=join(EVO_DIR,'audit.jsonl');
const IE_FILE=join(EVO_DIR,'ie-snapshot.json');
const LLM_TIMEOUT_MS=30*60*1000;
const BIG_FILE=46000;

// ---- runtime-built protocol markers (never literal in this file) ----
const MK=(s)=>'<'+'<<'+s+'>>'+'>';
const OPEN=(s)=>'<'+'<<'+s;
const CLOSE='>>'+'>';
const escRe=(s)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const RE_BLOCK=new RegExp(
  escRe(OPEN('PATCH'))+'[ \\t]*([^\\r\\n]+?)'+escRe(CLOSE)+'\\r?\\n'+
  escRe(MK('SEARCH'))+'\\r?\\n([\\s\\S]*?)\\r?\\n'+
  escRe(MK('REPLACE'))+'\\r?\\n([\\s\\S]*?)\\r?\\n'+
  escRe(MK('END')),'g');
const RE_ANY_BLOCK=new RegExp(escRe(OPEN('PATCH')),'g');

// ---- small fs/json helpers ----
function readJson(f,d){try{return JSON.parse(readFileSync(f,'utf8'));}catch{return d;}}
function writeJson(f,o){mkdirSync(dirname(f),{recursive:true});writeFileSync(f,JSON.stringify(o,null,2));}
function appendJsonl(f,o){mkdirSync(dirname(f),{recursive:true});writeFileSync(f,JSON.stringify(o)+'\n',{flag:'a'});}
function audit(action,extra){try{appendJsonl(AUDIT_FILE,{t:new Date().toISOString(),action,...(extra||{})});}catch{}}
function safeId(s){return typeof s==='string'&&/^[A-Za-z0-9_-]+$/.test(s);}
function safeRel(rel){
  if(typeof rel!=='string'||!rel)return null;
  let r=normalize(rel).replace(/\\/g,'/');
  if(r.startsWith('/')||/^[A-Za-z]:/.test(r))return null;
  while(r.startsWith('./'))r=r.slice(2);
  if(!r||r==='.'||r.startsWith('../')||r==='..')return null;
  return r;
}
function within(parent,target){const r=relative(parent,target);return r&&!r.startsWith('..')&&!/^([A-Za-z]:)?[/\\]$/.test(r);}
function nowIso(){return new Date().toISOString();}

// ---- plan / assets ----
function loadPlan(){return readJson(PLAN_FILE,{})||{};}
function findAsset(plan,assetId){
  const a=plan&&plan.assets?plan.assets:null;
  if(!a)return null;
  if(a[assetId])return {id:assetId,...a[assetId]};
  if(Array.isArray(a)){const f=a.find((x)=>x&&x.id===assetId);if(f)return f;}
  return null;
}
function assetList(plan){
  const a=(plan&&plan.assets)||{};
  if(Array.isArray(a))return a;
  return Object.keys(a).map((k)=>({id:k,...a[k]}));
}

// ---- generation meta ----
function genDir(genId){return join(GEN_ROOT,genId);}
function metaFile(genId){return join(genDir(genId),'meta.json');}
function loadMeta(genId){if(!safeId(genId))return null;return readJson(metaFile(genId),null);}
function saveMeta(meta){
  if(!meta||!meta.genId)return;
  mkdirSync(genDir(meta.genId),{recursive:true});
  writeJson(metaFile(meta.genId),meta);
}
function allMetas(){
  if(!existsSync(GEN_ROOT))return [];
  const out=[];
  for(const d of readdirSync(GEN_ROOT)){
    const m=readJson(join(GEN_ROOT,d,'meta.json'),null);
    if(m&&m.genId)out.push(m);
  }
  return out.sort((a,b)=>String(a.createdAt||'').localeCompare(String(b.createdAt||'')));
}
function markStale(){
  try{
    if(!existsSync(GEN_ROOT))return;
    for(const d of readdirSync(GEN_ROOT)){
      const f=join(GEN_ROOT,d,'meta.json');
      const m=readJson(f,null);
      if(!m)continue;
      if(m.status!=='done'&&m.status!=='failed'){
        m.status='failed';
        m.error='server restarted';
        m.finishedAt=nowIso();
        (m.stage_log=m.stage_log||[]).push({t:nowIso(),msg:'marked failed: server restarted'});
        writeJson(f,m);
      }
    }
  }catch(e){console.error('evolution: markStale failed',e);}
}
markStale();

// ---- queue (serial: only one Qwen4 call at a time) ----
let runningGenId=null;
const waiting=[];
let pumping=false;
function enqueue(genId){
  waiting.push(genId);
  pump();
}
function pump(){
  if(pumping)return;
  pumping=true;
  (async()=>{
    try{
      while(waiting.length){
        const genId=waiting.shift();
        runningGenId=genId;
        const meta=loadMeta(genId);
        if(!meta){continue;}
        try{
          await runPipeline(meta);
        }catch(e){
          meta.status='failed';
          meta.error=String((e&&e.message)||e);
          meta.finishedAt=nowIso();
          (meta.stage_log=meta.stage_log||[]).push({t:nowIso(),msg:'failed: '+meta.error});
          saveMeta(meta);
          audit('evolve_failed',{genId,error:meta.error});
        }finally{
          runningGenId=null;
        }
      }
    }finally{
      pumping=false;
    }
  })();
}

// ---- Qwen4 ----
function clampMaxTokens(promptChars){
  const n=31000-Math.ceil((promptChars||0)/2.4);
  return Math.max(4000,Math.min(16000,n));
}
async function callQwen(messages,promptChars){
  const body={
    model:MODEL,
    messages,
    temperature:0.2,
    max_tokens:clampMaxTokens(promptChars),
  };
  const ac=new AbortController();
  const timer=setTimeout(()=>ac.abort(),LLM_TIMEOUT_MS);
  try{
    const r=await fetch(QWEN+'/v1/chat/completions',{
      method:'POST',
      headers:{'Content-Type':'application/json','Accept':'application/json'},
      body:JSON.stringify(body),
      signal:ac.signal,
    });
    const text=await r.text();
    let data=null;
    try{data=JSON.parse(text);}catch{data=null;}
    if(!r.ok){
      const err=new Error('qwen4 http '+r.status+': '+String(text).slice(0,500));
      err.httpStatus=r.status;
      throw err;
    }
    if(!data)throw new Error('qwen4 returned non-json');
    const choice=(data.choices&&data.choices[0])||{};
    const msg=choice.message||{};
    const content=typeof msg.content==='string'?msg.content:'';
    if(!content.trim())throw new Error('qwen4 returned empty content (finish_reason='+(choice.finish_reason||'?')+')');
    return {content,finish_reason:choice.finish_reason||null,usage:data.usage||null,latency_ms:null};
  }finally{
    clearTimeout(timer);
  }
}

// ---- prompt ----
function systemPrompt(){
  return [
    '你是本机 Qwen4，《竹虎溪涧图》的驻场技术美术/动画/行为工程师。',
    '你直接修改 three.js 场景源码，让画面里的缺陷被真正修好。',
    '思考要简短，把 token 留给补丁本身；不要输出解释性长文。',
    '',
    '输出协议（严格遵守，路径相对仓库根）：',
    '1) 先写不超过 8 行的中文 PLAN。',
    '2) 修改已有文件使用如下块（一个块里可以有多组 SEARCH/REPLACE）：',
    MK('PATCH')+' 路径',
    MK('SEARCH'),
    '原文（必须与提供的文件内容逐字一致且唯一）',
    MK('REPLACE'),
    '新内容',
    MK('END'),
    '3) 新建文件使用：',
    MK('FILE')+' 路径',
    '完整文件内容',
    MK('END'),
    '4) 不要用 markdown 代码围栏包裹块内容。',
    '',
    '硬性要求：',
    '- 必须保持模块导出签名不变（export 的函数名与参数不变）。',
    '- 改动必须让诊断卡的 visible_effect 在画面里肉眼可见。',
    '- 必须保留一个回滚/开关点（例如一个常量开关或可还原的原始分支），并在 PLAN 里说明如何回滚。',
    '- 不要编造仓库里不存在的接口、文件或函数。',
    '- 你没有可调用工具，只输出文本补丁。',
  ].join('\n');
}

function buildUserPrompt(ctx){
  const parts=[];
  parts.push('## 诊断卡（全文）');
  parts.push(JSON.stringify(ctx.issue,null,2));
  parts.push('');
  parts.push('## 该资产验收标准 acceptance');
  parts.push(ctx.acceptance||'(未提供)');
  parts.push('');
  parts.push('## 用户备注 notes');
  parts.push(ctx.notes||'(无)');
  parts.push('');
  parts.push('## IE 快照证据（截断 3000 字符）');
  parts.push(String(ctx.ieEvidence||'(无)').slice(0,3000));
  parts.push('');
  for(const f of ctx.files){
    parts.push('## 文件原文: '+f.path+(f.excerpt?'（节选：仅 change.function 附近，前 60 行到后 260 行）':''));
    parts.push(f.text);
    parts.push('');
  }
  if(ctx.extra)parts.push(ctx.extra);
  return parts.join('\n');
}

// ---- patch parsing / applying ----
function parsePatches(text){
  const blocks=[];
  RE_BLOCK.lastIndex=0;
  let m;
  while((m=RE_BLOCK.exec(text))!==null){
    blocks.push({path:String(m[1]||'').trim(),search:m[2],replace:m[3]});
    if(m.index===RE_BLOCK.lastIndex)RE_BLOCK.lastIndex++;
  }
  RE_ANY_BLOCK.lastIndex=0;
  const first=RE_ANY_BLOCK.exec(text);
  const summary=(first?text.slice(0,first.index):text).trim();
  return {blocks,summary};
}

function applyBlocks(blocks,work,allowed){
  const applied=[];
  for(const b of blocks){
    const rel=safeRel(b.path);
    if(!rel){applied.push({path:b.path,ok:false,err:'illegal path'});continue;}
    if(!allowed.has(rel)){applied.push({path:rel,ok:false,err:'path not in whitelist'});continue;}
    if(!(rel in work)){applied.push({path:rel,ok:false,err:'file not read'});continue;}
    const cur=work[rel];
    const needle=String(b.search||'');
    if(!needle){applied.push({path:rel,ok:false,err:'empty SEARCH'});continue;}
    let count=0,idx=-1;
    for(;;){
      const j=cur.indexOf(needle,idx+0);
      if(j<0)break;
      count++;idx=j+needle.length;
      if(count>2)break;
    }
    if(count!==1){applied.push({path:rel,ok:false,err:'SEARCH matched '+count+' times (need exactly 1)'});continue;}
    // function replacement: never interpret $& / $1 / $` patterns in the payload
    work[rel]=cur.replace(needle,()=>String(b.replace||''));
    applied.push({path:rel,ok:true});
  }
  return applied;
}

function nodeCheck(file){
  return new Promise((resolve)=>{
    execFile(process.execPath,['--check',file],(err,so,se)=>{
      if(!err)return resolve({ok:true,output:''});
      resolve({ok:false,output:String((se||'')+(so||'')||err.message||err)});
    });
  });
}

// node --check treats .js as CommonJS unless a package.json says module.
// A module-syntax file would then report a false positive, so re-check as .mjs.
const MODULE_SYNTAX_RE=/Cannot use (import|export)|Unexpected token 'export'|Unexpected token 'import'|Cannot use import statement outside a module|Cannot use export statement outside a module/;
async function syntaxGate(file,text){
  const first=await nodeCheck(file);
  if(first.ok)return {ok:true,output:''};
  if(!MODULE_SYNTAX_RE.test(first.output||''))return first;
  const mjs=file.replace(/\.js$/i,'.mjs');
  if(mjs===file)return first;
  try{
    mkdirSync(dirname(mjs),{recursive:true});
    writeFileSync(mjs,text);
    const second=await nodeCheck(mjs);
    try{rmSync(mjs,{force:true});}catch{}
    if(second.ok)return {ok:true,output:''};
    return second;
  }catch(e){
    return {ok:false,output:first.output+'\n(mjs recheck failed: '+String((e&&e.message)||e)+')'};
  }
}

function synthDiff(origText,newText,rel){
  const a=String(origText||'').split('\n');
  const b=String(newText||'').split('\n');
  const lines=['--- a/'+rel,'+++ b/'+rel,'@@ -1,'+a.length+' +1,'+b.length+' @@'];
  for(const l of a)lines.push('-'+l);
  for(const l of b)lines.push('+'+l);
  return {diff:lines.join('\n'),added:b.length,removed:a.length};
}
function countDiff(text){
  let added=0,removed=0;
  for(const line of String(text||'').split('\n')){
    if(line.startsWith('+++')||line.startsWith('---'))continue;
    if(line.startsWith('+'))added++;
    else if(line.startsWith('-'))removed++;
  }
  return {added,removed};
}
function runDiff(origFile,newFile,rel,origText,newText){
  return new Promise((resolve)=>{
    const fallback=()=>{
      let a=origText,b=newText;
      try{if(a===undefined||a===null)a=readFileSync(origFile