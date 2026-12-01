# 阈值判据普查 第二批（`noPairTests` 39 支里的前 4 支）· r394

- 来源：`artifacts/coverage/threshold-judges-r393.json` → `noPairTests`（39 支）
- 取法：按判据条数从高到低取 4 支（20 / 14 / 13 / 12 条）
- 本轮性质：**表外（测试判据）**，不是片子，所以没有 `frames.json`、没有联系表可抽 —— 这是本轮 4 条全部为「测试支」的原因，不是漏抽帧

## 0. 结论速览

| # | 测试支 | 判据条数 | 判定 | 是否改 |
|---|--------|---------|------|--------|
| 1 | `terrain-stages-browser.cjs` | 20 (pixel 18 / ratio 2) | **误报**：跨阶段两两对比就是配对态（5 处） | 否 |
| 2 | `rock-island-stages-browser.cjs` | 14 (pixel 14) | **误报**（负对照齐）＋ **抓到 1 条空断言** `\|\| true` | 是（改空断言） |
| 3 | `field-pattern-browser.cjs` | 13 (pixel 11 / bright 2) | **误报**：`noise==0` 重复对照 + 掩码上下界 | 否 |
| 4 | `infinite-stream-browser.cjs` | 12 (pixel 8 / ratio 4) | **真缺**：均匀度判据无负对照 | 是（补三窗口自证） |

⇒ `noPairTests` 39 支里至少 3 支是 PAIR 正则的漏认（漏认点见 §1），真缺 1 支。

## 1. 为什么这 3 支被误报

r393 的 `PAIR` 是**字样**正则：`control|negative|baseline|off|对照|关档|A/B|恒等|回位|restore|unchanged|identical|roundtrip|reversed|inverse|legacy|rejected|snapshot|paused|goreOff|mode[01]|toBe 0|=== 0`。

本仓的配对态还有两种写法不在这张表里：

- **跨状态对照**（同一个量在 A 状态与 B 状态各读一次，比值/差值设界）—— `seen.clay.grey > seen.triangulate.grey * 2`、`thumbs.lift.green < 300 && thumbs.color.green > 400`；
- **同一状态重复读**（噪声必须为 0）—— `assert.equal(D.noise, 0)`。

口径 252（本轮新增）：判「有没有负对照」不能只看字样，要看**有没有对同一个量在两种状态下各读一次**；`kA > kB * 2`、`kA < a && kB > b`、`diff(A,A') === 0` 都是负对照，只是没写「对照」两个字。

## 2. 逐支

### ① `terrain-stages-browser.cjs`（20 条）

- 页面：`terrain-stages.html`，5 段慢放（seed → triangulate → lift → clay → color）+ 真 World 掩埋。
- 逐行读出的配对态：
  - L66 `clay.grey > triangulate.grey * 2`（灰模 vs 线框：同一像素类、两个阶段）
  - L69 `color.ink > triangulate.ink`（上色面积 vs 线框面积）
  - L70 `lift.green < 600 && color.green > 1500`（**一负一正**，抬起来阶段不许有草绿）
  - L78 `thumbs.triangulate.ink < thumbs.color.ink`
  - L79 `thumbs.lift.green < 300 && thumbs.color.green > 400`（同上，缩略图侧）
  - L111 `after.tris === before.tris && after.area === before.area → fail`（换种子必须变）
  - L113 `|colorAfter.ink − seen.color.ink| < 300 → fail`（换种子后画面必须够变）
- 绝对阈值（L28–32、L36–39、L84–86、L100–101）都落在上面这些配对态的界定之内，不是孤立数字。
- **判定：无负对照的说法不成立，不改。**
- 跑：`terrain-stages-browser.cjs` **PASS**（tris 242 · peeking 3 · 屋顶像素 4997 · 台地像素 23237）。

### ② `rock-island-stages-browser.cjs`（14 条）

- 页面：`rock-island-c08.html`，5 段（blank / wire / shaded / cuts / solid），renderTarget 回读后转 sRGB 判色。
- 配对态很齐（每一条「该出现」都配一条「另一阶段不该出现」）：
  - L84 `blank.nonSea < 40` ↔ L86 `wire.nonSea > 5000`
  - L87 `wire.flat < 50` ↔ L89 `shaded.flat > 50000`
  - L90 `shaded.top < 200 && shaded.wall < 200` ↔ L95/L96 `solid.top > 5000` / `solid.wall > 2000`
  - L98 `solid.cyan < 50` ↔ L92 `cuts.cyan > 30`
  - L100–102 五阶段 `notDeepEqual` 两两不同（10 对）
- **真问题（本轮抓到）**：L121 原文
  ```js
  assert.ok(cyc.runs.every((r) => r.cells === cyc.before.land + 0 || true));
  ```
  `|| true` 让整条断言恒真；而且被比的量就是错的（`cells` vs `land`：本轮实跑 830 vs 474，本来就会假）。
- 改法：换成真分区不变式 —— 每轮 `cells === land + water`、`land > 0 && water > 0`、基线同样成立。
- 跑：`rock-island-stages-browser.cjs` **PASS**；换岛三轮 `land/water/cells` = 493/337/830、525/305/830、441/389/830，基线 474/356/830 ⇒ 三条都真过，且若 `cycle()` 只换 seed 不重建网格会立刻红。
- 顺带记录（未改）：`cls()` 里的 `light` 计数器从未自增，恒 0，是死字段（`S['1'].light` 没被断言用到，故无假绿）。

### ③ `field-pattern-browser.cjs`（13 条）

- 页面：`fields.html?stage=fields`；同一 World 切 4 段显示（shape / unlit / lit / fields）。
- 配对态：
  - L69 `otherTris > 3000` 的断言名直接写「非顶面三角没被排除（mask 失效）」= 掩码的负对照
  - L168 `M.shape.n < w*h*0.8`（剪影不许把整帧涂黑）↔ L167 `> 30000`（也不许太小）= 上下界成对
  - L177 `M.unlit.mean > M.lit.mean + 10` + L178 `D.unlitVsLit > 20000` = 两段互比
  - L180 `D.noise === 0` = 同一状态截两次必须零差（最硬的负对照）
  - L83 `sF1`/`sF2` 就是为这条专门截的两次
- **如实边界**：`④ 屏幕上的条纹信号` 段自己写「如实记录，不作硬断言」—— 这一段确实是「有读数没判据」，属已知缺口（r158 起就写明），不是本轮该补的量具问题。本轮实跑把这个缺口量化了：178 个取样格里 **`periodicTiles = 0`**（`fftShare` p50 0.02 / p90 0.03，全在 0.12 判线以下），即「沿 u 轴的取样线上没有一格能被认成周期性条纹」，所以 `relErr` 的 n 是 0 —— 不是判据通过，是**判据没东西可判**。
- **判定：负对照齐，不改。**
- 跑：见 §3。

### ④ `infinite-stream-browser.cjs`（12 条）

- 页面：`infinite-stream.html`；判据四条：面积 p10/p90 区间、面积 CV、块间 vs 块内、缝/翻折。
- **真缺**：这四条全是对**真页面**读一次数再卡界，没有任何「量具能红」的证据。量具坏了 / 阈值放宽了 / 取样被换掉，三种情况读数都好看（口径 245、251 同型）。
- 补法（三窗口自证，全部走页面同一支 `densityStats`）：
  | 窗口 | 构造 | 期望 | 实测 |
  |------|------|------|------|
  | 匀格 | 8 块 × 16 格，面积比全 1 | 过全部判据 | p10 1 / p90 1 / cv 0 / between 0 ✔ |
  | 畸变 | 128 格，比值 0.2→3.5 对数铺开 | 至少被一条抓 | p10 **0.268**(<0.35) / p90 **2.611**(>2.6) / cv **0.783**(>0.45) ✔ |
  | 块间 | 两块内部全匀，块均值 0.30 vs 2.80（9×） | 被 between 抓 | between **0.806** vs within **0**（判据 0.806 ≤ 0×1.6+0.02 不成立）✔ |
- 构造要点：`densityStats` 的比值 = 当前面积 / 原始面积，原始给单位方格、当前给边长 `L=sqrt(r)`，即得指定比值；绕序 `(0,0)(1,0)(1,1)(0,1)` 使 `signedArea > 0`（与 `restoreArea` 同一约定）。
- 同时把三窗口读数写进测试 stdout 的 `judgeControl` 字段，便于跨轮比较量具是否被悄悄放宽。
- 跑：`infinite-stream-browser.cjs` **PASS**。真页面读数（6 个焦点位置）：

  | 焦点 x | finals | 累计块 | 缓存 | 丢弃 | seam | span(p90÷p10) | CV |
  |---|---|---|---|---|---|---|---|
  | 0 | 7 | 57 | 37 | 20 | 1.8e-15 | 1.49 | 0.143 |
  | 40 | 6 | 87 | 30 | 57 | 7.2e-15 | 1.45 | 0.142 |
  | 80 | 6 | 119 | 30 | 89 | 1.4e-14 | 1.43 | 0.138 |
  | 120 | 7 | 159 | 37 | 122 | 2.8e-14 | 1.48 | 0.142 |
  | 160 | 6 | 192 | 30 | 162 | 2.8e-14 | 1.44 | 0.141 |
  | 200 | 6 | 224 | 30 | 194 | 2.8e-14 | 1.46 | 0.139 |

  末位密度：`p10 0.8133 / p50 0.9995 / p90 1.1839 / CV 0.1393 / flipped 0 / edge CV 0.152`；
  `between 0.0025` vs `within 0.1392`（块间比块内小两个量级 ⇒ 看不出块边界，判据余量充足）。
  画面：`light` 首帧 8076 → 走远 6747 → 铺满整屏 82019。
  与 r135 的旧读数相比 `span 1.49`、`CV 0.143` 同量级，无漂移。


## 3. 验证命令与结果

```
NODE_PATH=/tmp/pw-shim:.../REA-agent/node_modules node tests/infinite-stream-browser.cjs   → PASS
NODE_PATH=... node tests/rock-island-stages-browser.cjs                                    → PASS
NODE_PATH=... node tests/terrain-stages-browser.cjs                                        → PASS
NODE_PATH=... node tests/field-pattern-browser.cjs                                         → PASS
```

截图 ViewImage 实看 2 张：
- `artifacts/coverage/rock-island-stage-solid.png`：灰绿顶面 + 粉蓝墙面 + 白块 + 海面底色，与 solid 阶段判据一致；
- `artifacts/coverage/infinite-stream-r135-full.png`：环形块群拼成的整屏四边形网格，格大小目视均匀、无明显块边界、无压扁/翻折。

## 4. 仍缺

1. `noPairTests` 39 支只读了 4 支，余 **35 支**（`PAIR` 需补「跨状态对照 / 重复读零差」两类写法，否则下一批还会误报）。
2. `field-pattern` 的 ④「屏幕条纹对比度」仍是只读数不判定，属真缺口，但要先有可复现的判据（片内周期/占空比），单列。
3. `rock-island` 的 `cls().light` 死字段未清（无假绿，纯冗余）。
