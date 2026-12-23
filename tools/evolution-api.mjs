// Evolution backend for the TigerInBamboo "Bamboo Tiger Stream" scene.
// Serves /api/evolution/* (plan state, evolve jobs, promote/rollback/score, IE snapshots)
// and resolves /frontend/evo/<genId>/<rel> overlay paths for previewing candidate generations.
// Only node builtins are used. The Qwen4 protocol markers are built at runtime so that
// this source file never contains a literal marker string.
import {readFileSync,writeFileSync,existsSync,mkdirSync,readdirSync,rmSync,copyFileSync,statSync,realpathSync,renameSync} from 'fs';
import {tigerContract} from '../frontend/js/evolution/tiger-contract.mjs';
import {join,normalize,dirname,relative} from 'path';
import {execFile,spawn} from 'child_process';
import {request as httpRequest} from 'http';
import {createHash} from 'crypto';

// macOS 上 /tmp 是 /private/tmp 的符号链接：ROOT 与 EVO_DIR 必须用 realpath 归一化，
// 否则字符串级的路径比较（沙箱校验、within 判定）会因前缀不一致而误判。
const ROOT=(()=>{
  const p=normalize(join(new URL('.',import.meta.url).pathname,'..'));
  try{return realpathSync(p);}catch{return p;}
})();
const EVO_DIR=process.env.EVOLUTION_DIR||join(ROOT,'evolution-lab');
// 2026-12-20：演化规划改由本机 Glimmer-1.5（llama.cpp，127.0.0.1:8081）完成。
// 旧默认网关 8082 已不再运行；需要经网关时用 EVOLUTION_QWEN_URL 显式指定。
const QWEN=(process.env.EVOLUTION_QWEN_URL||'http://127.0.0.1:8081').replace(/\/+$/,'').replace(/\/v1$/,'');
const MODEL=process.env.EVOLUTION_QWEN_MODEL||'Glimmer-1.5';
const GEN_ROOT=join(EVO_DIR,'generations');
const BACKUP_ROOT=join(EVO_DIR,'backups');
const PLAN_FILE=join(EVO_DIR,'plan.json');
const SCORES_FILE=join(EVO_DIR,'scores.json');
const AUDIT_FILE=join(EVO_DIR,'audit.jsonl');
const IE_FILE=join(EVO_DIR,'ie-snapshot.json');
const LLM_TIMEOUT_MS=25*60*1000;
const BIG_FILE=400000;
// Single-slot service. The input window is not a generation quota.
const MAX_OUTPUT_TOKENS=16384;
const SCENE_RESERVE=32768;
const PAUSE_FILE=join(EVO_DIR,'queue-pause.json');
const EFFORT='medium';
async function readLocal(path){
  const r=await fetch(QWEN+path,{signal:AbortSignal.timeout(4000)});
  if(!r.ok)throw Error(path+' HTTP '+r.status);
  return r.json();
}
async function modelSnapshot(){
  const [models,settings]=await Promise.allSettled([readLocal('/v1/models'),readLocal('/props')]);
  const list=models.value?.data;
  const liveModel=Array.isArray(list)?list.find(m=>m.id===MODEL)||list[0]:null;
  const props=settings.value;
  const context=Number(props?.default_generation_settings?.n_ctx);
  const error=models.reason||settings.reason;
  const liveError=error?(error.name==='TimeoutError'?'探测超时，尚未确认服务状态':error.message):
    liveModel?.id!==MODEL?'服务模型与请求不一致':
    !Number.isSafeInteger(context)||context<=0?'无法确认上下文长度':null;
  return {props,liveModel,context,liveError};
}

// ---- runtime-built protocol markers (never literal in this file) ----
const MK=(s)=>'<'+'<<'+s+'>>'+'>';
const OPEN=(s)=>'<'+'<<'+s;
const CLOSE='>>'+'>';
const escRe=(s)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
// 两段式解析：先切 PATCH 块，再在块内切多组 SEARCH/REPLACE（协议允许一个块多组）。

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
// 诊断卡 change.file 可能写成「真实路径 + 装配器」。只认仓库里真实存在的文件，说明文字直接丢掉。
function existingRepoRel(rel){
  const raw=String(rel||'').replace(/^(新建|新增)\s+/,'').trim();
  const r=safeRel(raw);
  if(!r)return null;
  const asFile=(p)=>{
    const full=join(ROOT,p);
    try{return existsSync(full)&&statSync(full).isFile()?p:null;}catch{return null;}
  };
  return asFile(r)||(!r.startsWith('frontend/')?asFile('frontend/'+r):null);
}
function within(parent,target){const r=relative(parent,target);return r&&!r.startsWith('..')&&!/^([A-Za-z]:)?[/\\]$/.test(r);}
// realpath 容错版沙箱判定：macOS 上 /tmp 是 /private/tmp 的符号链接，
// 父目录与目标可能分别解析为不同前缀，字符串级比较会误判。
function sandboxOk(parent,target){
  try{
    const rp=realpathSync(parent);
    let rt;
    try{rt=realpathSync(target);}catch{rt=realpathSync(dirname(target));}
    return within(rp,rt);
  }catch{
    return within(parent,target);
  }
}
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
// 岸芷汀兰 2026-12-16 自 plants-dialog 拆出单独立卡（plan.assets.anzhi，只动 plants.js）。
// 拆卡前 g11~g14 挂在 plants-dialog 名下（issueId 亦借 plants-dialog-1），meta 原样不改写，
// state 输出时按 genId 归到 anzhi：正式版 plants-dialog-g14（季节化）显示在岸芷卡下，
// 芦苇/对话卡只剩 g1~g10。g11/g12 已打回禁晋升（前端 BANNED 同步登记）。
const ANZHI_LEGACY_GENS=new Set([
  'plants-dialog-g11-mxoqkva6',
  'plants-dialog-g12-mxoqq7kh',
  'plants-dialog-g13-mxoqtnuj',
  'plants-dialog-g14-mxovy8m1',
]);
const displayAssetId=(m)=>ANZHI_LEGACY_GENS.has(m.genId)?'anzhi':m.assetId;

// ---- generation meta ----
function genDir(genId){return join(GEN_ROOT,genId);}
function metaFile(genId){return join(genDir(genId),'meta.json');}
function loadMeta(genId){if(!safeId(genId))return null;return readJson(metaFile(genId),null);}
function saveMeta(meta){
  if(!meta||!meta.genId)return;
  mkdirSync(genDir(meta.genId),{recursive:true});
  const dest=metaFile(meta.genId);
  writeJson(dest+'.tmp',meta);
  renameSync(dest+'.tmp',dest);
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
export function recoverEvolutionQueue(){
  for(const m of allMetas()){
    if(!safeId(m.genId)||!['queued','reading','thinking','checking','selfhealing','diffing'].includes(m.status))continue;
    if(m.genId===runningGenId||waiting.includes(m.genId))continue;
    if(m.status!=='queued'){
      m.restarts=(m.restarts||0)+1;
      if(m.restarts>2){
        m.error='任务多次中断，请检查服务后重新提交';
        m.finishedAt=nowIso();
        setStage(m,'failed',0,m.error);
        continue;
      }
      m.files=[];
      setStage(m,'queued',0,'服务重启：从父代重新生成，不沿用未完成的补丁');
    }
    waiting.push(m.genId);
  }
  pump();
}

// Evolution has one dedicated slot. Never stop the shared llama-server.
let runningGenId=null;
const waiting=[];
let pumping=false;
let pauseReason=readJson(PAUSE_FILE,null)?.reason||'';
let currentCall=null;
const RUN_LIMIT_MS=30*60*1000;
let deadline=0,restSince=0;
function guardRuntime(){
  const now=Date.now();
  if(!deadline||now-restSince>=5*60*1000)deadline=now+RUN_LIMIT_MS;
  else deadline+=now-restSince; // count active work, not idle time
  const timer=setTimeout(()=>setPaused('连续演化已达 30 分钟，请待设备冷却后手动恢复'),Math.max(0,deadline-now));
  return ()=>{clearTimeout(timer);restSince=Date.now();};
}
const queueState=()=>({running:runningGenId,waiting:waiting.slice(),paused:!!pauseReason,reason:pauseReason,runLimitMs:RUN_LIMIT_MS,deadline:runningGenId?deadline:null});
function setPaused(reason){
  if(!reason&&!pauseReason)return;
  if(reason){
    writeJson(PAUSE_FILE+'.tmp',{reason,at:nowIso()});
    renameSync(PAUSE_FILE+'.tmp',PAUSE_FILE);
  }else rmSync(PAUSE_FILE,{force:true});
  pauseReason=reason;
  audit(reason?'queue_pause':'queue_resume',{reason,genId:runningGenId});
  if(reason)currentCall?.abort();
  else {deadline=0;pump();}
}

function enqueue(genId){
  waiting.push(genId);
  pump();
}
function pump(){
  if(pumping||pauseReason)return;
  pumping=true;
  (async()=>{
    try{
      while(waiting.length&&!pauseReason){
        const genId=waiting.shift();
        runningGenId=genId;
        const meta=loadMeta(genId);
        if(!meta){runningGenId=null;continue;}
        currentCall=new AbortController();
        const rest=guardRuntime();
        try{
          await runPipeline(meta);
        }catch(e){
          if(currentCall.signal.aborted){
            waiting.unshift(genId);
            setStage(meta,'queued',0,'演化已中断，恢复后将从父代重新生成，不使用本次未完成的输出');
            continue;
          }
          meta.status='failed';
          meta.error=String((e&&e.message)||e);
          meta.finishedAt=nowIso();
          (meta.stage_log=meta.stage_log||[]).push({t:nowIso(),msg:'failed: '+meta.error});
          saveMeta(meta);
          audit('evolve_failed',{genId,error:meta.error});
        }finally{
          rest();currentCall=null;runningGenId=null;
        }
      }
    }finally{
      pumping=false;
    }
  })();
}

// ---- Qwen4 ----
// No character-count fallback: oversizing the input can evict the live scene.
async function clampMaxTokens(messages,context){
  const content=messages.map(m=>m.content).join('\n');
  const signal=AbortSignal.any([currentCall.signal,AbortSignal.timeout(15000)]);
  let tokens;
  try{
    const r=await fetch(QWEN+'/tokenize',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({content}),signal});
    const j=r.ok&&await r.json();
    if(!Array.isArray(j.tokens)||!j.tokens.length)throw Error('empty token count');
    tokens=j.tokens.length+16*(messages.length+1);
  }catch{throw Error('分词服务未响应，无法确认画境预留空间');}
  const available=context-tokens-1024;
  if(available<1024)throw Error('Glimmer-1.5 上下文预算不足，请拆分任务');
  return Math.min(MAX_OUTPUT_TOKENS,available);
}
// 用 http.request 而非 fetch：Node fetch(undici) 默认 300 秒等响应头超时，
// 非流式生成超过 5 分钟就被 fetch failed 整轮作废。原生 http 只受 LLM_TIMEOUT_MS 约束。
function postJsonLong(urlStr,bodyObj,timeoutMs,extraHeaders){
  return new Promise((resolve,reject)=>{
    const u=new URL(urlStr);
    const payload=Buffer.from(JSON.stringify(bodyObj),'utf8');
    const req=httpRequest({
      signal:currentCall.signal,hostname:u.hostname,port:u.port,path:u.pathname+u.search,method:'POST',
      headers:{'Content-Type':'application/json','Accept':'application/json','Content-Length':payload.length,...(extraHeaders||{})},
    },(res)=>{
      const chunks=[];
      res.on('error',reject);
      res.on('data',(c)=>chunks.push(c));
      res.on('end',()=>resolve({status:res.statusCode,text:Buffer.concat(chunks).toString('utf8')}));
    });
    const timer=setTimeout(()=>req.destroy(new Error('Glimmer-1.5 timeout after '+timeoutMs+'ms')),timeoutMs);
    req.on('error',(e)=>{clearTimeout(timer);reject(e);});
    req.on('close',()=>clearTimeout(timer));
    req.end(payload);
  });
}
async function callGlimmer(messages){
  currentCall.signal.throwIfAborted();
  const {context,liveError,props}=await modelSnapshot();
  currentCall.signal.throwIfAborted();
  if(liveError||!(props?.total_slots>=2)){
    const reason=liveError||'未检测到双槽，已为画境保留唯一推理槽';
    setPaused(reason);
    throw Error(reason);
  }
  const body={
    model:MODEL,id_slot:1,
    messages,
    temperature:0.15,
    top_p:0.7,
    max_tokens:await clampMaxTokens(messages,context-SCENE_RESERVE),
    chat_template_kwargs:{reasoning_effort:EFFORT},
  };
  currentCall.signal.throwIfAborted();
  const {status,text}=await postJsonLong(QWEN+'/v1/chat/completions',body,LLM_TIMEOUT_MS,{'x-caller':'evolution','x-project':'tigerinbamboo'});
  let data=null;
  try{data=JSON.parse(text);}catch{data=null;}
  if(status<200||status>=300){
    const err=new Error('Glimmer-1.5 http '+status+': '+String(text).slice(0,500));
    err.httpStatus=status;
    throw err;
  }
  if(!data)throw new Error('Glimmer-1.5 returned non-json');
  const choice=(data.choices&&data.choices[0])||{};
  const msg=choice.message||{};
  const content=typeof msg.content==='string'?msg.content:'';
  if(!content.trim())throw new Error('Glimmer-1.5 returned empty content (finish_reason='+(choice.finish_reason||'?')+')');
  const reasoning=typeof msg.reasoning_content==='string'?msg.reasoning_content:'';
  return {content,finish_reason:choice.finish_reason||null,usage:data.usage||null,latency_ms:null,reasoning_chars:reasoning.length};
}

// ---- prompt ----
function systemPrompt(){
  return [
    '你是本机 Glimmer-1.5，《竹虎溪涧图》的驻场技术美术。只改给出的源码，让石头贴地、让行走带动根节点。',
    '思考写进 PLAN，不超过 8 行。PLAN 之后只许出现补丁块，不要重述任务，不要另给方案。',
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
    '3) 仅修改提供的文件，不新建文件。每个补丁必须完整结束。',
    '4) 不要用 markdown 代码围栏包裹块内容。',
    '',
    '硬性要求：',
    '- 必须保持模块导出签名不变（export 的函数名与参数不变）。',
    '- 改动必须让诊断卡的 visible_effect 在画面里肉眼可见。',
    '- 必须保留一个回滚/开关点（例如一个常量开关或可还原的原始分支），并在 PLAN 里说明如何回滚。',
    '- 不要编造仓库里不存在的接口、文件或函数。',
    '- 你没有可调用工具，只输出文本补丁。',
    '- 摆石头：网格最低一圈顶点贴在 groundHeight(x,z) 下 0.08 到 0.18 米。禁止用石高的三分之一当埋深，禁止把 position.y 写成一个与地面无关的常数。',
    '- 行走：步态相位只能随根节点本帧的水平位移增加。walk 时根节点必须沿朝向前进 speed*dt。禁止只改腿的 rotation、position 却不改 group.position。',
    '- 合法补丁只替换已经出现在文件原文里的片段。SEARCH 必须逐字命中且只命中一次。',
  ].join('\n');
}

// 裁剪诊断卡证据：失败观察只保留最近两代，旧的删掉，避免 prompt 随轮次无限膨胀。
function trimIssueForPrompt(issue){
  try{
    const copy=JSON.parse(JSON.stringify(issue||{}));
    const ev=copy.evidence;
    if(ev&&typeof ev==='object'){
      const genNum=(k)=>{const m=/^g(\d+)_/.exec(k);return m?+m[1]:0;};
      const failKeys=Object.keys(ev).filter((k)=>/_fail_observations$/.test(k))
        .sort((a,b)=>genNum(b)-genNum(a));
      for(const k of failKeys.slice(2))delete ev[k];
      if(failKeys.length>2)ev._trimmed_note='更早的失败观察已裁剪，仅保留最近两代';
    }
    return copy;
  }catch{return issue;}
}

function buildUserPrompt(ctx){
  const parts=[];
  parts.push('## 监工最高优先级指令（覆盖诊断卡）');parts.push(ctx.notes||'');parts.push('## 诊断卡（参考，旧失败观察已裁剪）');
  parts.push(JSON.stringify(trimIssueForPrompt(ctx.issue),null,2));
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
// 容忍内容被 ``` 围栏包裹：去掉首尾围栏行。
function stripFence(s){
  const lines=String(s).split('\n');
  if(lines.length&&/^ {0,3}`{3,}/.test(lines[0]))lines.shift();
  if(lines.length&&/^ {0,3}`{3,}\s*$/.test(lines[lines.length-1]))lines.pop();
  return lines.join('\n');
}
// 去掉首尾各一个换行。
function trimOneNewline(s){
  let t=String(s);
  if(t.startsWith('\n'))t=t.slice(1);
  if(t.endsWith('\n'))t=t.slice(0,-1);
  return t;
}
function cleanPath(head){
  let p=String(head||'').replace(/^\s*>+/,'').trim();
  // 模型常把闭合标记写在同一行：<<<PATCH path>>>，必须剥掉行尾的 CLOSE 标记
  const closeTok=CLOSE;
  for(;;){
    const t=p.trim();
    if(t.endsWith(closeTok))p=t.slice(0,-closeTok.length);
    else break;
  }
  p=p.replace(/[>\s]+$/,'').trim();
  p=p.replace(/^["'`]+/,'').replace(/["'`]+$/,'').trim();
  p=p.split(/\s+/)[0]||'';
  p=p.replace(/[`"'<>]+$/,'').trim();
  return p;
}
// 去掉段尾的 END 标记（可能重复、可能带空白）。
function stripEndTok(s){
  const endTok=MK('END');
  let t=String(s);
  for(;;){
    const trimmed=t.replace(/\s+$/,'');
    if(trimmed.endsWith(endTok))t=trimmed.slice(0,-endTok.length);
    else return trimmed;
  }
}
// 单遍扫描解析：PATCH 头开一个块；块内按 SEARCH/REPLACE 循环切多组；
// END 之后、下一个 PATCH 头之前出现的 SEARCH 仍归属上一个 PATCH 头的文件。
// 防静默丢弃：统计原文 SEARCH 标记数与解析出的组数，不一致即视为解析失败。
function parsePatches(text){
  const src=String(text||'');
  const openTok=OPEN('PATCH');
  const sTok=MK('SEARCH');
  const rTok=MK('REPLACE');
  const firstOpen=src.indexOf(openTok);
  const summary=(firstOpen>=0?src.slice(0,firstOpen):src).trim();
  const blocks=[];
  let cur=null;
  let pos=0;
  for(;;){
    const iOpen=src.indexOf(openTok,pos);
    const iSearch=src.indexOf(sTok,pos);
    if(iOpen<0&&iSearch<0)break;
    if(iOpen>=0&&(iSearch<0||iOpen<iSearch)){
      if(cur)blocks.push(cur);
      const nl=src.indexOf('\n',iOpen+openTok.length);
      const head=(nl<0)?src.slice(iOpen+openTok.length):src.slice(iOpen+openTok.length,nl);
      let path=cleanPath(head);
      let restStart=(nl<0)?src.length:nl+1;
      if(!path){
        // 容忍路径写在下一行
        const nl2=src.indexOf('\n',restStart);
        const cand=cleanPath(nl2<0?src.slice(restStart):src.slice(restStart,nl2));
        if(cand&&!cand.includes(sTok)){
          path=cand;
          restStart=nl2<0?src.length:nl2+1;
        }
      }
      cur={path:path||'',groups:[]};
      pos=restStart;
      continue;
    }
    if(!cur){
      // 出现在任何 PATCH 头之前的 SEARCH：无法归属，跳过（计数校验会报失败）
      pos=iSearch+sTok.length;
      continue;
    }
    const after=iSearch+sTok.length;
    const endTok=MK('END');
    const nextSearch=src.indexOf(sTok,after);
    const nextOpen=src.indexOf(openTok,after);
    let segEnd=src.length;
    if(nextOpen>=0)segEnd=nextOpen;
    if(nextSearch>=0&&nextSearch<segEnd)segEnd=nextSearch;
    const seg=src.slice(after,segEnd);
    const b=seg.indexOf(rTok);
    let search,replace;
    if(b<0){
      return {blocks:[],summary,parseError:'缺少 REPLACE，不允许把截断当成删除'};
    }else{
      search=seg.slice(0,b);
      // 关键修复：每组 REPLACE 的内容必须截断到本组自己的 END 标记处，
      // 否则模型在每组后写的结束标记（以及其后的 DONE 等文字）会被当成代码写入文件，
      // 导致 node --check 报 "Unexpected token '<<'"。
      let rep=seg.slice(b+rTok.length);
      const e=rep.indexOf(endTok);
      if(e<0&&segEnd!==nextSearch)return {blocks:[],summary,parseError:'补丁缺少 END'};
      if(e>=0)rep=rep.slice(0,e);
      replace=stripEndTok(rep);
    }
    cur.groups.push({search:stripFence(trimOneNewline(search)),replace:stripFence(trimOneNewline(replace))});
    pos=segEnd;
  }
  if(cur)blocks.push(cur);
  let totalSearch=0,idx=0;
  for(;;){
    const j=src.indexOf(sTok,idx);
    if(j<0)break;
    totalSearch++;
    idx=j+sTok.length;
  }
  const groupsTotal=blocks.reduce((s,b)=>s+(b.groups?b.groups.length:0),0);
  // 丢弃无路径或无组的块，但若因此丢组则报解析失败，绝不静默
  const kept=blocks.filter((b)=>b.path&&b.groups.length);
  const keptTotal=kept.reduce((s,b)=>s+b.groups.length,0);
  let parseError=null;
  if(totalSearch!==keptTotal){
    parseError='parsed '+keptTotal+' SEARCH/REPLACE group(s) but found '+totalSearch+' '+MK('SEARCH')+' marker(s) in output';
  }
  return {blocks:kept,summary,parseError,totalSearch,groupsTotal:keptTotal};
}

function applyBlocks(blocks,work,allowed){
  const applied=[];
  for(const b of blocks){
    const groups=b.groups||[];
    const rel=safeRel(b.path);
    if(!rel){for(let i=0;i<groups.length;i++)applied.push({path:b.path,ok:false,err:'illegal path'});continue;}
    if(!allowed.has(rel)){for(let i=0;i<groups.length;i++)applied.push({path:rel,ok:false,err:'path not in whitelist'});continue;}
    if(!(rel in work)){for(let i=0;i<groups.length;i++)applied.push({path:rel,ok:false,err:'file not read'});continue;}
    for(const g of groups){
      const cur=work[rel];
      const needle=String(g.search||'');
      if(!needle){applied.push({path:rel,ok:false,err:'empty SEARCH'});continue;}
      let count=0,idx=0;
      for(;;){
        const j=cur.indexOf(needle,idx);
        if(j<0)break;
        count++;idx=j+needle.length;
        if(count>2)break;
      }
      if(count!==1){applied.push({path:rel,ok:false,err:'SEARCH matched '+count+' times (need exactly 1)'});continue;}
      const rep=String(g.replace||'');
      work[rel]=cur.replace(needle,()=>rep);
      applied.push({path:rel,ok:true});
    }
  }
  return applied;
}

function nodeCheck(text){
  // node v22 的 `node --check foo.js` 对含 ESM 语法的 .js 有 bug（语法错误也返回 0），
  // 必须用 --input-type=module --check 并把文件内容经 stdin 传入，按退出码判定。
  return new Promise((resolve)=>{
    const child=spawn(process.execPath,['--input-type=module','--check']);
    let out='';
    child.stdout.on('data',(c)=>{out+=String(c);});
    child.stderr.on('data',(c)=>{out+=String(c);});
    child.on('error',(e)=>{resolve({ok:false,output:String((e&&e.message)||e)});});
    child.on('close',(code)=>{
      if(code===0)resolve({ok:true,output:''});
      else resolve({ok:false,output:(out||('node --check exited with code '+code))});
    });
    child.stdin.on('error',()=>{});
    child.stdin.end(text);
  });
}

function synthDiff(origText,newText,rel){
  const a=String(origText||'').split('\n');
  const b=String(newText||'').split('\n');
  const lines=['--- a/'+rel,'+++ b/'+rel,'@@ -1,'+a.length+' +1,'+b.length+' @@'];
  for(const l of a)lines.push('-'+l);
  for(const l of b)lines.push('+'+l);
  return {diff:lines.join('\n'),added:b.length,removed:a.length};
}
function runDiff(origFile,newFile,rel,origText,newText){
  return new Promise((resolve)=>{
    const fallback=()=>{
      let a=origText,b=newText;
      try{if(a===undefined||a===null)a=readFileSync(origFile,'utf8');}catch{a='';}
      try{if(b===undefined||b===null)b=readFileSync(newFile,'utf8');}catch{b='';}
      resolve(synthDiff(a,b,rel));
    };
    execFile('diff',['-u','--label','a/'+rel,'--label','b/'+rel,origFile,newFile],(err,so,se)=>{
      if(!err){
        // diff says identical; trust content comparison instead
        if(String(origText||'')===String(newText||''))resolve({diff:'',added:0,removed:0});
        else fallback();
        return;
      }
      const text=String(so||'');
      if(err.code===1&&text.trim()){
        let added=0,removed=0;
        for(const line of text.split('\n')){
          if(line.startsWith('+++')||line.startsWith('---'))continue;
          if(line.startsWith('+'))added++;
          else if(line.startsWith('-'))removed++;
        }
        resolve({diff:text,added,removed});
        return;
      }
      fallback();
    });
  });
}

// ---- pipeline ----
function cloneWork(readFiles){
  const w={};
  for(const f of readFiles)w[f.path]=f.source;
  return w;
}
function cloneWorkFrom(w){
  const o={};
  for(const k of Object.keys(w||{}))o[k]=w[k];
  return o;
}
function log(meta,msg){
  (meta.stage_log=meta.stage_log||[]).push({t:nowIso(),msg});
  saveMeta(meta);
}
function setStage(meta,status,progress,msg){
  meta.status=status;
  if(typeof progress==='number')meta.progress=Math.max(0,Math.min(1,progress));
  if(msg)log(meta,msg);else saveMeta(meta);
}

async function runPipeline(meta){
  const plan=loadPlan();
  const asset=findAsset(plan,meta.assetId);
  if(!asset)throw new Error('asset not found: '+meta.assetId);
  const issue=meta.issue;
  if(!issue)throw new Error('issue card missing');
  const change=issue.change||{};
  const evidence=issue.evidence||{};

  // 1. reading
  setStage(meta,'reading',0.05,'reading source files');
  const allowed=new Set();
  const addAllowed=(r)=>{if(!r)return;allowed.add(r);if(!r.startsWith('frontend/'))allowed.add('frontend/'+r);};
  for(const f of (asset.files||[]))addAllowed(safeRel(f));
  const targets=[];
  const pushTarget=(rel,fn)=>{
    let r=safeRel(String(rel).replace(/^(新建|新增)\s+/,'').trim());
    if(!r)throw new Error('illegal file path in diagnosis card: '+rel);
    if(!allowed.has(r)&&allowed.has('frontend/'+r))r='frontend/'+r;
    if(!allowed.has(r))throw new Error('file not in asset whitelist: '+rel);
    if(!targets.some((t)=>t.rel===r))targets.push({rel:r,fn:fn||null});
  };
  for(const f of String(change.file||'').split('+')){
    const token=f.trim();
    if(!token)continue;
    const real=existingRepoRel(token);
    if(!real)continue;
    pushTarget(real,change.function||null);
  }
  if(evidence.file&&evidence.file!==change.file){
    const real=existingRepoRel(evidence.file);
    if(real)pushTarget(real,null);
    else pushTarget(evidence.file,null);
  }
  // 多文件进化：白名单内其余文件也读入（截断大文件），否则 Qwen4 无法改 tiger.js/config.js 等
  for(const f of (asset.files||[])){
    const r=safeRel(f); if(!r) continue;
    if(!targets.some((x)=>x.rel===r||x.rel===f||x.rel==='frontend/'+f||('frontend/'+x.rel)===r)) pushTarget(f,null);
  }
  if(!targets.length)throw new Error('no target file declared in diagnosis card');

  const parentOverlay=join(GEN_ROOT,meta.parent||'base','files');
  const readFiles=[];
  for(const t of targets){
    const overlayCandidate=join(parentOverlay,t.rel);
    const repoCandidate=join(ROOT,t.rel);
    let file=repoCandidate,src='repo';
    if(meta.parent&&meta.parent!=='base'&&existsSync(overlayCandidate)){file=overlayCandidate;src='parent-overlay';}
    else if(existsSync(overlayCandidate)){file=overlayCandidate;src='overlay';}
    if(!existsSync(file))throw new Error('source file missing: '+t.rel);
    let text=readFileSync(file,'utf8');
    const source=text;
    let excerpt=false;
    if(text.length>BIG_FILE){
      const lines=text.split('\n');
      let at=-1;
      if(t.fn){for(let i=0;i<lines.length;i++){if(lines[i].includes(t.fn)){at=i;break;}}}
      if(at<0){
        // 无函数名：取头 180 行 + 含 class/export 的窗口，控制上下文
        const head=lines.slice(0,180);
        const hits=[];
        for(let i=0;i<lines.length;i++){if(/export class |function update|constructor\(/.test(lines[i]))hits.push(i);}
        let mid=[];
        for(const h of hits.slice(0,3)){mid=mid.concat(lines.slice(Math.max(0,h-20),Math.min(lines.length,h+80)));}
        text=head.join('\n')+'\n/* ... excerpt ... */\n'+mid.join('\n');
        excerpt=true;
      }else{
        const s=Math.max(0,at-60),e=Math.min(lines.length,at+260);
        text=lines.slice(s,e).join('\n');
        excerpt=true;
      }
    }
    readFiles.push({path:t.rel,text,excerpt,src,source});
  }
  meta.reading=readFiles.map((f)=>({path:f.path,excerpt:f.excerpt,src:f.src,chars:f.text.length}));
  setStage(meta,'reading',0.12,'read '+readFiles.length+' file(s)');

  // copy parent overlay into this generation's overlay dir
  const outDir=join(genDir(meta.genId),'files');
  mkdirSync(outDir,{recursive:true});
  const inherited=[];
  if(meta.parent&&meta.parent!=='base'){
    const pdir=join(GEN_ROOT,meta.parent,'files');
    if(existsSync(pdir)){
      const walk=(dir,base)=>{
        for(const name of readdirSync(dir)){
          const full=join(dir,name);
          const st=statSync(full);
          if(st.isDirectory())walk(full,join(base,name));
          else{
            const rel=relative(pdir,full).replace(/\\/g,'/');
            const dst=join(outDir,rel);
            mkdirSync(dirname(dst),{recursive:true});
            copyFileSync(full,dst);
            inherited.push(rel);
          }
        }
      };
      walk(pdir,'');
    }
  }
  meta.inherited=inherited;

  // 2. thinking
  setStage(meta,'thinking',0.2,'asking Glimmer-1.5 for a patch');
  const ieSnap=readJson(IE_FILE,null);
  const acceptance=(asset.roadmap||[]).filter((r)=>r&&r.issue===meta.issueId).map((r)=>r.acceptance).filter(Boolean).join('\n');
  const userPrompt=buildUserPrompt({
    issue,
    acceptance,
    notes:meta.notes||'',
    ieEvidence:JSON.stringify(meta.evidence||ieSnap?.snapshot||null),
    files:readFiles,
  });
  const tiger=meta.assetId.startsWith('tiger-');
  const messages=[{role:'system',content:systemPrompt()+(tiger?'\n'+tigerContract:'')},{role:'user',content:userPrompt}];
  if(tiger)log(meta,'已附竹虎运行约束 v1：检查可见层、骨架映射与落脚；生成不等于实景验收');
  meta.attempts=meta.attempts||[];
  let assistantText='';
  let work=cloneWork(readFiles);
  // baseWork：上一轮「补丁全部应用成功、仅语法闸门失败」后的文本基准。
  // 存在时下一轮优先在其上做增量修复；不存在则从父代原文重来。
  let baseWork=null;
  let applied=[];
  let checks=[];
  let round=0;
  const maxRounds=3; // 1 initial + up to 2 self-heal rounds

  while(round<maxRounds){
    round++;
    const t0=Date.now();
    let resp;
    try{
      resp=await callGlimmer(messages);
    }catch(e){
      if(currentCall.signal.aborted)throw e;
      if(e.message.includes('分词服务未响应')){setPaused(e.message);throw e;}
      if(e.message.includes('timeout after')){
        setPaused('演化请求超时，停止连续重试');
        throw e;
      }
      const att={n:round,latency_ms:Math.max(0,Number(Date.now()-t0)||0),finish_reason:'error',usage:null,applied:[],check:{ok:false,output:String((e&&e.message)||e)},error:String((e&&e.message)||e),reasoning_chars:0,raw:String(assistantText||'').slice(0,60000)};
      meta.attempts.push(att);
      saveMeta(meta);
      if(round>=maxRounds||e.message.includes('上下文预算不足'))throw e;
      setStage(meta,'thinking',0.2+0.1*round,'retry '+round+' after error');
      await new Promise(resolve=>setTimeout(resolve,2000*round));
      continue;
    }
    assistantText=resp.content;
    if(tiger&&/^BLOCKED[:：]/i.test(assistantText.trim()))throw new Error(assistantText.trim().slice(0,600));
    const {blocks,summary,parseError}=parsePatches(assistantText);
    if(summary)meta.summary=summary;
    // 文本基准选择：
    // - 上一轮补丁全部应用成功（只是语法闸门失败）→ 在「上一轮补丁后的文本」上增量应用；
    //   若增量文本上 SEARCH 匹配失败，再回退到父代原文重试（兼容模型重新输出完整补丁）。
    // - 上一轮补丁应用失败 → 从父代原文重来。
    let mode='fresh';
    let candidate=null;
    if(baseWork){
      const wInc=cloneWorkFrom(baseWork);
      const apInc=applyBlocks(blocks,wInc,allowed);
      if(apInc.every((a)=>a.ok)){
        candidate={work:wInc,applied:apInc,mode:'incremental'};
      }else{
        const wFresh=cloneWork(readFiles);
        const apFresh=applyBlocks(blocks,wFresh,allowed);
        candidate=apFresh.every((a)=>a.ok)
          ?{work:wFresh,applied:apFresh,mode:'fresh-fallback'}
          :{work:wFresh,applied:apFresh,mode:'fresh'};
      }
    }else{
      const wFresh=cloneWork(readFiles);
      const apFresh=applyBlocks(blocks,wFresh,allowed);
      candidate={work:wFresh,applied:apFresh,mode:'fresh'};
    }
    work=candidate.work;
    applied=candidate.applied;
    mode=candidate.mode;
    const baseDesc=mode==='incremental'
      ?'上一轮补丁后的文本（增量修复）'
      :(mode==='fresh-fallback'?'父代原文（增量文本匹配失败，已回退）':'父代原文');
    const att={n:round,latency_ms:Math.max(0,Number(Date.now()-t0)||0),finish_reason:resp.finish_reason,usage:resp.usage,applied,check:{ok:false,output:''},blocks:blocks.length,groups:blocks.reduce((s,b)=>s+(b.groups?b.groups.length:0),0),reasoning_chars:resp.reasoning_chars||0,base:mode,raw:String(assistantText||'').slice(0,60000)};
    meta.attempts.push(att);
    saveMeta(meta);

    if(parseError||resp.finish_reason==='length'||resp.finish_reason==='max_tokens'){
      att.check.output=parseError||'Strata 输出截断';
      setStage(meta,'selfhealing',0.55,att.check.output);
      messages.push({role:'user',content:att.check.output+'。未采用本轮任何内容，请缩小改动并重新输出完整补丁。'});
      continue;
    }
    if(!blocks.length){
      setStage(meta,'selfhealing',0.55,'no patch block parsed (round '+round+')');
      const example=[
        '你没有输出任何可解析的 '+MK('PATCH')+' 块。',
        '不要使用 markdown 代码围栏，不要输出 unified diff（@@ 行、--- / +++ 行），只输出下面的纯文本协议：',
        '',
        'PLAN: 一到八行中文说明',
        '',
        MK('PATCH')+' '+readFiles[0].path,
        MK('SEARCH'),
        '原文片段（与文件逐字一致，且在文件中只出现一次）',
        MK('REPLACE'),
        '替换后的内容',
        MK('SEARCH'),
        '同一文件里的第二处原文',
        MK('REPLACE'),
        '第二处替换后的内容',
        MK('END'),
        '',
        '注意：一个 '+MK('PATCH')+' 块里可以有多组 '+MK('SEARCH')+'/'+MK('REPLACE')+'；',
        '标记必须独占一行、逐字如上（三个小于号 + 单词 + 两个大于号）；路径相对仓库根。',
      ].join('\n');
      messages.push({role:'assistant',content:assistantText});
      messages.push({role:'user',content:example});
      continue;
    }
    const badApply=applied.filter((a)=>!a.ok);
    if(badApply.length){
      // 应用失败：放弃增量基准，下一轮从父代原文重来
      baseWork=null;
      setStage(meta,'selfhealing',0.6,'patch apply failed ('+baseDesc+'): '+badApply.map((b)=>b.path+' '+b.err).join('; '));
      messages.push({role:'assistant',content:assistantText});
      messages.push({role:'user',content:'补丁应用失败（本轮文本基准：'+baseDesc+'）：\n'+badApply.map((b)=>'- '+b.path+': '+b.err).join('\n')+'\n下一轮将以「父代原文」为文本基准。请重新输出完整补丁块，SEARCH 必须与文件原文逐字一致且在文件中只出现一次；不要基于你上一轮的输出做增量修改。'});
      continue;
    }

    // 4. checking
    setStage(meta,'checking',0.75,'node --check on changed files');
    const changed=readFiles.filter(f=>work[f.path]!==f.source).map(f=>f.path);
    if(!changed.length)throw new Error('补丁没有产生任何源码变化');
    checks=[];
    let syntaxOk=true;
    for(const rel of changed){
      if(!/\.(js|mjs)$/i.test(rel))continue;
      const res=await nodeCheck(work[rel]);
      checks.push({path:rel,ok:res.ok,output:res.output});
      if(!res.ok)syntaxOk=false;
    }
    att.check={ok:syntaxOk,output:checks.filter((c)=>!c.ok).map((c)=>c.output).join('\n')};
    saveMeta(meta);
    if(!syntaxOk){
      // 补丁已全部应用成功，只是语法有问题：保留当前文本作为下一轮的增量基准
      baseWork=cloneWorkFrom(work);
      setStage(meta,'selfhealing',0.8,'syntax gate failed (round '+round+', base='+mode+')');
      messages.push({role:'assistant',content:assistantText});
      messages.push({role:'user',content:'node --check 失败：\n'+checks.filter((c)=>!c.ok).map((c)=>'- '+c.path+':\n'+c.output).join('\n')+'\n你的补丁已全部应用成功，只是语法有误。下一轮的文本基准是「'+baseDesc+'」，即已包含你上一轮全部改动的文本。请只输出修复语法所需的 '+MK('SEARCH')+'/'+MK('REPLACE')+' 组（SEARCH 必须与'+baseDesc+'逐字一致且只出现一次），不要重复输出已经改好的部分。'});
      continue;
    }

    // write all changed files to overlay
    for(const rel of changed){
      const dst=join(outDir,rel);
      mkdirSync(dirname(dst),{recursive:true});
      writeFileSync(dst,work[rel]);
    }
    meta.files=Array.from(new Set([...(meta.files||[]),...changed]));
    break;
  }

  const lastAtt=meta.attempts[meta.attempts.length-1];
  const okFiles=(meta.files||[]);
  if(!okFiles.length){
    meta.status='failed';
    meta.error='no patch applied after '+round+' round(s)'+(lastAtt&&lastAtt.check&&lastAtt.check.output?': '+String(lastAtt.check.output).slice(0,400):'');
    meta.finishedAt=nowIso();
    log(meta,'failed: '+meta.error);
    audit('evolve_failed',{genId:meta.genId,error:meta.error});
    return;
  }

  // 6. diffing
  setStage(meta,'diffing',0.9,'building unified diff');
  const diffs=[];
  const fileStats=[];
  for(const rel of okFiles){
    const orig=join(ROOT,rel);
    const overlay=join(outDir,rel);
    if(!existsSync(overlay))continue;
    const added=!existsSync(orig);
    const origText=added?'':readFileSync(orig,'utf8');
    const newText=readFileSync(overlay,'utf8');
    let d;
    if(added){
      const lines=newText.split('\n');
      d={diff:['--- /dev/null','+++ b/'+rel,'@@ -0,0 +1,'+lines.length+' @@'].concat(lines.map((l)=>'+'+l)).join('\n'),added:lines.length,removed:0};
    }else{
      d=await runDiff(orig,overlay,rel);
      if(!d.diff&&String(origText)!==String(newText))d=synthDiff(origText,newText,rel);
    }
    diffs.push(d.diff);
    fileStats.push({path:rel,added:d.added,removed:d.removed,newFile:added});
  }
  meta.diff=diffs.join('\n');
  meta.fileStats=fileStats;
  meta.status='done';
  meta.progress=1;
  meta.finishedAt=nowIso();
  meta.previewUrl='/frontend/evo/'+meta.genId+'/tiger.html';
  meta.baseUrl='/frontend/evo/'+(meta.parent||'base')+'/tiger.html';
  log(meta,'候选补丁已生成，实景效果待验收');
  audit('evolve_done',{genId:meta.genId,assetId:meta.assetId,issueId:meta.issueId,files:okFiles});
}

// ---- http helpers ----
function sendJson(res,code,obj){
  const body=JSON.stringify(obj);
  res.writeHead(code,{
    'Content-Type':'application/json; charset=utf-8',
    'Cache-Control':'no-store',
    'Content-Length':Buffer.byteLength(body),
  });
  res.end(body);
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

function genSummary(m){
  const out={};
  for(const k of Object.keys(m)){
    if(k==='diff'||k==='attempts')continue;
    out[k]=m[k];
  }
  out.attempts=(m.attempts||[]).map((a)=>({n:a.n,latency_ms:a.latency_ms,finish_reason:a.finish_reason,usage:a.usage,applied:a.applied,check:a.check?{ok:a.check.ok}:null}));
  return out;
}

async function buildState(){
  const plan=loadPlan();
  const metas=allMetas();
  const scores=readJson(SCORES_FILE,[]);
  const ie=readJson(IE_FILE,null);
  return {
    plan:{
      vision:plan.vision||null,
      dimensions:plan.dimensions||null,
      mechanism:plan.mechanism||null,
      evolution_page:plan.evolution_page||null,
      ie_bridge:plan.ie_bridge||null,
      scoring:plan.scoring||null,
    },
    assets:assetList(plan).map((a)=>({id:a.id,name:a.name,summary:a.summary,files:a.files||[],roadmap:a.roadmap||[],issues:a.issues||[]})),
    generations:metas.map((m)=>({...genSummary(m),assetId:displayAssetId(m)})),
    scores:Array.isArray(scores)?scores:[],
    ie:ie?{snapshot:ie.snapshot,at:ie.at}:null,
    queue:queueState(),
    tigerContractVersion:1,
    planner:{model:MODEL,endpoint:QWEN,chatCompletions:QWEN+'/v1/chat/completions'},
    live:metas.filter((m)=>m.promoted&&!m.rolledBack).map((m)=>({genId:m.genId,assetId:displayAssetId(m),at:m.promoted.at})),
  };
}

function pickIssue(plan,assetId,issueId){
  const asset=findAsset(plan,assetId);
  if(!asset)return {error:'asset not found: '+assetId};
  const issues=asset.issues||[];
  const metas=allMetas().filter((m)=>m.assetId===assetId&&m.status==='done').map((m)=>m.issueId);
  let issue=null;
  if(issueId){
    issue=issues.find((i)=>i&&i.id===issueId)||null;
    if(!issue)return {error:'issue not found: '+issueId};
  }else{
    for(const r of (asset.roadmap||[])){
      if(!r||!r.issue)continue;
      if(metas.includes(r.issue))continue;
      const found=issues.find((i)=>i&&i.id===r.issue);
      if(found){issue=found;break;}
    }
    if(!issue)issue=issues.find((i)=>i&&!metas.includes(i.id))||issues[0]||null;
    if(!issue)return {error:'no issue available for asset '+assetId};
  }
  return {asset,issue};
}


// 读取 8081 上正在运行的 llama-server 命令行，作为“实际启动参数”；读不到就返回 null，不编造。
function readRunningServerArgs(){
  return new Promise((resolve)=>{
    let port='8081';
    try{port=new URL(QWEN).port||'80';}catch{}
    execFile('lsof',['-nP','-iTCP:'+port,'-sTCP:LISTEN','-t'],{timeout:4000},(err,out)=>{
      const pid=String(out||'').trim().split(/\s+/)[0];
      if(err||!pid)return resolve(null);
      execFile('ps',['-o','stat=,command=','-p',pid],{timeout:4000},(err2,cmd)=>{
        const [,stat,line]=String(cmd||'').trim().match(/^(\S+)\s+(.+)$/)||[];
        if(err2||!line)return resolve(null);
        if(!/llama-server$/.test(line.split(/\s+/)[0]))return resolve(null);
        const args=line.split(/\s+/);
        resolve({pid:Number(pid),paused:stat.startsWith('T'),args});
      });
    });
  });
}

// 演化页“Glimmer-1.5 本地模型详细设置”：报告 8081 上正在运行的 Glimmer-1.5 与演化接口实际配置。
// 不再读取 ~/.local/state/strata/launch 下的旧 Strata/Qwen4 启动文件。
async function readStrataStatus(){
  const [snapshot,proc,slots]=await Promise.all([
    modelSnapshot(),readRunningServerArgs(),readLocal('/slots').catch(()=>null)
  ]);
  const {liveModel,props}=snapshot;
  const liveError=proc?.paused?'模型进程已暂停，请在本机恢复进程':snapshot.liveError;
  const online=!liveError;
  const busy=online&&Array.isArray(slots)&&slots.length?slots.every(s=>s.is_processing):null;
  const args=(proc&&proc.args)||[];
  const argVal=(name)=>{const i=args.indexOf(name);return i>=0&&i+1<args.length?args[i+1]:null;};
  const meta=(liveModel&&liveModel.meta)||{};
  const nCtx=props&&props.default_generation_settings?props.default_generation_settings.n_ctx:null;
  return {
    online,busy,paused:!!proc?.paused,queue:queueState(),
    lanes:[0,1].map(id=>({id,busy:Array.isArray(slots)?slots.find(s=>s.id===id)?.is_processing??null:null})),
    liveError,
    endpoint:QWEN,
    requestedModel:MODEL,
    liveModel,
    modelMatches:!!(liveModel&&liveModel.id===MODEL),
    service:props?{
      engine:'llama.cpp',
      build:props.build_info||null,
      modelAlias:props.model_alias||null,
      modelFile:props.model_path||null,
      quantization:props.model_ftype||meta.ftype||null,
      servedContext:nCtx,
      trainedContext:meta.n_ctx_train||null,
      slots:props.total_slots||null,
      modalities:props.modalities||null,
      reasoningEffortSupported:!!(props.chat_template_caps&&props.chat_template_caps.supports_reasoning_effort),
    }:null,
    launch:{
      source:proc?'运行中进程（pid '+proc.pid+'）的命令行':'未能读取运行中进程',
      pid:proc?proc.pid:null,

      contextFlag:argVal('-c')||argVal('--ctx-size'),
      kvCacheK:argVal('-ctk')||argVal('--cache-type-k')||'f16',
      kvCacheV:argVal('-ctv')||argVal('--cache-type-v')||'f16',
      flashAttn:argVal('-fa')||argVal('--flash-attn')||'auto',
      reasoningEffort:argVal('--reasoning-effort'),
      alias:argVal('--alias'),
      port:argVal('--port'),
      parallel:argVal('-np')||argVal('--parallel'),
      gpuLayers:argVal('-ngl')||argVal('--n-gpu-layers'),
      mmproj:argVal('--mmproj'),
    },
    evolutionApi:{
      evolutionEndpoint:'/api/evolution/*（8931 Python 后端转发到本机 Node 演化服务 8932）',
      modelEndpoint:QWEN,
      chatCompletions:QWEN+'/v1/chat/completions',
      model:MODEL,
      sceneReserve:SCENE_RESERVE,contextBudget:nCtx?Math.max(0,nCtx-SCENE_RESERVE):null,
      contextBudgetSource:'运行中服务 /props，无法确认时停止演化请求',
      maxOutputTokens:MAX_OUTPUT_TOKENS,
      outputLimitRule:'每次请求 max_tokens = min(单次输出上限, 上下文预算 - 提示 token - 1024)；提示 token 由 Glimmer-1.5 的 /tokenize 计数并预留模板开销（无法计数时不生成）；结果小于 1024 时直接报“上下文预算不足”，不发送请求',
      bigFileChars:BIG_FILE,
      llmTimeoutMs:LLM_TIMEOUT_MS,
      temperature:0.15,
      topP:0.7,
      reasoningEffort:EFFORT,
    },
    checkedAt:nowIso(),
  };
}

export async function handleEvolution(req,res,pathname,url){
  if(!pathname.startsWith('/api/evolution/'))return false;
  const seg=pathname.replace(/^\/api\/evolution\/?/,'').replace(/\/+$/,'');
  try{
    if(seg==='state'&&req.method==='GET'){
      sendJson(res,200,await buildState());
      return true;
    }
    if(seg==='strata'&&req.method==='GET'){
      sendJson(res,200,await readStrataStatus());
      return true;
    }
    if(seg==='queue'&&req.method==='POST'){
      if(!req.headers['content-type']?.startsWith('application/json')){sendJson(res,415,{error:'JSON required'});return true;}
      const body=await readJsonBody(req);
      if(typeof body.paused!=='boolean'){sendJson(res,400,{error:'paused must be boolean'});return true;}
      setPaused(body.paused?'用户暂停':'');
      sendJson(res,200,queueState());
      return true;
    }
    if(seg==='evolve'&&req.method==='POST'){
      if(pauseReason){sendJson(res,409,{error:'演化已暂停，请先恢复队列'});return true;}
      const body=await readJsonBody(req);
      const assetId=String(body.assetId||'');
      const picked=pickIssue(loadPlan(),assetId,body.issueId?String(body.issueId):null);
      if(picked.error){sendJson(res,404,{error:picked.error});return true;}
      const {asset,issue}=picked;
      const parent=body.parent&&String(body.parent)!=='base'?String(body.parent):(body.parent==='base'?'base':'base');
      if(parent!=='base'&&loadMeta(parent)?.status!=='done'){sendJson(res,409,{error:'parent generation not complete: '+parent});return true;}
      // anzhi 世代续拆卡前 plants-dialog-g14 编号：首个新代 anzhi-g15，不回退成 g1/g5。
      const genNum=assetId==='anzhi'
        ? Math.max(14,...allMetas().filter((m)=>m.assetId==='anzhi').map((m)=>Number(m.gen)||0))+1
        : allMetas().filter((m)=>m.assetId===assetId).length+1;
      const genId=assetId+'-g'+genNum+'-'+Date.now().toString(36);
      const meta={
        genId,
        assetId,
        issueId:issue.id,
        gen:genNum,
        parent,
        status:'queued',
        progress:0,
        stage_log:[{t:nowIso(),msg:'queued'}],
        attempts:[],
        files:[],
        diff:'',
        summary:'',
        issue,
        evidence:body.evidence||null,
        notes:body.notes||'',
        previewUrl:'/frontend/evo/'+genId+'/tiger.html',
        baseUrl:'/frontend/evo/'+parent+'/tiger.html',
        createdAt:nowIso(),
        finishedAt:null,
      };
      saveMeta(meta);
      audit('evolve',{genId,assetId,issueId:issue.id,parent});
      enqueue(genId);
      sendJson(res,202,{genId,status:'queued',pollUrl:'/api/evolution/job?id='+encodeURIComponent(genId)});
      return true;
    }
    if(seg==='job'&&req.method==='GET'){
      const id=url.searchParams.get('id')||'';
      const m=loadMeta(id);
      if(!m){sendJson(res,404,{error:'generation not found: '+id});return true;}
      sendJson(res,200,genSummary(m));
      return true;
    }
    if(seg==='generation'&&req.method==='GET'){
      const id=url.searchParams.get('id')||'';
      const m=loadMeta(id);
      if(!m){sendJson(res,404,{error:'generation not found: '+id});return true;}
      const stats=m.fileStats||[];
      const files=(m.files||[]).map((rel)=>{
        const s=stats.find((x)=>x.path===rel);
        return {path:rel,added:s?s.added:0,removed:s?s.removed:0};
      });
      sendJson(res,200,{...m,files});
      return true;
    }
    if(seg==='promote'&&req.method==='POST'){
      const body=await readJsonBody(req);
      const id=String(body.genId||'');
      const m=loadMeta(id);
      if(!m){sendJson(res,404,{error:'generation not found: '+id});return true;}
      if(m.status!=='done'){sendJson(res,409,{error:'generation not done: '+m.status});return true;}
      const files=m.files||[];
      // Reject the verified broken g7 tree even when copied into another generation.
      const rig='frontend/assets/swampTiger/moebiusTiger.js';
      const rigFile=join(genDir(id),'files',rig);
      if(files.includes(rig)&&existsSync(rigFile)&&createHash('sha256').update(readFileSync(rigFile)).digest('hex')==='ea6626aca363100b416279cbc3f54a7cb891267919882aac4aa8f1e1cc1a0fc0'){
        sendJson(res,409,{error:'该候选已确认破坏竹虎骨架映射，请以 base 重新生成'});return true;
      }
      if(!files.length){sendJson(res,409,{error:'generation has no files'});return true;}
      const ts=Date.now().toString(36);
      const backupDir=join(BACKUP_ROOT,ts);
      const promoted=[];
      for(const rel of files){
        const r=safeRel(rel);
        if(!r){sendJson(res,400,{error:'illegal path: '+rel});return true;}
        const src=join(genDir(id),'files',r);
        const dst=join(ROOT,r);
        if(!within(ROOT,dst)||!within(EVO_DIR,src)){sendJson(res,400,{error:'path outside sandbox: '+rel});return true;}
        if(!existsSync(src)){sendJson(res,409,{error:'overlay file missing: '+rel});return true;}
        const bak=join(backupDir,r);
        mkdirSync(dirname(bak),{recursive:true});
        if(existsSync(dst))copyFileSync(dst,bak);
        else writeFileSync(bak,'');
        mkdirSync(dirname(dst),{recursive:true});
        copyFileSync(src,dst);
        promoted.push(r);
      }
      m.promoted={at:nowIso(),backupDir};
      saveMeta(m);
      audit('promote',{genId:id,backupDir,promoted});
      sendJson(res,200,{ok:true,promoted,backupDir:relative(EVO_DIR,backupDir)});
      return true;
    }
    if(seg==='rollback'&&req.method==='POST'){
      const body=await readJsonBody(req);
      const id=String(body.genId||'');
      const m=loadMeta(id);
      if(!m){sendJson(res,404,{error:'generation not found: '+id});return true;}
      const restored=[];
      const bd=m.promoted&&m.promoted.backupDir;
      if(bd&&existsSync(bd)){
        for(const rel of (m.files||[])){
          const r=safeRel(rel);
          if(!r)continue;
          const src=join(bd,r);
          const dst=join(ROOT,r);
          if(!within(ROOT,dst)||!within(bd,src))continue;
          if(existsSync(src)){
            mkdirSync(dirname(dst),{recursive:true});
            copyFileSync(src,dst);
            restored.push(r);
          }
        }
      }
      m.rolledBack={at:nowIso()};
      saveMeta(m);
      audit('rollback',{genId:id,restored,promoted:!!bd});
      sendJson(res,200,{ok:true,restored});
      return true;
    }
    if(seg==='score'&&req.method==='POST'){
      const body=await readJsonBody(req);
      const id=String(body.genId||'');
      const m=loadMeta(id);
      if(!m){sendJson(res,404,{error:'generation not found: '+id});return true;}
      const entry={
        genId:id,
        assetId:m.assetId,
        issueId:m.issueId,
        by:body.by||'unknown',
        scores:body.scores||{},
        total:typeof body.total==='number'?body.total:null,
        verdict:body.verdict||'',
        comment:body.comment||'',
        at:nowIso(),
      };
      const scores=readJson(SCORES_FILE,[]);
      const arr=Array.isArray(scores)?scores:[];
      arr.push(entry);
      writeJson(SCORES_FILE,arr);
      m.score=entry;
      saveMeta(m);
      audit('score',{genId:id,by:entry.by,total:entry.total,verdict:entry.verdict});
      sendJson(res,200,{ok:true});
      return true;
    }
    if(seg==='ie/snapshot'){
      if(req.method==='POST'){
        const body=await readJsonBody(req);
        const rec={snapshot:body.snapshot!==undefined?body.snapshot:null,at:nowIso()};
        writeJson(IE_FILE,rec);
        audit('ie_snapshot',{bytes:JSON.stringify(rec.snapshot||'').length});
        sendJson(res,200,{ok:true,at:rec.at});
        return true;
      }
      if(req.method==='GET'){
        const rec=readJson(IE_FILE,null);
        sendJson(res,200,rec?{snapshot:rec.snapshot,at:rec.at}:{snapshot:null,at:null});
        return true;
      }
    }
    sendJson(res,404,{error:'unknown evolution route: '+pathname});
    return true;
  }catch(e){
    const msg=String((e&&e.message)||e);
    try{audit('api_error',{pathname,error:msg});}catch{}
    sendJson(res,/json/i.test(String(e))||e instanceof SyntaxError?400:500,{error:msg});
    return true;
  }
}

export function resolveEvoPath(pathname){
  if(typeof pathname!=='string')return null;
  const m=/^\/frontend\/evo\/([A-Za-z0-9_-]+)\/(.*)$/.exec(pathname);
  if(!m)return null;
  const genId=m[1];
  let rel=m[2]||'';
  rel=(!rel||rel==='/')?'tiger.html':String(rel).replace(/^\/+/,'');
  rel='frontend/'+rel;
  rel=safeRel(rel);
  if(!rel)return null;
  const overlay=normalize(join(GEN_ROOT,genId,'files',rel));
  if(!within(GEN_ROOT,overlay))return null;
  // 不用 within(ROOT,...) 判定覆盖层可用性：macOS 上 /tmp 是 /private/tmp 的符号链接，
  // EVO_DIR 与 ROOT 可能分别解析为不同前缀，字符串级 within 会误判。
  // 只用 realpath 归一化后的 existsSync 判定覆盖层文件是否存在。
  let overlayUsable=false;
  if(genId!=='base'){
    try{
      const realOverlay=realpathSync(overlay);
      const realGenRoot=realpathSync(GEN_ROOT);
      overlayUsable=within(realGenRoot,realOverlay)&&statSync(realOverlay).isFile();
    }catch{overlayUsable=false;}
  }
  if(!overlayUsable){
    return {genId,rel,file:join(ROOT,rel)};
  }
  return {genId,rel,file:overlay};
}
