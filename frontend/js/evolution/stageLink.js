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
  const text = `Glimmer-1.5 演化已${verb}：${asset} ${genId}，${isOverlay() ? "覆盖层预览不重载" : "1.5 秒后重载画境"}`;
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

function stillify() {
  try {
    if (document.getElementById("evoCompareStill")) return;
    const st = document.createElement("style");
    st.id = "evoCompareStill";
    st.textContent = [
      "*,*::before,*::after{animation-duration:0s!important;animation-iteration-count:1!important;transition-duration:0s!important;}"
    ].join("");
    (document.head || document.documentElement).append(st);
  } catch (err) { /* 忽略 */ }
}

function enterCompareMode() {
  hideChrome();
  stillify();
  clickFollow(3);
  // HUD 可能由脚本异步注入，稍后再扫两次
  setTimeout(() => { hideChrome(); stillify(); }, 900);
  setTimeout(() => { hideChrome(); stillify(); clickFollow(1); }, 2200);
}

if (isCompareMode()) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", enterCompareMode, { once: true });
  } else {
    enterCompareMode();
  }
}
