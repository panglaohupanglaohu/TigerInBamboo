PLAN:
1. static-server.mjs 磁盘上已含 import 与两处改动，无需再 PATCH（避免重复块）。
2. 重写 evolution-api.mjs：resolveEvoPath 用更宽松正则（`/frontend/evo/<gen>[/rest]`，空 rest→tiger.html，base 永远回落原文件，防穿越）。
3. 补丁解析改为「标记扫描器」：容忍 ``` 围栏、缺 PATCH 头、FILE 整文件块、路径带引号/后缀；SEARCH 支持逐字唯一 + 行尾空白宽松回退。
4. 自修复回喂时附带当前文件内容，最多 3 轮；node --check 用 process.execPath。
5. 所有标记用 MK()/new RegExp 拼接，源码中不出现字面量三尖括号标记。
6. 其余按规格：串行队列、meta 落盘、promote/rollback/score/ie/audit、启动清理残留。

<<<FILE tools/evolution-api.mjs>>>
// Evolution backend for the TigerInBamboo "bamboo-tiger" scene lab.
// Handles /api/evolution/* and resolves /frontend/evo/<genId>/<rel> overlays.
// Only node builtins: http(fs/path/child_process/crypto). ESM, node v22.
import {existsSync,mkdirSync,readdirSync,readFileSync,writeFileSync,appendFileSync,copyFileSync} from 'fs';
import {join,normalize,dirname,isAbsolute} from 'path';
import {spawnSync} from 'child_process';
import {createHash} from 'crypto';

const ROOT=normalize(join(new URL('.',import.meta.url).pathname,'..'));
const EVO_DIR=process.env.EVOLUTION_DIR||join(ROOT,'evolution-lab');
const GEN_DIR=join(EVO_DIR,'generations');
const PLAN_FILE=join(EVO_DIR,'plan.json');
const SCORES_FILE=join(EVO_DIR,'scores.json');
const AUDIT_FILE=join(EVO_DIR,'audit.jsonl');
const IE_FILE=join(EVO_DIR,'ie-snapshot.json');
const BACKUP_DIR=join(EVO_DIR,'backups');
const QWEN=(process.env.EVOLUTION_QWEN_URL||'http://127.0.0.1:8081').replace(/\/$/,'');
const MODEL=process.env.EVOLUTION_QWEN_MODEL||'qwen4-35b-a3b-ultra';
const LLM_TIMEOUT_MS=30*60*1000;
const MAX_FILE_CHARS=46000;
const MAX_ROUNDS=3;

// Marker builders: the literal triple-angle markers must never appear in this source.
const MK=(s)=>'<'+'<<'+s+'>>'+'>';
const MARK_RE=new RegExp('<\\s*<<\\s*(PATCH|FILE|SEARCH|REPLACE|END)\\s*>>\\s*([^\\n]*)','g');
const FENCE_RE=/^[ \t]*`{3}/;
const FENCE_BEFORE_RE=new RegExp('^[ \\t]*<[ \\t]*<<[ \\t]*(PATCH|FILE|SEARCH|END)[ \\t]*>>');

// ---------- small helpers ----------
const nowIso=()=>new Date().toISOString();
const sha1=(s)=>createHash('sha1').update(String(s)).digest('hex').slice(0,12);
function normRel(p){
  let s=String(p==null?'':p).replace(/\\/g,'/').trim();
  if(s.startsWith('/'))s=s.slice(1);
  s=normalize(s);
  return s;
}
function safeRel(rel){
  const r=normRel(rel);
  if(!r||isAbsolute(r))return null;
  if(r==='..'||r.startsWith('../')||r.split('/').includes('..'))return null;
  return r;
}
function readJson(file,def){
  try{if(!existsSync(file))return def;return JSON.parse(readFileSync(file,'utf8'));}catch(e){return def;}
}
function writeJson(file,obj){
  mkdirSync(dirname(file),{recursive:true});
  writeFileSync(file,JSON.stringify(obj,null,2),'utf8');
}
function audit(obj){
  try{mkdirSync(EVO_DIR,{recursive:true});appendFileSync(AUDIT_FILE,JSON.stringify(Object.assign({at:nowIso()},obj))+'\n','utf8');}catch(e){}
}
function copyDir(src,dst){
  mkdirSync(dst,{recursive:true});
  for(const e of readdirSync(src,{withFileTypes:true})){
    const s=join(src,e.name),d=join(dst,e.name);
    if(e.isDirectory())copyDir(s,d);
    else if(e.isFile())copyFileSync(s,d);
  }
}
function loadPlan(){
  const p=readJson(PLAN_FILE,null);
  if(!p||typeof p!=='object')throw new Error('plan.json missing or invalid at '+PLAN_FILE);
  if(!p.assets||typeof p.assets!=='object')throw new Error('plan.json has no assets');
  return p;
}
function listGens(){
  try{
    if(!existsSync(GEN_DIR))return [];
    return readdirSync(GEN_DIR)
      .map((d)=>readJson(join(GEN_DIR,d,'meta.json'),null))
      .filter(Boolean)
      .sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
  }catch(e){return [];}
}
function getGen(id){
  const g=safeRel(String(id||''));
  if(!g||g.includes('/'))return null;
  return readJson(join(GEN_DIR,g,'meta.json'),null);
}
function writeMeta(meta){
  try{mkdirSync(join(GEN_DIR,meta.genId),{recursive:true});writeJson(join(GEN_DIR,meta.genId,'meta.json'),meta);}catch(e){}
}
function findIssue(asset,issueId){
  const list=Array.isArray(asset.issues)?asset.issues:[];
  return list.find((i)=>i&&i.id===issueId)||null;
}
function firstPendingIssue(asset){
  const gens=listGens().filter((m)=>m.assetId===asset.id);
  const doneIds=new Set(gens.filter((m)=>m.status==='done').map((m)=>m.issueId));
  const rm=Array.isArray(asset.roadmap)?asset.roadmap:[];
  for(const r of rm){ if(r&&r.issue&&!doneIds.has(r.issue))return r.issue; }
  for(const i of (Array.isArray(asset.issues)?asset.issues:[])){ if(i&&i.id&&!doneIds.has(i.id))return i.id; }
  return null;
}

// ---------- overlay resolution ----------
export function resolveEvoPath(pathname){
  let p=String(pathname==null?'':pathname);
  try{p=decodeURIComponent(p);}catch(e){}
  const m=/^\/frontend\/evo\/([A-Za-z0-9_-]+)\/?(.*)$/.exec(p);
  if(!m)return null;
  const genId=m[1];
  let rel=safeRel(m[2]||'');
  if(!rel)rel='tiger.html';
  if(!rel)return null;
  if(genId!=='base'){
    const ov=join(GEN_DIR,genId,'files',rel);
    const ovN=normalize(ov);
    if(ovN.startsWith(normalize(GEN_DIR)+sepChar())&&existsSync(ov)){
      try{if(statIsFile(ov))return {genId,rel,file:ov};}catch(e){}
    }
  }
  const orig=normalize(join(ROOT,rel));
  if(!orig.startsWith(normalize(ROOT)))return null;
  return {genId,rel,file:orig};
}
function sepChar(){return '/';}
function statIsFile(f){try{return readStatIsFile(f);}catch(e){return false;}}
function readStatIsFile(f){const st=statImpl(f);return !!st&&st.isFile();}
let statImpl=null;
try{statImpl=(await import('fs')).statSync;}catch(e){statImpl=()=>null;}

// ---------- HTTP helpers ----------
function send(res,code,obj){
  const body=JSON.stringify(obj);
  res.writeHead(code,{
    'Content-Type':'application/json; charset=utf-8',
    'Cache-Control':'no-store',
    'Content-Length':Buffer.byteLength(body),
  });
  res.end(body);
  return true;
}
function readBody(req){
  return new Promise((resolve,reject)=>{
    const chunks=[];
    req.on('data',(c)=>chunks.push(c));
    req.on('end',()=>resolve(Buffer.concat(chunks)));
    req.on('error',reject);
  });
}
async function readJsonBody(req){
  const raw=await readBody(req);
  if(!raw.length)return {};
  return JSON.parse(raw.toString('utf8'));
}

// ---------- queue ----------
let running=null;
const waiting=[];
function pump(){
  if(running)return;
  const id=waiting.shift();
  if(!id){return;}
  running=id;
  const meta=getGen(id);
  if(!meta){running=null;pump();return;}
  runGen(meta).catch((e)=>{
    meta.status='failed';
    meta.error=String((e&&e.stack)||e);
    meta.finishedAt=nowIso();
    writeMeta(meta);
  }).finally(()=>{running=null;pump();});
}

// ---------- Qwen4 call ----------
function extractContent(data,raw){
  if(data&&Array.isArray(data.choices)&&data.choices.length){
    const c=data.choices[0];
    const msg=c.message||{};
    let t=msg.content;
    if(Array.isArray(t))t=t.map((x)=>(x&&typeof x==='object')?(x.text||''):String(x==null?'':x)).join('');
    if(typeof t==='string'&&t.trim())return t;
    if(typeof c.text==='string'&&c.text.trim())return c.text;
    if(typeof msg.reasoning_content==='string'&&msg.reasoning_content.trim()&&!t)return msg.reasoning_content;
  }
  if(typeof raw==='string'&&raw.indexOf(MK('SEARCH'))>=0)return raw;
  return '';
}
async function callQwen(messages){
  const prompt=messages.map((m)=>String(m.content||'')).join('\n');
  const max_tokens=Math.max(4000,Math.min(16000,31000-Math.ceil(prompt.length/2.4)));
  const ac=new AbortController();
  const timer=setTimeout(()=>ac.abort(),LLM_TIMEOUT_MS);
  const t0=Date.now();
  try{
    const r=await fetch(QWEN+'/v1/chat/completions',{
      method:'POST',
      headers:{'Content-Type':'application/json','Accept':'application/json'},
      body:JSON.stringify({model:MODEL,messages,temperature:0.2,max_tokens,stream:false}),
      signal:ac.signal,
    });
    const text=await r.text();
    let data=null;
    try{data=JSON.parse(text);}catch(e){data=null;}
    if(!r.ok){
      throw new Error('qwen http '+r.status+': '+String(text).slice(0,800));
    }
    return {
      content:extractContent(data,text),
      latency_ms:Date.now()-t0,
      usage:(data&&data.usage)||null,
      finish_reason:(data&&data.choices&&data.choices[0]&&(data.choices[0].finish_reason||(data.choices[0].message&&data.choices[0].message.finish_reason)))||null,
    };
  }finally{clearTimeout(timer);}
}

// ---------- prompt ----------
const SYSTEM_PROMPT=[
  '你是本机 Qwen4，《竹虎溪涧图》的驻场技术美术 / 动画 / 行为工程师。',
  '任务：针对给出的单张诊断卡，产出最小、可回滚、肉眼可见的补丁。思考简短，把 token 留给补丁。',
  '',
  '输出协议（严格遵守，路径相对仓库根）：',
  '1) 修改已有文件：',
  MK('PATCH 路径'),
  MK('SEARCH'),
  '原文（必须与文件内容逐字一致且唯一）',
  MK('REPLACE'),
  '新内容',
  MK('END'),
  '一个 PATCH 块里可以有多组 SEARCH/REPLACE。',
  '2) 新建文件：',
  MK('FILE 路径'),
  '完整文件内容',
  MK('END'),
  '不要用 markdown 代码围栏包裹块内容。先写简短中文 PLAN（不超过 8 行），然后输出块，最后写 DONE。',
  '硬性要求：保持模块导出签名不变；改动必须让 visible_effect 在画面里肉眼可见；必须保留一个回滚/开关点（常量或 URL 参数）并在 PLAN 里说明。',
  'SEARCH 原文必须逐字复制自下面给出的文件内容（含缩进），且在该文件中只出现一次。'
].join('\n');

function stripFences(text){
  const lines=String(text).split('\n');
  const out=[];
  for(let i=0;i<lines.length;i++){
    if(FENCE_RE.test(lines[i])){
      let j=i+1;
      while(j<lines.length&&lines[j].trim()==='')j++;
      if(j<lines.length&&FENCE_BEFORE_RE.test(lines[j].trim()))continue;
    }
    out.push(lines[i]);
  }
  return out.join('\n');
}
function cleanPathArg(s){
  let t=String(s==null?'':s).trim();
  t=t.replace(/^(path|file|路径|文件)\s*[:：]\s*/i,'').trim();
  t=t.replace(/^["'`]+/,'').replace(/["'`]+$/,'').trim();
  return normRel(t);
}
function parseBlocks(raw){
  const text=stripFences(raw);
  const marks=[];
  MARK_RE.lastIndex=0;
  let m;
  while((m=MARK_RE.exec(text))){
    marks.push({name:m[1],arg:m[2]||'',start:m.index,end:m.index+m[0].length});
  }
  const blocks=[];
  let curPath='',curKind='patch',fileStart=-1;
  for(let i=0;i<marks.length;i++){
    const k=marks[i];
    if(k.name==='PATCH'){curPath=cleanPathArg(k.arg);curKind='patch';continue;}
    if(k.name==='FILE'){curPath=cleanPathArg(k.arg);curKind='file';fileStart=k.end;continue;}
    if(k.name==='SEARCH'){
      const r=marks[i+1]||null;
      const e=(r&&r.name==='REPLACE')?r:null;
      const d=(e&&marks[i+2]&&marks[i+2].name==='END')?marks[i+2]:null;
      if(!e||!d){i+=d?2:1;continue;}
      blocks.push({kind:'patch',path:curPath,search:text.slice(k.end,e.start),replace:text.slice(e.end,d.start)});
      i+=2;continue;
    }
    if(k.name==='END'){
      if(curKind==='file'&&fileStart>=0){
        blocks.push({kind:'file',path:curPath,content:text.slice(fileStart,k.start)});
        fileStart=-1;
      }
      continue;
    }
  }
  return blocks;
}
function resolveAllowed(target,allowed){
  const t=safeRel(target);
  if(!t)return null;
  if(allowed.has(t))return t;
  for(const a of allowed){
    if(a.endsWith('/'+t)||t.endsWith('/'+a))return a;
  }
  return null;
}
function findUnique(text,search){
  if(!search)return -1;
  const i=text.indexOf(search);
  if(i<0)return -1;
  if(text.indexOf(search,i+1)>=0)return -2;
  return i;
}
function findUniqueLoose(text,search){
  const trim=(s)=>s.replace(/[ \t]+$/,'');
  const A=text.split('\n').map(trim);
  const B=search.split('\n').map(trim);
  if(!B.length||B.length>A.length)return null;
  const hits=[];
  for(let i=0;i+B.length<=A.length;i++){
    let ok=true;
    for(let j=0;j<B.length;j++){if(A[i+j]!==B[j]){ok=false;break;}}
    if(ok)hits.push(i);
  }
  if(hits.length!==1)return null;
  const raw=text.split('\n');
  let off=0;
  for(let k=0;k<hits[0];k++)off+=raw[k].length+1;
  const seg=raw.slice(hits[0],hits[0]+B.length).join('\n');
  return {start:off,end:off+seg.length};
}
function applyBlocks(blocks,sources,allowed){
  const results=[];
  const keys=Object.keys(sources);
  for(const b of blocks){
    let rel=b.path?resolveAllowed(b.path,allowed):null;
    if(!rel&&b.path){
      for(const k of keys){if(k.endsWith('/'+normRel(b.path))||normRel(b.path).endsWith('/'+k)){rel=k;break;}}
    }
    if(!rel&&keys.length===1)rel=keys[0];
    if(!rel){results.push({path:b.path||'(未声明路径)',ok:false,err:'路径不在白名单内'});continue;}
    if(!sources[rel]){results.push({path:rel,ok:false,err:'该文件未被读取'});continue;}
    const s=sources[rel];
    if(b.kind==='file'){
      let c=String(b.content||'');
      if(c.startsWith('\n'))c=c.slice(1);
      if(c.endsWith('\n')&&!c.endsWith('\n\n'))c+='\n';
      if(c===s.full){results.push({path:rel,ok:true,noop:true});continue;}
      s.text=c;s.changed=true;
      results.push({path:rel,ok:true});
      continue;
    }
    const search=String(b.search||'').replace(/\r\n/g,'\n');
    const replace=String(b.replace||'').replace(/\r\n/g,'\n');
    if(!search.trim()){results.push({path:rel,ok:false,err:'SEARCH 为空'});continue;}
    let idx=findUnique(s.text,search);
    if(idx===-1){
      const loose=findUniqueLoose(s.text,search);
      if(loose){s.text=s.text.slice(0,loose.start)+replace+s.text.slice(loose.end);s.changed=true;results.push({path:rel,ok:true,loose:true});continue;}
      results.push({path:rel,ok:false,err:'SEARCH 未在文件中出现'});
      continue;
    }
    if(idx===-2){results.push({path:rel,ok:false,err:'SEARCH 在文件中出现多次，不唯一'});continue;}
    s.text=s.text.slice(0,idx)+replace+s.text.slice(idx+search.length);
    s.changed=true;
    results.push({path:rel,ok:true});
  }
  return results;
}
function syntaxCheck(file){
  try{
    const r=spawnSync(process.execPath,['--check',file],{encoding:'utf8',maxBuffer:16*1024*1024});
    const out=String((r&&r.stdout)||'')+String((r&&r.stderr)||'');
    return {ok:!!r&&r.status===0,output:out};
  }catch(e){return {ok:false,output:String(e)};}
}
function excerptAround(text,fnName){
  const lines=text.split('\n');
  if(lines.length<=320)return {text,excerpt:false,offset:1};
  let idx=0;
  if(fnName){
    const name=String(fnName).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    const re=new RegExp('(^|[^A-Za-z0-9_$])'+name+'\\s*[=(:]');
    for(let i=0;i<lines.length;i++){if(re.test(lines[i])){idx=i;break;}}
  }
  const start=Math.max(0,idx-60),end=Math.min(lines.length,idx+260);
  return {text:lines.slice(start,end).join('\n'),excerpt:true,offset:start+1};
}
function simpleDiff(a,b,la,lb){
  const A=String(a).split('\n'),B=String(b).split('\n');
  let s=0;while(s<A.length&&s<B.length&&A[s]===B[s])s++;
  let e=0;while(e<A.length-s&&e<B.length-s&&A[A.length-1-e]===B[B.length-1-e])e++;
  const mid=A.length-e;
  const del=A.slice(s,mid),ins=B.slice(s,B.length-e);
  if(!ins.length&&!del.length)return {text:'',added:0,removed:0};
  const ctx=3;
  const h1=Math.max(0,s-ctx),h2=Math.min(A.length,mid+ctx);
  const out=['--- '+la,'+++ '+lb];
  out.push('@@ -'+(h1+1)+','+(h2-h1)+' +'+(h1+1)+','+(ins.length+(h2-mid))+' @@');
  for(let i=h1;i<s;i++)out.push(' '+A[i]);
  for(const l of del)out.push('-'+l);
  for(const l of ins)out.push('+'+l);
  for(let i=mid;i<h2;i++)out.push(' '+A[i]);
  return {text:out.join('\n'),added:ins.length,removed:del.length};
}
function unifiedDiff(origPath,overlayPath,rel){
  const la='a/'+rel,lb='b/'+rel;
  try{
    const r=spawnSync('diff',['-u','-L',la,'-L',lb,origPath,overlayPath],{encoding:'utf8',maxBuffer:64*1024*1024});
    if(r&&r.error)return simpleDiff(readFileSync(origPath,'utf8'),readFileSync(overlayPath,'utf8'),la,lb);
    if(!r||r.status>1)return simpleDiff(readFileSync(origPath,'utf8'),readFileSync(overlayPath,'utf8'),la,lb);
    const text=String(r.stdout||'');
    let added=0,removed=0;
    for(const line of text.split('\n')){
      if(line.startsWith('+')&&!line.startsWith('+++'))added++;
      else if(line.startsWith('-')&&!line.startsWith('---'))removed++;
    }
    return {text,added,removed};
  }catch(e){
    return simpleDiff(readFileSync(origPath,'utf8'),readFileSync(overlayPath,'utf8'),la,lb);
  }
}
function extractPlanText(content){
  const t=String(content||'');
  const i=t.indexOf(MK('PATCH'));
  const j=t.indexOf(MK('FILE'));
  let cut=t.length;
  if(i>=0)cut=Math.min(cut,i);
  if(j>=0)cut=Math.min(cut,j);
  return t.slice(0,cut).trim().slice(0,4000);
}

// ---------- pipeline ----------
async function runGen(meta){
  const save=()=>writeMeta(meta);
  const stage=(st,progress,msg)=>{
    meta.status=st;
    meta.progress=progress;
    if(msg)meta.stage_log.push({t:nowIso(),msg});
    save();
  };
  try{
    const plan=loadPlan();
    const asset=plan.assets[meta.assetId];
    if(!asset)throw new Error('asset not found: '+meta.assetId);
    const issue=meta.issue;
    if(!issue)throw new Error('issue card missing');

    stage('reading',0.05,'读取诊断卡与源文件');
    const allowed=new Set();
    for(const f of (Array.isArray(asset.files)?asset.files:[])){const r=safeRel(f);if(r)allowed.add(r);}
    if(issue.change&&issue.change.file){const r=safeRel(issue.change.file);if(r)allowed.add(r);}
    if(issue.evidence&&issue.evidence.file){const r=safeRel(issue.evidence.file);if(r)allowed.add(r);}
    if(!allowed.size)throw new Error('白名单为空：资产 files 与诊断卡均未声明文件');
    const targets=[];
    for(const t of [issue.change&&issue.change.file,issue.evidence&&issue.evidence.file]){
      if(!t)continue;
      const rel=resolveAllowed(t,allowed);
      if(!rel)throw new Error('文件不在白名单内: '+t);
      if(!targets.includes(rel))targets.push(rel);
    }
    const parentDir=join(GEN_DIR,meta.parent||'base');
    const genDir=join(GEN_DIR,meta.genId);
    const genFiles=join(genDir,'files');
    mkdirSync(genFiles,{recursive:true});
    if(meta.parent&&meta.parent!=='base'&&existsSync(join(parentDir,'files'))){
      copyDir(join(parentDir,'files'),genFiles);
    }
    const sources={};
    for(const rel of targets){
      const ov=join(parentDir,'files',rel);
      const src=existsSync(ov)?ov:join(ROOT,rel);
      if(!existsSync(src))throw new Error('源文件不存在: '+rel);
      const full=readFileSync(src,'utf8');
      const ex=excerptAround(full,issue.change&&issue.change.function);
      sources[rel]={rel,src,full,text:ex.text,excerpt:ex.excerpt,offset:ex.offset,changed:false};
    }

    stage('thinking',0.2,'组 prompt 并调用 Qwen4');
    let ieText='';
    try{
      const ie=readJson(IE_FILE,null);
      if(ie)ieText=JSON.stringify(ie.snapshot!==undefined?ie.snapshot:ie);
    }catch(e){}
    const rm=(Array.isArray(asset.roadmap)?asset.roadmap:[]).find((r)=>r&&r.issue===issue.id);
    const uparts=[];
    uparts.push('【诊断卡】\n'+JSON.stringify(issue,null,2));
    if(rm)uparts.push('【该资产验收标准 acceptance】\n'+JSON.stringify(rm.acceptance||rm,null,2));
    if(meta.notes)uparts.push('【用户备注】