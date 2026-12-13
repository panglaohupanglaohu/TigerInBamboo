Let me plan. I need to write:

1. frontend/js/evolution/evolution.js — ES module, mountEvolution(root), window.EvoBus created at module load.
2. frontend/css/evolution.css
3. PATCH frontend/engine.html
4. frontend/js/evolution/stageLink.js + PATCH tiger.html

Let me design evolution.js carefully but compactly (~550 lines).

Structure:

```js
const API = { state:"/api/evolution/state", evolve:"/api/evolution/evolve", job:"/api/evolution/job?id=", gen:"/api/evolution/generation?id=", promote:"/api/evolution/promote", rollback:"/api/evolution/rollback", ie:"/api/evolution/ie/snapshot" };
```

EvoBus:
```js
const bus = { state:{ie:null, ieAt:0, selectedAsset:null, selectedGen:null}, _m:new Map(),
 on(t,f){...}, off(t,f){...}, emit(t,p){...} };
window.EvoBus = bus;
```

Also BroadcastChannel("evolution-bus") — create lazily in mount.

Helper: el(tag, cls, text), h() building DOM. Use textContent to avoid injection.

Main mount:
- root.innerHTML = skeleton with sections and ids.
- load state, render.

Let me write skeleton HTML string (static, no user data) then fill via JS.

Skeleton:

```html
<div class="evo">
 <section id="evo-vision" class="evo-sec"></section>
 <section id="evo-assets" class="evo-sec"></section>
 <section id="evo-issues" class="evo-sec"></section>
 <section id="evo-job" class="evo-sec"></section>
 <section id="evo-lineage" class="evo-sec"></section>
 <div class="evo-two">
   <section id="evo-diff" class="evo-sec"></section>
   <section id="evo-score" class="evo-sec"></section>
 </div>
 <section id="evo-compare" class="evo-sec"></section>
 <section id="evo-actions" class="evo-sec"></section>
 <section id="evo-ie" class="evo-sec"></section>
</div>
```

Each section gets an h2 heading.

State handling: `let S = null;` state object. `let selAsset`, `let selGen`, `let jobTimer`, `let jobData`.

render functions: renderVision, renderAssets, renderIssues, renderJob, renderLineage, renderDiff, renderScore, renderCompare, renderActions, renderIE.

Errors: `errBox` per section? Simpler: a global `#evo-err` region inside each? Let's add a helper `fail(sectionId, msg)` that writes into a `.evo-err` div inside that section. And a top-level `#evo-err` for global errors. I'll add `<div id="evo-err" class="evo-err" hidden></div>` at top.

Network: `async function api(path, opts)` → fetch, if !res.ok throw new Error(`${path} → ${res.status} ${text}`), return json.

Evolve flow:
```js
async function evolve(issueId){
  const ev = { assetId: selAsset, issueId, notes: "", evidence: truncateIE() };
  ...POST
  poll job every 2500ms
}
```
evidence: `EvoBus.state.ie` truncated version — e.g. JSON.stringify then slice(0, 4000), or a shallow object. I'll do: `const ie = window.EvoBus?.state?.ie; evidence = ie ? JSON.parse(JSON.stringify(ie)) : null;` then truncate strings? Simpler: build a compact object with clock/shichen/weather.label/actors/needs and cap JSON at 3000 chars.

Job polling: render status, progress bar, stage_log list, attempts (round, ms, finish_reason, patches applied, syntax check output).

Attempts structure unknown; be defensive: attempt fields maybe {round, ms, finish_reason, patches:[{path, ok, applied}], syntax:{ok, output}}. I'll render generically: for each attempt show index, ms, finish_reason; patches array → each with path + ok; syntax → ok + output text. Use defensive access with fallbacks showing "—".

Generation detail: GET generation?id= → {diff, files, summary, issue, ...}. Render diff lines.

Compare: two iframes with ids evoStageA/evoStageB. `#evoLoadCompare` sets src. `[data-sync-preset=...]` buttons: click into both iframes' contentDocument `[data-preset=...]`; if not loaded (no contentDocument or no button) show hint. `#evoReloadCompare` reload both.

Actions: promote/rollback with confirm; on success emit + broadcast + refresh state.

Score: plan.scoring items weights + pass_line; scores matching selected gen: find score where score.genId === selGen (or score.gen === gen). Defensive: `S.scores.filter(x => x.genId === selGen || x.gen === selGen)`. Render by, total, verdict, items, comment.

IE panel: display clock/shichen/weather.label/actors/needs/brain.model/log last 6. Sync to backend at most every 15s: setInterval 5s check, if ie && now-lastSync>15000 → POST. Also show "最近一次同步到后端：时间". Notifications list: array of {t, text} pushed on promote/rollback/decide.

Subscribe to EvoBus "ie:state" → update state.ie, render IE panel.

Also engine.html emits "ie:state".

Now engine.html patch:
- head: add link after style.css link.
- after `</header>` insert nav + `<section id="view-engine">` opening; then before `</div>` (wrap close) ... careful: original content from `<h2>四问` to `<iframe id="stageFrame" ...></iframe>` then `</div>` closing wrap. So:

SEARCH:
```
  </header>

  <h2>四问
```
REPLACE:
```
  </header>

  <nav class="subnav" id="subnav">
    <button type="button" data-view="engine" class="on">能力图谱 · Interactive Engine</button>
    <button type="button" data-view="evolution">Evolution · 演化</button>
  </nav>

  <section id="view-engine">

  <h2>四问
```

Then close: SEARCH:
```
  <iframe id="stageFrame" title="竹虎溪涧图 · 画境"></iframe>
</div>
```
REPLACE:
```
  <iframe id="stageFrame" title="竹虎溪涧图 · 画境"></iframe>

  </section>

  <section id="view-evolution" hidden></section>
</div>
```

Script patch:
- import line: add `import { mountEvolution } from "./js/evolution/evolution.js";` after manifest import.
- ch.onmessage: add emit.
- add routing + EvoBus subscription at end.

For routing code, insert before `ch.postMessage({ type: "hello" });` or after the setInterval. Let's append after the setInterval block. SEARCH on:

```
  ch.onmessage = (e) => { if (e.data?.type === "state") render(e.data.state); };
```
REPLACE:
```
  ch.onmessage = (e) => {
    if (e.data?.type === "state") { render(e.data.state); window.EvoBus?.emit("ie:state", e.data.state); }
  };
```

Then routing block appended at end of script (before `</script>`). SEARCH:
```
  setInterval(() => {
    if (performance.now() - lastSeen > 4000) {
      $("pill").className = "pill"; $("pillText").textContent = "未接入画境";
      ch.postMessage({ type: "hello" });
    }
  }, 2000);
</script>
```
REPLACE with same + routing code + `</script>`.

Routing:
```js
  // ---- 子页面路由 ----
  const evoLive = document.createElement("span");
  evoLive.className = "pill"; evoLive.id = "evoLive";
  evoLive.innerHTML = "<i></i><span>画境世代：base</span>";
  ...
```
Better: create element and insert into .link before pill? Insert after pill: `document.querySelector("header.top .link").insertBefore(evoLive, $("pill").nextSibling)` — simpler: append to .link. Use textContent for span.

```js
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
    if (view === "evolution" && !evoMounted) { evoMounted = true; try { mountEvolution($("view-evolution")); } catch (err) { $("view-evolution").textContent = "Evolution 子页面加载失败：" + (err && err.message || err); } }
    if (location.hash !== "#" + view) history.replaceState(null, "", "#" + view);
  }
  $("subnav").addEventListener("click", (e) => { const b = e.target.closest("button[data-view]"); if (!b) return; location.hash = b.dataset.view; setView(b.dataset.view); });
  window.addEventListener("hashchange", () => setView(location.hash.replace("#","") || "engine"));
  setView(location.hash.replace("#","") || "engine");

  window.EvoBus?.on("evo:promoted", (p) => onEvoGen(p, "已晋升"));
  window.EvoBus?.on("evo:rolledback", (p) => onEvoGen(p, "已回滚"));
  function onEvoGen(p, verb) {
    evoLiveText.textContent = `画境世代：${p?.genId || "base"}（${verb}）`;
    evoLive.className = "pill on";
    const f = $("stageFrame");
    if (f.getAttribute("src")) { f.src = f.src; send({ type: "decide" }); }
  }
```
Note: `f.src = f.src` may not reload reliably; use `f.contentWindow?.location.reload()` fallback. I'll do: if src set → `f.src = "tiger.html?r=" + Date.now()`? That changes URL. Better: `f.contentWindow.location.reload()`. Use try/catch. I'll do both: reload contentWindow, else re-set src.

Also note EvoBus is created by evolution.js at module load — since engine.html imports it statically, it exists. Good.

Now tiger.html patch: add script after main.js script tag.

stageLink.js:
```js
const ch = new BroadcastChannel("evolution-bus");
ch.onmessage = (e) => {
  const d = e.data; if (!d || (d.type !== "gen.promoted" && d.type !== "gen.rolledback")) return;
  if (location.pathname.includes("/evo/")) return;
  show toast then setTimeout(reload, 1500);
};
```
Toast: create div with class "evo-toast", inline styles (since evolution.css not loaded in tiger.html). Use inline style to be safe.

Now CSS ~150 lines. Variables: --paper, --ink, --ink-soft, --bamboo, --cinnabar, --gold presumably defined in style.css. Use them with fallbacks: `var(--bamboo, #6b7f4f)`.

Let me now write evolution.js. Keep it tight.

I'll write helper functions:

```js
const $ = (r, id) => r.querySelector("#" + id);
function el(tag, attrs, kids) { ... }
```
Simplify: `function n(tag, cls, text)` returns element; `function add(parent, ...kids)`.

Let me write code.

```js
// frontend/js/evolution/evolution.js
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
  on(type, fn) { if (!this._m.has(type)) this._m.set(type, new Set()); this._m.get(type).add(fn); return () => this.off(type, fn); },
  off(type, fn) { this._m.get(type)?.delete(fn); },
  emit(type, payload) { for (const fn of (this._m.get(type) || [])) { try { fn(payload); } catch (err) { console.error("[EvoBus]", type, err); } } }
};
window.EvoBus = bus;
```

Then module-level: `let root=null, S=null, selAsset=null, selGen=null, job=null, jobTimer=0, gen=null, ieNotes=[], lastSync=0, bc=null;`

DOM refs object `R = {}`.

Helpers:
```js
function n(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function clear(e) { while (e.firstChild) e.removeChild(e.firstChild); }
function h2(sec, title, sub) { const h = n("h2", "evo-h", title); if (sub) h.append(n("small", null, sub)); sec.append(h); }
function err(sec, msg) { let b = sec.querySelector(":scope > .evo-err"); if (!b) { b = n("div", "evo-err"); sec.append(b); } b.textContent = msg; b.hidden = false; }
function clearErr(sec) { const b = sec.querySelector(":scope > .evo-err"); if (b) { b.hidden = true; b.textContent = ""; } }
async function api(path, opts) {
  const res = await fetch(path, opts);
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
  if (!res.ok) throw new Error(`${path} → HTTP ${res.status} ${res.statusText}${data && data.error ? " · " + data.error : ""}`);
  return data;
}
```

fmt time: `const ts = (v) => v ? new Date(v).toLocaleString("zh-CN", {hour12:false}) : "—";`

Skeleton build in mount:

```js
export function mountEvolution(rootEl) {
  root = rootEl;
  root.innerHTML = SKELETON;
  ...
}
```
SKELETON as template string with sections and h2s. Careful: no `<<<`.

SKELETON:
```html
<div class="evo">
  <div id="evo-err" class="evo-err" hidden></div>
  <section id="evo-vision"><h2>愿景与维度 <small>plan.vision</small></h2><div class="evo-body" id="evo-vision-body"></div></section>
  <section id="evo-assets"><h2>资产 <small>点击选中一个资产</small></h2><div class="evo-body evo-assets" id="evo-assets-body"></div></section>
  <section id="evo-issues"><h2>诊断 <small>Qwen4 找到的问题</small></h2><div class="evo-body" id="evo-issues-body"></div></section>
  <section id="evo-job"><h2>进化任务 <small>POST /api/evolution/evolve</small></h2><div class="evo-body" id="evo-job-body"></div></section>
  <section id="evo-lineage"><h2>世代谱系 <small>按资产分组</small></h2><div class="evo-body" id="evo-lineage-body"></div></section>
  <div class="evo-two">
    <section id="evo-diff"><h2>补丁 <small>Qwen4 的 PLAN 与 unified diff</small></h2><div class="evo-body" id="evo-diff-body"></div></section>
    <section id="evo-score"><h2>评分 <small>AIDriveAI</small></h2><div class="evo-body" id="evo-score-body"></div></section>
  </div>
  <section id="evo-compare"><h2>并排对比 <small>基线 / 候选</small></h2><div class="evo-body" id="evo-compare-body"></div></section>
  <section id="evo-actions"><h2>晋升与回滚</h2><div class="evo-body" id="evo-actions-body"></div></section>
  <section id="evo-ie"><h2>Interactive Engine 联动</h2><div class="evo-body" id="evo-ie-body"></div></section>
</div>
```

Compare body built statically once with iframes and toolbar (ids evoStageA, evoStageB, evoLoadCompare, evoReloadCompare, data-sync-preset buttons).

Actions body: buttons evoPromote, evoRollback + status line.

IE body: built statically with spans? I'll build dynamically in renderIE.

Now render functions.

renderVision:
```js
function renderVision() {
  const sec = root.querySelector("#evo-vision-body"); clear(sec);
  const plan = S?.plan || {};
  sec.append(n("p", "evo-vision-text", plan.vision || "（后端未提供 vision）"));
  const dims = n("div", "evo-dims");
  for (const d of plan.dimensions || []) {
    const c = n("div", "evo-dim");
    c.append(n("b", null, d.name || d.id), n("span", "evo-fit", `fitness ${fmtNum(d.fitness)}`));
    const bar = n("div", "evo-bar"); const i = n("i"); i.style.width = pct(d.fitness) + "%"; bar.append(i);
    c.append(bar); dims.append(c);
  }
  sec.append(dims);
  if (plan.mechanism) sec.append(n("p", "evo-note", "机制：" + plan.mechanism));
}
```
fitness may be 0..1 or arbitrary; pct: clamp(fitness*100) if <=1 else fitness. I'll write `const pct = (v) => { const x = Number(v); if (!isFinite(x)) return 0; return Math.max(0, Math.min(100, x <= 1 ? x * 100 : x)); }`.

renderAssets: cards for each asset: name, 诊断条数 = asset.issues.length, 已完成世代数 = generations filter assetId & status done? "已完成世代数" — count generations with that assetId and status==="done" (or finished). I'll count `g.assetId===a.id && (g.status==="done"||g.status==="promoted")`. Show also total.

Click → selectAsset(id).

renderIssues: for selected asset, list issues; each card with dimension label (map dimension id → name from plan.dimensions), title, evidence file·function + quote in code, why_wrong, goal, change.approach, visible_effect, priority, risk; roadmap entry matching issue? roadmap items have {gen, issue, why_first, acceptance} — match by issue id. Show gen 序号 and acceptance.

Button `data-evolve=<issueId>` — set attribute and dataset.

renderJob: if no job → "尚未发起进化任务". Else status, progress bar, stage_log list (scroll), attempts.

renderLineage: group generations by assetId; each group heading asset name; rows with data-gen.

renderDiff: from `gen` detail object. summary, files list, diff lines colored.

renderScore.

renderActions: enable/disable based on selGen and gen.promoted/rolledBack.

renderIE.

Selection:
```js
function selectAsset(id) { selAsset = id; bus.state.selectedAsset = id; renderAssets(); renderIssues(); renderLineage(); }
async function selectGen(id) { selGen = id; bus.state.selectedGen = id; renderLineage(); renderActions(); renderScore(); renderCompareMeta(); await loadGen(id); }
```

loadGen: fetch generation, store `gen`, renderDiff, renderScore (score may come from state.scores), renderCompareMeta.

Evolve:
```js
async function startEvolve(issueId) {
  const body = { assetId: selAsset, issueId, notes: "", evidence: evidence() };
  try {
    const r = await api(API.evolve, { method: "POST", headers: {"content-type":"application/json"}, body: JSON.stringify(body) });
    job = { genId: r.genId, status: r.status || "queued", progress: 0, stage_log: [], attempts: [] };
    renderJob(); poll();
  } catch (e) { err(root.querySelector("#evo-job"), "发起进化失败：" + e.message); }
}
function poll() { clearTimeout(jobTimer); jobTimer = setTimeout(async () => { ... }, 2500); }
```
Actually poll immediately then every 2.5s. I'll do: `jobTimer = setInterval(tick, 2500)` and call tick once.

tick:
```js
async function tick() {
  if (!job?.genId) return;
  try {
    const j = await api(API.job + encodeURIComponent(job.genId));
    job = { ...job, ...j };
    renderJob();
    if (j.status === "done" || j.status === "failed" || j.status === "error") { clearInterval(jobTimer); jobTimer = 0; await refresh(); if (j.status === "done") await selectGen(j.genId); }
  } catch (e) { err(jobSec, "轮询失败：" + e.message); }
}
```
Careful: don't stop polling on transient error; keep going but show error.

refresh(): fetch state, S = data, render all.

IE sync: setInterval 5000:
```js
async function syncIE() {
  const ie = bus.state.ie; if (!ie) return;
  const now = Date.now(); if (now - lastSync < 15000) return;
  lastSync = now;
  try { await api(API.ie, {method:"POST", headers, body: JSON.stringify({snapshot: ie})}); ieSyncedAt = new Date().toISOString(); renderIE(); }
  catch(e){ err(ieSec, "同步快照失败：" + e.message); }
}
```

Notifications list: `const notes = []` push {t, text}; renderIE renders them. Also engine.html sends "decide"? The engine side sends decide; evolution side just records its own emitted notifications. I'll record promoted/rolledback and also a "decide 请求已发出" note when broadcasting.

BroadcastChannel: `bc = new BroadcastChannel("evolution-bus")` in mount.

Also listen bus.on("ie:state", ...) in mount → bus.state.ie = payload; bus.state.ieAt = Date.now(); renderIE().

Compare:
```js
function loadCompare() {
  const a = R.stageA, b = R.stageB;
  a.src = baseUrl(); b.src = previewUrl();
  R.compareMeta.textContent = `A ${baseUrl()} · B ${previewUrl()}`;
}
function syncPreset(p) {
  for (const f of [R.stageA, R.stageB]) {
    const doc = f.contentDocument;
    const btn = doc && doc.querySelector(`[data-preset="${p}"]`);
    if (!btn) { hint(`iframe 尚未加载完成或找不到 [data-preset=${p}]，请先点「加载并排对比」`); return; }
    btn.click();
  }
}
```
Note: cross-origin? same origin, fine.

Reload compare: `for (const f of [a,b]) if (f.getAttribute("src")) f.contentWindow?.location.reload();`

Now write it. Keep lines compact.

Let me count roughly — should be fine.

Also need `#evo-compare` iframes default not loaded: create with no src.

Let me write the final code.

For attempts rendering, defensive:
```js
function renderAttempt(a, i) {
  const box = n("div", "evo-attempt");
  const head = n("div", "evo-attempt-h");
  head.append(n("b", null, `第 ${a.round ?? i + 1} 轮`), n("span", null, a.ms != null ? `${(a.ms/1000).toFixed(1)}s` : "—"), n("span", null, `finish_reason: ${a.finish_reason ?? a.finishReason ?? "—"}`));
  box.append(head);
  const patches = a.patches || a.diff || [];
  if (Array.isArray(patches) && patches.length) {
    const ul = n("ul", "evo-patches");
    for (const p of patches) {
      const li = n("li"); li.className = p.ok === false || p.applied === false ? "no" : "ok";
      li.textContent = `${p.path ?? p.file ?? "?"} · ${p.applied ?? p.ok ?? "?"}${p.error ? " · " + p.error : ""}`;
      ul.append(li);
    }
    box.append(ul);
  }
  const syn = a.syntax ?? a.syntaxCheck;
  if (syn) { const pre = n("pre", "evo-syntax"); pre.textContent = typeof syn === "string" ? syn : `ok=${syn.ok ?? "?"}\n${syn.output ?? syn.stderr ?? syn.stdout ?? ""}`; box.append(pre); }
  return box;
}
```

OK. Writing now. Also `fmtNum`.

For the diff rendering:
```js
function renderDiffLines(pre, text) {
  clear(pre);
  for (const line of String(text ?? "").split("\n")) {
    const s = n("span", null, line || " ");
    if (line.startsWith("+")) s.className = "dl add";
    else if (line.startsWith("-")) s.className = "dl del";
    else if (line.startsWith("@@")) s.className = "dl hunk";
    else if (line.startsWith("+++") || line.startsWith("---")) s.className = "dl meta";
    pre.append(s);
  }
}
```
Note order: check +++ / --- before +/-.

Now engine.html patch details — must match exactly.

Let me write everything out.

CSS ~150 lines: classes used: .subnav, #view-evolution, .evo, .evo-h, .evo-body, .evo-err, .evo-vision-text, .evo-dims, .evo-dim, .evo-bar, .evo-note, .evo-assets, .evo-asset, .evo-issue, .evo-tag, .evo-code, .evo-kv, .evo-job, .evo-log, .evo-attempt, .evo-patches, .evo-syntax, .evo-lineage, .evo-row, .evo-two, .evo-diff, .dl, .evo-files, .evo-compare, .evo-stage, .evo-toolbar, .evo-actions, .evo-ie, .evo-grid, .evo-empty, .evo-score.

Write CSS.

Now produce output. Keep PLAN ≤8 lines.

One more: engine.html `send` is defined in module scope — routing code appended in same script, fine.

Also `mountEvolution` import path "./js/evolution/evolution.js" relative to engine.html at frontend/. Good.

Write final answer.

For evolution.js, careful about `:scope >` selector support — fine in modern browsers.

Let me write the code fully now.

Also need `#evo-job` progress bar element.

I'll write renderJob:

```js
function renderJob() {
  const sec = body("evo-job-body"); clear(sec);
  if (!job) { sec.append(n("p", "evo-empty", "尚未发起进化任务。选中资产与诊断后，点「让 Qwen4 进化这一条」。")); return; }
  const head = n("div", "evo-job-head");
  head.append(n("b", null, job.genId), n("span", "evo-status " + (job.status === "done" ? "ok" : job.status === "failed" ? "no" : ""), `状态 ${job.status ?? "—"}`), n("span", null, `进度 ${Math.round((job.progress ?? 0) * (job.progress > 1 ? 1 : 1))}%`));
```
Hmm progress may be 0..1 or 0..100. Write `const pctv = (v) => { const x = Number(v)||0; return Math.max(0, Math.min(100, x <= 1 ? x*100 : x)); }` reuse pct.

Then bar, stage_log ul (scroll, class evo-log), attempts.

Error display: if job.error → err.

OK writing.

Also `body(id)` helper: `const body = (id) => root.querySelector("#" + id);`

Final: ensure no literal `<<<`.

Length check: I'll aim ~480 lines.

For renderScore:
```js
function renderScore() {
  const sec = body("evo-score-body"); clear(sec);
  const sc = S?.plan?.scoring || {};
  const box = n("div", "evo-score-plan");
  box.append(n("h4", null, `评分口径 · 由 ${sc.by ?? "—"} 执行`));
  const ul = n("ul", "evo-items");
  for (const it of sc.items || []) { const li = n("li"); li.append(n("span", null, it.name), n("b", null, `权重 ${it.weight}`)); ul.append(li); }
  box.append(ul);
  box.append(n("p", "evo-note", `及格线 pass_line：${sc.pass_line ?? "—"}`));
  sec.append(box);
  const list = (S?.scores || []).filter((x) => selGen && (x.genId === selGen || x.gen === selGen));
  if (!selGen) { sec.append(n("p", "evo-empty", "先在谱系里选中一个世代。")); return; }
  if (!list.length) { sec.append(n("p", "evo-empty", "待 AIDriveAI 评分。")); return; }
  for (const s of list) sec.append(scoreCard(s));
}
```
scoreCard: by, total, verdict, items (each name/score/weight?), comment. Defensive.

Now write.

Also renderCompareMeta shows selected gen's baseUrl/previewUrl.

Alright, output.