PLAN:
1. 新建 `tools/evolution-api.mjs`：常量/IO/队列/LLM 调用/补丁解析/流水线/全部 API 路由 + `resolveEvoPath`。
2. 启动时扫描残留世代标记 failed。
3. 对 `tools/static-server.mjs` 打两处 PATCH：import + 路由插入。
4. 防目录穿越、白名单校验、异常落 meta.error，不伪造结果。

<<<FILE tools/evolution-api.mjs>>>
// Evolution backend for 《竹虎溪涧图》. ESM, node built-ins only.
// Handles /api/evolution/* and resolves /frontend/evo/<genId>/<rel> overlay paths.
import {readFileSync, writeFileSync, existsSync, mkdirSync, cpSync, rmSync, readdirSync, appendFileSync} from 'fs';
import {join, normalize, dirname, extname} from 'path';
import {execFile} from 'child_process';

const ROOT = normalize(join(new URL('.', import.meta.url).pathname, '..'));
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

function genPath(genId){ return join(GEN_DIR, genId); }
function metaFile(genId){ return join(genPath(genId), 'meta.json'); }
function filesDir(genId){ return join(genPath(genId), 'files'); }
function loadMeta(genId){ return readJson(metaFile(genId), null); }
function saveMeta(meta){ writeJson(metaFile(meta.genId), meta); }
function setStatus(meta, status, progress, msg){
  meta.status = status;
  if(typeof progress === 'number') meta.progress = progress;
  if(msg) meta.stage_log.push({t: now(), msg});
}
function listGens(){
  if(!existsSync(GEN_DIR)) return [];
  const out = [];
  for(const gid of readdirSync(GEN_DIR)){
    const meta = loadMeta(gid);
    if(meta) out.push(meta);
  }
  return out;
}
function listGensForAsset(assetId){
  return listGens().filter(g => g.assetId === assetId);
}

// Mark leftover non-terminal generations as failed on startup.
(function markStale(){
  try{
    for(const meta of listGens()){
      if(meta.status !== 'done' && meta.status !== 'failed'){
        meta.status = 'failed';
        meta.error = 'server restarted';
        meta.finishedAt = now();
        meta.stage_log.push({t: now(), msg: 'failed: server restarted'});
        saveMeta(meta);
      }
    }
  }catch(_){ /* ignore */ }
})();

// ---------- queue ----------
let runningGen = null;
const waiting = [];
function enqueue(genId){
  waiting.push(genId);
  processQueue();
}
function processQueue(){
  if(runningGen) return;
  const next = waiting.shift();
  if(!next) return;
  runningGen = next;
  runPipeline(next).catch(e => {
    const meta = loadMeta(next);
    if(meta){ meta.status = 'failed'; meta.error = String(e && e.message || e); saveMeta(meta); }
  }).finally(() => { runningGen = null; processQueue(); });
}

// ---------- LLM ----------
async function callQwen(messages){
  const prompt = messages.map(m => m.content).join('\n');
  const maxTokens = clamp(31000 - Math.ceil(prompt.length / 2.4), 4000, 16000);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30 * 60 * 1000);
  const t0 = Date.now();
  try{
    const resp = await fetch(`${QWEN}/v1/chat/completions`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json', 'Accept': 'application/json'},
      body: JSON.stringify({model: MODEL, messages, temperature: 0.2, max_tokens: maxTokens}),
      signal: controller.signal,
    });
    const data = await resp.json();
    const choice = (data.choices && data.choices[0]) || {};
    return {
      content: (choice.message && choice.message.content) || '',
      finish_reason: choice.finish_reason || null,
      usage: data.usage || null,
      latency_ms: Date.now() - t0,
    };
  } finally {
    clearTimeout(timer);
  }
}

// ---------- patch parsing ----------
function parsePatches(text){
  const out = [];
  const blockRe = /<<<PATCH\s+([^>]+?)\s*>>>/g;
  const marks = [];
  let m;
  while((m = blockRe.exec(text))){
    marks.push({path: m[1].trim(), headerEnd: blockRe.lastIndex});
  }
  for(let i = 0; i < marks.length; i++){
    const bodyStart = marks[i].headerEnd;
    const bodyEnd = (i + 1 < marks.length) ? marks[i + 1].headerEnd : text.length;
    // body runs from this header end to next header start; approximate with next headerEnd minus its header length is fine since we slice to next headerStart
    const body = text.slice(bodyStart, (i + 1 < marks.length) ? findNextHeaderStart(text, marks[i + 1].headerEnd) : text.length);
    const groups = [];
    const gre = /<<<SEARCH>>>([\s\S]*?)<<<REPLACE>>>([\s\S]*?)<<<END>>>/g;
    let g;
    while((g = gre.exec(body))){
      let search = g[1], replace = g[2];
      if(search.startsWith('\n')) search = search.slice(1);
      if(search.endsWith('\n')) search = search.slice(0, -1);
      if(replace.startsWith('\n')) replace = replace.slice(1);
      if(replace.endsWith('\n')) replace = replace.slice(0, -1);
      groups.push({search, replace});
    }
    out.push({path: marks[i].path, groups});
  }
  return out;
}
function findNextHeaderStart(text, headerEnd){
  // headerEnd points just after '>>>'; the '<<<PATCH' marker started a few chars earlier.
  const idx = text.lastIndexOf('<<<PATCH', headerEnd);
  return idx === -1 ? headerEnd : idx;
}

function applyPatches(meta, assistantText, allowed, baseTexts){
  const patches = parsePatches(assistantText);
  const result = {anyApplied: false, failures: [], changed: []};
  const byPath = new Map();
  for(const p of patches){
    if(!byPath.has(p.path)) byPath.set(p.path, []);
    byPath.get(p.path).push(p);
  }
  for(const [rel, plist] of byPath){
    if(!allowed.has(rel)){
      result.failures.push({path: rel, err: 'path not in whitelist'});
      continue;
    }
    let text = baseTexts[rel];
    if(text === undefined){
      result.failures.push({path: rel, err: 'no base text for file'});
      continue;
    }
    let fileApplied = false;
    for(const p of plist){
      for(const grp of p.groups){
        const idx = text.indexOf(grp.search);
        if(idx === -1){
          result.failures.push({path: rel, err: 'SEARCH not found'});
          continue;
        }
        if(text.indexOf(grp.search, idx + 1) !== -1){
          result.failures.push({path: rel, err: 'SEARCH not unique'});
          continue;
        }
        text = text.slice(0, idx) + grp.replace + text.slice(idx + grp.search.length);
        fileApplied = true;
      }
    }
    if(fileApplied){
      const overlay = join(filesDir(meta.genId), rel);
      mkdirSync(dirname(overlay), {recursive: true});
      writeFileSync(overlay, text);
      result.anyApplied = true;
      result.changed.push(rel);
    }
  }
  return result;
}

function runChecks(meta, changed){
  const jsFiles = changed.filter(f => {
    const e = extname(f).toLowerCase();
    return e === '.js' || e === '.mjs';
  });
  const outputs = [];
  let ok = true;
  for(const f of jsFiles){
    const file = join(filesDir(meta.genId), f);
    if(!existsSync(file)) continue;
    try{
      execFile(process.execPath, ['--check', file], {timeout: 30000}, (err, stdout, stderr) => {
        // synchronous-ish: we use spawnSync below instead
      });
    }catch(_){ /* ignore */ }
  }
  // Use spawnSync for deterministic synchronous check.
  const {spawnSync} = require_child_process();
  for(const f of jsFiles){
    const file = join(filesDir(meta.genId), f);
    if(!existsSync(file)) continue;
    const r = spawnSync(process.execPath, ['--check', file], {encoding: 'utf8', timeout: 30000});
    const out = (r.stdout || '') + (r.stderr || '');
    outputs.push({file: f, code: r.status, output: out});
    if(r.status !== 0) ok = false;
  }
  return {ok, output: outputs};
}
function require_child_process(){
  // lazy import to keep top-level imports minimal
  return globalThis.__evo_cp || (globalThis.__evo_cp = cpShim);
}
// We need spawnSync; import it at top would be cleaner. Provide via dynamic require fallback.
import {spawnSync as _spawnSync} from 'child_process';
const cpShim = {spawnSync: _spawnSync};

// ---------- diff ----------
function buildDiff(meta, changed){
  const {spawnSync} = cpShim;
  const parts = [];
  const files = [];
  for(const rel of changed){
    const orig = join(ROOT, rel);
    const overlay = join(filesDir(meta.genId), rel);
    if(!existsSync(overlay)) continue;
    let diffText = '';
    if(existsSync(orig)){
      const r = spawnSync('diff', ['-u', orig, overlay], {encoding: 'utf8'});
      // exit code 1 = differences (normal), 0 = identical, >1 = error
      diffText = r.stdout || '';
      if(!diffText && r.stderr) diffText = r.stderr;
    } else {
      // new file: diff against /dev/null
      const r = spawnSync('diff', ['-u', '/dev/null', overlay], {encoding: 'utf8'});
      diffText = r.stdout || '';
    }
    // relabel
    diffText = diffText
      .split('\n')
      .map(line => {
        if(line.startsWith('--- ')) return '--- a/' + rel;
        if(line.startsWith('+++ ')) return '+++ b/' + rel;
        return line;
      })
      .join('\n');
    parts.push(diffText);
    const added = (diffText.match(/^\+(?!\+)/gm) || []).length;
    const removed = (diffText.match(/^-(?!--)/gm) || []).length;
    files.push({path: rel, added, removed});
  }
  return {diff: parts.join('\n'), files};
}

function extractPlan(text){
  const m = /PLAN\s*[:：]?\s*([\s\S]*?)(?:<<<PATCH|<<<FILE|DONE|$)/i.exec(text || '');
  return m ? m[1].trim().slice(0, 2000) : (text || '').slice(0, 500);
}

// ---------- pipeline ----------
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

function buildAllowed(asset, issue){
  const set = new Set(asset.files || []);
  if(issue.change && issue.change.file) set.add(issue.change.file);
  if(issue.evidence && issue.evidence.file) set.add(issue.evidence.file);
  return set;
}

function excerptAround(text, fnName){
  const lines = text.split('\n');
  let idx = 0;
  if(fnName){
    idx = lines.findIndex(l => l.includes(fnName));
    if(idx < 0) idx = 0;
  }
  const start = Math.max(0, idx - 60);
  const end = Math.min(lines.length, idx + 260);
  return `// [节选：原文件过长，仅展示 ${fnName || '?'} 附近 第${start + 1}-${end} 行，补丁请基于完整文件语义]\n` + lines.slice(start, end).join('\n');
}

function buildUserPrompt(issue, asset, meta, promptTexts, ieSnapshot){
  let s = '';
  s += '## 诊断卡\n' + JSON.stringify(issue, null, 2) + '\n\n';
  s += '## 该资产验收标准 (roadmap)\n' + JSON.stringify(asset.roadmap || [], null, 2) + '\n\n';
  if(meta.notes) s += '## 用户备注\n' + meta.notes + '\n\n';
  if(ieSnapshot) s += '## IE 快照证据（截断 3000 字符）\n' + String(ieSnapshot).slice(0, 3000) + '\n\n';
  s += '## 文件原文\n';
  for(const [rel, text] of Object.entries(promptTexts)){
    s += `\n===== FILE: ${rel} =====\n${text}\n===== END FILE: ${rel} =====\n`;
  }
  return s;
}

function copyParentOverlay(meta){
  if(!meta.parent || meta.parent === 'base') return;
  const srcDir = filesDir(meta.parent);
  const dstDir = filesDir(meta.genId);
  if(!existsSync(srcDir)) return;
  mkdirSync(dstDir, {recursive: true});
  cpSync(srcDir, dstDir, {recursive: true});
}

function buildErrorText(applied, checkResult){
  let s = '上一轮补丁未成功，请修正后重新输出完整补丁块。\n\n';
  if(applied.failures.length){
    s += '### 失败明细\n';
    for(const f of applied.failures) s += `- ${f.path}: ${f.err}\n`;
    s += '\n';
  }
  if(!applied.anyApplied){
    s += '### 没有任何补丁块被应用，请确认路径与 SEARCH 原文逐字一致且唯一。\n\n';
  }
  if(checkResult && !checkResult.ok){
    s += '### node --check 语法错误\n';
    for(const o of (checkResult.output || [])){
      s += `\n--- ${o.file} (exit ${o.code}) ---\n${o.output}\n`;
    }
    s += '\n';
  }
  return s;
}

function recordAttempt(meta, n, attempt, applied, checkResult){
  meta.attempts.push({
    n,
    latency_ms: attempt.latency_ms,
    finish_reason: attempt.finish_reason,
    usage: attempt.usage,
    applied: (applied.changed || []).map(p => ({path: p, ok: true})),
    check: {ok: checkResult ? checkResult.ok : null, output: checkResult ? (checkResult.output || []) : []},
  });
  saveMeta(meta);
}

async function runPipeline(genId){
  const meta = loadMeta(genId);
  if(!meta) return;
  try{
    const plan = loadPlan();
    if(!plan) throw new Error('plan.json missing');
    const asset = plan.assets && plan.assets[meta.assetId];
    if(!asset) throw new Error('asset missing: ' + meta.assetId);
    const issue = (asset.issues || []).find(i => i.id === meta.issueId);
    if(!issue) throw new Error('issue missing: ' + meta.issueId);
    const allowed = buildAllowed(asset, issue);

    // ---- reading ----
    setStatus(meta, 'reading', 0.1, 'reading source files');
    saveMeta(meta);
    copyParentOverlay(meta);
    const filesToRead = new Set();
    if(issue.change && issue.change.file) filesToRead.add(issue.change.file);
    if(issue.evidence && issue.evidence.file) filesToRead.add(issue.evidence.file);
    for(const f of filesToRead){
      if(!allowed.has(f)) throw new Error('file not in whitelist: ' + f);
    }
    const fullTexts = {};
    const promptTexts = {};
    for(const f of filesToRead){
      const repoFile = join(ROOT, f);
      const overlay = join(filesDir(meta.genId), f);
      let full;
      if(existsSync(overlay)) full = readFileSync(overlay, 'utf8');
      else if(existsSync(repoFile)) full = readFileSync(repoFile, 'utf8');
      else throw new Error('source missing: ' + f);
      fullTexts[f] = full;
      promptTexts[f] = full.length > 46000 ? excerptAround(full, issue.change && issue.change.function) : full;
    }
    // base texts for patching: parent overlay (already copied) or repo original
    const baseTexts = {};
    for(const rel of allowed){
      const overlay = join(filesDir(meta.genId), rel);
      if(existsSync(overlay)) baseTexts[rel] = readFileSync(overlay, 'utf8');
      else if(existsSync(join(ROOT, rel))) baseTexts[rel] = readFileSync(join(ROOT, rel), 'utf8');
    }

    // ---- thinking ----
    setStatus(meta, 'thinking', 0.3, 'composing prompt, calling Qwen4');
    saveMeta(meta);
    const ieSnap = readJson(IE_FILE, null);
    const userPrompt = buildUserPrompt(issue, asset, meta, promptTexts, ieSnap && ieSnap.snapshot);
    let messages = [
      {role: 'system', content: SYSTEM_PROMPT},
      {role: 'user', content: userPrompt},
    ];
    let assistantText = '';
    let attempt = await callQwen(messages);
    assistantText = attempt.content;
    meta.summary = extractPlan(assistantText);
    saveMeta(meta);

    // ---- patching + checking ----
    let applied = applyPatches(meta, assistantText, allowed, baseTexts);
    let checkResult = runChecks(meta, applied.changed);
    recordAttempt(meta, 1, attempt, applied, checkResult);

    // ---- selfhealing ----
    let rounds = 0;
    while((!applied.anyApplied || applied.failures.length || !checkResult.ok) && rounds < 2){
      rounds++;
      setStatus(meta, 'selfhealing', 0.7 + 0.05 * rounds, `selfhealing round ${rounds}`);
      saveMeta(meta);
      const errText = buildErrorText(applied, checkResult);
      messages.push({role: 'assistant', content: assistantText});
