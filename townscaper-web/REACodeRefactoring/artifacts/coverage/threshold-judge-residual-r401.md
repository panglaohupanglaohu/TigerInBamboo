# 阈值判据普查残差 2 支（`corner-footprint-browser` / `ui-interaction-browser`）· 无片（测试级收口）

- 帧数 / fps / 时长：**无片**（本轮不是 clip 级收口，不动任何片子的 status；285/285 账面不变）
- 联系表：**无**（未抽帧：本组对象是两支 `tests/*-browser.cjs` 的判据，不是片子画面）
- 原文：无（不涉及片内原文）
- 取组：`next[9]`「阈值判据普查」残差 —— r392 量出 97、r393→39、r394/r395 两批 8 支、r397 量具换结构分型后收到 **2 支**：
  `corner-footprint-browser.cjs` / `ui-interaction-browser.cjs`。本轮核对账之后这两支是真缺口，不是误报。

## 逐条观察（先把「判据在判什么」读出来）

### ① `tests/corner-footprint-browser.cjs`

原判据只有一条带数值的：`assert.ok(pixels > 10000)`（画布非透明像素计数），其余是边数 6→4、`areaRatio .5`、源方格 JSON 不变。

- 量出来的事实（探针 `/tmp/probe-r401.cjs`，同页 `corner-cuts.html`）：
  - `#cut=0` + 勾「切四角」：**276 676 px**，`areaRatio 1`；
  - `#cut=0.5` + 勾「切四角」：**145 068 px**，`areaRatio .5`；
  - `#cut=0.25` 单角：262 884 px、6 边、`areaRatio .9375`；
  - 同一状态跑两次噪声 **0 / 0**。
- **判定：阈值瞎了。**「完全不做切角」也有 276 676 px ⇒ `pixels>10000` 对「切角有没有生效」零判别力，它实际只证明「画布被画过」。
  属口径 255（画布出现某色像素不是机制证据，只有「关掉这层掉多少」才是）同型第 3 例。

### ② `tests/ui-interaction-browser.cjs`

被审计点到的两条：`Math.max(...rects.map(y+h/2)) - Math.min(...) < 1`（弹出条必须水平）与移动端 `every(x.x>=0 && x.right<=390 …)`。

- 量出来的事实（同页 `ui.html?t=menu` 1440×1000）：
  - 菜单（CSS `flex-direction: column`，8 颗）：`spreadY = 324.917`、`spreadX = 123.73`、重叠 0；
  - 弹出条（3 颗）：`spreadY = 0`、`spreadX = 172`、`distinctY = 1`；
  - 空集代入：`Math.max(...[]) - Math.min(...[]) = **-Infinity**`，`-Infinity < 1` **为真** ⇒ 0 颗按钮时旧判据自动通过。
- **判定：判据本身能区分两态（324.9 vs 0），但缺两样守卫**：① 没断言元素个数，`-Infinity` 空跑可假绿；
  ② 没有「同一把尺子量一个已知竖向容器」的负对照，尺子瞎了（比如 `getBoundingClientRect` 全返回 0）也读 0 < 1 通过。

## 判定

两支都**不是误报**（r395/r397 那两批「PAIR 正则漏认」不适用于这里）：共同病型是**空跑假绿**——
判据在「什么都没发生」时也能通过。`corner-footprint` 是「有墨就算过」，`ui-interaction` 是「空集算离散 0」。

## 代码落点与差距

动的是测试，`src/` **零改动**（页面本来就给了 `#cut` 滑杆 + `#all` 勾选，不需要新入口）。

1. `tests/corner-footprint-browser.cjs`：把「读一个状态」抽成 `read(cut, all)`（px / 边数 / 面积比一次读齐），保留原四条断言，新增：
   - `uncutA.area == 1`（`cut=0` 必须回到完整方格）；
   - 同态两次 `noiseUncut == 0`、`noiseCut == 0`（逐像素相同）；
   - `uncutA.px > 200000`（无切角档必须画满整片，实测 276 676）；
   - `drop = uncut - cut > 100000`（实测 **131 608**）—— 这才是切角生效的证据；
   - `cutA.px > 10000` 保留，但降级为「切角后仍须有绘制（防两层都空也算掉）」。
   - JSON 读数补 `uncutPixels / drop / noiseUncut / noiseCut`。
2. `tests/ui-interaction-browser.cjs`：
   - 菜单侧加 `slots.length >= 6` 与 `menuSpreadY > 100`（实测 324.9）；
   - 弹出条侧加 `rects.length === 3`（先把 `-Infinity` 这条路堵死）、`popSpreadY < 1`、`menuSpreadY - popSpreadY > 200`（同一把尺子必须分出两个量级）、`popSpreadX > 100 && > popSpreadY*10`、`distinctY === 1`（三颗必须同一条水平线）；
   - `report.geometry` 落读数。

## 验证

```bash
NODE_PATH=/tmp/pw-shim:$REA/node_modules node tests/corner-footprint-browser.cjs
# PASS corner footprint Canvas/UI px 145068 uncut 276676 drop 131608 noise 0 0

NODE_PATH=/tmp/pw-shim:$REA/node_modules node tests/ui-interaction-browser.cjs
# PASS deterministic visual-only menu, horizontal popup, keyboard, cancellation, mobile
```

**注入反证**（`/tmp/counterproof-r401.cjs`；证明新判据真的会红，不是又一层假绿）：

| 场景 | 坏态读数 | 旧判据 | 新判据 |
|---|---|---|---|
| `corner-cuts.html` 摘掉 `#cut`/`#all` 的 `oninput`（切角永不重绘） | px 262 870、`areaRatio .9375`、6 边 | `262870>10000` **通过** | `drop>100000` **失败**；`area==.5` **失败** |
| `ui.html` 注入 `#menu{display:none}`（菜单塌掉） | `spreadY = 0` | — | `menuSpreadY>100` **失败** |
| 空集代回 | `spread = -Infinity` | `-Infinity<1` **通过** | `rects.length===3` **失败** |

正常态两条新判据均 PASS（`drop 131608` / `menuSpreadY 324.9`），即「该过的过、该红的一定红」。

**截图 ViewImage 实看 3 张**（不是只看 exit code）：
`artifacts/coverage/corner-cuts.png` — 49 格 / 6 边 / 面积比 0.750，每格一个斜切角，斜切方向交替、格间留缝但共享方格未改；
`artifacts/coverage/ui-menu.png` — 8 颗斜按钮竖排（新建/打开/退出/存到剪贴板/从剪贴板读/撤销+重做/网格），各自轻微倾斜、无重叠、槽位未旋转；
`artifacts/coverage/ui-confirm-mobile.png` — 390×844 下三颗（选择/移动/交换）横向并排且全在屏内，取消 ✕ 在右上。

## 账

- 本轮**无片**：`done 247 / partial 1 / ref 15 / na 22` 不变（唯一 partial `1459169210752507904` 仍是定案 C，等拍板）。
- 未调 `record-review.mjs`（无 clip status 变更，按各轮先例）；`learn/data.js` / `learn/coverage-progress.json` 的记账字段未手改。
- `next[9]` 由此**清零**：`noPairTests` **2 → 0**；严格档 `noAbTests` **23 → 22**（`corner-footprint` 出列：`multiState: read×6/3`）。
  余下的 `ui-interaction-browser.cjs` 仍在严格档，**如实记**：它剩下的是布局几何（`popSpreadY<1` + 移动端在屏内），
  这类量没有「关档」可开，负对照只能是同页竖向菜单（`menuSpreadY 324.9` vs `popSpreadY 0`），属工具口径上界，不再当工作量排。
