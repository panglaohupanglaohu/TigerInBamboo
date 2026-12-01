# 阈值判据普查 第三批（`noPairTests` 38 支里的第 2–5 支）· r395

- 来源：`artifacts/coverage/threshold-judges-r393.json` → `noPairTests`（38 支，r394 已读掉 4 支）
- 取法：按该支阈值判据条数从高到低，跳过 r394 已读的 4 支 → 12 / 10 / 10 / 10 条
- 本轮性质：**表外（测试判据）**，不是片子 —— 没有 `frames.json`、没有联系表，故本轮无抽帧、无 ViewImage
- 片子侧无 `partial` 可动：账面 `done 247 / na 22 / ref 15 / partial 1`，唯一 partial `1459169210752507904` 属定案 C（见 §0）

## 0. 先答「为什么没收到 done」

`1459169210752507904`（609f，「And another」）本轮**复算**了它的卡点，不是凭记忆：

```
node tests/patch-seam-fill-bound.mjs  →  PASS 11/11
· 有面积的四边裂口 684 条，其中 217 条「两种对角都不行」（厚度 p50 0.17 格、最优 aspect p50 20.03）
· 实际可见针只有 66 片 < 217 ⇒ 填法层已在必然集里捞回一大半
· phase（整数相位对齐）p50 1.255 → 1.43 → 1.694 → 1.711，针 66 → 61 → 74 → 82（反向）
```

⇒ 「带宽 ↔ 补丁内精确正方 ↔ 针」三者互斥已被 7 档曲线 + 12 条测试锁死；剩下的唯一出口是
**生成期切补丁相位**（让两块补丁的同一原始顶点从一开始就不被放到隔 2.8–3.7 格），它要重排 `grid-patch-rigid`
全部基线，属拍板项（C），不是一轮能悄悄改掉的。故本轮不计 count 变化，改做判据侧（下表）。

## 1. 结论速览

| # | 测试支 | 判据条数 | 判定 | 是否改 |
|---|--------|---------|------|--------|
| 1 | `river-nav-sphere-browser.cjs` | 12 (pixel 8 / ratio 4) | **误报**（配对态齐）＋ 本轮给「价差是活的」补了二态读数，**前提被实测证伪**，只留读数 | 是（加读数，无判据变更） |
| 2 | `atlas-tree-phases-browser.cjs` | 10 (pixel 9 / ratio 1) | **误报**：三段机位（2D / 38° / 86°）互为配对态 | 否 |
| 3 | `grid-patch-families-browser.cjs` | 10 (ratio 3 / pixel 7) | **误报**：两条逐数对账（族和==四边格、五类边和==边数）+ 换种子对照 | 否 |
| 4 | `mixed-perspective-browser.cjs` | 10 (pixel 5 / ratio 5) | **误报**：stock/mixed 两档 + k 单调 0/0.25/0.5/0.75/1 + 重复渲染漂移 0 | 否 |

⇒ 4 支全部是 r393 `PAIR` 字样正则的漏认，**没有一支真缺负对照**。`noPairTests` 剩余的真缺口比例继续下降：
r393 抽样 5 支 5 误报、r394 读 4 支 3 误报 + 1 真缺、本轮 4 支 4 误报。

## 2. 为什么这 4 支被判误报（逐支给行号）

### ① `river-nav-sphere-browser.cjs`（12 条）

配对态（同一量在两种状态下各读一次）：

- L63 `tDown < tUp`（顺流 vs 逆流，同一条主干）
- L64 `tUp < walk * 1.0001`（逆流 vs 沿路步行）
- L66 `upDownRatio > 1.2`（逆行/顺行 ≥1.2 倍）
- L67 `detourRatio < 1`（沿河最优 vs 纯步行最优）
- L71 47/47 条主干全部满足 `tDown < tUp && tDown < walkOptimal`（不是只挑最长那条）
- L122 `ratio.ratio ∈ (0.3, 0.85)`（若优惠没生效，这个数会 ≈1）

L50 `edges > 200` / L56 `confluences >= 10` / L112 `flatPairs > 50` 是**世界供给绝对数**，属口径 221 那一类
（「阈值挂世界生成器 = 把随机供给当常数」），**不是**「缺负对照」。本例实测两 seed 391/398 边、58/62 汇流，离界很远，暂不构成风险，记入 `next` 待与 221 类一起处理。

**本轮唯一的实质动作**：想给 L113「平床河格 顺/逆 价格比全部精确 = 0.3/0.65」补一条二态对照
（假设：有高差的河格边走坡度价、不得命中 0.3/0.65）。实测证伪 ——

```
读数 · 有高差河格边 39 对，偏离 0.3/0.65 的 0 对（0 偏离 ⇒ 价差与高差无关，是流向价；平床 352 对）
```

⇒ 这个价差是**流向价**（基价里带坡度，两个方向同时缩放，比值不变），不是「平床专属」。假设错了，
按口径 248/252 不许把错前提写成断言（那是假门禁），故只保留 `steepPairs/steepOff` 两个读数，
不设界。**口径 253（本轮新增）**：给「某值精确等于 X」补负对照时，先量「另一个状态是 X 还是 Y」，
别按机制想象写断言 —— 本轮若硬留那条 `assert.equal(steepOff, steepPairs)` 就是一条必红的假判据。

### ② `atlas-tree-phases-browser.cjs`（10 条）

三段机位互证，配对态是「同一块板、只换机位」：

- L102 `g86.nodes === g38.nodes`（同板同数据）
- L103 `spanRatio < 0.45`（86° 的层间跨度压到 38° 的 45% 以下）
- L104 `p86.halfInk < p38.halfInk * 0.6`（近俯视墨量必须明显低）↔ L105 `p86.halfInk > 8000`（但不许消失）
- L106 `p86.color > p38.color * 0.7`（彩色板面仍在）
- L114 同 URL 重开 → 黄框/彩块/树枝像素**逐位相同**（噪声 0）
- L85/L86/L87 是结构恒等式（branches == nodes−1、layers == maxDepth+1、leaves == atlas.report().leaves）

L73/L74/L75/L89/L90/L91/L92/L93 的绝对像素数是「该出现」侧，其「不该出现」侧由 L103–L106 那组比值承担。
判：误报，不改。

### ③ `grid-patch-families-browser.cjs`（10 条）

- L35 `famSum === stats.quads`、L49 `sideSum === stats.edges`（两条逐数对账，任何一类边/族漏记都会红）
- L87 `|rerollPix − pix.ink| < 200 → fail`（换种子必须变 = 配对态）
- L103 `typePix.orange > 800 || typePix.cyan < 300`（按面型着色两色都要在）
- L40–L46 是结构前提（补丁数、最大补丁、缝边、抖动被量到），属「图存在性」不是阈值判据
- 判：误报，不改。

### ④ `mixed-perspective-browser.cjs`（10 条）

这是本批配对态最密的一支：

- L33 `stock.maxAbsSpreadPct < 3 → fail`（参照必须成立）↔ L34 `mixed > 0.5 → fail`
- L35 `stock.maxAbsCenterShiftPx < 3 → fail` ↔ L36 `mixed > 0.5 → fail`
- L56 `|sweep[0].spread − stock.spread| > 0.01 → fail`（k=0 必须与普通透视逐值相同）
- L53–L57 k = 0/0.25/0.5/0.75/1 单调 + 末档仍有余收则红
- L26 `repeatDriftPx !== 0 → fail`（同档重复渲染漂移必须 0）
- 判：误报，不改。

## 3. 验证

```bash
NODE_PATH=/tmp/pw-shim:... node tests/river-nav-sphere-browser.cjs
→ PASS · 读数 39/0 高差边 · flatPairs 352 · priceBad 0 · directed 782 · ratio 0.665
→ seed3: 391 边 / 391 顺流 / 58 汇流 / tDown 0.725 tUp 1.090 walk 2.533 / speedup 3.49 / detour 0.524
→ seed5: 398 边 / 398 顺流 / 62 汇流 / tDown 0.646 tUp 1.105 / speedup 3.33 / detour 0.456

node tests/patch-seam-fill-bound.mjs
→ PASS 11/11（1459 的卡点复算，读数见 §0）
```

三支只读未改的（atlas-tree-phases / grid-patch-families / mixed-perspective）本轮**未重跑**：
判「误报」只依赖读判据，不依赖当次读数；它们的 PASS 台账在 r383 的 `_sweep-browsercjs-*.json` 里。
`src/` 零改动。

## 4. 留给下一轮

1. `river-nav-sphere` 的 3 条供给绝对数（edges/confluences/flatPairs）归入口径 221 类，与其它同类一起改「机会==实现 + 扫满种子」；
2. `noPairTests` 余 34 支继续读（4 支/轮），预期仍是误报为主 —— 若连续两批全误报，应把 `PAIR` 正则换成「同量二态」的结构判定，而不是继续人工逐支读；
3. `1459` 仍等拍板（0 针 vs 精确正方）；四项美术标定仍挂。
