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

## 监工补充 2（环境实测，必须处理，每轮都有效）
监工环境实测发现（重要）：本机 node v22.11 的 `node --check foo.js` 对含 ESM 语法（export/import）的 .js 文件**有 bug：即使有语法错误也返回退出码 0**（模块类型自动探测导致）。实测：`export class A {{{ }` 存成 t.js，`node --check t.js` 退出 0；改用 `node --input-type=module --check < t.js`（文件内容经 stdin 传入）则正确报 SyntaxError 退出 1。所以 nodeCheck 必须改为：spawn(process.execPath,['--input-type=module','--check'])，把文件内容写入 child.stdin 再 end，用退出码判定（.mjs 也可以同样处理）。这就是「语法闸门触发自修复」一直失败的根因——坏补丁被当成通过了。
另外两处与规格不符：
1) meta.diff 的文件头必须是 `--- a/<rel>` / `+++ b/<rel>`（规格第 6 步：label 用 a/<rel> b/<rel>），现在是绝对路径加时间戳；可用 `diff -u --label a/<rel> --label b/<rel> 原文件 覆盖层文件`。
2) 「候选代覆盖层返回改后文件」失败：GET /frontend/evo/<genId>/js/tiger.js 没有返回覆盖层文件（覆盖层文件确实存在于 EVO_DIR/generations/<genId>/files/frontend/js/tiger.js 且含 evo-mock-ok）。注意测试中 EVOLUTION_DIR=/tmp/tib-evo-test/evolution-lab，而 ROOT 被解析为 /private/tmp/tib-evo-test（macOS 上 /tmp 是 /private/tmp 的符号链接），你的 within()/路径比较可能因此判定失败——请用 fs.realpathSync 归一化 EVO_DIR 与 ROOT 后再比较，或者不要用 within(ROOT, ...) 去判定覆盖层是否可用。
另外 genId 现在是 `tiger-habit-gtiger-habit-1-xxx`，gen 应为数字（该资产已有世代数+1），规格：`${assetId}-g${gen}-${Date.now().toString(36)}`。
backupDir 相对 EVO_DIR 返回没问题（测试已兼容）。

上一轮你只改了 import 行，上述 3 个问题都还在：nodeCheck 仍用 ['--check',file]；runDiff 仍未加 --label；resolveEvoPath/within 的 /tmp vs /private/tmp 问题未修。请直接针对这三个函数输出 PATCH。思考不超过 2000 token。

## 监工补充 3（真实 Qwen4 首次实战暴露的缺陷，S1 回归修复）
真实进化任务 tiger-skin-g1 失败：3 轮均 "no patch block parsed"。原因：parsePatches 的 RE_BLOCK 只接受「一个 PATCH 块里恰好一组 SEARCH/REPLACE」，而协议明确允许一个 PATCH 块里多组 SEARCH/REPLACE（真实模型就是这么输出的）。另外 meta 里没保存 Qwen4 原始输出，无法审计。要求：
1. 解析改为两段式：先按 OPEN('PATCH') ... MK('END') 切出每个块（路径行后面可能有或没有 CLOSE，容忍），再在块体内按 MK('SEARCH') / MK('REPLACE') 循环切出多组（每组的 REPLACE 内容到下一个 MK('SEARCH') 或块尾为止；去掉首尾各一个换行；容忍内容被 ``` 围栏包裹时去掉围栏）。
2. 每个 attempt 保存 `raw`（message.content 原文，截断 60000 字符）与 `reasoning_chars`（reasoning_content 长度），并修正 `latency_ms` 一定要是数字。
3. 若解析出 0 块，回喂给 Qwen4 的消息要附上你期望的协议示例，并提示「不要使用 markdown 代码围栏、不要用 unified diff」。
只输出针对 tools/evolution-api.mjs 的 PATCH。

## 监工补充 4（第二次真实实战：静默丢弃 10/11 处修改——严重缺陷）
真实任务 tiger-skin-g2：Qwen4 的输出是「一个 PATCH 头 + 11 组 SEARCH/REPLACE，每组都以 END 结尾」，即：
PATCH 头行 / SEARCH / 原文 / REPLACE / 新文 / END / SEARCH / 原文 / REPLACE / 新文 / END / ...
你的 parsePatches 只取了第一组（到第一个 END 为止），其余 10 组被**静默丢弃**，结果该代只加了几个未使用的常量，PLAN 里承诺的改动全没生效，却报告 done。要求：
1. 在 END 之后、下一个 PATCH 头之前出现的 SEARCH，视为继续属于上一个 PATCH 头的文件。
2. 防静默丢弃：统计原文中 MK('SEARCH') 出现次数，若与解析出的组数不一致，视为解析失败（记入 applied 的 err 并回喂 Qwen4 修复），绝不能报告 done。
3. 任何一组应用失败都要让该轮进入 selfhealing（现有逻辑保留）。
只输出针对 tools/evolution-api.mjs 的 PATCH，思考简短。


# 允许写入的路径
tools/evolution-api.mjs
tools/static-server.mjs

# 当前相关代码（每轮从磁盘重新读取）

## FILE tools/evolution-api.mjs（全文）
// Evolution backend for the TigerInBamboo "Bamboo Tiger Stream" scene.
// Serves /api/evolution/* (plan state, evolve jobs, promote/rollback/score, IE snapshots)
// and resolves /frontend/evo/<genId>/<rel> overlay paths for previewing candidate generations.
// Only node builtins are used. The Qwen4 protocol markers are built at runtime so that
// this source file never contains a literal marker string.
import {readFileSync,writeFileSync,existsSync,mkdirSync,readdirSync,rmSync,copyFileSync,statSync,realpathSync} from 'fs';
import {join,normalize,dirname,relative} from 'path';
import {execFile,spawn} from 'child_process';

// macOS 上 /tmp 是 /private/tmp 的符号链接：ROOT 与 EVO_DIR 必须用 realpath 归一化，
// 否则字符串级的路径比较（沙箱校验、within 判定）会因前缀不一致而误判。
const ROOT=(()=>{
  const p=normalize(join(new URL('.',import.meta.url).pathname,'..'));
  try{return realpathSync(p);}catch{return p;}
})();
const EVO_DIR=process.env.EVOLUTION_DIR||join(ROOT,'evolution-lab');
const QWEN=(process.env.EVOLUTION_QWEN_URL||'http://127.0.0.1:8081').replace(/\/$/,'');
const MODEL=process.env.EVOLUTION_QWEN_MODEL||'qwen4-35b-a3b-ultra';
const GEN_ROOT=join(EVO_DIR,'generations');
const BACKUP_ROOT=join(EVO_DIR,'backups');
const PLAN_FILE=join(EVO_DIR,'plan.json');
const SCORES_FILE=join(EVO_DIR,'scores.json');
const AUDIT_FILE=join(EVO_DIR,'audit.jsonl');
const IE_FILE=join(EVO_DIR,'ie-snapshot.json');
const LLM_TIMEOUT_MS=30*60*1000;
const BIG_FILE=46000;

// ---- runtime-built protocol markers (never literal in this file) ----
const MK=(s)=>'<'+'<<'+s+'>>'+'>';
const OPEN=(s)=>'<'+'<<'+s;
const CLOSE='>>'+'>';
const escRe=(s)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
// 两段式解析：先切 PATCH 块，再在块内切多组 SEARCH/REPLACE（协议允许一个块多组）。

// ---- small fs/json helpers ----
function readJson(f,d){try{return JSON.parse(readFileSync(f,'utf8'));}catch{return d;}}
function writeJson(f,o){mkdirSync(dirname(f),{recursive:true});writeFileSync(f,JSON.stringify(o,null,2));}
function appendJsonl(f,o){mkdirSync(dirname(f),{recursive:true});writeFileSync(f,JSON.stringify(o)+'\n',{flag:'a'});}
function audit(action,extra){try{appendJsonl(AUDIT_FILE,{t:new Date().toISOString(),action,...(extra||{})});}catch{}}
function safeId(s){return typeof s==='string'&&/^[A-Za-z0-9_-]+$/.test(s);}
function safeRel(rel){
  if(typeof rel!=='string'||!rel)return null;
  let r=normalize(rel).replace(/\\/g,'/');
  if(r.startsWith('/')||/^[A-Za-z]:/.test(r))return null;
  while(r.startsWith('./'))r=r.slice(2);
  if(!r||r==='.'||r.startsWith('../')||r==='..')return null;
  return r;
}
function within(parent,target){const r=relative(parent,target);return r&&!r.startsWith('..')&&!/^([A-Za-z]:)?[/\\]$/.test(r);}
// realpath 容错版沙箱判定：macOS 上 /tmp 是 /private/tmp 的符号链接，
// 父目录与目标可能分别解析为不同前缀，字符串级比较会误判。
function sandboxOk(parent,target){
  try{
    const rp=realpathSync(parent);
    let rt;
    try{rt=realpathSync(target);}catch{rt=realpathSync(dirname(target));}
    return within(rp,rt);
  }catch{
    return within(parent,target);
  }
}
function nowIso(){return new Date().toISOString();}

// ---- plan / assets ----
function loadPlan(){return readJson(PLAN_FILE,{})||{};}
function findAsset(plan,assetId){
  const a=plan&&plan.assets?plan.assets:null;
  if(!a)return null;
  if(a[assetId])return {id:assetId,...a[assetId]};
  if(Array.isArray(a)){const f=a.find((x)=>x&&x.id===assetId);if(f)return f;}
  return null;
}
function assetList(plan){
  const a=(plan&&plan.assets)||{};
  if(Array.isArray(a))return a;
  return Object.keys(a).map((k)=>({id:k,...a[k]}));
}

// ---- generation meta ----
function genDir(genId){return join(GEN_ROOT,genId);}
function metaFile(genId){return join(genDir(genId),'meta.json');}
function loadMeta(genId){if(!safeId(genId))return null;return readJson(metaFile(genId),null);}
function saveMeta(meta){
  if(!meta||!meta.genId)return;
  mkdirSync(genDir(meta.genId),{recursive:true});
  writeJson(metaFile(meta.genId),meta);
}
function allMetas(){
  if(!existsSync(GEN_ROOT))return [];
  const out=[];
  for(const d of readdirSync(GEN_ROOT)){
    const m=readJson(join(GEN_ROOT,d,'meta.json'),null);
    if(m&&m.genId)out.push(m);
  }
  return out.sort((a,b)=>String(a.createdAt||'').localeCompare(String(b.createdAt||'')));
}
function markStale(){
  try{
    if(!existsSync(GEN_ROOT))return;
    for(const d of readdirSync(GEN_ROOT)){
      const f=join(GEN_ROOT,d,'meta.json');
      const m=readJson(f,null);
      if(!m)continue;
      if(m.status!=='done'&&m.status!=='failed'){
        m.status='failed';
        m.error='server restarted';
        m.finishedAt=nowIso();
        (m.stage_log=m.stage_log||[]).push({t:nowIso(),msg:'marked failed: server restarted'});
        writeJson(f,m);
      }
    }
  }catch(e){console.error('evolution: markStale failed',e);}
}
markStale();

// ---- queue (serial: only one Qwen4 call at a time) ----
let runningGenId=null;
const waiting=[];
let pumping=false;
function enqueue(genId){
  waiting.push(genId);
  pump();
}
function pump(){
  if(pumping)return;
  pumping=true;
  (async()=>{
    try{
      while(waiting.length){
        const genId=waiting.shift();
        runningGenId=genId;
        const meta=loadMeta(genId);
        if(!meta){continue;}
        try{
          await runPipeline(meta);
        }catch(e){
          meta.status='failed';
          meta.error=String((e&&e.message)||e);
          meta.finishedAt=nowIso();
          (meta.stage_log=meta.stage_log||[]).push({t:nowIso(),msg:'failed: '+meta.error});
          saveMeta(meta);
          audit('evolve_failed',{genId,error:meta.error});
        }finally{
          runningGenId=null;
        }
      }
    }finally{
      pumping=false;
    }
  })();
}

// ---- Qwen4 ----
function clampMaxTokens(promptChars){
  const n=31000-Math.ceil((promptChars||0)/2.4);
  return Math.max(4000,Math.min(16000,n));
}
async function callQwen(messages,promptChars){
  const body={
    model:MODEL,
    messages,
    temperature:0.2,
    max_tokens:clampMaxTokens(promptChars),
  };
  const ac=new AbortController();
  const timer=setTimeout(()=>ac.abort(),LLM_TIMEOUT_MS);
  try{
    const r=await fetch(QWEN+'/v1/chat/completions',{
      method:'POST',
      headers:{'Content-Type':'application/json','Accept':'application/json'},
      body:JSON.stringify(body),
      signal:ac.signal,
    });
    const text=await r.text();
    let data=null;
    try{data=JSON.parse(text);}catch{data=null;}
    if(!r.ok){
      const err=new Error('qwen4 http '+r.status+': '+String(text).slice(0,500));
      err.httpStatus=r.status;
      throw err;
    }
    if(!data)throw new Error('qwen4 returned non-json');
    const choice=(data.choices&&data.choices[0])||{};
    const msg=choice.message||{};
    const content=typeof msg.content==='string'?msg.content:'';
    if(!content.trim())throw new Error('qwen4 returned empty content (finish_reason='+(choice.finish_reason||'?')+')');
    const reasoning=typeof msg.reasoning_content==='string'?msg.reasoning_content:'';
    return {content,finish_reason:choice.finish_reason||null,usage:data.usage||null,latency_ms:null,reasoning_chars:reasoning.length};
  }finally{
    clearTimeout(timer);
  }
}

// ---- prompt ----
function systemPrompt(){
  return [
    '你是本机 Qwen4，《竹虎溪涧图》的驻场技术美术/动画/行为工程师。',
    '你直接修改 three.js 场景源码，让画面里的缺陷被真正修好。',
    '思考要简短，把 token 留给补丁本身；不要输出解释性长文。',
    '',
    '输出协议（严格遵守，路径相对仓库根）：',
    '1) 先写不超过 8 行的中文 PLAN。',
    '2) 修改已有文件使用如下块（一个块里可以有多组 SEARCH/REPLACE）：',
    MK('PATCH')+' 路径',
    MK('SEARCH'),
    '原文（必须与提供的文件内容逐字一致且唯一）',
    MK('REPLACE'),
    '新内容',
    MK('END'),
    '3) 新建文件使用：',
    MK('FILE')+' 路径',
    '完整文件内容',
    MK('END'),
    '4) 不要用 markdown 代码围栏包裹块内容。',
    '',
    '硬性要求：',
    '- 必须保持模块导出签名不变（export 的函数名与参数不变）。',
    '- 改动必须让诊断卡的 visible_effect 在画面里肉眼可见。',
    '- 必须保留一个回滚/开关点（例如一个常量开关或可还原的原始分支），并在 PLAN 里说明如何回滚。',
    '- 不要编造仓库里不存在的接口、文件或函数。',
    '- 你没有可调用工具，只输出文本补丁。',
  ].join('\n');
}

function buildUserPrompt(ctx){
  const parts=[];
  parts.push('## 诊断卡（全文）');
  parts.push(JSON.stringify(ctx.issue,null,2));
  parts.push('');
  parts.push('## 该资产验收标准 acceptance');
  parts.push(ctx.acceptance||'(未提供)');
  parts.push('');
  parts.push('## 用户备注 notes');
  parts.push(ctx.notes||'(无)');
  parts.push('');
  parts.push('## IE 快照证据（截断 3000 字符）');
  parts.push(String(ctx.ieEvidence||'(无)').slice(0,3000));
  parts.push('');
  for(const f of ctx.files){
    parts.push('## 文件原文: '+f.path+(f.excerpt?'（节选：仅 change.function 附近，前 60 行到后 260 行）':''));
    parts.push(f.text);
    parts.push('');
  }
  if(ctx.extra)parts.push(ctx.extra);
  return parts.join('\n');
}

// ---- patch parsing / applying ----
// 容忍内容被 ``` 围栏包裹：去掉首尾围栏行。
function stripFence(s){
  const lines=String(s).split('\n');
  if(lines.length&&/^ {0,3}`{3,}/.test(lines[0]))lines.shift();
  if(lines.length&&/^ {0,3}`{3,}\s*$/.test(lines[lines.length-1]))lines.pop();
  return lines.join('\n');
}
// 去掉首尾各一个换行。
function trimOneNewline(s){
  let t=String(s);
  if(t.startsWith('\n'))t=t.slice(1);
  if(t.endsWith('\n'))t=t.slice(0,-1);
  return t;
}
function cleanPath(head){
  let p=String(head||'').replace(/^\s*>+/,'').trim();
  // 模型常把闭合标记写在同一行：<<<PATCH path>>>，必须剥掉行尾的 CLOSE 标记
  const closeTok=CLOSE;
  for(;;){
    const t=p.trim();
    if(t.endsWith(closeTok))p=t.slice(0,-closeTok.length);
    else break;
  }
  p=p.replace(/[>\s]+$/,'').trim();
  p=p.replace(/^["'`]+/,'').replace(/["'`]+$/,'').trim();
  p=p.split(/\s+/)[0]||'';
  p=p.replace(/[`"'<>]+$/,'').trim();
  return p;
}
// 去掉段尾的 END 标记（可能重复、可能带空白）。
function stripEndTok(s){
  const endTok=MK('END');
  let t=String(s);
  for(;;){
    const trimmed=t.replace(/\s+$/,'');
    if(trimmed.endsWith(endTok))t=trimmed.slice(0,-endTok.length);
    else return trimmed;
  }
}
// 单遍扫描解析：PATCH 头开一个块；块内按 SEARCH/REPLACE 循环切多组；
// END 之后、下一个 PATCH 头之前出现的 SEARCH 仍归属上一个 PATCH 头的文件。
// 防静默丢弃：统计原文 SEARCH 标记数与解析出的组数，不一致即视为解析失败。
function parsePatches(text){
  const src=String(text||'');
  const openTok=OPEN('PATCH');
  const sTok=MK('SEARCH');
  const rTok=MK('REPLACE');
  const firstOpen=src.indexOf(openTok);
  const summary=(firstOpen>=0?src.slice(0,firstOpen):src).trim();
  const blocks=[];
  let cur=null;
  let pos=0;
  for(;;){
    const iOpen=src.indexOf(openTok,pos);
    const iSearch=src.indexOf(sTok,pos);
    if(iOpen<0&&iSearch<0)break;
    if(iOpen>=0&&(iSearch<0||iOpen<iSearch)){
      if(cur)blocks.push(cur);
      const nl=src.indexOf('\n',iOpen+openTok.length);
      const head=(nl<0)?src.slice(iOpen+openTok.length):src.slice(iOpen+openTok.length,nl);
      let path=cleanPath(head);
      let restStart=(nl<0)?src.length:nl+1;
      if(!path){
        // 容忍路径写在下一行
        const nl2=src.indexOf('\n',restStart);
        const cand=cleanPath(nl2<0?src.slice(restStart):src.slice(restStart,nl2));
        if(cand&&!cand.includes(sTok)){
          path=cand;
          restStart=nl2<0?src.length:nl2+1;
        }
      }
      cur={path:path||'',groups:[]};
      pos=restStart;
      continue;
    }
    if(!cur){
      // 出现在任何 PATCH 头之前的 SEARCH：无法归属，跳过（计数校验会报失败）
      pos=iSearch+sTok.length;
      continue;
    }
    const after=iSearch+sTok.length;
    const nextSearch=src.indexOf(sTok,after);
    const nextOpen=src.indexOf(openTok,after);
    let segEnd=src.length;
    if(nextOpen>=0)segEnd=nextOpen;
    if(nextSearch>=0&&nextSearch<segEnd)segEnd=nextSearch;
    const seg=src.slice(after,segEnd);
    const b=seg.indexOf(rTok);
    let search,replace;
    if(b<0){
      search=seg;
      replace='';
    }else{
      search=seg.slice(0,b);
      replace=stripEndTok(seg.slice(b+rTok.length));
    }
    cur.groups.push({search:stripFence(trimOneNewline(search)),replace:stripFence(trimOneNewline(replace))});
    pos=segEnd;
  }
  if(cur)blocks.push(cur);
  let totalSearch=0,idx=0;
  for(;;){
    const j=src.indexOf(sTok,idx);
    if(j<0)break;
    totalSearch++;
    idx=j+sTok.length;
  }
  const groupsTotal=blocks.reduce((s,b)=>s+(b.groups?b.groups.length:0),0);
  // 丢弃无路径或无组的块，但若因此丢组则报解析失败，绝不静默
  const kept=blocks.filter((b)=>b.path&&b.groups.length);
  const keptTotal=kept.reduce((s,b)=>s+b.groups.length,0);
  let parseError=null;
  if(totalSearch!==keptTotal){
    parseError='parsed '+keptTotal+' SEARCH/REPLACE group(s) but found '+totalSearch+' '+MK('SEARCH')+' marker(s) in output';
  }
  return {blocks:kept,summary,parseError,totalSearch,groupsTotal:keptTotal};
}

function applyBlocks(blocks,work,allowed){
  const applied=[];
  for(const b of blocks){
    const groups=b.groups||[];
    const rel=safeRel(b.path);
    if(!rel){for(let i=0;i<groups.length;i++)applied.push({path:b.path,ok:false,err:'illegal path'});continue;}
    if(!allowed.has(rel)){for(let i=0;i<groups.length;i++)applied.push({path:rel,ok:false,err:'path not in whitelist'});continue;}
    if(!(rel in work)){for(let i=0;i<groups.length;i++)applied.push({path:rel,ok:false,err:'file not read'});continue;}
    for(const g of groups){
      const cur=work[rel];
      const needle=String(g.search||'');
      if(!needle){applied.push({path:rel,ok:false,err:'empty SEARCH'});continue;}
      let count=0,idx=0;
      for(;;){
        const j=cur.indexOf(needle,idx);
        if(j<0)break;
        count++;idx=j+needle.length;
        if(count>2)break;
      }
      if(count!==1){applied.push({path:rel,ok:false,err:'SEARCH matched '+count+' times (need exactly 1)'});continue;}
      const rep=String(g.replace||'');
      work[rel]=cur.replace(needle,()=>rep);
      applied.push({path:rel,ok:true});
    }
  }
  return applied;
}

function nodeCheck(file){
  // node v22 的 `node --check foo.js` 对含 ESM 语法的 .js 有 bug（语法错误也返回 0），
  // 必须用 --input-type=module --check 并把文件内容经 stdin 传入，按退出码判定。
  return new Promise((resolve)=>{
    let text;
    try{
      text=readFileSync(file);
    }catch(e){
      resolve({ok:false,output:'cannot read file for check: '+String((e&&e.message)||e)});
      return;
    }
    const child=spawn(process.execPath,['--input-type=module','--check']);
    let out='';
    child.stdout.on('data',(c)=>{out+=String(c);});
    child.stderr.on('data',(c)=>{out+=String(c);});
    child.on('error',(e)=>{resolve({ok:false,output:String((e&&e.message)||e)});});
    child.on('close',(code)=>{
      if(code===0)resolve({ok:true,output:''});
      else resolve({ok:false,output:(out||('node --check exited with code '+code))});
    });
    child.stdin.on('error',()=>{});
    child.stdin.end(text);
  });
}

function synthDiff(origText,newText,rel){
  const a=String(origText||'').split('\n');
  const b=String(newText||'').split('\n');
  const lines=['--- a/'+rel,'+++ b/'+rel,'@@ -1,'+a.length+' +1,'+b.length+' @@'];
  for(const l of a)lines.push('-'+l);
  for(const l of b)lines.push('+'+l);
  return {diff:lines.join('\n'),added:b.length,removed:a.length};
}
function runDiff(origFile,newFile,rel,origText,newText){
  return new Promise((resolve)=>{
    const fallback=()=>{
      let a=origText,b=newText;
      try{if(a===undefined||a===null)a=readFileSync(origFile,'utf8');}catch{a='';}
      try{if(b===undefined||b===null)b=readFileSync(newFile,'utf8');}catch{b='';}
      resolve(synthDiff(a,b,rel));
    };
    execFile('diff',['-u','--label','a/'+rel,'--label','b/'+rel,origFile,newFile],(err,so,se)=>{
      if(!err){
        // diff says identical; trust content comparison instead
        if(String(origText||'')===String(newText||''))resolve({diff:'',added:0,removed:0});
        else fallback();
        return;
      }
      const text=String(so||'');
      if(err.code===1&&text.trim()){
        let added=0,removed=0;
        for(const line of text.split('\n')){
          if(line.startsWith('+++')||line.startsWith('---'))continue;
          if(line.startsWith('+'))added++;
          else if(line.startsWith('-'))removed++;
        }
        resolve({diff:text,added,removed});
        return;
      }
      fallback();
    });
  });
}

// ---- pipeline ----
function log(meta,msg){
  (meta.stage_log=meta.stage_log||[]).push({t:nowIso(),msg});
  saveMeta(meta);
}
function setStage(meta,status,progress,msg){
  meta.status=status;
  if(typeof progress==='number')meta.progress=Math.max(0,Math.min(1,progress));
  if(msg)log(meta,msg);else saveMeta(meta);
}

async function runPipeline(meta){
  const plan=loadPlan();
  const asset=findAsset(plan,meta.assetId);
  if(!asset)throw new Error('asset not found: '+meta.assetId);
  const issue=meta.issue;
  if(!issue)throw new Error('issue card missing');
  const change=issue.change||{};
  const evidence=issue.evidence||{};

  // 1. reading
  setStage(meta,'reading',0.05,'reading source files');
  const allowed=new Set();
  const addAllowed=(r)=>{if(!r)return;allowed.add(r);if(!r.startsWith('frontend/'))allowed.add('frontend/'+r);};
  for(const f of (asset.files||[]))addAllowed(safeRel(f));
  const targets=[];
  const pushTarget=(rel,fn)=>{
    let r=safeRel(rel);
    if(!r)throw new Error('illegal file path in diagnosis card: '+rel);
    if(!allowed.has(r)&&allowed.has('frontend/'+r))r='frontend/'+r;
    if(!allowed.has(r))throw new Error('file not in asset whitelist: '+rel);
    if(!targets.some((t)=>t.rel===r))targets.push({rel:r,fn:fn||null});
  };
  if(change.file)pushTarget(change.file,change.function||null);
  if(evidence.file&&evidence.file!==change.file)pushTarget(evidence.file,null);
  if(!targets.length)throw new Error('no target file declared in diagnosis card');

  const parentOverlay=join(GEN_ROOT,meta.parent||'base','files');
  const readFiles=[];
  for(const t of targets){
    const overlayCandidate=join(parentOverlay,t.rel);
    const repoCandidate=join(ROOT,t.rel);
    let file=repoCandidate,src='repo';
    if(meta.parent&&meta.parent!=='base'&&existsSync(overlayCandidate)){file=overlayCandidate;src='parent-overlay';}
    else if(existsSync(overlayCandidate)){file=overlayCandidate;src='overlay';}
    if(!existsSync(file))throw new Error('source file missing: '+t.rel);
    let text=readFileSync(file,'utf8');
    let excerpt=false;
    if(text.length>BIG_FILE&&t.fn){
      const lines=text.split('\n');
      let at=-1;
      for(let i=0;i<lines.length;i++){if(lines[i].includes(t.fn)){at=i;break;}}
      if(at>=0){
        const s=Math.max(0,at-60),e=Math.min(lines.length,at+260);
        text=lines.slice(s,e).join('\n');
        excerpt=true;
      }
    }
    readFiles.push({path:t.rel,text,excerpt,src,full:file});
  }
  meta.reading=readFiles.map((f)=>({path:f.path,excerpt:f.excerpt,src:f.src,chars:f.text.length}));
  setStage(meta,'reading',0.12,'read '+readFiles.length+' file(s)');

  // copy parent overlay into this generation's overlay dir
  const outDir=join(genDir(meta.genId),'files');
  mkdirSync(outDir,{recursive:true});
  const inherited=[];
  if(meta.parent&&meta.parent!=='base'){
    const pdir=join(GEN_ROOT,meta.parent,'files');
    if(existsSync(pdir)){
      const walk=(dir,base)=>{
        for(const name of readdirSync(dir)){
          const full=join(dir,name);
          const st=statSync(full);
          if(st.isDirectory())walk(full,join(base,name));
          else{
            const rel=relative(pdir,full).replace(/\\/g,'/');
            const dst=join(outDir,rel);
            mkdirSync(dirname(dst),{recursive:true});
            copyFileSync(full,dst);
            inherited.push(rel);
          }
        }
      };
      walk(pdir,'');
    }
  }
  meta.inherited=inherited;

  // 2. thinking
  setStage(meta,'thinking',0.2,'asking Qwen4 for a patch');
  const ieSnap=readJson(IE_FILE,null);
  const acceptance=(asset.roadmap||[]).filter((r)=>r&&r.issue===meta.issueId).map((r)=>r.acceptance).filter(Boolean).join('\n');
  const userPrompt=buildUserPrompt({
    issue,
    acceptance,
    notes:meta.notes||'',
    ieEvidence:ieSnap&&ieSnap.snapshot?JSON.stringify(ieSnap.snapshot):'',
    files:readFiles,
  });
  const messages=[{role:'system',content:systemPrompt()},{role:'user',content:userPrompt}];
  meta.attempts=meta.attempts||[];
  let assistantText='';
  let work={};
  for(const f of readFiles)work[f.path]=f.text;
  let applied=[];
  let checks=[];
  let round=0;
  const maxRounds=3; // 1 initial + up to 2 self-heal rounds

  while(round<maxRounds){
    round++;
    const t0=Date.now();
    let resp;
    try{
      resp=await callQwen(messages,userPrompt.length+assistantText.length);
    }catch(e){
      const att={n:round,latency_ms:Math.max(0,Number(Date.now()-t0)||0),finish_reason:'error',usage:null,applied:[],check:{ok:false,output:String((e&&e.message)||e)},error:String((e&&e.message)||e),reasoning_chars:0,raw:String(assistantText||'').slice(0,60000)};
      meta.attempts.push(att);
      saveMeta(meta);
      if(round>=maxRounds)throw e;
      messages.push({role:'assistant',content:assistantText||'(empty)'});
      messages.push({role:'user',content:'上一次调用失败：'+String((e&&e.message)||e)+'。请重新按协议输出补丁。'});
      setStage(meta,'thinking',0.2+0.1*round,'retry '+round+' after error');
      continue;
    }
    assistantText=resp.content;
    const {blocks,summary,parseError}=parsePatches(assistantText);
    if(summary)meta.summary=summary;
    // reset working copy each round so SEARCH matches the pristine text
    work={};
    for(const f of readFiles)work[f.path]=f.text;
    applied=applyBlocks(blocks,work,allowed);
    const att={n:round,latency_ms:Math.max(0,Number(Date.now()-t0)||0),finish_reason:resp.finish_reason,usage:resp.usage,applied,check:{ok:false,output:''},blocks:blocks.length,groups:blocks.reduce((s,b)=>s+(b.groups?b.groups.length:0),0),reasoning_chars:resp.reasoning_chars||0,raw:String(assistantText||'').slice(0,60000)};
    meta.attempts.push(att);
    saveMeta(meta);

    if(!blocks.length){
      setStage(meta,'selfhealing',0.55,'no patch block parsed (round '+round+')');
      const example=[
        '你没有输出任何可解析的 '+MK('PATCH')+' 块。',
        '不要使用 markdown 代码围栏，不要输出 unified diff（@@ 行、--- / +++ 行），只输出下面的纯文本协议：',
        '',
        'PLAN: 一到八行中文说明',
        '',
        MK('PATCH')+' frontend/js/tiger.js',
        MK('SEARCH'),
        '原文片段（与文件逐字一致，且在文件中只出现一次）',
        MK('REPLACE'),
        '替换后的内容',
        MK('SEARCH'),
        '同一文件里的第二处原文',
        MK('REPLACE'),
        '第二处替换后的内容',
        MK('END'),
        '',
        '注意：一个 '+MK('PATCH')+' 块里可以有多组 '+MK('SEARCH')+'/'+MK('REPLACE')+'；',
        '标记必须独占一行、逐字如上（三个小于号 + 单词 + 两个大于号）；路径相对仓库根。',
      ].join('\n');
      messages.push({role:'assistant',content:assistantText});
      messages.push({role:'user',content:example});
      continue;
    }
    const badApply=applied.filter((a)=>!a.ok);
    if(badApply.length){
      setStage(meta,'selfhealing',0.6,'patch apply failed: '+badApply.map((b)=>b.path+' '+b.err).join('; '));
      messages.push({role:'assistant',content:assistantText});
      messages.push({role:'user',content:'补丁应用失败：\n'+badApply.map((b)=>'- '+b.path+': '+b.err).join('\n')+'\n请修正后重新输出完整补丁块（SEARCH 必须与原文逐字一致且只出现一次）。'});
      continue;
    }

    // 4. checking
    setStage(meta,'checking',0.75,'node --check on changed files');
    const changed=Array.from(new Set(applied.filter((a)=>a.ok).map((a)=>a.path)));
    checks=[];
    let syntaxOk=true;
    for(const rel of changed){
      if(!/\.(js|mjs)$/i.test(rel))continue;
      const dst=join(outDir,rel);
      mkdirSync(dirname(dst),{recursive:true});
      writeFileSync(dst,work[rel]);
      const res=await nodeCheck(dst);
      checks.push({path:rel,ok:res.ok,output:res.output});
      if(!res.ok)syntaxOk=false;
    }
    att.check={ok:syntaxOk,output:checks.filter((c)=>!c.ok).map((c)=>c.output).join('\n')};
    saveMeta(meta);
    if(!syntaxOk){
      setStage(meta,'selfhealing',0.8,'syntax gate failed (round '+round+')');
      messages.push({role:'assistant',content:assistantText});
      messages.push({role:'user',content:'node --check 失败：\n'+checks.filter((c)=>!c.ok).map((c)=>'- '+c.path+':\n'+c.output).join('\n')+'\n请修复语法后重新输出完整补丁块。'});
      continue;
    }

    // write all changed files to overlay
    for(const rel of changed){
      const dst=join(outDir,rel);
      mkdirSync(dirname(dst),{recursive:true});
      writeFileSync(dst,work[rel]);
    }
    meta.files=Array.from(new Set([...(meta.files||[]),...changed]));
    break;
  }

  const lastAtt=meta.attempts[meta.attempts.length-1];
  const okFiles=(meta.files||[]);
  if(!okFiles.length){
    meta.status='failed';
    meta.error='no patch applied after '+round+' round(s)'+(lastAtt&&lastAtt.check&&lastAtt.check.output?': '+String(lastAtt.check.output).slice(0,400):'');
    meta.finishedAt=nowIso();
    log(meta,'failed: '+meta.error);
    audit('evolve_failed',{genId:meta.genId,error:meta.error});
    return;
  }

  // 6. diffing
  setStage(meta,'diffing',0.9,'building unified diff');
  const diffs=[];
  const fileStats=[];
  for(const rel of okFiles){
    const orig=join(ROOT,rel);
    const overlay=join(outDir,rel);
    if(!existsSync(overlay))continue;
    const added=!existsSync(orig);
    const origText=added?'':readFileSync(orig,'utf8');
    const newText=readFileSync(overlay,'utf8');
    let d;
    if(added){
      const lines=newText.split('\n');
      d={diff:['--- /dev/null','+++ b/'+rel,'@@ -0,0 +1,'+lines.length+' @@'].concat(lines.map((l)=>'+'+l)).join('\n'),added:lines.length,removed:0};
    }else{
      d=await runDiff(orig,overlay,rel);
      if(!d.diff&&String(origText)!==String(newText))d=synthDiff(origText,newText,rel);
    }
    diffs.push(d.diff);
    fileStats.push({path:rel,added:d.added,removed:d.removed,newFile:added});
  }
  meta.diff=diffs.join('\n');
  meta.fileStats=fileStats;
  meta.status='done';
  meta.progress=1;
  meta.finishedAt=nowIso();
  meta.previewUrl='/frontend/evo/'+meta.genId+'/tiger.html';
  meta.baseUrl='/frontend/evo/'+(meta.parent||'base')+'/tiger.html';
  log(meta,'done');
  audit('evolve_done',{genId:meta.genId,assetId:meta.assetId,issueId:meta.issueId,files:okFiles});
}

// ---- http helpers ----
function sendJson(res,code,obj){
  const body=JSON.stringify(obj);
  res.writeHead(code,{
    'Content-Type':'application/json; charset=utf-8',
    'Cache-Control':'no-store',
    'Content-Length':Buffer.byteLength(body),
  });
  res.end(body);
}
function readBody(req){
  return new Promise((resolve,reject)=>{
    const chunks=[];
    req.on('data',(c)=>chunks.push(c));
    req.on('end',()=>resolve(Buffer.concat(chunks)));
    req.on('error',reject);
  });
}
async function readJsonBody(req){
  const raw=await readBody(req);
  if(!raw.length)return {};
  return JSON.parse(raw.toString('utf8'));
}

function genSummary(m){
  const out={};
  for(const k of Object.keys(m)){
    if(k==='diff'||k==='attempts')continue;
    out[k]=m[k];
  }
  out.attempts=(m.attempts||[]).map((a)=>({n:a.n,latency_ms:a.latency_ms,finish_reason:a.finish_reason,usage:a.usage,applied:a.applied,check:a.check?{ok:a.check.ok}:null}));
  return out;
}

async function buildState(){
  const plan=loadPlan();
  const metas=allMetas();
  const scores=readJson(SCORES_FILE,[]);
  const ie=readJson(IE_FILE,null);
  return {
    plan:{
      vision:plan.vision||null,
      dimensions:plan.dimensions||null,
      mechanism:plan.mechanism||null,
      evolution_page:plan.evolution_page||null,
      ie_bridge:plan.ie_bridge||null,
      scoring:plan.scoring||null,
    },
    assets:assetList(plan).map((a)=>({id:a.id,name:a.name,summary:a.summary,files:a.files||[],roadmap:a.roadmap||[],issues:a.issues||[]})),
    generations:metas.map(genSummary),
    scores:Array.isArray(scores)?scores:[],
    ie:ie?{snapshot:ie.snapshot,at:ie.at}:null,
    queue:{running:runningGenId,waiting:waiting.slice()},
    live:metas.filter((m)=>m.promoted).map((m)=>({genId:m.genId,assetId:m.assetId,at:m.promoted.at})),
  };
}

function pickIssue(plan,assetId,issueId){
  const asset=findAsset(plan,assetId);
  if(!asset)return {error:'asset not found: '+assetId};
  const issues=asset.issues||[];
  const metas=allMetas().filter((m)=>m.assetId===assetId&&m.status==='done').map((m)=>m.issueId);
  let issue=null;
  if(issueId){
    issue=issues.find((i)=>i&&i.id===issueId)||null;
    if(!issue)return {error:'issue not found: '+issueId};
  }else{
    for(const r of (asset.roadmap||[])){
      if(!r||!r.issue)continue;
      if(metas.includes(r.issue))continue;
      const found=issues.find((i)=>i&&i.id===r.issue);
      if(found){issue=found;break;}
    }
    if(!issue)issue=issues.find((i)=>i&&!metas.includes(i.id))||issues[0]||null;
    if(!issue)return {error:'no issue available for asset '+assetId};
  }
  return {asset,issue};
}

export async function handleEvolution(req,res,pathname,url){
  if(!pathname.startsWith('/api/evolution/'))return false;
  const seg=pathname.replace(/^\/api\/evolution\/?/,'').replace(/\/+$/,'');
  try{
    if(seg==='state'&&req.method==='GET'){
      sendJson(res,200,await buildState());
      return true;
    }
    if(seg==='evolve'&&req.method==='POST'){
      const body=await readJsonBody(req);
      const assetId=String(body.assetId||'');
      const picked=pickIssue(loadPlan(),assetId,body.issueId?String(body.issueId):null);
      if(picked.error){sendJson(res,404,{error:picked.error});return true;}
      const {asset,issue}=picked;
      const parent=body.parent&&String(body.parent)!=='base'?String(body.parent):(body.parent==='base'?'base':'base');
      if(parent!=='base'&&!loadMeta(parent)){sendJson(res,404,{error:'parent generation not found: '+parent});return true;}
      const genNum=allMetas().filter((m)=>m.assetId===assetId).length+1;
      const genId=assetId+'-g'+genNum+'-'+Date.now().toString(36);
      const meta={
        genId,
        assetId,
        issueId:issue.id,
        gen:genNum,
        parent,
        status:'queued',
        progress:0,
        stage_log:[{t:nowIso(),msg:'queued'}],
        attempts:[],
        files:[],
        diff:'',
        summary:'',
        issue,
        evidence:body.evidence||issue.evidence||null,
        notes:body.notes||'',
        previewUrl:'/frontend/evo/'+genId+'/tiger.html',
        baseUrl:'/frontend/evo/'+parent+'/tiger.html',
        createdAt:nowIso(),
        finishedAt:null,
      };
      saveMeta(meta);
      audit('evolve',{genId,assetId,issueId:issue.id,parent});
      enqueue(genId);
      sendJson(res,202,{genId,status:'queued',pollUrl:'/api/evolution/job?id='+encodeURIComponent(genId)});
      return true;
    }
    if(seg==='job'&&req.method==='GET'){
      const id=url.searchParams.get('id')||'';
      const m=loadMeta(id);
      if(!m){sendJson(res,404,{error:'generation not found: '+id});return true;}
      sendJson(res,200,genSummary(m));
      return true;
    }
    if(seg==='generation'&&req.method==='GET'){
      const id=url.searchParams.get('id')||'';
      const m=loadMeta(id);
      if(!m){sendJson(res,404,{error:'generation not found: '+id});return true;}
      const stats=m.fileStats||[];
      const files=(m.files||[]).map((rel)=>{
        const s=stats.find((x)=>x.path===rel);
        return {path:rel,added:s?s.added:0,removed:s?s.removed:0};
      });
      sendJson(res,200,{...m,files});
      return true;
    }
    if(seg==='promote'&&req.method==='POST'){
      const body=await readJsonBody(req);
      const id=String(body.genId||'');
      const m=loadMeta(id);
      if(!m){sendJson(res,404,{error:'generation not found: '+id});return true;}
      if(m.status!=='done'){sendJson(res,409,{error:'generation not done: '+m.status});return true;}
      const files=m.files||[];
      if(!files.length){sendJson(res,409,{error:'generation has no files'});return true;}
      const ts=Date.now().toString(36);
      const backupDir=join(BACKUP_ROOT,ts);
      const promoted=[];
      for(const rel of files){
        const r=safeRel(rel);
        if(!r){sendJson(res,400,{error:'illegal path: '+rel});return true;}
        const src=join(genDir(id),'files',r);
        const dst=join(ROOT,r);
        if(!within(ROOT,dst)||!within(EVO_DIR,src)){sendJson(res,400,{error:'path outside sandbox: '+rel});return true;}
        if(!existsSync(src)){sendJson(res,409,{error:'overlay file missing: '+rel});return true;}
        const bak=join(backupDir,r);
        mkdirSync(dirname(bak),{recursive:true});
        if(existsSync(dst))copyFileSync(dst,bak);
        else writeFileSync(bak,'');
        mkdirSync(dirname(dst),{recursive:true});
        copyFileSync(src,dst);
        promoted.push(r);
      }
      m.promoted={at:nowIso(),backupDir};
      saveMeta(m);
      audit('promote',{genId:id,backupDir,promoted});
      sendJson(res,200,{ok:true,promoted,backupDir:relative(EVO_DIR,backupDir)});
      return true;
    }
    if(seg==='rollback'&&req.method==='POST'){
      const body=await readJsonBody(req);
      const id=String(body.genId||'');
      const m=loadMeta(id);
      if(!m){sendJson(res,404,{error:'generation not found: '+id});return true;}
      const restored=[];
      const bd=m.promoted&&m.promoted.backupDir;
      if(bd&&existsSync(bd)){
        for(const rel of (m.files||[])){
          const r=safeRel(rel);
          if(!r)continue;
          const src=join(bd,r);
          const dst=join(ROOT,r);
          if(!within(ROOT,dst)||!within(bd,src))continue;
          if(existsSync(src)){
            mkdirSync(dirname(dst),{recursive:true});
            copyFileSync(src,dst);
            restored.push(r);
          }
        }
      }
      m.rolledBack={at:nowIso()};
      saveMeta(m);
      audit('rollback',{genId:id,restored,promoted:!!bd});
      sendJson(res,200,{ok:true,restored});
      return true;
    }
    if(seg==='score'&&req.method==='POST'){
      const body=await readJsonBody(req);
      const id=String(body.genId||'');
      const m=loadMeta(id);
      if(!m){sendJson(res,404,{error:'generation not found: '+id});return true;}
      const entry={
        genId:id,
        assetId:m.assetId,
        issueId:m.issueId,
        by:body.by||'unknown',
        scores:body.scores||{},
        total:typeof body.total==='number'?body.total:null,
        verdict:body.verdict||'',
        comment:body.comment||'',
        at:nowIso(),
      };
      const scores=readJson(SCORES_FILE,[]);
      const arr=Array.isArray(scores)?scores:[];
      arr.push(entry);
      writeJson(SCORES_FILE,arr);
      m.score=entry;
      saveMeta(m);
      audit('score',{genId:id,by:entry.by,total:entry.total,verdict:entry.verdict});
      sendJson(res,200,{ok:true});
      return true;
    }
    if(seg==='ie/snapshot'){
      if(req.method==='POST'){
        const body=await readJsonBody(req);
        const rec={snapshot:body.snapshot!==undefined?body.snapshot:null,at:nowIso()};
        writeJson(IE_FILE,rec);
        audit('ie_snapshot',{bytes:JSON.stringify(rec.snapshot||'').length});
        sendJson(res,200,{ok:true,at:rec.at});
        return true;
      }
      if(req.method==='GET'){
        const rec=readJson(IE_FILE,null);
        sendJson(res,200,rec?{snapshot:rec.snapshot,at:rec.at}:{snapshot:null,at:null});
        return true;
      }
    }
    sendJson(res,404,{error:'unknown evolution route: '+pathname});
    return true;
  }catch(e){
    const msg=String((e&&e.message)||e);
    try{audit('api_error',{pathname,error:msg});}catch{}
    sendJson(res,/json/i.test(String(e))||e instanceof SyntaxError?400:500,{error:msg});
    return true;
  }
}

export function resolveEvoPath(pathname){
  if(typeof pathname!=='string')return null;
  const m=/^\/frontend\/evo\/([A-Za-z0-9_-]+)\/(.*)$/.exec(pathname);
  if(!m)return null;
  const genId=m[1];
  let rel=m[2]||'';
  rel=(!rel||rel==='/')?'tiger.html':String(rel).replace(/^\/+/,'');
  rel='frontend/'+rel;
  rel=safeRel(rel);
  if(!rel)return null;
  const overlay=normalize(join(GEN_ROOT,genId,'files',rel));
  if(!within(GEN_ROOT,overlay))return null;
  // 不用 within(ROOT,...) 判定覆盖层可用性：macOS 上 /tmp 是 /private/tmp 的符号链接，
  // EVO_DIR 与 ROOT 可能分别解析为不同前缀，字符串级 within 会误判。
  // 只用 realpath 归一化后的 existsSync 判定覆盖层文件是否存在。
  let overlayUsable=false;
  if(genId!=='base'){
    try{
      const realOverlay=realpathSync(overlay);
      const realGenRoot=realpathSync(GEN_ROOT);
      overlayUsable=within(realGenRoot,realOverlay)&&statSync(realOverlay).isFile();
    }catch{overlayUsable=false;}
  }
  if(!overlayUsable){
    return {genId,rel,file:join(ROOT,rel)};
  }
  return {genId,rel,file:overlay};
}

## GREP tools/static-server.mjs /evolution|evo|let p=|import/
4: import {createServer} from 'http';
5: import {createReadStream,statSync} from 'fs';
6: import {extname,join,normalize} from 'path';
7: import {spawn} from 'child_process';
8: import {handleEvolution,resolveEvoPath} from './evolution-api.mjs';
10: const ROOT=normalize(join(new URL('.',import.meta.url).pathname,'..'));
164:   if(pathname.startsWith('/api/evolution/')){
167:   const evo=resolveEvoPath(pathname);
169:   if(evo)p=evo.file;
171:   if(!(evo||p.startsWith(ROOT))){res.writeHead(403);res.end();return;}

# 上一轮监工验收结果（原样回传，请据此修复，只输出需要的块）
检查命令: node --check tools/evolution-api.mjs && node --check tools/static-server.mjs && node artifacts/qwen4-evolution/acceptance/test_backend.mjs
退出码: 1
输出(末尾):
/tiger.html
PASS 目录穿越被拒
PASS 原静态路由仍工作
PASS 原 /api/llm/status 仍工作
PASS 未知资产 404
PASS evolve 返回 202 + genId
FAIL 进化任务完成 status=done (实际 failed no patch applied after 3 round(s): [stdin]:122
<<<END>>>
^^

SyntaxError: Unexpected token '<<'
    at checkSyntax (node:internal/main/check_syntax:74:5)
    at node:internal/main/check_syntax:45:5
    at Socket.<anonymous> (node:internal/process/execution:237:5)
    at Socket.emit (node:events:530:35)
    at endReadableNT (node:internal/streams/readable:1698:12)
    at process.processTicksAndRejections (node:internal/process/task_)
  job 诊断: {"stage_log":[{"t":"2026-12-11T17:24:12.564Z","msg":"queued"},{"t":"2026-12-11T17:24:12.565Z","msg":"reading source files"},{"t":"2026-12-11T17:24:12.565Z","msg":"read 1 file(s)"},{"t":"2026-12-11T17:24:12.566Z","msg":"asking Qwen4 for a patch"},{"t":"2026-12-11T17:24:12.576Z","msg":"node --check on changed files"},{"t":"2026-12-11T17:24:12.613Z","msg":"syntax gate failed (round 1)"},{"t":"2026-12-11T17:24:12.615Z","msg":"node --check on changed files"},{"t":"2026-12-11T17:24:12.646Z","msg":"syntax gate failed (round 2)"},{"t":"2026-12-11T17:24:12.648Z","msg":"node --check on changed files"},{"t":"2026-12-11T17:24:12.680Z","msg":"syntax gate failed (round 3)"},{"t":"2026-12-11T17:24:12.680Z","msg":"failed: no patch applied after 3 round(s): [stdin]:122\n<<<END>>>\n^^\n\nSyntaxError: Unexpected token '<<'\n    at checkSyntax (node:internal/main/check_syntax:74:5)\n    at node:internal/main/check_syntax:45:5\n    at Socket.<anonymous> (node:internal/process/execution:237:5)\n    at Socket.emit (node:events:530:35)\n    at endReadableNT (node:internal/streams/readable:1698:12)\n    at process.processTicksAndRejections (node:internal/process/task_"}],"attempts":[{"applied":[{"path":"frontend/js/tiger.js","ok":true}],"check":{"ok":false}},{"applied":[{"path":"frontend/js/tiger.js","ok":true}],"check":{"ok":false}},{"applied":[{"path":"frontend/js/tiger.js","ok":true}],"check":{"ok":false}}]}
FAIL generation diff 含补丁
FAIL generation files 列出改动文件
PASS 候选代覆盖层返回改后文件
PASS 候选代未改文件回落原文件
PASS 预览阶段原文件未改动
FAIL 语法闸门触发自修复后成功 (attempts=3, status=failed)
FAIL 一个 PATCH 块内多组 SEARCH/REPLACE 全部应用 (status=failed no patch applied after 3 round(s): [stdin]:745
<<<END>>>
^^

SyntaxError: Unexpected token '<<'
    at checkSyntax (node:internal/main/check_syntax:74:5)
    at node:internal/main/check_syntax:45:5
    at Socket.<anonymous> (node:internal/process/execution:237:5)
    at Socket.emit (node:events:530:35)
    at endReadableNT (node:internal/streams/readable:1698:12)
    at process.processTicksAndRejections (node:internal/process/task_)
PASS 每轮 attempts[].raw 保存 Qwen4 原始输出（审计用）
PASS 每轮 attempts[].reasoning_chars 记录推理长度
FAIL PATCH 头之后每组 SEARCH/REPLACE 各自以 END 结尾（真实 Qwen4 的写法）也全部应用 (status=failed no patch applied after 3 round(s): [stdin]:745
<<<END>>>
^^

SyntaxError: Unexpected token '<<'
    at checkSyntax (node:internal/main/check_syntax:74:5)
    at node:internal/main/check_syntax:45:5
    at Socket.<anonymous> (node:internal/process/execution:237:5)
    at Socket.emit (node:events:530:35)
    at endReadableNT (node:internal/streams/readable:1698:12)
    at process.processTicksAndRejections (node:internal/process/task_)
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


9 项失败

