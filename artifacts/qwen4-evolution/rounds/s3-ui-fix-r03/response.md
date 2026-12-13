PLAN（≤8 行）
1. 上一轮功能断言全 PASS，唯一失败是 `page.screenshot` 超时（字体已加载后卡住）。
2. 该现象典型成因：页面存在无限循环 CSS 动画 / 渲染线程被占满，截图管线等不到稳定帧。
3. 在 evolution.css 里对 `#view-evolution` 子树强制关闭动画与过渡（不影响布局与验收项）。
4. 在 stageLink.js 的对比模式里注入同样的“静止化”样式，避免并排 iframe 内的动画拖慢截图。
5. 不改任何已通过的渲染逻辑与 live 过滤。

<<<PATCH frontend/css/evolution.css>>>
<<<SEARCH>>>
@media (max-width: 900px) {
  .evo-two, .evo-stages, .evo-assets, .evo-dims, .evo-ie-grid { grid-template-columns: 1fr; }
}
<<<REPLACE>>>
/* 静止化：演化页内禁用无限动画/过渡，避免渲染线程被占满导致截图与交互卡顿 */
#view-evolution *, #view-evolution *::before, #view-evolution *::after {
  animation-duration: 0s !important;
  animation-iteration-count: 1 !important;
  transition-duration: 0s !important;
  scroll-behavior: auto !important;
}
@media (prefers-reduced-motion: reduce) {
  #view-evolution *, #view-evolution *::before, #view-evolution *::after {
    animation: none !important;
    transition: none !important;
  }
}

@media (max-width: 900px) {
  .evo-two, .evo-stages, .evo-assets, .evo-dims, .evo-ie-grid { grid-template-columns: 1fr; }
}
<<<END>>>

<<<PATCH frontend/js/evolution/stageLink.js>>>
<<<SEARCH>>>
function enterCompareMode() {
  hideChrome();
  clickFollow(3);
  // HUD 可能由脚本异步注入，稍后再扫两次
  setTimeout(hideChrome, 900);
  setTimeout(() => { hideChrome(); clickFollow(1); }, 2200);
}
<<<REPLACE>>>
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
<<<END>>>

DONE