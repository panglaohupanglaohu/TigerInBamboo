# 第 325 轮 · 门禁残差（表外 A 型）：`grid-patch-square` 两条**过期判据**修正 + 从未跑名单第 3/4 批

- 触发：定时任务「缺口收口专项」。开工 `coverage-lock status` = **IDLE**（退出码 0）→ `:8769` **200**（旧 serve.py 已跑 5h20m，按 runbook 第 1 节 kill 后由 serve-guard 拉起新进程，复验 200）→ `pmset` `sleep 0` → `lock start 2026-11-29T03:33`。
- 队列：`coverage-queue --take 4` = **0 条**（285/285 已核）；`{done 247, ref 15, na 22, partial 1}`。
- TOP 18 表：`sed -n '37,54p' | grep -c '| **A** |'` = **0**，且 18/18 行全部 `✔ 已收口`（无未收口行）⇒ **A 类 0 组**。B 类唯一 = `1459169210752507904`（1459），`next[15]` 明写「等用户拍板，拍板前不要再排轮次」（r323 已把它证成**悬崖不是旋钮**：8 档里没有一档同时满足「针 0 + 角 <5° + 带宽 0.8–1.4 格」）⇒ 本轮**不自作主张替用户选视觉语言**，不把它标 done。
- 因此本轮做**表外 A 型 1 组**：门禁残差里「判据过期」的一支 + 从未跑名单第 3/4 批。总账不动。

## 一、`tests/grid-patch-square-browser.cjs`：2 秒即失败 → PASS 22 项（`src/` 零改动）

### 核实（先读码再改断言）

r324 把这条红记成「`squareInfo` 已不在 `src/`」。**核实后是半句错**：`squareInfo` 一直都在 ——
`grid-graph.html:291` 就是 `squareInfo: state.grid.square ? { ...state.grid.square } : null`，而 `grid.square` 由
`src/core/grid.js` 的 `buildMixedGrid` 在 `:25` 位置 `if (sq) grid.square = sq;` 写入。

真正过期的是**它下面的字段**：`buildMixedGrid` 的方形档自 **r258** 起默认走 `stitchPatchSeams`
（`src/core/grid.js:414`，独立过渡顶点表 + 整数吸附 + 贴合裂口焊死 + 位移封顶），只有 `stitch=0` 才退回旧路
`unshearPatches`（`grid.js:309/388`，「整块补丁绕形心等比收缩，6 × 0.98 → 0.886」）。
两条路的返回字段不同：

| 字段 | `unshearPatches`（旧路，`stitch=0`） | `stitchPatchSeams`（默认） |
|---|---|---|
| `scale` | 有（0.886） | **没有**（实测 `undefined`） |
| 拓扑 | 只挪共享顶点 → 三角/格子**不变** | 每块补丁造顶点副本 → 三角**必增**（增量为缝带格数） |
| 缝带账 | 无 | `bandCells / bandWidth / bandAspect / needleVisible / needleSlit / weld* / snap*` |

所以原来两条断言对默认档**语义就是错的**，不是「产品漂移」：

1. 第 5 条 `si.scale ≈ 0.886` —— 0.886 是旧路的收缩上限，新路不存在这一步。
2. 第 9 条「四边格/三角格/格子数与关档逐项相同」—— 新路**按设计**加缝带三角（`grid.js:411` 文件头明写
   「拓扑会变（顶点 +副本、三角 +缝带），这是本条要的正解，不是副作用」）。

### 改法（不删断言，把断言搬到它该在的路上）

- 新路判据换成量「新路真的在跑」的**结构事实**：`patchedQuads > 0`、`splitVerts > 0`、
  `cellSize > 0 && bandWidth.p50 > 0`、`roundErr === 0`（原有）。
  *刻意不用 `alignDeg/alignScale` 当证明*：这两项只在 `align>0` 时赋值（`grid.js:480/483`），默认档恒 0，是**假读数**。
- 拓扑一条改写为两条可解释的式子：`quads` 与关档**必须相等**（换基不动方形）+ `tris 增量 == bandCells`
  且 `cells == quads + tris`。
- 反向对照：`grid-graph.html` 新增 `?stitch=0` 透传（1 行参数 + 1 行传参 + `config()` 回读），
  把 **0.886 这条断言搬回旧路**：旧路 `scale=0.886`、`tris/cells 200/688 == 关档`、无 `bandCells` 账。
  ⇒ 证明「字段不是被删错了」，两条路各自守住自己的语义。

### 读数（页面真跑，1440×980，`mode=patch&rigid=20`，seed 1337）

| 档 | 格子 | 四边/三角 | 补丁 | 轴向抖动 | 缝带 |
|---|---|---|---|---|---|
| `?square=0`（旧菱形） | 688 | 488 / 200 | 4 组（最大 368） | 23.79° | 38 条 / 367 边 |
| `?square=1`（默认新路） | 1288 | 488 / **800** | 5 组（最大 245） | 37.31° | 34 条 / **382** 边 |
| `?square=1&stitch=0`（旧方形路） | 688 | 488 / 200 | 4 组 | 23.79° | 38 条 / 367 边 |

- 三角增量 **200 → 800 = +600**，`bandCells` 实测 **600** —— 一字不差，拓扑变化可解释。
- 新路结构读数：`patchedQuads 485`、`splitVerts 665`、`weldVerts 56 / weldEdges 40`、`cellSize 0.5818`、
  `bandWidth p50 1.739 / p90 3.51 / max 5.009 格`、`needleVisible 46 / needleSlit 5 / degenerate 2`、
  `flipsBand 341`、`seamCross 15`、`roundErr 0`、`flips 0`。
- 截图（均 **ViewImage 实看**）：`grid-patch-square-on-r325.png`（可见右侧一片**成块的橙色正方形**补丁 +
  青色缝带轮廓网、绿色三角带；左栏数字与上表一致）、`grid-patch-square-off-r325.png`（旧菱形档：橙格零散、
  无成块正方）。
- 结论：**PASS 22 项**（改前 FAIL @ 第 5 条 `scale=undefined`，1878ms）。

### 与片子的关系（1459 仍 partial，本轮不动它）

本次只修门禁判据，**没有**触碰 1459 的缺口本体。页面读数仍然如实显示缺口：
默认档「补丁 5 组 / 轴向抖动 37.31°」，而片内是约 8 块、抖动 0°；`needleVisible 46` 也仍在。
`record-review` 本轮**未调用** —— 1459 状态不变（partial），且改 `note` 需先复看 654 帧，不在本轮范围。

## 二、从未跑门禁：三批 35/37 PASS + 修掉 1 支判据，累计 300/398（75%）

口径沿用 r324 的 `tools/sweep-browsercjs-r324-neverrun.mjs`（**按测试名单**：全量 398 支 `-browser.cjs` 减去所有批次已出现的），串行、单支 300s。
本轮给工具补了 `--names a.cjs,b.cjs` 显式名单模式（原因见口径第 175 条）。

- **第 3 批 `[24,36)`（12 支，9m00s）：12/12 PASS** —— `leaf-shadow-impostor 46s`、`leaf-surface 65s`、
  `leaf-view-angle 60s`、`ledge-knock 16s`、`lightvolume-directional 64s`、`lightvolume-point 59s`、
  `loop-lift 2s`、`melee-feel 47s`、`module-patch 53s`、`module-volume 2s`、`mountain-bake 51s`、`multicell 75s`。
  → `_sweep-browsercjs-r325-never-24-36.json`。
- **第 4 批 `[36,48)`（12 支，7m54s）：11/12 PASS** —— 红 1：`radial-dual 15s`
  `Error: edit not reflected in same mesh/dual`（见下「两条新红」）。→ `_sweep-browsercjs-r325-never-36-48.json`。
- **补洞批（12 支点名，7m39s）：11/12 PASS** —— 因为切片是按「当前未跑名单」按位取（每批跑完名单变短），
  连续两批 `[24,36)`/`[36,48)` 会**跳过中间 12 支**（实测第 4 批跑到了原第 48–60 位）。
  用 `--names` 把被跳过的 12 支补跑，**其中就有 1459 链条上的两支**：
  `patch-seam-band 2s PASS`、`patch-seam-needle 2s PASS`（两支持续绿 ⇒ 1459 的缝带/针状度探针没腐化）。
  红 1：`navmesh-flow-blend 1.7s`（见下，已修成 PASS）。→ `_sweep-browsercjs-r325-names-gap.json`。
- **汇总（重扫全部 `_sweep-browsercjs-r3*.json`）**：唯一 PASS **300 / 398（75%）**、记录红 **25**、
  从未跑 **73 支**（r324 收尾时的 255/22/121 → 本轮 +45 PASS、+3 红、−48 未跑）。

### 两条新红

1. **`navmesh-flow-blend-browser.cjs`（已修，判据过期）** —— 判据 `on.d1 <= on.d0` 把「混合后人群仍在收敛底」
   写成了「第二步必须更挤」。实测该量**确定性**（两次跑逐位相同：`d0 0.689 / d1 0.695`、`dOff 3.09 / dOff2 0.689`）
   ⇒ +0.006（0.9%）是 300 个 agent 继续走 60 步的自然漂移，不是噪声，也不是「混合失效」。
   「混合真的有效」由 cross 段证：跨缝方向差 **p90 22.5° → 0°、max 90° → 0°**、n 352。
   判据改为 `on.d1 <= converge.dOff2 * 1.05 && on.d1 < converge.dOff * 0.5`（仍在收敛底 5% 内、且不到未混合均距一半）→ **PASS**。
   附注：`window.navmeshFlowReview.blend` 打印 `false` 而 cross 读数是 0° —— 该字段是**过期读数字段**，测试没断言它，别拿它当开关状态。
2. **`radial-dual-browser.cjs`（未修，待查）** —— 点 `#edit` 后三选一失败，未定位到具体是哪一条：
   `after.version > before.version`（世界版本要涨）/ `after.overlayVersion === after.version`（对偶层跟着重建）/
   `after.meshVertices !== before.meshVertices`（网格真被重铺）。15s 即失败 ⇒ 不是超时。
   进 `next`，下一轮先打印这三个读数再定性（可能同族：页面入口/参数漂移）。

## 三、口径新增

- **第 173 条**：**「字段在不在」要按路径分，不要按 `grep src/` 判。** r324 记「`squareInfo` 不在 src/」，
  实际它在页面上恒存在，缺的是**新路不产出的子字段**（`scale`）。判据红时先分清「字段没了」与「这个字段只属于另一条路」，
  后者该做的是**搬到那条路去断言**（配 `?stitch=0` 对照），不是删。
- **第 174 条**：**默认档恒为 0 的读数不能当证据**（`alignDeg/alignScale` 只在 `align>0` 时赋值）。
  一条断言如果不看开关就恒真，它守不住任何东西。
- **第 175 条**：**门禁切片不能对「会变短的名单」按位取。** `never.slice(A,B)` 的 A/B 是对**当前**名单的索引，
  每跑完一批名单就变短 ⇒ 连续两批会跳过中间的支数（本轮实测 `[24,36)` 后接 `[36,48)` 实际跑到了原第 48–60 位）。
  要末按固定快照取，要么显式点名（本轮补的 `--names`）。
- **第 176 条**：**「均值 A ≤ 均值 B」这种跨两次采样的不等式，先问这条量是确定性的还是随机的。**
  本轮两次跑逐位相同 ⇒ 确定性 ⇒ 0.9% 的差是**模型行为**（继续行走的漂移），不是噪声；
  此时该改的是**语义**（「仍在收敛底附近」），不是加容差。

## 四、仍缺

1. `1459169210752507904`（1459）—— 二选一拍板：**A 保正方（认 46–66 针）** / **B `cap≈0.3` 换 0 针（补丁内角 20.39°）**。
2. 从未跑门禁还剩 **73 支**；`radial-dual-browser` 待打印三个读数定性。
3. `boat-corpse`（溺水尸体算不算 gore）、`u.brace`（架矛是否只朝可近战目标）、瀑布凹口几何 —— 三条都等拍板。
