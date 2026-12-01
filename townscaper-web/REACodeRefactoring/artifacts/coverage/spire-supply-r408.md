# r408 · 石柱/礁石二族的专门断言（`next[11]`②）

- 来源：`next[11]`② 「`rock-island-*`/`mirror-rock` 4 支全 PASS，但 `nav.stairs`/石柱供给只有 `bn-island-field-browser` 的候选 45 读数 ⇒ 缺专门断言」
- 本轮只加测试，`src/` 零改动

## 机制（读代码 + 跑测试核过）

`src/terrain/bn-island-field.js#placeIslandHouses`（规则取裁判 `engine/mesa.js` 第 6 步）：

1. 候选 = 平顶格：`h ≥ 0.6`、`slope < 0.4`、材料 `GRASS/GRASS_TOP`、四邻 `|Δh| ≤ 0.02`；
2. 随机挑（同种子同结果），彼此欧氏格距 `≥ minDist = 3`，最多 `count` 座；
3. `spire = rng() < 0.35` —— 石柱**不是独立几何体**，是小屋的形态标记：`bn-island-field.html` 按它抬屋顶（`×1.45`）并加陡坡（`×1.5`）。

## 新增门禁 `tests/spire-supply-r408.mjs`

- ① 确定性：同种子同参数两次调用 `deepEqual`；挑点数 `1..count`；每个挑点逐条满足上面三条候选约束 + 两两间距 ≥ 3；
- ② `spireChance` 真接线：`0` → 全 `false`、`1` → 全 `true`，且**挑点坐标不变**（证明标记是附加量、不扰动布局）；
- ③ 概率口径：400 个种子 × 6 座 = 800 个样本，占比落在 `(0.25, 0.45)`；
- ④ 供给存在：`candidates > 0`（为 0 时石柱永远出不来，是一种静默失效）。

实测读数：`candidates=5`、`picks=2`（seed 7 / size 64）、`spire` 占比 **0.313**（250/800）、样本房 `[[30,17,0.674,true],[45,33,0.813,false]]`。

## 明确不在本测试范围（本轮查清的真缺口，写进 `next`）

**主战场没有石柱供给**：`src/badnorth/island.js` 自带一套造房逻辑（`rng` 挑 4–5 座、间距 2.2），`world.bnHouses`
只有格 id，**没有 `spire` 这一支**；`grep -rn "spire" src/ *.html` 除 `bn-island-field.html` 与两个地形模块外零命中。
即「石柱」目前只活在实验页 `bn-island-field.html`，真场景（`index.html?scene=badnorth`）里没有。
礁石侧（`rock-island-*` / `mirror-rock`）本就有专门测试，本轮只复核仍 PASS，不重复造门禁。

## 验证

| 命令 | 结果 |
|---|---|
| `node tests/spire-supply-r408.mjs` | PASS（candidates 5 / picks 2 / share 0.313） |
| `node tests/mirror-rock.mjs` | PASS（8 个 D4 映射 + 中心折回 + 共享岩石悬空/空腔计数） |
| `node tests/rock-island-gen.mjs` | PASS（32×32 × 3 种子 land 场与裁判逐位相等） |
