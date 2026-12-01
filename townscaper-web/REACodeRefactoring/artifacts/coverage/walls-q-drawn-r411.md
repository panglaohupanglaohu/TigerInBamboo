# rec.walls.q 语义收口 · r411（next[6]，非 clip 级：口径项）

- 本轮：第 411 轮（2026-12-01T06:32 起）
- 取组依据：`learn/GAP-PRIORITIES.md` TOP 18 路径列 **18/18 ✔**、表内 `| **A** |` **0 行**、队列 `--take 4` **0 条**；
  唯一 partial `828984794407170048` 仍定案 **C**（帧差三选一需人拍，r410 立）⇒ 按「A 吃干净后取 B 类 1 组」，
  取 `learn/coverage-progress.json` **next[6]**：`rec.walls.q` 与绘制曲面不再同形（q 记录语义 vs 碰撞/面积账两套）。
- 涉及片（组内登记）：`1579483114178768898`、`1670725072540106755`（两条早已 done；本条是**记账语义**缺口，不是片内机制缺口，
  故本轮不重看帧、不改 status，`record-review` 未跑 —— 与 r394/r397 同类口径轮一致）。

## 一、核实（先证再动手）

`src/terrain/terrainmesh.js` 的**陡崖支路**在同一层干了两件事，形状不同：

| 出口 | 是什么 | 谁吃它 |
|---|---|---|
| `w.quad(...)` ×4（2 列 × 2 行，沿 `shape.edgeAt` 的 3 列弯边） | **真画出去的面** | 画面 |
| `rec.walls[].q = [r0[0], r0[2], r1[2], r1[0]]` | 四角**碰撞弦**（只有两条角列） | `terrain-collide.js#cut/pushOut`、`terrace-profile.js` 面积账 |
| `rec.walls[].rq = [r0, r1]`（r356 加） | 上下两行三点折线，只够层理线 | `terrain-strokes-c09.js` |

⇒ 面积账（`meshSlopeProfile.wallArea` / `wallFacingProfile.total`）名义上「measured on the drawn mesh」，
实际量的是**弦**。这就是 next[6] 说的「两套」。

## 二、量清差额（`tools/probe-walls-q-drawn-r411.mjs`，只读）

8 个世界（quad/mixed × seed 7/11 × softTops 0/1，586–1170 面）：

| 世界 | 面数 | 弦 Σ | 绘制 Σ | 整世界偏差 | Σ\|Δ\|/Σ弦 | 逐面 max |
|---|---|---|---|---|---|---|
| quad-7 | 1170 | 236.678 | 236.324 | −0.150% | 0.208% | 2.35% |
| quad-11 | 766 | 153.236 | 153.009 | −0.148% | 0.223% | 5.19% |
| mixed-7 | 999 | 268.015 | 267.552 | −0.173% | 0.235% | 3.09% |
| mixed-11 | 603 | 160.634 | 160.273 | −0.225% | 0.306% | 8.65% |
| quad-7-soft / quad-11-soft / mixed-7-soft / mixed-11-soft | 992/736/919/586 | — | — | −0.09…−0.13% | 0.16…0.20% | ≤5.19% |

弓形量（中列中点到 q 四角双线性面的距离）：p50 **0.0032** / p90 **0.0084–0.0094** / max **0.0216** wu
—— 与 r356 记的 p50 0.0012 / p90 0.0127 / max 0.0261 同一量级（r356 量的是层理线，本轮量的是墙面，口径不同故不完全相等）。

结论：**整世界净差 ≤0.23%**（弯边既鼓出也切进弦，正负相抵），但**逐面最大 8.65%**、Σ|Δ|/Σ弦 0.16–0.31%
⇒ 不能当 0，也不能靠「差得不多」一句话糊过去。

## 三、改法（两套语义各自有名字，不再混用）

1. `src/terrain/terrainmesh.js`
   - 新增模块级 `quadStat(A,B,C,D)` → `{a, ny}`（面积 + 面积加权有符号 ny）。
   - 4 处 `rec.walls.push` 全部补 `a`/`ny`；陡崖支路按**真发出去的 4 个 quad** 求和（不是从 q 推），`q` 一字未动。
2. `src/core/terrace-profile.js`
   - `meshSlopeProfile`：`wallArea` 改吃 `w.a ?? 弦`，另**新增 `wallAreaChord`** 保留弦口径读数（旧账可对）。
   - `wallFacingProfile`：面积吃 `w.a`、朝向吃 `w.ny`，老记录（只有 q）自动退回弦口径。
3. 语义写在代码注释里：`q` = 碰撞弦；`a`/`ny` = 绘制面。碰撞侧零改动。

## 四、验证

| 命令 | 结果 |
|---|---|
| `node tests/walls-drawn-area-r411.mjs`（新） | **PASS**，8 世界：记录的 `a` 与「从 `rq` + `shape.edgeAt` 独立重建的 4 个 quad」逐位相等（maxDiff **0**）；`meshSlopeProfile.wallArea == Σa`（<1e-9）；`wallAreaChord == Σ弦`；Σ\|Δ\|/Σ弦 < 2%；`|ny|<0.5` 侧墙面积占比 ≥0.9976；**切出的段端点全在 q 侧棱上（违例 0/316、0/248、0/268…）** |
| `node tests/soft-tops-collide-r55.mjs` | **PASS**（wall 236.3 / 153.0 / 267.6 / 160.3；probes 330/243/304/195，maxPen ≤9.9e-10，overhangWalls 27） |
| `node tests/terrace-facing.mjs` | **PASS**（合成面 side/under/up = 2/1/1 不变 ⇒ 缺 `a`/`ny` 的老口径仍绿） |
| `node tests/c09-terrain-b.mjs` | **PASS**（soft-quad7 wall 209.3 / mixed7 216.8 …） |
| `node tests/terrace-final-bevel-r55.mjs` | **PASS**（24 组合 maxErr 0） |
| `node tests/terrace-profile-browser.cjs`（浏览器） | **PASS**（quad 736 格 / mixed 592 格，drawCalls 55/52，editDetected/restored 均 true） |
| 页面运行读数（`terraces.html`，勾「实际网格剖面」，截图 `walls-drawn-area-r411-terraces.png`，已 ViewImage 实看） | quad：墙 **165.554**（side 165.554 / under 0 / up 0）vs 弦 165.684 = **−0.078%**；mixed：墙 **176.195** vs 弦 176.317 = **−0.069%**；画面为台地岛 + 崖壁正常，无 JS 报错（仅 1 条 404 静态资源） |

## 五、判定

- `q` 与绘制面**仍在几何上不同形**（这是设计：碰撞要平面 quad 才能解析求交），但**语义已分开命名**，
  面积账改吃真画出去的面 ⇒ next[6] 的「两套混用」**已收口**。
- 未做（如实记）：`q` 本身**没有**改成贴合弯边（碰撞 cut() 依赖平面四角，改它会牵动 pushOut 与面积账，
  且逐面差已在账内显式读出）；`rq` 仍只有上下两行（中行不记，靠 `shape.edgeAt` 重建），若以后要逐顶点对账再补 `rm`。
