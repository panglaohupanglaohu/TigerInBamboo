PLAN：仅缺 stageLink.js 与 tiger.html 的 script 追加；其余文件已在盘上。输出两个块。

<<<FILE frontend/js/evolution/stageLink.js>>>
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
<<<END>>>

<<<PATCH frontend/tiger.html>>>
<<<SEARCH>>>
<script type="module" src="js/main.js"></script>
<<<REPLACE>>>
<script type="module" src="js/main.js"></script>
   <script type="module" src="js/evolution/stageLink.js"></script>
<<<END>>>

DONE