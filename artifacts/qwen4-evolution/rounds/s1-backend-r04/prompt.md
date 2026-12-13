# 阶段 S1：Evolution 后端（你自己设计的 mechanism 的落地版）

你（Qwen4）此前已为《竹虎溪涧图》完成 9 个资产 63 条缺陷诊断与总体规划（已合并存于 evolution-lab/plan.json，结构：{vision,dimensions,mechanism,evolution_page,ie_bridge,scoring,assets:{<assetId>:{id,name,summary,files,roadmap:[{gen,issue,why_first,acceptance}],issues:[{id,dimension,title,evidence{file,function,quote},why_wrong,goal,change{file,function,approach},visible_effect,priority,risk}]}}}）。
现在实现后端。监工根据可靠性经验做了以下收敛（这是硬约束，其余细节由你决定）：

## 文件
1. 新建 `tools/evolution-api.mjs`（ESM，只用 node 内置模块 http/fs/path/child_process/crypto，node v22，全局 fetch 可用）。导出：
   - `export async function handleEvolution(req, res, pathname, url)`：处理所有 `/api/evolution/...`，处理了返回 true，否则 false。
   - `export function resolveEvoPath(pathname)`：若 pathname 匹配 `^/frontend/evo/([A-Za-z0-9_-]+)/(.*)$`，返回 `{genId, rel, file}`，其中 rel = `frontend/<剩余路径>`（剩余为空则 tiger.html）；file = 该代覆盖层文件 `<EVO_DIR>/generations/<genId>/files/<rel>` 若存在，否则仓库原文件 `<ROOT>/<rel>`；genId 为 `base` 时永远回落原文件。不匹配返回 null。必须防目录穿越。
2. 修改 `tools/static-server.mjs`：import 上述两个函数；在 createServer 回调里，`/api/llm/status` 判断之后、静态文件逻辑之前：先 `if(pathname.startsWith('/api/evolution/')){ if(await handleEvolution(req,res,pathname,url)) return; }`；再 `const evo=resolveEvoPath(pathname); if(evo) p=evo.file; else p=normalize(join(ROOT,pathname));`（把原来的 `let p=...` 改成这样），其余 Range/MIME 逻辑不变。只改这两处，不要动其他路由。

## 常量 / 环境变量
- ROOT = 仓库根（由 import.meta.url 推出：tools 的上一级）。
- EVO_DIR = process.env.EVOLUTION_DIR || `<ROOT>/evolution-lab`。plan.json 在 EVO_DIR 下，只读。
- QWEN = process.env.EVOLUTION_QWEN_URL || 'http://127.0.0.1:8081'；MODEL = process.env.EVOLUTION_QWEN_MODEL || 'qwen4-35b-a3b-ultra'。调用 `${QWEN}/v1/chat/completions`，temperature 0.2，max_tokens = clamp(31000 - ceil(prompt字符数/2.4), 4000, 16000)，不要设置 chat_template_kwargs（推理模型需要思考）。超时 30 分钟（AbortController）。

## 数据
- 世代: `EVO_DIR/generations/<genId>/meta.json` 与 `files/<rel>`（该代覆盖层，含从父代继承的文件）。genId = `${assetId}-g${gen}-${Date.now().toString(36)}`。
- meta: {genId, assetId, issueId, gen, parent:'base'|genId, status:'queued'|'reading'|'thinking'|'patching'|'checking'|'selfhealing'|'diffing'|'done'|'failed', progress:0~1, stage_log:[{t:ISO,msg}], attempts:[{n,latency_ms,finish_reason,usage,applied:[{path,ok,err?}],check:{ok,output}}], files:[rel], diff:'unified diff 全文', summary:'Qwen4 的 PLAN 文本', issue:{...诊断卡}, evidence:{...}, notes, previewUrl:'/frontend/evo/<genId>/tiger.html', baseUrl:'/frontend/evo/<parent>/tiger.html', createdAt, finishedAt, error?, promoted?:{at,backupDir}, rolledBack?:{at}}
- 评分: `EVO_DIR/scores.json` 数组；审计: `EVO_DIR/audit.jsonl`（每个 evolve/promote/rollback/score 追加一行）；IE 快照缓存: 内存 + `EVO_DIR/ie-snapshot.json`。
- 启动时把残留的非 done/failed 状态世代标记为 failed（error:'server restarted'）。

## API（均返回 JSON，Content-Type application/json, Cache-Control no-store；错误返回 {error} 与 4xx/5xx）
- GET  /api/evolution/state → {plan:{vision,dimensions,mechanism,evolution_page,ie_bridge,scoring}, assets:[{id,name,summary,files,roadmap,issues}], generations:[meta 去掉 diff 与 attempts 的摘要], scores, ie:{snapshot,at}|null, queue:{running:genId|null, waiting:[genId]}, live:[{genId,assetId,at}]（已晋升列表）}
- POST /api/evolution/evolve body {assetId, issueId?, parent?:'base'|genId, notes?, evidence?} → 202 {genId, status:'queued', pollUrl:'/api/evolution/job?id=<genId>'}。issueId 缺省 = 该资产 roadmap 中第一个尚无 done 世代的 issue。assetId/issueId 不存在 → 404。任务串行排队（同一时刻只调用 Qwen4 一次）。
- GET  /api/evolution/job?id= → 完整 meta（不含 diff 也可以，但要有 status/progress/stage_log/attempts 摘要/previewUrl/error）。
- GET  /api/evolution/generation?id= → 完整 meta（含 diff、files、每个文件的 {path, added, removed}）。
- POST /api/evolution/promote body {genId} → 仅 status=done 可晋升：先把每个 rel 的仓库原文件复制到 `EVO_DIR/backups/<ts>/<rel>`，再把覆盖层文件写回 `<ROOT>/<rel>`；返回 {ok, promoted:[rel], backupDir}。
- POST /api/evolution/rollback body {genId} → 若该代已晋升：从其 backupDir 恢复原文件；无论是否晋升，都把 meta.rolledBack 标记写上；返回 {ok, restored:[rel]}。
- POST /api/evolution/score body {genId, by, scores:{...}, total, verdict, comment} → 追加到 scores.json 并写入 meta.score；返回 {ok}。
- POST /api/evolution/ie/snapshot body {snapshot} → 缓存；GET /api/evolution/ie/snapshot → {snapshot, at}。

## 进化任务流水线（后台异步，阶段写入 meta.status/stage_log 并落盘）
1. reading：父代覆盖层文件优先，否则仓库原文件，读取诊断卡 change.file（以及 evidence.file 若不同）——只允许该资产 files 白名单内 + 诊断卡里声明的文件，否则 failed。单文件 > 46000 字符时，只截取 change.function 所在行前 60 行到后 260 行，并告知 Qwen4 这是节选。
2. thinking：组 prompt：system=「你是本机 Qwen4，《竹虎溪涧图》的驻场技术美术/动画/行为工程师……思考简短把 token 留给补丁」+ 输出协议（与本条消息系统提示相同的 <<<PATCH 路径>>> / <<<SEARCH>>> / <<<REPLACE>>> / <<<END>>> 协议，可多组 SEARCH/REPLACE；必须保持模块导出签名不变；改动要让 visible_effect 在画面里肉眼可见；必须保留一个回滚/开关点并在 PLAN 里说明）；user=诊断卡全文 + 该资产 acceptance + 用户 notes + IE 快照证据（截断 3000 字符）+ 文件原文。
3. patching：解析补丁；路径必须在白名单；每组 SEARCH 必须在当前文本中恰好出现 1 次，否则记录失败。应用到 `generations/<genId>/files/<rel>`（先把父代覆盖层全部文件复制过来）。
4. checking：对每个改动的 .js/.mjs 运行 `node --check <file>`（用 process.execPath）。
5. selfhealing：若无块可应用、SEARCH 失败或语法检查失败，把错误原文（含 node --check 输出）回喂 Qwen4（多轮对话：保留上一轮 assistant 输出），最多再 2 轮。仍失败 → status failed（保留 attempts）。
6. diffing：对每个改动文件 `diff -u <原文件> <覆盖层文件>`（diff 退出码 1 表示有差异，属正常），label 用 a/<rel> b/<rel>，拼成 meta.diff；统计 added/removed。done，progress=1。

## 质量要求
- 任何异常都要写入 meta.error 并置 failed，不能吞掉；不要伪造任何结果。
- 只输出 `<<<FILE tools/evolution-api.mjs>>>` 完整文件 + 对 `tools/static-server.mjs` 的 PATCH。

## 监工补充（第 2 轮后发现的协议冲突，非你的错）
监工用正则按 `<<<END>>>` 截取你输出的 FILE 块，所以 evolution-api.mjs 源码里**绝不能出现**字面量 `<<<END>>>`、`<<<SEARCH>>>`、`<<<REPLACE>>>`、`<<<PATCH`、`<<<FILE`。在代码里请这样构造：`const MK = (s) => '<' + '<<' + s + '>>' + '>';` 然后用 `MK('SEARCH')`、`MK('END')` 等；正则也用 `new RegExp(...)` 由 MK 拼出（注意转义）。前两轮你的文件就是因为这个被截断，导致语法错误。
另外：思考请更简短（上一轮推理 1.5 万 token 导致被截断），直接写代码。


# 允许写入的路径
tools/evolution-api.mjs
tools/static-server.mjs

# 当前相关代码（每轮从磁盘重新读取）

## FILE tools/static-server.mjs（全文）
// Minimal static file server for the TigerInBamboo workspace.
// Usage: node tools/static-server.mjs [port]   (serves the repo root)
// Also proxies /api/llm/chat → local Qwen4 (Strata Ultra on 8081) to avoid browser CORS.
import {createServer} from 'http';
import {createReadStream,statSync} from 'fs';
import {extname,join,normalize} from 'path';
import {spawn} from 'child_process';
import {handleEvolution,resolveEvoPath} from './evolution-api.mjs';

const ROOT=normalize(join(new URL('.',import.meta.url).pathname,'..'));
const PORT=+(process.argv[2]||8931);
const QWEN_URL=(process.env.LOCAL_QWEN_URL||'http://127.0.0.1:8081').replace(/\/$/, '');
const QWEN_MODEL=process.env.LOCAL_QWEN_MODEL||'qwen4-35b-a3b-ultra';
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
  const maxTokens=Math.max(16,Math.min(Number(payload.max_tokens)||80,256));
  const temperature=Math.max(0,Math.min(Number(payload.temperature)||0.75,1.5));
  const upstreamBody={
    model:QWEN_MODEL,
    messages:messages.slice(0,24).map((m)=>({
      role:String(m?.role||'user'),
      content:String(m?.content??'').slice(0,8000),
    })),
    max_tokens:maxTokens,
    temperature,
    chat_template_kwargs:{enable_thinking:false},
  };
  try{
    const upstream=await fetch(`${QWEN_URL}/v1/chat/completions`,{
      method:'POST',
      headers:{'Content-Type':'application/json','Accept':'application/json'},
      body:JSON.stringify(upstreamBody),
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
    res.end(JSON.stringify({error:'local Qwen4 unreachable', detail:String(e)}));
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
      engine:'local-qwen4',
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
  if(!p.startsWith(ROOT)){res.writeHead(403);res.end();return;}
  let st;try{st=statSync(p);}catch{res.writeHead(404);res.end('404 '+p);return;}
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
}).listen(PORT,()=>console.log(`static-server: http://localhost:${PORT}/ root=${ROOT} qwen=${QWEN_URL}`));


# 上一轮监工验收结果（原样回传，请据此修复，只输出需要的块）
检查命令: node --check tools/evolution-api.mjs && node --check tools/static-server.mjs && node artifacts/qwen4-evolution/acceptance/test_backend.mjs
退出码: 1
输出(末尾):
PASS state 返回资产与诊断
PASS state 含 generations 与 plan.vision
PASS overlay base 回落原文件
PASS overlay base/tiger.html
PASS 目录穿越被拒
PASS 原静态路由仍工作
PASS 原 /api/llm/status 仍工作
PASS 未知资产 404
PASS evolve 返回 202 + genId
FAIL 进化任务完成 status=done (实际 failed ENOENT: no such file or directory, open '/tmp/tib-evo-test/evolution-lab/generations/tiger-habit-g3-mxj7jjts/files/frontend/js/tiger.js')
FAIL generation diff 含补丁
FAIL generation files 列出改动文件
FAIL 候选代覆盖层返回改后文件
PASS 候选代未改文件回落原文件
PASS 预览阶段原文件未改动
FAIL 语法闸门触发自修复后成功 (attempts=0, status=failed)
FAIL promote 写回原文件
FAIL promote 生成备份目录
FAIL state.live 记录晋升
PASS rollback 字节级恢复原文件
PASS score 写入
PASS state.scores 可读回
PASS IE 快照缓存往返
PASS 审计日志存在

服务端输出末尾:
static-server: http://localhost:8942/ root=/private/tmp/tib-evo-test qwen=http://127.0.0.1:8081


8 项失败

