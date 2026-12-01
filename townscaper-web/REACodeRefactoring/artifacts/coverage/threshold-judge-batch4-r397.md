# 第 397 轮 · 阈值判据普查第 4 批 + 量具 v2（结构配对分型）

- 本轮性质：**测试支**，不是片子。285/285 片已核，`--take` 恒 0，所以没有 `frames.json`、没有联系表可抽（与 r392–r396 同）。
- 取组依据：`lock status` **IDLE**（0）→ `:8769/index.html` **200** → `sleep 0` → `lock start 2026-11-30T21:50`；账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 **18/18 ✔**、`| **A** |` **0 行** ⇒ A 类吃干净，按分数往下取 **B 类 1 组** = `next[9]` 阈值判据普查（余 34 支，r395 建议「改结构判定，停止人工逐支读」）。

## 判定前的核实（`next` 的话不采信）

| 核实项 | 做法 | 结果 |
|---|---|---|
| 唯一 partial `1459169210752507904` 是否真卡 C | `node tests/patch-seam-fill-bound.mjs` | **PASS 11/11**：684 条有面积裂口、其中 **217 条两种对角都必出针**，实际可见针 66；`phase` 1/2/4 反向（带宽 1.255→1.43→1.694→1.711、针 66→61→74→82）⇒ 填法层已尽头，维持 partial，本轮不吃 |
| `noPairTests` 到底有多少 | `node tools/threshold-judge-audit-r392.mjs` 复扫 | 408 支 → 272 支含 1719 条判据；r393 口径「无配对」**37 支**（不是 34，测试在动） |
| 这些「无配对」是不是真缺 | 本轮逐支全文读 4 支 + 抽读 3 支（见下） | **7/7 都实质有负对照**，是**判定工具的写法盲区**，不是工作量 |

## 逐支结论（本轮读的 7 支）

| # | 测试 | 阈值条数 | 实际的负对照写法（原文依据） | 判定 |
|---|---|---|---|---|
| ① | `terrain-burial-skirt-browser.cjs` | 10 | 规则层↔绘制层逐数对账（`painted.skirtFaces === sk.bands`、`sk.notches === sk.bands`、`sk.setback > sk.inset`）；但**像素层只有绝对下界**，且关档后 `rows>=3` 仍成立（见下） | **真缺 A/B，已补** |
| ② | `courtyard-grass-browser.cjs` | 10 | 三态跑法 `plan('closed'/'elevated'/'open')`，`open.stats.grassCells === 0` 就是硬负对照；`lowWallProbe` 是第四态 | 误报 |
| ③ | `node-graph-browser.cjs` | 7 | start→afterClick→mid→done→**back** 五态，`back.pos.y === -226.9`（回位）；`timed` 段 `6s×speed20 正好 120` | 误报 |
| ④ | `loop-lift-browser.cjs` | 6 | `measure(1.0,1.1) / (3.6,1.1) / (3.6,0.7)` 三态互比：`high.span > low.span*1.15`、`dense.dark > high.dark*1.1` | 误报 |
| ⑤ | `palette-slots-browser.cjs`（抽读） | 1 | 两次渲染差分 `swap.changed > 3000`（换 preset 前/后） | 误报 |
| ⑥ | `slots-expand-browser.cjs`（抽读） | 1 | `before`/`after` 同点探针 `notDeepEqual`，`elsewhere === 56` 分区不变式 | 误报 |
| ⑦ | `lighthouse-browser.cjs` | 1 | 只有 `postCount >= 20` 一条绝对计数，其余是几何等值（BoxGeometry/ConeGeometry/4 段）⇒ **真的没有关档** | **真缺 A/B，已补** |

## 改动 1 · `terrain-stages.html`：墙裙层加关档 `?skirt=0`

原来像素层只有「画布上有 #7a705f 像素」——证明不了像素来自墙裙层（岩石/屋顶混色也会落进容差）。**先量再设界**（口径 253）：

```
node /tmp/probe-skirt-r397.cjs（只读探针，3 次加载）
同 URL 两次：skirt 313→313 / shadow 433→433 / rows 9→9   ⇒ 噪声 0，A/B 可比
?skirt=0   ：skirt 313→13  / shadow 433→27 / rows 9→4    ⇒ 残差 13 px / 4 行是别的层的混色
规则层     ：faces 4 / bands 4 / notches 4 —— 关档前后不动
```

⇒ **实测发现一条不区分的判据**：`pix.rows >= 3` 在关档时仍成立（off 还有 4 行），单靠下界证不了「墙裙画出来了」。

改法（只动绘制，不动规则）：
- `useSkirt = new URLSearchParams(location.search).get('skirt') !== '0'`；关档时墙裙面与檐下暗带都不画；
- `painted.eaveNotches` 从「`sk.notches.length`」（规则数）改成**真绘制计数** `drawnNotches`——字段名是 painted，就该计绘制数；
- 探针加 `useSkirt` 与 `setSkirt(v)`（关档后 `paintBury()` + `render()` 重画）。

## 改动 2 · `tests/terrain-burial-skirt-browser.cjs`：补 A/B + 噪声 + 回位

新增断言（界全部取自上面实测）：
- 同 URL 重读 `skirt/shadow/rows` **逐位相同**（噪声 0，否则 A/B 不可比）；
- `?skirt=0` 时 `off.skirt * 5 < pix.skirt`（313 vs 13 = 24.1×）、`off.shadow * 5 < pix.shadow`（433 vs 27）、`off.rows < pix.rows`（9 vs 4）；
- 关档不改规则层（faces/bands/notches 三个数相等），`painted.skirtFaces === 0 && painted.eaveNotches === 0`；
- 开→关→开 **回位**（`back.skirt === pix.skirt && back.rows === pix.rows`）。

## 改动 3 · `tests/lighthouse-browser.cjs`：补五种「不该有塔」的对照

同一构造器跑：`short`（t=1 < MIN_H）/ `rock`（顶上非建筑）/ `inland`（六邻都高于 t−2）/ `notch`（邻格只低 1 层，不 slim）+ 同世界连刷两次零差。

实测（先量后设界）：`short 0 · rock 0 · inland 0 · notch 0 · repeat [1,1] · goodPosts 72 == repeat[2]`。

## 改动 4 · `tools/threshold-judge-audit-r392.mjs`：量具 v2（结构配对分型）

r393 的 `PAIR` 是**字样表**，r394/r395 各补两种写法，仍漏 7/7。本轮改成按**结构**分五型并逐型自证：

| 型 | 认什么 | 本次挽救的例子 |
|---|---|---|
| `cmpTwo` | 同一行两个测出来的量相比 | `high.span > low.span*1.15` |
| `deltaName` | 左值名就是差分 | `movedVsBase > 2000`、`swap.changed > 3000` |
| `zeroInv` | 不变式 `xxx !== 0` / `noise === 0` | `seamMismatch !== 0` |
| `multiState` | 本地函数被 ≥2 次以**不同实参**调用 | `plan('closed'/'elevated'/'open')`、`measure(1.0,1.1)/…` |
| `roundtrip` | `assert.equal(量A, 量B)` 两参都是标识符 | `s1 == s2`（encode→decode→encode） |

自证 **14/14**（原 7 条 + 新增 5 正 + 2 负）。复扫结果，**两级并列报，不许混用**：

```
只认字样（r392 口径）        ：93 / 272
字样 ∨ 结构配对（r397 口径）：  2 / 272   ← 残差 = corner-footprint / ui-interaction
只落过「两个量相比」（严格）  ：23 / 272   ← 没有关档/baseline 的还有 23 支
```

**边界（别把 2 当零）**：`cmpTwo` 只要求「文件里有第二个量」，不等于那个量被断言过；2 支残差也只是「连结构配对都没扫到」，还要人读。本轮只把**积压从 37 支压到 2 支（+23 支严格档）**，不是「已证明全部有对照」。

## 验证（命令 + 真实输出）

```
node tools/threshold-judge-audit-r392.mjs --selftest            → 自证 14/14（EXIT 0）
node tools/threshold-judge-audit-r392.mjs --json …/r397.json     → 272 支 / 1719 条；noPair 2；noAb 23
node tests/terrain-burial-skirt-browser.cjs                      → PASS · 墙裙 313 · 行 9 · 檐影 433 · A/B 313→13（24.1×）· shadow 433→27 · rows 9→4 · 噪声 0 · 回位 0
node tests/lighthouse-browser.cjs                                → PASS · neg {short 0, rock 0, inland 0, notch 0, repeat [1,1], goodPosts 72}
node tests/terrain-stages-browser.cjs（同页回归）                 → PASS · tris 242 · peeking 3 · 屋顶像素 4997 · 台地像素 23237
node tests/node-graph-browser.cjs（同批回归）                     → PASS · 上移 193.1px · sink 75 次 · 6s 位移 120.0
node tests/loop-lift-browser.cjs（同批回归）                      → PASS · loops 3 · cells 119 · legs 11 · span 154→364
node tests/patch-seam-fill-bound.mjs（唯一 partial 复算）         → PASS 11/11
```

截图（ViewImage 实看两张）：
- `artifacts/coverage/terrain-burial-skirt-r106.png`（开档）：两层岩石台地 + 三座黄顶小屋，每座屋顶正下方有**深色檐下暗带 + 褐色墙裙**把塔身与台面隔开；
- `artifacts/coverage/terrain-burial-skirt-off-r397.png`（关档）：同一场景，三座黄顶小屋屋顶下方**没有暗带**，墙身直接落在台面上 ⇒ 像素确实来自墙裙层。

## 口径（新增 255）

「画布上出现了某个颜色的像素」不是机制证据，只有「关掉这一层像素掉多少」才是。设界前必须先量关档读数（本轮的 13 px / 4 行残差就是别的层的混色），否则会把一条**关档仍成立**的下界（`rows >= 3`）当成判据写进验收。

## 仍缺

- `noPairTests` 残差 **2 支**（`corner-footprint` 单行写法、`ui-interaction`）待读；严格档 **23 支**无 A/B 关档（多为「两个量相比」的自洽判据，未逐支核）；
- 唯一 partial `1459` 等拍板；四项美术标定；`rec.walls.q` 语义对账；共享证据 6 组 12 条。
