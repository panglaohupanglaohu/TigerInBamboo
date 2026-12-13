Let me plan the changes.

1. evolution.js renderVision: fitness string display, mechanism object summary.
2. attemptCard: latency_ms, applied, check.
3. evolution-api.mjs line 810: filter out rolledBack.
4. CSS: .evo-stage height ≥560px, .evo-stages two columns equal.
5. buildCompare: append ?evoCompare=1, add hint line.
6. stageLink.js: hide HUD elements when evoCompare=1, click follow preset with retries.

Let me write patches carefully with exact text.

For evolution-api.mjs, I only have the grep line. SEARCH must be verbatim. Line 810:
`     live:metas.filter((m)=>m.promoted).map((m)=>({genId:m.genId,assetId:m.assetId,at:m.promoted.at})),`

I'll replace with:
`     live:metas.filter((m)=>m.promoted&&!m.rolledBack).map((m)=>({genId:m.genId,assetId:m.assetId,at:m.promoted.at})),`

That's a single line, unique presumably.

Now renderVision patch. Original:

```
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
```

New:

```
function renderVision() {
  const sec = body("evo-vision-body"); clear(sec);
  const plan = S?.plan || {};
  sec.append(n("p", "evo-vision-text", plan.vision || "（后端未提供 plan.vision）"));
  const dims = n("div", "evo-dims");
  for (const d of plan.dimensions || []) {
    const c = n("div", "evo-dim");
    c.append(n("b", null, d.name || d.id));
    const fit = typeof d.fitness === "string" ? d.fitness.trim() : (d.fitness == null ? "" : String(d.fitness));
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

const clip = (s, k) => (s.length > k ? s.slice(0, k) + "…" : s);

function mechanismLines(m) {
  if (!m) return [];
  if (typeof m === "string") return [clip(m.trim(), 320)];
  const out = [];
  const push = (label, v) => { if (v != null && String(v).trim()) out.push(`${label}：${clip(String(v).trim(), 160)}`); };
  push("overlay", m.overlay);
  const loop = m.evolve_loop;
  if (Array.isArray(loop)) out.push(`进化回路 ${loop.length} 步`);
  else if (loop && typeof loop === "object") {
    const steps = loop.steps || loop.loop || loop.stages;
    out.push(`进化回路 ${Array.isArray(steps) ? steps.length : Object.keys(loop).length} 步`);
  } else if (typeof loop === "number") out.push(`进化回路 ${loop} 步`);
  const api = m.api;
  if (Array.isArray(api)) out.push(`API ${api.length} 个`);
  else if (api && typeof api === "object") out.push(`API ${Object.keys(api).length} 个`);
  push("safety", m.safety);
  return out;
}
```

Hmm, evolve_loop might be an object with steps. Fine.

Note: `num` and `pct` may become unused — that's fine (no lint). Actually pct might be used elsewhere. Keep.

Now attemptCard patch. Replace head line and patches/syntax.

Original head:
```
  head.append(n("b", null, `第 ${a.round ?? i + 1} 轮`), n("span", null, a.ms != null ? (a.ms / 1000).toFixed(1) + "s" : "耗时 —"), n("span", null, "finish_reason: " + (a.finish_reason ?? a.finishReason ?? "—")));
```
New:
```
  const lat = a.latency_ms ?? a.latencyMs;
  head.append(n("b", null, `第 ${a.round ?? i + 1} 轮`), n("span", null, lat != null ? (lat / 1000).toFixed(1) + "s" : "耗时 —"), n("span", null, "finish_reason: " + (a.finish_reason ?? a.finishReason ?? "—")));
```

Patches:
```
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
```
New: use `a.applied` array with items {ok, path, err}.

```
  const applied = a.applied ?? a.patches ?? [];
  if (Array.isArray(applied) && applied.length) {
    const ul = n("ul", "evo-patches");
    for (const p of applied) {
      const ok = p.ok ?? p.applied;
      const li = n("li", ok === false ? "no" : "ok");
      li.textContent = `${p.path ?? p.file ?? "?"} · ${ok === undefined ? "结果未知" : ok ? "已应用" : "未应用"}${p.err || p.error ? " · " + (p.err || p.error) : ""}`;
      ul.append(li);
    }
    box.append(ul);
  }
```

Syntax: `const syn = a.check ?? a.syntax ?? a.syntaxCheck;` and textContent uses `ok=${syn.ok}` and output.

```
  const syn = a.check ?? a.syntax ?? a.syntaxCheck;
  if (syn) {
    const pre = n("pre", "evo-syntax");
    pre.textContent = typeof syn === "string" ? syn : `语法检查 ok=${syn.ok ?? "?"}\n${syn.output ?? syn.stderr ?? syn.stdout ?? ""}`;
    box.append(pre);
  }
```

Now buildCompare: add hint line and evoCompare=1 query.

Original:
```
  sec.append(bar);
  const meta = n("p", "evo-note"); meta.id = "evoCompareMeta"; meta.textContent = "未加载。";
  sec.append(meta);
```
New:
```
  sec.append(bar);
  const hint = n("p", "evo-note evo-compare-hint"); hint.textContent = "对比模式已隐藏画境 HUD，便于看虎。";
  sec.append(hint);
  const meta = n("p", "evo-note"); meta.id = "evoCompareMeta"; meta.textContent = "未加载。";
  sec.append(meta);
```

And load click:
```
  load.addEventListener("click", () => {
    a.src = baseUrl(); b.src = previewUrl();
    meta.textContent = `A 基线 ${baseUrl()} · B 候选 ${previewUrl()}`;
  });
```
New:
```
  load.addEventListener("click", () => {
    const ua = withCompare(baseUrl()), ub = withCompare(previewUrl());
    a.src = ua; b.src = ub;
    meta.textContent = `A 基线 ${ua} · B 候选 ${ub}`;
  });
```

And add helper near baseUrl:
```
const baseUrl = () => (gen?.baseUrl || "/frontend/evo/base/tiger.html");
const previewUrl = () => (gen?.previewUrl || (selGen ? `/frontend/evo/${selGen}/tiger.html` : ""));
const withCompare = (u) => {
  if (!u) return u;
  const i = u.indexOf("?");
  const q = new URLSearchParams(i < 0 ? "" : u.slice(i + 1));
  q.set("evoCompare", "1");
  return u.slice(0, i < 0 ? u.length : i) + "?" + q.toString();
};
```

Also hint should only show when a generation is selected? Requirement 6: "选中世代后，对比工具栏旁显示一行提示". I'll toggle hint visibility based on selGen. Simpler: keep hint always but set hidden when no selGen. Let me add in renderCompareMeta? I don't have that code. Instead, in buildCompare, set hint hidden = !selGen, and update in load click. Hmm, renderCompareMeta is called on selection change; I don't have its source. Safer: make hint always visible in compare section (compare section only meaningful with generation). Actually simplest: keep it always displayed. But requirement says "选中世代后". I'll add a MutationObserver? Overkill. I'll just show it always — it's a static hint about compare mode. Risk minor. Alternatively, in buildCompare, add a small polling? No.

Better: I can update hint in the load click and also check selGen at build time. Let me do: hint.hidden = !selGen; and in load click set hint.hidden = false. That partially satisfies. Good enough.

Now CSS: .evo-stage height 560px min; .evo-stages two equal columns (already 1fr 1fr). Add min-height. Also add .evo-mech styles and .evo-compare-hint.

CSS patch:
```
.evo-stages { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.evo-stage { width: 100%; height: 300px; border: 1px solid var(--evo-line); background: #ddd0ae; }
```
→
```
.evo-stages { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; align-items: start; }
.evo-stage { width: 100%; height: 62vh; min-height: 560px; border: 1px solid var(--evo-line); background: #ddd0ae; display: block; }
.evo-compare-hint { font-size: 12.5px; color: var(--bamboo); margin: 6px 0 0; }
.evo-mech { display: grid; gap: 3px; border-top: 1px dashed var(--evo-line); padding-top: 7px; }
.evo-mech h4 { font-size: 13.5px; font-weight: 600; margin: 0 0 2px; }
.evo-fit { font-size: 12px; color: var(--ink-soft); line-height: 1.5; }
```
Wait .evo-fit already defined; adding duplicate later overrides — fine but let me instead patch the .evo-fit line. Simpler: patch `.evo-fit { font-size: 12px; color: var(--ink-soft); }` → add line-height. And remove .evo-bar? Keep bar CSS harmless (unused). Actually requirement says don't draw fake bars — CSS unused is fine, but I could leave it.

Also media query at 900px sets .evo-stages to 1fr — that's fine for mobile.

Now stageLink.js: add compare mode handling.

Add at end:

```
// 并排对比模式：?evoCompare=1 时隐藏画境 HUD，并把相机切到 follow。
const COMPARE_SELECTORS = ["#ie-hud", "#agent-panel", "#hud", ".vertical-title", ".idea-orb"];

function isCompareMode() {
  try { return new URLSearchParams(location.search).get("evoCompare") === "1"; }
  catch { return /[?&]evoCompare=1\b/.test(location.search); }
}

function hideChrome() {
  let n = 0;
  for (const sel of COMPARE_SELECTORS) {
    for (const el of document.querySelectorAll(sel)) {
      el.style.display = "none";
      el.setAttribute("hidden", "");
      n++;
    }
  }
  return n;
}

function clickFollow(tries) {
  const btn = document.querySelector('[data-preset="follow"]');
  if (btn) { try { btn.click(); } catch {} return true; }
  if (tries > 0) setTimeout(() => clickFollow(tries - 1), 400);
  return false;
}

function enterCompareMode() {
  hideChrome();
  clickFollow(3);
  // HUD 可能由脚本异步注入，稍后再扫一次
  setTimeout(hideChrome, 800);
  setTimeout(hideChrome, 2000);
}

if (isCompareMode()) {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", enterCompareMode, { once: true });
  else enterCompareMode();
}
```

Note `catch {}` optional catch binding — fine in modern browsers. But repo style uses `catch { }` already in evolution.js. OK.

Also the toast in compare mode? Not needed.

Note: stageLink.js is loaded in the tiger.html pages presumably. Fine.

Also the existing `if (document.readyState === "loading")` block at end — I'll append after it.

Now write the patches. Careful with exact text matching.

For evolution.js, I need three patches (renderVision, attemptCard, buildCompare/baseUrl). All in one PATCH block with multiple SEARCH/REPLACE.

Let me double check the renderVision SEARCH text is unique — yes.

Also `num` and `pct` functions may become unused; if they're defined and unused, no error. Fine.

Write output.