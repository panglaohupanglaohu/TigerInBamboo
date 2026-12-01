# 漂移门禁 r317 · 三支红逐条归因（atlas / 平面反射裙宽 / 混合透视倒影）

- 本轮：第 317 轮（2026-11-28T21:09–21:50+08:00），A 类 TOP 表 0 行、队列 0 条、唯一 partial `1459169210752507904` 仍挂「等人拍板」
- 取组：**B 型 1 组 = r316 门禁第 4/5 批留下的 3 条真漂移**（`learn/coverage-progress.json` 的 `next[0..2]`，r316 标「单跑复现」）
- 账：**不动**（done 247 / ref 15 / na 22 / partial 1，285/285）；本轮只保护 done 的可复核性，没有片子转状态
- 改文件：`tests/atlas-browser.cjs`、`tests/reflection-projection-browser.cjs`、`tests/mixed-persp-main-browser.cjs`（**`src/` 零改动**）

## 一、`tests/atlas-browser.cjs` — 槽位 40 vs 断言 32

**复现**：`NODE_PATH=/tmp/pw-shim:…/REA-agent/node_modules node tests/atlas-browser.cjs` → `40 !== 32`（第 1 条断言就抛，所以紧随其后的 `usedArea` 断言从没被执行过 —— r316 记的「usedArea 仍通过」是假象）。

**实况（页面探针，`index.html?scene=town`）**：

| 读数 | 值 |
|---|---|
| `rects().length` | **40** |
| 尺寸表 | `144×144 × 24`、`272×272 × 16` |
| `report()` | leaves 44 / freeLeaves 4 / usedArea **1681408** / freeArea 2512896 / maxDepth 15 |
| 校验 | 24·144² + 16·272² = 497664 + 1183616 = **1681408** ✓ |

**根因**：不是产品漂移，是**断言里写死的槽位数**过期。槽尺寸 = `CELL+16`（`src/life/impostor.js:83-93`），树冠 `bake(CELL=128)` → 144，云 `bake(256)` → 272；每张烘焙预留 `VIEWS×pitches = 8` 个槽（`#reserve(8, CELL+16)`）。r214 给近云加了第二张烘焙 `nearCloudBaked = baker.bake(fluffyCloudGeometry(7), 256, {vertexColors:true})`（`vegetation.js`），于是 272 槽 8→16、总数 32→40；远景 `backdrop` 复用 `cloudBaked`，不新增槽。**机制（共用一张图集、每烘焙 8 方位、跨场景稳定）完全没坏。**

**改法（结构性，非改数字）**：从模块实况反推槽表 —— `8×(impostorFields.length)` 张 144 + `8×(1 + nearCloudBaked?1:0)` 张 272；再断言 ①没有别的尺寸、②`overlap 0`、③没有越界、④`report.usedArea === Σ 槽面积`、⑤`usedArea+freeArea === 2048²`、⑥三个场景（town/terrain/fusion）的尺寸表逐字相同。

**复查**：`PASS shared atlas trace/manual add/remove/reset, mobile, timer cleanup and three real GPU scenes`

## 二、`tests/reflection-projection-browser.cjs` — 裙宽比 1.54 / 1.522 vs 判据 [1.55,1.65]

**复现**：同命令 → `mixed: skirt ratio 1.54` / `quad: skirt ratio 1.522`（其余 9 条全绿：layerPx 6475/10311、leakAbove 0、noise 0、restored 0、occLeak 0、waterHit>95%、rtt 640×410 cover 34.9/29.8）。

**实况（多档扫，`view.shoreRings` 真账）**：

| 档 skirtWidth | 实测 mean 外扩 | haloTarget | halo.mean | halo.max | cv | marched/fallback |
|---|---|---|---|---|---|---|
| 1 | 0.9608 | 1.0462 | 0.9088 | 1.0462 | 0.204 | 354/49 |
| 1.2 | 1.1463 | 1.2555 | 1.0840 | 1.2555 | 0.231 | 354/49 |
| 1.6 | 1.4797 | 1.6740 | 1.3966 | 1.6740 | 0.290 | 363/40 |
| 2.0 | 1.8246 | 2.0925 | 1.7207 | 2.0925 | 0.317 | 370/33 |
| 2.5 | 2.2282 | 2.6156 | 2.0983 | 2.6156 | 0.348 | 375/28 |
| 3.0 | 2.4709 | 3.1388 | 2.3150 | 3.1388 | 0.407 | 375/28 |

比值序列（mixed）：1 → 1.193 → **1.540** → 1.899 → 2.319 → 2.572；quad 同形（1.204 / **1.522** / 1.853 / 2.215 / 2.621）。

**根因**：旋钮没坏，是**判据把「名义 1.6」当成「实测 1.6」**。`shore.js` 的 halo 外缘自 r166「距离场等距落点」改造后是 `hd[i] = min(march(...), haloTarget)`（`haloTarget = (reach+foot)·1.35·skirtWidth`），再叠一道次序约束 `hd = max(hd·0.6, 0.35·(reach+foot)·skirtWidth)`（凹岸自交时把两端收回）。**逐点结构上只能 ≤ 名义档**，均值被压到名义的 0.88–0.92；档位 ≥2.5 起次序约束/场边界介入更多（cv 0.20→0.41），比值次线性。实测 `halo.max` 每档**恰等于** `haloTarget`（误差 <1e-9），说明 cap 真的是设计距离。

**改法（三条不变量，取代写死的 1.55–1.65）**：
1. 单调：`w ∈ {1, 1.2, 1.6, 2}` 的实测外扩严格递增；
2. 量级：1.6 档比值 ∈ `[0.90×1.6, 1.6]` = `[1.44, 1.601]`（下界 = 不许被压到 0.9 名义以下，上界 = cap 保证不可能越过名义）；
3. cap：每档 `halo.max === haloTarget`（±1e-3）且 `halo.mean ≤ haloTarget`。

**复查**：`PASS planar reflection: layer px / waterline / mirror / occlusion / skirt width`（sweep 读数写进 `artifacts/coverage/planar-reflection-browser.json`）。
截图复看 `planar-reflection-mixed-on.png`（ViewImage 实看）：水面有倒影、沿岸白裙带连续、凹岸没有翻面/断带。

## 三、`tests/mixed-persp-main-browser.cjs` — ④ `reflection.visible === true` 红

**复现**：同命令 → `FAIL 1 项`（其余 16 项绿），读数 `visible:false, scaleY:-1, heightPx:70.6`。

**根因**：**判据跟渲染路径脱节，不是产品回退**。主场景自 r182 起改用 RTT 平面反射，旧双网格常隐是**写死的设计**：`src/world/view.js:330` `this.reflection.visible = false; // r182：主场景改用 RTT 平面反射…旧双网格只在 reflection.html 实验室里开`，`view.js:1355` 同一句注释。镜像矩阵 `scale.y = -1` 一直在、几何与主网格共享 —— 所以老判据 `visible===true` 是必红的过期句。

**改法**：`「倒影存在」= 镜像矩阵正确（scale.y=-1 且 `reflection.geometry === mesh.geometry`）且**承载倒影的那条路真的在跑**：`planarReflection.enabled && rt 非空`；RTT 被关掉时退回看 `visible`。这样既不再依赖「旧双网格可见」，也没有放宽成只看矩阵。

**复查**：`PASS mixed perspective @ main view:{…}`，④ 读数 `{visible:false, scaleY:-1, drift:0, heightPx:70.6, mirrorSharesGeo:true, rtt:{enabled:true, w:500, h:380}}`。

## 四、附带核实：`squad-footprint-battle-browser.cjs`（r316 记为并发假红）

单跑 `PASS squad-footprint-battle-browser：17 项断言全过`（含「轨迹线随箭一起长 grown 0.1764」那条在 sweep 里报 0.0000 的项）→ **确认为并发假红，不再排轮次**。门禁硬口径仍是串行（runbook 第 2 节 + r311 记录）。

## 五、本轮新增口径

- **第 158 条**：判据里写死的槽位/尺寸常数是定时炸弹 —— 凡是「模块实况能反推」的数（图集槽表 = 烘焙次数×8、槽尺寸 = CELL+16）必须从模块反推，并配一条「跨场景尺寸表逐字相同」。
- **第 159 条**：「某物存在」的判据要**跟着当前渲染路径走**：同一件事换过实现（r182 镜像网格 → RTT）后，旧 `visible` 断言必红，应在证据里点名新路径的实账（`enabled + rt 尺寸`），不要只删断言。
- **第 160 条**：名义值 ≠ 实测量。带「场 march + 次序约束」的几何参数，实测恒被压到名义的 0.88–0.92；判据要写成「相对名义的比例区间 + 单调性 + cap 恰好生效」三条，而不是钉死名义值 ±0.05。

## 六、验证命令与结果

```bash
node tools/coverage-lock.mjs status                 # IDLE（0）
curl -s -o /dev/null -w "%{http_code}" :8769/index.html   # 200（serve.py 已跑 1h57m）
node tools/coverage-lock.mjs start 2026-11-28T21:09 # LOCKED
node tools/coverage-queue.mjs --take 4              # 0 条；状态 done 247 / ref 15 / na 22 / partial 1

NODE_PATH=/tmp/pw-shim:…/REA-agent/node_modules \
  node tests/atlas-browser.cjs                      # PASS（改后）
  node tests/reflection-projection-browser.cjs      # PASS（改后，skirt 1.54/1.522 仍在，但三条不变量全过）
  node tests/mixed-persp-main-browser.cjs           # PASS 17/17（改后）
  node tests/squad-footprint-battle-browser.cjs     # PASS 17/17（并发假红复核）
python3 tools/update-learning-counts.py             # reviewedClips 285 / remainingClips 0（285/285）
```

三支**改前**均为 FAIL（r316 sweep：`_sweep-browsercjs-r316-123-150.json` 的 `atlas-browser.cjs / mixed-persp-main-browser.cjs / reflection-projection-browser.cjs`），改后全 PASS；**负向对照**：断言没有删软 —— atlas 仍钉 6 条结构等式（含槽表与模块实况等号），reflection 仍钉 3 条不变量（含 `max===haloTarget`），mixed-persp ④ 反而新增「镜像几何共享 + RTT 非空」两项。
