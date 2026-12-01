# 阈值类判据普查第一批 · 「无负对照」名单从 97 收到 39（表外组，无片 ID）

- 轮次：第 393 轮（2026-11-30T19:22–20:1x）
- 依据：`learn/coverage-progress.json` 的 `next[9]`（r392 量具首版：272 支 / 1716 条，97 支「无负对照」）+ r392 留的开工顺序 ①「先取 ratio 类 700 条里的无负对照测试（97 支交集）」
- 结论一句话：**97 不是工作量，是关键词误报。** 抽样 5 支逐行读 + 1 支真跑，负对照全在，写法是「二态配对」而不是 "negative control" 这几个字；扫描器补上配对判定后，97 → **39**。

## 为什么不是 A 类 / 为什么是这一组

TOP 18 路径列 18/18 ✔、`| **A** |` 0 行 ⇒ A 类已吃干净。B 类里唯一能动的片子 `1459169210752507904`（609f 补丁缝，全仓最后 1 条 partial）本轮**先核实再决定不动**：

- 读码确认 `src/core/grid.js#stitchPatchSeams`（414–1013）六个旋钮 `snapCap / edge / slitWeld / stripSub / flipMaxEdge / phase` 全在，`stripSub` 的「拉链带」子带细分（811–860）也在；
- r336 已把默认档读数钉死（1558 格带 / 1.255 格 / 66 针可复现），r385 把「带宽 ↔ 正方 ↔ 针」量成 7 档曲线并证明**三者互斥、无第三组参数**，r327 已把 `phase` 整格对齐**实现并证伪**（带宽 1.255→1.43/1.69/1.71、针 66→61/74/82）；
- ⇒ 剩下的唯一出路是生成期切补丁相位（牵动 `grid-patch-rigid` 全部基线），**属于取舍不是缺陷**，`next[3]` 已明写「等一句拍板」。本轮不重复撞击，改做 `next[9] ①`。

## 抽样的 5 支（逐行读）

| 测试 | 扫描器判「无负对照」的判据 | 实际的负对照/二态 | 判定 |
|---|---|---|---|
| `cage-browser.cjs` | `fractionalCalls > 0`（计数>0，属结构量） | `continuous` 与 `legacy` **两档各渲一次**取顶点差；残差双向夹（0.01–0.05 / 0.01–0.5）；`shape.at` 打桩前后复位；`#smooth` 关→开后世界快照必须逐字节相同 | 误报（有） |
| `anchored-billboard-browser.cjs` | `uTuftAnchor.value !== 0`（旧档默认值守卫） | `for(const mode of [0,1])` **两趟**：mode 1 漂移 `< 3e-5`、mode 0 漂移 `> .01`（互为反向）；另有 GPU 回读 vs CPU `billboardPoint` 交叉对账、`world.version` 不变 | 误报（有，且是双向断言） |
| `icons-flair-browser.cjs` | `iconBounds.x >= 0` 等（包围盒下限） | `count(disabled)==3`、非法值 `setValue('undo')` 必须抛（`rejected`）、旧 toolbar 释放后再设值必须抛（`disposed`）；装饰时间轴 t=0.4 时 `ornament==0` 而 t=3.2 时 `>0`（同一条判据的正反两相）、贴图 uuid/version 不许变 | 误报（有） |
| `sprite-hit-browser.cjs` | `blood[0] > blood[1]+100`（左右半屏比） | **换边重渲** `reversed` 同样要成立（左>右），`goreOff` 关档两半屏必须都是 **0**；另有 paused 姿态漂移、`goreOff` 往返 `soak` 复原 | 误报（有，三重） |
| `wind-snow-browser.cjs` | `forward.wind[0] > 0` | `reverse`（`setWindDirection(180)`）要求 `wind[0] < 0` 且粒子左移，`forward`（0°）要求 `>0`（同一条判据两个方向）；`closed` 必须 `.1` 重生、`reopened` 必须 `<1e-6`、非法 dt 必须被拒不改粒子 | 误报（有） |

5/5 抽样都**实质已有**负对照 ⇒ 「97 支没有负对照」这个数不成立，它数的是**关键词**（`CONTROL` 正则：control/negative/baseline/off/对照/关档/A÷B/恒等），而本仓的负对照普遍写成二态：`mode 0/1` 两趟、`reversed` 换边、`goreOff` 关档、`legacy` 对 `continuous`、`try/catch` 的 `rejected`、`restore/回位`、`paused`。

## 改码（只改量具，不改任何测试判据）

`tools/threshold-judge-audit-r392.mjs`：

- 新增 `PAIR` 判定（字样 ∨ 结构配对）：在 `CONTROL` 之外补 `回位 / restore / unchanged / identical / roundtrip / reversed / legacy / rejected / snapshot / paused / goreOff / seededInSolid / mode 0|1 / setDebug(...false) / === 0`；
- 行记录加 `hasPairedState`，报告加 `testsWithoutPairedState` + `noPairTests`（逐支名单），输出两个数并标明口径；
- 注释写明「controlWord 是上界、pair 是下界，别拿 controlWord 当工作量基数」。

## 验证

```
node tools/threshold-judge-audit-r392.mjs --selftest
  自证 7/7（要求 7/7）                     PASS

node tools/threshold-judge-audit-r392.mjs --json artifacts/coverage/threshold-judges-r393.json
  扫描 408 支 browser 测试 → 272 支含阈值判据、共 1716 条
  分类 { ratio: 700, pixel: 945, bright: 69, factor: 2 }   ← 与 r392 逐数相同（分类器没被改坏）
  无负对照（只认字样，r392 口径）：97 / 272
  无负对照（字样 ∨ 二态配对，r393 口径）：39 / 272

NODE_PATH=/tmp/pw-shim:.../REA-agent/node_modules node tests/cage-browser.cjs
  PASS（mixed 残差 0.0167 / quad 0.0170，两档顶点点数相同；退出码 0）
```

## 如实边界

- **39 是下界不是定值**：`PAIR` 里 `=== 0`、`setDebug(...false)` 这几条偏松，会把「顺手写了 `x === 0`」的也算成有配对 ⇒ 真实「确实缺负对照」的支数 ≤ 39，需要 39 支逐支读过才能定。
- 本轮只**逐行读了 5 支**（单判据的 8 支里挑了 5 支），余 7 支（`river-network` / `smoke-sampling` / `trajectory-fan-drag-model` / `ao-field-cache` / `boat-deck-pool` / `cliff-blood` / `head-blood`）只做了关键词扫描，**没有逐行核实**。
- 只跑了 1 支回归（`cage-browser`）；`sprite-hit` / `wind-snow` 等 4 支本轮**未重跑**，它们的「有负对照」结论来自**读码**不是运行。
- 本轮 **`src/` 零改动、`tests/` 零改动**，只改量具 ⇒ 账面不动（285/285，done 247 / ref 15 / na 22 / partial 1）。
