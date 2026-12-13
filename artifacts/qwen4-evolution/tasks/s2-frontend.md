# 阶段 S2：engine.html 的 Evolution 子页面（按你自己设计的 evolution_page / ie_bridge 落地）

后端已就绪（tools/evolution-api.mjs，同源）：
- GET /api/evolution/state → {plan:{vision,dimensions:[{id,name,fitness}],mechanism,evolution_page,ie_bridge,scoring:{by,items:[{name,weight}],pass_line}}, assets:[{id,name,summary,files,roadmap:[{gen,issue,why_first,acceptance}],issues:[{id,dimension,title,evidence:{file,function,quote},why_wrong,goal,change:{file,function,approach},visible_effect,priority,risk}]}], generations:[{genId,assetId,issueId,gen,parent,status,progress,files,previewUrl,baseUrl,createdAt,finishedAt,error,promoted,rolledBack,score}], scores:[...], ie:{snapshot,at}|null, queue:{running,waiting}, live:[{genId,assetId,at}]}
- POST /api/evolution/evolve {assetId, issueId?, parent?, notes?, evidence?} → 202 {genId,status,pollUrl}
- GET /api/evolution/job?id= → {genId,status,progress,stage_log:[{t,msg}],attempts:[...],previewUrl,error}
- GET /api/evolution/generation?id= → 完整 meta 含 diff(unified diff 文本)、files:[{path,added,removed}]、summary(Qwen4 的 PLAN)、issue
- POST /api/evolution/promote {genId} → {ok,promoted,backupDir}；POST /api/evolution/rollback {genId} → {ok,restored}
- POST /api/evolution/ie/snapshot {snapshot}；GET 同路径
- 覆盖层预览：/frontend/evo/<genId>/tiger.html（候选），/frontend/evo/base/tiger.html（基线）。都是同源，可以 iframe.contentDocument.querySelector('[data-preset=follow]').click() 切随虎视角。

## 文件（只能写这些）
1. 新建 `frontend/js/evolution/evolution.js`（ES module，无第三方库）：导出 `mountEvolution(root)`，并创建 `window.EvoBus`（极简事件总线：on(type,fn) / off / emit(type,payload) / state 对象 {ie:最新快照, ieAt, selectedAsset, selectedGen}）。
2. 新建 `frontend/css/evolution.css`：水墨纸本风格，沿用 engine.html 的变量与细边框方角按钮；diff 新增行 bamboo 绿底、删除行 cinnabar 淡底，等宽字体。
3. 修改 `frontend/engine.html`（PATCH）：
   a. `<head>` 里追加 `<link rel="stylesheet" href="css/evolution.css" />`。
   b. 在 `</header>` 之后插入子页面导航 `<nav class="subnav" id="subnav">`，含两个按钮 `<button data-view="engine">能力图谱 · Interactive Engine</button>` 与 `<button data-view="evolution">Evolution · 演化</button>`；随后用 `<section id="view-engine">` 包住原有全部内容（从「四问」h2 到 iframe#stageFrame 为止），再追加 `<section id="view-evolution" hidden></section>`。
   c. 原有 `<script type="module">` 中：import { mountEvolution } from "./js/evolution/evolution.js"；实现 hash 路由（#evolution ↔ #engine，默认 engine，点 subnav 切换并更新 location.hash，激活按钮加 class on）；首次进入 evolution 时调用 mountEvolution($("view-evolution"))；在 `ch.onmessage` 里收到 state 时额外 `window.EvoBus?.emit("ie:state", e.data.state)`（双向联动的 IE→Evolution 方向）；订阅 `EvoBus.on("evo:promoted"| "evo:rolledback", ...)`：在 header 的 .link 区显示「画境世代：<genId 或 base>」标签（id="evoLive"），若 iframe#stageFrame 已嵌入则 reload 它，并 `send({type:"decide"})` 让引擎按新资产重新决策（Evolution→IE 方向）。注意 EvoBus 由 evolution.js 在模块加载时就创建（不是 mount 时），这样 engine 视图也能用。
4. 新建 `frontend/js/evolution/stageLink.js` 并在 `frontend/tiger.html` 的 main.js script 标签后追加 `<script type="module" src="js/evolution/stageLink.js"></script>`：监听 BroadcastChannel("evolution-bus")，收到 {type:"gen.promoted"|"gen.rolledback"} 时在页面右下角显示水墨提示条「Qwen4 演化已晋升/回滚：<资产> <genId>，1.5 秒后重载画境」，然后 location.reload()。只在非 /evo/ 路径下（即正式画境）重载。

## Evolution 子页面必须包含（id 是验收硬约束）
- `#evo-vision`：plan.vision 原文 + 6 个维度（dimensions 名称与 fitness）。
- `#evo-assets`：9 个资产卡片按钮（data-asset=<id>，显示名称、诊断条数、已完成世代数），点击选中。
- `#evo-issues`：选中资产的全部诊断卡（每卡 class="evo-issue" data-issue=<id>，显示维度标签(中文)、标题、证据 file·function + quote(code)、why_wrong、goal、change.approach、visible_effect、priority；在 roadmap 中的 gen 序号与 acceptance）；每卡一个按钮 `button[data-evolve=<issueId>]`「让 Qwen4 进化这一条」。
- `#evo-job`：进化任务进度（status、进度条、stage_log 滚动，attempts 轮次/耗时/finish_reason/每个补丁块是否应用成功/语法检查输出）。点进化按钮后 POST evolve（evidence 带上 EvoBus.state.ie 截断版），每 2.5 秒轮询 job 直到 done/failed；完成后自动选中该代并加载 diff。
- `#evo-lineage`：世代谱系，按资产分组列出所有 generations（genId、issue、状态、父代、创建时间、是否已晋升/回滚、评分），每行可点击选中（data-gen=<genId>）。
- `#evo-compare`：并排两个 iframe `#evoStageA`（基线：选中代的 baseUrl，缺省 /frontend/evo/base/tiger.html）与 `#evoStageB`（候选：previewUrl），默认不加载（WebGL 很重），点 `#evoLoadCompare`「加载并排对比」才设置 src；工具栏 `[data-sync-preset=panorama|follow|stream]` 同时点击两个 iframe 内对应 `[data-preset=...]` 按钮（iframe 还没加载完要提示），`#evoReloadCompare` 同时重载。
- `#evo-diff`：选中代的 Qwen4 PLAN(summary)、文件列表(+added/-removed)、着色的 unified diff（逐行渲染，以 + / - / @@ 开头分别着色；用 textContent 防注入）。
- `#evo-actions`：`#evoPromote`「晋升到正式画境」（confirm 二次确认）与 `#evoRollback`「回滚」。成功后：EvoBus.emit("evo:promoted"/"evo:rolledback", {genId, assetId})，并在 BroadcastChannel("evolution-bus") 广播 {type:"gen.promoted"/"gen.rolledback", genId, assetId}，然后刷新 state。
- `#evo-score`：评分面板，展示 plan.scoring.items(权重) 与 pass_line，以及 state.scores 中与选中代对应的 AIDriveAI 评分（by、total、verdict、各分项、comment）；没有评分时显示「待 AIDriveAI 评分」。
- `#evo-ie`：Interactive Engine 联动面板：实时显示 EvoBus.state.ie 的 clock/shichen/weather.label/actors(tiger,tigerPrey,mother)/needs/brain.model/log 最近 6 条；显示「最近一次同步到后端：时间」——每 15 秒最多一次把最新快照 POST 到 /api/evolution/ie/snapshot；还要显示 Evolution→IE 方向已发出的通知列表（promoted/rolledback/decide 请求）。没收到 IE 状态时提示「打开画境或在能力图谱页嵌入画境后，这里会实时显示 Interactive Engine 状态」。
- 所有网络错误要在页面上显示出来（不要吞），不能有假数据、假进度。

## 监工提示（来自 S1 经验，每轮有效）
- 你的输出由监工按 `<<<END>>>` 截取，所以 evolution.js 源码里不要出现字面量 `<<<`/`>>>` 协议标记。
- 本机 node --check 对 .js 有 bug，监工用 `node --input-type=module --check < 文件` 校验。
- 思考请简短（≤3000 token），把 token 留给代码；evolution.js 控制在 ~550 行以内，CSS ~150 行以内。engine.html 用 PATCH，不要整体重写。
