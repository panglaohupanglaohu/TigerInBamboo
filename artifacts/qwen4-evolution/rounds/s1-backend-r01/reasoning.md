The user wants me to implement the evolution backend. Let me plan carefully.

I need to create `tools/evolution-api.mjs` with:
- `handleEvolution(req, res, pathname, url)` 
- `resolveEvoPath(pathname)`

And patch `tools/static-server.mjs`.

Let me think about the structure carefully.

Constants:
- ROOT = repo root (parent of tools)
- EVO_DIR = process.env.EVOLUTION_DIR || `<ROOT>/evolution-lab`
- QWEN = process.env.EVOLUTION_QWEN_URL || 'http://127.0.0.1:8081'
- MODEL = process.env.EVOLUTION_QWEN_MODEL || 'qwen4-35b-a3b-ultra'

Data:
- plan.json in EVO_DIR (read-only)
- generations/<genId>/meta.json and files/<rel>
- scores.json array
- audit.jsonl
- ie-snapshot.json cache

Let me design the module.

First, imports: http, fs, path, child_process, crypto.

Let me write helper functions:
- readJson(file, fallback)
- writeJson(file, obj)
- appendJsonl(file, obj)
- now() ISO

State management:
- generations stored on disk as meta.json
- queue: running genId, waiting array
- live: promoted list (from meta.promoted)

Let me think about the flow.

`handleEvolution(req, res, pathname, url)`:
- Parse pathname after `/api/evolution/`
- Routes:
  - GET /state
  - POST /evolve
  - GET /job?id=
  - GET /generation?id=
  - POST /promote
  - POST /rollback
  - POST /score
  - POST /ie/snapshot
  - GET /ie/snapshot

Return true if handled, false otherwise.

Let me write JSON response helper.

Now the pipeline. This is the complex part. Let me design it.

When evolve is called:
1. Load plan.json
2. Find asset by assetId
3. Find issue by issueId (or first roadmap issue without done generation)
4. Create genId
5. Create generation dir, meta.json with status queued
6. Enqueue
7. Return 202

Queue processing: serial. A function `processQueue()` that if not running, takes next from waiting, runs pipeline.

Pipeline stages:
1. reading
2. thinking
3. patching
4. checking
5. selfhealing (loop)
6. diffing

Let me think about the file reading and whitelist.

Asset has `files` (whitelist) and issues have `change.file`. The allowed files = asset.files + files declared in the issue (change.file, evidence.file). Actually the requirement says: "只允许该资产 files 白名单内 + 诊断卡里声明的文件". So allowed = union of asset.files and issue's declared files.

Let me build the allowed set.

For reading: read change.file (and evidence.file if different). If single file > 46000 chars, excerpt around change.function.

Let me think about the excerpt logic. Find the line containing change.function, take 60 lines before to 260 lines after.

For thinking: build prompt.

For patching: parse patches. The protocol is:
```
<<<PATCH path>>>
<<<SEARCH>>>
...
<<<REPLACE>>>
...
<<<END>>>
```
Multiple SEARCH/REPLACE groups per PATCH block.

Let me write a parser.

Actually the format from the system prompt:
```
<<<PATCH 路径>>>
<<<SEARCH>>>
原文
<<<REPLACE>>>
新内容
<<<END>>>
```
One PATCH block can have multiple SEARCH/REPLACE.

So parsing: find `<<<PATCH <path>>>` then within until `<<<END>>>`, parse pairs of SEARCH/REPLACE.

Let me write a regex-based parser.

```
function parsePatches(text){
  const patches=[];
  const re=/<<<PATCH\s+([^\n>]+?)\s*>>>\s*([\s\S]*?)<<<END>>>/g;
  let m;
  while((m=re.exec(text))){
    const path=m[1].trim();
    const body=m[2];
    const groups=[];
    const gre=/<<<SEARCH>>>\s*([\s\S]*?)<<<REPLACE>>>\s*([\s\S]*?)<<<END>>>/g;
    ...
  }
}
```

Wait, but the body already ends at <<<END>>>. The inner groups also use <<<SEARCH>>>/<<<REPLACE>>>/<<<END>>>. This is ambiguous. Let me reconsider.

The format: a PATCH block contains multiple SEARCH/REPLACE pairs, each terminated by <<<END>>>. Actually re-reading: "一个 PATCH 块里可以有多组 SEARCH/REPLACE". And the block format shows one SEARCH/REPLACE/END. So multiple groups means multiple SEARCH...REPLACE...END within one PATCH.

So the parser should: find `<<<PATCH path>>>`, then read until... hmm. Let me parse groups within the patch body. Each group is `<<<SEARCH>>>...<<<REPLACE>>>...<<<END>>>`. The PATCH block ends when there are no more SEARCH markers, or we just parse all groups greedily.

Let me do: after `<<<PATCH path>>>`, capture everything until next `<<<PATCH` or end of text, then parse groups within.

Actually simpler: parse the whole text for PATCH blocks by splitting on `<<<PATCH`. Let me do:

```
const parts = text.split(/<<<PATCH\s+/);
for each part after first:
  extract path from first line (up to >>>)
  body = rest
  parse groups with regex /<<<SEARCH>>>\n?([\s\S]*?)<<<REPLACE>>>\n?([\s\S]*?)<<<END>>>/g
```

This should work since each group is self-contained.

Let me be careful with whitespace. The SEARCH content must match exactly. I'll capture between markers preserving content.

Let me write:
```
const gre=/<<<SEARCH>>>\s*\n?([\s\S]*?)\n?\s*<<<REPLACE>>>\s*\n?([\s\S]*?)\n?\s*<<<END>>>/g;
```

Hmm, trimming could break exact matching. The requirement says SEARCH must appear exactly once in current text. I'll capture the raw content between markers but trim leading/trailing newlines that are part of the formatting. This is tricky. Let me capture content between `<<<SEARCH>>>` and `<<<REPLACE>>>` and strip a single leading newline and trailing whitespace... Actually to be safe, I'll capture raw and then try to match; if not found, the selfhealing will handle it.

Let me just capture the content between markers, trimming only the newline immediately after the marker and before the next marker. I'll do a reasonable job.

Let me define:
```
function parsePatches(text){
  const out=[];
  const blockRe=/<<<PATCH\s+([^>]+?)\s*>>>/g;
  // find all patch starts
  const starts=[];
  let m;
  while((m=blockRe.exec(text))) starts.push({path:m[1].trim(), idx:m.index, end:blockRe.lastIndex});
  for(let i=0;i<starts.length;i++){
    const start=starts[i];
    const bodyEnd = i+1<starts.length ? starts[i+1].idx : text.length;
    const body=text.slice(start.end, bodyEnd);
    const groups=[];
    const gre=/<<<SEARCH>>>\s*([\s\S]*?)<<<REPLACE>>>\s*([\s\S]*?)<<<END>>>/g;
    let g;
    while((g=gre.exec(body))){
      groups.push({search:g[1], replace:g[2]});
    }
    out.push({path:start.path, groups});
  }
  return out;
}
```

The `\s*` after markers will consume whitespace including newlines. This might eat leading whitespace of content. For SEARCH matching this could be an issue but let's accept it; the model is instructed to produce clean blocks. Actually to preserve exactness, maybe I should only strip the newline. But `\s*` is greedy and could remove meaningful leading spaces. Given the selfhealing loop, I'll keep it but note it. Actually, let me be more careful: use `[ \t]*\n?` to only strip the line break. Hmm.

Let me use: after `<<<SEARCH>>>`, capture everything up to `<<<REPLACE>>>`. I'll strip only a leading newline if present. Let me do the capture raw then post-process:

```
let search=g[1];
if(search.startsWith('\n')) search=search.slice(1);
```

And for the regex use `/<<<SEARCH>>>([\s\S]*?)<<<REPLACE>>>([\s\S]*?)<<<END>>>/g`. This captures raw content. Then I trim trailing? The content before <<<REPLACE>>> might have trailing newline. Let me strip trailing newline too. This is a judgment call. I'll strip one trailing newline.

Actually, for robustness in matching, I'll try the raw content first, and if not found, try trimmed variants. But that complicates. Let me keep it simple: capture raw, strip leading/trailing single newlines.

OK let me not overthink. The selfhealing handles failures.

Now applying patches: for each patch, path must be in whitelist. Get current text of the overlay file (or parent overlay or repo original). Apply each group: find search in text exactly once, replace. Record applied results.

The "current text" for a file: start from parent overlay file if exists, else repo original. Then apply all groups sequentially.

Let me structure: 
- overlayDir = generations/<genId>/files
- First copy parent overlay files into overlayDir (all files from parent's files list).
- For each patch path: determine base text = overlay file if exists (after copy) else repo original. Apply groups. Write to overlay file.

Actually the requirement: "应用到 generations/<genId>/files/<rel>（先把父代覆盖层全部文件复制过来）". So copy parent overlay first, then apply patches on top.

Let me implement copyParentOverlay.

For checking: run `node --check` on each changed .js/.mjs file. Use process.execPath. Use execFile or spawn. I'll use child_process.execFile with promise.

Actually `node --check <file>` — use execFile(process.execPath, ['--check', file]).

For selfhealing: if no blocks applied, or SEARCH failed, or syntax check failed, feed errors back to Qwen4 (multi-turn, keep previous assistant output), max 2 more rounds.

Let me design the LLM call function:
```
async function callQwen(messages){
  const prompt = messages.map(m=>m.content).join('\n');
  const maxTokens = clamp(31000 - Math.ceil(prompt.length/2.4), 4000, 16000);
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(), 30*60*1000);
  try{
    const resp = await fetch(`${QWEN}/v1/chat/completions`,{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({model:MODEL, messages, temperature:0.2, max_tokens:maxTokens}),
      signal:controller.signal,
    });
    const data = await resp.json();
    const choice = data.choices?.[0];
    return {
      content: choice?.message?.content || '',
      finish_reason: choice?.finish_reason,
      usage: data.usage,
      latency_ms: ...,
    };
  } finally { clearTimeout(timer); }
}
```

Now the pipeline function. Let me write it as async runPipeline(meta).

Let me think about meta updates and persistence. I'll have a helper `saveMeta(meta)` that writes meta.json. And `logStage(meta, msg)` that pushes to stage_log and sets status.

Let me now think about the whole runPipeline:

```
async function runPipeline(meta){
  try{
    const plan = loadPlan();
    const asset = plan.assets[meta.assetId];
    const issue = findIssue(asset, meta.issueId);
    // reading
    setStatus(meta,'reading',0.1);
    const allowed = buildAllowed(asset, issue);
    const filesToRead = new Set();
    if(issue.change?.file) filesToRead.add(issue.change.file);
    if(issue.evidence?.file) filesToRead.add(issue.evidence.file);
    // validate whitelist
    for(const f of filesToRead){ if(!allowed.has(f)) throw ... }
    const fileTexts = {};
    for(const f of filesToRead){
      fileTexts[f] = readSource(f, issue); // with excerpt logic
    }
    // thinking
    setStatus(meta,'thinking',0.3);
    const systemPrompt = buildSystemPrompt();
    const userPrompt = buildUserPrompt(issue, asset, meta, fileTexts);
    let messages = [{role:'system',content:systemPrompt},{role:'user',content:userPrompt}];
    let assistantText = '';
    let attempt = await callQwen(messages);
    meta.attempts.push({...});
    assistantText = attempt.content;
    // patching
    setStatus(meta,'patching',0.5);
    let applied = applyPatches(meta, assistantText, allowed);
    // checking
    setStatus(meta,'checking',0.7);
    let checkResult = runChecks(meta);
    // selfhealing
    let rounds=0;
    while((!applied.anyApplied || applied.failures.length || !checkResult.ok) && rounds<2){
      rounds++;
      setStatus(meta,'selfhealing',0.7+0.05*rounds);
      const errText = buildErrorText(applied, checkResult);
      messages.push({role:'assistant',content:assistantText});
      messages.push({role:'user',content:errText});
      attempt = await callQwen(messages);
      meta.attempts.push({...});
      assistantText = attempt.content;
      applied = applyPatches(meta, assistantText, allowed);
      checkResult = runChecks(meta);
    }
    if(!applied.anyApplied || applied.failures.length || !checkResult.ok){
      throw new Error('selfhealing exhausted');
    }
    // diffing
    setStatus(meta,'diffing',0.9);
    const {diff, files} = buildDiff(meta);
    meta.diff = diff;
    meta.files = files.map(f=>f.path);
    meta.summary = extractPlan(assistantText);
    setStatus(meta,'done',1);
  }catch(e){
    meta.status='failed';
    meta.error=String(e.message||e);
    logStage(meta,'failed: '+meta.error);
  } finally {
    meta.finishedAt = now();
    saveMeta(meta);
    processQueue();
  }
}
```

Wait, processQueue should be called after done/failed. Let me handle queue in finally.

Let me reconsider the queue. I'll have:
```
let running=null;
const waiting=[];
function enqueue(genId){ waiting.push(genId); processQueue(); }
function processQueue(){
  if(running) return;
  const next=waiting.shift();
  if(!next) return;
  running=next;
  const meta=loadMeta(next);
  runPipeline(meta).finally(()=>{ running=null; processQueue(); });
}
```

But runPipeline already calls processQueue in finally. Let me just call processQueue once. Actually runPipeline's finally sets running=null and calls processQueue. But processQueue checks `if(running) return`. Since we set running=null before calling, it proceeds. Good. But there's a subtlety: runPipeline is async; the finally runs after completion. Let me make runPipeline not call processQueue, and instead the caller does:

```
function processQueue(){
  if(running) return;
  const next=waiting.shift();
  if(!next) return;
  running=next;
  runPipeline(next).catch(e=>{ /* mark failed */ }).finally(()=>{ running=null; processQueue(); });
}
```

And runPipeline takes genId, loads meta, runs, saves. This is cleaner.

Let me restructure: runPipeline(genId) loads meta from disk, runs, saves meta. Errors caught inside set failed status.

Now let me think about `live` list: promoted generations. I can derive from scanning generations for meta.promoted. Or maintain. The requirement: `live:[{genId,assetId,at}]（已晋升列表）`. I'll scan all generations and filter those with promoted set.

Now `resolveEvoPath`:
```
export function resolveEvoPath(pathname){
  const m=/^\/frontend\/evo\/([A-Za-z0-9_-]+)\/(.*)$/.exec(pathname);
  if(!m) return null;
  const genId=m[1];
  let rel=m[2];
  if(rel==='') rel='tiger.html';
  // rel = frontend/<remaining>
  const fullRel='frontend/'+rel;
  // prevent directory traversal
  const normRel=normalize(fullRel);
  if(normRel.startsWith('..')||normRel.includes('\0')) return null;
  const overlayFile=join(EVO_DIR,'generations',genId,'files',normRel);
  // check genId valid too
  if(genId!=='base'){
    if(existsSync(overlayFile)) return {genId, rel:normRel, file:overlayFile};
  }
  const repoFile=join(ROOT,normRel);
  // ensure within ROOT
  if(!repoFile.startsWith(ROOT)) return null;
  return {genId, rel:normRel, file:repoFile};
}
```

Wait, the spec says: "rel = frontend/<剩余路径>". And file = overlay file `<EVO_DIR>/generations/<genId>/files/<rel>` if exists, else repo original `<ROOT>/<rel>`. genId base always falls back to original.

So rel includes the `frontend/` prefix. Let me re-read: "返回 {genId, rel, file}，其中 rel = frontend/<剩余路径>". So rel = 'frontend/' + remaining. And file uses rel. So overlay file = EVO_DIR/generations/genId/files/frontend/<remaining>. And repo file = ROOT/frontend/<remaining>.

Hmm wait, but the overlay files are stored at `generations/<genId>/files/<rel>` where rel = frontend/... So the overlay mirrors the repo structure under frontend/. That makes sense since the actual files are under frontend/.

Let me reconsider: the repo has files like `frontend/tiger.html`, `frontend/js/...`. The overlay stores `generations/<genId>/files/frontend/tiger.html` etc. So rel = 'frontend/tiger.html'. Good.

So:
```
const rel = 'frontend/' + remaining;  // remaining may be '' → 'frontend/'? 
```
Spec: "剩余为空则 tiger.html". So if remaining empty, remaining='tiger.html', rel='frontend/tiger.html'.

Let me handle: 
```
let remaining = m[2];
if(remaining==='') remaining='tiger.html';
const rel = 'frontend/' + remaining;
```

But need to guard traversal in remaining. normalize and check.

Also genId validation: genId should match the pattern (already enforced by regex). But also ensure genId isn't something weird. The regex `[A-Za-z0-9_-]+` is safe.

For directory traversal: normalize the rel and ensure it doesn't escape. Since rel starts with 'frontend/', normalize('frontend/../etc/passwd') = 'etc/passwd' which escapes frontend but still within... Actually normalize would resolve it. Let me check: if remaining = '../secret', rel='frontend/../secret', normalize='secret'. That's within ROOT but not under frontend. Hmm, that could be a traversal to other repo files. To be safe, I should ensure the resolved path stays under frontend/ or at least within ROOT. The spec says "必须防目录穿越". Let me ensure the final file path is within ROOT and within the intended dir.

Let me do: compute rel, normalize, then check that join(ROOT, rel) starts with ROOT + sep, and for overlay check join(EVO_DIR, generations, genId, files, rel) starts with that dir. Also reject if rel contains '..' after normalize escapes 'frontend'. Actually simplest: after normalize, require rel starts with 'frontend/' (since all our files are under frontend). But the spec allows rel = frontend/<remaining>, and remaining could theoretically be empty → tiger.html. Let me just require the normalized rel to start with 'frontend/'. Hmm but what if someone legitimately wants a file outside frontend? The spec's resolveEvoPath is specifically for /frontend/evo/... so all files are under frontend. I'll enforce normalized rel starts with 'frontend/'.

Actually, let me be careful. Let me just do robust checks:
```
const relNorm = normalize(rel);
if(relNorm.includes('..')) return null; // after normalize, '..' shouldn't remain unless escaping
```
normalize removes internal '..' but a leading '../' stays. Since rel starts with 'frontend/', a '../' inside would be resolved. E.g. 'frontend/a/../../b' → normalize → 'b'. That doesn't contain '..' but escapes frontend. To prevent, check relNorm.startsWith('frontend/'). Let me add that.

Hmm, but 'frontend/' + remaining where remaining is user input. If remaining = 'x/../../y', rel='frontend/x/../../y', normalize='y'. Doesn't start with 'frontend/'. So reject. Good. If remaining='tiger.html', rel='frontend/tiger.html', starts with frontend/. Good.

So check: `if(!relNorm.startsWith('frontend/')) return null;` — but wait what about the case remaining='' → 'frontend/tiger.html' starts with frontend/. Good.

Actually, hold on. Let me reconsider whether rel should keep 'frontend/' prefix for the overlay path. The overlay files are stored at `generations/<genId>/files/<rel>`. And rel='frontend/tiger.html'. So overlay file = EVO_DIR/generations/genId/files/frontend/tiger.html. Yes.

OK. Let me also make sure genId 'base' always returns repo file. And for non-base, check overlay exists.

Now, one concern: the static server does `const evo=resolveEvoPath(pathname); if(evo) p=evo.file; else p=normalize(join(ROOT,pathname));`. Then it does statSync(p) etc. The evo.file is an absolute path. Good. But the existing code checks `if(!p.startsWith(ROOT))`. For evo files under EVO_DIR (which is ROOT/evolution-lab by default), that's within ROOT. But if EVOLUTION_DIR is outside ROOT, the startsWith(ROOT) check would fail. Hmm. The spec says to change `let p=...` to the evo logic. But the existing `if(!p.startsWith(ROOT))` check remains. If EVO_DIR is outside ROOT, overlay files would be rejected. 

The spec says "其余 Range/MIME 逻辑不变" and "只改这两处". The startsWith check is part of the existing logic. But it might break for external EVO_DIR. However, default EVO_DIR is ROOT/evolution-lab which is within ROOT. I'll follow the spec literally and not change the startsWith check. Actually, to be safe and correct, maybe I should allow evo files. But the spec explicitly says only change two places. Let me follow spec. Actually, re-reading: "再 const evo=resolveEvoPath(pathname); if(evo) p=evo.file; else p=normalize(join(ROOT,pathname));（把原来的 let p=... 改成这样），其余 Range/MIME 逻辑不变。只改这两处，不要动其他路由。"

The `if(!p.startsWith(ROOT))` is right after. It's not part of "let p=..." line. So it stays. For default EVO_DIR within ROOT, fine. I'll leave it. Actually, to avoid breaking when EVO_DIR is external, but spec says don't change other logic. I'll leave as-is per spec. The监工 will handle.

Hmm, but actually this could be a real bug. Let me think... The instruction is explicit. I'll follow it. If needed, the监工 can adjust. Actually, I could make the startsWith check also allow EVO_DIR, but that's "changing other logic". Let me just follow the spec exactly.

Wait, actually, let me reconsider. The line `if(!p.startsWith(ROOT)){res.writeHead(403);res.end();return;}` — if I leave it and EVO_DIR is default (inside ROOT), overlay files pass. Good enough.

Now let me also handle the import in static-server. Add:
```
import {handleEvolution, resolveEvoPath} from './evolution-api.mjs';
```

And in createServer callback, after /api/llm/status block, before `let p=...`:
```
if(pathname.startsWith('/api/evolution/')){
  if(await handleEvolution(req,res,pathname,url)) return;
}
const evo=resolveEvoPath(pathname);
let p;
if(evo) p=evo.file; else p=normalize(join(ROOT,pathname));
```

Wait the original is `let p=normalize(join(ROOT,pathname));`. I need to replace that line. Let me write the patch.

Original:
```
  let p=normalize(join(ROOT,pathname));
  if(!p.startsWith(ROOT)){res.writeHead(403);res.end();return;}
```

Replace with:
```
  if(pathname.startsWith('/api/evolution/')){
    if(await handleEvolution(req,res,pathname,url)) return;
  }
  const evo=resolveEvoPath(pathname);
  let p;
  if(evo) p=evo.file; else p=normalize(join(ROOT,pathname));
  if(!p.startsWith(ROOT)){res.writeHead(403);res.end();return;}
```

Hmm but the spec says insert the evolution handling "在 /api/llm/status 判断之后、静态文件逻辑之前". The /api/llm/status block ends with `return;` and `}`. Then `let p=...`. So I insert between them. Good.

But wait, there's a subtlety: the `if(!p.startsWith(ROOT))` check. For evo files, p=evo.file which is absolute. If within ROOT, fine. Let me keep.

Actually, I realize I should double check: does the startsWith check cause issues for the default case? ROOT is normalized without trailing slash. join(ROOT, 'frontend/tiger.html') = ROOT/frontend/tiger.html, startsWith(ROOT) true. Good.

Now let me also add the import. The import line should go after existing imports.

Let me now write the full evolution-api.mjs. This is going to be long. Let me be thorough.

Let me structure the file:

```js
// Evolution backend for TigerInBamboo.
import {readFileSync, writeFileSync, existsSync, mkdirSync, cpSync, rmSync, readdirSync, statSync, appendFileSync} from 'fs';
import {join, normalize, dirname, extname, basename} from 'path';
import {execFile} from 'child_process';
import {createHash} from 'crypto';

const ROOT = normalize(join(dirname(new URL(import.meta.url).pathname), '..'));
const EVO_DIR = process.env.EVOLUTION_DIR || join(ROOT, 'evolution-lab');
const QWEN = (process.env.EVOLUTION_QWEN_URL || 'http://127.0.0.1:8081').replace(/\/$/, '');
const MODEL = process.env.EVOLUTION_QWEN_MODEL || 'qwen4-35b-a3b-ultra';
const PLAN_FILE = join(EVO_DIR, 'plan.json');
const SCORES_FILE = join(EVO_DIR, 'scores.json');
const AUDIT_FILE = join(EVO_DIR, 'audit.jsonl');
const IE_FILE = join(EVO_DIR, 'ie-snapshot.json');
const GEN_DIR = join(EVO_DIR, 'generations');
const BACKUP_DIR = join(EVO_DIR, 'backups');

const now = () => new Date().toISOString();
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function readJson(file, fallback){
  try { return JSON.parse(readFileSync(file, 'utf8')); } catch { return fallback; }
}
function writeJson(file, obj){
  mkdirSync(dirname(file), {recursive: true});
  writeFileSync(file, JSON.stringify(obj, null, 2));
}
function appendJsonl(file, obj){
  mkdirSync(dirname(file), {recursive: true});
  appendFileSync(file, JSON.stringify(obj) + '\n');
}
function loadPlan(){ return readJson(PLAN_FILE, null); }
```

Wait, ROOT derivation: `new URL('.', import.meta.url).pathname` gives the tools/ dir with trailing slash. dirname of that... Actually `new URL('.', import.meta.url)` gives `file:///.../tools/`. `.pathname` = `/.../tools/`. dirname('/.../tools/') = '/...'. Hmm, dirname of a path with trailing slash: dirname('/a/b/') = '/a'. Yes. So join('/...', '..')? No wait.

Let me reconsider. The static-server uses:
```
const ROOT=normalize(join(new URL('.',import.meta.url).pathname,'..'));
```
`new URL('.', import.meta.url).pathname` = `/.../tools/`. join('/.../tools/', '..') = `/...`. Wait join with '..' goes up from tools/ to repo root. join('/a/b/tools/', '..') = '/a/b'. Yes that's the repo root. Good.

So for evolution-api.mjs in tools/, same: `normalize(join(new URL('.',import.meta.url).pathname,'..'))`. Let me use that exact pattern to be consistent. Actually I wrote dirname(...). Let me just use the same as static-server:
```
const ROOT = normalize(join(new URL('.', import.meta.url).pathname, '..'));
```
This is cleaner and matches. Good.

Now let me continue.

Generation meta helpers:
```
function genPath(genId){ return join(GEN_DIR, genId); }
function metaFile(genId){ return join(genPath(genId), 'meta.json'); }
function filesDir(genId){ return join(genPath(genId), 'files'); }
function loadMeta(genId){ return readJson(metaFile(genId), null); }
function saveMeta(meta){ writeJson(metaFile(meta.genId), meta); }
```

Queue state:
```
let runningGen = null;
const waiting = [];
```

Live list derived from scanning.

Now the API handler.

```
export async function handleEvolution(req, res, pathname, url){
  if(!pathname.startsWith('/api/evolution/')) return false;
  const sub = pathname.slice('/api/evolution/'.length); // e.g. 'state', 'evolve', 'job', ...
  const method = req.method;
  const send = (code, obj) => {
    res.writeHead(code, {'Content-Type':'application/json','Cache-Control':'no-store'});
    res.end(JSON.stringify(obj));
  };
  try {
    if(sub === 'state' && method === 'GET'){
      return send(200, buildState()), true;
    }
    if(sub === 'evolve' && method === 'POST'){
      const body = await readJsonBody(req);
      return handleEvolve(req, res, body, send), true;
    }
    ...
  } catch(e){
    return send(500, {error: String(e.message||e)}), true;
  }
}
```

Hmm, need to be careful with return values. Let me restructure to always return true (handled) since pathname matches. Actually the function should return true if it handled. Since pathname starts with /api/evolution/, we always handle (even errors). So return true at the end.

Let me write it more linearly.

Let me define readJsonBody:
```
function readJsonBody(req){
  return new Promise((resolve, reject)=>{
    const chunks=[];
    req.on('data', c=>chunks.push(c));
    req.on('end', ()=>{
      try{
        const raw=Buffer.concat(chunks).toString('utf8');
        resolve(raw.length?JSON.parse(raw):{});
      }catch(e){ reject(e); }
    });
    req.on('error', reject);
  });
}
```

Now buildState:
```
function buildState(){
  const plan = loadPlan() || {};
  const generations = [];
  if(existsSync(GEN_DIR)){
    for(const gid of readdirSync(GEN_DIR)){
      const meta = loadMeta(gid);
      if(!meta) continue;
      const {diff, attempts, ...rest} = meta;
      generations.push({...rest, attempts: (attempts||[]).length});
    }
  }
  const scores = readJson(SCORES_FILE, []);
  const ie = readJson(IE_FILE, null);
  const live = [];
  for(const gid of readdirSync(GEN_DIR)){
    const meta = loadMeta(gid);
    if(meta && meta.promoted) live.push({genId:gid, assetId:meta.assetId, at:meta.promoted.at});
  }
  return {
    plan: {vision:plan.vision, dimensions:plan.dimensions, mechanism:plan.mechanism, evolution_page:plan.evolution_page, ie_bridge:plan.ie_bridge, scoring:plan.scoring},
    assets: Object.values(plan.assets||{}).map(a=>({id:a.id, name:a.name, summary:a.summary, files:a.files, roadmap:a.roadmap, issues:a.issues})),
    generations,
    scores,
    ie: ie ? {snapshot: ie.snapshot, at: ie.at} : null,
    queue: {running: runningGen, waiting: [...waiting]},
    live,
  };
}
```

Wait, the spec says generations is "meta 去掉 diff 与 attempts 的摘要". So remove diff and attempts. I'll keep attempts count or remove entirely. Let me just remove diff and attempts (maybe keep attempts count). I'll strip diff and attempts.

Actually "去掉 diff 与 attempts 的摘要" = summary with diff and attempts removed. Let me remove both. I'll keep a small attempts count maybe. Let me just delete diff and attempts.

Now handleEvolve:
```
async function handleEvolve(req, res, body, send){
  const plan = loadPlan();
  if(!plan) return send(500, {error:'plan.json missing'});
  const assetId = body.assetId;
  const asset = plan.assets?.[assetId];
  if(!asset) return send(404, {error:'asset not found: '+assetId});
  let issueId = body.issueId;
  if(!issueId){
    // first roadmap issue without done generation
    issueId = pickNextIssue(asset);
    if(!issueId) return send(400, {error:'no pending issue for asset'});
  }
  const issue = (asset.issues||[]).find(i=>i.id===issueId);
  if(!issue) return send(404, {error:'issue not found: '+issueId});
  const parent = body.parent || 'base';
  // validate parent exists if not base
  if(parent!=='base' && !loadMeta(parent)) return send(404, {error:'parent generation not found'});
  const gen = issue.gen || 1;
  const genId = `${assetId}-g${gen}-${Date.now().toString(36)}`;
  const meta = {
    genId, assetId, issueId, gen, parent,
    status:'queued', progress:0, stage_log:[{t:now(), msg:'queued'}],
    attempts:[], files:[], diff:'', summary:'',
    issue, evidence: body.evidence || issue.evidence || null,
    notes: body.notes || '',
    previewUrl:`/frontend/evo/${genId}/tiger.html`,
    baseUrl:`/frontend/evo/${parent}/tiger.html`,
    createdAt: now(), finishedAt:null,
  };
  mkdirSync(filesDir(genId), {recursive:true});
  saveMeta(meta);
  appendJsonl(AUDIT_FILE, {t:now(), action:'evolve', genId, assetId, issueId});
  enqueue(genId);
  send(202, {genId, status:'queued', pollUrl:`/api/evolution/job?id=${genId}`});
}
```

pickNextIssue: iterate roadmap, find first issue whose gen has no done generation. Hmm, roadmap has {gen, issue, ...}. So roadmap entries reference issue ids. "该资产 roadmap 中第一个尚无 done 世代的 issue". So for each roadmap entry (in order), check if there's a done generation for that issue. If not, pick it.

```
function pickNextIssue(asset){
  const gens = listGensForAsset(asset.id);
  for(const r of (asset.roadmap||[])){
    const iid = r.issue;
    const done = gens.some(g=>g.issueId===iid && g.status==='done');
    if(!done) return iid;
  }
  return null;
}
```

listGensForAsset scans GEN_DIR for metas with assetId.

Now the job/generation endpoints:
```
// GET /job?id=
const id = url.searchParams.get('id');
const meta = loadMeta(id);
if(!meta) return send(404, {error:'generation not found'});
const {diff, ...rest} = meta;
send(200, rest);
```
Actually spec: job returns full meta (without diff ok, but needs status/progress/stage_log/attempts summary/previewUrl/error). I'll return meta minus diff.

```
// GET /generation?id=
const meta = loadMeta(id);
if(!meta) return send(404,...);
// include diff, files, each file {path, added, removed}
send(200, meta);
```
The spec wants "每个文件的 {path, added, removed}". So meta.files should be array of {path, added, removed} or I compute. Let me store meta.files as array of {path, added, removed} after diffing. Actually earlier I said meta.files = rel list. Let me store meta.files as array of {path, added, removed}. And meta.diff is the unified diff. The generation endpoint returns meta which includes files with added/removed. Good.

But the state endpoint wants generations summary without diff/attempts. files can stay.

Let me make meta.files = [{path, added, removed}].

Now promote:
```
async function handlePromote(body, send){
  const genId = body.genId;
  const meta = loadMeta(genId);
  if(!meta) return send(404, {error:'generation not found'});
  if(meta.status!=='done') return send(400, {error:'only done generations can be promoted'});
  const ts = Date.now().toString(36);
  const backupDir = join(BACKUP_DIR, ts);
  const promoted = [];
  for(const rel of meta.files.map(f=>f.path)){
    const src = join(ROOT, rel);
    const dst = join(backupDir, rel);
    if(existsSync(src)){
      mkdirSync(dirname(dst), {recursive:true});
      cpSync(src, dst);
    }
    const overlay = join(filesDir(genId), rel);
    if(existsSync(overlay)){
      mkdirSync(dirname(join(ROOT, rel)), {recursive:true});
      cpSync(overlay, join(ROOT, rel));
      promoted.push(rel);
    }
  }
  meta.promoted = {at: now(), backupDir};
  saveMeta(meta);
  appendJsonl(AUDIT_FILE, {t:now(), action:'promote', genId, promoted});
  send(200, {ok:true, promoted, backupDir});
}
```

Wait, meta.files is array of {path,...}. So rel = f.path. Let me use that.

Rollback:
```
async function handleRollback(body, send){
  const genId = body.genId;
  const meta = loadMeta(genId);
  if(!meta) return send(404,...);
  const restored = [];
  if(meta.promoted && meta.promoted.backupDir){
    for(const rel of meta.files.map(f=>f.path)){
      const backup = join(meta.promoted.backupDir, rel);
      if(existsSync(backup)){
        cpSync(backup, join(ROOT, rel));
        restored.push(rel);
      }
    }
  }
  meta.rolledBack = {at: now()};
  saveMeta(meta);
  appendJsonl(AUDIT_FILE, {t:now(), action:'rollback', genId, restored});
  send(200, {ok:true, restored});
}
```

Score:
```
async function handleScore(body, send){
  const genId = body.genId;
  const meta = loadMeta(genId);
  if(!meta) return send(404,...);
  const scores = readJson(SCORES_FILE, []);
  const entry = {genId, by:body.by, scores:body.scores, total:body.total, verdict:body.verdict, comment:body.comment, at:now()};
  scores.push(entry);
  writeJson(SCORES_FILE, scores);
  meta.score = entry;
  saveMeta(meta);
  appendJsonl(AUDIT_FILE, {t:now(), action:'score', genId});
  send(200, {ok:true});
}
```

IE snapshot:
```
// POST /ie/snapshot
writeJson(IE_FILE, {snapshot: body.snapshot, at: now()});
send(200, {ok:true});
// GET /ie/snapshot
const ie = readJson(IE_FILE, null);
send(200, ie ? {snapshot: ie.snapshot, at: ie.at} : {snapshot:null, at:null});
```

Now the pipeline. Let me write buildAllowed:
```
function buildAllowed(asset, issue){
  const set = new Set(asset.files || []);
  if(issue.change?.file) set.add(issue.change.file);
  if(issue.evidence?.file) set.add(issue.evidence.file);
  return set;
}
```

readSource with excerpt:
```
function readSource(rel, issue){
  const file = join(ROOT, rel);
  if(!existsSync(file)) throw new Error('source file missing: '+rel);
  let text = readFileSync(file, 'utf8');
  if(text.length > 46000){
    text = excerptAround(text, issue.change?.function);
  }
  return text;
}
function excerptAround(text, fnName){
  const lines = text.split('\n');
  let idx = 0;
  if(fnName){
    idx = lines.findIndex(l=>l.includes(fnName));
    if(idx<0) idx=0;
  }
  const start = Math.max(0, idx-60);
  const end = Math.min(lines.length, idx+260);
  return `// [节选：原文件过长，仅展示 ${fnName||'?'} 附近 第${start+1}-${end} 行]\n` + lines.slice(start, end).join('\n');
}
```

Hmm, but if we excerpt, the patches might target lines outside the excerpt. That's a limitation but the spec says to do this. The selfhealing might help. Actually this is risky but follow spec.

Wait, but if we excerpt, applying SEARCH/REPLACE on the excerpt won't map back to the full file. This is a real problem. But the spec explicitly says to excerpt. Hmm. Let me re-read: "单文件 > 46000 字符时，只截取 change.function 所在行前 60 行到后 260 行，并告知 Qwen4 这是节选。"

So we tell Qwen4 it's an excerpt. But then patching applies to... the excerpt? Or the full file? This is ambiguous. If we apply patches to the excerpt, the result is wrong. 

I think the intent is: for very large files, we show Qwen4 an excerpt to save tokens, but the patch should still apply to the full file. But SEARCH/REPLACE on an excerpt won't match the full file reliably.

Given the complexity, and that this is an edge case (>46000 chars), let me apply patches to the full file but the SEARCH must match. Actually, if Qwen4 sees an excerpt and produces SEARCH text from the excerpt, that SEARCH text should still exist in the full file (since the excerpt is a contiguous slice). So applying SEARCH/REPLACE to the full file should work as long as the SEARCH is unique. 

So: read excerpt for the prompt, but apply patches to the full file. Let me do that. The base text for patching = full file (or parent overlay). The excerpt is only for the prompt.

But wait, if parent overlay exists and is already excerpted... no, overlay files are full. Let me keep overlay files as full content. The excerpt is only in the prompt. Good.

So readSource returns {promptText, fullText} or I handle separately. Let me have readSource return full text, and a separate function to make excerpt for prompt.

Actually let me simplify: 
- `fullTexts[rel]` = full file content (for patching base)
- `promptTexts[rel]` = excerpt if large else full (for prompt)

Let me restructure reading stage to produce both.

Now buildSystemPrompt and buildUserPrompt.

System prompt (Chinese, per spec):
```
const SYSTEM_PROMPT = `你是本机 Qwen4，《竹虎溪涧图》的驻场技术美术/动画/行为工程师。思考简短，把 token 留给补丁。

输出协议（严格遵守，路径相对仓库根）：
1) 新建或整体替换小文件：<<<FILE 路径>>>
完整文件内容
<<<END>>>
2) 修改已有文件：<<<PATCH 路径>>>
<<<SEARCH>>>
原文（必须与提供的文件内容逐字一致且唯一）
<<<REPLACE>>>
新内容
<<<END>>>
一个 PATCH 块里可以有多组 SEARCH/REPLACE。
不要用 markdown 代码围栏包裹块内容。先写简短中文 PLAN（≤8 行），然后输出块，最后写 DONE。

硬性要求：
- 必须保持模块导出签名不变。
- 改动要让 visible_effect 在画面里肉眼可见。
- 必须保留一个回滚/开关点，并在 PLAN 里说明。
- 不要编造仓库里不存在的接口、文件或函数。`;
```

User prompt: diagnostic card full + acceptance + notes + IE snapshot (truncated 3000) + file originals.

```
function buildUserPrompt(issue, asset, meta, promptTexts, ieSnapshot){
  let s = '';
  s += '## 诊断卡\n' + JSON.stringify(issue, null, 2) + '\n\n';
  s += '## 该资产验收标准\n' + JSON.stringify(asset.roadmap||[], null, 2) + '\n\n';
  if(meta.notes) s += '## 用户备注\n' + meta.notes + '\n\n';
  if(ieSnapshot) s += '## IE 快照证据（截断）\n' + String(ieSnapshot).slice(0,3000) + '\n\n';
  s += '## 文件原文\n';
  for(const [rel, text] of Object.entries(promptTexts)){
    s += `\n### ${rel}\n\`\`\`\n${text}\n\`\`\`\n`;
  }
  return s;
}
```

Wait, the spec says don't use markdown code fences in output, but that's for the model's output. For the prompt input, using fences is fine to delimit file content. Actually it might confuse. Let me use a clear delimiter instead. I'll use a non-fence delimiter to avoid the model thinking it should output fences. Actually it's fine either way. Let me use a simple delimiter like `----- BEGIN FILE rel -----`. Hmm, but the model might echo it. Let me just use the content with a header. I'll keep it simple with a header line and the raw content.

Actually, to reduce confusion, I'll present file content without code fences, just a header. Let me do:
```
s += `\n===== FILE: ${rel} =====\n${text}\n===== END FILE: ${rel} =====\n`;
```

Now the LLM call. Let me write callQwen(messages) returning {content, finish_reason, usage, latency_ms}.

```
async function callQwen(messages){
  const prompt = messages.map(m=>m.content).join('\n');
  const maxTokens = clamp(31000 - Math.ceil(prompt.length/2.4), 4000, 16000);
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(), 30*60*1000);
  const t0 = Date.now();
  try{
    const resp = await fetch(`${QWEN}/v1/chat/completions`, {
      method:'POST',
      headers:{'Content-Type':'application/json','Accept':'application/json'},
      body: JSON.stringify({model:MODEL, messages, temperature:0.2, max_tokens:maxTokens}),
      signal: controller.signal,
    });
    const data = await resp.json();
    const choice = data.choices?.[0] || {};
    return {
      content: choice.message?.content || '',
      finish_reason: choice.finish_reason || null,
      usage: data.usage || null,
      latency_ms: Date.now()-t0,
    };
  } finally {
    clearTimeout(timer);
  }
}
```

Now parsePatches. Let me write it robustly.

```
function parsePatches(text){
  const out = [];
  const blockRe = /<<<PATCH\s+([^>]+?)\s*>>>/g;
  const starts = [];
  let m;
  while((m = blockRe.exec(text))){
    starts.push({path: m[1].trim(), end: blockRe.lastIndex});
  }
  for(let i=0;i<starts.length;i++){
    const bodyEnd = (i+1<starts.length) ? starts[i+1].end - ... 
```

Hmm, I need the body between this patch's `>>>` and the next patch's `<<<PATCH`. Let me capture the start index of the next `<<<PATCH`. Let me store both the marker start and end.

Let me redo:
```
function parsePatches(text){
  const out = [];
  const blockRe = /<<<PATCH\s+([^>]+?)\s*>>>/g;
  const marks = [];
  let m;
  while((m = blockRe.exec(text))){
    marks.push({path: m[1].trim(), headerStart: m.index, headerEnd: blockRe.lastIndex});
  }
  for(let i=0;i<marks.length;i++){
    const bodyStart = marks[i].headerEnd;
    const bodyEnd = (i+1<marks.length) ? text.lastIndexOf('<<<PATCH', marks[i+1].headerStart) : text.length;
    // actually use marks[i+1].headerStart
    const body = text.slice(bodyStart, (i+1<marks.length)?marks[i+1].headerStart:text.length);
    const groups = [];
    const gre = /<<<SEARCH>>>([\s\S]*?)<<<REPLACE>>>([\s\S]*?)<<<END>>>/g;
    let g;
    while((g = gre.exec(body))){
      let search = g[1], replace = g[2];
      if(search.startsWith('\n')) search = search.slice(1);
      if(search.endsWith('\n')) search = search.slice(0,-1);
      if(replace.startsWith('\n')) replace = replace.slice(1);
      if(replace.endsWith('\n')) replace = replace.slice(0,-1);
      groups.push({search, replace});
    }
    out.push({path: marks[i].path, groups});
  }
  return out;
}
```

This should work. The body for patch i goes from its header end to the next patch's header start.

Now applyPatches:
```
function applyPatches(meta, assistantText, allowed){
  const patches = parsePatches(assistantText);
  const result = {anyApplied:false, failures:[], changed:[]};
  // group patches by path
  const byPath = new Map();
  for(const p of patches){
    if(!byPath.has(p.path)) byPath.set(p.path, []);
    byPath.get(p.path).push(p);
  }
  for(const [rel, plist] of byPath){
    if(!allowed.has(rel)){
      result.failures.push({path:rel, err:'path not in whitelist'});
      continue;
    }
    // base text: overlay file if exists else repo original
    const overlay = join(filesDir(meta.genId), rel);
    let base;
    if(existsSync(overlay)) base = readFileSync(overlay,'utf8');
    else if(existsSync(join(ROOT,rel))) base = readFileSync(join(ROOT,rel),'utf8');
    else { result.failures.push({path:rel, err:'source missing'}); continue; }
    let text = base;
    let fileApplied = false;
    for(const p of plist){
      for(const grp of p.groups){
        const idx = text.indexOf(grp.search);
        if(idx === -1){
          result.failures.push({path:rel, err:'SEARCH not found'});
          continue;
        }
        if(text.indexOf(grp.search, idx+1) !== -1){
          result.failures.push({path:rel, err:'SEARCH not unique'});
          continue;
        }
        text = text.slice(0,idx) + grp.replace + text.slice(idx+grp.search.length);
        fileApplied = true;
      }
    }
    if(fileApplied){
      mkdirSync(dirname(overlay), {recursive:true});
      writeFileSync(overlay, text);
      result.anyApplied = true;
      result.changed.push(rel);
    }
  }
  return result;
}
```

Wait, there's an issue: if a SEARCH fails, we still might apply others. But the spec says "每组 SEARCH 必须在当前文本中恰好出现 1 次，否则记录失败". So record failure but continue with others? Or abort the file? Let me record failure and continue applying the ones that work, but mark the file as having failures. Actually for selfhealing, if any group fails, we should feed back. Let me track failures per file.

Hmm, but if one group fails and another succeeds, the file is partially patched. That might be fine for selfhealing to fix the rest. Let me keep applying and record failures.

Actually, let me reconsider: the requirement says record failure. Then selfhealing feeds errors back. So partial application + failure record is OK. The selfhealing round will re-send and the model should produce a complete fix. But the overlay file already has partial changes... This could get messy. 

Let me think about selfhealing more carefully. In selfhealing, we keep the previous assistant output and feed errors. The model then produces new patches. But the overlay file already has partial changes from the failed attempt. Applying new patches on top of partial changes could conflict.

To keep it clean, maybe in each attempt I should reset the overlay files to the base (parent overlay or repo original) before applying. Let me do that: before applyPatches, restore overlay files for the changed paths to base. Actually, let me reset the entire overlay to parent state at the start of each patching attempt.

Hmm, this is getting complex. Let me simplify: I'll track which files were modified in the current attempt and reset them before re-applying. Or, simpler: keep a snapshot of base texts, and before each applyPatches, reset overlay files to base.

Let me restructure: 
- `baseTexts`: map rel → base text (parent overlay or repo original), computed once in reading/patching setup.
- Before each applyPatches attempt, for each rel in baseTexts, write baseTexts[rel] to overlay (reset).
- Then apply patches.

Actually, let me just reset the specific files. Let me store baseTexts and reset before applying.

Let me refine the pipeline:

```
// after reading, we have fullTexts (base for patching)
const baseTexts = {};
for(const rel of allowed){
  const overlay = join(filesDir(genId), rel);
  if(existsSync(overlay)) baseTexts[rel] = readFileSync(overlay,'utf8');
  else if(existsSync(join(ROOT,rel))) baseTexts[rel] = readFileSync(join(ROOT,rel),'utf8');
}
```

Wait, but overlay files are copied from parent first. Let me do copyParentOverlay first, then baseTexts reads from overlay (which now has parent content) or repo.

Let me define copyParentOverlay(meta):
```
function copyParentOverlay(meta){
  if(meta.parent === 'base') return;
  const parentMeta = loadMeta(meta.parent);
  if(!parentMeta) return;
  const srcDir = filesDir(meta.parent);
  const dstDir = filesDir(meta.genId);
  if(!existsSync(srcDir)) return;
  cpSync(srcDir, dstDir, {recursive:true});
}
```

This copies all parent overlay files into the new gen's files dir. Good.

Then baseTexts: for each rel in the union of allowed and parent files, read from overlay if exists else repo.

Actually, for patching we only care about files the model wants to change. But to reset between attempts, let me track baseTexts for all files that could be patched (allowed set). Let me compute baseTexts for allowed files.

Let me now write the full pipeline with reset logic.

```
async function runPipeline(genId){
  const meta = loadMeta(genId);
  if(!meta) return;
  try{
    const plan = loadPlan();
    const asset = plan.assets?.[meta.assetId];
    if(!asset) throw new Error('asset missing');
    const issue = (asset.issues||[]).find(i=>i.id===meta.issueId);
    if(!issue) throw new Error('issue missing');
    const allowed = buildAllowed(asset, issue);

    // ---- reading ----
    setStatus(meta, 'reading', 0.1, 'reading source files');
    saveMeta(meta);
    copyParentOverlay(meta);
    const filesToRead = new Set();
    if(issue.change?.file) filesToRead.add(issue.change.file);
    if(issue.evidence?.file) filesToRead.add(issue.evidence.file);
    for(const f of filesToRead){
      if(!allowed.has(f)) throw new Error('file not in whitelist: '+f);
    }
    const fullTexts = {};
    const promptTexts = {};
    for(const f of filesToRead){
      const repoFile = join(ROOT, f);
      const overlay = join(filesDir(meta.genId), f);
      let full;
      if(existsSync(overlay)) full = readFileSync(overlay,'utf8');
      else if(existsSync(repoFile)) full = readFileSync(repoFile,'utf8');
      else throw new Error('source missing: '+f);
      fullTexts[f] = full;
      promptTexts[f] = full.length>46000 ? excerptAround(full, issue.change?.function) : full;
    }
    // base texts for patching (all allowed files that exist)
    const baseTexts = {};
    for(const rel of allowed){
      const overlay = join(filesDir(meta.genId), rel);
      if(existsSync(overlay)) baseTexts[rel] = readFileSync(overlay,'utf8');
      else if(existsSync(join(ROOT,rel))) baseTexts[rel] = readFileSync(join(ROOT,rel),'utf8');
    }

    // ---- thinking ----
    setStatus(meta, 'thinking', 0.3, 'composing prompt and calling Qwen4');
    saveMeta(meta);
    const ieSnap = readJson(IE_FILE, null);
    const systemPrompt = SYSTEM_PROMPT;
    const userPrompt = buildUserPrompt(issue, asset, meta, promptTexts, ieSnap?.snapshot);
    let messages = [
      {role:'system', content:systemPrompt},
      {role:'user', content:userPrompt},
    ];
    let assistantText = '';
    let attempt = await callQwen(messages);
    meta.attempts.push({n:1, latency_ms:attempt.latency_ms, finish_reason:attempt.finish_reason, usage:attempt.usage, applied:[], check:{ok:null, output:''}});
    assistantText = attempt.content;
    meta.summary = extractPlan(assistantText);
    saveMeta(meta);

    // ---- patching + checking + selfhealing ----
    let applied = resetAndApply(meta, assistantText, baseTexts, allowed);
    let checkResult = runChecks(meta, applied.changed);
    recordAttempt(meta, 1, attempt, applied, checkResult);

    let rounds = 0;
    while((!applied.anyApplied || applied.failures.length || !checkResult.ok) && rounds < 2){
      rounds++;
      setStatus(meta, 'selfhealing', 0.7 + 0.05*rounds, `selfhealing round ${rounds}`);
      saveMeta(meta);
      const errText = buildErrorText(applied, checkResult);
      messages.push({role:'assistant', content: assistantText});
      messages.push({role:'user', content: errText});
      attempt = await callQwen(messages);
      assistantText = attempt.content;
      applied = resetAndApply(meta, assistantText, baseTexts, allowed);
      checkResult = runChecks(meta, applied.changed);
      recordAttempt(meta, meta.attempts.length+1, attempt, applied, checkResult);
    }

    if(!applied.anyApplied || applied.failures.length || !checkResult.ok){
      throw new Error('selfhealing exhausted: ' + JSON.stringify({failures:applied.failures, check:checkResult}));
    }

    // ---- diffing ----
    setStatus(meta, 'diffing', 0.9, 'building diff');
    saveMeta(meta);
    const {diff, files} = buildDiff(meta, applied.changed);
    meta.diff = diff;
    meta.files = files;
    meta.summary = extractPlan(assistantText);
    setStatus(meta, 'done', 1, 'done');
    saveMeta(meta);
  } catch(e){
    meta.status = 'failed';
    meta.error = String(e.message || e);
    meta.stage_log.push({t:now(), msg:'failed: '+meta.error});
    saveMeta(meta);
  } finally {
    meta.finishedAt = now();
    saveMeta(meta);
  }
}
```

Wait, I set finishedAt in finally but also setStatus done. Let me make sure finishedAt is set. Actually let me set finishedAt when done or failed. Let me just set it in finally always. But for done, finishedAt should be set. OK finally sets it. But I call saveMeta in finally again. Fine.

Hmm, but setStatus already saves. Let me not over-save. Let me just ensure final save.

Let me define setStatus:
```
function setStatus(meta, status, progress, msg){
  meta.status = status;
  meta.progress = progress;
  if(msg) meta.stage_log.push({t:now(), msg});
}
```

resetAndApply:
```
function resetAndApply(meta, assistantText, baseTexts, allowed){
  // reset overlay files to base
  for(const [rel, text] of Object.entries(baseTexts)){
    const overlay = join(filesDir(meta.genId), rel);
    mkdirSync(dirname(overlay), {recursive:true});
    writeFileSync(overlay, text);
  }
  return applyPatches(meta, assistantText, allowed);
}
```

Wait, but this resets ALL allowed files to base, even ones not being patched. That's fine since we rewrite them with base content (no change). But it creates overlay files for all allowed files even if unchanged. That might pollute the overlay. Hmm. Actually, the overlay should only contain changed files (plus inherited). Let me reconsider.

Actually, the spec says overlay "含从父代继承的文件". So overlay contains inherited + changed. If I write base content for all allowed files, they become part of overlay even if unchanged. That's not ideal but not harmful — promote would copy them back (no-op since same content). But it bloats.

Let me only reset/write files that are actually being patched. Let me change resetAndApply to only handle files that appear in patches. But I need base text to reset. Let me compute baseTexts lazily.

Alternative: in applyPatches, for each patch path, read base from overlay-if-exists-else-repo. But between attempts, the overlay might have partial changes. So I need to reset only the files that were touched in the previous attempt.

Let me track changed files from previous attempt and reset those. Let me pass previous changed list.

Actually, simpler: in applyPatches, before applying to a file, always start from the true base (parent overlay or repo original), not the current overlay. Because the overlay might have partial changes from a failed attempt. So:

```
function getBaseText(meta, rel){
  const overlay = join(filesDir(meta.genId), rel);
  // but overlay might be polluted; use parent overlay or repo
  ...
}
```

Hmm, but after copyParentOverlay, the overlay has parent content. If a previous attempt modified it, it's polluted. To get clean base, I should read from parent overlay (meta.parent) or repo, not the current gen's overlay.

Let me define base source as: parent overlay file if parent != base and exists, else repo original. This is independent of the current gen's overlay pollution.

```
function baseSourceFile(meta, rel){
  if(meta.parent && meta.parent!=='base'){
    const pf = join(filesDir(meta

I have thought about this long enough; time to give my answer.
