# r346 · 组 1（A 类 · 断言收口）：`tests/cage-browser.cjs` 的既有红 —— 判据过期，不是产品退化

## 结论先说

`next[59]`（r345 立的「既有红 · 测试前提过期」）**属实**：第一条断言要求 `shape.at` 在分数层「线性插值误差 < 1e-9」、
以及 `continuous` 与 `legacy` 两张网「逐字节差 < 1e-6」，两条都是**对实现的错误前提**：

- `src/terrain/shape.js:157` 的 `at(p, s)` 层间就是 **Catmull-Rom**（`cr()`，文件头第 5/30 行与 r344 的墙口径都写明），
  整数切面精确穿过、分数层是 S 曲线 ⇒ 线性残差**必然**不为 0；
- `shape.continuous` 只被 `src/terrain/terrainmesh.js:54/62` 消费（连续档按 `y/L` 分数层取点，legacy 档 `Math.round` 到整数层）
  ⇒ 两档的顶点位置**本来就不是同一张网**，顶点数相同但坐标必不同。

所以这条红是**判据在测一件产品从来没承诺过的事**，改判据、不改产品。

## 证据读数（`tools/probe-cage-at-r346.cjs`，只读探针，未改 World 状态）

| 量 | mixed | quad | 说明 |
|---|---|---|---|
| 分数层线性残差（旧断言的分子） | **0.016225** | **0.016979** | 旧阈值 1e-9 ⇒ 必红；残差就是「层间弯了多少」 |
| 残差最大处 | lv 8.7 · vid 428 | lv 4.7 · vid 1476 | 都在层间 0.7 处，符合 Catmull-Rom 的 S 形 |
| 半层相对两端中点位移 | 0.014958 | 0.012675 | 同一件事的另一种量法，同量级 |
| `continuous` vs `legacy` 顶点差 | 0.088782 | 0.074583 | 最大差全落在 **X 分量**（水平收分），y 分量 << 1e-6 |
| 两档顶点数 | 26904 = 26904 | 40113 = 40113 | 拓扑一致 |

## 改法（只改 `tests/cage-browser.cjs`，`src/` 零改动）

旧的合并断言 `error<1e-9 && fractionalCalls>0 && geometryError<1e-6` 拆成四条结构判据：

1. `linearResidual ∈ (0.01, 0.05)` —— **层间必须真弯**（读数 0.0162/0.0170，3× 余量；按口径 196「阈值取读数一半左右」下限取 0.01）；
2. `fractionalCalls > 0` —— 分数层真的被渲染采样过（原样保留）；
3. `vertexCountEqual` —— 两档顶点数必须相同（拓扑不许漂）；
4. `geometryError ∈ (0.01, 0.5)` —— 两档不同网但必须同量级（旧的 `<1e-6` 换成正的上下界）。

并且在断言前写明为什么旧判据是过期前提（避免下一轮又「修回去」）。

## 验证

```
# 改前（既有红）
node tests/cage-browser.cjs
  → AssertionError: assert.ok(result.error<1e-9 && ...)      （15s，红）

# 改后
node tests/cage-browser.cjs
  → EXIT 0，mixed linearResidual 0.016225 / geometryError 0.088782 / vertexCountEqual true
           quad  linearResidual 0.016979 / geometryError 0.074583 / vertexCountEqual true
           scrub error 0 · 拖高度不重建地形（geometry uuid 不变）· snapshot 勾选前后逐字节相同

# 同族回归（cage 体系）
node tests/c09-terrain-d.mjs  → PASS（quad maxDev 4.44e-16 / cageWallMatch 360/360 / pushOut 60/60 / agree 60/60；
                                      mixed agree 59/60）
```

## 落点与差距

- 落点：`tests/cage-browser.cjs`（判据）；被测实现 `src/terrain/shape.js#at` + `src/terrain/terrainmesh.js:54,62`（未改）。
- 账：本组不涉及任何片子的 status（285/285 已核、done 247 不变），故未调 `record-review`。
- 新口径 198：**「线性插值误差 < ε」这种判据在连续档上必红** —— 判「层间有没有弯」要用「残差 > 下限」，
  判「两档是不是同一张网」要先问「两档的采样层是不是同一层」。
