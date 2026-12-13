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
'修改已有文件：<<<PATCH 路径>>>\n<<<SEARCH>>>\n原文（必须与文件内容逐字一致且唯一）\n<<<REPLACE>>>\n新内容\n
