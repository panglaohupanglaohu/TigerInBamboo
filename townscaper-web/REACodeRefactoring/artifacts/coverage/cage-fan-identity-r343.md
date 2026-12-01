# r343 · 三条既有红同因：顶面扇被拆成两条记录后，测试拿「记录位序」当几何身份

- 帧数 / fps / 时长：不适用（本轮三条都不是片子条目，是 r342 新立的 `src/terrain/shape.js` 下游 node 回归）
- 联系表：无（无 clip；`next[1]` 的 `clips` 为空数组）
- 原文：无

## 背景

r342 把弯边中点 `EM` 的写入从「第 4c 步提前重算」挪到「第 6 步（`maxShift` 钳制 / `guardDeformation`）之后」，
修掉了门禁红 `overhang-soffit`（112→0）。之后 r342 自己记下：引用 `shape.js` 的 21 支 node 测试里有 4 支既有红。
本轮取其中 3 支定性（第 4 支 `c09-terrain-d.mjs` 留 next）。

实测三条红的原始报错：

```
cage-sample.mjs             AssertionError: q ≈ 线性插值(a,b,t) 到 1e-12   ← 第 11 行
terrace-final-bevel-r55.mjs AssertionError: .../steps: line pass sits on the final bevelled rim (max 0.3350396156311035)
soft-tops-collide-r55.mjs    AssertionError: equal-height shared corner must share xz
```

## 逐条观察（探针读数，不是猜）

### ① `at()` 的层间契约本来就不是直线

`src/terrain/shape.js:157` 的 `at()` 用 Catmull-Rom（`cr()`，注释写明「层间用 Catmull-Rom，整数切面仍精确穿过」）。
旧判据写的是 `|q − (a + (b−a)t)| < 1e-12`，只要层间不是直线就必红（与 r342 无关，是判据先错）。

可证明的包络（Hermite 形式，切矢 `m0=(b−prev)/2`、`m1=(next−a)/2`）：

```
q − chord = t(t−1)(2t−1)(a−b) + h10·m0 + h11·m1
|t(t−1)(2t−1)|max = 0.0962   |h10|,|h11| ≤ 4/27
⇒ |q − chord| ≤ 0.0962·|b−a| + (4/27)(|m0|+|m1|)
```

实测（`tools/probe-r343-atcurve.cjs` 系列，mixed 68 格 / quad 232 格）：
3294 / 13878 个小数量样本**全部落在包络内**（最大 slack 0.000000），
且曲线确实在弯：`max |q−chord| / |b−a|` = **5.54（mixed）/ 5.04（quad）** ⇒ 加一条下限断言 `> 0.02` 防「退化成直线还判绿」。
整数切面左右极限跳变 1.2–1.5e-7（float32 量级）。

### ② `tops` 记录在弯边上被拆成两条，位序不再是 A/B

`src/terrain/terrainmesh.js:283`：弯边（`shape.edgeMid` 有值）把扇形底边 `J→M→J` 拆两个三角，于是
`tops` 对该 edge 推**两条**记录 `[ctr, ring[i], mq]` / `[ctr, mq, ring[j]]`。
`tests/terrace-final-bevel-r55.mjs` 旧写法 `top.set(cell*64+edge, t)` 只留最后一条，再拿 `t.t[1]/t.t[2]` 当边两端 ⇒
一端必然是 B 样条中点 `mq`，误差 0.32（本轮实测 max 0.335）。

量具（`tools/probe-r343-fan.cjs`，quad/mixed × hierarchical/dumb/none × soft on/off = 12 组）：

| 组 | steps 段 / 端点未命中 / 最大误差 | shore 段 / 未命中 | 拆扇边数 |
|---|---|---|---|
| quad/hierarchical/plain | 774 / **0** / **0** | 166 / 0 | 698 |
| quad/hierarchical/soft | 512 / 0 / 0 | 166 / 0 | 392 |
| quad/dumb|none（各档） | 774 / 0 / 0 | 166 / 0 | **0** |
| mixed/hierarchical/plain | 610 / 0 / 0 | 118 / 0 | 514 |
| mixed/hierarchical/soft | 463 / 0 / 0 | 118 / 0 | 295 |
| mixed/dumb|none（各档） | 610 / 0 / 0 | 118 / 0 | 0 |

⇒ 拆扇**只在 hierarchical 档**发生（dumb/none 的 `edgeMid` 全空），旧判据只在 hierarchical 上红，完全对得上。

### ③ 同一个根因的第二种表现：等高共用角「xz 不一致」

`tests/soft-tops-collide-r55.mjs` 的 `cracks()` 旧写法按记录位序配对（`tc.t[1] ↔ to.t[2]` / `tc.t[2] ↔ to.t[1]`）。
拆扇后 `t[1]` 或 `t[2]` 可能是 `mq`，于是把「角点」和「邻格的中点」比。实测只有 **3 处** 触发（等高且恰好落在拆扇边上）：

- `c 294 / o 1566`：0.1837,1,6.1506 vs 0.276,1,5.9261 → Δxz **0.2427**
- `c 2338 / o 2339`：Δxz 0.1957（两格 soft 角高都 = 1、slice 都是 2，`at()` 给的两点**完全相同**，红的只是位序）
- `c 1462 / o 1463`：Δxz 0.18（同上）

第二条最说明问题：两格 soft 高度相同、slice 相同、`shape.at()` 算出来的点逐位相同，但旧判据仍红 ⇒ 与几何无关，纯位序错配。

## 判定

**有机制、无产品退化。三条红全部是「记录型 API 的位序被当成几何身份」**（本轮记为口径 195）。
`src/` 零改动；改的都是判据（`tests/`）。

## 代码落点与差距

- `tests/cage-sample.mjs`：小数切面判据换成上面那条**可分项证明的 Catmull-Rom 包络**（`K_CHORD=0.0962`、`K_TAN=4/27`），
  另加「曲线确实弯（`bend > 0.02`）」下限。整数切面连续性、`order()` 单调、clamp、入参校验、World/grid 不可变全部保留。
- `tests/terrace-final-bevel-r55.mjs`：`top` 从「一条记录」改成「该格该边**全部扇顶点**」，
  判据改成「线段两个端点都必须在该集合里（1e-9）」，端点身份由顶点 id 决定。
- `tests/soft-tops-collide-r55.mjs`：`cracks(w, surf, shape, L, sc)` 重写 —— 角点用 `shape.at(vertex, y/L)` 定位、
  要求两格扇形都**发出**这个角点；等高则 `near()` 断言同点，不等高再走原来的「墙把 0.20–0.24 的落差盖住」区间覆盖检查
  （墙边的 `cb/ct/ob/ot` 索引映射原样保留：角 A = c 的 0/3 与 o 的 1/2，角 B = c 的 1/2 与 o 的 0/3）。
- 剩余缺口：`c09-terrain-d.mjs`（笼面内部点到墙面 0.01557）未查 —— 它是数值距离类，不是位序类，留 next。

## 验证

```
node tests/cage-sample.mjs
  → PASS；mixed {cells:68, queries:3294, motion:0.2933} / quad {cells:232, queries:13878, motion:0.2758}

node tests/terrace-final-bevel-r55.mjs
  → PASS；24 组（quad/mixed × hierarchical/dumb/none × plain/soft × steps/shore）全部 maxErr = 0，
    checked 113–759 段/组

node tests/soft-tops-collide-r55.mjs
  → PASS；quad-7 {checked 角 948→, gapsClosed 543, maxPen 4.7e-10, heightChecks 480}
             mixed-7 gapsClosed 420、mixed-11 296、quad-11 390；overhangWalls 34
```

副产物探针：`tools/probe-r343-cage.cjs`、`tools/probe-r343-fan.cjs`、`tools/probe-r343-atcurve.cjs`（只读，未改仓内状态）。
