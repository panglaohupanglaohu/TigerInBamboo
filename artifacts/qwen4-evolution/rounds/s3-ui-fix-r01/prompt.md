# 阶段 S3：按 AIDriveAI 71 分扣分项修 Evolution 页 + live 误显

上一轮评分 71/100（未达标，及格线 72）。扣分点与本阶段对应修复（愿景与六个维度保留，不要推翻）：

## 硬性验收（id 不变）
1. **fitness —**：`plan.dimensions[].fitness` 是**字符串判据**（不是 0~1 数字）。`#evo-vision` 里每个维度必须显示该字符串全文（可截断到 120 字加省略），**不要**再画假百分比条、不要显示 `fitness —`。
2. **机制 [object Object]**：`plan.mechanism` 是对象 `{overlay,evolve_loop,api,safety}`。渲染为可读摘要：一行 overlay 前 160 字；一行「进化回路 N 步」；一行「API M 个」；一行 safety 前 160 字。禁止 `String(object)`。
3. **耗时 —**：job attempts 里字段是 `latency_ms`（不是 `ms`）。显示为 `(latency_ms/1000).toFixed(1)+"s"`；补丁列表用 `applied`（数组，项有 `ok`/`path`/`err`）；语法结果用 `check`（`{ok,output}`）。
4. **回滚后仍显示已晋升**：`GET /api/evolution/state` 的 `live` 必须排除 `rolledBack` 的世代。`g4` 已 promote 又 rollback，live 应为空（除非另有未回滚的晋升）。`#evoLive` 在 live 为空时应显示 `画境世代：base`。
5. **并排对比太小/被面板挡住**：
   - `.evo-stage` 高度 ≥ 560px；`.evo-stages` 用两列等宽。
   - 加载对比时 URL 追加 `?evoCompare=1`（保留已有 query）。
   - 在 `frontend/js/evolution/stageLink.js`：若 `location.search` 含 `evoCompare=1`，页面加载后隐藏 `#ie-hud`、`#agent-panel`、`#hud`、`.vertical-title`、`.idea-orb`（`display:none` 或 `hidden`），并把相机切到 `follow`（点 `[data-preset=follow]`，可延迟重试 2~3 次直到按钮出现）。正式画境（无该 query）行为不变。
6. 选中世代后，对比工具栏旁显示一行提示：「对比模式已隐藏画境 HUD，便于看虎」。

## 允许写入
`frontend/js/evolution/evolution.js`、`frontend/css/evolution.css`、`frontend/js/evolution/stageLink.js`、`tools/evolution-api.mjs`（只改 live 过滤那一行附近）。

思考简短。不要在源码里写字面量协议标记 `<<<END>>>` 等。


# 允许写入的路径
frontend/css/evolution.css
frontend/js/evolution/evolution.js
frontend/js/evolution/stageLink.js
tools/evolution-api.mjs

# 当前相关代码（每轮从磁盘重新读取）

## FILE frontend/js/evolution/evolution.js 第95-120行（节选，SEARCH 必须逐字取自这里）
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
## FILE frontend/js/evolution/evolution.js 第240-275行（节选，SEARCH 必须逐字取自这里）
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
## FILE frontend/js/evolution/evolution.js 第380-430行（节选，SEARCH 必须逐字取自这里）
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

## FILE frontend/js/evolution/stageLink.js（全文）
// 正式画境页的演化提示条：收到 evolution-bus 广播后提示并重载。
// 只在非 /evo/ 路径（正式画境）下重载；覆盖层预览页只提示不重载。

const CH = "evolution-bus";
const VERB = { "gen.promoted": "晋升", "gen.rolledback": "回滚" };

function toast(text) {
  let el = document.getElementById("evoToast");
  if (!el) {
    el = document.createElement("div");
    el.id = "evoToast";
    el.setAttribute("role", "status");
    el.style.cssText = [
      "position:fixed", "right:18px", "bottom:18px", "z-index:9999",
      "max-width:22em", "padding:10px 14px", "font-size:13px", "line-height:1.6",
      "color:#2b2620", "background:rgba(255,252,240,.94)",
      "border:1px solid rgba(43,38,32,.45)", "box-shadow:0 2px 10px rgba(43,38,32,.18)",
      "font-family:'Kaiti SC','STKaiti','KaiTi',serif"
    ].join(";");
    document.body.append(el);
  }
  el.textContent = text;
  el.hidden = false;
  return el;
}

function isOverlay() {
  return /\/evo\//.test(location.pathname);
}

function handle(type, payload) {
  const verb = VERB[type];
  if (!verb) return;
  const asset = (payload && payload.assetId) || "资产";
  const genId = (payload && payload.genId) || "—";
  const text = `Qwen4 演化已${verb}：${asset} ${genId}，${isOverlay() ? "覆盖层预览不重载" : "1.5 秒后重载画境"}`;
  toast(text);
  if (isOverlay()) return;
  setTimeout(() => { location.reload(); }, 1500);
}

let ch = null;
try {
  ch = new BroadcastChannel(CH);
  ch.onmessage = (e) => {
    const d = e.data;
    if (d && typeof d.type === "string") handle(d.type, d);
  };
} catch (err) {
  toast("无法连接 evolution-bus：" + (err && err.message ? err.message : err));
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {}, { once: true });
}

## GREP tools/evolution-api.mjs /live:|rolledBack|promoted/
810:     live:metas.filter((m)=>m.promoted).map((m)=>({genId:m.genId,assetId:m.assetId,at:m.promoted.at})),
910:       const promoted=[];
924:         promoted.push(r);
926:       m.promoted={at:nowIso(),backupDir};
928:       audit('promote',{genId:id,backupDir,promoted});
929:       sendJson(res,200,{ok:true,promoted,backupDir:relative(EVO_DIR,backupDir)});
938:       const bd=m.promoted&&m.promoted.backupDir;
953:       m.rolledBack={at:nowIso()};
955:       audit('rollback',{genId:id,restored,promoted:!!bd});