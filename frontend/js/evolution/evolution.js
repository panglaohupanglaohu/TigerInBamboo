// Evolution 子页面 · 《竹虎溪涧图》自演化控制台
// 无第三方依赖；所有数据来自同源 /api/evolution/*，错误一律上屏，不造假数据。

import {register} from "../../assets/baiqin/register.js";
import {types,residents} from "../aviary/catalog.js";
import { mapPlan } from "./scene-plan.mjs";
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

// ---- 监工登记（2026-12-15 演进页重新规划 v1）----
// 禁晋升：前缀匹配 genId（asset-gN-），晋升按钮直接禁用，防盯梢/手滑覆盖正式版。
const BANNED = [
  { prefix: "bamboo-g13-", why: "会覆盖 Claude 版竹子（branch/leaf/snow ≤0.09rad）" },
  { prefix: "tiger-motion-g27-", why: "与正式 tiger.js 分叉，晋升即整包覆盖" },
  { prefix: "tiger-motion-g28-", why: "步态方向反（strideLen 缩小、脚印更密），已打回" },
  { prefix: "environment-g30-", why: "监工封存，禁晋升" },
  { prefix: "environment-g49-", why: "整组同移死代码，配石未动，已打回未晋升" },
  { prefix: "plants-dialog-g11-", why: "岸芷汀兰首代：白花茎缺 aFlex 属性集不一致 merge 会崩，已打回（现归岸芷汀兰卡）" },
  { prefix: "plants-dialog-g12-", why: "岸芷汀兰纠偏代：花茎 sm 定义被删运行时报错 + flutter 高频抖动，已打回（现归岸芷汀兰卡）" }
];
// 链外手改登记：不在候选链内，候选父本须用 base 或携带这些改动，晋升前逐项核对。
const HAND_EDITS = [
  { file: "frontend/js/bamboo.js", what: "Claude 竹子修复：branch/leaf/snow 相对旋转 ≤0.09rad，验收 ≤0.1rad" },
  { file: "frontend/js/environment.js", what: "链外石头落座 ROCK_BODY_SEAT + g35/g39 空白修复（作用域一行）" },
  { file: "frontend/js/tiger.js", what: "链外老虎步态按实际位移 + g35/g39 同类修复；正式版与 g25/g27 分叉未查清" },
  { file: "tools/evolution-api.mjs", what: "演化默认直连本机 Glimmer-1.5 127.0.0.1:8081（2026-12-20）；上下文读取 /props，演化单次输出另设上限" }
];
const bannedOf = (genId) => BANNED.find((b) => String(genId || "").startsWith(b.prefix)) || null;
// 岸芷汀兰 2026-12-16 单独立卡：拆卡前 g11~g14 记在 plants-dialog 名下，显示归到 anzhi
// （后端 state 同口径 remap，8931 重启前后都成立、重复映射无副作用）。正式版 g14 季节化。
const ANZHI_LEGACY_GENS = new Set([
  "plants-dialog-g11-mxoqkva6", "plants-dialog-g12-mxoqq7kh",
  "plants-dialog-g13-mxoqtnuj", "plants-dialog-g14-mxovy8m1"
]);
const effAssetId = (g) => (g && ANZHI_LEGACY_GENS.has(g.genId) ? "anzhi" : g?.assetId);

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
let step = "pick";
let strata = null;
let booted = false;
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

// 重新规划（2026-12-24）：按演化流程分步，而不是把全部面板摊在一页。
const SKELETON = `
<div class="evo">
  <div id="evo-err" class="evo-err" hidden></div>
  <nav class="evo-steps" id="evo-steps" aria-label="演化流程">
    <button type="button" data-step="ready">1 就绪</button>
    <button type="button" data-step="pick">2 选题</button>
    <button type="button" data-step="refine">3 细化</button>
    <button type="button" data-step="review">4 对照</button>
    <button type="button" data-step="decide">5 裁决</button>
  </nav>
  <section id="evo-ready" data-step-panel="ready"><h2 class="evo-h">就绪 <small>先确认演化服务与 Glimmer-1.5，再提交任务</small></h2><div class="evo-body" id="evo-ready-body"></div></section>
  <section id="evo-scene" data-step-panel="pick"><h2 class="evo-h">选题 · 五幕演化 <small>选一条诊断，交给 Glimmer-1.5 细化</small></h2><div id="evo-scene-body"></div>
    <h3 class="evo-h">按资产选题</h3><div class="evo-body evo-assets" id="evo-assets-body"></div>
    <div id="evo-issues"><h3 class="evo-h">当前资产诊断</h3><div class="evo-body" id="evo-issues-body"></div></div>
  </section>
  <section id="evo-job" data-step-panel="refine"><h2 class="evo-h">细化 <small>POST /api/evolution/evolve · 本机 Glimmer-1.5</small></h2><div class="evo-body" id="evo-job-body"></div></section>
  <section id="evo-review" data-step-panel="review">
    <h2 class="evo-h">对照 <small>先看补丁，再手动加载并排画境</small></h2>
    <div class="evo-two">
      <div id="evo-diff"><h3 class="evo-h">补丁</h3><div class="evo-body" id="evo-diff-body"></div></div>
      <div id="evo-score"><h3 class="evo-h">评分</h3><div class="evo-body" id="evo-score-body"></div></div>
    </div>
    <div id="evo-compare"><h3 class="evo-h">并排对比</h3><div class="evo-body" id="evo-compare-body"></div></div>
  </section>
  <section id="evo-actions" data-step-panel="decide"><h2 class="evo-h">裁决 <small>晋升写回正式画境；禁晋升按钮禁用</small></h2><div class="evo-body" id="evo-actions-body"></div>
    <h3 class="evo-h">当前资产谱系</h3><div class="evo-body" id="evo-lineage-body"></div>
  </section>
  <details id="evo-archive" class="evo-archive"><summary>档案 · 监工登记、禽鸟图录、全量谱系、历史规划、引擎联动</summary>
    <section id="evo-overview"><h2 class="evo-h">监工总览</h2><div class="evo-body" id="evo-overview-body"></div></section>
    <section id="evo-assets"><h2 class="evo-h">竹虎溪涧图 · 单体入口</h2><div id="evo-creek"></div></section>
    <section id="evo-lineage-all"><h2 class="evo-h">全量谱系</h2><p class="evo-note">上面「裁决」只列当前资产。这里保留全部分组，便于追查旧代。</p><div class="evo-body" id="evo-lineage-all-body"></div></section>
    <section id="evo-vision"><h2 class="evo-h">历史规划与维度</h2><div class="evo-body" id="evo-vision-body"></div></section>
    <section id="evo-ie"><h2 class="evo-h">Interactive Engine 联动</h2><div class="evo-body" id="evo-ie-body"></div></section>
  </details>
</div>`;

function showStep(next) {
  step = next;
  for (const panel of root.querySelectorAll("[data-step-panel]")) {
    panel.hidden = panel.dataset.stepPanel !== step;
  }
  for (const btn of root.querySelectorAll("#evo-steps [data-step]")) {
    btn.classList.toggle("on", btn.dataset.step === step);
    btn.setAttribute("aria-current", btn.dataset.step === step ? "step" : "false");
  }
}

export function mountEvolution(rootEl) {
  root = rootEl;
  root.innerHTML = SKELETON;
  mountCreekAssets();
  buildCompare();
  buildActions();
  root.querySelector("#evo-steps").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-step]");
    if (btn) showStep(btn.dataset.step);
  });
  showStep("ready");
  try { bc = new BroadcastChannel("evolution-bus"); } catch { bc = null; }
  bus.on("ie:state", (s) => { bus.state.ie = s; bus.state.ieAt = Date.now(); renderIE(); });
  setInterval(syncIE, 5000);
  refresh().catch((e) => globalErr("读取 /api/evolution/state 失败：" + e.message));
}

async function refresh() {
  S = await api(API.state);
  try { strata = await api("/api/evolution/strata"); } catch { strata = null; }
  const active = S.queue?.running || S.queue?.waiting?.[0];
  if (!job && active) {
    job = S.generations.find(g => g.genId === active) || { genId: active };
    selAsset = job.assetId || selAsset;
    jobTimer = setInterval(tick, 2500);
  }
  clearErr(body("evo-err"));
  if (!selAsset && S.assets?.length) selAsset = S.assets[0].id;
  bus.state.selectedAsset = selAsset;
  renderReady(); renderScenePlan(); renderOverview(); renderVision(); renderAssets(); renderIssues(); renderJob(); renderLineage(); renderScore(); renderActions(); renderCompareMeta(); renderIE();
  if (selGen) await loadGen(selGen, true);
  if (!booted) {
    booted = true;
    showStep(active ? "refine" : "pick");
  }
}

function renderReady() {
  const sec = body("evo-ready-body"); if (!sec) return; clear(sec);
  const q = S?.queue || {};
  const online = strata?.online && strata?.modelMatches;
  const lane = strata?.lanes?.find((l) => l.id === 1);
  const grid = n("div", "evo-dims");
  const cell = (title, lines) => {
    const c = n("div", "evo-dim"); c.append(n("b", null, title));
    for (const line of lines) c.append(n("span", "evo-fit", line));
    grid.append(c);
  };
  cell("演化服务", [
    S ? "已读到 /api/evolution/state" : "状态未加载",
    `${S?.assets?.length || 0} 类资产 · ${S?.generations?.length || 0} 个世代`,
    q.paused ? "队列已暂停 · " + (q.reason || "") : q.running ? "运行中 " + q.running : "队列空闲"
  ]);
  cell("Glimmer-1.5", [
    online ? `在线 · ${strata.liveModel?.id || "Glimmer-1.5"}` : (strata?.liveError || "尚未确认模型在线"),
    `演化槽 1 · ${lane?.busy === true ? "忙碌" : lane?.busy === false ? "空闲" : "未知"}`,
    strata?.endpoint || "http://127.0.0.1:8081"
  ]);
  cell("下一步", [
    q.running ? "当前有细化任务，进入「细化」看阶段日志。" : "进入「选题」，选一条诊断交给 Glimmer-1.5。",
    "启动参数在 Interface · 接口，不在本页展开。"
  ]);
  sec.append(grid);
  const bar = n("div", "evo-toolbar");
  const toggle = n("button", null, q.paused ? "恢复演化" : "暂停演化");
  toggle.type = "button";
  toggle.onclick = async () => {
    toggle.disabled = true;
    try { await post("/api/evolution/queue", { paused: !q.paused }); await refresh(); }
    catch (e) { toggle.disabled = false; globalErr(e.message); }
  };
  const go = n("button", null, q.running ? "查看进行中的细化" : "去选题");
  go.type = "button";
  go.onclick = () => showStep(q.running ? "refine" : "pick");
  bar.append(toggle, go);
  sec.append(bar);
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
const gensOf = (id) => (S?.generations || []).filter((g) => effAssetId(g) === id);
const genById = (id) => (S?.generations || []).find((g) => g.genId === id) || null;
// 正式版 = 该资产最近一次晋升且未回滚的世代（state.live 同口径，取 promoted.at 最新）。
function liveOf(assetId) {
  const live = (S?.live || []).filter((l) => effAssetId(l) === assetId)
    .sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
  return live[0] || null;
}
const markOf = (g) => bannedOf(g.genId) ? "【禁晋升】"
  : g.rolledBack ? "【已回滚】"
  : liveOf(effAssetId(g))?.genId === g.genId ? "【正式】"
  : g.promoted ? "【曾晋升】" : "【候选】";
// 父链：选中世代 → 父代 → … → base，防整包覆盖先看清血统。
function parentChain(g) {
  const chain = []; let cur = g, guard = 0;
  while (cur && guard++ < 30) {
    chain.push(cur.genId);
    if (!cur.parent || cur.parent === "base") { chain.push("base"); break; }
    cur = genById(cur.parent);
    if (!cur) { chain.push("（父代不在谱系内）"); break; }
  }
  return chain.join(" ← ");
}

let focusScene=0;
function renderScenePlan(){
  const sec=body("evo-scene-body");
  const {rows,unassigned}=mapPlan(S.assets);
  const row=rows[focusScene];
  const total=rows.reduce((a,r)=>a+r.entries.length,0);
  const missing=rows.flatMap(r=>r.missing);
  const stats=n("p","evo-note",`${S.assets.length} 类资产 · 已归入 ${total} 条诊断 · ${S.generations.length} 个世代 · ${S.scores.length} 条评分记录。生成成功不代表实景通过。选定一条后，点「让 Glimmer-1.5 细化这一条」提交本机演化。`);
  const tabs=n("div","evo-route-tabs");
  rows.forEach((r,i)=>{
    const b=n("button",null,`0${i+1}　${r.title}`);
    b.append(n("small",null,`${r.priority}　${r.entries.length} 条诊断`));
    b.type="button";b.setAttribute("aria-pressed",String(i===focusScene));
    b.onclick=()=>{focusScene=i;renderScenePlan();sec.querySelector('[aria-pressed=true]').focus({preventScroll:true});};
    tabs.append(b);
  });
  sec.replaceChildren(stats,tabs,n("p","evo-aim",row.aim));
  if(missing.length||unassigned.length)sec.append(n("p","evo-note","待归类或复核编号　"+[...missing,...unassigned.map(x=>x.issue.id)].join("、")));
  const checks=n("div","evo-route-checks");
  for(const [label,text] of [["先做什么",row.first],["如何验收 · "+row.view,row.pass]]){
    const c=n("div","evo-dim");c.append(n("b",null,label),n("span",null,text));checks.append(c);
  }
  sec.append(checks,n("p","evo-note","每轮先复现，再查已有补丁。每次只交给 Glimmer 一条已复现的诊断。按同一时辰、天气、机位录制前后画面，人工复核后再决定晋升。"));
  const more=n("details");more.append(n("summary",null,`其余 ${Math.max(0,row.entries.length-3)} 条诊断`));
  row.entries.forEach(({asset,issue},i)=>{
    const gs=gensOf(asset.id).filter(g=>g.issueId===issue.id);
    const live=liveOf(asset.id);
    const candidate=gs.filter(g=>g.status==="done"&&!g.promoted&&!g.rolledBack&&!bannedOf(g.genId)).at(-1);
    const line=n("div","evo-route-line evo-toolbar");
    const go=n("button",null,"查看诊断");go.type="button";
    go.onclick=()=>{selectAsset(asset.id);showStep("pick");body("evo-issues-body").querySelector('[data-issue="'+issue.id+'"]')?.scrollIntoView({block:"start"});};
    const evolve=n("button",null,"让 Glimmer-1.5 细化这一条");evolve.type="button";
    evolve.onclick=()=>startEvolve(issue.id, asset.id);
    line.append(n("span",null,issue.id+"　"+issue.title),go,evolve);
    if(candidate){
      const older=live&&candidate.createdAt<live.at;
      const compare=n("button",null,`${older?"历史":"选取"} g${candidate.gen} 对比`);
      compare.title="A 为该代的父本，B 为所选补丁。历史世代可能早于现行版本，勿直接覆盖。";
      compare.type="button";
      compare.onclick=async()=>{
        selectAsset(asset.id);await selectGen(candidate.genId);
        showStep("review");
      };
      line.append(compare);
    }else line.append(n("small",null,gs.length?"查历史世代":"尚无世代"));
    (i<3?sec:more).append(line);
  });
  if(row.entries.length>3)sec.append(more);
}

function renderOverview() {
  const sec = body("evo-overview-body"); if (!sec) return; clear(sec);
  const q = S?.queue || {};
  const queueLine = q.paused ? "已暂停 · "+q.reason : q.running ? `运行中 ${q.running}` : "空闲（无运行中任务）";
  const waitLine = (q.waiting || []).length ? `等待 ${(q.waiting || []).join("、")}` : "等待队列空";
  const dims = n("div", "evo-dims");
  dims.style.gridTemplateColumns = "repeat(2, 1fr)";
  dims.style.alignItems = "start";
  const cell = (title, lines) => {
    const c = n("div", "evo-dim"); c.append(n("b", null, title));
    for (const line of lines) c.append(n("span", "evo-fit", line));
    dims.append(c);
  };
  cell("演化队列 · 槽 1", [queueLine, waitLine, "演化规划由本机 Glimmer-1.5（127.0.0.1:8081）完成，经 /api/evolution/evolve 提交"]);
  cell("正式版（最近晋升未回滚）", (S?.assets || []).map((a) => {
    const live = liveOf(a.id);
    return `${a.name || a.id}：${live ? live.genId + "（" + ts(live.at) + "）" : "base / 无晋升记录"}`;
  }));
  cell("禁晋升登记", BANNED.map((b) => `${b.prefix}* — ${b.why}`));
  cell("链外手改登记（晋升前逐项核对）", HAND_EDITS.map((h) => `${h.file} — ${h.what}`));
  const toggle=n("button",null,q.paused?"恢复演化":"暂停演化");
  toggle.type="button";
  toggle.onclick=async()=>{
    toggle.disabled=true;
    try{await post("/api/evolution/queue",{paused:!q.paused});await refresh();}
    catch(e){toggle.disabled=false;globalErr(e.message);}
  };
  sec.append(toggle,n("span","evo-note"," 只暂停演化，画境继续。恢复后从父代重做中断的推理。连续运行上限 30 分钟。"),dims);
  const hist = [];
  for (const g of S?.generations || []) {
    if (g.promoted?.at) hist.push({ at: g.promoted.at, text: `晋升 ${g.genId}${g.promoted.backupDir ? " · backup " + g.promoted.backupDir : ""}` });
    if (g.rolledBack?.at) hist.push({ at: g.rolledBack.at, text: `回滚 ${g.genId}` });
  }
  hist.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const box = n("div", "evo-mech");
  box.append(n("h4", null, "晋升 / 回滚历史（最近 12 条）"));
  const ul = n("ul", "evo-log");
  for (const h of hist.slice(0, 12)) {
    const li = n("li"); li.style.gridTemplateColumns = "150px 1fr";
    li.append(n("time", null, ts(h.at)), n("span", null, h.text)); ul.append(li);
  }
  if (!hist.length) ul.append(n("li", "evo-empty", "尚无晋升/回滚记录"));
  box.append(ul);
  box.append(n("p", "evo-note", "验收证据截图在 Mac artifacts/qwen4-evolution/shots/（只留最近约 10 张）；形态结论等用户眼睛判定，数据/零报错不替代画面。"));
  sec.append(box);
}

// The live register is independent of the local generation history.
function mountCreekAssets() {
  const box=body("evo-creek");
  const poses={call:"鸣叫",feed:"觅食",look:"顾盼",preen:"理羽",probe:"探啄"};
  const birds=register.map(([id,type,,,pose,revision])=>({
    id,name:types[type][0],pose:poses[pose]||pose,revision
  })).concat(residents);
  const tools=n("div","creek-tools");
  const search=n("input");
  search.type="search"; search.placeholder="按名称或编号查找";
  search.setAttribute("aria-label","查找禽鸟");
  const species=n("select");
  species.setAttribute("aria-label","按鸟型筛选");
  species.add(new Option("全部鸟型",""));
  for(const name of new Set(birds.map(b=>b.name))){
    species.add(new Option(name+" · "+birds.filter(b=>b.name===name).length,name));
  }
  const grid=n("div","creek-grid"),pager=n("div","creek-tools");
  const prev=n("button",null,"上一页"),next=n("button",null,"下一页");
  const status=n("span"); status.setAttribute("aria-live","polite");
  const count=n("b",null,"禽鸟 "+birds.length);
  tools.append(count,search,species);
  pager.append(prev,status,next);
  const landmarks=n("div","creek-grid");
  function link(title,detail,query){
    const a=n("a","creek-item");
    a.href="tiger.html?"+query; a.target="_blank"; a.rel="noopener";
    a.append(n("b",null,title),n("span",null,detail));
    return a;
  }
  landmarks.append(link("苍松","鳞皮 · 松针 · 栖枝","pine=1"),link("老梅","墨干 · 白梅 · 栖枝","plum=1"),
    link("卧石","上石 · 岩檐与凹口","scroll=4"),link("石台","下石 · 群鸟落脚处","scroll=4"));
  box.append(landmarks,tools,grid,pager);
  let page=0;
  function draw(){
    const q=search.value.trim().toLowerCase();
    const hits=birds.filter(b=>(!species.value||species.value===b.name)&&
      (b.name+b.id+b.pose).toLowerCase().includes(q));
    const start=page*8;
    clear(grid);
    for(const b of hits.slice(start,start+8)){
      const entry=link(b.name+" · "+b.id,(b.revision?"初始":"")+b.pose+(b.revision?" · 图录修订 "+b.revision:""),"bird="+b.id);
      entry.dataset.bird=b.id;
      grid.append(entry);
    }
    prev.disabled=!page; next.disabled=start+8>=hits.length;
    status.textContent=hits.length? (start+1)+"–"+Math.min(start+8,hits.length)+" / "+hits.length:"没有匹配的禽鸟";
  }
  search.oninput=species.onchange=()=>{page=0;draw()};
  prev.onclick=()=>{page--;draw()}; next.onclick=()=>{page++;draw()};
  draw();
}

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
    const live = liveOf(a.id);
    meta.append(n("span", null, `正式 ${live ? live.genId : "base"}`), n("span", null, `诊断 ${(a.issues || []).length} 条`), n("span", null, `生成成功 ${done}/${gs.length}`));
    card.append(meta);
    card.addEventListener("click", () => { selectAsset(a.id); showStep("pick"); });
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
    const btn = n("button", null, "让 Glimmer-1.5 细化这一条");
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

async function startEvolve(issueId, assetId) {
  if (assetId) selectAsset(assetId);
  const sec = root.querySelector("#evo-job");
  clearErr(sec);
  showStep("refine");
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
      if (st === "done" && job.genId === id) { await selectGen(id); showStep("review"); }
    }
  } catch (e) { errIn(sec, "轮询 job 失败：" + e.message); }
}

function renderJob() {
  const sec = body("evo-job-body"); clear(sec);
  if (!job) { sec.append(n("p", "evo-empty", "尚未发起细化任务。到「选题」选一条诊断，点「让 Glimmer-1.5 细化这一条」。")); return; }
  const head = n("div", "evo-job-head");
  head.append(n("b", null, job.genId), n("span", "evo-status " + (job.status === "done" ? "ok" : job.status === "failed" || job.status === "error" ? "no" : ""), "状态 " + (job.status || "—")), n("span", null, "进度 " + Math.round(pct(job.progress)) + "%"));
  sec.append(head);
  const bar = n("div", "evo-bar"); const i = n("i"); i.style.width = pct(job.progress) + "%"; bar.append(i); sec.append(bar);
  if (job.error) errIn(root.querySelector("#evo-job"), "任务错误：" + job.error);
  const log = n("ul", "evo-log");
  for (const l of job.stage_log || []) {
    const li = n("li", "evo-job-line"); const t = n("time", null, hhmmss(l.t)); const m = n("span", null, l.msg);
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

function fillLineage(sec, onlyAsset) {
  if (!sec) return;
  clear(sec);
  const gs = (S?.generations || []).filter((g) => !onlyAsset || effAssetId(g) === onlyAsset);
  if (!gs.length) { sec.append(n("p", "evo-empty", onlyAsset ? "该资产尚无世代。" : "尚无世代。")); return; }
  const byAsset = new Map();
  for (const g of gs) { const aid = effAssetId(g); if (!byAsset.has(aid)) byAsset.set(aid, []); byAsset.get(aid).push(g); }
  for (const [aid, list] of byAsset) {
    const a = assetOf(aid);
    const grp = n("div", "evo-group");
    const live = liveOf(aid);
    grp.append(n("h4", null, `${a ? a.name : aid} · ${list.length} 代 · 正式 ${live ? live.genId : "base"}`));
    const sorted = [...list].sort((x, y) => (y.gen || 0) - (x.gen || 0));
    for (const g of sorted) {
      const row = n("button", "evo-row" + (g.genId === selGen ? " on" : ""));
      row.type = "button"; row.dataset.gen = g.genId;
      const bits = [
        markOf(g), `第 ${g.gen} 代`, g.genId,
        "issue " + (g.issueId || "—"),
        "状态 " + (g.status || "—"),
        "父代 " + (g.parent || "—"),
        ts(g.createdAt),
        g.score != null ? "评分 " + num(g.score) : ""
      ].filter(Boolean);
      row.append(n("span", null, bits.join(" · ")));
      row.addEventListener("click", () => selectGen(g.genId));
      grp.append(row);
    }
    sec.append(grp);
  }
  const sel = selGen ? genById(selGen) : null;
  if (sel) sec.append(n("p", "evo-note", `选中父链：${parentChain(sel)}`));
}

function renderLineage() {
  fillLineage(body("evo-lineage-body"), selAsset);
  fillLineage(body("evo-lineage-all-body"), null);
}

async function selectGen(id) {
  selGen = id; bus.state.selectedGen = id;
  renderLineage(); renderActions(); renderScore(); renderCompareMeta();
  await loadGen(id, false);
  showStep("review");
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

function selectedGenError() {
  if (gen && gen.genId === selGen && gen.error) return String(gen.error);
  const listed = selGen ? genById(selGen) : null;
  return listed?.error ? String(listed.error) : "";
}

function renderDiff() {
  const sec = body("evo-diff-body"); clear(sec);
  if (!selGen) { sec.append(n("p", "evo-empty", "在谱系里选中一个世代。")); return; }
  if (!gen) { sec.append(n("p", "evo-empty", "尚未载入补丁详情。")); return; }
  const errText = selectedGenError();
  if (errText) {
    const errBox = n("div", "evo-err");
    errBox.id = "evoDiffErr";
    errBox.textContent = errText;
    sec.append(errBox);
  }
  const plan = n("div", "evo-plan");
  plan.append(n("h4", null, "Glimmer-1.5 的 PLAN"));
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
  const banned = selGen ? bannedOf(selGen) : null;
  p.disabled = !selGen || !!banned; r.disabled = !selGen;
  if (!selGen) { st.textContent = "未选中世代。"; return; }
  const g = genById(selGen);
  const risks = [];
  if (banned) risks.push(`禁晋升：${banned.why}，晋升按钮已禁用`);
  if (g) {
    risks.push(`标记 ${markOf(g)} · 父链 ${parentChain(g)}`);
    const files = (gen?.files || []).map((f) => f.path || f);
    const hit = HAND_EDITS.filter((h) => files.some((f) => String(f).endsWith(h.file.replace("frontend/", "")) || h.file.endsWith(String(f))));
    for (const h of hit) risks.push(`覆盖风险：候选含 ${h.file}，链外手改「${h.what}」须确认已携带`);
    const live = liveOf(effAssetId(g));
    if (live && live.genId !== g.genId && g.parent !== live.genId && g.parent !== "base")
      risks.push(`覆盖风险：父代 ${g.parent} 不是当前正式 ${live.genId} 也不是 base，晋升可能整包覆盖正式版改动`);
    if (g.parent === "base") risks.push("父本 base：链外手改靠 base 携带，晋升前仍须与正式版 diff");
  }
  st.textContent = `选中世代 ${selGen}${gen ? (gen.promoted ? " · 已晋升" : "") + (gen.rolledBack ? " · 已回滚" : "") : ""}` +
    (risks.length ? "\n" + risks.join("\n") : "");
  st.style.whiteSpace = "pre-line";
  let errBox = body("evoActionErr");
  if (!errBox) {
    errBox = n("div", "evo-err");
    errBox.id = "evoActionErr";
    body("evo-actions-body")?.append(errBox);
  }
  const errText = selectedGenError();
  errBox.hidden = !errText;
  errBox.textContent = errText;
}

async function doAction(kind) {
  if (!selGen) return;
  if (kind === "promote" && bannedOf(selGen)) {
    errIn(root.querySelector("#evo-actions"), `禁晋升世代 ${selGen}：${bannedOf(selGen).why}`);
    return;
  }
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
