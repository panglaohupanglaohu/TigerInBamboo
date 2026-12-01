# r320 · 门禁第 6 批余下三条红处置（③④ 形状重写 / ⑥ 阈值重标）+ 第 7 批

- 组：**表外**（`next[6]` 门禁第 7 批 + `next[7]` 六红余项）。`--take 4` 0 条、TOP 表空、全仓唯一 partial 仍是
  `1459169210752507904`（挂「等人拍板」）→ 无视频可收口，取 B 型四条。
- 账：285/285 已核不变；**done 247 / partial 1 / ref 15 / na 22**（本轮无 status 变更 → 不调 `record-review`）。

## 一、③④ `garden-big-plot` / `garden-paths-door-first`：形状漂移重写

r319 已把超时根因（`build.gardenC07` 幽灵字段）消掉，但两条测试的读数代码仍在按**旧形状**取值。本轮逐字段核对
`src/build/garden-plots-c07.js:57` 的 `planGardenC07` 返回值与测试读取点：

| 测试想读 | 旧代码写法 | 现状 | 改法 |
|---|---|---|---|
| 小径格集合 | `new Set(g.paths)` | `paths` 字段**不存在** | `build.pathCells`（`planGardenC07` 就地写的 path 掩膜，权威集合） |
| 门格 | `g.doors`（数组） | 现在是 `doorCells: Map<id, edge[]>` | `doorCells.keys()` |
| 中心格 | `g.hubs`（当数组用 `g.hubs.length`/`g.hubs[0]`） | 现在是 `Set` | `[...g.hubs]` |
| 邻接边 | `g.links.find(([id])=>id===c.id)?.[1]`（数组 API） | 现在是 `Map<id, Set<edgeIdx>>`，**没有 `.find`** | `g.links.get(id)` |
| 地块数 | `g.plots`（当数字用） | 现在是**数组** `[{comp,cells,big}]` | `g.plots.length` |
| 地块格数 | `g.plotCells` | 字段不存在 | `g.plotOf.size` |
| 地块尺寸表 | `g.plotSizes` | 在 `g.stats.plotSizes` | `g.stats.plotSizes` |
| 大田数 | `g.bigPlots` | 在 `g.stats.bigPlots` / `g.stats.bigCells` | 同左 |

旧断言的实际后果：`g.doors` 是 `undefined` → `new Set(undefined)` 得空集 → `doors.length > 0` 立刻红；
`g.links.find is not a function` → 探针整段抛错；`g.plots` 是数组 → `plots > 0` 恒真（**假通过**）。
所以这两条不是「调阈值」，是读数整体换成现形状。

顺带把两条判据加强（不是放宽）：

- 「草格 + 小径 == 院格」→ **「院格里既非地块也非小径的格 = 0」**（`uncovered`），额外断言
  `plotsOutsideYard = 0`、`ΣplotSizes == plotOf.size`、`gardenSummary.plotCells == plotOf.size`。旧式子在字段缺失时
  会算成 `NaN` 而不是红，新式子在任一字段缺失时直接红。
- 加了**形状自证**：`plots` 是数组 / `links` 是 Map / `hubs` 是 Set / `doorCells` 是 Map / `plotOf` 是 Map，
  任一项不等于当前形状就报错 —— 下次再重构返回值会在这里立刻炸，而不是静默读 undefined。

## 二、改写中发现的第二个死开关：`?bigplot=`

`tests/garden-big-plot-browser.cjs` 的 ③ 用 `world.gardenRules = { bigField: 0 }` 做 A/B，④ 用 `?bigplot=0`。
核实：

```bash
grep -rn "gardenRules" src/
#   → src/world/view-c07.js:186-187 写入 view.town.gardenRules（view.town 就是 world，view.js:138 this.town = town）
#   → 全仓**零读取**；buildings.js:195 是 planGardenC07 唯一调用点，却不传 options
```

与 r319 的 `quayyards` 同一种病：**写不读**。改码一行：

```js
// src/build/buildings.js:195
const gardenC07 = world.gardenPlots
  ? planGardenC07(world, yardComps, door, nbr, path, world.gardenRules || undefined)
  : null;
```

不传时 `undefined` → `planGardenC07` 的默认参数（`maxPlot 5 / bigField .55 / bigMin 9 / bigMax 16`）生效，
**默认档逐字等价**（下面 town 档读数与 r319 完全相同可证）。

## 三、⑥ `snow-windaround`：把绝对像素阈值换成噪声倍率

先取真实读数（不改判据跑一遍）：`skyBrightOn 173 / skyBrightNoise 38`（4.55×）、`skyBrightBack 42`。
失败的只有 `assert(skyBrightOn > 300)` —— 那个 300 是旧视口（1000 高）下的手写常数，现在 buffer 只有
1440×760、天空带 `skyH = 152` 共 218880 px，雪点是 1–2px 淡点，173 px 已占带内 0.08%。
把数字从 300 改小是「把判据调到能过」，所以换判据形式：

- 跑 **3 组独立抽样**，每组自带「同组连续两张关雪」的噪声基线；
- 逐组断言 `on > 3 × noise_k`（组内自比，随视口/粒子分布一起变）；
- 另加中位数 floor `onMed ≥ 100`（218880 px 带里 1–2px 雪点，≥100 是下限而非目标值）；
- 「关雪后回位」改成 `skyBrightBack < onMed × 0.6`。

实测：三组 `189 / 188 / 148` 对噪声 `40 / 43 / 31`，倍率 `4.72× / 4.37× / 4.77×`，中位 188，关雪回位 47。
倍率最小 4.37 > 3，不是擦线过。地面混白 `whiteFull 258333 → 758075`（2.93×）维持原判据。

## 四、验收

```
node tests/garden-big-plot-browser.cjs      PASS   （46s）
node tests/garden-paths-door-first-browser.cjs PASS（45s）
node tests/snow-windaround-browser.cjs      PASS   （45s）
node tests/{garden-big-plot,garden-paths,field-plots,courtyards,yard-props-r56}.mjs  5/5 PASS
```

读数（真场景，非夹具数值）：

| 档 | 院格 | 地块 | 地块格 | 小径格 | 尺寸表 | 大田 |
|---|---|---|---|---|---|---|
| 真实小镇 + `?c07=gardenplots,quayyards` | 36 | 10 | 25 | 11 | `[5,4,3,2,2,2,2,2,2,1]` | 0 |
| 人工院子（内 42 格）开档 | 42 | 8 | 37 | 5 | `[16,5,5,4,3,2,1,1]` | **1（16 格）** |
| 同一院子 `bigField:0` | 42 | 11 | — | — | `[5,5,5,5,5,4,4,1,1,1,1]` | 0 |
| 同一院子 `?bigplot=0`（URL） | 42 | 11 | — | — | 同上逐项相同 | 0 |

- A/B：同状态噪声 **0**，开/关大田差分 **81454 px**；关档后块数 8 → 11、最大块 16 → 5。
- 未覆盖格 `uncovered 0`、地块溢出院格 `0`（三档都是）。
- 门优先（quad）：`comps 1 / doorPaths 1 / fallback 0`，门格 1 个且在路径上、门边石板条 1 条穿出门口，
  叶子 1 个 = hub（`leavesOutside 0`），hub 沿 links 连通全部 3 个小径格（`reached 3`）。
  A/B：噪声 0、开/关差分 155298 px、旧 PCA 方案多出 4 格（`plainOnly 4`）。
- 混合网格回退：门 0 → `fallbackPaths 1`、小径 8 格、hub 在径上、连通 8/8、地块 4 格。
- 截图 ViewImage 实看：`garden-bigplot-on-close.png`（一块 16 格连续大田，只有一条石沿缝）vs
  `garden-bigplot-off-close.png`（同一机位被 5 道石沿切成 5 格小块，大田消失）；`garden-c07-r129-quad.png`
  圆台广场 + 从广场出发的窄石板条（明显窄于格宽）。

## 五、门禁第 7 批（第 176–202 条 done）

```bash
node tools/sweep-browsercjs-r316.mjs 176 202 artifacts/coverage/_sweep-browsercjs-r320-176-202.json
# 26 片 done → 35 支 -browser.cjs，串行 16m52s，29 PASS / 6 FAIL
```

**累计（本轮重算，按唯一文件名去重）**：覆盖 **226 / 397 支（57%）**，其中 **202 PASS / 24 红**。
（r318 记的「204/393」是「累加条目」口径；本轮分母重数为 397 —— 期间仓库多了 4 支 `-browser.cjs`，
旧口径的数字不能直接比对，以后按「唯一文件名 / 当前总数」记。）

六红，**全部单跑复现过**：

| 测试 | 失败摘要 | 定性 |
|---|---|---|
| `dust-trail-form` | 门禁里 FAIL，单跑 **exit 0 / PASS** | **门禁误红**（串行也会偶发，见口径第 166 条） |
| `whip-smear` | 门禁里 FAIL（`strictEqual expected 0`），单跑 **exit 0 / PASS** | **门禁误红** |
| `dust-ao` | `遮挡增加反而变亮`：桶均值 occ1 `.757`(n4) → 2 `.719`(n3) → 3 `.467`(n1) → **5 `.568`(n2)** → 6 `.551` → 7 `.493` → 9 `.367` → 10 `.316` → 13 `.2` | 真红，但**判据形式不对**：n=1 的桶均值不是趋势估计（见下） |
| `house-fire-slope` | `FAIL 屋先起火后爆: 火 3s / 球 2.3s` | 真红：火与火球的时间次序反了 |
| `torch-fire-main` | `FAIL 关档燃烧只按计时累计（无 1.1/枚 加成）: off burn=4.02 vs on burn=4.02（差 0.00）` | 真红：火把数量对燃烧速率没有任何贡献（开关关掉读数一字不差） |
| `color-volume-features` | `cross-reload hash mismatch … diffPx=5585`，采样点 `(397,17)` 色值 `a=[12,85,8]` vs `b=[71,85,22]` | 待查：采样点 y=17 落在画面上缘（先排除 HUD/面板，第 143 条口径） |

`dust-ao` 的判据问题（留给下一轮，先说清改法）：`for (i) if (bk[i].mean > bk[i-1].mean + 1e-3) throw`
要求**每个计数桶的均值都单调**，而本次 23 粒里 occ=3 只有 1 粒、occ=5 只有 2 粒 —— 单粒的 `aShade`
直接决定桶均值，等于拿 1 个样本估趋势。同一诉求的统计形式是「跨全部粒子的 occ↔shade 秩相关 ≤ −0.8
+ 斜率 < 0」，它用上 23 个点且对桶内样本数不敏感；桶单调只保留 `n ≥ 2` 的档并给 ±0.02 容差。
**本轮不动**（要连 `particleAO` 的 4 帧刷新时机一起验，半轮起）。

## 六、仍缺

1. 上表四条真红未修：`dust-ao` 判据形式、`house-fire-slope` 火/火球次序、`torch-fire-main` 火把加成、
   `color-volume-features` 跨加载不确定（先排 HUD）。
2. `field-plots-main` 的 `dirDeg`（10° 分桶 argmax）量具仍不可信，要改结构张量按幅值加权 —— 本轮未动。
3. `boat-corpse` 的「溺水尸体算不算 gore」是产品取舍，没拍板前不改。
4. 三条 `garden-*` 判据已按现形状重写，但「叶子格必须是门格」的语义在新算法下退化成
   「叶子只能是门或 hub」，门格本身因多挂一条门边而很少成为叶子 —— 片内 0143 那帧「新开的门立刻长出小径」
   仍只有形制证据，没有逐帧标定。
5. 门禁只爬到 **226/397（57%）**，第 8 批（第 202 条 done 起）未跑。

