The supervisor wants me to write tools/evolution-api.mjs without including literal protocol markers. static-server.mjs already has the necessary changes (the import and routing are already in the provided file). Let me verify: the provided static-server.mjs already contains the import and the evolution routing. So I only need to output the FILE block for evolution-api.mjs. But the instructions say to output both. Since static-server.mjs already matches, no patch is needed. I'll just output the FILE.

Now let me write the code. Keep it concise but complete.

Main components:
- Constants: ROOT, EVO_DIR, QWEN, MODEL.
- MK helper for markers.
- resolveEvoPath(pathname).
- handleEvolution(req,res,pathname,url).
- Helpers: json(res,code,obj), readBody, loadPlan, loadMeta, saveMeta, listGenerations, audit, scores, ie snapshot.
- Queue: serial execution.
- Pipeline: reading → thinking → patching → checking → selfhealing → diffing.
- On startup: mark stale generations as failed.

Let me write carefully.

Marker construction:
const MK=(s)=>'<'+'<<'+s+'>>'+'>';
Patch block regex: build from MK. Patch format:
<<<PATCH path>>>
<<<SEARCH>>>
...
<<<REPLACE>>>
...
<<<END>>>

Parsing: for each block, find the path after the PATCH marker line. Use regex:
const rePatch = new RegExp(MK('PATCH')+'\\s+([^\\n]+)\\n'+MK('SEARCH')+'\\n([\\s\\S]*?)\\n'+MK('REPLACE')+'\\n([\\s\\S]*?)\\n'+MK('END'),'g');

Note: MK('PATCH') contains '<<<' and '>>>' — regex special chars: '<' and '>' are not special. '<<' is fine. So escaping is only needed for newlines. Good.

But SEARCH text may contain \r\n? Assume \n. Also SEARCH content may be empty? Use ([\s\S]*?) non-greedy; require at least empty. Use ([\s\S]*?) for both.

Path: trim, strip quotes.

Applying: for each patch group, find the index of SEARCH in the current text; count occurrences; must be exactly 1. Replace.

Whitelist: asset.files + change.file + evidence.file.

Reading: read file from parent overlay or repo. If over 46000 chars and change.function exists, extract the function's lines: find the line containing the function name, take 60 lines before and 260 lines after, and note that it's an excerpt.

Prompt: system + user. Call Qwen4 with fetch, AbortController 30 minutes.

max_tokens = clamp(31000 - ceil(prompt.length/2.4), 4000, 16000).

Selfhealing: up to 2 additional rounds, keep messages including the previous assistant output.

Checking: node --check via execFile(process.execPath, ['--check', file]).

Diff: spawn 'diff' -u. Use execFile('diff',['-u',orig,overlay]) — exit code 1 means differences. Collect stdout.

Count added/removed lines from diff.

Copy parent overlay files into the new generation directory.

Queue: simple array; processQueue runs the next one if not running.

State endpoint: build summary.

Let me write the code compactly.

Also handle GET /api/evolution/ie/snapshot and POST.

Audit: append JSON lines.

Startup cleanup: on module load, scan generations directory, read meta.json, if status is not done/failed → set to failed with error 'server restarted'.

Path safety: resolveEvoPath — genId regex ^[A-Za-z0-9_-]+$; rel from the rest; normalize and check it doesn't escape.

resolveEvoPath:
export function resolveEvoPath(pathname){
  const m=/^\/frontend\/evo\/([A-Za-z0-9_-]+)\/(.*)$/.exec(pathname);
  let genId, rest;
  if(m){genId=m[1];rest=m[2];}
  else{
    const m2=/^\/frontend\/evo\/([A-Za-z0-9_-]+)\/?$/.exec(pathname);
    if(!m2)return null; genId=m2[1];rest='';
  }
  let rel=rest?('frontend/'+rest):'frontend/tiger.html';
  rel=normalize(rel);
  if(rel.startsWith('..')||rel.includes('\0'))return null;
  if(genId==='base')return {genId,rel,file:join(ROOT,rel)};
  const f=join(EVO_DIR,'generations',genId,'files',rel);
  const nf=normalize(f);
  if(!nf.startsWith(normalize(join(EVO_DIR,'generations',genId))))return null;
  return {genId,rel,file:existsSync(f)?f:join(ROOT,rel)};
}

Wait, spec: "if pathname matches ^/frontend/evo/([A-Za-z0-9_-]+)/(.*)$, return {genId, rel, file}, where rel = frontend/<remaining path> (if remaining is empty, tiger.html)". So the regex allows empty rest via (.*) — "/frontend/evo/x/" matches with rest=''. Also handle no trailing slash. OK.

Also need to check that genId doesn't contain '..' — the regex [A-Za-z0-9_-]+ excludes dots. Good.

Now handleEvolution:

export async function handleEvolution(req,res,pathname,url){
  if(!pathname.startsWith('/api/evolution/'))return false;
  try{
    const route=pathname.replace(/^\/api\/evolution/,'').replace(/\/$/,'')||'/';
    if(req.method==='GET'&&route==='/state'){...}
    ...
    else 404.
  }catch(e){ json(res,500,{error:String(e)}); }
  return true;
}

Routes:
- GET /state
- POST /evolve
- GET /job?id=
- GET /generation?id=
- POST /promote
- POST /rollback
- POST /score
- GET /ie/snapshot, POST /ie/snapshot

Data helpers:

const GEN_ROOT=join(EVO_DIR,'generations');
function metaPath(g){return join(GEN_ROOT,g,'meta.json');}
function loadMeta(g){ validate g with regex; return JSON.parse(readFileSync(metaPath(g),'utf8')); }
function saveMeta(m){ write meta.json }
function listGens(){ readdir GEN_ROOT, filter directories, load metas, catch errors }

Plan: loadPlan reads EVO_DIR/plan.json.

Queue:
const queue=[]; let running=null;
function enqueue(genId){queue.push(genId); pump();}
async function pump(){ if(running)return; const g=queue.shift(); if(!g)return; running=g; try{ await runPipeline(g);}catch(e){...} finally{running=null; pump();} }

Actually runPipeline handles its own errors and sets failed.

runPipeline(genId):
- meta=loadMeta
- stage(meta,'reading',0.05)
- Find asset, issue.
- Whitelist = new Set([...asset.files, issue.change.file, issue.evidence?.file].filter(Boolean))
- Parent overlay directory: if parent!=='base', copy parent's files directory to this generation's files directory.
- Read target files: for each file in whitelist ∩ {change.file, evidence.file}? Spec: read the diagnostic card's change.file (and evidence.file if different). So targets = unique([change.file, evidence.file]).
- For each target: source = overlay file if it exists, else ROOT file. If not in whitelist → failed.
- Excerpt logic.
- thinking: build messages.
- Call Qwen4.
- patching: parse patches; apply to overlay copy.
- checking: node --check on changed .js/.mjs.
- selfhealing loop up to 2 rounds.
- diffing.

Attempt record: {n, latency_ms, finish_reason, usage, applied:[{path,ok,err?}], check:{ok,output}}.

Qwen call:
async function callQwen(messages){
  const prompt=messages.map(m=>m.content).join('\n');
  const maxTokens=Math.max(4000,Math.min(16000,31000-Math.ceil(prompt.length/2.4)));
  const ac=new AbortController();
  const timer=setTimeout(()=>ac.abort(),30*60*1000);
  const t0=Date.now();
  try{
    const r=await fetch(QWEN+'/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:MODEL,messages,temperature:0.2,max_tokens:maxTokens}),signal:ac.signal});
    const data=await r.json();
    const choice=data.choices?.[0];
    return {content:choice?.message?.content||'', finish_reason:choice?.finish_reason, usage:data.usage, latency_ms:Date.now()-t0, raw:data};
  }finally{clearTimeout(timer);}
}

Patch parsing:
const PATCH_RE=new RegExp(MK('PATCH')+'[ \\t]*([^\\n]+)\\n'+MK('SEARCH')+'\\n([\\s\\S]*?)\\n'+MK('REPLACE')+'\\n([\\s\\S]*?)\\n'+MK('END'),'g');

Apply function:
function applyPatches(text, patches){ returns {text, applied:[{path,ok,err?}], changed:Set} }

For each patch: path must be in whitelist (normalize rel). Count occurrences of search: text.split(search).length-1. If !==1 → err. Otherwise replace.

Note: search may appear multiple times; count via indexOf loop.

Checking:
function nodeCheck(file){ return new Promise(res=>{ execFile(process.execPath,['--check',file],(err,stdout,stderr)=>{ res({ok:!err, output:(stderr||stdout||'').slice(0,2000)}); }); }); }

Diff:
function diffFile(a,b){ return new Promise(res=>{ execFile('diff',['-u',a,b],(err,stdout)=>{ if(err&&err.code!==1){res(null,String(err.message));return;} res(stdout); }); }); }

Count added/removed: lines starting with '+'/'-' (excluding +++/---).

Copy parent overlay:
function copyOverlay(parentGen, genDir){ if parent==='base' return; src=join(GEN_ROOT,parent,'files'); if exists, cpSync(src, dest, {recursive:true}); }

Use fs.cpSync (node 22).

Stage logging:
function stage(meta,msg,progress){ meta.stage_log.push({t:new Date().toISOString(),msg}); if(progress!==undefined)meta.progress=progress; saveMeta(meta); }

Audit:
function audit(kind,obj){ appendFileSync(join(EVO_DIR,'audit.jsonl'), JSON.stringify({t:new Date().toISOString(),kind,...obj})+'\n'); }

Scores: loadScores/saveScores.

IE snapshot: let ieCache=null; load from file at startup.

State:
- plan: pick keys.
- assets: map.
- generations: metas minus diff and attempts (summary: keep status, progress, stage_log? Spec says "summary of meta minus diff and attempts" — keep everything else).
- scores, ie, queue:{running, waiting}, live: promoted list [{genId,assetId,at}].

Evolve:
- Load plan, find asset, issue.
- Default issueId: first roadmap issue without a done generation. Roadmap items have gen and issue fields. "First issue without a done generation yet" — iterate roadmap, check if any generation with that issueId has status done.
- Create genId, meta directory, meta.json with status queued.
- Enqueue.
- Respond 202.

Promote:
- meta status done.
- backupDir=EVO_DIR/backups/<ts>; for each rel in meta.files: copy ROOT file to backupDir/rel (if exists), then copy overlay file to ROOT/rel.
- meta.promoted={at,backupDir}; save; audit.

Rollback:
- If meta.promoted?.backupDir exists: for each rel, copy backupDir/rel back to ROOT/rel.
- meta.rolledBack={at}; save; audit.

Score:
- Append {genId,by,scores,total,verdict,comment,at} to scores.json; meta.score=...; save; audit.

Now the system prompt text — must not contain literal markers. Build with MK.

const SYSTEM_PROMPT = [
 'You are the resident technical artist/animation/behavior engineer for the local Qwen4, "Bamboo Tiger Stream Painting".',
 'First write a brief PLAN (within 8 lines), then output the patch blocks, and finally write DONE. Do not fabricate interfaces that don't exist.',
 'Output protocol (strictly follow, paths relative to repo root):',
 '1) To modify an existing file: '+MK('PATCH')+' path>>>\n'+MK('SEARCH')+'\noriginal text (must match file content verbatim and uniquely)\n'+MK('REPLACE')+'\nnew content\n'+MK('END'),
 'A single PATCH block may contain multiple SEARCH/REPLACE groups.',
 'Must keep module export signatures unchanged; changes must make visible_effect visibly apparent on screen; must keep one rollback/switch point and explain it in the PLAN.',
].join('\n');

Note: MK('PATCH')+' path>>>' — MK returns '<<<PATCH>>>', so appending ' path>>>' gives '<<<PATCH path>>>'. Good, no literal marker.

User prompt: full diagnostic card JSON + acceptance + notes + IE snapshot (truncated to 3000) + file contents.

Selfhealing: messages array; on failure, push assistant message and new user message with errors.

Now let me write the whole file. Keep it reasonably compact.

Also handle POST body parsing.

Edge case: handleEvolution must return true for all /api/evolution/ paths.

Let me write it.

For excerpt:
function excerpt(text, fnName){
  const lines=text.split('\n');
  let idx=lines.findIndex(l=>fnName&&l.includes(fnName));
  if(idx<0)return {text,excerpted:false};
  const s=Math.max(0,idx-60), e=Math.min(lines.length,idx+260);
  return {text:lines.slice(s,e).join('\n'), excerpted:true, from:s+1, to:e};
}

Only apply if text.length>46000.

Reading stage: build fileContents map rel→{text, excerpted}.

Patching: apply to overlay text (full text, not excerpt). Overlay file = parent overlay or repo original.

Changed files: those where at least one patch was applied successfully.

Checking: for each changed file ending in .js/.mjs → node --check on overlay file.

Selfhealing: if applied is empty, or any patch failed, or check failed → round loop (up to 2): build error message, call Qwen4 with messages including previous assistant content, re-parse and apply to current overlay text (reset? apply to current text). Reapply: use current overlay text as base.

If still failing after rounds → failed.

Diffing: for each changed rel: orig = parent overlay or repo file (the base text used), overlay file. diff -u. Label a/<rel> b/<rel>.

meta.files = list of changed rels (or all overlay files? Spec: files:[rel] — the generation's overlay files. For promote, "first copy each rel's repo original file" — rels in meta.files. Set meta.files = changed rels. But promote copies overlay files back — only changed ones make sense. Keep changed rels.)

Actually, the overlay directory contains inherited files too; promote should only write back changed ones. meta.files = changed rels. Good.

Now let me write the code. Also startup cleanup at module top level.

Let me draft the full file.

import {createServer} not needed. Imports: http? not needed — handleEvolution receives req/res. Only fs, path, child_process (execFile), crypto (randomUUID for backup ts? use Date.now+random). Use crypto.randomUUID for backup directory name? Spec: backups/<ts>. Use Date.now().toString(36)+randomUUID slice.

Code:

// tools/evolution-api.mjs
import {existsSync,readFileSync,writeFileSync,readdirSync,mkdirSync,cpSync,appendFileSync,statSync} from 'fs';
import {join,normalize,relative} from 'path';
import {execFile} from 'child_process';
import {randomUUID} from 'crypto';

const ROOT=normalize(join(new URL('.',import.meta.url).pathname,'..'));
const EVO_DIR=process.env.EVOLUTION_DIR||join(ROOT,'evolution-lab');
const GEN_ROOT=join(EVO_DIR,'generations');
const QWEN=(process.env.EVOLUTION_QWEN_URL||'http://127.0.0.1:8081').replace(/\/$/,'');
const MODEL=process.env.EVOLUTION_QWEN_MODEL||'qwen4-35b-a3b-ultra';
const MK=(s)=>'<'+'<<'+s+'>>'+'>';
const GEN_RE=/^[A-Za-z0-9_-]+$/;

... helpers ...

Write it all out. Also note: don't include literal '<<<END>>>' anywhere, including in comments. Use MK everywhere.

PATCH_RE: new RegExp(MK('PATCH')+'[ \\t]*([^\\n]+)\\n'+MK('SEARCH')+'\\n([\\s\\S]*?)\\n'+MK('REPLACE')+'\\n([\\s\\S]*?)\\n'+MK('END'),'g')

MK('PATCH') = '<<<PATCH>>>' — but the actual marker in the model output is '<<<PATCH path>>>' (with path before >>>). Hmm! The protocol is <<<PATCH path>>>. So the marker is '<<<PATCH ' + path + '>>>'. My regex MK('PATCH')+'[ \t]*([^\n]+)\n' expects '<<<PATCH>>>' followed by path — wrong. Need: MK('PATCH').slice(0,-3) i.e. '<<<PATCH' + path + '>>>'. Let me define MK_OPEN=(s)=>'<'+'<<'+s; and MK=(s)=>MK_OPEN(s)+'>>>'+... Actually simpler:

const MK=(s)=>'<'+'<<'+s+'>>'+'>'; // full marker
const MKO=(s)=>'<'+'<<'+s; // open prefix

PATCH_RE = new RegExp(MKO('PATCH')+'[ \\t]*([^\\n]*?)[ \\t]*>>>'+'\\n'+MK('SEARCH')+'\\n([\\s\\S]*?)\\n'+MK('REPLACE')+'\\n([\\s\\S]*?)\\n'+MK('END'),'g');

Good.

In the system prompt, write MKO('PATCH')+' path>>>' etc.

Now the full code. Also handle JSON body reading.

function sendJson(res,code,obj){res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(obj));}

async function readJson(req){const raw=await readBody(req); if(!raw.length)return {}; return JSON.parse(raw.toString('utf8'));}

readBody via stream.

Plan loading:
function loadPlan(){return JSON.parse(readFileSync(join(EVO_DIR,'plan.json'),'utf8'));}

findAsset(plan,assetId), findIssue(asset,issueId).

Default issueId:
function pickIssue(plan,assetId){
 const asset=...; const gens=listGens().filter(g=>g.assetId===assetId&&g.status==='done');
 const doneIssues=new Set(gens.map(g=>g.issueId));
 for(const r of (asset.roadmap||[])){ if(!doneIssues.has(r.issue)) return r.issue; }
 return (asset.issues&&asset.issues[0]&&asset.issues[0].id)||null;
}

listGens:
function listGens(){
 if(!existsSync(GEN_ROOT))return [];
 const out=[];
 for(const d of readdirSync(GEN_ROOT)){
  if(!GEN_RE.test(d))continue;
  try{out.push(JSON.parse(readFileSync(join(GEN_ROOT,d,'meta.json'),'utf8')));}catch{}
 }
 return out.sort((a,b)=>String(a.createdAt).localeCompare(String(b.createdAt)));
}

Startup cleanup:
(function cleanupStale(){ try{ for(const g of listGens()){ if(g.status!=='done'&&g.status!=='failed'){ g.status='failed'; g.error='server restarted'; g.finishedAt=new Date().toISOString(); saveMeta(g);} } }catch{} })();

IE cache:
let ieCache=null;
try{ if(existsSync(join(EVO_DIR,'ie-snapshot.json'))) ieCache=JSON.parse(readFileSync(...)); }catch{}

Queue:
const queue=[]; let runningGen=null;
function enqueue(g){queue.push(g);pump();}
async function pump(){
 if(runningGen)return;
 const g=queue.shift();
 if(!g)return;
 runningGen=g;
 try{await runPipeline(g);}catch(e){ try{const m=loadMeta(g); m.status='failed'; m.error=String(e&&e.message||e); m.finishedAt=new Date().toISOString(); saveMeta(m);}catch{} }
 runningGen=null;
 pump();
}

runPipeline:

async function runPipeline(genId){
 const meta=loadMeta(genId);
 const plan=loadPlan();
 const asset=(plan.assets||{})[meta.assetId];
 if(!asset)throw new Error('asset not found: '+meta.assetId);
 const issue=(asset.issues||[]).find(i=>i.id===meta.issueId);
 if(!issue)throw new Error('issue not found');
 meta.issue=issue;
 const filesDir=join(GEN_ROOT,genId,'files');
 // reading
 setStage(meta,'reading',0.05);
 const whitelist=new Set([...(asset.files||[]),issue.change?.file,issue.evidence?.file].filter(Boolean).map(f=>normalize(f)));
 const targets=[...new Set([issue.change?.file,issue.evidence?.file].filter(Boolean))];
 for(const t of targets){ if(!whitelist.has(normalize(t))) throw new Error('file not in whitelist: '+t); }
 // inherit parent overlay
 if(meta.parent&&meta.parent!=='base'){
   const src=join(GEN_ROOT,meta.parent,'files');
   if(existsSync(src))cpSync(src,filesDir,{recursive:true});
 }
 mkdirSync(filesDir,{recursive:true});
 const baseTexts={};
 for(const t of targets){
   const ov=join(filesDir,normalize(t));
   const repo=join(ROOT,normalize(t));
   const src=existsSync(ov)?ov:repo;
   if(!existsSync(src))throw new Error('missing file: '+t);
   let text=readFileSync(src,'utf8');
   baseTexts[t]={text,src,excerpted:false};
   if(text.length>46000&&issue.change?.function){
     const ex=excerpt(text,issue.change.function);
     if(ex.text!==text){baseTexts[t].excerpted=true;baseTexts[t].shown=ex.text;}
   }
 }
 // thinking
 setStage(meta,'thinking',0.15);
 const sys=SYSTEM_PROMPT;
 const user=buildUserPrompt(meta,asset,issue,baseTexts);
 let messages=[{role:'system',content:sys},{role:'user',content:user}];
 let lastContent='';
 let healed=0;
 let ok=false;
 while(true){
   const r=await callQwen(messages);
   lastContent=r.content;
   // patching
   setStage(meta,'patching',0.4+0.15*healed);
   const patches=parsePatches(r.content);
   const applied=[]; const changed=new Set();
   for(const p of patches){
     const rel=normalize(p.path.replace(/^\.?\//,''));
     if(!whitelist.has(rel)){applied.push({path:p.path,ok:false,err:'path not in whitelist'});continue;}
     const cur=existsSync(join(filesDir,rel))?readFileSync(join(filesDir,rel),'utf8'):readFileSync(join(ROOT,rel),'utf8');
     const cnt=countOcc(cur,p.search);
     if(cnt!==1){applied.push({path:p.path,ok:false,err:`SEARCH matched ${cnt} times (need exactly 1)`});continue;}
     const next=cur.split(p.search).join(p.replace);
     mkdirSync(join(filesDir,rel,'..'),{recursive:true}); // hmm, need dirname
     writeFileSync(join(filesDir,rel),next,'utf8');
     applied.push({path:p.path,ok:true});
     changed.add(rel);
   }
   // checking
   setStage(meta,'checking',0.6+0.1*healed);
   let checkOk=true,checkOut='';
   for(const rel of changed){
     if(/\.(js|mjs)$/.test(rel)){
       const c=await nodeCheck(join(filesDir,rel));
       if(!c.ok){checkOk=false;checkOut+=rel+': '+c.output+'\n';}
     }
   }
   meta.attempts=meta.attempts||[];
   meta.attempts.push({n:meta.attempts.length+1,latency_ms:r.latency_ms,finish_reason:r.finish_reason,usage:r.usage,applied,check:{ok:checkOk,output:checkOut.slice(0,2000)}});
   saveMeta(meta);
   if(changed.size&&checkOk){ok=true;break;}
   if(healed>=2)break;
   healed++;
   setStage(meta,'selfhealing',0.7);
   const errs=[];
   if(!changed.size)errs.push('No patch block was applied successfully.');
   for(const a of applied)if(!a.ok)errs.push(`Patch ${a.path} failed: ${a.err}`);
   if(!checkOk)errs.push('Syntax check failed:\n'+checkOut);
   messages.push({role:'assistant',content:lastContent});
   messages.push({role:'user',content:'The previous patch was not applied. Errors are as follows, please re-output a complete corrected patch block (following the original protocol):\n'+errs.join('\n')});
 }
 if(!ok){
   meta.status='failed';
   meta.error='patch application failed after '+(meta.attempts?.length||0)+' attempt(s)';
   meta.finishedAt=new Date().toISOString();
   saveMeta(meta);
   audit('evolve-failed',{genId});
   return;
 }
 // diffing
 setStage(meta,'diffing',0.85);
 const diffParts=[]; const fileStats=[];
 for(const rel of changed){
   const ov=join(filesDir,rel);
   const baseSrc=baseTexts[rel]?baseTexts[rel].src:(existsSync(join(GEN_ROOT,meta.parent,'files',rel))?join(GEN_ROOT,meta.parent,'files',rel):join(ROOT,rel));
   let d='';
   try{d=await diffU(baseSrc,ov);}catch(e){d='';}
   if(d){
     diffParts.push('--- a/'+rel+'\n+++ b/'+rel+'\n'+d);
     const added=(d.match(/^\+(?!\+)/gm)||[]).length;
     const removed=(d.match(/^-(?!\-)/gm)||[]).length;
     fileStats.push({path:rel,added,removed});
   } else fileStats.push({path:rel,added:0,removed:0});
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

Wait — baseTexts[rel].src: for files that were inherited from parent and then patched, the base is the parent overlay file. baseTexts only contains targets. For other changed rels (patches to other whitelisted files), base = parent overlay if it exists, else repo. Handled above.

extractSummary: take text before the first patch marker: content.split(MKO('PATCH'))[0].trim().

countOcc:
function countOcc(hay,needle){let c=0,i=0;while((i=hay.indexOf(needle,i))!==-1){c++;i+=needle.length||1;}return c;}

parsePatches:
function parsePatches(text){
 const out=[]; const re=PATCH_RE; let m;
 while((m=re.exec(text))){ out.push({path:m[1].trim().replace(/^["'`]|["'`]$/g,''),search:m[2],replace:m[3]}); }
 return out;
}

Note: SEARCH content may have trailing/leading whitespace issues; keep as-is.

diffU:
function diffU(a,b){return new Promise((resolve)=>{execFile('diff',['-u',a,b],{maxBuffer:64*1024*1024},(err,stdout)=>{if(err&&err.code!==1){resolve('');return;}resolve(stdout||'');});});}

nodeCheck:
function nodeCheck(file){return new Promise((resolve)=>{execFile(process.execPath,['--check',file],(err,stdout,stderr)=>{resolve({ok:!err,output:String(stderr||stdout||'').slice(0,2000)});});});}

callQwen as above; if !r.ok throw with text.

buildUserPrompt:
function buildUserPrompt(meta,asset,issue,baseTexts){
 const parts=[];
 parts.push('【Diagnostic card】\n'+JSON.stringify(issue,null,2));
 const acc=(asset.roadmap||[]).filter(r=>r.issue===issue.id).map(r=>r.acceptance).join('\n');
 if(acc)parts.push('【Acceptance criteria】\n'+acc);
 if(meta.notes)parts.push('【User notes】\n'+meta.notes);
 if(ieCache&&ieCache.snapshot)parts.push('【IE snapshot evidence (truncated)】\n'+JSON.stringify(ieCache.snapshot).slice(0,3000));
 if(meta.evidence)parts.push('【Additional evidence】\n'+JSON.stringify(meta.evidence).slice(0,2000));
 for(const [rel,info] of Object.entries(baseTexts)){
   parts.push(`【File ${rel}${info.excerpted?' (excerpt, function '+issue.change.function+' vicinity, lines '+info.from+'-'+info.to+')':''}】\n`+(info.shown||info.text));
 }
 return parts.join('\n\n');
}

excerpt returns {text,from,to}.

SYSTEM_PROMPT:
const SYSTEM_PROMPT=[
 'You are the resident technical artist/animation/behavior engineer for the local Qwen4, "Bamboo Tiger Stream Painting".',
 'Output protocol (strictly follow, paths relative to repo root):',
 'To modify an existing file, output:',
 MKO('PATCH')+' path>>>',
 MK('SEARCH'),
 'original text (must match file content verbatim and uniquely)',
 MK('REPLACE'),
 'new content',
 MK('END'),
 'A single PATCH block may contain multiple SEARCH/REPLACE groups.',
 'Requirements: first write a brief PLAN (within 8 lines), then output the patch blocks, and finally write DONE.',
 'Must keep module export signatures unchanged; changes must make the diagnostic card\'s visible_effect visibly apparent on screen; must keep one rollback/switch point and explain it in the PLAN.',
 'Do not fabricate interfaces, files, or functions that don\'t exist in the repo. Do not output any content other than the protocol.',
].join('\n');

Note: MK('SEARCH') on its own line = '<<<SEARCH>>>' — fine, constructed.

Now handleEvolution routes. Also GET /job returns meta (full is fine). GET /generation returns meta with fileStats.

Promote:
const meta=loadMeta(genId);
if(meta.status!=='done')→400.
const ts=Date.now().toString(36)+'-'+randomUUID().slice(0,8);
const backupDir=join(EVO_DIR,'backups',ts);
const promoted=[];
for(const rel of meta.files||[]){
 const repo=join(ROOT,rel); const ov=join(GEN_ROOT,genId,'files',rel);
 if(!existsSync(ov))continue;
 mkdirSync(join(backupDir,normalize(rel,'..')),{recursive:true});
 if(existsSync(repo))cpSync(repo,join(backupDir,rel));
 cpSync(ov,repo);
 promoted.push(rel);
}
meta.promoted={at:new Date().toISOString(),backupDir};
saveMeta; audit('promote',{genId,promoted});
sendJson 200 {ok:true,promoted,backupDir};

Rollback:
const meta=loadMeta(genId);
const restored=[];
if(meta.promoted&&meta.promoted.backupDir&&existsSync(meta.promoted.backupDir)){
 for(const rel of meta.files||[]){
  const bak=join(meta.promoted.backupDir,rel);
  if(existsSync(bak)){cpSync(bak,join(ROOT,rel));restored.push(rel);}
 }
}
meta.rolledBack={at:new Date().toISOString()};
saveMeta; audit('rollback',{genId,restored});
{ok:true,restored}

Score:
body {genId,by,scores,total,verdict,comment}; load scores.json array, push {genId,by,scores,total,verdict,comment,at}; save; meta.score=entry; saveMeta; audit('score',{genId,total,verdict}); {ok:true}.

Evolve:
body {assetId,issueId,parent,notes,evidence};
plan; asset exists? else 404.
issueId = body.issueId || pickIssue; if(!issueId)404; issue exists? else 404.
parent = body.parent||'base'; if parent!=='base' verify exists.
genId=`${assetId}-g${issue.gen??'?'}-${Date.now().toString(36)}` — spec: genId = `${assetId}-g${gen}-${Date.now().toString(36)}`. gen from roadmap item or issue? Use roadmap gen if found, else issue.gen? Roadmap has gen. Look up roadmap entry for issueId; gen = r?.gen ?? 1.
mkdir; meta={genId,assetId,issueId,gen,parent,status:'queued',progress:0,stage_log:[],attempts:[],files:[],diff:'',summary:'',issue,evidence:body.evidence||null,notes:body.notes||'',previewUrl:`/frontend/evo/${genId}/tiger.html`,baseUrl:`/frontend/evo/${parent}/tiger.html`,createdAt:iso};
saveMeta; audit('evolve-queued',{genId}); enqueue(genId);
sendJson 202 {genId,status:'queued',pollUrl:`/api/evolution/job?id=${genId}`};

State:
const gens=listGens();
const summaries=gens.map(({diff,attempts,...rest})=>rest);
live: gens.filter(g=>g.promoted).map(g=>({genId:g.genId,assetId:g.assetId,at:g.promoted.at}));
plan subset: {vision,dimensions,mechanism,evolution_page,ie_bridge,scoring}.
assets: Object.values(plan.assets).map(a=>({id:a.id,name:a.name,summary:a.summary,files:a.files,roadmap:a.roadmap,issues:a.issues}));
scores: loadScores();
ie: ieCache;
queue:{running:runningGen,waiting:[...queue]};

Route matching: strip prefix '/api/evolution'.

Also POST /ie/snapshot: body {snapshot}; ieCache={snapshot,at:iso}; write to file; {ok:true}.

Now write the final file. Also mkdirSync(EVO_DIR,{recursive:true}) at startup.

One concern: `messages.push({role:'assistant',content:lastContent})` — fine.

Also in runPipeline, setStage saves meta each time.

setStage:
function setStage(meta,msg,progress){meta.stage_log=meta.stage_log||[];meta.stage_log.push({t:new Date().toISOString(),msg});if(typeof progress==='number')meta.progress=progress;saveMeta(meta);}

saveMeta:
function saveMeta(m){const dir=join(GEN_ROOT,m.genId);mkdirSync(dir,{recursive:true});writeFileSync(join(dir,'meta.json'),JSON.stringify(m,null,2));}

loadMeta:
function loadMeta(genId){if(!GEN_RE.test(String(genId)))throw new Error('bad genId');const p=join(GEN_ROOT,genId,'meta.json');if(!existsSync(p))return null;return JSON.parse(readFileSync(p,'utf8'));}

In handleEvolution, if job/generation not found → 404 {error:'generation not found'}.

readBody:
function readBody(req){return new Promise((resolve,reject)=>{const c=[];req.on('data',x=>c.push(x));req.on('end',()=>resolve(Buffer.concat(c)));req.on('error',reject);});}

OK, writing the output. PLAN within 8 lines, then FILE block, then DONE. No patch needed for static-server.mjs since it already contains the changes — I'll note that. Actually, the instructions say to output a patch for static-server, but the current file already has both changes applied. I'll state that no patch is needed.