// Qwen4 Strata Gateway v1
// Unified entry for Muse / Grok Bot / Evolution / any OpenAI-compatible client.
// Listens on 127.0.0.1:8082, forwards to Strata 127.0.0.1:8081.
// Injects layered engineering memory, serializes requests, checks context budget,
// retries transient failures, logs every call to evolution-lab/gateway-audit.jsonl.
// Memory layers live in docs/memory/*.md (global.md always; project/asset by match).
import {createServer,request as httpRequest} from 'http';
import {readFileSync,existsSync,appendFileSync,mkdirSync} from 'fs';
import {join,dirname} from 'path';
import {fileURLToPath} from 'url';

const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..');
const PORT=Number(process.env.QWEN_GATEWAY_PORT||8082);
const UPSTREAM=process.env.QWEN_UPSTREAM||'http://127.0.0.1:8081';
const CONTEXT_BUDGET=262144;
const AUDIT=process.env.QWEN_GATEWAY_AUDIT||join(ROOT,'evolution-lab','gateway-audit.jsonl');
mkdirSync(dirname(AUDIT),{recursive:true});

function readMemory(name){
const p=join(ROOT,'docs','memory',name);
return existsSync(p)?readFileSync(p,'utf8').trim():'';
}
const ASSET_RE=/tiger-(motion|skin|family|model|habit)/i;
// Engineering memory is for project work only. Anything else passes through unchanged,
// so the gateway never alters Qwen4's behaviour for chat, JSON decisions or other projects.
// x-memory: off = never inject; x-memory: on = inject the global rules without a project.
function memoryFor(body,headers){
const mode=String(headers['x-memory']||'').toLowerCase();
if(mode==='off')return [];
const text=JSON.stringify(body.messages||[]);
const inProject=String(headers['x-project']||'').toLowerCase()==='tigerinbamboo'||/TigerInBamboo|竹虎/i.test(text)||ASSET_RE.test(text);
if(!inProject&&mode!=='on')return [];
const layers=[readMemory('global.md')];
if(inProject){
layers.push(readMemory('tigerinbamboo.md'));
layers.push(readMemory('scene-actions.md'));
if(ASSET_RE.test(text)||/老虎|母虎|幼虎/.test(text))layers.push(readMemory('tiger-asset.md'));
}
return layers.filter(Boolean);
}
function audit(rec){
try{appendFileSync(AUDIT,JSON.stringify({t:new Date().toISOString(),...rec})+'\n');}catch{}
}

// Serial queue: one inference at a time, shared GPU.
let queue=Promise.resolve(),queued=0;
function enqueue(fn){
const run=queue.then(fn,fn);
queue=run.catch(()=>{});
return run;
}

function upstreamRequest(path,data,onResponse,onError){
const u=new URL(path,UPSTREAM);
const req=httpRequest({hostname:u.hostname,port:u.port,path:u.pathname+u.search,method:data?'POST':'GET',
headers:{'Content-Type':'application/json',...(data?{'Content-Length':Buffer.byteLength(data)}:{})},
timeout:40*60*1000},onResponse);
req.on('timeout',()=>req.destroy(new Error('upstream timeout')));
req.on('error',onError);
req.end(data||undefined);
return req;
}
// Pipes the upstream answer straight to the caller (JSON or SSE), and cancels the
// inference when the caller goes away so an abandoned request cannot hold the queue.
function relay(path,data,res,signal){
return new Promise((resolve,reject)=>{
const up=upstreamRequest(path,data,r=>{
res.writeHead(r.statusCode,{'Content-Type':r.headers['content-type']||'application/json'});
r.pipe(res);
r.on('end',()=>resolve(r.statusCode));
r.on('error',reject);
},reject);
signal?.addEventListener('abort',()=>up.destroy(new Error('client disconnected')),{once:true});
});
}
const textLen=c=>typeof c==='string'?c.length:Array.isArray(c)?c.reduce((n,p)=>n+String(p?.text||'').length,0):0;

async function handleChat(body,headers,res,signal){
const layers=memoryFor(body,headers);
const caller=headers['x-caller']||'unknown';
const messages=[...(body.messages||[])];
if(layers.length)messages.unshift({role:'system',content:'\n'+layers.join('\n\n')});
const estTokens=Math.ceil(messages.reduce((n,m)=>n+textLen(m.content),0)/2);
if(estTokens>CONTEXT_BUDGET){
audit({caller,model:body.model,layers:layers.length,estTokens,status:400,error:'prompt exceeds context'});
res.writeHead(400,{'Content-Type':'application/json'});
return res.end(JSON.stringify({error:'prompt (~'+estTokens+' tokens) exceeds the '+CONTEXT_BUDGET+' token context; split the task'}));
}
const out={...body,messages};
// Project calls place and animate the scene. High temperature plus strata thinking
// makes Qwen4 ramble and emit floats / in-place walks. Clamp sampling here so the
// launch file can stay on the local qwen4 endpoint.
if(layers.length){
const t=Number(out.temperature);
out.temperature=Number.isFinite(t)?Math.min(Math.max(t,0),0.2):0.15;
const p=Number(out.top_p);
out.top_p=Number.isFinite(p)?Math.min(Math.max(p,0.05),0.7):0.7;
out.chat_template_kwargs={...(out.chat_template_kwargs||{}),enable_thinking:false};
}
// Only clamp a limit the caller asked for; never invent one.
if(body.max_tokens!=null)out.max_tokens=Math.min(Number(body.max_tokens),Math.max(1024,CONTEXT_BUDGET-estTokens));
const data=JSON.stringify(out);
const t0=Date.now();
for(let attempt=1;;attempt++){
try{
const status=await relay('/v1/chat/completions',data,res,signal);
return audit({caller,model:body.model,layers:layers.length,estTokens,maxTokens:out.max_tokens,stream:!!body.stream,status,ms:Date.now()-t0,attempt});
}catch(e){
audit({caller,model:body.model,error:String(e.message||e),ms:Date.now()-t0,attempt});
// Retry only when nothing has reached the caller and it is still waiting.
if(attempt>=3||res.headersSent||signal.aborted)throw e;
await new Promise(s=>setTimeout(s,2000*attempt));
}
}
}

const server=createServer(async(req,res)=>{
res.setHeader('Access-Control-Allow-Origin','*');
res.setHeader('Access-Control-Allow-Headers','Content-Type,x-caller,x-project,x-memory,Authorization');
res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');
if(req.method==='OPTIONS'){res.writeHead(204);return res.end();}
const path=req.url.split('?')[0].replace(/\/+$/,'');
try{
if(req.method==='GET'&&path==='/health'){
res.writeHead(200,{'Content-Type':'application/json'});
return res.end(JSON.stringify({ok:true,gateway:'qwen-gateway-v2',upstream:UPSTREAM,model:'Glimmer-1.5',contextBudget:CONTEXT_BUDGET,queued,projectSampling:{temperatureMax:0.2,topPMax:0.7,thinking:false}}));
}
if(req.method==='GET'&&path==='/v1/models'){
return await relay('/v1/models',null,res);
}
if(req.method==='POST'&&path==='/v1/chat/completions'){
const chunks=[];for await(const c of req)chunks.push(c);
let body;
try{body=JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}');}
catch(e){res.writeHead(400,{'Content-Type':'application/json'});return res.end(JSON.stringify({error:'invalid JSON: '+e.message}));}
const ac=new AbortController();
res.on('close',()=>{if(!res.writableEnded)ac.abort();});
queued++;
try{
await enqueue(()=>ac.signal.aborted
?audit({caller:req.headers['x-caller']||'unknown',skipped:'client disconnected while queued'})
:handleChat(body,req.headers,res,ac.signal));
}finally{queued--;}
return;
}
res.writeHead(404,{'Content-Type':'application/json'});
res.end(JSON.stringify({error:'not found',routes:['GET /health','GET /v1/models','POST /v1/chat/completions']}));
}catch(e){
if(res.headersSent)return res.end();
res.writeHead(502,{'Content-Type':'application/json'});
res.end(JSON.stringify({error:String(e.message||e)}));
}
});
server.listen(PORT,'127.0.0.1',()=>console.log('qwen-gateway listening on 127.0.0.1:'+PORT+' -> '+UPSTREAM));
