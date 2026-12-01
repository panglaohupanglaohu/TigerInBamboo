# r351 · 门禁红 `terrace-edges-browser` 定性收口 + r350 触及面门禁子集 + 腐化巡检排序修正

本轮队列 0 条（285/285），按 `next` 自建 4 件：①②③ 无对应片子（能力/工具账），④ 为片子复核（见 `1062374549407350790-review-r351.md`）。

## ① `terrace-edges-browser` 的 `cage projection mismatch` —— 旧判据，不是产品退化

**复现**：`node tests/terrace-edges-browser.cjs` → `REAL_EXIT 1`，报 `Error: cage projection mismatch`（第一条模式 `steps` 就红）。

**定位**：判据写于 r55 之前，按「`o.result[mode]` 每段两端都在 `shape.at(p, s.level)`」逐顶点比对；而 `src/world/terrace-edges.js` 自 r55 起画的是 `finalSegments(...)`：

- 端点吸附到**崖沿真实位置** —— `xz = shape.at(p, y/L)`，`y` 取软顶角高（`softCorners`）而不是 `level*L`；
- 软顶把一级台阶抹成连续坡后，那一段**根本不画**，进 `seamless`。

**探针实测**（`tools/probe-terraceedge-r351.cjs`、`tools/probe-terraceedge-dy-r351.cjs`，`softTops=true`、`L=0.5`）：

| 档 | raw | drawn | seamless | 恒等 | 旧判据 dxz 最大 | 旧判据 dy 最大 |
|---|---|---|---|---|---|---|
| mixed/steps | 627 | 314 | 313 | ✔ | 0.191 | 0.70 |
| mixed/wire | 1595 | 1282 | 313 | ✔ | — | 0.80 |
| mixed/shore | 114 | 114 | 0 | ✔ | 0 | 0 |
| quad/steps | 863 | 426 | 437 | ✔ | — | 0.625 |

且「画出的缓冲 vs `finalSegments` 吸附点」误差 **0** ⇒ 产品侧一致，红全在判据。

**改法（只改测试，`src/` 零改动）**：在页面内用**原始列表 + 两个原语**（`softCorners`、`shape.at`）独立重算期望，**不读 `overlay.final`**；再加四条不依赖实现的几何不变量：

- **I1** 画出顶点的 xz 必须等于「它自己那个高度」上的笼面切片（与软顶无关的独立口径）；
- **I2** 角高必须落在**该顶点扇自身的层高极差**内 —— 这条最初写成「±1 层」是错的：实测 6 格扇可跨 2→4 层（§304 顶点 B 的扇 `[2,3,1,3,2,4]`，角高 1.4 = 2.8×L，而段层高 2），角高是这一组连通格层高的均值，上界只能由扇自身定；
- **I3** 带软顶高的段必须真画出软顶高（否则软分支空过），且 `shore` 档**一条都不许有**（海岸线顶点按设计保持整数层）；
- **I4** `raw == drawn + seamless` 精确恒等。

**验收**：`REAL_EXIT 0`，quad/mixed 双档三模式全 PASS —— quad steps raw 863 = 426+437、wire 2255 = 1818+437、shore 160/160/0；mixed steps 627 = 314+313、wire 1595 = 1282+313、shore 114/114/0；`maxErr 2.38e-7`（float32）、`maxSliceErr 0`、`cornerDyRatio ≤ 0.833`、`softExpected == softVerts`（36/36、741/741、33/33、559/559）。截图 `terrace-edges-quad.png` / `terrace-edges-mixed.png` 已 ViewImage 实看：黄线沿台阶沿口与三角格斜沿走，无浮空、无漏画。

## ② r350 触及面的门禁子集（串行 12 支）

r350 改了 `src/build/splice-polygon-c09.js`、`src/core/palette.js`、`src/terrain/terrainmesh.js`（+ 本轮 `tests/terrace-edges-browser.cjs`）。按此筛子集，**必须串行**（并发会双双 300s 超时）：

```
zsh tools/sweep-r351-subset.sh
```

**12/12 PASS / 2m27s**：`palette-store` / `palette-graph` / `palette-transition` / `terrace-final-bevel-r55` / `terrace-edges` / `splice-house` / `splice-polygon-c09-flat`（node，7 支 <2s）+ `palette-editor-browser 51s` / `palette-slots-browser 46s` / `terrain-burial-skirt-browser 1s` / `grid-kinds-browser 3s` / `terrace-edges-browser 45s`。结果落 `artifacts/coverage/_sweep-r351-subset.json`。

## ③ 腐化巡检排序修正（口径 203 落地）

`tools/evidence-rot-r332.mjs` 按 basename **子串**匹配：`water/shore` 会吃到 `src/sphere/worldmap-shore.js`（r349 记的假阳性），且排序用「命中文件个数」⇒ 关键词越短越靠前。新写 `tools/evidence-rot-r351.mjs`：

1. 带 `/` 的 token 按 **src 相对路径**匹配（`water/shore` 只认 `src/water/shore.js`）；
2. 裸 basename 先**全等**，全等无命中才退化成子串并标 `weak`；
3. `scene-*` / `app.js` / `main.js` / `ui-layers.js` 权重 ×0.25（一改就打几十条陈旧）；
4. 主排序 = **模块最近一次改动距今小时数**（升序），漂移时长只作次级 —— 否则永远被几百小时前的老改动占满榜首；
5. 时间窗 `--since=72` 区分「近期漂移（该做）」与「历史漂移（只统计）」。

**重排结果**：候选 163 条（近期窗口内 123），榜首正是 r350 一小时前刚改过的模块 —— `1062374549407350790`（`terrain/terrainmesh.js` +496.9h drift）、`1237293295887319040`（`core/palette.js`）、`1447488323845509121`（`terrainmesh + generate`）、`1200520827898343425`（`palette`）、`1197909675443916803`（`palette`，drift 43h）。`1783792917183606829` 已不再因 `water/shore` 假阳性上榜首。结果落 `artifacts/coverage/_evidence-rot-r351.json`。

## 判定

①② 属**判据/量具腐化**，产品侧无退化，①②③ 均为 `src/` 零改动；④ 单条片子机制未腐化（详见其专属证据）。

## 遗留

- 腐化续批按新排序继续：`1237293295887319040`（palette）/ `1447488323845509121`（terrainmesh+generate）/ `1200520827898343425`（palette）/ `1197909675443916803`（palette）。
- `terrace-edges` 的「软/硬对比开关页」仍缺（片内圆腹轮廓含网格松弛，仅法线平均不覆盖），列缺口不排轮次。
