// Interactive Engine · 画境内 HUD：把引擎此刻的时辰、天气、族群、裁决与事件志摆在画边。
import { IE_NAME, WEATHER, WEATHER_KEYS } from "./manifest.js";

const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const PREY = { pheasant: "猎锦鸡", fish: "猎溪鱼", rest: "歇息" };
const SPEEDS = [1, 5, 20];

export function mountEngineHud(engine) {
  const root = document.createElement("aside");
  root.className = "ie-hud"; root.id = "ie-hud";
  root.innerHTML = `
    <button class="ie-head" type="button" aria-expanded="true" title="收起 / 展开">
      <b>${IE_NAME}</b>
      <span class="ie-brain"><i class="ie-dot" data-k="dot"></i><span data-k="brain">本机 Glimmer-1.5 · 待命</span></span>
    </button>
    <div class="ie-body">
      <div class="ie-clock"><strong data-k="clock">—</strong><span data-k="phase">—</span></div>
      <div class="ie-day" title="一昼夜 20 分钟"><i data-k="dayMark"></i></div>
      <div class="ie-row">
        <span class="ie-label">天气</span>
        <span class="ie-chips">${WEATHER_KEYS.map((k) => `<span class="ie-chip" data-w="${k}" title="${WEATHER[k].label}：${WEATHER[k].desc}">${WEATHER[k].label}</span>`).join("")}</span>
        <span data-k="wleft" title="距下次换天">—</span>
      </div>
      <div>
        <div class="ie-row"><span class="ie-label">竹</span><span data-k="bamboo">—</span></div>
        <div class="ie-stage" title="笋 / 幼竹 / 成竹 / 老竹 / 凋零"><i></i><i></i><i></i><i></i><i></i></div>
      </div>
      <dl class="ie-kv">
        <dt>芦苇</dt><dd data-k="reed">—</dd>
        <dt>溪鱼</dt><dd data-k="fish">—</dd>
        <dt>锦鸡</dt><dd data-k="bird">—</dd>
        <dt>虎·母</dt><dd data-k="actors">—</dd>
        <dt>饱腹</dt><dd data-k="needs">—</dd>
      </dl>
      <div class="ie-narr" data-k="narr">—</div>
      <div class="ie-sec">裁决<span data-k="dmeta">尚未决策</span></div>
      <ul class="ie-list" data-k="verdicts"></ul>
      <div class="ie-sec">事件志<span data-k="next">—</span></div>
      <ul class="ie-list" data-k="log"></ul>
      <div class="ie-ctl">
        ${SPEEDS.map((s) => `<button type="button" data-speed="${s}" title="世界流速">×${s}</button>`).join("")}
        <button type="button" data-act="decide" title="立刻向本机 Glimmer-1.5 请一次决策">请决策</button>
        <span class="grow"></span>
        <a href="engine.html" target="_blank" rel="noopener">能力图谱 ↗</a>
      </div>
    </div>`;
  document.body.appendChild(root);
  const $ = (k) => root.querySelector(`[data-k="${k}"]`);
  const el = Object.fromEntries(["dot", "brain", "clock", "phase", "dayMark", "wleft", "bamboo", "reed", "fish", "bird", "actors", "needs", "narr", "dmeta", "verdicts", "next", "log"].map((k) => [k, $(k)]));
  const chips = [...root.querySelectorAll(".ie-chip")], stage = [...root.querySelectorAll(".ie-stage i")], speedBtns = [...root.querySelectorAll("[data-speed]")];

  const head = root.querySelector(".ie-head");
  let folded = false;
  try { folded = localStorage.getItem("ie.hud.folded") === "1"; } catch { /* 隐私模式 */ }
  let temporary = false;
  const setFold = (v) => {
    folded = v;
    root.classList.toggle("folded", v || temporary);
    head.setAttribute("aria-expanded", String(!v && !temporary));
  };
  setFold(folded);
  head.addEventListener("click", () => {
    const next = !(folded || temporary);
    temporary = false;
    setFold(next);
    try { localStorage.setItem("ie.hud.folded", next ? "1" : "0"); } catch { /* 隐私模式 */ }
  });
  root.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.speed) engine.command({ type: "timeScale", value: +b.dataset.speed });
    else if (b.dataset.act === "decide") engine.command({ type: "decide" });
    render();
  });

  let lastVerdictKey = "", lastLogId = -1;
  function render() {
    const s = engine.snapshot();
    const br = s.brain;
    el.dot.className = "ie-dot " + (br.pending ? "busy" : br.online === true ? "on" : br.online === false ? "off" : "");
    el.brain.textContent = br.pending ? "本机 Glimmer-1.5 · 思量中" : br.online === true ? `本机 Glimmer-1.5 · ${(br.lastMs / 1000).toFixed(1)}s` : br.online === false ? "Glimmer-1.5 未应 · 本能代行" : "本机 Glimmer-1.5 · 待命";
    if (folded) return;
    el.clock.textContent = `${s.shichen} ${s.clock}`;
    el.phase.textContent = `${s.phase} · ${s.sky.desc}`;
    el.dayMark.style.left = `${(((s.dayProgress - 0) % 1) * 100).toFixed(2)}%`;
    for (const c of chips) c.classList.toggle("on", c.dataset.w === s.weather.kind);
    el.wleft.textContent = `换天 ${mmss(s.weather.left)}`;
    const b = s.flora.bamboo;
    el.bamboo.textContent = `${s.flora.bambooTotal}/${s.flora.bambooCap} · 笋${b.shoot} 幼${b.young} 成${b.mature} 老${b.old} 凋${b.wither}`;
    [b.shoot, b.young, b.mature, b.old, b.wither].forEach((n, i) => { stage[i].style.flexGrow = String(n); });
    const r = s.flora.reed;
    el.reed.textContent = `${s.flora.reedTotal}/${s.flora.reedCap} 丛 · 芽${r.sprout} 穗${r.plume} 枯${r.wither + r.fall}`;
    el.fish.textContent = `成${s.fish.adult} 幼${s.fish.fry} / 容纳${s.fish.K}（上限${s.fish.cap}）`;
    el.bird.textContent = `成${s.pheasant.adult} 雏${s.pheasant.chick} / 容纳${s.pheasant.K}（上限${s.pheasant.cap}）`;
    el.needs.textContent = `虎 ${Math.round(s.needs.tiger.value * 100)}% ${s.needs.tiger.text} · 母 ${Math.round(s.needs.mother.value * 100)}% ${s.needs.mother.text}`;
    el.actors.textContent = `${PREY[s.actors.tigerPrey]}（${s.actors.tiger || "巡游"}）· ${s.actors.mother}`;
    el.narr.textContent = s.narration;
    for (const sb of speedBtns) sb.classList.toggle("on", +sb.dataset.speed === s.timeScale);
    el.next.textContent = br.pending ? "决策中…" : `下次决策 ${mmss(s.nextDecisionIn)}`;
    const d = s.decision;
    if (d) {
      const key = `${d.at}:${d.verdicts.length}`;
      if (key !== lastVerdictKey) {
        lastVerdictKey = key;
        el.dmeta.textContent = `${d.clock} · ${["glimmer","qwen4"].includes(d.source) ? `Glimmer-1.5 ${(d.ms / 1000).toFixed(1)}s` : "本能"}`;
        el.verdicts.replaceChildren(...d.verdicts.slice(0, 7).map((v) => {
          const li = document.createElement("li"); li.className = v.ok ? "ok" : "no";
          const span = document.createElement("span"); span.textContent = `${v.item}：${v.text}`; li.append(span); return li;
        }));
      }
    }
    const tail = s.log.filter((e) => e.kind !== "brain").slice(-4);
    const lastId = tail.length ? tail[tail.length - 1].id : -1;
    if (lastId !== lastLogId) {
      lastLogId = lastId;
      el.log.replaceChildren(...tail.reverse().map((e) => {
        const li = document.createElement("li"); li.className = "ev";
        const t = document.createElement("time"); t.textContent = e.clock;
        const span = document.createElement("span"); span.textContent = e.text; li.append(t, span); return li;
      }));
    }
  }

  let cd = 0;
  render();
  return { root, render, compact(v) { temporary = v; setFold(folded); }, update(dt) { cd -= dt; if (cd <= 0) { cd = 0.5; render(); } } };
}
