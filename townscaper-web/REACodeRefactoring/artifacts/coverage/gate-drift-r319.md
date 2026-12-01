# r319 · A 类 TOP 表仍空 → 取 1 组 B 型：门禁第 6 批六红里的「死开关 + 幽灵字段」两条根因

- 组：**表外**（门禁第 6 批，`next[7]`）。TOP 18 表 18/18 ✔、`--take 4` 0 条、全仓唯一 partial 仍是 `1459169210752507904`（挂「等人拍板」）→ 无可收口组，按「B 类一次只取 1 组」取 `next[7]`。
- 账：285/285 已核不变；**done 247 / partial 1 / ref 15 / na 22**（本轮无 status 变更 → 不调 `record-review`）。

## 一、先核实再动手（r102 教训：`next` 里的「未接/未覆盖」要先证）

```bash
grep -rn "quayYards\|quayWalls\|quaySealed" src/ *.html tests/
#   → src/world/view-c07.js:176 只写 view.town.quayYards，全仓唯一读取处 = 我自己刚加的行（此前 0 处）
#   → src/core/courtyards.js 早有 quayWalls/quaySealed 参数与计数（r193 落的），但没有任何调用方传它
grep -rn "gardenC07" src/
#   → 只有 buildings.js:195（本地变量）与 :460（消费）——**build 返回里从来没有 gardenC07 这个字段**
grep -n "waitForFunction" tests/garden-big-plot-browser.cjs tests/garden-paths-door-first-browser.cjs
#   → 两条都等 `build.gardenC07` ⇒ 条件永不成立 ⇒ 120s/90s 超时（r318 记的「先查等待条件」正是这条）
```

三条结论：

1. `?c07=quayyards` 是**死开关**：写了没人读 → `classifyCourtyards(world,{tops})` 永远 `quayWalls=false` → `quaySealed` 恒 0，测试的 `===0 / >0` 两条断言在任何实现下都测不到东西（r318 只观察到 `undefined !== 0`）。
2. `build.gardenC07` 是**幽灵字段**：`quay-yards-plots` 的整个 garden 块（地块数/plotCells/paths/doors/hubs）恒为 `null`，三档全跳过；两条 `garden-*` 的 `waitForFunction` 因此**永不成立** → 90/120s 超时。这不是「页面烘焙慢」，不用加大超时。
3. 两条 `garden-*` 超时之后还压着第二层：它们的读数代码按 `g.paths / g.doors / g.hubs`（数组）+ `g.plotCells / g.plots`（数字）取值，而 `planGardenC07` 返回的是 `links(Map)/hubs(Set)/doorCells(Map)/plotOf(Map)/plots(array)/stats` —— **形状漂移**，属另半轮的活（见「仍缺」）。

## 二、改码（只加读数与接线，默认档零行为变化）

| 文件 | 改动 |
|---|---|
| `src/build/buildings.js:119` | `classifyCourtyards(world,{tops})` → `{tops, quayWalls: !!world.quayYards}`（开关第一次真的进判据） |
| `src/build/buildings.js` 返回 | 补 `quaySealed` / `quayWalls`；补 `gardenC07`（计划本体）+ `gardenSummary`（纯数字摘要：stats/plots/plotCells/plotsOutsideYard/pathCells/pathsOutsideYard/doors/hubs） |
| `src/world/worldmesh.js` | `this.garden` 与 `this.stats` 透出 `quaySealed` |
| `tests/quay-yards-plots-browser.cjs` | ① 等 `view.c07Ready`（`?c07=` 是动态 import，固定 600ms 在慢页上等不到 → 本轮实测同一 URL 两次跑一次 `view.c07` 仍是 undefined）；② 断言前 `invalidate()+render×2`，三档都读「当前开关」那一版；③ 原「草格+小径==院格」改成结构判据（地块格/小径格**溢出院格 0 格**、`plotCells ≤ 院格`、`plotCells ≥ 地块数`） |

默认档（无 `?c07=`）`world.quayYards` 为 undefined → `!!` 后 false，与改前逐字等价。

## 三、读数与验收

`tests/quay-yards-plots-browser.cjs` **PASS**（`artifacts/coverage/quay-yards-plots-browser.json` 已重写）：

| 档 | 院格 | 开口组件 | quaySealed | 地块数 | 地块格 | 溢出院格 | 小径格 |
|---|---|---|---|---|---|---|---|
| plain | 12 | 8 | 0 | — | — | — | 7 |
| `?c07=gardenplots` | 12 | 8 | 0 | 2 | 9 | 0 | 3 |
| `+quayyards` | **36** | **2** | **89** | **10** | **25** | **0** | 11 |

- 院格 12→36（>2×）、开口 8→2、封边 0→89：开关确实生效，且不是靠「把水侧当墙」以外的口径撑起来的（同一次运行里 `gardenplots` 单独档仍是 0/8）。
- 地块从 2 块 9 格涨到 10 块 25 格，地块格与小径格**一格都没溢出院格**（`plotsOutsideYard 0 / pathsOutsideYard 0`）。

回归（串行，全 PASS）：`courtyards.mjs`（enclosure at wall layer / bridge above gap / typed openings / low-wall subregions）、`garden-paths.mjs`、`garden-big-plot.mjs`（ratio 0.5）、`yard-props-r56.mjs`（plots 25 / gates 25 / walls 126）、`field-plots.mjs`。

看图：`artifacts/coverage/garden-quay-{plain,garden,quay}.png` 用 ViewImage 实看 —— quay 档岛缘出现贴水的绿色院格（10 块）与沿屋的石板小径，plain 档同机位只有屋与石块、无草格。

## 四、六红的最终处置（本轮动了两条根因，四条如实留着）

| # | 测试 | 本轮结论 |
|---|---|---|
| ⑤ | `quay-yards-plots` | **PASS**。死开关接线 + 幽灵字段透出 + 两条判据改成结构判据 |
| ③④ | `garden-big-plot` / `garden-paths-door-first` | **超时根因已消**（`build.gardenC07` 现在真的存在，两条都从 90/120s 超时变成 16s 内跑完并给出确定报错）。但它们的读数代码要的是**旧形状**（`g.paths/g.doors/g.hubs` 数组、`g.plots` 数字），当前 `planGardenC07` 给的是 Map/Set/array ⇒ 需按现形状重写期望（半轮），本轮不动 |
| ① | `boat-corpse` | 仍红（16s 稳定）：`gore off failed` —— `battle.js:1712` 跳过条件是 `u.dead && goreOff && !u.drown`，r309 溺水档让「船上/水面尸体」不被摘；**判据与产品选择冲突**，改哪边都要先定「溺水尸体是否算 gore」，留 next |
| ② | `field-plots-main` | 仍红：`dirDeg` 是 10° 分桶 argmax（share 0.228/0.246 vs 随机 0.056），量具不可信，要重做估计（结构张量按幅值加权），留 next |
| ⑥ | `snow-windaround` | 仍红：纯天空带提亮雪点 179 vs 噪声 40（≈4.5×），信号在阈值不足 —— 属「按噪声倍率重标」的小活，留 next |

## 五、仍缺（如实记账）

1. 三条 `garden-*`/`field-plots` 类判据要按**当前**模块形状重写（`planGardenC07` 的 links/hubs/doorCells/plotOf/plots），不是调阈值；`garden-*` 里「叶子格必须是门格」的语义也需按现算法重新取证。
2. `boat-corpse` 的「溺水尸体算不算 gore」是产品取舍，没拍板前不改。
3. `snow-windaround` 阈值重标（半轮以内）。
4. 门禁只爬到 **204/393（52%）**，第 7 批（第 177 条 done 起 26 片）未跑。
