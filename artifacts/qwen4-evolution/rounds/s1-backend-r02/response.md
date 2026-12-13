PLAN：
1. 新建 tools/evolution-api.mjs：常量/数据层、resolveEvoPath、handleEvolution 路由、串行队列、reading→thinking→patching→checking→selfhealing→diffing 流水线、启动清理。
2. 正则全部写成单行（上轮因换行截断导致正则断裂）。
3. PATCH static-server.mjs 两处：import + 路由插入。

<<<FILE tools/evolution-api.mjs>>>
// Evolution backend: Qwen4 self-evolution pipeline for 《竹虎溪涧图》.
import {readFile,writeFile,mkdir,copyFile,readdir,appendFile} from 'fs/promises';
import {existsSync} from 'fs';
import {join,normalize,dirname,extname} from 'path';
import {execFile} from 'child_process';

const ROOT=normalize(join(new URL('.',import.meta.url).pathname,'..'));
const EVO_DIR=process.env.EVOLUTION_DIR||join(ROOT,'evolution-lab');
const GEN_DIR=join(EVO_DIR,'generations');
const PLAN_FILE=join(EVO_DIR,'plan.json');
const SCORES_FILE=join(EVO_DIR,'scores.json');
const AUDIT_FILE=join(EVO_DIR,'audit.jsonl');
const IE_FILE=join(EVO_DIR,'ie-snapshot.json');
const QWEN=(process.env.EVOLUTION_QWEN_URL||'http://127.0.0.1:8081').replace(/\/$/,'');
const MODEL=process.env.EVOLUTION_QWEN_MODEL||'qwen4-35b-a3b-ultra';
const LLM_TIMEOUT_MS=30*60*1000;

const nowIso=()=>new Date().toISOString();
function httpErr(code,msg){const e=new Error(msg);e.status=code;return e;}
async function readJson(f,d){try{return JSON.parse(await readFile(f,'utf8'));}catch{return d;}}
async function writeJson(f,v){await mkdir(dirname(f),{recursive:true});await writeFile(f,JSON.stringify(v,null,2));}
async function audit(kind,obj){try{await appendFile(AUDIT_FILE,JSON.stringify({t:nowIso(),kind,...obj})+'\n');}catch(e){console.error('audit fail',e);}}
function normalizeRel(f){const n=normalize(String(f||'').replace(/^\/+/,''));if(!n||n.startsWith('..')||n.startsWith('/'))return null;return n;}
const genDir=(id)=>join(GEN_DIR,id);
const metaFile=(id)=>join(genDir(id),'meta.json');
async function loadMeta(id){if(!id)return null;return readJson(metaFile(id),null);}
async function saveMeta(m){await writeJson(metaFile(m.genId),m);}
async function logStage(m,msg){m.stage_log.push({t:nowIso(),msg});await saveMeta(m);}
async function allMetas(){let dirs=[];try{dirs=await readdir(GEN_DIR);}catch{return [];}const out=[];for(const d of dirs){const m=await loadMeta(d);if(m)out.push(m);}return out;}
async function listOverlay(genId){const out=[];async function walk(dir,prefix){let ents;try{ents=await readdir(dir,{withFileTypes:true});}catch{return;}for(const e of ents){const rel=prefix?prefix+'/'+e.name:e.name;if(e.isDirectory())await walk(join(dir,e.name),rel);else out.push(rel);}}await walk(join(GEN_DIR,genId,'files'),'');return out;}
async function baseSourcePath(m,rel){if(m.parent&&m.parent!=='base'){const pf=join(genDir(m.parent),'files',rel);if(existsSync(pf))return pf;}return join(ROOT,rel);}
async function readSource(m,rel){const p=await baseSourcePath(m,rel);return readFile(p,'utf8');}

let ieCache=await readJson(IE_FILE,null);

// startup: mark leftover in-flight generations as failed
(async()=>{try{for(const m of await allMetas()){if(!['done','failed'].includes(m.status)){m.status='failed';m.error='server restarted';m.finishedAt=nowIso();await saveMeta(m);}}}catch(e){console.error('evolution startup cleanup:',e);}})();

export function resolveEvoPath(pathname){
  const m=/^\/frontend\/evo\/([A-Za-z0-9_-]+)\/(.*)$/.exec(pathname);
  if(!m)return null;
  const genId=m[1];
  let rel=(m[2]||'').replace(/^\/+/,'');
  if(!rel)rel='tiger.html';
  const n=normalize(rel);
  if(!n||n.startsWith('..')||n.startsWith('/'))return null;
  const relPath='frontend/'+n;
  let file=join(ROOT,relPath);
  if(genId!=='base'){const ov=join(GEN_DIR,genId,'files',relPath);if(existsSync(ov))file=ov;}
  return {genId,rel:relPath,file};
}

function sendJson(res,code,obj){res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(obj));}
const ok=(res,code,obj)=>{sendJson(res,code,obj);return true;};
async function readBodyJson(req){const chunks=[];for await(const c of req)chunks.push(c);const raw=Buffer.concat(chunks).toString('utf8');return raw?JSON.parse(raw):{};}

export async function handleEvolution(req,res,pathname,url){
  if(!pathname.startsWith('/api/evolution/'))return false;
  const route=pathname.slice('/api/evolution'.length).replace(/\/+$/,'')||'/';
  try{
    if(route==='/state'&&req.method==='GET')return ok(res,200,await statePayload());
    if(route==='/evolve'&&req.method==='POST')return ok(res,202,await startEvolve(await readBodyJson(req)));
    if(route==='/job'&&req.method==='GET'){const m=await loadMeta(url.searchParams.get('id')||'');if(!m)return ok(res,404,{error:'generation not found'});return ok(res,200,jobView(m));}
    if(route==='/generation'&&req.method==='GET'){const m=await loadMeta(url.searchParams.get('id')||'');if(!m)return ok(res,404,{error:'generation not found'});return ok(res,200,await fullView(m));}
    if(route==='/promote'&&req.method==='POST')return ok(res,200,await promote(await readBodyJson(req)));
    if(route==='/rollback'&&req.method==='POST')return ok(res,200,await rollback(await readBodyJson(req)));
    if(route==='/score'&&req.method==='POST')return ok(res,200,await saveScore(await readBodyJson(req)));
    if(route==='/ie/snapshot'&&req.method==='POST'){const b=await readBodyJson(req);ieCache={snapshot:b.snapshot??null,at:nowIso()};await writeJson(IE_FILE,ieCache);return ok(res,200,{ok:true});}
    if(route==='/ie/snapshot'&&req.method==='GET')return ok(res,200,ieCache||{snapshot:null,at:null});
    return ok(res,404,{error:'unknown evolution route: '+route});
  }catch(e){sendJson(res,e.status||500,{error:String(e.message||e)});return true;}
}

async function statePayload(){
  const plan=await readJson(PLAN_FILE,null);
  const metas=await allMetas();
  const scores=await readJson(SCORES_FILE,[]);
  return {
    plan:plan?{vision:plan.vision,dimensions:plan.dimensions,mechanism:plan.mechanism,evolution_page:plan.evolution_page,ie_bridge:plan.ie_bridge,scoring:plan.scoring}:null,
    assets:plan&&plan.assets?Object.values(plan.assets).map(a=>({id:a.id,name:a.name,summary:a.summary,files:a.files,roadmap:a.roadmap,issues:a.issues})):[],
    generations:metas.map(m=>{const {diff,attempts,...rest}=m;return rest;}),
    scores,
    ie:ieCache,
    queue:{running:queue.running,waiting:[...queue.waiting]},
    live:metas.filter(m=>m.promoted).map(m=>({genId:m.genId,assetId:m.assetId,at:m.promoted.at})),
  };
}

function jobView(m){const {diff,...rest}=m;return rest;}
async function fullView(m){
  const files=[];
  for(const rel of m.files||[]){
    const ov=join(genDir(m.genId),'files',rel);
    const base=await baseSourcePath(m,rel);
    files.push({path:rel,...(await diffStats(base,ov))});
  }
  return {...m,files};
}

async function startEvolve(body){
  const plan=await readJson(PLAN_FILE,null);
  if(!plan||!plan.assets)throw httpErr(500,'plan.json missing or invalid');
  const asset=plan.assets[body.assetId];
  if(!asset)throw httpErr(404,'asset not found: '+body.assetId);
  let issue=null;
  if(body.issueId){issue=(asset.issues||[]).find(i=>i.id===body.issueId)||null;}
  else{
    const metas=await allMetas();
    const doneIssues=new Set(metas.filter(m=>m.assetId===asset.id&&m.status==='done').map(m=>m.issueId));
    issue=(asset.roadmap||[]).map(r=>(asset.issues||[]).find(i=>i.id===r.issue)).find(i=>i&&!doneIssues.has(i.id))||null;
  }
  if(!issue)throw httpErr(404,'issue not found');
  const gen=(asset.roadmap||[]).find(r=>r.issue===issue.id)?.gen??1;
  const parent=body.parent||'base';
  if(parent!=='base'&&!(await loadMeta(parent)))throw httpErr(404,'parent generation not found');
  const genId=`${asset.id}-g${gen}-${Date.now().toString(36)}`;
  const meta={genId,assetId:asset.id,issueId:issue.id,gen,parent,status:'queued',progress:0,stage_log:[{t:nowIso(),msg:'queued'}],attempts:[],files:[],diff:'',summary:'',issue,evidence:body.evidence||issue.evidence||null,notes:body.notes||'',previewUrl:`/frontend/evo/${genId}/tiger.html`,baseUrl:`/frontend/evo/${parent}/tiger.html`,createdAt:nowIso(),finishedAt:null};
  await mkdir(join(genDir(genId),'files'),{recursive:true});
  await saveMeta(meta);
  await audit('evolve',{genId,assetId:asset.id,issueId:issue.id,parent});
  enqueue(genId);
  return {genId,status:'queued',pollUrl:`/api/evolution/job?id=${genId}`};
}

async function promote(body){
  const m=await loadMeta(body.genId||'');
  if(!m)throw httpErr(404,'generation not found');
  if(m.status!=='done')throw httpErr(409,'only done generations can be promoted');
  const ts=new Date().toISOString().replace(/[:.]/g,'-');
  const backupDir=join(EVO_DIR,'backups',ts);
  const promoted=[];
  for(const rel of m.files||[]){
    const ov=join(genDir(m.genId),'files',rel);
    if(!existsSync(ov))continue;
    await mkdir(dirname(join(backupDir,rel)),{recursive:true});
    const src=join(ROOT,rel);
    if(existsSync(src))await copyFile(src,join(backupDir,rel));
    await mkdir(dirname(src),{recursive:true});
    await copyFile(ov,src);
    promoted.push(rel);
  }
  m.promoted={at:nowIso(),backupDir};
  await saveMeta(m);
  await audit('promote',{genId:m.genId,assetId:m.assetId,promoted,backupDir});
  return {ok:true,promoted,backupDir};
}

async function rollback(body){
  const m=await loadMeta(body.genId||'');
  if(!m)throw httpErr(404,'generation not found');
  const restored=[];
  if(m.promoted&&m.promoted.backupDir){
    for(const rel of m.files||[]){
      const bak=join(m.promoted.backupDir,rel);
      if(existsSync(bak)){const dst=join(ROOT,rel);await mkdir(dirname(dst),{recursive:true});await copyFile(bak,dst);restored.push(rel);}
    }
  }
  m.rolledBack={at:nowIso()};
  await saveMeta(m);
  await audit('rollback',{genId:m.genId,restored});
  return {ok:true,restored};
}

async function saveScore(body){
  const m=await loadMeta(body.genId||'');
  if(!m)throw httpErr(404,'generation not found');
  const entry={genId:m.genId,assetId:m.assetId,issueId:m.issueId,by:body.by||'anon',scores:body.scores||{},total:body.total??null,verdict:body.verdict||'',comment:body.comment||'',at:nowIso()};
  const scores=await readJson(SCORES_FILE,[]);
  scores.push(entry);
  await writeJson(SCORES_FILE,scores);
  m.score=entry;
  await saveMeta(m);
  await audit('score',{genId:m.genId,total:entry.total,verdict:entry.verdict});
  return {ok:true};
}

const queue={running:null,waiting:[]};
function enqueue(genId){queue.waiting.push(genId);pump();}
async function pump(){
  if(queue.running)return;
  const genId=queue.waiting.shift();
  if(!genId)return;
  queue.running=genId;
  try{await runEvolution(genId);}catch(e){console.error('evolution pipeline error',e);}
  queue.running=null;
  pump();
}

const SYSTEM_PROMPT=[
'你是本机 Qwen4，《竹虎溪涧图》的驻场技术美术/动画/行为工程师。',
'思考简短，把 token 留给补丁。',
'输出协议（严格遵守，路径相对仓库根）：',
'修改已有文件：<<<PATCH 路径>>>\n<<<SEARCH>>>\n原文（必须与文件内容逐字一致且唯一）\n<<<REPLACE>>>\n新内容\n<<<END>>>',
'一个 PATCH 块可含多组 SEARCH/REPLACE。不要用 markdown 代码围栏包裹块内容。',
'要求：保持模块导出签名不变；改动要让 visible_effect 在画面里肉眼可见；必须保留一个回滚/开关点（如常量开关）并在 PLAN 里说明。',
'先写简短中文 PLAN（≤8 行），再输出块，最后写 DONE。不要编造不存在的接口或文件。'
].join('\n');

function buildUserPrompt(m,asset,issue,sources){
  const acc=(asset.roadmap||[]).filter(r=>r.issue===issue.id).map(r=>r.acceptance).filter(Boolean).join('\n');
  const ieText=ieCache&&ieCache.snapshot?JSON.stringify(ieCache.snapshot).slice(0,3000):'';
  const parts=[`## 诊断卡\n${JSON.stringify(issue,null,2)}`,`## 该资产验收标准\n${acc||'(无)'}`,`## 用户 notes\n${m.notes||'(无)'}`,`## IE 快照证据（截断 3000 字符）\n${ieText||'(无)'}`];
  for(const rel of Object.keys(sources)){
    const full=sources[rel];
    let shown=full,note='';
    if(full.length>46000&&issue.change?.function){
      const lines=full.split('\n');
      let idx=lines.findIndex(l=>l.includes(issue.change.function));
      if(idx<0)idx=0;
      const s=Math.max(0,idx-60),e=Math.min(lines.length,idx+260);
      shown=lines.slice(s,e).join('\n');
      note=`（节选：原文件第 ${s+1}-${e} 行，共 ${lines.length} 行；SEARCH 必须取自本节选且在全文件中唯一）`;
    }
    parts.push(`## 文件 ${rel} ${note}\n${shown}`);
  }
  return parts.join('\n\n');
}

function countOccurrences(hay,needle){if(!needle)return 0;let n=0,i=0;while((i=hay.indexOf(needle,i))!==-1){n++;i+=needle.length;}return n;}
function parsePatches(text){
  const out=[];
  const headRe=/<<<PATCH ([^\n]+)>>>/g;
  const heads=[];let hm;
  while((hm=headRe.exec(text)))heads.push({path:hm[1].trim(),start:hm.index,end:headRe.lastIndex});
  for(let i=0;i<heads.length;i++){
    const body=text.slice(heads[i].end,i+1<heads.length?heads[i+1].start:text.length);
    const pairs=[];
    const pr=/<<<SEARCH>>>\n?([\s\S]*?)\n?<<<REPLACE>>>\n?([\s\S]*?)\n?<<<END>>>/g;
    let pm;
    while((pm=pr.exec(body)))pairs.push({search:pm[1],replace:pm[2]});
    out.push({path:heads[i].path,pairs});
  }
  return out;
}
function extractPlan(text){const i=text.indexOf('<<<PATCH');return (i>0?text.slice(0,i):text).trim().slice(0,4000);}

async function callQwen(messages){
  const promptChars=messages.reduce((n,m)=>n+String(m.content||'').length,0);
  const maxTokens=Math.max(4000,Math.min(16000,31000-Math.ceil(promptChars/2.4)));
  const ac=new AbortController();
  const timer=setTimeout(()=>ac.abort(),LLM_TIMEOUT_MS);
  const t0=Date.now();
  try{
    const r=await fetch(`${QWEN}/v1/chat/completions`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:MODEL,messages,temperature:0.2,max_tokens:maxTokens}),signal:ac.signal});
    if(!r.ok)throw new Error(`Qwen4 HTTP ${r.status}: ${(await r.text()).slice(0,500)}`);
    const data=await r.json();
    return {content:data.choices?.[0]?.message?.content||'',finish_reason:data.choices?.[0]?.finish_reason??null,usage:data.usage||null,latency_ms:Date.now()-t0};
  }finally{clearTimeout(timer);}
}

function nodeCheck(file){
  return new Promise((resolve)=>{
    execFile(process.execPath,['--check',file],(code,stdout,stderr)=>{
      resolve({ok:code===0,output:code===0?'ok':String(stderr||stdout).slice(0,2000)});
    });
  });
}
function runDiff(base,ov,rel){
  return new Promise((resolve)=>{
    execFile('diff',['-u',base,ov],{maxBuffer:64*1024*1024},(code,stdout)=>{
      if(code!==0&&code!==1){resolve(null);return;}
      if(!stdout){resolve(null);return;}
      const out=String(stdout).replace(/^--- .*\n/m,`--- a/${rel}\n`).replace(/^\+\+\+ .*\n/m,`+++ b/${rel}\n`);
      resolve(out);
    });
  });
}
async function diffStats(base,ov){
  if(!base||!existsSync(base)||!existsSync(ov))return {added:0,removed:0};
  const d=await runDiff(base,ov,'x');
  if(!d)return {added:0,removed:0};
  let added=0,removed=0;
  for(const line of d.split('\n')){
    if(line.startsWith('+')&&!line.startsWith('+++'))added++;
    else if(line.startsWith('-')&&!line.startsWith('---'))removed++;
  }
  return {added,removed};
}

async function inheritParent(m){
  if(!m.parent||m.parent==='base')return;
  let rels=[];
  try{rels=await listOverlay(m.parent);}catch{return;}
  for(const rel of rels){
    const f=join(genDir(m.genId),'files',rel);
    await mkdir(dirname(f),{recursive:true});
    await copyFile(join(genDir(m.parent),'files',rel),f);
  }
}

async function runEvolution(genId){
  let m=await loadMeta(genId);
  if(!m)return;
  try{
    m.status='reading';await logStage(m,'reading source files');
    const plan=await readJson(PLAN_FILE,null);
    const asset=plan?.assets?.[m.assetId];
    if(!asset)throw new Error('asset missing in plan');
    const issue=(asset.issues||[]).find(i=>i.id===m.issueId);
    if(!issue)throw new Error('issue missing in plan');
    const whitelist=new Set([...(asset.files||[]),issue.change?.file,issue.evidence?.file].map(normalizeRel).filter(Boolean));
    const targets=[...new Set([issue.change?.file,issue.evidence?.file].map(normalizeRel).filter(Boolean))];
    if(!targets.length)throw new Error('no target file declared in issue');
    for(const t of targets)if(!whitelist.has(t))throw new Error('file not in whitelist: '+t);
    const sources={};
    for(const rel of targets)sources[rel]=await readSource(m,rel);
    m.progress=0.15;await logStage(m,`read ${targets.length} file(s)`);
    await inheritParent(m);

    const user=buildUserPrompt(m,asset,issue,sources);
    let messages=[{role:'system',content:SYSTEM_PROMPT},{role:'user',content:user}];
    let texts={...sources};
    let lastAssistant='';
    for(let round=0;round<=2;round++){
      m.status=round===0?'thinking':'selfhealing';
      await logStage(m,round===0?'asking Qwen4 for patch':`self-heal round ${round}`);
      const llm=await callQwen(messages);
      lastAssistant=llm.content;
      m.summary=extractPlan(llm.content)||m.summary;
      m.attempts.push({n:round+1,latency_ms:llm.latency_ms,finish_reason:llm.finish_reason,usage:llm.usage,applied:[],check:{ok:false,output:''}});
      const att=m.attempts[m.attempts.length-1];
      await saveMeta(m);
      m.status='patching';await logStage(m,'parsing patches');
      const patches=parsePatches(llm.content);
      const errors=[];const applied=[];
      const next={...texts};
      for(const p of patches){
        const rel=normalizeRel(p.path);
        if(!rel||!whitelist.has(rel)){errors.push(`path not whitelisted: ${p.path}`);att.applied.push({path:p.path,ok:false,err:'not whitelisted'});continue;}
        if(!(rel in next)){errors.push(`unknown file: ${p.path}`);att.applied.push({path:p.path,ok:false,err:'unknown file'});continue;}
        let text=next[rel];let allOk=true;
        for(let si=0;si<p.pairs.length;si++){
          const pair=p.pairs[si];
          const cnt=countOccurrences(text,pair.search);
          if(cnt!==1){errors.push(`${p.path} block ${si+1}: SEARCH found ${cnt} times (need exactly 1)`);allOk=false;att.applied.push({path:p.path,ok:false,err:`SEARCH x${cnt}`});break;}
          text=text.replace(pair.search,pair.replace);
        }
        if(allOk){next[rel]=text;applied.push(rel);att.applied.push({path:p.path,ok:true});}
      }
      for(const rel of Object.keys(next)){
        const f=join(genDir(m.genId),'files',rel);
        await mkdir(dirname(f),{recursive:true});
        await writeFile(f,next[rel]);
      }
      m.files=await listOverlay(m.genId);
      m.status='checking';await logStage(m,'node --check');
      const changed=applied.filter(rel=>{const e=extname(rel).toLowerCase();return e==='.js'||e==='.mjs';});
      let checkOk=true;const checkOut=[];
      for(const rel of changed){
        const r=await nodeCheck(join(genDir(m.genId),'files',rel));
        checkOut.push(`${rel}: ${r.output}`);
        if(!r.ok)checkOk=false;
      }
      att.check={ok:checkOk,output:checkOut.join('\n')};
      m.progress=0.3+0.5*((round+1)/3);
      await saveMeta(m);
      if(applied.length&&checkOk){texts=next;break;}
      const errText=[...errors,...(checkOk?[]:checkOut)].join('\n')||'no patch block applied';
      messages=[{role:'system',content:SYSTEM_PROMPT},{role:'user',content:user},{role:'assistant',content:lastAssistant},{role:'user',content:`上一轮补丁未通过：\n${errText}\n请针对原始文件内容重新输出完整修正后的 <<<PATCH>>> 块。`}];
      if(round===2){m.status='failed';m.error='self-healing exhausted: '+errText.slice(0,2000);m.finishedAt=nowIso();await saveMeta(m);await audit('evolve-failed',{genId,error:m.error});return;}
    }
    m.status='diffing';await logStage(m,'building diff');
    const parts=[];
    for(const rel of m.files){
      const d=await runDiff(await baseSourcePath(m,rel),join(genDir(m.genId),'files',rel),rel);
      if(d)parts.push(d);
    }
    m.diff=parts.join('\n');
    m.status='done';m.progress=1;m.finishedAt=nowIso();
    await logStage(m,'done');
    await audit('evolve-done',{genId,files:m.files});
  }catch(e){
    try{m.status='failed';m.error=String(e.message||e);m.finishedAt=nowIso();await saveMeta(m);await audit('evolve-failed',{genId,error:m.error});}catch(_){/* meta unwritable */}
  }
}
<<<END>>>

<<<PATCH tools/static-server.mjs>>>
<<<SEARCH>>>
import {spawn} from 'child_process';
<<<REPLACE>>>
import {spawn} from 'child_process';
import {handleEvolution,resolveEvoPath} from './evolution-api.mjs';
<<<END>>>
<<<PATCH tools/static-server.mjs>>>
<<<SEARCH>>>
  let p=normalize(join(ROOT,pathname));
<<<REPLACE>>>
  if(pathname.startsWith('/api/evolution/')){
    if(await handleEvolution(req,res,pathname,url))return;
  }
  const evo=resolveEvoPath(pathname);
  let p;
  if(evo)p=evo.file;
  else p=normalize(join(ROOT,pathname));
<<<END>>>

DONE