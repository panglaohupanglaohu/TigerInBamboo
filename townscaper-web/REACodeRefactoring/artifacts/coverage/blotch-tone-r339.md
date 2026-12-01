# 1703750394164199473 · 「草斑块漫过崖沿（grass blotches bleed over the cliff edges）」量具换口径

- 帧数 / fps / 时长：592 帧 / 29.15 / 20.3s
- 联系表：sheet-00.jpg（100 帧，0–9.94s）；原尺寸 frame-0090.jpg
- 原文："Look how neat and controlled the grass blotches bleed over the cliff edges."（同族 r335 原句）

## 逐帧观察

- **0000–0024（0–0.72s）**：俯视成岛，绿色地面 + 黄顶小屋，地面上有**成片的明暗绿斑**，斑块边界是**云状渐变**
  （看不出 2 档/3 档的硬色带）。
- **0025–0067（0.78–3.41s）**：镜头缓慢推近/转动，斑块随地形走，崖沿处斑块**齐平收住**，没有往下拖长条。
- **0068–0072（3.48–3.60s）**：黑场剪影（转场）。
- **0073–0099（3.63–4.41s）**：机位压低，地面几乎铺满画面 —— frame-0090 原尺寸：**斑块是连续渐变**，
  亮绿在暗绿上像水渍一样过渡，没有任何一条「平—跳—平」的台阶。
- 全片没有 UI，没有色阶面板。

## 判定

**有机制（软斑模式 = 本仓 `blotchStyle.mode 2`）。** 片内斑块是连续噪声 wash，不是 legacy 的 3 档量化色带。

## 代码落点与差距

- 落点：`BLOTCH_GLSL` 的 `blotchToneAt(w, level)` + `uBlotchStyleMode`（0 legacy / 2 soft），
  量具 `tests/blotch-tone-gpu-browser.cjs`（最小 ShaderMaterial 直编 GLSL，不掺主材质）。
- 缺口（r338 立、本轮修）：该支是 blotch 家族里**最后一支按单像素绝对跳变率**判的 —— `soft.hardFrac === 0`。
  `hardFrac`（相邻 >10/255 占比）随世界尺度/采样密度合法变化（r338 已用 soft 支证过 1.83%→0.58%），
  写成 `=== 0` 就是一个随时会被世界重建打红的绝对阈值（口径 187/190）。
- 改法：补两个**结构量**并按它们判 ——
  `bandFrac`（相邻跳 >10 且两侧各自也平 ±2px ≤2/255 ⇒ 平—跳—平）、
  `runP90`（同行内同字节连续长度 90 分位）。`hardFrac` 仍打印但不再当判据。
  判据：soft `bandFrac < 0.5%` 且 `runP90 < 20px`；legacy `bandFrac ≥ 20× soft`、`runP90 ≥ 2× soft`（判别力在差上，不在绝对阈值上）。

## 验证

```
$ NODE_PATH=/tmp/pw-shim:... node tests/blotch-tone-gpu-browser.cjs
  PASS soft：平—跳—平台阶占比 < 0.5%（bandFrac，结构口径） — bandFrac=0.000% hardFrac=0.00%
  PASS legacy：平—跳—平台阶占比 ≥ 20× soft — legacy 2.888% vs soft 0.000%（soft 无台阶）
  PASS soft：同值平台长度 90 分位 < 20px — runP90=5px（legacy 66px）
  PASS legacy：平台长度 90 分位 ≥ 2× soft — 66 vs 5
  13/13 checks PASS
```

- 证据图（ViewImage 实看）：`artifacts/coverage/blotch-tone-legacy.png` 三档灰块硬边；`blotch-tone-soft.png` 连续 wash —— 与读数同向。
- 同族三支按结构口径复跑：`blotch-style-browser` PASS · `blotch-browser` PASS · `blotch-level-seam-browser` **18/18 PASS**。
- `src/` 零改动；本条 clip 维持 `done`。
