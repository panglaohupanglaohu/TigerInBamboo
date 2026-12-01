# 门禁漂移审计 · r301（430 支逻辑测试全量清扫）

- 背景：TOP 18 路径列 18/18 ✔（A 类空）、队列 0 条、唯一 partial（1459）挂「等人拍板」，故本轮不做收口，改做**对 247 条 done 的漂移门禁**：全量跑 `tests/*.mjs`，看账面 done 是否还站在绿测试上。
- 口径：每条独立进程 + 记录退出码，任一非 0 记 FAIL；红的一条条复跑、定位到「代码漂移」还是「测试腐化」。

## 总量

| 项 | 数 |
|---|---|
| `tests/*.mjs` | 430 |
| PASS | 426 |
| FAIL | 4 |

## 四条红（逐条归因）

### ① `tests/bary-prep.mjs` —— 冻结基线过期，**不是代码退化**（本轮已修）

- 症状：`maxError 0.03657294719447808` 对阈值 `1e-11`。
- 归因（实测两档）：`areaPull:0` → `maxError 5.0242958677880805e-15`；默认档 → `0.03657294719447808`。
  即漂移 **100%** 来自第 117 轮给 `relaxPolygons` 加的 `areaPull=0.85`（收缩格 27→0、最小 0.450→0.640 的那次），
  冻结基线（`fixtures/infinite-bary-baseline.json`，2026-11-07）是在没有面积拉回时取的 → 从 r117 起这条测试一直红，**等于没在守任何东西**。
- 修法（不放松阈值，分两档各守一件事）：legacy 基线只在 `areaPull:0` 下断言（历史锚点，10264 顶点 max drift **5.02e-15**）；
  默认档另立 `fixtures/infinite-bary-baseline-default.json`（本轮 `--freeze` 生成，6 组 / 10264 顶点，drift **0**），
  冻结当前行为。重新冻结入口写在测试头注释里。
- 结果：`node tests/bary-prep.mjs` → `PASS legacy 锚点（areaPull:0） 10264 顶点 max drift 5.0242958677880805e-15` / `PASS 默认档冻结（areaPull 0.85） 10264 顶点 max drift 0`。

### ② `tests/sphere-wrap.mjs` —— 字面断言被合法扩参打破（本轮已修）

- 症状：`view.js 缺接线片段: setSphereWrap({ on = true, R = 12, mode = 'sphere' } = {})`。
- 归因：r285/r286 给 `setSphereWrap` 追加了 `sea / radialUp / props` 三个选项（现签名在 `view.js:1567`），
  贴球模块导入也追加了 `upClassDiff`（`view.js:22`）—— 两处「整行字面相同」的判据因此假红，从 r286 起这条接线判据停摆。
  其余四条接线片段（mesh / reflection / outline / rebuild 重套）仍在。
- 修法：改成锚点判据 —— 正则匹配 `setSphereWrap({ on = true, R = 12, mode = 'sphere'` 与
  `import { … makeWrapPatch … wrapGeometry … } from '../sphere/sphere-wrap.js'`，其余四条片段保持字面比。
- 结果：`node tests/sphere-wrap.mjs` → 7/7 PASS（含「接线判据：view.js setSphereWrap + rebuild 重套 + 页面真实场景入口」）。

### ③ `tests/grid-patch-axis-honest.mjs` —— 存根读数被 r238–r245 的补丁工程整体改写（**未修，留 next**）

- 症状：9 passed / 9 failed。挂的是「① 旧读数一字不动」整组：期望 8 块 / 最大块 959 格 / `maxSpreadDeg 43.46°` / 翻面 35 格，
  实测 12 块 / 636 格 / `40.694°` / 翻面 **0**。
- 归因：该组是 r233 立的「存根口径冻结」，r238–r245 改补丁划分与合并后这些数字**正常地**变了（翻面 35→0 是变好）；
  ②③ 里的新口径（几何轴圆均值、周期 90°、`∈[0,90)`、极差 <45°）本身仍 PASS，只有「反例如实」那一条的对照组块（324 格）已不存在。
- 结论：**测试腐化**，不是代码退化。修法要重取三档读数并重挑反例，属半轮的活，写进 `next` 与本轮 `三·301`。

### ④ `tests/module-parts-color.mjs` —— **真漂移：机制在代码里已不存在**（本轮只定案，未修）

- 症状：`TypeError: Cannot read properties of undefined (reading 'wall')` —— `full.r.moduleParts` 是 `undefined`。
- 核实（grep 全仓 + git）：
  - `src/build/buildings.js` 现签名 `buildBuildings(w, world, { L, debugModules = false })`，**没有 `debugParts`**，
    返回体（第 626 行）也**没有 `moduleParts`**；`grep -rn "debugParts\|moduleParts" src/` 只剩消费者
    `src/build/module-catalog-r56.js:65/77/88`（传 `debugParts`、读 `r.moduleParts`）；
  - `git grep` 在 HEAD 里同样只有消费者，`git log -S` 显示这两个词只出现在两个快照提交里 —— 即 r189 落码的
    「部位分色（墙/屋顶/基座三族 × 邻接签名）」在当前 `buildings.js` 里**已被后续重构整段丢失**，消费者还在、生产者没了。
- 影响：`1279107097108635649`（256 帧·"the puzzle pieces that make up Townscaper"）的 `done` 建立在 r189 的实现上，
  现该实现不存在且唯一测试自 r189 起就是红的 → 账面 done 不成立，本轮按 `record-review --status partial` 如实降级。
  恢复规格已在 r189 证据里写全（`plinth()` 基座四段石带、`buildRoofs`/`skeletonRegionRoof` 的 `dbg.roofColor/gableColor`、
  `buildStats.moduleParts`），照抄即可，属半轮活。

## 判定

- 247 条 done 里，**1 条**（1279）的机制已被重构丢失 → 降级 partial；**2 条**门禁（bary-prep / sphere-wrap）已修复，重新可守；
  **1 条**（grid-patch-axis-honest）是测试腐化，留 next 重取读数。
- 其余 426 支逻辑测试本轮全绿（含 terrain / grid / battle / sphere / build 各主线）。

## 验证

```
zsh /tmp/run-mjs-sweep.sh                 # 430 条逐条跑：PASS 426 / FAIL 4
node tests/bary-prep.mjs                  # PASS×2（legacy 5.02e-15 / default 0）
node tests/bary-prep.mjs --freeze         # FROZEN 6 组 → fixtures/infinite-bary-baseline-default.json
node tests/sphere-wrap.mjs                # 7/7 PASS
node tests/grid-patch-axis-honest.mjs     # FAIL 9/9（腐化，见③）
node tests/module-parts-color.mjs         # TypeError（漂移，见④）
node tools/coverage-audit.mjs             # 四条口径 + 证据结构：全部通过
```
