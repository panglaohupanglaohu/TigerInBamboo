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
    const gre = /<<<SEARCH>>>([\s\S]*?)<<<REPLACE>>>([\s\S]*?)
