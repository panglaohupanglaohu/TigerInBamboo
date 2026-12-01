# 灌木边带「同机位标定」复核 r333 · [000] 组（`1707490932017279035` 257f / `1707497006640365880` 600f）

- 帧数 / fps / 时长：257 帧 / 32.449 / 7.92s；600 帧 / 27.739 / 21.63s
- 联系表：`1707490932017279035/sheet-00…02`、`1707497006640365880/sheet-00…05`（r105 已全看；本轮重看 `1707497006640365880/sheet-00` 复核带子形制）
- 原尺寸复看：`1707490932017279035/frame-0150.jpg` + 3× 裁切 `/tmp/f0150-band3x.png`（本轮 ViewImage 看过）
- 原文：`1707490932017279035` "They are of course 100% texture, painted onto a fairly low, poly mesh. I keep thinking I'm gonna need to give em some volume with billboard sprites…"；`1707497006640365880` "And here's a couple more being generated"

## 逐帧观察（本轮重看）

- `1707497006640365880` sheet-00（0000–0099）：岛缘一圈**鲑橙带**沿外轮廓连续铺开，带宽约岛半径的 1/8–1/10，
  每层台地的外沿都压一条；带子外缘是扇贝齿，内侧草地干净；0043–0046 四帧整屏黑（原片转场，无内容）。
- `1707490932017279035` frame-0150 3× 裁切：橙带紧贴崖唇、外缘一串小圆齿，**厚度约 17–20 原片 px**，
  内缘有一条更暗的窄描边（橙 × 0.55 那种暗橙，不是草色压暗）；同一条带子在相邻三角上宽度换档（明显两档）。

## 判定

有机制且已实现（`aEdge` + 逐三角 `aBand` + `shrubApply`）。**本轮不动机制，只复核标定**：

1. **r332 记的「90s 不等页面就绪」已不复现** —— 复跑 `tests/shrub-band-scale-browser.cjs 130` 直接
   6/6 PASS（45s）。r332 的 `aBand>45000 → >30000 && a===p` 修法有效（现世界 13371 三角 / aBand 与
   position 同数）。
2. **抓到量具单边失效（真缺陷，r105 的读数已不可复现）**：`tools/shrub-salmon-metric.py` 的鲑橙门限是
   `R>=190 & R-G>=45 & R-B>=55`，而 r330 把场景组合的视觉属性同步前置后，默认页灌木色成了
   `#b7a16a`（r-g=22）⇒ 本仓侧 `salmonPx=0`、厚度一个像素都量不出来；**原片侧读数没变**
   （13.42% / 8 / 18 / 36）。一支「只出报告、没有断言」的量具不会红，所以 r332 只看到超时、看不到归零。
3. 顺带第二处：测试只藏 `#hud`，底部还有 `#coverage-progress`（进度面板）与 `[data-progress-badge]` 角标，
   它们盖在近景崖脚上（y≈555–625），量窗下沿会被糊掉 → 本轮一并藏掉（实测 33 个节点）。
4. **口径重定**：颜色门限不能当唯一掩膜。本仓侧改用**开/关差分**（`diff` 模式，颜色改多少次都不影响），
   再按亮度中位把差分拆成**带体**（`uShrubColor`）与**内阴影**（`base*(1-.42*shadow)`）——
   片内鲑橙门限本来只命中带体，所以「比厚度」必须用带体那一半。

## 代码落点与差距

- 落点：`src/terrain/shrub-texture.js#shrubApply`（`width = uShrubStyle.x * band * (0.55+0.9·bfbm) * mix(.5,1,cover)`）、
  `src/terrain/shrub-band.js`、`src/ui/scene-enhancement.js:29`（组合默认档 `width:.12` / `#b7a16a`）。
- 无量纲量 `R = 带体 P90 厚度 / apothem_px`（apothem = 格心→该边的像素长度，两边同取 130px 档）：

| 侧 | 掩膜 | P50 / P90 / Max (px) | apothem | R |
|---|---|---|---|---|
| 片内 `1707490932017279035` frame-0150 | 鲑橙门限 | 8 / **18** / 36 | 130.0 | **0.1385** |
| 本仓**交付默认档**（w=.12 · `#b7a16a`） | 差分→带体 | 4 / **10** / 16 | 129.81 | **0.0770** |
| 本仓 w=.18（对照点） | 差分→带体 | 6 / 12 / 18 | 129.81 | 0.0924 |
| 本仓 w=.12（差分全量，含内阴影） | 差分全量 | 6 / 14 / 26 | 129.81 | 0.1078 |

- **差在哪**：交付默认档的带体只有片内的 **56%**（0.0770 vs 0.1385）。两点拟合
  `R_body ≈ 0.0462 + 0.257·w`（w=.12→0.0770、w=.18→0.0924），要打平片内需 **w ≈ 0.36**。
  同模型回推 w=.50 得 0.1747，与 r105 在**组合落地前的瞬时态**（code default `.50` / `#e2723f`）量到的
  0.154 同量级（掩膜差 13%）—— 说明 r105 的「本仓偏厚 11%、常数不改」量的是**瞬时态**，不是用户看到的默认页。
- **本轮不改常数**：`width` 是美术标定值，改到 0.36 会让全站默认画面带宽变 3×，属视觉语言决策（r330
  `next[1]②` 同型待拍板）。按「美术差不计机制缺口」的既有口径，两条片子维持 `done`，差额写进 `next`。

## 验证

| 命令 | 结果 |
|---|---|
| `node tests/shrub-band-scale-browser.cjs 130` | **6/6 PASS**（45s）：藏浮层 33 个 / 档稳定 w=0.12 `#b7a16a` / apothem 129.8px / 差分 10195px 其中非绿带 10160px / aBand 13371 三角·2325 档·0.701–1.360 |
| `node tests/shrub-band-scale-browser.cjs 130 0.12 "#f1bd8c"` | **6/6 PASS**，差分 10862px（10750 非绿） |
| `node tests/shrub-band-scale-browser.cjs 130 0.18 "#f1bd8c"` | **6/6 PASS**，差分 18478px（18349 非绿） |
| `python3 tools/shrub-band-thickness-r333.py diff --on …-w0.12.png --off … --apothem 129.81 --split` | 带体 4/10/16、R 0.0770；内阴影 4/12/20 |
| `python3 tools/shrub-band-thickness-r333.py diff … -w0.18 …` | 带体 6/12/18、R 0.0924 |
| `python3 tools/shrub-band-thickness-r333.py salmon --img 1707490932017279035/frame-0150.jpg --apothem 130` | 8/18/36、**R 0.1385**（与 r105 逐位一致） |
| 同上，对默认色截图（无染色） | `bandPx=0` → **exit 1**（新守卫：0 像素不许静默过关） |
| `python3 tools/shrub-salmon-metric.py …-on.png` | `salmonPx=0`（这就是 r105 口径失效的现场） |

截图实看：`artifacts/coverage/shrub-band-scale-on.png`（默认档，带子在最上沿成一条细亮线）、
`/tmp/f0150-band3x.png`（片内 3×，带子明显更厚、扇贝齿更粗）。

## 本轮不改账的理由（写清楚，免下轮重复核）

两条片子的**机制/入口/测试**都在位且全片核过，差额只是一个常量 `width` 的取值；把 note 改写成
「仍缺带宽」并降 status 会把「美术标定待拍板」误记成机制缺口，故 `learn/data.js` 不动，
结论落 `learn/coverage-progress.json.next`。
