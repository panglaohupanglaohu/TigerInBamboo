// Minimal static file server for the TigerInBamboo workspace.
// Usage: node tools/static-server.mjs [port]   (serves the repo root)
// Also proxies /api/llm/chat → local Glimmer-1.5 (llama.cpp on 8081) to avoid browser CORS.
import {createServer} from 'http';
import {createReadStream,statSync} from 'fs';
import {extname,join,normalize} from 'path';
import {spawn} from 'child_process';
import {handleEvolution,resolveEvoPath,recoverEvolutionQueue} from './evolution-api.mjs';

const ROOT=normalize(join(new URL('.',import.meta.url).pathname,'..'));
const PORT=+(process.argv[2]||8932);
const QWEN_URL=(process.env.LOCAL_QWEN_URL||'http://127.0.0.1:8081').replace(/\/$/, '');
const QWEN_MODEL=process.env.LOCAL_QWEN_MODEL||'Glimmer-1.5';
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.gif':'image/gif','.svg':'image/svg+xml','.ico':'image/x-icon','.wasm':'application/wasm','.glb':'model/gltf-binary','.gltf':'model/gltf+json','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav','.mp4':'video/mp4','.m4v':'video/mp4','.webm':'video/webm','.mov':'video/quicktime','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf','.md':'text/plain; charset=utf-8','.txt':'text/plain; charset=utf-8','.map':'application/json'};

function readBody(req){
  return new Promise((resolve,reject)=>{
    const chunks=[];
    req.on('data',(c)=>chunks.push(c));
    req.on('end',()=>resolve(Buffer.concat(chunks)));
    req.on('error',reject);
  });
}

async function proxyLlmChat(req,res){
  if(req.method==='OPTIONS'){
    res.writeHead(204,{
      'Access-Control-Allow-Origin':'*',
      'Access-Control-Allow-Methods':'POST, OPTIONS',
      'Access-Control-Allow-Headers':'Content-Type',
    });
    res.end();
    return;
  }
  if(req.method!=='POST'){
    res.writeHead(405,{'Content-Type':'application/json'});
    res.end(JSON.stringify({error:'method not allowed'}));
    return;
  }
  let payload={};
  try{
    const raw=await readBody(req);
    payload=raw.length?JSON.parse(raw.toString('utf8')):{};
  }catch(e){
    res.writeHead(400,{'Content-Type':'application/json'});
    res.end(JSON.stringify({error:'invalid json'}));
    return;
  }
  const messages=Array.isArray(payload.messages)?payload.messages:[];
  if(!messages.length){
    res.writeHead(400,{'Content-Type':'application/json'});
    res.end(JSON.stringify({error:'messages required'}));
    return;
  }
  const maxTokens=Math.max(600,Math.min(Number(payload.max_tokens)||400,1600));
  const temperature=Math.max(0,Math.min(Number(payload.temperature??0.15),0.2));
  const topP=Math.max(0.05,Math.min(Number(payload.top_p)||0.7,0.7));
  const upstreamBody={
    model:QWEN_MODEL,
    id_slot:0,
    messages:messages.slice(0,24).map((m)=>({
      role:String(m?.role||'user'),
      content:String(m?.content??'').slice(0,8000),
    })),
    max_tokens:maxTokens,
    temperature,
    top_p:topP,
    chat_template_kwargs:{reasoning_effort:'low'},
  };
  try{
    const upstream=await fetch(`${QWEN_URL}/v1/chat/completions`,{
      method:'POST',
      headers:{'Content-Type':'application/json','Accept':'application/json'},
      body:JSON.stringify(upstreamBody),signal:AbortSignal.timeout(90000),
    });
    const text=await upstream.text();
    res.writeHead(upstream.status,{
      'Content-Type':'application/json',
      'Cache-Control':'no-store',
    });
    // Preserve OpenAI-shaped JSON; attach agent echo for debugging when present.
    if(upstream.ok){
      try{
        const data=JSON.parse(text);
        if(payload.agent) data.agent=payload.agent;
        data.model=data.model||QWEN_MODEL;
        res.end(JSON.stringify(data));
        return;
      }catch(_){ /* fall through */ }
    }
    res.end(text);
  }catch(e){
    res.writeHead(503,{'Content-Type':'application/json'});
    res.end(JSON.stringify({error:'local Glimmer-1.5 unreachable', detail:String(e)}));
  }
}

// Edge TTS (Microsoft neural voices) via tools/edge_tts_sidecar.py. Same-origin: POST /api/tts → audio/mpeg.
const TTS_PY=process.env.TTS_PYTHON||'python3';
const TTS_SCRIPT=join(ROOT,'tools','edge_tts_sidecar.py');
const TTS_VOICES={tiger:'zh-CN-XiaoyiNeural',daughter:'zh-CN-XiaoyiNeural',rabbit:'zh-CN-XiaoxiaoNeural',mother:'zh-CN-XiaoxiaoNeural'};
const TTS_PROXY=process.env.TTS_PROXY||process.env.HTTPS_PROXY||'http://127.0.0.1:7897';

function synthEdgeTts(payload){
  return new Promise((resolve,reject)=>{
    const child=spawn(TTS_PY,[TTS_SCRIPT],{env:{...process.env,HTTPS_PROXY:TTS_PROXY,HTTP_PROXY:TTS_PROXY}});
    const out=[],err=[];
    const timer=setTimeout(()=>{child.kill('SIGKILL');reject(new Error('tts timeout'));},30000);
    child.stdout.on('data',(c)=>out.push(c));
    child.stderr.on('data',(c)=>err.push(c));
    child.on('error',(e)=>{clearTimeout(timer);reject(e);});
    child.on('close',(code)=>{
      clearTimeout(timer);
      const audio=Buffer.concat(out);
      if(code!==0||!audio.length){reject(new Error(Buffer.concat(err).toString('utf8')||`tts exit ${code}`));return;}
      resolve(audio);
    });
    child.stdin.end(JSON.stringify(payload));
  });
}

async function handleTts(req,res){
  if(req.method==='OPTIONS'){
    res.writeHead(204,{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'});
    res.end();return;
  }
  if(req.method!=='POST'){res.writeHead(405,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'method not allowed'}));return;}
  let payload={};
  try{const raw=await readBody(req);payload=raw.length?JSON.parse(raw.toString('utf8')):{};}
  catch(e){res.writeHead(400,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'invalid json'}));return;}
  const text=String(payload.text||'').trim();
  if(!text){res.writeHead(400,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'text required'}));return;}
  const voice=String(payload.voice||TTS_VOICES[payload.who]||'zh-CN-XiaoxiaoNeural');
  try{
    const audio=await synthEdgeTts({text,voice,rate:payload.rate,pitch:payload.pitch});
    res.writeHead(200,{'Content-Type':'audio/mpeg','Content-Length':audio.length,'Cache-Control':'no-store','X-TTS-Engine':'edge-tts','X-TTS-Voice':voice});
    res.end(audio);
  }catch(e){
    res.writeHead(502,{'Content-Type':'application/json'});
    res.end(JSON.stringify({error:'edge-tts failed',detail:String(e.message||e)}));
  }
}

createServer(async (req,res)=>{
 try{
  const url=new URL(req.url,'http://x');
  const pathname=decodeURIComponent(url.pathname);
  if(pathname==='/api/llm/chat' || pathname==='/api/llm/chat/'){
    await proxyLlmChat(req,res);
    return;
  }
  if(pathname==='/api/tts' || pathname==='/api/tts/'){
    await handleTts(req,res);
    return;
  }
  if(pathname==='/api/llm/status'){
    res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});
    res.end(JSON.stringify({
      available:true,
      provider:QWEN_URL,
      model:QWEN_MODEL,
      proxy:'/api/llm/chat',
      engine:'local-glimmer-1.5',
    }));
    return;
  }
  if(pathname.startsWith('/api/evolution/')){
    if(await handleEvolution(req,res,pathname,url))return;
  }
  const evo=resolveEvoPath(pathname);
  let p;
  if(evo)p=evo.file;
  else p=normalize(join(ROOT,pathname));
  if(!(evo||p.startsWith(ROOT))){res.writeHead(403);res.end();return;}
  let st;try{st=statSync(p);}catch{res.writeHead(404);res.end('404 '+p);return;}
  if(st.isDirectory() && pathname==='/TigerMessenger'){
    res.writeHead(308,{Location:'/TigerMessenger/'+url.search});
    res.end();
    return;
  }
  if(st.isDirectory()){p=join(p,'index.html');try{st=statSync(p);}catch{res.writeHead(404);res.end();return;}}
  const size=st.size,head=req.method==='HEAD';
  const base={'Content-Type':MIME[extname(p).toLowerCase()]||'application/octet-stream','Accept-Ranges':'bytes','Cache-Control':'no-cache'};
  const range=req.headers.range;
  if(range){
   // Single range only: bytes=a-b, bytes=a-, bytes=-n
   const m=/^bytes=(\d*)-(\d*)$/.exec(range.split(',')[0].trim());
   let start,end;
   if(m&&(m[1]||m[2])){
    if(m[1]===''){const n=+m[2];start=Math.max(0,size-n);end=size-1;if(n===0)start=size;}
    else{start=+m[1];end=m[2]===''?size-1:Math.min(+m[2],size-1);}
   }
   if(start===undefined||start>end||start>=size){res.writeHead(416,{...base,'Content-Range':`bytes */${size}`});res.end();return;}
   res.writeHead(206,{...base,'Content-Range':`bytes ${start}-${end}/${size}`,'Content-Length':end-start+1});
   if(head){res.end();return;}
   createReadStream(p,{start,end}).pipe(res);return;
  }
  res.writeHead(200,{...base,'Content-Length':size});
  if(head){res.end();return;}
  createReadStream(p).pipe(res);
 }catch(e){res.writeHead(500);res.end(String(e));}
}).listen(PORT,'127.0.0.1',()=>{
  console.log(`static-server: http://127.0.0.1:${PORT}/ root=${ROOT} glimmer=${QWEN_URL} model=${QWEN_MODEL}`);
  if(PORT===8931||PORT===8932||process.env.EVOLUTION_DIR)recoverEvolutionQueue();
});
