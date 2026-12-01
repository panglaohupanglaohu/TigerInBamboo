# r344 · `c09-terrain-d` 笼壁内部点 vs 实际墙（`next[1]` 的最后一支既有红）

- 轮次：第 344 轮 · 2026-11-29T16:18+08:00
- 取组：TOP 18 路径列 18/18 ✔、`| **A** |` 0 行、队列 0 条、唯一 partial `1459169210752507904` 仍等拍板（生成期切补丁相位）⇒ 按规则取 **B 类 1 组** = `next[1]` 剩下的 `c09-terrain-d.mjs`（r343 已把同族 3 支转绿，只剩这支）
- 结论：**红是真几何差，不是判据问题**。`cage-c09.js` 的三处墙口径与 `terrain-collide.cut()` 不同源（`at()` 层间 Catmull-Rom vs 墙层间线性），修完 `maxDev 0.01557/0.01671 → 4.44e-16`。页面级 `cage-deform-browser` 的 `maxDev` 断言随之由 **0.01547 红 → 0**，但红往下走了一层（软坡墙，见「仍缺」）。

## 一、先核实：`next` 说的「数值距离类、先用 EM 回写旧位置做 A/B」

`next[1]` 的判断是对的（这是数值距离类，不是 r343 的位序类），但 A/B 的对象不是 EM，而是**层间插值**。

探针 `tools/probe-cage-wall-r344.mjs` / `r344b.mjs`（只读）：

| 量 | quad | mixed |
|---|---|---|
| `cageWallPoint`（现状：`at()` + 平面内弦）到 `cut()` 墙段最大偏差 | **0.01557** | **0.01671** |
| 改成「角点走 `edgeAt` + 平面内弦」后 | **4.441e-16** | **4.441e-16** |
| 整数切面上 `at()` 与 `edgeAt(…,0)` 的差 | 0 | 0 |
| 同一顶点在小数 `s` 上 `at()` 与 `edgeAt(…,0)` 的差（**纯竖向项**） | **0.01768** | **0.02100** |

判读：
1. 整数切面逐位相同 ⇒ 不是角点写错、不是 EM 存错槽（r341/r342 那条线可以彻底放下了）。
2. 差全在**层间**：`shape.at()` 在 s 方向是 Catmull-Rom（`shape.js:162-166` 的 `cr()`），而画出来/被 `cut()` 切的墙每层是 **s 线性**（`edgeAt` 的分数 `s` 走 `p0 + (p1−p0)·f`）。
3. `cage-c09.js` 文件头写的「`at(p, s)` … 相邻切面线性插值」是**过期前提**（和 r343 那三条同源）——这个模块从写下那天起就假设 `at()` 是线性的。
4. 平面内仍是**弦**：画出来的墙在层肩按 M 横分成两片，但 `terrain-collide.cut()` 只按墙四边形四角取弦，弦与弯边差 ≤1.5 cm。碰撞必须和 `cut()` 同一张面，不能自己更精确——先按 `edgeAt(…,t=u)` 改（过 M）时 `mixed` 反而红到 0.01670，正是这 1.5 cm，已回退。

## 二、改法（`src/terrain/cage-c09.js`，唯一改动的源文件）

1. 新增 `cornerAt(shape, p, next, s)`：顶点位置走 `shape.edgeAt(p.id, next.id, s, 0)`（= 墙四角在该高度的位置），无 `edgeAt` 时退回 `at()`。
2. `cageWallPoint`：`lerp(edgeAt(a,s,0), edgeAt(b,s,1), u)` —— 角点线性、平面内取弦。
3. `cageSlice`：每个角点改 `cornerAt`（截面与墙同源；`insideCage`/`cageCollider.cellAt` 随之）。
4. `cageCollider.wallsAt`：`p/q` 改 `cornerAt`，法线仍按格心定向（原来用 `shape.at`，同一个层间差）。
5. 文件头把过期前提改成实测差（2.1 cm 竖向 / 1.5 cm 平面弦差），并写清「碰撞按弦」的原因。

## 三、验证

```
node tests/c09-terrain-d.mjs
→ PASS  maxDev quad 4.44e-16 / mixed 4.44e-16；cageWallMatch 360/360 ×2；
        pushOut 60/60 ×2；agree 60/60 ×2；walls 1124/875；cageSegs 19997/12970
```

A/B（`git show HEAD:./src/terrain/cage-c09.js` 临时替换后跑，跑完原样恢复并复跑确认）：

| 测试 | HEAD（改前） | 第 344 轮 |
|---|---|---|
| `tests/c09-terrain-d.mjs` | **FAIL** 0.015572868200110055 | **PASS** 4.44e-16 |
| `tests/cage-deform-browser.cjs` | **FAIL** `mixed: 笼壁内部点与实际墙四边形最大偏差 0.01547` | **FAIL** `quad: terrain-collide 认为推出位置仍在岩石内`（过 `maxDev`，红往下走一层） |

页面探针原始读数（`tools/probe-cage-page-r344.cjs`，读 `window.cageProbe`）：

- mixed：`maxDev 0`、`outInside 0`、`clearance 0.15`、`contacts ≥1`、`agreeInside false`、`agreeClearance 0.15` —— 通过。
- quad：`maxDev 0`、`samples 45`，但 `contacts **0**`、`clearance 0.23751`（最近的 cage 墙在 0.238 外）、`agreeClearance 0.07955`、`agreeInside **true**` ⇒ `pushOut` 一步没推，因为 **cage 在这个 (格 736, edge 1, lv 8) 上没有墙**。

## 四、仍缺（下一轮的第一条）

`cageCollider.wallsAt` 只按 `world.isRock(c, lv) && !isRock(o, lv)` 出墙，也就是只建模「岩石柱暴露面」；
而 `terrainmesh.js:122-151` 的 **`altered`（软坡拉伸）分支**出墙时**不要求 isRock**（墙的 y 跨 `og·L → soft.y`），
且这类墙记录 `fill` 为 undefined，与普通墙在 `surf.walls` 里长得一样 ⇒ 从外面看不出差别。

后果：软坡格在该高度**有画出来的墙、没有 cage 墙** → `pushOut` 空转（contacts 0），
`terrain-collide` 说推出位置仍在岩石里（`agreeInside true`，余量 0.0796 < r 0.15）。

两条候选路（下一轮择一，均属 B 类）：
1. 让 `cageCollider` 的墙集直接来自 `world.terrainSurface.walls`（含软坡/裙边记录），`cageWallPoint` 仍负责面内插值 —— 好处是「cage 墙 = 网格墙」由构造保证，坏处是只剩「内部点插值」这一项是独立实现的；
2. 把 `altered` 的判定与 `soft.y` 跨高从 `terrainmesh` 导出，`cageCollider` 复刻同一套 `span()` —— 独立性好，但要同步两处，容易再次漂移。

## 五、账

- `python3 tools/update-learning-counts.py` + `node tools/coverage-audit.mjs`：285/285、`{done 247, ref 15, na 22, partial 1}`，「账实相符」——**本轮无 status 变更，未调 `record-review`**。
- 未 commit / 未 push；`artifacts/coverage/` 未删任何文件。
