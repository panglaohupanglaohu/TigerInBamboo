The previous output was truncated and contained a broken regex (a literal newline inside a regex). Need to write the file compactly, avoiding regex literals containing newlines — use `new RegExp` with a string, or use `[\s\S]` correctly. The error was that the regex literal spanned multiple lines. Use `new RegExp('<<<SEARCH>>>...')` or a single-line regex.

Also, the previous patch had a placeholder path "路径" — that was wrong. Need to output a correct PATCH against tools/static-server.mjs.

Keep the file compact. Let me design evolution-api.mjs concisely but completely.

Main requirements:
- ESM, node builtins: http/fs/path/child_process/crypto.
- handleEvolution(req,res,pathname,url) → true/false.
- resolveEvoPath(pathname).
- Constants: ROOT, EVO_DIR, QWEN, MODEL.
- Data: generations directory, meta.json, scores.json, audit.jsonl, ie-snapshot.json.
- On startup: mark leftover non-done/failed as failed.
- API endpoints.
- Pipeline: reading → thinking → patching → checking → selfhealing → diffing.

Write compactly. Use fs/promises.

Let me draft the code.

```js
// Evolution backend for 《竹虎溪涧图》 — Qwen4 self-evolution pipeline.
import {readFile,writeFile,mkdir,rm,cp,readdir,stat,copyFile,access} from 'fs/promises';
import {existsSync,readFileSync} from 'fs';
import {join,normalize,dirname,basename,extname} from 'path';
import {execFile} from 'child_process';
import {createHash} from 'crypto';

const ROOT=normalize(join(new URL('.',import.meta.url).pathname,'..'));
const EVO_DIR=process.env.EVOLUTION_DIR||join(ROOT,'evolution-lab');
const GEN_DIR=join(EVO_DIR,'generations');
const PLAN_FILE=join(EVO_DIR,'plan.json');
const SCORES_FILE=join(EVO_DIR,'scores.json');
const AUDIT_FILE=join(EVO_DIR,'audit.jsonl');
const IE_FILE=join(EVO_DIR,'ie-snapshot.json');
const QWEN=(process.env.EVOLUTION_QWEN_URL||'http://127.0.0.1:8081').replace(/\/$/,'');
const MODEL=process.env.EVOLUTION_QWEN_MODEL||'qwen4-35b-a3b-ultra';
```

Helpers: json(res,code,obj), readJson, writeJson atomic-ish, audit append, loadPlan, loadScores, loadIe.

resolveEvoPath:
```js
export function resolveEvoPath(pathname){
  const m=/^\/frontend\/evo\/([A-Za-z0-9_-]+)\/(.*)$/.exec(pathname);
  let genId,rel;
  if(m){genId=m[1];rel=m[2]||'tiger.html';}
  else{
    const m2=/^\/frontend\/evo\/([A-Za-z0-9_-]+)\/?$/.exec(pathname);
    if(!m2)return null;
    genId=m2[1];rel='tiger.html';
  }
  // sanitize rel
  const safe=normalize('/'+rel).replace(/^(\.\.(\/|$))+/,'');
  ...
}
```
Directory traversal prevention: normalize and check it doesn't start with '..'. rel = 'frontend/'+safe. file = genId==='base' ? join(ROOT,rel) : join(GEN_DIR,genId,'files',rel); if not existsSync → join(ROOT,rel).

Actually the spec says: "若 pathname 匹配 ^/frontend/evo/([A-Za-z0-9_-]+)/(.*)$，返回 {genId, rel, file}，其中 rel = frontend/<剩余路径>（剩余为空则 tiger.html）". So the regex covers trailing slash with empty remainder. `(.*)` matches empty. Good — one regex suffices.

Traversal: check that normalized rel doesn't contain '..'.

```js
export function resolveEvoPath(pathname){
  const m=/^\/frontend\/evo\/([A-Za-z0-9_-]+)\/(.*)$/.exec(pathname);
  if(!m)return null;
  const genId=m[1];
  let rel=(m[2]||'').replace(/^\/+/,'');
  if(!rel)rel='tiger.html';
  const norm=normalize(rel);
  if(norm.startsWith('..')||norm.startsWith('/')||norm.includes('\0'))return null;
  const relPath='frontend/'+norm;
  let file=join(ROOT,relPath);
  if(genId!=='base'){
    const ov=join(GEN_DIR,genId,'files',relPath);
    if(existsSync(ov))file=ov;
  }
  return {genId,rel:relPath,file};
}
```

Wait, rel should be `frontend/<剩余路径>` — yes, relPath.

handleEvolution: parse pathname after '/api/evolution/'. Routes:

- GET state
- POST evolve
- GET job?id=
- GET generation?id=
- POST promote
- POST rollback
- POST score
- POST/GET ie/snapshot

Otherwise return false.

Queue: simple array of genIds, running flag. runNext() processes.

Pipeline function runEvolution(meta):

reading: load plan, find asset, issue. Whitelist: asset.files + issue.change.file + issue.evidence.file. Read files from parent overlay or repo. If >46000 chars, excerpt around change.function.

thinking: build prompt, call Qwen4.

callQwen(messages): fetch with AbortController 30min, temperature 0.2, max_tokens clamp(31000 - ceil(promptChars/2.4), 4000, 16000). Return {content, finish_reason, usage, latency_ms}.

patching: parse blocks with regex. Use single-line regex with [\s\S]:

```js
const BLOCK_RE=/<<<PATCH ([^\n]+)>>>\n<<<SEARCH>>>\n([\s\S]*?)\n<<<REPLACE>>>\n([\s\S]*?)\n<<<END>>>/g;
```
This is fine as a single-line regex literal (no literal newlines inside). The previous error was because the output was truncated mid-regex. Keep lines short.

Apply: for each block, path must be in whitelist (normalize). For each SEARCH/REPLACE pair — actually the protocol allows multiple SEARCH/REPLACE pairs per PATCH block. My regex captures one pair. Better: capture the block body and then split pairs. Simpler: regex that captures path and body, then inner regex for pairs:

```js
const PAIR_RE=/<<<SEARCH>>>\n([\s\S]*?)\n<<<REPLACE>>>\n([\s\S]*?)\n<<<END>>>/g;
```
Hmm, but the block ends with <<<END>>>. If I use the pair regex globally over the whole text, it works: each pair ends with <<<END>>>. And PATCH path: /<<<PATCH ([^\n]+)>>>/g. Let me do this: iterate over PATCH headers with positions, and for each block take text until next <<<PATCH or EOF, then extract pairs.

Simpler approach:
```js
function parsePatches(text){
  const out=[];
  const headRe=/<<<PATCH ([^\n]+)>>>/g;
  let hm;const heads=[];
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
```
Note: SEARCH content must match exactly; trimming newlines around might break exact match. The protocol says SEARCH must match verbatim. Model outputs `<<<SEARCH>>>\n原文\n<<<REPLACE>>>`. If I strip leading/trailing newlines, the original text might legitimately start/end with newlines. Risky but common. Keep it: capture between markers including newlines, then strip exactly one leading and one trailing newline if present. Actually safer: search = pm[1] as-is after removing one leading '\n' and one trailing '\n'. Do this:

```js
let s=pm[1],r=pm[2];
if(s.startsWith('\n'))s=s.slice(1);
if(s.endsWith('\n'))s=s.slice(0,-1);
```
Same for r.

Apply: for each pair, count occurrences of search in current text; must be exactly 1. Replace.

checking: for each changed .js/.mjs, run node --check via execFile(process.execPath,['--check',file]).

selfhealing: up to 2 additional rounds: send error back with previous assistant output, re-parse, re-apply from scratch (reset overlay files to parent copy? or re-apply to current text). Simplest: keep current text per file; on retry, ask model for new patches against the original file content (re-send original). Reset text to original and apply new patches.

diffing: use `diff -u` via execFile('diff',['-u',orig,overlay]) — diff may not exist? On macOS it does. Exit code 1 = differences, OK. Label a/<rel> b/<rel>. Compute added/removed by counting lines starting with '+'/'-' (excluding +++/---).

meta.files: list of rels in overlay (all inherited files + changed). Spec: files:[rel] — the overlay's files. And generation endpoint returns per-file {path, added, removed} — for changed files. Compute diff stats for changed files; unchanged inherited files have added/removed 0? "每个文件的 {path, added, removed}" — compute for all overlay files by diffing against base (parent overlay or repo). Simpler: diff each overlay file against its base source (parent overlay file if exists, else repo file). That's fine.

State endpoint: generations summary = meta minus diff and attempts. live: promoted list — metas with promoted set → {genId, assetId, at}.

evolve: validate asset/issue; pick issueId default = first roadmap issue without a done generation. How to determine "done generation for issue": scan generations metas where assetId matches and issueId matches and status==='done'. Create meta, write, enqueue, respond 202.

promote: meta must be done. Backup each rel in meta.files? Spec: "先把每个 rel 的仓库原文件复制到 backups/<ts>/<rel>，再把覆盖层文件写回". rel = meta.files (overlay files). Only copy if repo file exists. Then copy overlay → repo. Write promoted:{at,backupDir}. Audit.

rollback: if meta.promoted, restore from backupDir: copy backups/<ts>/<rel> → ROOT/<rel>. Set rolledBack:{at}. Audit.

score: append to scores.json {genId,by,scores,total,verdict,comment,at}; set meta.score. Audit.

ie snapshot: POST caches to memory + file; GET returns.

Startup: scan GEN_DIR, for each meta.json with status not in done/failed → set failed, error 'server restarted'.

Queue:
```js
const queue={waiting:[],running:null};
function enqueue(genId){queue.waiting.push(genId);pump();}
async function pump(){
  if(queue.running)return;
  const genId=queue.waiting.shift();
  if(!genId)return;
  queue.running=genId;
  try{await runEvolution(genId);}catch(e){/* meta already failed inside */}
  queue.running=null;
  pump();
}
```

runEvolution loads meta from disk each time, updates status, saves.

Let me write the prompt system message concisely.

max_tokens: `Math.max(4000,Math.min(16000,31000-Math.ceil(promptChars/2.4)))`.

Timeout: AbortController with setTimeout 30*60*1000.

Reading excerpt: if content.length>46000 and change.function: find line index containing function name; slice lines [idx-60, idx+260]. Note it's an excerpt.

Whitelist: Set of asset.files (normalized, e.g. 'frontend/...'), plus issue.change.file, issue.evidence.file. Check that target file is in whitelist.

Now let me write the file. Keep it reasonably compact but complete. Also need PATCH to static-server.mjs:

SEARCH:
```
  if(pathname==='/api/llm/status'){
```
Hmm, need to insert after the llm/status block, before `let p=`. Two changes:

1. Add import at top:
SEARCH: `import {spawn} from 'child_process';`
REPLACE: same + `\nimport {handleEvolution,resolveEvoPath} from './evolution-api.mjs';`

2. Insert evolution handling before `let p=`:
SEARCH:
```
  let p=normalize(join(ROOT,pathname));
```
REPLACE:
```
  if(pathname.startsWith('/api/evolution/')){
    if(await handleEvolution(req,res,pathname,url))return;
  }
  const evo=resolveEvoPath(pathname);
  let p;
  if(evo)p=evo.file;
  else p=normalize(join(ROOT,pathname));
```

Note: evo.file may be outside ROOT? It's under ROOT or EVO_DIR (which may be outside ROOT if env is set). The subsequent check `if(!p.startsWith(ROOT))` would 403 if EVO_DIR is outside ROOT. Default EVO_DIR is inside ROOT so fine. Spec says don't change other logic. OK.

Now let me write evolution-api.mjs. Let me structure carefully.

```js
// Evolution backend: Qwen4 self-evolution pipeline for 《竹虎溪涧图》.
import {readFile,writeFile,mkdir,copyFile,readdir,stat} from 'fs/promises';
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
async function readJson(f,d){try{return JSON.parse(await readFile(f,'utf8'));}catch{return d;}}
async function writeJson(f,v){await mkdir(dirname(f),{recursive:true});await writeFile(f,JSON.stringify(v,null,2));}
async function audit(kind,obj){await mkdir(EVO_DIR,{recursive:true});await import('fs/promises')... }
```
Use appendFile from fs/promises.

```js
import {appendFile} from 'fs/promises';
async function audit(kind,obj){await appendFile(AUDIT_FILE,JSON.stringify({t:nowIso(),kind,...obj})+'\n');}
```

HTTP helpers:
```js
function sendJson(res,code,obj){res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(obj));}
async function readBodyJson(req){const chunks=[];for await(const c of req)chunks.push(c);const raw=Buffer.concat(chunks).toString('utf8');return raw?JSON.parse(raw):{};}
```

Gen helpers:
```js
const genDir=(id)=>join(GEN_DIR,id);
const metaFile=(id)=>join(genDir(id),'meta.json');
async function loadMeta(id){return readJson(metaFile(id),null);}
async function saveMeta(m){await writeJson(metaFile(m.genId),m);}
async function logStage(m,msg){m.stage_log.push({t:nowIso(),msg});await saveMeta(m);}
```

List all metas:
```js
async function allMetas(){
  let dirs=[];
  try{dirs=await readdir(GEN_DIR);}catch{return [];}
  const out=[];
  for(const d of dirs){const m=await loadMeta(d);if(m)out.push(m);}
  return out;
}
```

Startup cleanup:
```js
(async()=>{
  try{
    for(const m of await allMetas()){
      if(!['done','failed'].includes(m.status)){m.status='failed';m.error='server restarted';m.finishedAt=nowIso();await saveMeta(m);}
    }
  }catch(e){console.error('evolution startup cleanup:',e);}
})();
```

resolveEvoPath as above.

handleEvolution:
```js
export async function handleEvolution(req,res,pathname,url){
  if(!pathname.startsWith('/api/evolution/'))return false;
  const route=pathname.slice('/api/evolution'.length).replace(/\/+$/,'')||'/';
  try{
    if(route==='/state'&&req.method==='GET')return void sendJson(res,200,await statePayload());
    if(route==='/evolve'&&req.method==='POST')return void sendJson(res,202,await startEvolve(await readBodyJson(req)));
    if(route==='/job'&&req.method==='GET'){const m=await loadMeta(url.searchParams.get('id')||'');if(!m)return void sendJson(res,404,{error:'generation not found'});return void sendJson(res,200,jobView(m));}
    if(route==='/generation'&&req.method==='GET'){const m=await loadMeta(url.searchParams.get('id')||'');if(!m)return void sendJson(res,404,{error:'generation not found'});return void sendJson(res,200,await fullView(m));}
    if(route==='/promote'&&req.method==='POST')return void sendJson(res,200,await promote(await readBodyJson(req)));
    if(route==='/rollback'&&req.method==='POST')return void sendJson(res,200,await rollback(await readBodyJson(req)));
    if(route==='/score'&&req.method==='POST')return void sendJson(res,200,await saveScore(await readBodyJson(req)));
    if(route==='/ie/snapshot'){
      if(req.method==='POST'){const b=await readBodyJson(req);ieCache={snapshot:b.snapshot,at:nowIso()};await writeJson(IE_FILE,ieCache);return void sendJson(res,200,{ok:true});}
      if(req.method==='GET')return void sendJson(res,200,ieCache||{snapshot:null,at:null});
    }
    sendJson(res,404,{error:'unknown evolution route '+route});
    return true;
  }catch(e){
    sendJson(res,e.status||500,{error:String(e.message||e)});
    return true;
  }
}
```
Hmm, `return void sendJson(...)` — sendJson returns undefined; fine. But need `return true`. `return void ...` returns undefined → falsy! Bug. Use `{sendJson(...);return true;}`. Let me restructure with a helper:

```js
const ok=(res,code,obj)=>{sendJson(res,code,obj);return true;};
```
And `return ok(res,200,...)`.

statePayload:
```js
async function statePayload(){
  const plan=await readJson(PLAN_FILE,null);
  const metas=await allMetas();
  const scores=await readJson(SCORES_FILE,[]);
  const live=metas.filter(m=>m.promoted).map(m=>({genId:m.genId,assetId:m.assetId,at:m.promoted.at}));
  return {
    plan:plan?{vision:plan.vision,dimensions:plan.dimensions,mechanism:plan.mechanism,evolution_page:plan.evolution_page,ie_bridge:plan.ie_bridge,scoring:plan.scoring}:null,
    assets:plan&&plan.assets?Object.values(plan.assets).map(a=>({id:a.id,name:a.name,summary:a.summary,files:a.files,roadmap:a.roadmap,issues:a.issues})):[] ,
    generations:metas.map(m=>{const {diff,attempts,...rest}=m;return rest;}),
    scores,
    ie:ieCache,
    queue:{running:queue.running,waiting:[...queue.waiting]},
    live,
  };
}
```
Note: generations summary should drop diff and attempts — rest keeps stage_log etc. Fine.

ieCache: load from file at startup:
```js
let ieCache=null;
ieCache=await readJson(IE_FILE,null) — top-level await is OK in ESM. Or inside startup IIFE. Use top-level await? Node 22 ESM supports it. But readJson is async; top-level await is fine.
```
Do `let ieCache=await readJson(IE_FILE,null);` at top level.

startEvolve:
```js
async function startEvolve(body){
  const plan=await readJson(PLAN_FILE,null);
  if(!plan||!plan.assets)throw httpErr(500,'plan.json missing or invalid');
  const asset=plan.assets[body.assetId];
  if(!asset)throw httpErr(404,'asset not found: '+body.assetId);
  let issue=null;
  if(body.issueId){issue=(asset.issues||[]).find(i=>i.id===body.issueId);}
  else{
    const metas=await allMetas();
    const doneIssues=new Set(metas.filter(m=>m.assetId===asset.id&&m.status==='done').map(m=>m.issueId));
    issue=(asset.roadmap||[]).map(r=>(asset.issues||[]).find(i=>i.id===r.issue)).find(i=>i&&!doneIssues.has(i.id))||null;
  }
  if(!issue)throw httpErr(404,'issue not found');
  const gen=issue.gen??((asset.roadmap||[]).find(r=>r.issue===issue.id)?.gen)||1;
  const parent=body.parent||'base';
  if(parent!=='base'){const pm=await loadMeta(parent);if(!pm)throw httpErr(404,'parent generation not found');}
  const genId=`${asset.id}-g${gen}-${Date.now().toString(36)}`;
  const meta={genId,assetId:asset.id,issueId:issue.id,gen,parent,status:'queued',progress:0,stage_log:[],attempts:[],files:[],diff:'',summary:'',issue,evidence:body.evidence||issue.evidence||null,notes:body.notes||'',previewUrl:`/frontend/evo/${genId}/tiger.html`,baseUrl:`/frontend/evo/${parent}/tiger.html`,createdAt:nowIso(),finishedAt:null};
  meta.stage_log.push({t:nowIso(),msg:'queued'});
  await mkdir(join(genDir(genId),'files'),{recursive:true});
  await saveMeta(meta);
  await audit('evolve',{genId,assetId:asset.id,issueId:issue.id,parent});
  enqueue(genId);
  return {genId,status:'queued',pollUrl:`/api/evolution/job?id=${genId}`};
}
```

httpErr helper:
```js
function httpErr(code,msg){const e=new Error(msg);e.status=code;return e;}
```

jobView: meta minus diff, attempts summarized:
```js
function jobView(m){
  const {diff,...rest}=m;
  rest.attempts=(m.attempts||[]).map(a=>({n:a.n,latency_ms:a.latency_ms,finish_reason:a.finish_reason,usage:a.usage,applied:a.applied,check:a.check}));
  return rest;
}
```
Actually attempts entries are already that shape; just include as-is. Fine.

fullView: full meta + per-file stats:
```js
async function fullView(m){
  const files=[];
  for(const rel of m.files||[]){
    const ov=join(genDir(m.genId),'files',rel);
    const base=await baseSource(m,rel);
    const st=await diffStats(base,ov);
    files.push({path:rel,...st});
  }
  return {...m,files};
}
```
baseSource: parent overlay file if exists, else repo file. Returns path or null.

diffStats: run diff -u; count added/removed.

promote:
```js
async function promote(body){
  const m=await loadMeta(body.genId||'');
  if(!m)throw httpErr(404,'generation not found');
  if(m.status!=='done')throw httpErr(409,'only done generations can be promoted');
  const ts=new Date().toISOString().replace(/[:.]/g,'-');
  const backupDir=join(EVO_DIR,'backups',ts);
  const promoted=[];
  for(const rel of m.files||[]){
    const src=join(ROOT,rel);
    const ov=join(genDir(m.genId),'files',rel);
    if(!existsSync(ov))continue;
    await mkdir(dirname(join(backupDir,rel)),{recursive:true});
    if(existsSync(src))await copyFile(src,join(backupDir,rel));
    await mkdir(dirname(join(ROOT,rel)),{recursive:true});
    await copyFile(ov,join(ROOT,rel));
    promoted.push(rel);
  }
  m.promoted={at:nowIso(),backupDir};
  await saveMeta(m);
  await audit('promote',{genId:m.genId,assetId:m.assetId,promoted,backupDir});
  return {ok:true,promoted,backupDir};
}
```

rollback:
```js
async function rollback(body){
  const m=await loadMeta(body.genId||'');
  if(!m)throw httpErr(404,'generation not found');
  const restored=[];
  if(m.promoted&&m.promoted.backupDir){
    for(const rel of m.files||[]){
      const bak=join(m.promoted.backupDir,rel);
      if(existsSync(bak)){await mkdir(dirname(join(ROOT,rel)),{recursive:true});await copyFile(bak,join(ROOT,rel));restored.push(rel);}
    }
  }
  m.rolledBack={at:nowIso()};
  await saveMeta(m);
  await audit('rollback',{genId:m.genId,restored});
  return {ok:true,restored};
}
```

saveScore:
```js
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
```

Queue + pipeline. runEvolution(genId):

```js
async function runEvolution(genId){
  let m=await loadMeta(genId);
  if(!m)return;
  try{
    // reading
    m.status='reading';await logStage(m,'reading source files');
    const plan=await readJson(PLAN_FILE,null);
    const asset=plan?.assets?.[m.assetId];
    if(!asset)throw new Error('asset missing in plan');
    const issue=(asset.issues||[]).find(i=>i.id===m.issueId);
    if(!issue)throw new Error('issue missing in plan');
    const whitelist=new Set([...(asset.files||[]),issue.change?.file,issue.evidence?.file].filter(Boolean).map(f=>normalizeRel(f)));
    const targets=[...new Set([issue.change?.file,issue.evidence?.file].filter(Boolean).map(f=>normalizeRel(f)))];
    for(const t of targets){if(!whitelist.has(t))throw new Error('file not in whitelist: '+t);}
    const sources={};
    for(const rel of targets){
      const text=await readSource(m,rel);
      sources[rel]=text;
    }
    m.progress=0.15;await logStage(m,`read ${targets.length} file(s)`);
    // copy parent overlay into this generation
    await inheritParent(m);
    // thinking + patching + checking + selfhealing
    const sys=SYSTEM_PROMPT;
    const user=buildUserPrompt(m,asset,issue,sources);
    let messages=[{role:'system',content:sys},{role:'user',content:user}];
    let texts={...sources}; // working copies
    let lastAssistant='';
    let appliedAny=false;
    let checkFail=null;
    for(let round=0;round<=2;round++){
      m.status=round===0?'thinking':'selfhealing';
      await logStage(m,round===0?'asking Qwen4 for patch':`self-heal round ${round}`);
      const llm=await callQwen(messages);
      lastAssistant=llm.content;
      m.summary=extractPlan(llm.content)||m.summary;
      m.attempts.push({n:round+1,latency_ms:llm.latency_ms,finish_reason:llm.finish_reason,usage:llm.usage,applied:[],check:{ok:false,output:''}});
      await saveMeta(m);
      m.status='patching';await logStage(m,'parsing patches');
      const patches=parsePatches(llm.content);
      const applied=[];const errors=[];
      const next={...texts};
      for(const p of patches){
        const rel=normalizeRel(p.path);
        const att=m.attempts[m.attempts.length-1];
        if(!whitelist.has(rel)){errors.push(`path not whitelisted: ${p.path}`);att.applied.push({path:p.path,ok:false,err:'not whitelisted'});continue;}
        if(!(rel in next)){errors.push(`unknown file: ${p.path}`);att.applied.push({path:p.path,ok:false,err:'unknown file'});continue;}
        let text=next[rel];let allOk=true;
        for(const [si,pair] of p.pairs.entries()){
          const cnt=countOccurrences(text,pair.search);
          if(cnt!==1){errors.push(`${p.path} block ${si+1}: SEARCH found ${cnt} times (need exactly 1)`);allOk=false;att.applied.push({path:p.path,ok:false,err:`SEARCH x${cnt}`});break;}
          text=text.replace(pair.search,pair.replace);
        }
        if(allOk){next[rel]=text;applied.push(rel);att.applied.push({path:p.path,ok:true});}
      }
      // write overlay files
      for(const rel of Object.keys(next)){
        const f=join(genDir(m.genId),'files',rel);
        await mkdir(dirname(f),{recursive:true});
        await writeFile(f,next[rel]);
      }
      m.files=await listOverlay(m.genId);
      m.status='checking';await logStage(m,'node --check');
      const att=m.attempts[m.attempts.length-1];
      const changed=applied.filter(rel=>extname(rel).toLowerCase()==='.js'||extname(rel).toLowerCase()==='.mjs');
      let checkOk=true;const checkOut=[];
      for(const rel of changed){
        const r=await nodeCheck(join(genDir(m.genId),'files',rel));
        checkOut.push(`${rel}: ${r.ok?'ok':r.output}`);
        if(!r.ok)checkOk=false;
      }
      att.check={ok:checkOk,output:checkOut.join('\n')};
      await saveMeta(m);
      if(applied.length&&checkOk){texts=next;appliedAny=true;break;}
      // prepare self-heal messages
      const errText=[...errors,...(checkOk?[]:[...checkOut])].join('\n')||'no patch block applied';
      messages=[{role:'system',content:sys},{role:'user',content:user},{role:'assistant',content:lastAssistant},{role:'user',content:`上一轮补丁未通过：\n${errText}\n请重新输出完整修正后的 <<<PATCH>>> 块（针对原始文件内容）。`}];
      if(round===2){m.status='failed';m.error='self-healing exhausted: '+errText.slice(0,2000);m.finishedAt=nowIso();await saveMeta(m);await audit('evolve-failed',{genId,error:m.error});return;}
    }
    if(!appliedAny)throw new Error('no patch applied');
    // diffing
    m.status='diffing';await logStage(m,'building diff');
    const parts=[];
    for(const rel of m.files){
      const base=await baseSourcePath(m,rel);
      const ov=join(genDir(m.genId),'files',rel);
      const d=await runDiff(base,ov,rel);
      if(d)parts.push(d);
    }
    m.diff=parts.join('\n');
    m.status='done';m.progress=1;m.finishedAt=nowIso();
    await logStage(m,'done');
    await audit('evolve-done',{genId,files:m.files});
  }catch(e){
    try{m.status='failed';m.error=String(e.message||e);m.finishedAt=nowIso();await saveMeta(m);await audit('evolve-failed',{genId,error:m.error});}catch(_){}
  }
}
```

Wait — bug: on self-heal rounds, `texts` isn't updated on failure, but I wrote overlay files from `next` even on failure. That's OK-ish (overlay reflects last attempt), but on next round I re-apply from `texts` (original). But the overlay files written from failed `next` remain until overwritten. On success I write `next` again. Acceptable. Actually on failure rounds, better not to write overlay? Spec says apply to overlay; keeping last attempt is fine.

Also `appliedAny` — if applied.length && checkOk, break. Good.

Note: on round loop, if patches parse to zero blocks, errors empty → errText 'no patch block applied'. Good.

readSource(m,rel): parent overlay first:
```js
async function readSource(m,rel){
  if(m.parent&&m.parent!=='base'){
    const pf=join(genDir(m.parent),'files',rel);
    if(existsSync(pf))return readFile(pf,'utf8');
  }
  return readFile(join(ROOT,rel),'utf8');
}
```
But excerpt logic: if >46000 chars and issue.change.function, excerpt. Excerpt applies to what's sent to Qwen4, but patches apply to... hmm. If we excerpt, SEARCH blocks must match within the excerpt. Spec says "只截取 change.function 所在行前 60 行到后 260 行，并告知 Qwen4 这是节选". So the model sees excerpt and patches within it. But applying to full file: SEARCH must appear exactly once in full text — could appear in excerpt region. Simplest: apply patches to full text (SEARCH must match exactly once in full text). Excerpt is just for prompt. But then model might include context lines beyond excerpt... it only sees excerpt so SEARCH will be within excerpt. Applying to full text works if unique. Let me do that: prompt gets excerpt (with note), patching applies to full text.

So sources[rel] = full text for patching; promptText = excerpt if long.

inheritParent: copy all files from parent overlay to gen overlay:
```js
async function inheritParent(m){
  if(!m.parent||m.parent==='base')return;
  const src=join(genDir(m.parent),'files');
  let rels=[];
  try{rels=await listOverlay(m.parent);}catch{return;}
  for(const rel of rels){
    const f=join(genDir(m.genId),'files',rel);
    await mkdir(dirname(f),{recursive:true});
    await copyFile(join(src,rel),f);
  }
}
```

listOverlay: recursive readdir:
```js
async function listOverlay(genId){
  const out=[];
  async function walk(dir,prefix){
    let ents;try{ents=await readdir(dir,{withFileTypes:true});}catch{return;}
    for(const e of ents){
      if(e.isDirectory())await walk(join(dir,e.name),prefix?prefix+'/'+e.name:e.name);
      else out.push(prefix?prefix+'/'+e.name:e.name);
    }
  }
  await walk(join(GEN_DIR,genId,'files'),'');
  return out;
}
```

baseSourcePath(m,rel): parent overlay file if exists, else repo:
```js
async function baseSourcePath(m,rel){
  if(m.parent&&m.parent!=='base'){
    const pf=join(genDir(m.parent),'files',rel);
    if(existsSync(pf))return pf;
  }
  return join(ROOT,rel);
}
```

runDiff:
```js
function runDiff(base,ov,rel){
  return new Promise((resolve)=>{
    execFile('diff',['-u',base,ov],{maxBuffer:64*1024*1024},(code,stdout)=>{
      if(code!==0&&code!==1){resolve(null);return;}
      const lines=stdout.split('\n');
      const header=`--- a/${rel}\n+++ b/${rel}\n`;
      resolve(stdout?header+stdout.replace(/^(---|\+\+\+).*\n/g,''):null);
    });
  });
}
```
Hmm, diff -u output already contains ---/+++ lines with file paths. Spec: label 用 a/<rel> b/<rel>. Replace the first two lines:
```js
let out=stdout.replace(/^--- .*\n/m,'--- a/'+rel+'\n').replace(/^\+\+\+ .*\n/m,'+++ b/'+rel+'\n');
```
Good.

diffStats for fullView:
```js
async function diffStats(base,ov){
  if(!base||!existsSync(base))return {added:0,removed:0};
  const d=await runDiff(base,ov,'x');
  if(!d)return {added:0,removed:0};
  let added=0,removed=0;
  for(const line of d.split('\n')){
    if(line.startsWith('+')&&!line.startsWith('+++'))added++;
    else if(line.startsWith('-')&&!line.startsWith('---'))removed++;
  }
  return {added,removed};
}
```

nodeCheck:
```js
function nodeCheck(file){
  return new Promise((resolve)=>{
    execFile(process.execPath,['--check',file],(code,stdout,stderr)=>{
      resolve({ok:code===0,output:code===0?'ok':(stderr||stdout).toString().slice(0,2000)});
    });
  });
}
```

callQwen:
```js
async function callQwen(messages){
  const promptChars=messages.reduce((n,m)=>n+String(m.content||'').length,0);
  const maxTokens=Math.max(4000,Math.min(16000,31000-Math.ceil(promptChars/2.4)));
  const ac=new AbortController();
  const timer=setTimeout(()=>ac.abort(),LLM_TIMEOUT_MS);
  const t0=Date.now();
  try{
    const r=await fetch(`${QWEN}/v1/chat/completions`,{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({model:MODEL,messages,temperature:0.2,max_tokens:maxTokens}),
      signal:ac.signal,
    });
    if(!r.ok)throw new Error(`Qwen4 HTTP ${r.status}: ${(await r.text()).slice(0,500)}`);
    const data=await r.json();
    const content=data.choices?.[0]?.message?.content||'';
    return {content,finish_reason:data.choices?.[0]?.finish_reason??null,usage:data.usage||null,latency_ms:Date.now()-t0};
  }finally{clearTimeout(timer);}
}
```

SYSTEM_PROMPT and buildUserPrompt — write concisely.

```js
const SYSTEM_PROMPT=[
'你是本机 Qwen4，《竹虎溪涧图》的驻场技术美术/动画/行为工程师。',
'思考简短，把 token 留给补丁。',
'输出协议（严格遵守，路径相对仓库根）：',
'修改已有文件：<<<PATCH 路径>>>\n<<<SEARCH>>>\n原文（必须与文件内容逐字一致且唯一）\n<<<REPLACE>>>\n新内容\n<<<END>>>',
'一个 PATCH 块可含多组 SEARCH/REPLACE。不要用 markdown 代码围栏包裹。',
'要求：保持模块导出签名不变；改动要让 visible_effect 在画面里肉眼可见；必须保留一个回滚/开关点（如常量开关）并在 PLAN 里说明。',
'先写简短中文 PLAN（≤8 行），再输出块，最后写 DONE。不要编造不存在的接口或文件。'
].join('\n');
```

buildUserPrompt:
```js
function buildUserPrompt(m,asset,issue,sources){
  const acc=(asset.roadmap||[]).filter(r=>r.issue===issue.id).map(r=>r.acceptance).filter(Boolean).join('\n');
  let ieText='';
  if(ieCache&&ieCache.snapshot){ieText=JSON.stringify(ieCache.snapshot).slice(0,3000);}
  const parts=[
    `## 诊断卡\n${JSON.stringify(issue,null,2)}`,
    `## 该资产验收标准\n${acc||'(无)'}`,
    `## 用户 notes\n${m.notes||'(无)'}`,
    `## IE 快照证据（截断）\n${ieText||'(无)'}`,
  ];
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
```

extractPlan: grab text before first <<<PATCH:
```js
function extractPlan(text){
  const i=text.indexOf('<<<PATCH');
  return (i>0?text.slice(0,i):text).trim().slice(0,4000);
}
```

parsePatches and countOccurrences:
```js
function countOccurrences(hay,needle){
  if(!needle)return 0;
  let n=0,i=0;
  while((i=hay.indexOf(needle,i))!==-1){n++;i+=needle.length;}
  return n;
}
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
    while((pm=pr.exec(body))){
      let s=pm[1],r=pm[2];
      pairs.push({search:s,replace:r});
    }
    out.push({path:heads[i].path,pairs});
  }
  return out;
}
```
Note: `\n?` before capture — if SEARCH content starts with newline... the protocol has newline after marker then content. `\n?([\s\S]*?)\n?<<<REPLACE>>>` — lazy match with optional trailing \n. Edge cases acceptable.

normalizeRel:
```js
function normalizeRel(f){
  let s=String(f||'').replace(/^\/+/,'');
  const n=normalize(s);
  if(n.startsWith('..')||n.startsWith('/'))return null;
  return n;
}
```
Whitelist entries from plan might be like 'frontend/xxx.js'. Fine.

Queue:
```js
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
```

Also handleEvolution must return true for matched routes. And method mismatch → 405? Just fall through to 404 unknown route... better: if route matches path but method wrong, return 405. Keep simple: check route+method; else if route known but method wrong → 405. Let me add a small route table. Simpler: keep if-chain, and at end sendJson 404. Acceptable but spec says errors return {error} with 4xx/5xx — fine.

Also `url` param: handleEvolution(req,res,pathname,url) — url is URL object from server. Use url.searchParams.

One more: state's `ie` field: {snapshot,at}|null. ieCache shape is {snapshot,at}. Good.

Also evolve default issue selection: "roadmap 中第一个尚无 done 世代的 issue" — my implementation matches.

Also need `import {appendFile}`.

Top-level await for ieCache: `let ieCache=await readJson(IE_FILE,null);` — fine in ESM.

Also startup cleanup IIFE.

Now let me count size — file will be ~350 lines. Should be OK within output limit if I keep it tight. Previous truncation was due to verbosity; keep comments minimal.

Let me also double-check the static-server patch SEARCH strings match exactly.

Import line: `import {spawn} from 'child_process';` — unique. Good.

`  let p=normalize(join(ROOT,pathname));` — unique. Good.

Now let me write the final output. PLAN ≤8 lines.