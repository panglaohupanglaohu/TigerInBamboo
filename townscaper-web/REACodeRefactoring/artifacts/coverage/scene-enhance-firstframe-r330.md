# r330 · 默认页「场景组合」的视觉属性必须落在首帧之前（1707490932017279035 / 1707497006640365880）

> 对应 `learn/coverage-progress.json` 的 `next[1]`（r329 新立「场景组合异步改视觉属性，需拍板」）里的
> **① 号路线**：组合在首帧之前落地，**不动视觉语言**。本轮把这条路收窄成「只把视觉属性同步前置」，
> 六项能力仍异步叠加 —— 于是不需要产品拍板，也不拖首屏。

- 帧数 / fps / 时长：本项是**页面时序缺陷**，不依赖新抽帧；片内依据沿用 r329 的 `sheet-00` 全片复核
  （`artifacts/coverage/1707490932017279035-review*.md`），本轮的判定对象是「同一页面的时间轴」。
- 原文：见 `1707490932017279035-review*.md`（灌木带宽度随崖高缩放、高崖每层台阶线挂一条灌木带）。

## 逐帧观察（本轮看的是页面时间轴，不是片子）

量具 `tests/scene-enhance-firstframe-browser.cjs` 从 `window.rea.view` 可读的第一刻起，以 **10ms** 轮询
直读 `shrubColor` / `shrubStyle`，任一取值变化即落痕。改前实测（900×700，SwiftShader，`?scene=terrain`）：

| 时刻 | 事件 | 读数 |
| --- | --- | --- |
| 1884–1896ms | first-paint / first-contentful-paint | — |
| 7751ms | `window.rea` 可读，首帧场景态 | `#e2723f` / width .5 / ragged .22 / shadow 1 / cover .5 |
| **11383ms** | 组合落地，样式被改写 | `#b7a16a` / .12 / .035 / .16 / .6 |

即：画面先用默认档（.5 宽鲑橙）画了约 3.6 秒，然后**整片换色**。这就是 r329 记的「落地前 0.5 宽鲑橙、
落地后 0.12 宽褐黄」的中间过程——r329 只测了终态，没测落地时刻。

改后同页面：

| 时刻 | 事件 | 读数 |
| --- | --- | --- |
| 1884ms | first-paint | — |
| 7871ms | `window.rea` 可读，首帧场景态 | `#b7a16a` / .12 / .035 / .16 / .6（**已经是组合档**） |
| 13298ms | 组合六项能力落地完成 | 无样式变化 |

## 判定

**有机制，且是真缺陷（不是夹具问题）**：`src/ui/scene-enhancement.js` 的 `set(true)` 依次 `await` 六项能力，
**最后**才写 `setShrubStyle(...)`；而 `src/world/app.js` 的 `requestAnimationFrame(frame)` 在
`mountEnvironmentPanel(view, …)`（app.js:589）**之前**就注册了渲染循环 ⇒ 首帧必然用默认档画出去。

关键分辨（决定改法，而不是改判据）：

- 六项能力（云影 / 表面阴影 / 旗帜风场 / 墙根折卡 / 草线 / 灌木带）都是**叠加**——晚到只是逐项出现，
  不属于「画面跳变」；
- `setShrubStyle` 是**改写页面既有观感**（宽 .5→.12、色 #e2723f→#b7a16a），晚到就是整片换色；
- 所以只有它必须同步前置，其余六项保持异步 —— 这样既不改视觉语言（终态完全一致），也不拖首屏
  （`setShrubStyle` 只写 uniform，`view.js:629` 无材质重建）。

顺带证伪「组合整体前置」这条更粗的路：整链落地实测 **13298−7871 ≈ 5.4s**（本机 SwiftShader），
若把首帧等在这条链后面，首屏会推迟 5 秒以上，不可接受。

## 代码落点与差距

- `src/ui/scene-enhancement.js:20–32`：`setShrubStyle` 从「六项 await 之后」提到「第一个 await 之前」，
  条件从 `!before[5]` 换成等价的 `!shrubbandOn`（= `view.c11?.on.shrubband` 或 URL `?c11=` 里带它），
  保证「灌木带已开时不许覆盖样式」这条旧语义不变；`styleBefore` 快照同步前移，`restoreStyle()` 不变。
- `import {installC11,C11_KEYS,parseC11}`：补 `parseC11`（同一模块，无额外加载）。
- **没做**（留给拍板）：② 号路线「组合不再改 `shrubColor`」——那才是改视觉语言，本轮不碰。
- 残余：六项能力**仍**在 7.8–13.3s 之间逐项出现（本机 SwiftShader 口径；真机 GPU 应快一个量级）。
  这属于「渐进增强」，不是换色。

## 验证

```bash
NODE_PATH=/tmp/pw-shim:/Users/panglaohu/Downloads/TigerInBamboo/REA-agent/node_modules \
  node tests/scene-enhance-firstframe-browser.cjs
```

- 改前：**FAIL 6/8** —— `②全程只有 1 个状态取值` 失败（两条：7751ms `#e2723f/w0.5` → 11383ms `#b7a16a/w0.12`）。
- 改后：**ALL PASS 10/10**（读数见上表）：
  - ①无漏采窗口：首条状态距 rea 可读 0ms；
  - ②全程只有 1 个状态取值；末值 = `#b7a16a` / .12/.035/.16/.6；`enabled()` 在 13298ms 转 true；
  - ③反向对照 `?enhance=0`：全程恒定 `#e2723f` / .5/.22/1/.5、`enabled()` 恒 false；
  - ④无 pageerror / console error；
  - ⑤开→关还原：`before` 与 `after` 逐字段相同（`#e2723f` .5/.22/1/.5），证明快照前移后「对照原效果」不失真。

原始读数落 `artifacts/coverage/_scene-enhance-firstframe-r330.json`。

## 口径（新立第 182 条）

**「异步落地」要分叠加与改写**：往画面上**加**东西（图层、描边、粒子）晚到只是渐进增强；**改写**已有观感
（颜色、宽度、调色板）晚到就是画面跳变。凡是改写已有观感的，必须在第一帧之前同步落下，
哪怕它的「正式落地」是异步链里的最后一步。配套量具口诀：**rAF 采样在这种页面上不可用**（900×700 地形页
实测 0.27fps，6000ms 只采到 2 帧，200–800ms 的那次变化会被整段跳过），要 `setInterval(10ms)` 直读 uniform。
