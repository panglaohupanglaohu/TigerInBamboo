The failure: ENOENT when writing overlay file — directory `generations/<genId>/files/frontend/js/` not created. Need mkdirSync recursive before writing. Also promote backup dir creation. Let me write the full file carefully, avoiding literal markers.

I need to write the whole evolution-api.mjs. Keep it reasonably complete but concise. Let me design.

Key functions:
- MK(s) marker builder.
- ROOT, EVO_DIR, QWEN, MODEL.
- readJson/writeJson helpers.
- plan loading.
- generations dir listing, meta read/write.
- startup: mark stale.
- queue: serial.
- handleEvolution routing.
- resolveEvoPath.

Pipeline: reading → thinking → patching → checking → selfhealing → diffing.

Let me write code.

```js
import {createServer} from 'http'; // no, not needed
import {readFileSync,writeFileSync,existsSync,mkdirSync,readdirSync,rmSync,cpSync,statSync} from 'fs';
import {join,normalize,dirname,basename,relative} from 'path';
import {execFile} from 'child_process';
import {randomUUID} from 'crypto';
```

ROOT: `normalize(join(new URL('.',import.meta.url).pathname,'..'))`.

EVO_DIR = process.env.EVOLUTION_DIR || join(ROOT,'evolution-lab').

Helpers:

```js
const p=(...a)=>join(...a);
function readJson(f,d){try{return JSON.parse(readFileSync(f,'utf8'));}catch{return d;}}
function writeJson(f,o){mkdirSync(dirname(f),{recursive:true});writeFileSync(f,JSON.stringify(o,null,2));}
function appendJsonl(f,o){mkdirSync(dirname(f),{recursive:true});writeFileSync(f,JSON.stringify(o)+'\n',{flag:'a'});}
```

plan: readJson(join(EVO_DIR,'plan.json'),{}).

loadMeta/saveMeta: genDir = join(EVO_DIR,'generations',genId); metaFile.

safeGenId: /^[A-Za-z0-9_-]+$/.

safeRel: normalize, no '..', not absolute.

resolveEvoPath(pathname):
```js
const m=/^\/frontend\/evo\/([A-Za-z0-9_-]+)\/(.*)$/.exec(pathname);
if(!m) return null;
const genId=m[1]; let rel=m[2];
if(!rel) rel='tiger.html';
rel=normalize(rel).replace(/^(\.\.[\/\\])+|^[\/\\]/,'');
if(rel.startsWith('..')) return null;
const file=join(EVO_DIR,'generations',genId,'files',rel);
if(genId==='base'||!existsSync(file)) return {genId,rel,file:join(ROOT,rel)};
return {genId,rel,file};
```
Also ensure the resolved file stays within ROOT/EVO_DIR. Add check.

Note: test "目录穿越被拒" passed already, keep.

handleEvolution(req,res,pathname,url):
routes:
- GET /api/evolution/state
- POST /api/evolution/evolve
- GET /api/evolution/job
- GET /api/evolution/generation
- POST /api/evolution/promote
- POST /api/evolution/rollback
- POST /api/evolution/score
- POST /api/evolution/ie/snapshot
- GET /api/evolution/ie/snapshot
else false.

sendJson(res,code,obj).

readBodyJSON.

State:
```js
{plan:{vision,dimensions,mechanism,evolution_page,ie_bridge,scoring}, assets:[...], generations:[summaries], scores, ie, queue:{running,waiting}, live}
```
live: from generations with promoted → {genId,assetId,at:promoted.at}.

evolve: body {assetId, issueId?, parent?, notes?, evidence?}. Find asset in plan.assets. issue: issueId or first roadmap issue without done generation. roadmap entries have {gen,issue,...} — issue is issue id? roadmap:[{gen,issue,why_first,acceptance}]. So roadmap issue is issue id string. Find first roadmap item whose issue has no done generation (generations with assetId & issueId & status done). Then issue card from asset.issues find id===issueId.

parent default 'base'.

Create genId, meta, write, enqueue, respond 202.

Queue: array of genIds, running var. processQueue async.

Pipeline function runJob(meta):

reading:
- asset files whitelist = asset.files (array of rel paths). Also change.file and evidence.file allowed.
- allowed = new Set([...asset.files, change.file, evidence.file].filter(Boolean)) normalized.
- read parent overlay file if exists else ROOT file.
- if >46000 chars and change.function: find line index containing function name; slice lines [i-60, i+260].
- store meta.reading = {file, text, excerpt:bool}.

thinking: build messages, call Qwen.

callQwen(messages, promptChars):
```js
const maxTokens=Math.max(4000,Math.min(16000,31000-Math.ceil(promptChars/2.4)));
const ac=new AbortController(); const t=setTimeout(()=>ac.abort(),30*60*1000);
const r=await fetch(QWEN+'/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:MODEL,messages,temperature:0.2,max_tokens:maxTokens}),signal:ac.signal});
clearTimeout(t);
const data=await r.json();
if(!r.ok) throw new Error(...);
return data;
```
extract content: data.choices[0].message.content.

patching: parse blocks with regex built from MK.

```js
const MK=(s)=>'<'+'<<'+s+'>>'+'>';
const RE_BLOCK=new RegExp(MK('PATCH')+'\\s+([^\\n]+)\\n'+MK('SEARCH')+'\\n([\\s\\S]*?)\\n'+MK('REPLACE')+'\\n([\\s\\S]*?)\\n'+MK('END'),'g');
```
Careful: content may have trailing spaces. Use `\\n` separators. Also allow optional whitespace. Let's build:

```js
const esc=(s)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const RE_BLOCK=new RegExp(esc(MK('PATCH'))+'\\s+([^\\r\\n]+)\\r?\\n'+esc(MK('SEARCH'))+'\\r?\\n([\\s\\S]*?)\\r?\\n'+esc(MK('REPLACE'))+'\\r?\\n([\\s\\S]*?)\\r?\\n'+esc(MK('END')),'g');
```
Non-greedy SEARCH to first REPLACE — fine.

Also capture summary: text before first PATCH block, or PLAN section. meta.summary = text before first block (trimmed) — take the part before MK('PATCH').

Apply: for each block, path = trim; must be in allowed set (normalize, strip leading './'). Find search in current text; count occurrences; if !==1 record failure {path, ok:false, err}. Else replace.

Write to overlay: first copy all parent overlay files into gen files dir (mkdirSync recursive). Then write each changed file.

checking: for each changed .js/.mjs run node --check via execFile(process.execPath,['--check',file]).

selfhealing: loop up to 2 extra rounds: if failures, append assistant message + user error message, re-call, re-parse, re-apply to overlay (reset overlay file to base text first? Simpler: apply to a working copy `texts` map, and write at end). Let's keep working texts in memory: `work = {rel: text}`. Apply patches to work. At the end write work to overlay.

Actually simpler: maintain `work` map initialized from read files. Each round parse patches, apply to work (fresh from base each round? For self-heal, apply to current work is fine but SEARCH may fail if already applied). Use base text each round for the file being patched: keep `baseText` map and `work` map; on each round, reset work = {...baseText} then apply. That's cleaner.

diffing: for each changed file, run `diff -u original overlay` via execFile('diff',...) — but diff may not exist? It's fine on mac/linux. Use execFile with callback capturing code; code 1 = differences. label a/<rel> b/<rel>. Compute added/removed lines from diff.

Write meta.diff, files list, status done, progress 1.

promote: meta status done; for each rel in meta.files: backup ROOT file to EVO_DIR/backups/<ts>/<rel> (mkdir recursive), then copy overlay file to ROOT. meta.promoted={at,backupDir}. audit.

rollback: if meta.promoted?.backupDir: for each rel, copy from backupDir/rel to ROOT/rel. meta.rolledBack={at}. audit.

score: append to scores.json, meta.score = body.

ie snapshot: memory + file.

Startup stale marking: on module load, scan generations dir, for each meta with status not done/failed → set failed error 'server restarted'.

Audit: appendJsonl(join(EVO_DIR,'audit.jsonl'), {t, action, genId, ...}).

Now write it. Keep code compact but complete.

Let me write the file.

Also need `stage_log` push helper: `log(meta,msg)` → meta.stage_log.push({t:new Date().toISOString(),msg}); saveMeta.

saveMeta writes meta file.

Let me now produce code.

For reading stage, need change.file etc. issue = meta.issue.

Whitelist check: allowed set from asset.files + issue.change.file + issue.evidence.file. If change.file not in allowed → failed. Actually spec: "只允许该资产 files 白名单内 + 诊断卡里声明的文件，否则 failed". So allowed = union. If a patch path not in allowed → record failure (patching) — and if change.file not in allowed → failed at reading.

Write now.

For node --check output capture: execFile(process.execPath,['--check',f],(err,so,se)=>...).

Let me write the whole thing.

Also handleEvolution must return true for matched paths.

Body parse: for POST.

Let me write.

```js
export async function handleEvolution(req,res,pathname,url){
  if(!pathname.startsWith('/api/evolution/')) return false;
  const seg=pathname.replace(/^\/api\/evolution\/?/,'').replace(/\/$/,'');
  try{
    if(seg==='state'&&req.method==='GET'){ sendJson(res,200,await buildState()); return true; }
    if(seg==='evolve'&&req.method==='POST'){ ... }
    ...
    sendJson(res,404,{error:'unknown evolution route '+pathname}); return true;
  }catch(e){ sendJson(res,500,{error:String(e&&e.message||e)}); return true; }
}
```

OK writing final.

For generations summary: strip diff and attempts.

live: generations.filter(g=>g.promoted).map(g=>({genId:g.genId,assetId:g.assetId,at:g.promoted.at})).

queue: {running: runningGenId, waiting: queue.filter(x=>x!==runningGenId)}.

Now the evolve issue selection: roadmap items {gen,issue,...}. done generations: gens.filter(g=>g.assetId===assetId&&g.status==='done').map(g=>g.issueId). Pick first roadmap item whose issue not in that set and exists in issues.

Write code now. Also `meta.issue` = issue card, `meta.evidence` = body.evidence || issue.evidence.

Prompt building: system text with protocol using MK.

Let me write final answer. Keep PLAN ≤8 lines.

One concern: test "语法闸门触发自修复后成功" — the fake Qwen presumably returns a patch with syntax error first then fixed. Our selfhealing must re-feed. Fine.

Also test "候选代覆盖层返回改后文件" — resolveEvoPath must serve overlay. Good.

Write.

For diff: use execFile('diff',['-u',orig,overlay]) — if diff missing, fallback to manual line diff. I'll add try/catch fallback computing simple diff. Keep simple: if err and code!==1 → throw. Actually implement fallback: if execFile errors with ENOENT, do naive diff. I'll just use diff and catch.

Let me write a simple unified diff fallback? Too long. Use `diff` command; on ENOENT produce diff with header only and count all lines as added/removed. Acceptable.

Now code.