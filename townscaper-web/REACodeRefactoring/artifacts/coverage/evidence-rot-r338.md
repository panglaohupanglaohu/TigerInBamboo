# 证据腐化复核 · 第 338 轮（`1670790425232175108` + `1447496205282549761`）

- 取组依据：`tools/evidence-rot-r332.mjs` 报 **56 条**「证据早于 where 模块改动」，按陈旧度取头两条网格族：`1670790425232175108`（grid-wireframe +229.5h / grid +279.3h / depfill-grid +146.5h / scene-capability-panel +253.3h）、`1447496205282549761`（grid-wireframe +218.5h / mesh-wire-overlay +50.4h / grid +268.2h）。
- 腐化源核实：`git diff --stat HEAD` 显示 `src/core/grid.js **+703**`、`src/core/grid-wireframe.js +21` —— 前者是 `buildMixedGrid` 扩参（`stitch/align/weld/edge/weldCluster/probe/snapCap/flipPasses/needleProbe/snapCap/slitWeld/stripSub/phase`）+ 新函数 `stitchPatchSeams`/`patchLatticeBlocks`，后者是 `patchLayout` 分组改「优先用生成期块号 `cell.patchBlock`」+ 新增 `majorPatchCount`。两处**都不改格线层的画法**，但会改 `patchLayout` 的 `patchCount` 读数。

## 复跑结果（全部串行）

| 测试 | 属哪条片 | 结果 |
|---|---|---|
| `tests/grid-kinds-c08.mjs` | 1670 / 1447 | **PASS**（square 961=全四边 / land 372 / 9 层；tri 1944=全三角 / land 576 / 11 层） |
| `tests/grid-hex-stats.mjs` | 1670 | **PASS**（hex 127 全六边 / valence 3 / angleMedian 120 / euler 1；square 4/90；tri 294 全三角 60°；mixed 114+90；quad 630） |
| `tests/grid-kinds-browser.cjs` | 1670 / 1447 | **EXIT 0**（`grids.html?t=kinds` 四档按钮在：rhombi 269=52+217、tri 486、mixed 331=176+155；World 169 格 / 21783 顶点 / 45605 px） |
| `tests/tri-base-graph-browser.cjs` | **1447** | **12/13 PASS，1 FAIL** |
| `tests/grid-kinds-hex-island-browser.cjs` | **1670** | **6/7 PASS，1 FAIL**（同一条判据） |

## 唯一的红：三角底图的「格线层 ÷ 陆地格」

```
tri-base-graph-browser.cjs  ③ 格线层跟着三角格画：唯一段数 ÷ 陆地格 ≈ 2.8 → FAIL 1893 段 / 576 陆地格 = 3.286
grid-kinds-hex-island-browser.cjs ⑤ 格线层按晶格画（唯一段/陆地格 ≈2.5–3.1）→ FAIL 格线 1893 段 / 陆地格 576 = 3.286
```

- **两支独立测试、两个独立页面、同一读数 `1893 / 576 = 3.286`** ⇒ 不是抖动，是可复现实漂移。
- 数学上 576 个三角陆地格的全部边入射量只有 **3×576 = 1728**，而唯一段数 **1893 > 1728** ⇒ 格线层实际画出了**至少 165 段不属于陆地格边的线**（或端点因 y 不同没被去重合并）。r126 时的读数是 1613（2.80，< 1728），落在「陆地格边去重」的合理区间内。
- 两条片子其余的机制项**全部仍 PASS**：1447 的 ①②③（每格 3 边 / V−E+F=1 / 288 对四边各 1 条对角线 / 面积 CV 0.4165）、④ 软坡 50.9 vs 墙面 196（关软坡 0/215.6）、河道 88 格 2 条 10 口 湖 7、缓坡陡边 118→91、`softTops false`、0 页面错误；1670 的 ①（`?grid=tri` 选中且高亮）/②（1944 格全 3 边）/③（V 1027 − E 2970 + F 1944 = 1，互反违例 0/5724）/④（陆地 576/1944、10 层、calls 37、478889 三角）/①（换网格不丢场景）/⑥（0 错误）。
- **判定**：机制（三角/六边底图、按晶格画线、出岛、软坡、河道）**未漂**；漂的是**这一条的读数量级**，且方向是「线多了」不是「线没画」。所以本轮**不改阈值**（把 3.1 抬到 3.4 就是拿阈值换绿），也**不把两条片降级**（它们是 done 在本轮之前就已成立的机制+验收上，本条是新增待查项）。

## 未定位的部分（进 next，下一轮第一条）

`gridLines` 多出的 ≥165 段来自哪一层，本轮没查完。已排掉的：`patchLayout` 分组改动（只读 `patchBlock` 决定分组，不生成线）、`stitchPatchSeams`（只在 `square=1` 的 mixed 网格上跑，`?grid=tri` 不走）。剩两个方向：① 世界重建后 `terrain/generate` / `shape` / `terrainmesh`（+149/+150/+77，r335 已确认是本仓未提交改动）改变了三角底图的**陆地格判定 `w.top(c) > 0` 与格线层取格的集合**（线按含水侧邻格的另一套集合画，分母却只数陆地格）；② `v.setGridSurface(true)` 之后顶部格不止一层，端点 y 不同导致同一 xz 边被当成两条（去重键含 y）。

## 验证命令

```
node tools/evidence-rot-r332.mjs                    → 候选 56 条（含本轮两条）
node tests/grid-kinds-c08.mjs                       → PASS
node tests/grid-hex-stats.mjs                       → PASS
NODE_PATH=/tmp/pw-shim:... node tests/grid-kinds-browser.cjs             → EXIT 0（2.6s）
NODE_PATH=/tmp/pw-shim:... node tests/tri-base-graph-browser.cjs         → 12/13（46s）
NODE_PATH=/tmp/pw-shim:... node tests/grid-kinds-hex-island-browser.cjs  → 6/7（71s）
```

## 新口径 191

「证据腐化」复核到「同一判据在两条片子里同时红、且读数逐位相同」时，先按**算术可行性**判真假：本例 `唯一段 ≤ 3×陆地格`，实测越界 9.6%，一句不等式就把「抖动」排除了 —— 比反复重跑便宜，也比调阈值诚实。
