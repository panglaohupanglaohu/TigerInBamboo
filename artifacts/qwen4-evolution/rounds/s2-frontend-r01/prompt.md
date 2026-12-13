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


# 允许写入的路径
frontend/css/evolution.css
frontend/engine.html
frontend/js/evolution/evolution.js
frontend/js/evolution/stageLink.js
frontend/tiger.html

# 当前相关代码（每轮从磁盘重新读取）

## FILE frontend/engine.html（全文）
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Interactive Engine · 能力图谱</title>
  <link rel="stylesheet" href="css/style.css" />
  <style>
    body { min-height: 100vh; background: var(--paper); line-height: 1.7; font-variant-numeric: tabular-nums; }
    .wrap { max-width: 1180px; margin: 0 auto; padding: 36px 28px 80px; }
    header.top { display: grid; grid-template-columns: 1fr auto; gap: 24px; align-items: end; border-bottom: 1px solid rgba(43,38,32,.4); padding-bottom: 20px; }
    h1 { font-size: 40px; font-weight: 600; letter-spacing: .02em; line-height: 1.15; text-wrap: balance; }
    .lede { margin-top: 10px; max-width: 46em; color: var(--ink-soft); font-size: 15px; }
    .lede b { color: var(--ink); font-weight: 600; }
    .link { display: grid; gap: 8px; justify-items: end; font-size: 13px; }
    .pill { display: inline-flex; align-items: center; gap: 7px; border: 1px solid rgba(43,38,32,.4); padding: 3px 10px; white-space: nowrap; }
    .pill i { width: 8px; height: 8px; border-radius: 50%; background: #9a927c; }
    .pill.on i { background: var(--bamboo); } .pill.busy i { background: var(--gold); animation: p .9s ease-in-out infinite; }
    @keyframes p { 50% { opacity: .3; } }
    .btns { display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }
    button, a.btn { font: inherit; font-size: 13px; color: var(--ink); background: transparent; border: 1px solid rgba(43,38,32,.45); padding: 4px 11px; cursor: pointer; text-decoration: none; }
    button:hover, a.btn:hover { background: rgba(43,38,32,.08); }
    button.on { background: var(--ink); color: var(--paper); }
    button:disabled { opacity: .45; cursor: default; }
    h2 { font-size: 20px; font-weight: 600; margin: 44px 0 14px; display: flex; align-items: baseline; gap: 12px; }
    h2 small { font-size: 13px; font-weight: 400; color: var(--ink-soft); }
    .four { display: grid; grid-template-columns: repeat(4, 1fr); border: 1px solid rgba(43,38,32,.35); }
    .four div { padding: 14px 16px; border-right: 1px solid rgba(43,38,32,.2); }
    .four div:last-child { border-right: 0; }
    .four strong { display: block; font-size: 17px; margin-bottom: 4px; color: var(--cinnabar); font-weight: 600; }
    .four p { font-size: 13.5px; color: var(--ink-soft); }
    .loop { display: grid; grid-template-columns: repeat(5, 1fr); gap: 0; counter-reset: s; }
    .loop li { list-style: none; counter-increment: s; padding: 12px 14px 14px; border: 1px solid rgba(43,38,32,.35); border-right: 0; position: relative; transition: background .3s; }
    .loop li:last-child { border-right: 1px solid rgba(43,38,32,.35); }
    .loop li::before { content: counter(s); position: absolute; top: 10px; right: 12px; font-size: 12px; color: var(--ink-soft); }
    .loop li.live { background: rgba(169,139,79,.22); }
    .loop strong { font-size: 16px; font-weight: 600; display: block; margin-bottom: 3px; }
    .loop p { font-size: 13px; color: var(--ink-soft); }
    .clocks { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; }
    .clock { border: 1px solid rgba(43,38,32,.35); padding: 12px 14px; }
    .clock .t { display: flex; justify-content: space-between; align-items: baseline; }
    .clock .t b { font-size: 15px; font-weight: 600; } .clock .t span { font-size: 13px; color: var(--ink-soft); }
    .clock .v { font-size: 22px; margin: 2px 0 8px; letter-spacing: .03em; }
    .bar { height: 8px; border: 1px solid rgba(43,38,32,.35); position: relative; background: rgba(255,252,240,.5); }
    .bar i { position: absolute; inset: 0 auto 0 0; background: var(--ink); width: 0; }
    .bar.day { background: linear-gradient(90deg, #f3c092 0%, #e7d9b4 9%, #dfe6e2 32%, #e7d9b4 56%, #ee8a4e 65%, #2a3350 72%, #0f1630 85%, #2a3350 96%, #f3c092 100%); }
    .bar.day i { width: 2px !important; top: -4px; bottom: -4px; background: var(--cinnabar); }
    .domains { display: grid; grid-template-columns: repeat(2, 1fr); gap: 18px; }
    .domain { border: 1px solid rgba(43,38,32,.35); background: rgba(255,252,240,.35); display: grid; grid-template-columns: 54px 1fr; }
    .domain .g { writing-mode: vertical-rl; display: grid; place-items: center; font-size: 26px; font-weight: 600; border-right: 1px solid rgba(43,38,32,.25); color: var(--ink); background: rgba(221,208,174,.55); }
    .domain .c { padding: 13px 16px 14px; min-width: 0; }
    .domain h3 { font-size: 17px; font-weight: 600; display: flex; justify-content: space-between; gap: 10px; align-items: baseline; }
    .domain h3 span { font-size: 12.5px; font-weight: 400; color: var(--cinnabar); text-align: right; }
    .domain dl { display: grid; grid-template-columns: 4.6em 1fr; gap: 3px 10px; margin: 8px 0 10px; font-size: 13.5px; }
    .domain dt { color: var(--ink-soft); } .domain dd { margin: 0; }
    .acts { display: flex; flex-wrap: wrap; gap: 4px; }
    .acts code { font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 11.5px; padding: 1px 6px; border: 1px solid rgba(43,38,32,.3); background: rgba(236,226,200,.7); }
    .now { display: grid; grid-template-columns: 1.15fr 1fr; gap: 18px; align-items: start; }
    .box { border: 1px solid rgba(43,38,32,.35); padding: 12px 14px; min-width: 0; }
    .box h4 { font-size: 14px; font-weight: 600; margin-bottom: 6px; display: flex; justify-content: space-between; gap: 8px; }
    .box h4 span { font-weight: 400; color: var(--ink-soft); font-size: 12.5px; }
    pre { font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 12px; line-height: 1.6; white-space: pre-wrap; word-break: break-word; max-height: 250px; overflow: auto; }
    .narr { font-family: "Kaiti SC", "STKaiti", "KaiTi", serif; font-size: 19px; border-left: 3px solid var(--cinnabar); padding: 4px 12px; margin-bottom: 12px; }
    ul.v, ul.log { list-style: none; font-size: 13px; display: grid; gap: 2px; }
    ul.v li::before { content: "✓ "; color: var(--bamboo); } ul.v li.no { color: #8d4a3f; } ul.v li.no::before { content: "✗ "; color: inherit; }
    ul.log li { display: grid; grid-template-columns: 44px 44px 1fr; gap: 6px; } ul.log time, ul.log em { color: var(--ink-soft); font-style: normal; }
    .ctl { display: flex; flex-wrap: wrap; gap: 6px 18px; align-items: center; border: 1px solid rgba(43,38,32,.35); padding: 10px 14px; font-size: 13px; }
    .ctl span { color: var(--ink-soft); margin-right: 4px; }
    .ctl div { display: flex; gap: 5px; align-items: center; }
    .utils { display: grid; gap: 5px; } .utils .u { display: grid; grid-template-columns: 6em 1fr 3em; gap: 10px; align-items: center; font-size: 13px; } .utils b { font-weight: 400; text-align: right; }
    .note { font-size: 12.5px; color: var(--ink-soft); margin-top: 8px; }
    #stageFrame { width: 100%; height: 560px; border: 1px solid rgba(43,38,32,.4); display: none; margin-top: 14px; background: #ddd0ae; }
    .empty { color: var(--ink-soft); font-size: 13.5px; }
    @media (max-width: 900px) {
      header.top, .now { grid-template-columns: 1fr; } .link { justify-items: start; } .btns { justify-content: flex-start; }
      .four, .loop, .clocks, .domains { grid-template-columns: 1fr; }
      .four div, .loop li { border-right: 1px solid rgba(43,38,32,.35); border-bottom: 0; } .four div { border-right: 0; border-bottom: 1px solid rgba(43,38,32,.2); }
      h1 { font-size: 30px; }
    }
  </style>
</head>
<body>
<div class="wrap">
  <header class="top">
    <div>
      <h1>Interactive Engine</h1>
      <p class="lede">《竹虎溪涧图》的环境与生态交互决策器。画里<b>有什么、在哪里、怎么动、何时发生</b>，都由它定夺。每一次决策的算力只来自<b>本机的 Qwen4</b>（同源代理 → 127.0.0.1:8081），不调用任何外部模型；本机模型不应时，由纯规则的「本能」代行。</p>
    </div>
    <div class="link">
      <span class="pill" id="pill"><i></i><span id="pillText">未接入画境</span></span>
      <div class="btns">
        <a class="btn" href="tiger.html" target="_blank" rel="noopener">打开画境 ↗</a>
        <button type="button" id="embed">在此页嵌入画境</button>
      </div>
    </div>
  </header>

  <h2>四问 <small>引擎对每个域都要回答这四件事</small></h2>
  <div class="four">
    <div><strong>有什么</strong><p>画中此刻存在哪些天象、草木、鸟鱼，各有多少、处在生命的哪个阶段。</p></div>
    <div><strong>在哪里</strong><p>新生之物落在何处才合情理：笋随鞭根，苇傍宽水，鱼守深潭，鸡栖林缘。</p></div>
    <div><strong>怎么动</strong><p>参数如何过渡、形体如何生长与凋零、生灵如何游走与受惊。</p></div>
    <div><strong>何时发生</strong><p>三只钟各走各的：天气十分钟一换，一代生命十五分钟，一昼夜二十分钟。</p></div>
  </div>

  <h2>决策回路 <small>每 60 秒一轮；天气到期时立即加一轮</small></h2>
  <ol class="loop" id="loop"></ol>

  <h2>三只钟 <small id="clockNote">接入画境后实时走动</small></h2>
  <div class="clocks">
    <div class="clock"><div class="t"><b>天气</b><span>每 10 分钟一换</span></div><div class="v" id="cWeather">—</div><div class="bar"><i id="bWeather"></i></div></div>
    <div class="clock"><div class="t"><b>昼夜</b><span>20 分钟一循环</span></div><div class="v" id="cDay">—</div><div class="bar day"><i id="bDay"></i></div></div>
    <div class="clock"><div class="t"><b>生态世代</b><span>一代 15 分钟</span></div><div class="v" id="cEco">—</div><div class="bar"><i id="bEco"></i></div></div>
  </div>

  <h2>六个域 <small>引擎管辖的全部范围与能拧的旋钮</small></h2>
  <div class="domains" id="domains"></div>

  <h2>生态模型 <small>参考的业界做法，以及在这幅画里怎么落地</small></h2>
  <div class="domains" id="practices"></div>
  <div class="box" style="margin-top:16px"><h4>此刻的需求与效用评分<span id="needMeta">接入画境后显示</span></h4><div id="utils" class="utils"></div></div>

  <h2>此刻 <small>最近一次决策的来龙去脉</small></h2>
  <div class="ctl" id="ctl">
    <div><span>世界流速</span><button data-speed="1">×1</button><button data-speed="5">×5</button><button data-speed="20">×20</button></div>
    <div><span>拨日晷</span><button data-hour="6.1">日出</button><button data-hour="12">正午</button><button data-hour="17.5">黄昏</button><button data-hour="23">子夜</button></div>
    <div><span>请愿</span><button data-act="decide">请决策</button><button data-act="weatherNow">提前换天</button></div>
  </div>
  <p class="note">这些按钮只是「请愿」：流速与日晷改的是钟；换成哪种天气、出多少笋、谁可繁殖，仍由引擎与本机 Qwen4 定夺。</p>
  <div class="now" style="margin-top:16px">
    <div>
      <div class="narr" id="narr">接入画境后，这里显示引擎写下的旁白。</div>
      <div class="box"><h4>交给 Qwen4 的世界快照<span id="briefMeta"></span></h4><pre id="brief" class="empty">尚无决策。</pre></div>
      <div class="box" style="margin-top:14px"><h4>Qwen4 交回的意图<span id="rawMeta"></span></h4><pre id="raw" class="empty">—</pre></div>
    </div>
    <div>
      <div class="box"><h4>规则层裁决<span id="vMeta"></span></h4><ul class="v" id="verdicts"><li class="empty" style="list-style:none">—</li></ul></div>
      <div class="box" style="margin-top:14px"><h4>事件志<span>时辰 · 来源</span></h4><ul class="log" id="log"></ul></div>
    </div>
  </div>
  <iframe id="stageFrame" title="竹虎溪涧图 · 画境"></iframe>
</div>

<script type="module">
  import { DOMAINS, LOOP, IE_CHANNEL, TIMING, PRACTICES } from "./js/interactive/manifest.js";
  const $ = (id) => document.getElementById(id);
  const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const SRC = { qwen4: "Qwen4", rule: "规则", world: "画中", user: "请愿", engine: "引擎", instinct: "本能" };

  $("loop").innerHTML = LOOP.map((s) => `<li data-step="${s.id}"><strong>${s.name}</strong><p>${s.text}</p></li>`).join("");
  $("domains").innerHTML = DOMAINS.map((d) => `
    <article class="domain">
      <div class="g">${d.glyph}</div>
      <div class="c">
        <h3>${d.name}<span data-live="${d.id}"></span></h3>
        <dl><dt>有什么</dt><dd>${d.what}</dd><dt>在哪里</dt><dd>${d.where}</dd><dt>怎么动</dt><dd>${d.how}</dd><dt>何时发生</dt><dd>${d.when}</dd></dl>
        <div class="acts">${d.actuators.map((a) => `<code>${a}</code>`).join("")}</div>
      </div>
    </article>`).join("");
  $("practices").innerHTML = PRACTICES.map((p) => `
    <article class="domain" style="grid-template-columns:1fr"><div class="c">
      <h3>${p.name}</h3>
      <dl><dt>出处</dt><dd>${p.from}</dd><dt>做法</dt><dd>${p.idea}</dd><dt>在此</dt><dd>${p.here}</dd></dl>
    </div></article>`).join("");
  const live = Object.fromEntries(DOMAINS.map((d) => [d.id, document.querySelector(`[data-live="${d.id}"]`)]));

  const ch = new BroadcastChannel(IE_CHANNEL);
  let lastSeen = 0, lastDecisionAt = -1, lastLogId = -1;
  const send = (cmd) => ch.postMessage({ type: "cmd", cmd });
  $("ctl").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.speed) send({ type: "timeScale", value: +b.dataset.speed });
    else if (b.dataset.hour) send({ type: "jump", hour: +b.dataset.hour });
    else if (b.dataset.act) send({ type: b.dataset.act });
  });
  $("embed").addEventListener("click", () => {
    const f = $("stageFrame");
    if (!f.src) f.src = "tiger.html";
    f.style.display = "block"; $("embed").disabled = true; $("embed").textContent = "画境已嵌入页尾";
    f.scrollIntoView({ behavior: "smooth", block: "center" });
  });

  function render(s) {
    lastSeen = performance.now();
    const br = s.brain;
    $("pill").className = "pill " + (br.pending ? "busy" : "on");
    $("pillText").textContent = br.pending ? "已接入 · Qwen4 思量中" : br.online === false ? "已接入 · Qwen4 未应，本能代行" : `已接入 · 本机 ${br.model}${br.lastMs ? " · " + (br.lastMs / 1000).toFixed(1) + "s" : ""}`;
    $("clockNote").textContent = `世界流速 ×${s.timeScale} · 已运行 ${mmss(s.t)}`;
    for (const b of document.querySelectorAll("[data-speed]")) b.classList.toggle("on", +b.dataset.speed === s.timeScale);
    for (const li of document.querySelectorAll("#loop li")) li.classList.toggle("live", br.pending ? li.dataset.step === "decide" : false);

    $("cWeather").textContent = `${s.weather.label} · 余 ${mmss(s.weather.left)}`;
    $("bWeather").style.width = `${(1 - s.weather.left / s.weather.period) * 100}%`;
    $("cDay").textContent = `${s.shichen} ${s.clock} · ${s.phase}`;
    $("bDay").style.left = `${s.dayProgress * 100}%`;
    const eco = (s.t % TIMING.ecologyCycle) / TIMING.ecologyCycle;
    $("cEco").textContent = `第 ${Math.floor(s.t / TIMING.ecologyCycle) + 1} 代 · ${Math.round(eco * 100)}%`;
    $("bEco").style.width = `${eco * 100}%`;

    const b = s.flora.bamboo, w = s.weather;
    live.weather.textContent = `${w.label} · 风 ${w.wind} 向 ${w.windDir}° · 云 ${w.cloud} · 降水 ${w.precip} · ${w.temp}℃`;
    live.light.textContent = `${s.sky.desc} · 日高 ${s.sky.sunEl} · 光照 ${s.sky.light}`;
    live.flora.textContent = `竹 ${s.flora.bambooTotal}/${s.flora.bambooCap}（笋${b.shoot} 幼${b.young} 成${b.mature} 老${b.old} 凋${b.wither}）· 苇 ${s.flora.reedTotal}/${s.flora.reedCap}`;
    live.fauna.textContent = `鱼 成${s.fish.adult} 幼${s.fish.fry}/${s.fish.cap} · 鸡 成${s.pheasant.adult} 雏${s.pheasant.chick}/${s.pheasant.cap}`;
    live.actors.textContent = `虎：${{ pheasant: "猎锦鸡", fish: "猎溪鱼", rest: "歇息" }[s.actors.tigerPrey]}（${s.actors.tiger || "巡游"}）· 母：${s.actors.mother}`;
    live.dialog.textContent = `语境已备 · 近事 ${Math.min(s.log.length, 3)} 条`;
    $("narr").textContent = s.narration;
    if (s.needs) {
      $("needMeta").textContent = `斑阑饱腹 ${Math.round(s.needs.tiger.value * 100)}%（${s.needs.tiger.text}）· 母亲饱腹 ${Math.round(s.needs.mother.value * 100)}%（${s.needs.mother.text}）· 容纳量 鱼 ${s.fish.K} / 鸡 ${s.pheasant.K}`;
      $("utils").replaceChildren(...s.utilities.map((u) => {
        const row = document.createElement("div"); row.className = "u";
        const n = document.createElement("span"); n.textContent = u.label;
        const bar = document.createElement("div"); bar.className = "bar"; const i = document.createElement("i"); i.style.width = `${u.score * 100}%`; bar.append(i);
        const v = document.createElement("b"); v.textContent = u.score.toFixed(2);
        row.append(n, bar, v); return row;
      }));
    }

    const d = s.decision;
    if (d && d.at !== lastDecisionAt) {
      lastDecisionAt = d.at;
      $("brief").className = ""; $("brief").textContent = d.brief || "—";
      $("briefMeta").textContent = `${d.clock} 发出`;
      $("raw").className = ""; $("raw").textContent = JSON.stringify(d.raw, null, 1);
      $("rawMeta").textContent = d.source === "qwen4" ? `本机 Qwen4 · ${(d.ms / 1000).toFixed(1)}s` : "本能（规则）";
      $("vMeta").textContent = `${d.verdicts.filter((v) => v.ok).length} 准 · ${d.verdicts.filter((v) => !v.ok).length} 驳`;
      $("verdicts").replaceChildren(...d.verdicts.map((v) => { const li = document.createElement("li"); if (!v.ok) li.className = "no"; li.textContent = `${v.item}：${v.text}`; return li; }));
    }
    const last = s.log.length ? s.log[s.log.length - 1].id : -1;
    if (last !== lastLogId) {
      lastLogId = last;
      $("log").replaceChildren(...[...s.log].reverse().map((e) => {
        const li = document.createElement("li");
        const t = document.createElement("time"); t.textContent = e.clock;
        const em = document.createElement("em"); em.textContent = SRC[e.src] ?? e.src;
        const sp = document.createElement("span"); sp.textContent = e.text;
        li.append(t, em, sp); return li;
      }));
    }
  }
  ch.onmessage = (e) => { if (e.data?.type === "state") render(e.data.state); };
  ch.postMessage({ type: "hello" });
  setInterval(() => {
    if (performance.now() - lastSeen > 4000) {
      $("pill").className = "pill"; $("pillText").textContent = "未接入画境";
      ch.postMessage({ type: "hello" });
    }
  }, 2000);
</script>
</body>
</html>

## GREP frontend/tiger.html /script|</body>/
87:   <script type="module" src="js/main.js"></script>
88: </body>