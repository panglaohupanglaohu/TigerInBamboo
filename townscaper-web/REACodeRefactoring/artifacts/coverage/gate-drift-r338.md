# 门禁漂移收口 · 第 338 轮（blotch 家族 3 支：matrix / judge-style / soft）

- 取组依据：`lock status` **IDLE**（退出码 0）→ `?:8769/index.html` **200**（serve.py etime 3h05m，未满 6h）→ `lock start 2026-11-29T12:28`；`coverage-queue --take 4` **0 条**（285/285 已核）、`{done 247, ref 15, na 22, partial 1}`。
- TOP 18 路径列 **18/18 ✔**、`| **A** |` **0 行** ⇒ A 类空；唯一 B 类 `1459169210752507904` 已在 r336 把最后一条便宜的生成期改法（全岛共用正交基）**证伪**、结论「切补丁相位需拍板」，本轮不动它。
- 故取表外 **A 型 1 组** = `next[49]` r337 自立的「门禁过期」：r337 改了 `blotch-atlas-rim-browser` 的顶面判据（分通道），同一批口径要回头确认 `blotch-atlas-matrix-browser` / `blotch-judge-style` / `blotch-soft-browser` 是否也成立。

## 1. `blotch-atlas-matrix-browser.cjs`（r334 记「4 红」）

| 项 | 读数 |
|---|---|
| 结果 | **PASS**（57.8s，`fail: []`、`errors: []`） |
| 跨距离 | far `coveredPct 61.8 / tintedPct 17.9 / deltaP50 0.11 / deltaP90 4.3`、mid `73.7 / 17.9 / 0.11 / 4.3`、near `94.5 / 16.9 / 0 / 4.02` |
| 噪声 | `noise 0`（三档全 0） |
| 页面入口 | `nearRatio 0.42 / backDiff 0` |

- **判读**：r334 的 4 红是**当次运行快照**，不是现存产品缺陷。世界在 r335 之后又被重建过（`git diff --stat HEAD` 里 `terrain/generate +149`、`shape +150`、`terrainmesh +77`、`waterfall +204`、`view.js +281` 都是本仓未提交改动），本轮同一份代码复跑即全绿，且 `noise 0` 说明不是抖动运气。**不改任何阈值。**
- 与 r337 新口径的关系：本支的 `tintedPct` 走的是 `coveredPct` 的口径（被覆盖区里变色像素占比），不是 r337 修的 `top.tintedPct`（6×6 隔离顶面）—— 两条判据不同源，r337 的分通道改法**不需要**移植过来。

## 2. `blotch-judge-style.mjs`（纯逻辑）

PASS，一条打印：`vec3 tints (.86,1.02,.74 / 1.16,.88,.70), dens mix(1-d,1+d*.45), verbatim wobble (== blotchWobble), grain step(.80)·w·.22 ported to both paths, albedo-only (reflection-consistent), shared-World two-sided 238 points bitwise, cross-cliff top-stop→bleed→isodepth`。
即「JS 移植 vs GLSL 逐式同源」这条契约没漂，`src/terrain/blotch-pattern.js` 本轮的未提交改动（`uBlotchFade` + `blotchToneAt` 拆分，默认 0 与旧口径逐字节相同）没有破坏它。

## 3. `blotch-soft-browser.cjs`（初跑红：`soft wash still has hard edge: 0.59% maxStep 36`）

### 先核实：红是「软洗出硬边」还是「量具阈值不尺度无关」

探针 `tools/probe-blotch-soft-r338.cjs`（只报数不改码，同一夹具：480×480 正交、6×6 朝上地面、真实 `view.material`，型号 mode 0 = legacy / mode 2 = soft）：

| 读数 | legacy（3 档量化） | soft（连续洗） |
|---|---|---|
| `top3`（前三档占像素比） | **0.9115** | **0.1575** |
| `hardFrac`（相邻像素 >10/255） | 2.512% | 0.583% |
| `bandFrac`（**平—跳—平**，±2px 内 ≤2/255） | **1.833%** | **0.144%** |
| `runP90`（同值连续长度 90 分位） | **59 px** | **9 px** |
| `maxStep` | 45 | 36 |
| 排掉边框 8/16/32px 后 soft.hardFrac | — | 0.609 / 0.630 / 0.577%（**不是边缘 AA**） |

- 硬跳变**不成平台、也不沿行铺开**（soft 最密行 8 次、最密列 18 次，482 个里 306 个有 ≥2 个硬邻居 = 连续陡坡段，176 个孤立）。
- **根因**：soft 支是 `tone = mix(1, mix(.84,1.12,t0), w)`，`strength=1` 时幅度 ±14%（≈43 级绿通道），`p0 = w.xz·.55` 的最细八度在 80px/世界单位机位下周期 ≈17px、`smoothstep(.34,.66)` 再压窄 ⇒ **每像素跳 >10/255 是合法几何**，不是量化台阶。legacy 只有 3 个值，跳次数少但**成 59px 平台**。
- 结论：`hardFrac < 0.5%` 这条**绝对单像素阈值不尺度无关**（与口径 187「标准差不是尺度无关的振幅」同型），r314 记的 0.05% 在当前世界/机位下不可复现；改用结构量。

### 改法（只改判据，`src/` 零改动）

`tests/blotch-soft-browser.cjs` 的 `stats()` 增 `bandFrac` / `runP90` / `runMax`；断言从「绝对硬边率」换成四条，**两条相对 + 两条绝对上限**：

| 断言 | 实测 | 余量 |
|---|---|---|
| `soft.bandFrac < 0.005` | 0.00146 | 3.4× 余量，且比 legacy 0.0183 低 3.6× ⇒ 真退回带化立刻红 |
| `legacy.bandFrac > soft.bandFrac × 4` | 12.5× | 判别力 |
| `soft.runP90 < 20px` | 9 | 2.2× 余量，legacy 59 |
| `legacy.runP90 > soft.runP90 × 2` | 6.6× | 判别力 |

保留不变：`legacy.top3 ≥ soft.top3 + 0.15`、`soft.top3 < 0.6`、`legacy.hardFrac > soft.hardFrac`、`onCount > 0`、`zeroError === 0`、`World drift`。

### 复跑

`PASS soft paint-blotch`（29.9s，`soft top3 0.1575 / hardFrac 0.583% / bandFrac 0.146% / runP90 9 / runMax 83 / maxStep 36`、`changed 79892`、`zeroError 0`、`levelHeight 0.5`），`TEARDOWN close done`。

## 验证（全部串行，本机只有 playwright-core，走 `/tmp/pw-shim`）

```
node tests/blotch-judge-style.mjs                       PASS
NODE_PATH=/tmp/pw-shim:... node tests/blotch-atlas-matrix-browser.cjs   PASS 57.8s
NODE_PATH=/tmp/pw-shim:... node tests/blotch-soft-browser.cjs           PASS 29.9s（改判据前 FAIL 0.59%）
NODE_PATH=/tmp/pw-shim:... node tools/probe-blotch-soft-r338.cjs        读数落 artifacts/coverage/blotch-soft-probe-r338.json
```

## 落点与差距

- **落点**：`tests/blotch-soft-browser.cjs`（判据层）；`tools/probe-blotch-soft-r338.cjs`（量具，新增）。
- **差距**：`src/` 未动 —— 本轮判下来三条红都不是产品退化。`blotch-soft` 的绝对口径（hardFrac = 0）本应由直编 `BLOTCH_GLSL` 的 `tests/blotch-tone-gpu-browser.cjs` 负责，本轮未跑该支（不在本组名单）。
- **新口径 190**：软/硬这类「形态」判据不能用**单像素绝对跳变率**，它在不同世界尺度下会随合法幅度变化；用「平—跳—平 占比 + 平台长度」这类结构量，并同时留绝对上限与相对判别力两条。
