PLAN:
1. evolution.js：renderVision 改为显示 fitness 字符串全文（截 120 字）+ mechanism 对象四行摘要，去掉百分比条。
2. evolution.js：attemptCard 用 latency_ms / applied / check。
3. evolution.js：buildCompare 追加 `?evoCompare=1`，工具栏下加提示行。
4. evolution.css：.evo-stage 高度 ≥560px、.evo-stages 两列等宽，补 .evo-mech / 提示样式。
5. stageLink.js：`evoCompare=1` 时隐藏 HUD 类元素并重试点击 follow 预设。
6. evolution-api.mjs：live 过滤排除 rolledBack。

<<<PATCH frontend/js/evolution/evolution.js>>>
<<<SEARCH>>>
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
<<<REPLACE>>>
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
<<<END>>>
<<<PATCH frontend/js/evolution/evolution.js>>>
<<<SEARCH>>>
  head.append(n("b", null, `第 ${a.round ?? i + 1} 轮`), n("span", null, a.ms != null ? (a.ms / 1000).toFixed(1) + "s" : "耗时 —"), n("span", null, "finish_reason: " + (a.finish_reason ?? a.finishReason ?? "—")));
<<<REPLACE>>>
  const lat = a.latency_ms ?? a.latencyMs;
  head.append(n("b", null, `第 ${a.round ?? i + 1} 轮`), n("span", null, lat != null ? (lat / 1000).toFixed(1) + "s" : "耗时 —"), n("span", null, "finish_reason: " + (a.finish_reason ?? a.finishReason ?? "—")));
<<<END>>>
<<<PATCH frontend/js/evolution/evolution.js>>>
<<<SEARCH>>>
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
<<<REPLACE>>>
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
<<<END>>>
<<<PATCH frontend/js/evolution/evolution.js>>>
<<<SEARCH>>>
  sec.append(bar);
  const meta = n("p", "evo-note"); meta.id = "evoCompareMeta"; meta.textContent = "未加载。";
  sec.append(meta);
<<<REPLACE>>>
  sec.append(bar);
  const hint = n("p", "evo-note evo-compare-hint");
  hint.id = "evoCompareHint";
  hint.textContent = "对比模式已隐藏画境 HUD，便于看虎。";
  hint.hidden = !selGen;
  sec.append(hint);
  const meta = n("p", "evo-note"); meta.id = "evoCompareMeta"; meta.textContent = "未加载。";
  sec.append(meta);
<<<END>>>
<<<PATCH frontend/js/evolution/evolution.js>>>
<<<SEARCH>>>
  load.addEventListener("click", () => {
    a.src = baseUrl(); b.src = previewUrl();
    meta.textContent = `A 基线 ${baseUrl()} · B 候选 ${previewUrl()}`;
  });
<<<REPLACE>>>
  load.addEventListener("click", () => {
    const ua = withCompare(baseUrl()), ub = withCompare(previewUrl());
    a.src = ua; b.src = ub;
    hint.hidden = false;
    meta.textContent = `A 基线 ${ua} · B 候选 ${ub}`;
  });
<<<END>>>
<<<PATCH frontend/js/evolution/evolution.js>>>
<<<SEARCH>>>
const baseUrl = () => (gen?.baseUrl || "/frontend/evo/base/tiger.html");
const previewUrl = () => (gen?.previewUrl || (selGen ? `/frontend/evo/${selGen}/tiger.html` : ""));
<<<REPLACE>>>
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
<<<END>>>

<<<PATCH frontend/css/evolution.css>>>
<<<SEARCH>>>
.evo-fit { font-size: 12px; color: var(--ink-soft); }
<<<REPLACE>>>
.evo-fit { font-size: 12px; color: var(--ink-soft); line-height: 1.55; }
.evo-mech { display: grid; gap: 3px; border-top: 1px dashed var(--evo-line); padding-top: 7px; }
.evo-mech h4 { font-size: 13.5px; font-weight: 600; margin: 0 0 2px; }
<<<END>>>
<<<PATCH frontend/css/evolution.css>>>
<<<SEARCH>>>
.evo-stages { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.evo-stage { width: 100%; height: 300px; border: 1px solid var(--evo-line); background: #ddd0ae; }
<<<REPLACE>>>
.evo-stages { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; align-items: start; }
.evo-stage { display: block; width: 100%; height: 64vh; min-height: 560px; border: 1px solid var(--evo-line); background: #ddd0ae; }
.evo-compare-hint { margin: 6px 0 0; font-size: 12.5px; color: var(--bamboo); }
<<<END>>>

<<<PATCH frontend/js/evolution/stageLink.js>>>
<<<SEARCH>>>
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {}, { once: true });
}
<<<REPLACE>>>
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {}, { once: true });
}

// 并排对比模式：URL 带 ?evoCompare=1 时隐藏画境 HUD，并把相机切到 follow。
const COMPARE_HIDE = ["#ie-hud", "#agent-panel", "#hud", ".vertical-title", ".idea-orb"];

function isCompareMode() {
  try {
    return new URLSearchParams(location.search).get("evoCompare") === "1";
  } catch (err) {
    return /[?&]evoCompare=1(&|$)/.test(location.search);
  }
}

function hideChrome() {
  let count = 0;
  for (const sel of COMPARE_HIDE) {
    let els = null;
    try { els = document.querySelectorAll(sel); } catch (err) { continue; }
    for (const el of els) {
      el.style.display = "none";
      el.setAttribute("hidden", "");
      count++;
    }
  }
  return count;
}

function clickFollow(tries) {
  let btn = null;
  try { btn = document.querySelector('[data-preset="follow"]'); } catch (err) { btn = null; }
  if (btn) {
    try { btn.click(); } catch (err) { /* 忽略 */ }
    return true;
  }
  if (tries > 0) setTimeout(() => clickFollow(tries - 1), 400);
  return false;
}

function enterCompareMode() {
  hideChrome();
  clickFollow(3);
  // HUD 可能由脚本异步注入，稍后再扫两次
  setTimeout(hideChrome, 900);
  setTimeout(() => { hideChrome(); clickFollow(1); }, 2200);
}

if (isCompareMode()) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", enterCompareMode, { once: true });
  } else {
    enterCompareMode();
  }
}
<<<END>>>

<<<PATCH tools/evolution-api.mjs>>>
<<<SEARCH>>>
     live:metas.filter((m)=>m.promoted).map((m)=>({genId:m.genId,assetId:m.assetId,at:m.promoted.at})),
<<<REPLACE>>>
     live:metas.filter((m)=>m.promoted&&!m.rolledBack).map((m)=>({genId:m.genId,assetId:m.assetId,at:m.promoted.at})),
<<<END>>>

DONE