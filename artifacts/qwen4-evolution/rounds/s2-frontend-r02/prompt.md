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
  <link rel="stylesheet" href="css/evolution.css" />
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

  <nav class="subnav" id="subnav">
    <button type="button" data-view="engine" class="on">能力图谱 · Interactive Engine</button>
    <button type="button" data-view="evolution">Evolution · 演化</button>
  </nav>

  <section id="view-engine">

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

  </section>

  <section id="view-evolution" hidden></section>
</div>

<script type="module">
  import { DOMAINS, LOOP, IE_CHANNEL, TIMING, PRACTICES } from "./js/interactive/manifest.js";
  import { mountEvolution } from "./js/evolution/evolution.js";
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
  ch.onmessage = (e) => {
    if (e.data?.type === "state") { render(e.data.state); window.EvoBus?.emit("ie:state", e.data.state); }
  };
  ch.postMessage({ type: "hello" });
  setInterval(() => {
    if (performance.now() - lastSeen > 4000) {
      $("pill").className = "pill"; $("pillText").textContent = "未接入画境";
      ch.postMessage({ type: "hello" });
    }
  }, 2000);

  // ---- 子页面路由：#engine ↔ #evolution ----
  const linkBox = document.querySelector("header.top .link");
  const evoLive = document.createElement("span");
  evoLive.className = "pill"; evoLive.id = "evoLive";
  const evoLiveDot = document.createElement("i");
  const evoLiveText = document.createElement("span");
  evoLiveText.textContent = "画境世代：base";
  evoLive.append(evoLiveDot, evoLiveText);
  linkBox.append(evoLive);

  let evoMounted = false;
  function setView(v) {
    const view = v === "evolution" ? "evolution" : "engine";
    $("view-engine").hidden = view !== "engine";
    $("view-evolution").hidden = view !== "evolution";
    for (const b of document.querySelectorAll("#subnav button")) b.classList.toggle("on", b.dataset.view === view);
    if (view === "evolution" && !evoMounted) {
      evoMounted = true;
      try { mountEvolution($("view-evolution")); }
      catch (err) { $("view-evolution").textContent = "Evolution 子页面挂载失败：" + (err && err.message ? err.message : err); }
    }
    if (location.hash !== "#" + view) history.replaceState(null, "", "#" + view);
  }
  $("subnav").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-view]"); if (!b) return;
    location.hash = b.dataset.view; setView(b.dataset.view);
  });
  window.addEventListener("hashchange", () => setView(location.hash.replace("#", "") || "engine"));
  setView(location.hash.replace("#", "") || "engine");

  // ---- Evolution → IE：晋升/回滚后刷新画境并请引擎重新决策 ----
  function onEvoGen(p, verb) {
    evoLiveText.textContent = `画境世代：${(p && p.genId) || "base"}（${verb}）`;
    evoLive.className = "pill on";
    const f = $("stageFrame");
    if (f.getAttribute("src")) {
      try { f.contentWindow.location.reload(); }
      catch { f.src = f.getAttribute("src"); }
      send({ type: "decide" });
    }
  }
  window.EvoBus?.on("evo:promoted", (p) => onEvoGen(p, "已晋升"));
  window.EvoBus?.on("evo:rolledback", (p) => onEvoGen(p, "已回滚"));
</script>
</body>
</html>

## GREP frontend/tiger.html /script|</body>/
87:   <script type="module" src="js/main.js"></script>
88: </body>
## FILE frontend/js/evolution/evolution.js（全文）
// Evolution 子页面 · 《竹虎溪涧图》自演化控制台
// 无第三方依赖；所有数据来自同源 /api/evolution/*，错误一律上屏，不造假数据。

const API = {
  state: "/api/evolution/state",
  evolve: "/api/evolution/evolve",
  job: "/api/evolution/job?id=",
  gen: "/api/evolution/generation?id=",
  promote: "/api/evolution/promote",
  rollback: "/api/evolution/rollback",
  ie: "/api/evolution/ie/snapshot"
};

const bus = {
  state: { ie: null, ieAt: 0, selectedAsset: null, selectedGen: null },
  _m: new Map(),
  on(type, fn) {
    if (!this._m.has(type)) this._m.set(type, new Set());
    this._m.get(type).add(fn);
    return () => this.off(type, fn);
  },
  off(type, fn) { const s = this._m.get(type); if (s) s.delete(fn); },
  emit(type, payload) {
    for (const fn of this._m.get(type) || []) {
      try { fn(payload); } catch (e) { console.error("[EvoBus]", type, e); }
    }
  }
};
window.EvoBus = bus;

let root = null, S = null, gen = null, bc = null;
let selAsset = null, selGen = null, job = null, jobTimer = 0;
let lastSync = 0, syncedAt = 0;
const notes = [];
const R = {};

const n = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const clear = (e) => { while (e.firstChild) e.removeChild(e.firstChild); };
const body = (id) => root.querySelector("#" + id);
const pct = (v) => { const x = Number(v); if (!isFinite(x)) return 0; return Math.max(0, Math.min(100, x <= 1 ? x * 100 : x)); };
const ts = (v) => (v ? new Date(v).toLocaleString("zh-CN", { hour12: false }) : "—");
const hhmmss = (v) => (v ? new Date(v).toLocaleTimeString("zh-CN", { hour12: false }) : "—");
const num = (v) => (v == null || !isFinite(Number(v)) ? "—" : String(Math.round(Number(v) * 1000) / 1000));

function errIn(sec, msg) {
  let b = sec.querySelector(":scope > .evo-err");
  if (!b) { b = n("div", "evo-err"); sec.append(b); }
  b.textContent = msg; b.hidden = false;
}
function clearErr(sec) { const b = sec.querySelector(":scope > .evo-err"); if (b) { b.hidden = true; b.textContent = ""; } }
function globalErr(msg) { const b = body("evo-err"); b.textContent = msg; b.hidden = false; }

async function api(path, opts) {
  const res = await fetch(path, opts);
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
  if (!res.ok) throw new Error(`${path} → HTTP ${res.status} ${res.statusText}${data && data.error ? " · " + data.error : ""}`);
  return data;
}
const post = (path, obj) => api(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(obj) });

const SKELETON = `
<div class="evo">
  <div id="evo-err" class="evo-err" hidden></div>
  <section id="evo-vision"><h2 class="evo-h">愿景与维度 <small>plan.vision · 六个维度的 fitness</small></h2><div class="evo-body" id="evo-vision-body"></div></section>
  <section id="evo-assets"><h2 class="evo-h">资产 <small>点击选中一个资产</small></h2><div class="evo-body evo-assets" id="evo-assets-body"></div></section>
  <section id="evo-issues"><h2 class="evo-h">诊断 <small>Qwen4 找到的问题与改法</small></h2><div class="evo-body" id="evo-issues-body"></div></section>
  <section id="evo-job"><h2 class="evo-h">进化任务 <small>POST /api/evolution/evolve</small></h2><div class="evo-body" id="evo-job-body"></div></section>
  <section id="evo-lineage"><h2 class="evo-h">世代谱系 <small>按资产分组</small></h2><div class="evo-body" id="evo-lineage-body"></div></section>
  <div class="evo-two">
    <section id="evo-diff"><h2 class="evo-h">补丁 <small>Qwen4 的 PLAN 与 unified diff</small></h2><div class="evo-body" id="evo-diff-body"></div></section>
    <section id="evo-score"><h2 class="evo-h">评分 <small>AIDriveAI</small></h2><div class="evo-body" id="evo-score-body"></div></section>
  </div>
  <section id="evo-compare"><h2 class="evo-h">并排对比 <small>基线 / 候选（WebGL 很重，手动加载）</small></h2><div class="evo-body" id="evo-compare-body"></div></section>
  <section id="evo-actions"><h2 class="evo-h">晋升与回滚 <small>写回正式画境</small></h2><div class="evo-body" id="evo-actions-body"></div></section>
  <section id="evo-ie"><h2 class="evo-h">Interactive Engine 联动 <small>IE ↔ Evolution</small></h2><div class="evo-body" id="evo-ie-body"></div></section>
</div>`;

export function mountEvolution(rootEl) {
  root = rootEl;
  root.innerHTML = SKELETON;
  buildCompare();
  buildActions();
  try { bc = new BroadcastChannel("evolution-bus"); } catch { bc = null; }
  bus.on("ie:state", (s) => { bus.state.ie = s; bus.state.ieAt = Date.now(); renderIE(); });
  setInterval(syncIE, 5000);
  refresh().catch((e) => globalErr("读取 /api/evolution/state 失败：" + e.message));
}

async function refresh() {
  S = await api(API.state);
  clearErr(body("evo-err"));
  if (!selAsset && S.assets?.length) selAsset = S.assets[0].id;
  bus.state.selectedAsset = selAsset;
  renderVision(); renderAssets(); renderIssues(); renderJob(); renderLineage(); renderScore(); renderActions(); renderCompareMeta(); renderIE();
  if (selGen) await loadGen(selGen, true);
}

function renderVision() {
  const sec = body("evo-vision-body"); clear(sec);
  const plan = S?.plan || {};
  sec.append(n("p", "evo-vision-text", plan.vision || "（后端未提供 plan.vision）"));
  const dims = n("div", "evo-dims");
  for (const d of plan.dimensions || []) {
    const c = n("div", "evo-dim");
    c.append(n("b", null, d.name || d.id), n("span", "evo-fit", "fitness " + num(d.fitness)));
    const bar = n("div", "evo-bar"); const i = n("i"); i.style.width = pct(d.fitness) + "%"; bar.append(i);
    c.append(bar); dims.append(c);
  }
  sec.append(dims);
  if (plan.mechanism) sec.append(n("p", "evo-note", "机制：" + plan.mechanism));
}

const assetOf = (id) => (S?.assets || []).find((a) => a.id === id) || null;
const gensOf = (id) => (S?.generations || []).filter((g) => g.assetId === id);

function renderAssets() {
  const sec = body("evo-assets-body"); clear(sec);
  const list = S?.assets || [];
  if (!list.length) { sec.append(n("p", "evo-empty", "后端未返回任何资产。")); return; }
  for (const a of list) {
    const gs = gensOf(a.id);
    const done = gs.filter((g) => g.status === "done" || g.status === "promoted").length;
    const card = n("button", "evo-asset" + (a.id === selAsset ? " on" : ""));
    card.type = "button"; card.dataset.asset = a.id;
    card.append(n("b", null, a.name || a.id), n("span", null, a.summary || ""));
    const meta = n("div", "evo-meta");
    meta.append(n("span", null, `诊断 ${(a.issues || []).length} 条`), n("span", null, `已完成世代 ${done}/${gs.length}`));
    card.append(meta);
    card.addEventListener("click", () => selectAsset(a.id));
    sec.append(card);
  }
}

function selectAsset(id) {
  selAsset = id; bus.state.selectedAsset = id;
  renderAssets(); renderIssues(); renderLineage();
}

function dimName(id) {
  const d = (S?.plan?.dimensions || []).find((x) => x.id === id);
  return d ? d.name : id;
}

function renderIssues() {
  const sec = body("evo-issues-body"); clear(sec);
  const a = assetOf(selAsset);
  if (!a) { sec.append(n("p", "evo-empty", "先选中一个资产。")); return; }
  const issues = a.issues || [];
  if (!issues.length) { sec.append(n("p", "evo-empty", "该资产暂无诊断。")); return; }
  for (const it of issues) {
    const card = n("article", "evo-issue");
    card.dataset.issue = it.id;
    const head = n("div", "evo-issue-h");
    head.append(n("span", "evo-tag", dimName(it.dimension)), n("b", null, it.title || it.id));
    card.append(head);
    const ev = it.evidence || {};
    const evBox = n("div", "evo-kv");
    evBox.append(n("span", null, "证据"), n("code", "evo-code", `${ev.file || "?"} · ${ev.function || "?"}`));
    if (ev.quote) { const q = n("pre", "evo-quote"); q.textContent = ev.quote; evBox.append(q); }
    card.append(evBox);
    const kv = n("dl", "evo-kv2");
    const row = (k, v) => { if (v == null || v === "") return; kv.append(n("dt", null, k), n("dd", null, String(v))); };
    row("为何错", it.why_wrong); row("目标", it.goal);
    row("改法", it.change?.approach); row("可见效果", it.visible_effect);
    row("优先级", it.priority); row("风险", it.risk);
    card.append(kv);
    const rm = (a.roadmap || []).find((r) => r.issue === it.id) || (a.roadmap || []).find((r) => r.issueId === it.id);
    if (rm) {
      const r = n("div", "evo-road");
      r.append(n("b", null, `路线图第 ${rm.gen} 代`), n("span", null, rm.why_first ? "为何先做：" + rm.why_first : ""), n("span", null, rm.acceptance ? "验收：" + rm.acceptance : ""));
      card.append(r);
    }
    const btn = n("button", null, "让 Qwen4 进化这一条");
    btn.type = "button"; btn.dataset.evolve = it.id;
    btn.addEventListener("click", () => startEvolve(it.id));
    card.append(btn);
    sec.append(card);
  }
}

function evidence() {
  const ie = bus.state.ie;
  if (!ie) return null;
  const out = {
    clock: ie.clock, shichen: ie.shichen, phase: ie.phase,
    weather: ie.weather ? { label: ie.weather.label, wind: ie.weather.wind, temp: ie.weather.temp } : null,
    actors: ie.actors || null, needs: ie.needs || null,
    brain: ie.brain ? { model: ie.brain.model, online: ie.brain.online, pending: ie.brain.pending } : null,
    at: bus.state.ieAt || null
  };
  let s = JSON.stringify(out);
  if (s.length > 3000) s = s.slice(0, 3000);
  try { return JSON.parse(s); } catch { return { truncated: s }; }
}

async function startEvolve(issueId) {
  const sec = root.querySelector("#evo-job");
  clearErr(sec);
  try {
    const r = await post(API.evolve, { assetId: selAsset, issueId, notes: "", evidence: evidence() });
    job = { genId: r.genId, status: r.status || "queued", progress: 0, stage_log: [], attempts: [] };
    renderJob();
    if (jobTimer) clearInterval(jobTimer);
    tick();
    jobTimer = setInterval(tick, 2500);
  } catch (e) { errIn(sec, "发起进化失败：" + e.message); }
}

async function tick() {
  if (!job?.genId) return;
  const sec = root.querySelector("#evo-job");
  try {
    const j = await api(API.job + encodeURIComponent(job.genId));
    job = Object.assign({}, job, j);
    renderJob();
    const st = String(j.status || "");
    if (st === "done" || st === "failed" || st === "error") {
      if (jobTimer) { clearInterval(jobTimer); jobTimer = 0; }
      try { await refresh(); } catch (e) { globalErr("刷新 state 失败：" + e.message); }
      if (st === "done") await selectGen(job.genId);
    }
  } catch (e) { errIn(sec, "轮询 job 失败：" + e.message); }
}

function renderJob() {
  const sec = body("evo-job-body"); clear(sec);
  if (!job) { sec.append(n("p", "evo-empty", "尚未发起进化任务。选中资产与诊断后，点「让 Qwen4 进化这一条」。")); return; }
  const head = n("div", "evo-job-head");
  head.append(n("b", null, job.genId), n("span", "evo-status " + (job.status === "done" ? "ok" : job.status === "failed" || job.status === "error" ? "no" : ""), "状态 " + (job.status || "—")), n("span", null, "进度 " + Math.round(pct(job.progress)) + "%"));
  sec.append(head);
  const bar = n("div", "evo-bar"); const i = n("i"); i.style.width = pct(job.progress) + "%"; bar.append(i); sec.append(bar);
  if (job.error) errIn(root.querySelector("#evo-job"), "任务错误：" + job.error);
  const log = n("ul", "evo-log");
  for (const l of job.stage_log || []) {
    const li = n("li"); const t = n("time", null, hhmmss(l.t)); const m = n("span", null, l.msg);
    li.append(t, m); log.append(li);
  }
  if (!(job.stage_log || []).length) log.append(n("li", "evo-empty", "暂无阶段日志"));
  sec.append(log);
  const att = n("div", "evo-attempts");
  for (const [k, a] of (job.attempts || []).entries()) att.append(attemptCard(a, k));
  if ((job.attempts || []).length) sec.append(att);
}

function attemptCard(a, i) {
  const box = n("div", "evo-attempt");
  const head = n("div", "evo-attempt-h");
  head.append(n("b", null, `第 ${a.round ?? i + 1} 轮`), n("span", null, a.ms != null ? (a.ms / 1000).toFixed(1) + "s" : "耗时 —"), n("span", null, "finish_reason: " + (a.finish_reason ?? a.finishReason ?? "—")));
  box.append(head);
  const patches = a.patches || [];
  if (Array.isArray(patches) && patches.length) {
    const ul = n("ul", "evo-patches");
    for (const p of patches) {
      const ok = p.applied ?? p.ok;
      const li = n("li", ok === false ? "no" : "ok");
      li.textContent = `${p.path ?? p.file ?? "?"} · ${ok === undefined ? "结果未知" : ok ? "已应用" : "未应用"}${p.error ? " · " + p.error : ""}`;
      ul.append(li);
    }
    box.append(ul);
  }
  const syn = a.syntax ?? a.syntaxCheck;
  if (syn) {
    const pre = n("pre", "evo-syntax");
    pre.textContent = typeof syn === "string" ? syn : `ok=${syn.ok ?? "?"}\n${syn.output ?? syn.stderr ?? syn.stdout ?? ""}`;
    box.append(pre);
  }
  return box;
}

function renderLineage() {
  const sec = body("evo-lineage-body"); clear(sec);
  const gs = S?.generations || [];
  if (!gs.length) { sec.append(n("p", "evo-empty", "尚无世代。")); return; }
  const byAsset = new Map();
  for (const g of gs) { if (!byAsset.has(g.assetId)) byAsset.set(g.assetId, []); byAsset.get(g.assetId).push(g); }
  for (const [aid, list] of byAsset) {
    const a = assetOf(aid);
    const grp = n("div", "evo-group");
    grp.append(n("h4", null, `${a ? a.name : aid} · ${list.length} 代`));
    for (const g of list) {
      const row = n("button", "evo-row" + (g.genId === selGen ? " on" : ""));
      row.type = "button"; row.dataset.gen = g.genId;
      const bits = [
        `第 ${g.gen} 代`, g.genId,
        "issue " + (g.issueId || "—"),
        "状态 " + (g.status || "—"),
        "父代 " + (g.parent || "—"),
        ts(g.createdAt),
        g.promoted ? "已晋升" : g.rolledBack ? "已回滚" : "",
        g.score != null ? "评分 " + num(g.score) : ""
      ].filter(Boolean);
      row.append(n("span", null, bits.join(" · ")));
      row.addEventListener("click", () => selectGen(g.genId));
      grp.append(row);
    }
    sec.append(grp);
  }
}

async function selectGen(id) {
  selGen = id; bus.state.selectedGen = id;
  renderLineage(); renderActions(); renderScore(); renderCompareMeta();
  await loadGen(id, false);
}

async function loadGen(id, quiet) {
  const sec = body("evo-diff-body");
  try {
    gen = await api(API.gen + encodeURIComponent(id));
    clearErr(sec); renderDiff(); renderScore(); renderActions(); renderCompareMeta();
  } catch (e) {
    gen = null;
    if (!quiet) errIn(sec, "读取 generation 失败：" + e.message);
    renderDiff();
  }
}

function renderDiff() {
  const sec = body("evo-diff-body"); clear(sec);
  if (!selGen) { sec.append(n("p", "evo-empty", "在谱系里选中一个世代。")); return; }
  if (!gen) { sec.append(n("p", "evo-empty", "尚未载入补丁详情。")); return; }
  const plan = n("div", "evo-plan");
  plan.append(n("h4", null, "Qwen4 的 PLAN"));
  const pre = n("pre", "evo-plan-text"); pre.textContent = gen.summary || "（无 PLAN 文本）";
  plan.append(pre); sec.append(plan);
  const files = n("ul", "evo-files");
  for (const f of gen.files || []) {
    const li = n("li");
    li.append(n("code", null, f.path), n("span", "evo-add", "+" + (f.added ?? 0)), n("span", "evo-del", "-" + (f.removed ?? 0)));
    files.append(li);
  }
  if ((gen.files || []).length) sec.append(files);
  if (gen.issue) sec.append(n("p", "evo-note", "对应诊断：" + (gen.issue.title || gen.issue.id || "")));
  const diff = n("pre", "evo-diff");
  const text = typeof gen.diff === "string" ? gen.diff : (gen.diff ? JSON.stringify(gen.diff, null, 1) : "");
  if (!text) diff.append(n("span", "dl", "（后端未提供 diff 文本）"));
  else for (const line of text.split("\n")) {
    let cls = "dl";
    if (line.startsWith("+++") || line.startsWith("---")) cls = "dl meta";
    else if (line.startsWith("+")) cls = "dl add";
    else if (line.startsWith("-")) cls = "dl del";
    else if (line.startsWith("@@")) cls = "dl hunk";
    diff.append(n("span", cls, line === "" ? " " : line));
  }
  sec.append(diff);
}

function renderScore() {
  const sec = body("evo-score-body"); clear(sec);
  const sc = S?.plan?.scoring || {};
  const box = n("div", "evo-score-plan");
  box.append(n("h4", null, "评分口径 · 由 " + (sc.by || "—") + " 执行"));
  const ul = n("ul", "evo-items");
  for (const it of sc.items || []) {
    const li = n("li"); li.append(n("span", null, it.name), n("b", null, "权重 " + num(it.weight))); ul.append(li);
  }
  if (!(sc.items || []).length) ul.append(n("li", "evo-empty", "后端未提供评分项"));
  box.append(ul);
  box.append(n("p", "evo-note", "及格线 pass_line：" + (sc.pass_line ?? "—")));
  sec.append(box);
  if (!selGen) { sec.append(n("p", "evo-empty", "先在谱系里选中一个世代。")); return; }
  const list = (S?.scores || []).filter((x) => x.genId === selGen || x.gen === selGen);
  if (!list.length) { sec.append(n("p", "evo-empty", "待 AIDriveAI 评分。")); return; }
  for (const s of list) sec.append(scoreCard(s));
}

function scoreCard(s) {
  const c = n("div", "evo-score-card");
  c.append(n("h4", null, `${s.by || "AIDriveAI"} · 总分 ${num(s.total)}`));
  if (s.verdict) c.append(n("p", "evo-verdict", "判定：" + s.verdict));
  const ul = n("ul", "evo-items");
  for (const it of s.items || []) {
    const li = n("li");
    li.append(n("span", null, it.name ?? it.key ?? "—"), n("b", null, num(it.score ?? it.value) + (it.weight != null ? " / 权重 " + num(it.weight) : "")));
    ul.append(li);
  }
  if ((s.items || []).length) c.append(ul);
  if (s.comment) c.append(n("p", "evo-comment", s.comment));
  return c;
}

function buildCompare() {
  const sec = body("evo-compare-body");
  const bar = n("div", "evo-toolbar");
  const load = n("button", null, "加载并排对比"); load.type = "button"; load.id = "evoLoadCompare";
  const rel = n("button", null, "同时重载"); rel.type = "button"; rel.id = "evoReloadCompare";
  bar.append(load, rel, n("span", "evo-sep", "同步视角："));
  for (const p of ["panorama", "follow", "stream"]) {
    const b = n("button", null, p); b.type = "button"; b.dataset.syncPreset = p;
    bar.append(b);
  }
  sec.append(bar);
  const meta = n("p", "evo-note"); meta.id = "evoCompareMeta"; meta.textContent = "未加载。";
  sec.append(meta);
  const wrap = n("div", "evo-stages");
  const a = n("iframe", "evo-stage"); a.id = "evoStageA"; a.title = "基线画境";
  const b = n("iframe", "evo-stage"); b.id = "evoStageB"; b.title = "候选画境";
  R.stageA = a; R.stageB = b;
  wrap.append(a, b); sec.append(wrap);
  load.addEventListener("click", () => {
    a.src = baseUrl(); b.src = previewUrl();
    meta.textContent = `A 基线 ${baseUrl()} · B 候选 ${previewUrl()}`;
  });
  rel.addEventListener("click", () => {
    for (const f of [a, b]) {
      if (!f.getAttribute("src")) { meta.textContent = "两个 iframe 都还没加载，请先点「加载并排对比」。"; continue; }
      try { f.contentWindow.location.reload(); } catch { meta.textContent = "重载失败：iframe 尚未就绪。"; }
    }
  });
  for (const b2 of bar.querySelectorAll("[data-sync-preset]")) {
    b2.addEventListener("click", () => syncPreset(b2.dataset.syncPreset));
  }
}

const baseUrl = () => (gen?.baseUrl || "/frontend/evo/base/tiger.html");
const previewUrl = () => (gen?.previewUrl || (selGen ? `/frontend/evo/${selGen}/tiger.html` : ""));

function syncPreset(p) {
  const meta = body("evoCompareMeta");
  for (const f of [R.stageA, R.stageB]) {
    const doc = f.contentDocument;
    const btn = doc ? doc.querySelector(`[data-preset="${p}"]`) : null;
    if (!btn) { meta.textContent = `iframe 还没加载完（或画境里没有 [data-preset=${p}]），请先点「加载并排对比」。`; return; }
    btn.click();
  }
  meta.textContent = `已把两侧切到 ${p} 视角。`;
}

function renderCompareMeta() {
  const m = body("evoCompareMeta");
  if (!m) return;
  if (!selGen) { m.textContent = "未选中世代。"; return; }
  m.textContent = `选中 ${selGen} · A 基线 ${baseUrl()} · B 候选 ${previewUrl()}`;
}

function buildActions() {
  const sec = body("evo-actions-body");
  const bar = n("div", "evo-toolbar");
  const p = n("button", null, "晋升到正式画境"); p.type = "button"; p.id = "evoPromote";
  const r = n("button", null, "回滚"); r.type = "button"; r.id = "evoRollback";
  bar.append(p, r); sec.append(bar);
  const st = n("p", "evo-note"); st.id = "evoActionMeta"; st.textContent = "未选中世代。";
  sec.append(st);
  p.addEventListener("click", () => doAction("promote"));
  r.addEventListener("click", () => doAction("rollback"));
}

function renderActions() {
  const p = body("evoPromote"), r = body("evoRollback"), st = body("evoActionMeta");
  if (!p) return;
  p.disabled = !selGen; r.disabled = !selGen;
  st.textContent = selGen ? `选中世代 ${selGen}${gen ? (gen.promoted ? " · 已晋升" : "") + (gen.rolledBack ? " · 已回滚" : "") : ""}` : "未选中世代。";
}

async function doAction(kind) {
  if (!selGen) return;
  const sec = root.querySelector("#evo-actions");
  clearErr(sec);
  const word = kind === "promote" ? "晋升" : "回滚";
  if (!window.confirm(`确定要${word}世代 ${selGen} 吗？${kind === "promote" ? "这会写回正式画境文件。" : "这会还原到父代。"}`)) return;
  try {
    const res = await post(kind === "promote" ? API.promote : API.rollback, { genId: selGen });
    const ok = res?.ok !== false;
    const type = kind === "promote" ? "evo:promoted" : "evo:rolledback";
    const btype = kind === "promote" ? "gen.promoted" : "gen.rolledback";
    body("evoActionMeta").textContent = `${word}成功：${JSON.stringify(res)}`;
    notes.push({ t: Date.now(), text: `${word} ${selGen} · ${res?.backupDir || res?.restored || ""}` });
    notes.push({ t: Date.now(), text: `已广播 ${btype}，并请引擎重新决策（decide）` });
    bus.emit(type, { genId: selGen, assetId: selAsset });
    if (bc) bc.postMessage({ type: btype, genId: selGen, assetId: selAsset });
    renderIE();
    await refresh();
  } catch (e) { errIn(sec, `${word}失败：${e.message}`); }
}

function renderIE() {
  const sec = body("evo-ie-body"); if (!sec) return;
  clear(sec);
  const ie = bus.state.ie;
  if (!ie) {
    sec.append(n("p", "evo-empty", "打开画境或在能力图谱页嵌入画境后，这里会实时显示 Interactive Engine 状态"));
  } else {
    const g = n("div", "evo-ie-grid");
    const kv = (k, v) => { const d = n("div", "evo-ie-cell"); d.append(n("span", null, k), n("b", null, v)); return d; };
    g.append(kv("clock", ie.clock ?? "—"), kv("shichen", ie.shichen ?? "—"), kv("weather", ie.weather?.label ?? "—"));
    g.append(kv("tiger", ie.actors?.tiger ?? "—"), kv("tigerPrey", ie.actors?.tigerPrey ?? "—"), kv("mother", ie.actors?.mother ?? "—"));
    g.append(kv("brain.model", ie.brain?.model ?? "—"), kv("同步于", hhmmss(bus.state.ieAt)));
    sec.append(g);
    const needs = ie.needs || {};
    const needBits = Object.keys(needs).map((k) => {
      const v = needs[k];
      return `${k} ${v && v.text ? v.text : ""} ${v && v.value != null ? Math.round(v.value * 100) + "%" : ""}`.trim();
    });
    sec.append(n("p", "evo-note", "需求：" + (needBits.length ? needBits.join(" · ") : "—")));
    const log = n("ul", "evo-log");
    for (const e of (ie.log || []).slice(-6)) {
      const li = n("li"); li.append(n("time", null, e.clock ?? ""), n("em", null, e.src ?? ""), n("span", null, e.text ?? ""));
      log.append(li);
    }
    if (!(ie.log || []).length) log.append(n("li", "evo-empty", "暂无事件"));
    sec.append(log);
  }
  sec.append(n("p", "evo-note", "最近一次同步到后端：" + (syncedAt ? hhmmss(syncedAt) : "尚未同步")));
  const box = n("div", "evo-notes");
  box.append(n("h4", null, "Evolution → IE 已发出的通知"));
  const ul = n("ul", "evo-log");
  for (const x of notes.slice(-12).reverse()) {
    const li = n("li"); li.append(n("time", null, hhmmss(x.t)), n("span", null, x.text)); ul.append(li);
  }
  if (!notes.length) ul.append(n("li", "evo-empty", "尚无通知"));
  box.append(ul); sec.append(box);
}

async function syncIE() {
  const ie = bus.state.ie;
  if (!ie) return;
  const now = Date.now();
  if (now - lastSync < 15000) return;
  lastSync = now;
  try {
    await post(API.ie, { snapshot: ie });
    syncedAt = now; renderIE();
  } catch (e) { errIn(root.querySelector("#evo-ie"), "同步快照失败：" + e.message); }
}

## FILE frontend/css/evolution.css（全文）
/* Evolution 子页面 · 水墨纸本 */
:root { --evo-line: rgba(43,38,32,.35); --evo-soft: rgba(43,38,32,.6); }
.subnav { display: flex; gap: 6px; margin: 18px 0 4px; border-bottom: 1px solid var(--evo-line); padding-bottom: 10px; }
.subnav button { font: inherit; font-size: 13px; color: var(--ink); background: transparent; border: 1px solid rgba(43,38,32,.45); padding: 5px 14px; cursor: pointer; }
.subnav button:hover { background: rgba(43,38,32,.08); }
.subnav button.on { background: var(--ink); color: var(--paper); }
#view-evolution { display: block; }
.evo { display: grid; gap: 26px; }
.evo section { border: 1px solid var(--evo-line); background: rgba(255,252,240,.35); padding: 14px 16px 16px; }
.evo-h { font-size: 18px; font-weight: 600; margin: 0 0 12px; display: flex; align-items: baseline; gap: 10px; }
.evo-h small { font-size: 12.5px; font-weight: 400; color: var(--ink-soft); }
.evo-two { display: grid; grid-template-columns: 1.35fr 1fr; gap: 18px; align-items: start; }
.evo-body { display: grid; gap: 10px; font-size: 13.5px; }
.evo-empty { color: var(--ink-soft); font-size: 13px; }
.evo-note { font-size: 12.5px; color: var(--ink-soft); margin: 0; }
.evo-err { border: 1px solid var(--cinnabar); color: #8d4a3f; background: rgba(169,74,63,.08); padding: 8px 12px; font-size: 13px; white-space: pre-wrap; word-break: break-word; }
.evo-vision-text { font-family: "Kaiti SC","STKaiti","KaiTi",serif; font-size: 17px; border-left: 3px solid var(--cinnabar); padding: 2px 12px; margin: 0; }
.evo-dims { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.evo-dim { border: 1px solid var(--evo-line); padding: 8px 10px; display: grid; gap: 6px; }
.evo-dim b { font-size: 14px; font-weight: 600; }
.evo-fit { font-size: 12px; color: var(--ink-soft); }
.evo-bar { height: 7px; border: 1px solid var(--evo-line); position: relative; background: rgba(255,252,240,.6); }
.evo-bar i { position: absolute; inset: 0 auto 0 0; background: var(--bamboo); width: 0; }
.evo-assets { grid-template-columns: repeat(3, 1fr); }
.evo-asset { font: inherit; text-align: left; border: 1px solid var(--evo-line); background: rgba(255,252,240,.5); padding: 10px 12px; cursor: pointer; display: grid; gap: 6px; color: var(--ink); }
.evo-asset:hover { background: rgba(43,38,32,.07); }
.evo-asset.on { background: var(--ink); color: var(--paper); }
.evo-asset b { font-size: 14.5px; font-weight: 600; }
.evo-asset span { font-size: 12.5px; color: var(--ink-soft); }
.evo-asset.on span { color: rgba(255,252,240,.75); }
.evo-meta { display: flex; gap: 12px; font-size: 12px; }
.evo-issue { border: 1px solid var(--evo-line); padding: 11px 13px; display: grid; gap: 8px; background: rgba(255,252,240,.4); }
.evo-issue-h { display: flex; align-items: baseline; gap: 9px; }
.evo-issue-h b { font-size: 15px; font-weight: 600; }
.evo-tag { font-size: 11.5px; border: 1px solid var(--cinnabar); color: var(--cinnabar); padding: 1px 7px; white-space: nowrap; }
.evo-kv { display: grid; grid-template-columns: 3.4em 1fr; gap: 4px 10px; align-items: baseline; }
.evo-kv > span:first-child { color: var(--ink-soft); font-size: 12.5px; }
.evo-code { font-family: ui-monospace,"SF Mono",Menlo,monospace; font-size: 11.5px; border: 1px solid var(--evo-line); background: rgba(236,226,200,.7); padding: 1px 6px; }
.evo-quote { grid-column: 1 / -1; font-family: ui-monospace,"SF Mono",Menlo,monospace; font-size: 11.5px; line-height: 1.55; white-space: pre-wrap; word-break: break-word; max-height: 150px; overflow: auto; margin: 0; border-left: 2px solid var(--evo-line); padding: 2px 8px; }
.evo-kv2 { display: grid; grid-template-columns: 5.2em 1fr; gap: 3px 10px; margin: 0; font-size: 13px; }
.evo-kv2 dt { color: var(--ink-soft); } .evo-kv2 dd { margin: 0; }
.evo-road { border-top: 1px dashed var(--evo-line); padding-top: 7px; display: grid; gap: 3px; font-size: 12.5px; color: var(--ink-soft); }
.evo-issue button, .evo-toolbar button { font: inherit; font-size: 13px; color: var(--ink); background: transparent; border: 1px solid rgba(43,38,32,.45); padding: 4px 12px; cursor: pointer; justify-self: start; }
.evo-issue button:hover, .evo-toolbar button:hover { background: rgba(43,38,32,.08); }
.evo-issue button:disabled, .evo-toolbar button:disabled { opacity: .45; cursor: default; }
.evo-job-head { display: flex; gap: 14px; align-items: baseline; flex-wrap: wrap; }
.evo-status { font-size: 12.5px; color: var(--ink-soft); }
.evo-status.ok { color: var(--bamboo); } .evo-status.no { color: var(--cinnabar); }
.evo-log { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; font-size: 12.5px; max-height: 190px; overflow: auto; }
.evo-log li { display: grid; grid-template-columns: 62px 46px 1fr; gap: 6px; }
.evo-log time, .evo-log em { color: var(--ink-soft); font-style: normal; }
.evo-attempts { display: grid; gap: 8px; }
.evo-attempt { border: 1px solid var(--evo-line); padding: 8px 10px; display: grid; gap: 6px; }
.evo-attempt-h { display: flex; gap: 12px; font-size: 12.5px; align-items: baseline; }
.evo-attempt-h span { color: var(--ink-soft); }
.evo-patches { list-style: none; margin: 0; padding: 0; font-family: ui-monospace,"SF Mono",Menlo,monospace; font-size: 11.5px; display: grid; gap: 2px; }
.evo-patches li.ok::before { content: "✓ "; color: var(--bamboo); }
.evo-patches li.no { color: #8d4a3f; } .evo-patches li.no::before { content: "✗ "; }
.evo-syntax { font-family: ui-monospace,"SF Mono",Menlo,monospace; font-size: 11.5px; white-space: pre-wrap; word-break: break-word; max-height: 140px; overflow: auto; margin: 0; border-left: 2px solid var(--evo-line); padding: 2px 8px; }
.evo-group { display: grid; gap: 3px; }
.evo-group h4 { font-size: 14px; font-weight: 600; margin: 4px 0 2px; }
.evo-row { font: inherit; text-align: left; font-size: 12.5px; border: 1px solid var(--evo-line); background: transparent; padding: 4px 10px; cursor: pointer; color: var(--ink); }
.evo-row:hover { background: rgba(43,38,32,.07); }
.evo-row.on { background: var(--ink); color: var(--paper); }
.evo-plan h4, .evo-score-card h4, .evo-notes h4 { font-size: 13.5px; font-weight: 600; margin: 0 0 4px; }
.evo-plan-text { font-family: ui-monospace,"SF Mono",Menlo,monospace; font-size: 12px; line-height: 1.6; white-space: pre-wrap; word-break: break-word; max-height: 200px; overflow: auto; margin: 0; }
.evo-files { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; font-size: 12.5px; }
.evo-files li { display: flex; gap: 10px; align-items: baseline; }
.evo-add { color: var(--bamboo); } .evo-del { color: var(--cinnabar); }
.evo-diff { font-family: ui-monospace,"SF Mono",Menlo,monospace; font-size: 11.5px; line-height: 1.55; white-space: pre; overflow: auto; max-height: 420px; margin: 0; border: 1px solid var(--evo-line); background: rgba(255,252,240,.6); padding: 8px 10px; display: grid; }
.evo-diff .dl { display: block; }
.evo-diff .dl.add { background: rgba(107,127,79,.22); }
.evo-diff .dl.del { background: rgba(169,74,63,.14); }
.evo-diff .dl.hunk { color: var(--ink-soft); background: rgba(221,208,174,.5); }
.evo-diff .dl.meta { color: var(--ink-soft); font-weight: 600; }
.evo-items { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; font-size: 12.5px; }
.evo-items li { display: flex; justify-content: space-between; gap: 10px; border-bottom: 1px dotted var(--evo-line); padding: 2px 0; }
.evo-score-card { border: 1px solid var(--evo-line); padding: 9px 11px; display: grid; gap: 6px; }
.evo-verdict { margin: 0; font-size: 13px; color: var(--cinnabar); }
.evo-comment { margin: 0; font-size: 12.5px; color: var(--ink-soft); }
.evo-toolbar { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
.evo-toolbar button { justify-self: auto; }
.evo-sep { font-size: 12.5px; color: var(--ink-soft); margin-left: 6px; }
.evo-stages { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.evo-stage { width: 100%; height: 300px; border: 1px solid var(--evo-line); background: #ddd0ae; }
.evo-ie-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
.evo-ie-cell { border: 1px solid var(--evo-line); padding: 5px 9px; display: grid; gap: 1px; }
.evo-ie-cell span { font-size: 11.5px; color: var(--ink-soft); }
.evo-ie-cell b { font-size: 13.5px; font-weight: 600; }
@media (max-width: 900px) {
  .evo-two, .evo-stages, .evo-assets, .evo-dims, .evo-ie-grid { grid-template-columns: 1fr; }
}


# 上一轮监工验收结果（原样回传，请据此修复，只输出需要的块）
你的输出被截断（finish_reason=length）。请缩短：只输出必要的块，PLAN 更短。
检查命令: node --input-type=module --check < frontend/js/evolution/evolution.js && node --input-type=module --check < frontend/js/evolution/stageLink.js && node artifacts/qwen4-evolution/acceptance/test_frontend.cjs
退出码: 1
输出(末尾):

/bin/sh: frontend/js/evolution/stageLink.js: No such file or directory
