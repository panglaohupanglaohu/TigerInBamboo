// Evolution 子页面 · 《竹虎溪涧图》自演化控制台
// 无第三方依赖；所有数据来自同源 /api/evolution/*，错误一律上屏，不造假数据。

import { tigerContract } from "./tiger-contract.mjs";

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
  const active = S.queue?.running || S.queue?.waiting?.[0];
  if (!job && active) {
    job = S.generations.find(g => g.genId === active) || { genId: active };
    selAsset = job.assetId;
    jobTimer = setInterval(tick, 2500);
  }
  clearErr(body("evo-err"));
  if (!selAsset && S.assets?.length) selAsset = S.assets[0].id;
  bus.state.selectedAsset = selAsset;
  renderVision(); renderAssets(); renderIssues(); renderJob(); renderLineage(); renderScore(); renderActions(); renderCompareMeta(); renderIE();
  if (selGen) await loadGen(selGen, true);
}

const clip = (s, k) => (s.length > k ? s.slice(0, k) + "…" : s);

function fitnessText(d) {
  const f = d && d.fitness;
  if (typeof f === "string") return f.trim();
  if (f == null) return "";
  if (typeof f === "object") return clip(JSON.stringify(f), 120);
  return String(f);
}

function mechanismLines(m) {
  if (!m) return [];
  if (typeof m === "string") return m.trim() ? [clip(m.trim(), 320)] : [];
  const out = [];
  const text = (v) => (v == null ? "" : typeof v === "string" ? v.trim() : clip(JSON.stringify(v), 160));
  const ov = text(m.overlay);
  if (ov) out.push("overlay：" + clip(ov, 160));
  const loop = m.evolve_loop;
  if (Array.isArray(loop)) out.push(`进化回路 ${loop.length} 步`);
  else if (loop && typeof loop === "object") {
    const steps = loop.steps || loop.stages || loop.loop;
    out.push(`进化回路 ${Array.isArray(steps) ? steps.length : Object.keys(loop).length} 步`);
  } else if (typeof loop === "number") out.push(`进化回路 ${loop} 步`);
  const api = m.api;
  if (Array.isArray(api)) out.push(`API ${api.length} 个`);
  else if (api && typeof api === "object") out.push(`API ${Object.keys(api).length} 个`);
  else if (typeof api === "number") out.push(`API ${api} 个`);
  const sf = text(m.safety);
  if (sf) out.push("safety：" + clip(sf, 160));
  return out;
}

function renderVision() {
  const sec = body("evo-vision-body"); clear(sec);
  const plan = S?.plan || {};
  sec.append(n("p", "evo-vision-text", plan.vision || "（后端未提供 plan.vision）"));
  const dims = n("div", "evo-dims");
  for (const d of plan.dimensions || []) {
    const c = n("div", "evo-dim");
    c.append(n("b", null, d.name || d.id));
    const fit = fitnessText(d);
    c.append(n("span", "evo-fit", fit ? clip(fit, 120) : "判据未提供"));
    dims.append(c);
  }
  sec.append(dims);
  const mech = mechanismLines(plan.mechanism);
  if (mech.length) {
    const box = n("div", "evo-mech");
    box.append(n("h4", null, "机制"));
    for (const line of mech) box.append(n("p", "evo-note", line));
    sec.append(box);
  }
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
  if (a.id.startsWith("tiger-")) {
    const notice = n("details", "evo-road");
    notice.append(n("summary", null, "竹虎运行约束 v1 · 旧诊断卡需复核，补丁生成不等于实景通过"));
    for (const line of tigerContract.split("\n").slice(1)) notice.append(n("p", null, line));
    sec.append(notice);
  }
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
    const notes = selAsset.startsWith("tiger-") && !S.tigerContractVersion ? tigerContract : "";
    const r = await post(API.evolve, { assetId: selAsset, issueId, notes, evidence: evidence() });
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
    const id = job.genId;
    const j = await api(API.job + encodeURIComponent(id));
    if (job.genId !== id) return;
    job = Object.assign({}, job, j);
    renderJob();
    const st = String(j.status || "");
    if (st === "done" || st === "failed" || st === "error") {
      if (jobTimer) { clearInterval(jobTimer); jobTimer = 0; }
      try { await refresh(); } catch (e) { globalErr("刷新 state 失败：" + e.message); }
      if (st === "done" && job.genId === id) await selectGen(id);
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
  const lat = a.latency_ms ?? a.latencyMs;
  head.append(n("b", null, `第 ${a.round ?? i + 1} 轮`), n("span", null, lat != null ? (lat / 1000).toFixed(1) + "s" : "耗时 —"), n("span", null, "finish_reason: " + (a.finish_reason ?? a.finishReason ?? "—")));
  box.append(head);
  const applied = a.applied ?? a.patches ?? [];
  if (Array.isArray(applied) && applied.length) {
    const ul = n("ul", "evo-patches");
    for (const p of applied) {
      const ok = p.ok ?? p.applied;
      const err = p.err ?? p.error;
      const li = n("li", ok === false ? "no" : "ok");
      li.textContent = `${p.path ?? p.file ?? "?"} · ${ok === undefined ? "结果未知" : ok ? "已应用" : "未应用"}${err ? " · " + err : ""}`;
      ul.append(li);
    }
    box.append(ul);
  }
  const syn = a.check ?? a.syntax ?? a.syntaxCheck;
  if (syn) {
    const pre = n("pre", "evo-syntax");
    pre.textContent = typeof syn === "string" ? syn : `语法检查 ok=${syn.ok ?? "?"}\n${syn.output ?? syn.stderr ?? syn.stdout ?? ""}`;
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
  const hint = n("p", "evo-note evo-compare-hint");
  hint.id = "evoCompareHint";
  hint.textContent = "对比模式已隐藏画境 HUD，便于看虎。";
  hint.hidden = !selGen;
  sec.append(hint);
  const meta = n("p", "evo-note"); meta.id = "evoCompareMeta"; meta.textContent = "未加载。";
  sec.append(meta);
  const wrap = n("div", "evo-stages");
  const a = n("iframe", "evo-stage"); a.id = "evoStageA"; a.title = "基线画境";
  const b = n("iframe", "evo-stage"); b.id = "evoStageB"; b.title = "候选画境";
  R.stageA = a; R.stageB = b;
  wrap.append(a, b); sec.append(wrap);
  load.addEventListener("click", () => {
    const ua = withCompare(baseUrl()), ub = withCompare(previewUrl());
    a.src = ua; b.src = ub;
    hint.hidden = false;
    meta.textContent = `A 基线 ${ua} · B 候选 ${ub}`;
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

// 并排对比：保留已有 query，追加 evoCompare=1，让画境页隐藏 HUD 并切 follow 视角。
function withCompare(u) {
  if (!u) return u;
  const i = u.indexOf("?");
  const head = i < 0 ? u : u.slice(0, i);
  const q = new URLSearchParams(i < 0 ? "" : u.slice(i + 1));
  q.set("evoCompare", "1");
  return head + "?" + q.toString();
}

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
