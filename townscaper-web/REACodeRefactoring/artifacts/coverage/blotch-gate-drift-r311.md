# r311 · blotch 两红复核（`1480635131614355459` 关联测试）

- 片：`1480635131614355459`（428 帧 / 17.11fps / 25.0s），复看联系表 `sheet-00.jpg`（f0000–0099 首段上色）、`sheet-02.jpg`（f0200–0299 含 f0226–0228 硬切、f0229 起纯地形段）
- 目的：r310 把 `tests/blotch-browser.cjs`（levelHeight phase drift）与 `tests/blotch-soft-browser.cjs`（legacy three-band drift）判为「判据 vs 实现语义分歧」并留到本轮处置。本轮先量清楚再动手。

## 一、复现（r310 读数复现）

```
node tests/blotch-browser.cjs   → Error: levelHeight phase drift 9
node tests/blotch-soft-browser.cjs → Error: legacy three-band drift: 44 levels   （r310 记 18，同性质）
```

## 二、把断言换成打印后的真实读数（同一段测试代码，仅去 throw）

`/tmp/mb.cjs`（blotch-browser 去断言版）：

| grid | changes（三块面各计像素差） | scaledError | 中间面 on 的色阶/最大跳变/前 3 档占比 |
|---|---|---|---|
| mixed | `[0, 0, 0]` | 0 | 18 级 / 3 / 0.586 |
| quad | `[0, 11727, 0]` | **53** | 39 级 / 37 / **0.99** |

`/tmp/ms.cjs`（blotch-soft 去断言版）：先撞 `blotch has no coverage` —— 即该场景里 **开/关逐像素零差异**，色斑根本没画上。

## 三、独立对照场景（同材质、同三平面、只有网格不同）

`/tmp/probe-mat.cjs`（用 `view.material`，开/关 + 同状态重复各一次）：

| grid | 开/关差像素 | 最大差 | 同状态重复差 |
|---|---|---|---|
| mixed | 35181 | 19 | **0 / 0** |
| quad | 35181 | 19 | **0 / 0** |

→ 渲染本身是确定性的（同状态重复差恒 0，没有 r303 记的时钟噪声），但**同一段代码里 mixed 与 quad 一个「开/关零差异」一个「11727px」**，说明覆盖与否取决于本次页面加载拿到的着色程序，而不是网格种类。

## 四、结论（推翻 r310 的两条定性里各一半）

1. **legacy 对照没有「失效」**：在 blotch 真的生效的那次（quad），中间面 `levels=39, maxStep=37, 前 3 档占 0.99` —— 仍是 3 个主导平台的硬量化，与 `blotch-pattern.js:59` 的三档分支一致。`legacy.levels=44` 是**量具缺陷**：`levels` 数的是「不同字节值个数」，把稀疏尾巴（连 blotch 关闭时都有 32 种值、抗锯齿/量化噪声）一并算进去。
2. **`levelHeight` 那条不是「相位不变量」之争**，至少不能这么结论：默认 `blotchLevel=0.5`，测试的补偿式「几何抬 1 单位 + level 0→1」按 `floor(y/level+0.01)` 算两边都是 **2 档**，本来应当同相位；实测却差 53。也就是说这条断言**连它自己假设的算术前提都不成立**（`on` 是在 level=0.5 下渲的，不是 0）。同时 mixed 上开/关都是 0 差异，把「53」当成相位差就更是无源之水。
3. 因此本轮**不改实现、不改判据**：现在任何一边改都是在给一个量不出来的东西背书。要给结论，得先把量具从「假平面 + 复用主材质」换成能被验证的路径（见下）。

## 五、下一轮的具体处置（已写入 `next`）

- 两支 blotch 测试的**量具重建**：不再自建三平面去借用 `view.material`（实测同一代码在不同加载里 coverage 会在 0 / 11727 / 35181 之间跳，说明程序复用不可控），改成：
  - ① 纯逻辑侧：把 `BLOTCH_GLSL` 的 `blotchTone()` 抽成可在 Node 里求值的形式（或在页面里用最小 `ShaderMaterial` 直接编译 `BLOTCH_GLSL`，不掺主材质），断言「legacy 三档 / soft 连续」；
  - ② 运行时侧：用**真实 worldMesh 几何**取一块朝上草面，量开/关差异（不再造假平面）。
- 判据改成平台质量占比（前 3 档 ≥ 0.95 = 量化；前 3 档 < 0.6 且 maxStep ≤ 6 = 连续），不再用 `levels` 计数。
- 片内依据仍是本片：4× 裁切下色斑过渡带 20–30px、无硬台阶（见 `1480635131614355459-review.md`），与本轮复看 sheet-00/02 一致。

## 六、片内复看（本轮）

- sheet-00（f0000–0099）：灰白模型逐层上色，草面出现低频大块黄绿，跨多个三角面仍在同一色域；无阴影、无描边（原文自述）。
- sheet-02（f0200–0299）：f0226–0228 硬切到纯地形岛，f0229 起绿斑从高地往下蔓，灰岩台地始终不上色；色斑边界柔和，看不到硬色带。

---

# 附：r311 浏览器档漂移门禁 · 第 2 批（26 片 / 29 支）

- 抽样：`done` 且有证据的条目按 `reviewEvidence` mtime 升序，跳过 r310 已覆的前 19 条 → 取 **第 46–71 条 = 26 片**（`1056992291108413446` … `1448039167057879048`），抽到 **29 支** `tests/*-browser.cjs`（与 r310 那 28 支零重叠，`skipped 0`）。
- 口径：**严格串行**（r310 第 148 条：并发 >1 出假红），单支超时 300s。总耗时 **14 分 32 秒**，中位约 40s/支（含 `smoke 84s` / `world-probes 80s` / `sprites 77s`）。
- 结果：**26 PASS / 3 FAIL**，结果落 `artifacts/coverage/_sweep-browsercjs-r311.json`，脚本 `tools/sweep-browsercjs-r311.mjs`（可重跑）。

| FAIL | 报错原文 | 重跑 | 初步定位 |
|---|---|---|---|
| `fire-browser.cjs` | `{"born":0.104,"span":0.95,"birth":0,"halfAge":0.5,"fast":0.026,"linear":0.052,"expired":true,"invalid":true,"maxDelta":2135,"addDelta":258034,"deadRGB":0,"cleared":true,"bounded":true,"disposed":6,"detached":true}` | 稳定（19s / 同值） | 断言要求 `maxDelta===0`（Max 混合下「画 1 颗」与「画 2 颗」逐像素相同）。寿命/收缩/清空/释放全对，只有这一项差 2135 → **第二颗粒子的出生状态与第一颗不再逐位相同**（或 Max 混合下两颗不再互相覆盖），非寿命/几何缺口 |
| `spear-browser.cjs` | `wrong spear targets 4,4,5,4` | 稳定（13s / 同值） | 期望 `[4,4,5,5]`（正前/远前命中、侧向/上层不命中），实测**上层那颗也被打中**。注意测试的 `above` 是 `{...u, y:u.y+2L}`，`navFloor` 仍沿用枪兵自己的楼层 → 若实现只按 `navFloor` 过滤，这颗本来就会被命中；旧版通过说明当时另有高度判据 → **要么实现掉了高度判据，要么测试的 above 该同时把 navFloor 抬 2 层**，二者未定 |
| `spear-sweep-browser.cjs` | `wrong spear targets 4,4,5,4` | 稳定（13s / 同值） | 同上，同一处构造、同一处断言 |

三条都**未改**（改实现=动战斗判定，改断言=替未定性行为背书；且需要先定「above 该不该带 navFloor」这一口径）。已写入 `next`。
