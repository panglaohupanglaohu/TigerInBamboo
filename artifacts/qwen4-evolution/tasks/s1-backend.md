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
