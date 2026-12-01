# r326 · 门禁「从未跑」批次 A/B/C（36 支）+ 两条红定性

## 口径

`tools/sweep-browsercjs-r324-neverrun.mjs --names "…" <out.json>`，**串行**（每次 1 支），单支上限 300s。
起点（本轮开工实读）：`all 398 / tried 325 / passed 301 / never 73`。
本轮跑 36 支（A 12 + B 12 + C 12），结果文件 `artifacts/coverage/_sweep-browsercjs-r326-batch{A,B,C}.json`。

> 注意：结果文件名必须落在 `_sweep-browsercjs-r3*.json` 这个通配里，否则下一轮统计 `tried/passed` 时不被计入，会把已跑的再跑一遍。

## A 批（12/12 PASS，6m36s）

`confirm-popup` 17s / `contour` 57s / `contour-select` 50s / `contrast-shading` 17s / `corner-footprint` 1s / `courtyards` 53s / `damage-kick` 16s / `damage-numbers` 29s / `deco-panels` 47s / `deformation` 50s / `depression-fill` 47s / `grid-shared-edge` 13s。

关键读数：`corner-footprint` Canvas/UI 213926；`damage-kick` ALL PASS 9/9；`confirm-popup` 改选别队 `{sel:1,s2id:1,pending:false}`。

## B 批（10/12，11m34s）

- PASS 10：`grid-surface`（关档 maxY 0.015 / 开→关差 349622px）、`grid-triangles`（11 项全 PASS）、`grid-window`（窗口 `minX-5 maxX-3.4 minZ1.2 maxZ2.8`）、`hip-roof`（drawCalls 177）、`house-door`、`icons-flair` 3s、`infinite-dual-page` 2s、`landing-approach` 30s、`landing-plan` 30s、`shrub-edge`。
- **红 ① `grid-thick-browser.cjs`（47s，本轮已修）**：`pxOk = median===2` 是**旧视口常数**。线宽本身按 r79 设计折 `k = 视口高/460`（`src/world/view.js:686 applyGridPx`），本测试视口 900 高 ⇒ `scale 1.9565`、`gridPx.line 3.91`，实测中位 **3**（hist 峰值 3，4 也不少）—— 机制没坏，是判据把「原片 460 高的 2px」当成任何视口都得是 2px。
- **红 ② `house-char-browser.cjs`（300s 超时，未定性）**：等待链 `goto(?scene=badnorth&c01=-houseChar)` → `waitForFunction(rea.battle.running===true, {timeout:60000})` → `waitForTimeout(1500)`。**该行把 options 传成了 arg**（签名是 `(fn, arg, options)`），实际超时是默认 30s；但本轮是 300s 才被杀，说明它已越过这一行、卡在后面 ⇒ 与 r322「courtyard-grass 300s」同族，需加阶段计时定位，**未加超时硬扛**。

## C 批（11/12，7m08s）

- PASS 11：`shrub-ring` / `shrub-tooth` / `shrub-wall-band` / `shrubtex-hold` / `sky-beam` / `slope-grass-density`（50s）/ `smoke-c01-native` 30s / `smoke-crown` 18s / `smoke-crown-life` 19s / `smoke-double-scale` 19s / `smoke-haze-calib` 18s。
- **红 ③ `shrub-wide-band-browser.cjs`（46s，未定性）**：`tiers` 里宽带层**有几何**（`wideVerts 348`、`deepEdges 29`、`maxDrop 8`、`wideNotDeep 0`），但选的 tall 观测点（cell 333，top 8 / y 4 / drop 8）**开/关都画不出橙色**：`diff.tall = -0.0028`、`diff.low = 0`，于是 `tallCapPainted:false` / `lowBandPresent:false`。是「观测点选错」还是「宽带不上屏」尚未分开 —— 下一轮先打印该点的 world 高度与屏幕投影，再决定改点还是改实现。

## 汇总

| 口径 | 开工 | 收工 |
|---|---|---|
| 唯一 PASS / 全量 | 301 / 398（76%） | **335 / 398（84%）** |
| 记录红 | 25 | **26** |
| 从未跑 | 73 | **37** |

`grid-thick` 的复验单列在 `_sweep-browsercjs-r326-recheck.json`（code 0，`ok:true`，`median@900=3 vs line 3.91`、`median@460=2 vs line 2`、on/off runs 1278/513），不改动 B 批原始结果。

## 验证

```
node tools/sweep-browsercjs-r324-neverrun.mjs --names "…" artifacts/coverage/_sweep-browsercjs-r326-batchA.json   → DONE 12 / 12
… batchB.json → DONE 10 / 12（grid-thick 47s / house-char 300s）
… batchC.json → DONE 11 / 12（shrub-wide-band 46s）
NODE_PATH=… node tests/grid-thick-browser.cjs → EXIT=0 ok:true（改判据后）
```

截图 `grid-thick-2px.png`（900 高，线明显加粗）与 `grid-thick-2px-h460.png`（460 高，细线）已 ViewImage 实看。

## 口径（第 174/175 条续）

- **视口折算类参数（线宽/点径/外缘块）的验收必须写「实测 ≈ 折算后名义」，不能写死原片视口下的绝对值**；并配一支**回位到原片视口（k=1）必须读回原值**的对照 —— 本轮 `median@460 === 2` 就是这条。
- 门禁结果文件名要落在统计通配内，否则下一轮 `tried` 不含这些支，等于白跑。
